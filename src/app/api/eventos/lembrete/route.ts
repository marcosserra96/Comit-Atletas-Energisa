import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { proximoLembretePermitido, semResposta } from "@/lib/respostasEvento";
import type { AtletaDoc, EventoDoc } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hojeBrasil() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/**
 * GET ?evento=ID → ids de quem tem as notificações do portal ativas (algum
 * aparelho inscrito), para a tela mostrar quem não recebe o lembrete.
 */
export async function GET(request: Request) {
  try {
    const { db } = await authenticatedPermissionRequest(request, "eventos");
    const eventoId = new URL(request.url).searchParams.get("evento");
    if (!eventoId || eventoId.length > 200) throw new ApiAuthError("Evento inválido.", 400);
    const tokens = await db.collection("push_tokens").select("atletaId").get();
    const ids = [...new Set(tokens.docs.map((d) => String(d.data().atletaId || "")).filter(Boolean))];
    return Response.json({ comNotificacao: ids });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível ver quem tem as notificações ativas.");
  }
}

/**
 * POST { eventoId, simular? } → notificação no celular de quem ainda não
 * respondeu ao evento. A lista é montada aqui no servidor. Um envio a cada
 * 6 horas por evento. Com `simular`, só diz quantos receberiam.
 */
export async function POST(request: Request) {
  try {
    const { db, decodedToken, usuario } = await authenticatedPermissionRequest(request, "eventos");
    const corpo = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const eventoId = typeof corpo.eventoId === "string" && corpo.eventoId.length < 200 ? corpo.eventoId : "";
    if (!eventoId) throw new ApiAuthError("Evento inválido.", 400);
    const ref = db.collection("agenda_eventos").doc(eventoId);
    const snap = await ref.get();
    if (!snap.exists) throw new ApiAuthError("Este evento não está mais na agenda.", 404);
    const evento = { ...(snap.data() as EventoDoc), id: snap.id };
    if (evento.data < hojeBrasil()) throw new ApiAuthError("Este evento já passou.", 409);
    if (evento.cancelado) throw new ApiAuthError("Este evento foi cancelado.", 409);

    const [atletasSnap, ausenciasSnap] = await Promise.all([
      db.collection("atletas").where("ativo", "==", true).get(),
      db.collection("ausencias_eventos").where("eventoId", "==", eventoId).get(),
    ]);
    const atletas = atletasSnap.docs.map((d) => ({ ...(d.data() as AtletaDoc), id: d.id }));
    const avisaram = new Set(ausenciasSnap.docs.map((d) => String(d.data().atletaId || "")));
    const pendentes = semResposta(evento, atletas, avisaram);
    if (pendentes.length === 0) return Response.json({ pendentes: 0, atletas: 0, aparelhos: 0, enviados: 0 });

    const { enviarPush, aparelhosDoPublico, registrarEnvio } = await import("@/lib/server/push");
    const destino = { publico: "selecionados" as const, somente: new Set(pendentes.map((a) => a.id)) };
    if (corpo.simular === true) {
      const { atletas: comAviso } = await aparelhosDoPublico(db, destino);
      return Response.json({ pendentes: pendentes.length, atletas: comAviso, proximo: proximoLembretePermitido(evento.ultimoLembreteEm) });
    }
    const proximo = proximoLembretePermitido(evento.ultimoLembreteEm);
    if (proximo) {
      const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(proximo));
      throw new ApiAuthError(`Um lembrete já foi mandado há pouco. O próximo pode sair a partir das ${hora}.`, 429);
    }

    const [ano, mes, dia] = evento.data.split("-");
    const mensagem = {
      titulo: `Você vai? ${evento.titulo}`.slice(0, 60),
      corpo: `${dia}/${mes}/${ano}${evento.local ? ` · ${evento.local}` : ""}. Responda no portal se vai ou não, para o comitê se organizar.`.slice(0, 180),
      link: "/eventos",
      tag: `evento-resposta-${eventoId}`,
    };
    const resultado = await enviarPush(db, destino, mensagem);
    await ref.update({ ultimoLembreteEm: new Date().toISOString(), ultimoLembretePorNome: usuario.nome ?? "Comitê" });
    await registrarEnvio(db, {
      origem: "evento_resposta",
      mensagem,
      publico: "selecionados",
      resultado,
      destinatarios: pendentes.map((a) => a.nome),
      autorUid: decodedToken.uid,
      autorNome: usuario.nome,
    });
    return Response.json({ pendentes: pendentes.length, ...resultado });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível mandar o lembrete agora.");
  }
}
