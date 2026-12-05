import { Timestamp } from "firebase-admin/firestore";
import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { acrescentarAnalise, validarReuniao } from "@/lib/reuniaoResultados";
import { consultaValida } from "@/lib/slidePersonalizado";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST { reuniaoId, consulta, nome } → acrescenta à apresentação um slide
 * personalizado com a análise (antes do encerramento). Quem estiver com a
 * apresentação aberta vê o aviso de "outra pessoa salvou" e recarrega.
 */
export async function POST(request: Request) {
  try {
    const { db, decodedToken, usuario } = await authenticatedPermissionRequest(request, "informativo");
    const corpo = (await request.json().catch(() => ({}))) as { reuniaoId?: unknown; consulta?: unknown; nome?: unknown };
    const id = typeof corpo.reuniaoId === "string" && corpo.reuniaoId.length < 80 ? corpo.reuniaoId : "";
    if (!id) throw new ApiAuthError("Escolha a apresentação.", 400);
    if (!consultaValida(corpo.consulta)) throw new ApiAuthError("Análise inválida.", 400);
    const nome = typeof corpo.nome === "string" ? corpo.nome : "";
    const ref = db.collection("reunioes_resultados").doc(id);
    const slideId = await db.runTransaction(async (t) => {
      const snap = await t.get(ref);
      if (!snap.exists) throw new ApiAuthError("Apresentação não encontrada.", 404);
      const atual = snap.data()!;
      const { reuniao, id: novo } = acrescentarAnalise({ secoes: atual.secoes ?? [], livres: atual.livres ?? [] }, { consulta: corpo.consulta as string, nome });
      // Passa pela mesma validação do salvamento normal.
      const v = validarReuniao({ ...atual, secoes: reuniao.secoes, livres: reuniao.livres });
      if ("erro" in v) throw new ApiAuthError(v.erro, 400);
      t.update(ref, { secoes: v.dados.secoes, livres: v.dados.livres, atualizadoEm: Timestamp.now(), atualizadoPor: decodedToken.uid, atualizadoPorNome: usuario.nome ?? null });
      return novo;
    });
    return Response.json({ slideId });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível levar a análise para a apresentação.");
  }
}
