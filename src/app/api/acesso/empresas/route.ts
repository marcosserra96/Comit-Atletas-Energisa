import { DOC_EMPRESAS_DO_GRUPO, normalizarEmpresas } from "@/lib/empresasDoGrupo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET (sem login): as empresas do grupo para escolher no pedido da fila de
 * espera. Só os nomes, que não são dado pessoal; quem pede ainda não tem conta.
 */
export async function GET() {
  try {
    const { getFirebaseAdmin } = await import("@/lib/firebaseAdmin");
    const { db } = getFirebaseAdmin();
    const snap = await db.collection("configuracoes").doc(DOC_EMPRESAS_DO_GRUPO).get();
    return Response.json(
      { empresas: normalizarEmpresas(snap.data()?.lista) },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=60" } },
    );
  } catch (error) {
    const { apiErrorResponse } = await import("@/lib/server/firebaseRequest");
    return apiErrorResponse(error, "Não foi possível carregar as empresas agora.");
  }
}
