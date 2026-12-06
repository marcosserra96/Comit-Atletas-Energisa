import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { descricaoParaIA } from "@/lib/ideiasDeDesign";
import { validarElementos } from "@/lib/slidePersonalizado";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Ideias de design pela IA (Claude). Opcional: só liga com ANTHROPIC_API_KEY
 * nas variáveis da Vercel (modelo em ANTHROPIC_MODEL; padrão Haiku 5.5).
 *
 * A IA recebe só a estrutura do slide (tipo, papel, quantas letras, caixa),
 * nunca nomes ou números de atletas. As propostas voltam para o navegador,
 * que aplica os mesmos limites das ideias do portal (ideiaDaProposta).
 */
const MODELO = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
const POR_HORA = 30;
const pedidos = new Map<string, number[]>();

const REGRAS = `Você é designer de apresentações. O slide tem 1920 × 1080 px.
Proponha 3 versões bem diferentes entre si da composição dos elementos dados, como o "Designer" do PowerPoint.
Regras:
- Área segura: x de 112 a 1808, y de 96 a 944 (fora dela só uma imagem que "sangra" até a borda).
- O elemento de papel "titulo" fica numa faixa de uma linha em cima (altura ~150) ou, numa versão com imagem ao lado, no topo da coluna de texto.
- Espaço entre elementos: 48 px; alinhe as bordas entre si (grade).
- Não sobreponha elementos, exceto "decoracao", que você não precisa mover.
- Blocos com "formaIdeal" (largura ÷ altura) ficam mais bonitos numa caixa com forma parecida; o conteúdo deles se ajusta à caixa.
- Textos com mais letras pedem caixas maiores; "destaque" (número grande) merece destaque visual.
- Dê a cada versão um nome curto em português (até 3 palavras).
Responda só chamando a ferramenta propor_versoes, com todas as caixas de cada versão.`;

const FERRAMENTA = {
  name: "propor_versoes",
  description: "Versões da composição do slide.",
  input_schema: {
    type: "object",
    properties: {
      versoes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            nome: { type: "string" },
            caixas: {
              type: "array",
              items: {
                type: "object",
                properties: { id: { type: "string" }, x: { type: "number" }, y: { type: "number" }, l: { type: "number" }, a: { type: "number" } },
                required: ["id", "x", "y", "l", "a"],
              },
            },
          },
          required: ["nome", "caixas"],
        },
      },
    },
    required: ["versoes"],
  },
};

/** GET → a IA está ligada? (para o botão aparecer ou explicar como ligar) */
export async function GET(request: Request) {
  try {
    await authenticatedPermissionRequest(request, "informativo");
    return Response.json({ ia: !!process.env.ANTHROPIC_API_KEY });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível conferir as ideias de design.");
  }
}

/** POST { elementos } → { propostas: { nome, caixas }[] } */
export async function POST(request: Request) {
  try {
    const { decodedToken } = await authenticatedPermissionRequest(request, "informativo");
    const chave = process.env.ANTHROPIC_API_KEY;
    if (!chave) throw new ApiAuthError("As ideias com IA ainda não foram ligadas.", 503);

    // Limite simples por pessoa (por instância do servidor): evita cliques em série.
    const agora = Date.now();
    const meus = (pedidos.get(decodedToken.uid) ?? []).filter((t) => agora - t < 3_600_000);
    if (meus.length >= POR_HORA) throw new ApiAuthError("Muitos pedidos de ideias nesta hora. Tente daqui a pouco.", 429);
    pedidos.set(decodedToken.uid, [...meus, agora]);

    const corpo = (await request.json().catch(() => ({}))) as { elementos?: unknown };
    const elementos = validarElementos(corpo.elementos);
    if (!elementos.length) throw new ApiAuthError("O slide não tem elementos para organizar.", 400);

    const resposta = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(25_000),
      headers: { "content-type": "application/json", "x-api-key": chave, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: MODELO,
        max_tokens: 2000,
        // As regras se repetem em todo pedido: ficam em cache (mais barato).
        system: [{ type: "text", text: REGRAS, cache_control: { type: "ephemeral" } }],
        tools: [FERRAMENTA],
        tool_choice: { type: "tool", name: FERRAMENTA.name },
        messages: [{ role: "user", content: JSON.stringify({ slide: { largura: 1920, altura: 1080 }, elementos: descricaoParaIA(elementos) }) }],
      }),
    });
    if (!resposta.ok) {
      const detalhe = await resposta.text().catch(() => "");
      console.error("ideias: IA respondeu", resposta.status, detalhe.slice(0, 500));
      throw new ApiAuthError(resposta.status === 401 ? "A chave da IA não foi aceita." : "A IA não respondeu agora. Tente de novo.", 502);
    }
    const dados = (await resposta.json()) as { content?: { type: string; input?: { versoes?: unknown } }[] };
    const uso = dados.content?.find((c) => c.type === "tool_use");
    const versoes = Array.isArray(uso?.input?.versoes) ? uso.input.versoes.slice(0, 4) : [];
    return Response.json({ propostas: versoes });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível pedir ideias à IA.");
  }
}
