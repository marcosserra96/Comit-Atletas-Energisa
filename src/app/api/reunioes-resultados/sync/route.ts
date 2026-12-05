import { Timestamp } from "firebase-admin/firestore";
import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Quem não dá sinal há mais que isso saiu da apresentação. */
const AUSENTE_MS = 25_000;
/** A presença de cada um é regravada no máximo a cada… */
const REGRAVAR_MS = 8_000;

export interface PresencaNaReuniao {
  uid: string;
  nome: string;
  /** Seção aberta no editor (null = na lista). */
  secao: string | null;
}

/**
 * GET ?id=…&versao=…&secao=… → a versão salva agora, a reunião inteira só se
 * mudou desde `versao`, e quem mais está com ela aberta. Também registra que
 * esta pessoa está aqui (e em qual slide). Chamado a cada poucos segundos
 * pela tela de edição.
 */
export async function GET(request: Request) {
  try {
    const { db, decodedToken, usuario } = await authenticatedPermissionRequest(request, "informativo");
    const url = new URL(request.url);
    const id = url.searchParams.get("id") ?? "";
    if (!id || id.length > 80) throw new ApiAuthError("Reunião inválida.", 400);
    const versao = url.searchParams.get("versao");
    const secaoBruta = url.searchParams.get("secao");
    const secao = secaoBruta && secaoBruta.length < 120 ? secaoBruta : null;

    const ref = db.collection("reunioes_resultados").doc(id);
    const refPresenca = db.collection("reunioes_presenca").doc(id);
    const [snap, presenca] = await Promise.all([ref.get(), refPresenca.get()]);
    if (!snap.exists) throw new ApiAuthError("Reunião não encontrada.", 404);

    const agora = Date.now();
    const pessoas = (presenca.data()?.pessoas ?? {}) as Record<string, { nome?: string; secao?: string | null; em?: number }>;
    const minha = pessoas[decodedToken.uid];
    if (!minha || (minha.secao ?? null) !== secao || agora - (minha.em ?? 0) > REGRAVAR_MS) {
      // Só os presentes ficam no documento (quem saiu é tirado aqui).
      const vivos = Object.fromEntries(Object.entries(pessoas).filter(([uid, p]) => uid !== decodedToken.uid && agora - (p.em ?? 0) < AUSENTE_MS));
      await refPresenca.set({ pessoas: { ...vivos, [decodedToken.uid]: { nome: usuario.nome ?? "Alguém", secao, em: agora } } });
    }
    const presentes: PresencaNaReuniao[] = Object.entries(pessoas)
      .filter(([uid, p]) => uid !== decodedToken.uid && agora - (p.em ?? 0) < AUSENTE_MS)
      .map(([uid, p]) => ({ uid, nome: p.nome ?? "Alguém", secao: p.secao ?? null }));

    const d = snap.data()!;
    const em = d.atualizadoEm as Timestamp | undefined;
    const atualizadoEm = em?.toDate ? em.toDate().toISOString() : null;
    return Response.json({ atualizadoEm, atualizadoPorNome: d.atualizadoPorNome ?? null, mudou: !!atualizadoEm && atualizadoEm !== versao, presentes });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível sincronizar agora.");
  }
}
