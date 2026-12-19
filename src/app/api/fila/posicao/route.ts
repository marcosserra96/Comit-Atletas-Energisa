export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET: a posição de quem está na fila de espera (só a própria). O atleta não
 * lê o cadastro dos outros, por isso a conta é feita aqui; volta só números.
 */
export async function GET(request: Request) {
  try {
    const { authenticatedFirebaseRequest } = await import("@/lib/server/firebaseRequest");
    const { decodedToken, db } = await authenticatedFirebaseRequest(request);
    const usuario = await db.collection("usuarios").doc(decodedToken.uid).get();
    const atletaId = String(usuario.data()?.atletaId || "");
    if (!atletaId) return Response.json({ error: "Seu acesso ainda não foi liberado." }, { status: 403 });
    const atleta = await db.collection("atletas").doc(atletaId).get();
    const equipe = String(atleta.data()?.equipe || "");
    if (equipe !== "fila_corrida" && equipe !== "fila_bicicleta") return Response.json({ naFila: false });

    const fila = await db.collection("atletas").where("equipe", "==", equipe).get();
    // Mesma ordem da lista do comitê (Equipes › Filas de espera).
    const ordem = fila.docs
      .map((d) => ({ id: d.id, ordem: typeof d.data().ordemFila === "number" ? (d.data().ordemFila as number) : Number.MAX_SAFE_INTEGER, nome: String(d.data().nome || "") }))
      .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, "pt-BR"));
    const posicao = ordem.findIndex((a) => a.id === atletaId) + 1;
    return Response.json({ naFila: true, posicao, total: ordem.length });
  } catch (error) {
    const { apiErrorResponse } = await import("@/lib/server/firebaseRequest");
    return apiErrorResponse(error, "Não foi possível ver a posição na fila agora.");
  }
}
