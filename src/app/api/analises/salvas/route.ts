import { FieldValue, type Timestamp } from "firebase-admin/firestore";
import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { validarAnaliseSalva, type AnaliseSalva } from "@/lib/analises/salvas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COLECAO = "analises_salvas";

function paraApi(id: string, d: FirebaseFirestore.DocumentData): AnaliseSalva {
  const em = d.criadoEm as Timestamp | undefined;
  return { id, nome: String(d.nome || ""), consulta: String(d.consulta || ""), criadoPorNome: d.criadoPorNome ?? null, criadoEm: em?.toDate ? em.toDate().toISOString() : null };
}

/** GET → análises salvas pelo comitê (visíveis para todos com acesso a Análises). */
export async function GET(request: Request) {
  try {
    const { db } = await authenticatedPermissionRequest(request, "analises");
    const snap = await db.collection(COLECAO).limit(200).get();
    const lista = snap.docs.map((d) => paraApi(d.id, d.data())).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return Response.json({ analises: lista });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível carregar as análises salvas.");
  }
}

/** POST { nome, consulta } → salva (mesmo nome substitui). */
export async function POST(request: Request) {
  try {
    const { db, decodedToken, usuario } = await authenticatedPermissionRequest(request, "analises");
    const v = validarAnaliseSalva(await request.json().catch(() => ({})));
    if ("erro" in v) throw new ApiAuthError(v.erro, 400);
    const mesmoNome = await db.collection(COLECAO).where("nomeBusca", "==", v.nomeBusca).limit(1).get();
    const ref = mesmoNome.empty ? db.collection(COLECAO).doc() : mesmoNome.docs[0].ref;
    await ref.set({
      nome: v.nome,
      nomeBusca: v.nomeBusca,
      consulta: v.consulta,
      criadoPor: decodedToken.uid,
      criadoPorNome: usuario.nome ?? null,
      criadoEm: FieldValue.serverTimestamp(),
    });
    return Response.json({ id: ref.id, substituiu: !mesmoNome.empty });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível salvar a análise agora.");
  }
}

/** DELETE { id } */
export async function DELETE(request: Request) {
  try {
    const { db } = await authenticatedPermissionRequest(request, "analises");
    const { id } = (await request.json().catch(() => ({}))) as { id?: unknown };
    if (typeof id !== "string" || !id || id.length > 100) throw new ApiAuthError("Análise inválida.", 400);
    await db.collection(COLECAO).doc(id).delete();
    return Response.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível apagar a análise agora.");
  }
}
