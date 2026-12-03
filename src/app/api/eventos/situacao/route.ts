import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { avisoDaMudanca, dataValida, mudancaAoAdiar } from "@/lib/eventosSituacao";
import type { EventoDoc } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST { eventoId, acao: "cancelar" | "adiar" | "reativar", novaData?, motivo?, avisar? }
 * Cancela, adia (nova data) ou desfaz o cancelamento. Com `avisar`, quem tinha
 * confirmado recebe a notificação no celular. Responde quantos foram avisados.
 */
export async function POST(request: Request) {
  try {
    const { db, decodedToken, usuario } = await authenticatedPermissionRequest(request, "eventos");
    const { FieldValue } = await import("firebase-admin/firestore");
    const corpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const eventoId = typeof corpo.eventoId === "string" && corpo.eventoId.length < 200 ? corpo.eventoId : "";
    const acao = corpo.acao === "cancelar" || corpo.acao === "adiar" || corpo.acao === "reativar" ? corpo.acao : null;
    const motivo = typeof corpo.motivo === "string" ? corpo.motivo.trim().slice(0, 120) : "";
    if (!eventoId || !acao) throw new ApiAuthError("Pedido inválido.", 400);

    const ref = db.collection("agenda_eventos").doc(eventoId);
    const snap = await ref.get();
    if (!snap.exists) throw new ApiAuthError("Este evento não está mais na agenda.", 404);
    const evento = { ...(snap.data() as EventoDoc), id: snap.id };
    const porNome = usuario.nome ?? "Comitê";

    if (acao === "reativar") {
      await ref.update({ cancelado: FieldValue.delete(), atualizadoEm: FieldValue.serverTimestamp() });
      return Response.json({ avisados: 0 });
    }
    if (acao === "cancelar") {
      await ref.update({
        cancelado: { em: new Date().toISOString(), porNome, ...(motivo ? { motivo } : {}) },
        realizado: FieldValue.delete(),
        atualizadoEm: FieldValue.serverTimestamp(),
      });
    } else {
      const novaData = corpo.novaData;
      if (!dataValida(novaData)) throw new ApiAuthError("Escolha a nova data do evento.", 400);
      if (novaData === evento.data) throw new ApiAuthError("A nova data é igual à atual.", 400);
      await ref.update({
        ...mudancaAoAdiar(evento, novaData),
        cancelado: FieldValue.delete(),
        realizado: FieldValue.delete(),
        atualizadoEm: FieldValue.serverTimestamp(),
      });
    }

    const inscritos = [...new Set((evento.inscritos ?? []).filter(Boolean))];
    if (corpo.avisar !== true || inscritos.length === 0) return Response.json({ avisados: 0 });
    const { enviarPush, registrarEnvio } = await import("@/lib/server/push");
    const texto = avisoDaMudanca(evento, acao, typeof corpo.novaData === "string" ? corpo.novaData : undefined, motivo);
    const mensagem = { ...texto, link: "/eventos", tag: `evento-mudanca-${eventoId}` };
    const resultado = await enviarPush(db, { publico: "selecionados", somente: new Set(inscritos) }, mensagem);
    await registrarEnvio(db, { origem: "evento_mudanca", mensagem, publico: "selecionados", resultado, autorUid: decodedToken.uid, autorNome: porNome });
    return Response.json({ avisados: resultado.atletas });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível mudar o evento agora.");
  }
}
