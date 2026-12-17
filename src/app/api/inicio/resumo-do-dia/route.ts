import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { chamarFerramentaDoClaude, MODELOS_PADRAO } from "@/lib/server/claude";
import { FERRAMENTA_DO_RESUMO, lerResumo, REGRAS_DO_RESUMO, type FatosDoResumo, type ResumoGuardado } from "@/lib/resumoDoDia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Resumo do dia da tela de início. Uma vez por dia: o primeiro do comitê que
 * abre o início no dia manda os números (agregados, sem nomes) e o Haiku
 * escreve; o resultado fica em configuracoes/resumo_do_dia para todos.
 * "Atualizar agora" refaz, no máximo uma vez por hora.
 */
const DOC = "resumo_do_dia";
const UMA_HORA = 3_600_000;
/** Outro pedido gerando há menos que isso: espera em vez de chamar a IA de novo. */
const TRAVA = 45_000;

const hojeBrasil = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/** GET → { ia, resumo } (o guardado, se for de hoje). */
export async function GET(request: Request) {
  try {
    const { db } = await authenticatedPermissionRequest(request, "inicio");
    const snap = await db.collection("configuracoes").doc(DOC).get();
    const r = snap.data() as (ResumoGuardado & { gerandoEm?: number }) | undefined;
    const ia = !!process.env.ANTHROPIC_API_KEY?.trim();
    return Response.json({ ia, resumo: r && r.dia === hojeBrasil() && r.manchete ? limpar(r) : null });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível ler o resumo do dia.");
  }
}

function limpar(r: ResumoGuardado): ResumoGuardado {
  return { dia: r.dia, geradoEm: r.geradoEm, manchete: r.manchete, destaques: r.destaques ?? [], acoes: r.acoes ?? [] };
}

/** POST { fatos, atualizar? } → { resumo } */
export async function POST(request: Request) {
  try {
    const { db } = await authenticatedPermissionRequest(request, "inicio");
    if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new ApiAuthError("A IA ainda não foi ligada.", 503);
    const corpo = (await request.json().catch(() => ({}))) as { fatos?: FatosDoResumo; atualizar?: boolean };
    const fatos = corpo.fatos;
    if (!fatos || typeof fatos !== "object" || typeof fatos.hoje !== "string") throw new ApiAuthError("Faltaram os números do programa.", 400);
    const texto = JSON.stringify(fatos);
    if (texto.length > 8000) throw new ApiAuthError("Números demais.", 400);

    const hoje = hojeBrasil();
    const ref = db.collection("configuracoes").doc(DOC);
    // Trava: só um gera por vez; o resto recebe o que já existe.
    const decisao = await db.runTransaction(async (tx) => {
      const atual = (await tx.get(ref)).data() as (ResumoGuardado & { gerandoEm?: number }) | undefined;
      const agora = Date.now();
      if (atual?.gerandoEm && agora - atual.gerandoEm < TRAVA) return { gerar: false, atual };
      const deHoje = atual?.dia === hoje && !!atual.manchete;
      if (deHoje && (!corpo.atualizar || agora - (atual!.geradoEm ?? 0) < UMA_HORA)) return { gerar: false, atual };
      tx.set(ref, { gerandoEm: agora }, { merge: true });
      return { gerar: true, atual };
    });
    if (!decisao.gerar) {
      const a = decisao.atual;
      if (a?.dia === hoje && a.manchete) return Response.json({ resumo: limpar(a) });
      throw new ApiAuthError("O resumo está sendo escrito. Tente em alguns segundos.", 409);
    }

    try {
      const entrada = await chamarFerramentaDoClaude({
        modelos: [process.env.ANTHROPIC_MODEL_RESUMO, MODELOS_PADRAO.rapido, MODELOS_PADRAO.preciso],
        sistema: REGRAS_DO_RESUMO,
        ferramenta: FERRAMENTA_DO_RESUMO,
        conteudo: `Números do programa hoje (${fatos.diaDaSemana}, ${fatos.hoje}):\n${texto}`,
        maxTokens: 900,
        tempo: 20_000,
        rotulo: "resumo-do-dia",
      });
      const resumo = lerResumo(entrada);
      if (!resumo) throw new ApiAuthError("A IA não escreveu o resumo. Tente de novo.", 502);
      const guardado: ResumoGuardado = { ...resumo, dia: hoje, geradoEm: Date.now() };
      await ref.set({ ...guardado, gerandoEm: 0 });
      return Response.json({ resumo: guardado });
    } catch (e) {
      await ref.set({ gerandoEm: 0 }, { merge: true }).catch(() => undefined);
      throw e;
    }
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível escrever o resumo do dia.");
  }
}
