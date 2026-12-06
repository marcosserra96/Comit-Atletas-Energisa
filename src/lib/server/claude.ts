import { ApiAuthError } from "@/lib/server/firebaseRequest";

/**
 * Chamada à API da Anthropic (Claude) usada pelas rotas de IA do portal.
 *
 * - Tenta os modelos em ordem: se um não existe para a chave (404), passa
 *   ao próximo. Assim um nome errado em ANTHROPIC_MODEL não derruba a IA.
 * - Traduz os erros da API para mensagens que dizem o que fazer (sem
 *   créditos, chave recusada, sobrecarga…), em vez de um "tente de novo".
 */

export const MODELOS_PADRAO = {
  /** Rápido e barato: ideias de design (só estrutura). */
  rapido: "claude-haiku-4-5",
  /** Lê imagem com mais precisão: tabela de um print. */
  preciso: "claude-sonnet-5",
} as const;

interface RespostaDoClaude {
  content?: { type: string; text?: string; input?: unknown }[];
  stop_reason?: string;
}

interface ErroDaApi {
  error?: { type?: string; message?: string };
}

/** Mensagem para a pessoa a partir do erro da API. */
export function mensagemDoErro(status: number, corpo: ErroDaApi): string {
  const tipo = corpo.error?.type ?? "";
  const msg = corpo.error?.message ?? "";
  if (/credit balance|billing|purchase credits/i.test(msg)) return "A conta da IA está sem créditos. Compre créditos no Console da Anthropic (Billing) e tente de novo.";
  if (status === 401 || tipo === "authentication_error") return "A chave da IA não foi aceita. Confira a ANTHROPIC_API_KEY na Vercel.";
  if (status === 403 || tipo === "permission_error") return "A chave da IA não tem permissão para este uso. Confira a chave no Console da Anthropic.";
  if (status === 429 || tipo === "rate_limit_error") return "A IA recebeu muitos pedidos agora. Tente de novo em um minuto.";
  if (status === 529 || status >= 500 || tipo === "overloaded_error" || tipo === "api_error") return "A IA está sobrecarregada agora. Tente de novo em instantes.";
  if (status === 413 || tipo === "request_too_large") return "A imagem é grande demais para a IA. Tente um print menor.";
  return `A IA recusou o pedido${msg ? `: ${msg.slice(0, 160)}` : "."}`;
}

/**
 * Manda a mensagem para o primeiro modelo disponível da lista e devolve o
 * `input` da ferramenta que ele chamou (null se não chamou nenhuma).
 */
export async function chamarFerramentaDoClaude({
  modelos,
  sistema,
  ferramenta,
  conteudo,
  maxTokens,
  tempo,
  rotulo,
}: {
  modelos: (string | undefined)[];
  sistema: string;
  ferramenta: { name: string; description: string; input_schema: object };
  conteudo: unknown;
  maxTokens: number;
  /** Tempo máximo de espera, em ms. */
  tempo: number;
  /** Nome da rota nos logs. */
  rotulo: string;
}): Promise<unknown> {
  const chave = process.env.ANTHROPIC_API_KEY?.trim();
  if (!chave) throw new ApiAuthError("A IA ainda não foi ligada.", 503);
  const lista = [...new Set(modelos.map((m) => m?.trim()).filter((m): m is string => !!m))];
  const inicio = Date.now();
  let ultimo = "Nenhum modelo de IA disponível para esta chave.";
  // Modelos que pensam antes de responder não aceitam ferramenta obrigatória: aí vai como "auto".
  const tentativas = lista.flatMap((modelo) => [
    { modelo, escolha: { type: "tool", name: ferramenta.name } as object },
    { modelo, escolha: { type: "auto" } as object },
  ]);
  let pularAuto = "";
  for (const { modelo, escolha } of tentativas) {
    const auto = (escolha as { type: string }).type === "auto";
    if (auto && pularAuto === modelo) continue;
    const resta = tempo - (Date.now() - inicio);
    if (resta < 3000) break;
    let resposta: Response;
    try {
      resposta = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: AbortSignal.timeout(resta),
        headers: { "content-type": "application/json", "x-api-key": chave, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model: modelo,
          max_tokens: maxTokens,
          // As regras se repetem em todo pedido: ficam em cache (mais barato).
          system: [{ type: "text", text: sistema, cache_control: { type: "ephemeral" } }],
          tools: [ferramenta],
          tool_choice: escolha,
          messages: [{ role: "user", content: conteudo }],
        }),
      });
    } catch (e) {
      console.error(`${rotulo}: sem resposta de ${modelo}`, e);
      throw new ApiAuthError("A IA demorou demais para responder. Tente de novo.", 504);
    }
    if (resposta.ok) {
      pularAuto = modelo;
      const dados = (await resposta.json()) as RespostaDoClaude;
      return dados.content?.find((c) => c.type === "tool_use")?.input ?? null;
    }
    const corpo = (await resposta.json().catch(() => ({}))) as ErroDaApi;
    console.error(`${rotulo}: ${modelo} respondeu ${resposta.status}`, JSON.stringify(corpo).slice(0, 500));
    const msg = corpo.error?.message ?? "";
    // Ferramenta obrigatória recusada (modelo com raciocínio ligado): tenta de novo com "auto".
    if (!auto && resposta.status === 400 && /tool_choice|thinking/i.test(msg)) continue;
    pularAuto = modelo;
    // Modelo que não existe para esta chave: tenta o próximo da lista.
    if (resposta.status === 404 || (resposta.status === 400 && /model/i.test(corpo.error?.message ?? "") && !/credit/i.test(corpo.error?.message ?? ""))) {
      ultimo = `O modelo de IA "${modelo}" não está disponível para esta chave.`;
      continue;
    }
    throw new ApiAuthError(mensagemDoErro(resposta.status, corpo), resposta.status === 429 ? 429 : 502);
  }
  throw new ApiAuthError(ultimo, 502);
}
