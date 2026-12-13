import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { chamarFerramentaDoClaude, MODELOS_PADRAO } from "@/lib/server/claude";
import { escolhaDoRelatorio, ferramentaDoRelatorio, pedidoDaPergunta, regrasDoRelatorio, type ContextoDaPergunta, type RespostaDoRelatorio } from "@/lib/analises/pergunta";
import { lerPedidoDeRelatorio } from "@/lib/analises/relatorio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Perguntar às Análises em português. A IA recebe só a pergunta, a data de
 * hoje, os nomes dos critérios e dos trimestres; devolve os campos da
 * análise. Os números são calculados no portal, como sempre.
 */
const POR_HORA = 60;
const pedidos = new Map<string, number[]>();
const REGRAS = regrasDoRelatorio();
const FERRAMENTA = ferramentaDoRelatorio();

/** GET → a IA está ligada? (para mostrar a caixa de pergunta) */
export async function GET(request: Request) {
  try {
    await authenticatedPermissionRequest(request, "analises");
    return Response.json({ ia: !!process.env.ANTHROPIC_API_KEY?.trim() });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível conferir a IA.");
  }
}

/**
 * POST { pergunta, hoje, criterios, trimestres } → { relatorio, escolha }.
 * A IA escreve a receita do relatório (um quadro por pedido); se for uma
 * análise só, vem também a escolha do construtor.
 */
export async function POST(request: Request) {
  try {
    const { decodedToken } = await authenticatedPermissionRequest(request, "analises");
    if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new ApiAuthError("A IA ainda não foi ligada.", 503);
    const agora = Date.now();
    const meus = (pedidos.get(decodedToken.uid) ?? []).filter((t) => agora - t < 3_600_000);
    if (meus.length >= POR_HORA) throw new ApiAuthError("Muitas perguntas nesta hora. Tente daqui a pouco.", 429);
    pedidos.set(decodedToken.uid, [...meus, agora]);

    const corpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const pergunta = typeof corpo.pergunta === "string" ? corpo.pergunta.trim().slice(0, 1000) : "";
    if (pergunta.length < 4) throw new ApiAuthError("Escreva a pergunta.", 400);
    const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
    const ctx: ContextoDaPergunta = {
      hoje: /^\d{4}-\d{2}-\d{2}$/.test(str(corpo.hoje, 10)) ? str(corpo.hoje, 10) : new Date().toISOString().slice(0, 10),
      criterios: (Array.isArray(corpo.criterios) ? corpo.criterios : []).slice(0, 80).map((c) => ({ id: str((c as { id?: unknown })?.id, 60), descricao: str((c as { descricao?: unknown })?.descricao, 80) })).filter((c) => c.id),
      trimestres: (Array.isArray(corpo.trimestres) ? corpo.trimestres : []).slice(0, 12).map((t) => ({ nome: str((t as { nome?: unknown })?.nome, 40), inicio: str((t as { inicio?: unknown })?.inicio, 10), fim: str((t as { fim?: unknown })?.fim, 10) })),
    };
    const entrada = await chamarFerramentaDoClaude({
      // Pedidos compostos pedem o modelo mais preciso; o rápido fica de reserva.
      modelos: [process.env.ANTHROPIC_MODEL_ANALISES, MODELOS_PADRAO.preciso, MODELOS_PADRAO.rapido],
      sistema: REGRAS,
      ferramenta: FERRAMENTA,
      conteudo: pedidoDaPergunta(pergunta, ctx),
      maxTokens: 3000,
      tempo: 45_000,
      rotulo: "perguntar",
    });
    const relatorio = lerPedidoDeRelatorio(entrada);
    const resposta: RespostaDoRelatorio = { relatorio, escolha: relatorio.respondivel ? escolhaDoRelatorio(relatorio, ctx.criterios) : null };
    return Response.json(resposta);
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível responder a pergunta agora.");
  }
}
