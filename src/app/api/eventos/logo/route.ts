import { ApiAuthError, apiErrorResponse, authenticatedFirebaseRequest, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COLECAO = "agenda_eventos_logos";
/** Data URL de imagem (PNG/WebP/JPEG/SVG), até ~700 KB. */
const LOGO = /^data:image\/(png|webp|jpeg|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const MAXIMO = 720_000;

/** GET ?ids=a,b → { logos: { id: dataUrl } }. Qualquer pessoa com acesso. */
export async function GET(request: Request) {
  try {
    const { db, decodedToken } = await authenticatedFirebaseRequest(request);
    if (!(await db.collection("usuarios").doc(decodedToken.uid).get()).exists) throw new ApiAuthError("Seu acesso ainda não foi liberado.", 403);
    const ids = [...new Set((new URL(request.url).searchParams.get("ids") ?? "").split(",").filter((id) => id && id.length < 200))].slice(0, 100);
    if (ids.length === 0) return Response.json({ logos: {} });
    const docs = await db.getAll(...ids.map((id) => db.collection(COLECAO).doc(id)));
    const logos: Record<string, string> = {};
    for (const d of docs) {
      const url = d.data()?.dataUrl;
      if (typeof url === "string") logos[d.id] = url;
    }
    return Response.json({ logos }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível carregar as logos.");
  }
}

/** POST { eventoId, dataUrl | null }: o comitê (Eventos) põe, troca ou tira a logo. */
export async function POST(request: Request) {
  try {
    const { db } = await authenticatedPermissionRequest(request, "eventos");
    const { FieldValue } = await import("firebase-admin/firestore");
    const corpo = (await request.json().catch(() => ({}))) as { eventoId?: unknown; dataUrl?: unknown };
    const eventoId = typeof corpo.eventoId === "string" && corpo.eventoId.length < 200 ? corpo.eventoId : "";
    if (!eventoId) throw new ApiAuthError("Evento inválido.", 400);
    const dataUrl = corpo.dataUrl === null ? null : typeof corpo.dataUrl === "string" ? corpo.dataUrl : undefined;
    if (dataUrl === undefined || (dataUrl !== null && (dataUrl.length > MAXIMO || !LOGO.test(dataUrl)))) {
      throw new ApiAuthError("Imagem inválida ou grande demais.", 400);
    }
    const eventoRef = db.collection("agenda_eventos").doc(eventoId);
    if (!(await eventoRef.get()).exists) throw new ApiAuthError("Este evento não está mais na agenda.", 404);
    const batch = db.batch();
    if (dataUrl) {
      batch.set(db.collection(COLECAO).doc(eventoId), { dataUrl, atualizadoEm: FieldValue.serverTimestamp() });
      batch.update(eventoRef, { logoVersao: Date.now() });
    } else {
      batch.delete(db.collection(COLECAO).doc(eventoId));
      batch.update(eventoRef, { logoVersao: FieldValue.delete() });
    }
    await batch.commit();
    return Response.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível salvar a logo agora.");
  }
}
