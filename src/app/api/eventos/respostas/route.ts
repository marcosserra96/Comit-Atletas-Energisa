import { FieldValue } from "firebase-admin/firestore";
import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { idAusenciaEvento, validarAusenciaEvento } from "@/lib/ausenciasEvento";
import type { RespostaPeloComite } from "@/lib/respostasEvento";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST { eventoId, atletaId, resposta: "vai" | "nao-vai" | "limpar", motivo?, detalhe? }
 * O comitê registra a resposta no lugar do atleta (ele avisou no WhatsApp ou
 * pessoalmente). Fica anotado quem registrou; se o atleta responder depois
 * pelo portal, vale a resposta dele.
 */
export async function POST(request: Request) {
  try {
    const { db, usuario } = await authenticatedPermissionRequest(request, "eventos");
    const corpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const eventoId = typeof corpo.eventoId === "string" && corpo.eventoId.length < 200 ? corpo.eventoId : "";
    const atletaId = typeof corpo.atletaId === "string" && corpo.atletaId.length < 200 ? corpo.atletaId : "";
    const resposta = corpo.resposta as RespostaPeloComite;
    if (!eventoId || !atletaId || !["vai", "nao-vai", "limpar"].includes(resposta)) throw new ApiAuthError("Resposta inválida.", 400);

    const ref = db.collection("agenda_eventos").doc(eventoId);
    const [evento, atleta] = await Promise.all([ref.get(), db.collection("atletas").doc(atletaId).get()]);
    if (!evento.exists) throw new ApiAuthError("Este evento não está mais na agenda.", 404);
    if (!atleta.exists) throw new ApiAuthError("Atleta não encontrado.", 404);

    const ausencia = db.collection("ausencias_eventos").doc(idAusenciaEvento(eventoId, atletaId));
    const registro = { resposta, porNome: usuario.nome ?? "Comitê", em: new Date().toISOString() };
    const batch = db.batch();
    if (resposta === "vai") {
      batch.delete(ausencia);
      batch.update(ref, { inscritos: FieldValue.arrayUnion(atletaId), [`respostasDoComite.${atletaId}`]: registro });
    } else if (resposta === "nao-vai") {
      const dados = validarAusenciaEvento({ motivo: corpo.motivo ?? "outro", detalhe: corpo.detalhe ?? "" });
      if ("erro" in dados) throw new ApiAuthError(dados.erro, 400);
      batch.set(ausencia, {
        eventoId,
        atletaId,
        dataEvento: evento.data()?.data ?? null,
        motivo: dados.motivo,
        detalhe: dados.detalhe,
        registradoPorNome: registro.porNome,
        atualizadoEm: FieldValue.serverTimestamp(),
      });
      batch.update(ref, { inscritos: FieldValue.arrayRemove(atletaId), [`respostasDoComite.${atletaId}`]: registro });
    } else {
      batch.delete(ausencia);
      batch.update(ref, { inscritos: FieldValue.arrayRemove(atletaId), [`respostasDoComite.${atletaId}`]: FieldValue.delete() });
    }
    await batch.commit();
    return Response.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível registrar a resposta agora.");
  }
}
