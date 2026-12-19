import { FieldValue } from "firebase-admin/firestore";
import { extrasDaFila, lerDadosDaFila } from "@/lib/pedidoDeAcesso";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST { modalidade, empresa, localidade, telefone } logo depois de criar a
 * conta pela opção "Quero participar": marca o próprio pedido como pedido de
 * entrada na fila de espera. Só vale para quem ainda não tem acesso e com o
 * pedido em análise (ou ainda não criado: a sessão pode demorar a abri-lo).
 */
export async function POST(request: Request) {
  try {
    const { authenticatedFirebaseRequest } = await import("@/lib/server/firebaseRequest");
    const { decodedToken, db } = await authenticatedFirebaseRequest(request);
    const dados = lerDadosDaFila(await request.json().catch(() => null));
    if (!dados) return Response.json({ error: "Confira modalidade, empresa, cidade e telefone." }, { status: 400 });
    const email = decodedToken.email?.trim().toLowerCase();
    if (!email) return Response.json({ error: "Conta sem e-mail." }, { status: 400 });

    const uid = decodedToken.uid;
    if ((await db.collection("usuarios").doc(uid).get()).exists) {
      return Response.json({ error: "Seu acesso já está liberado." }, { status: 409 });
    }
    const ref = db.collection("solicitacoes_acesso").doc(uid);
    await db.runTransaction(async (t) => {
      const atual = await t.get(ref);
      if (atual.exists && atual.data()?.status !== "pendente") throw Object.assign(new Error("fechado"), { status: 409 });
      const extras = extrasDaFila(dados);
      if (atual.exists) t.update(ref, { ...extras, atualizadoEm: FieldValue.serverTimestamp() });
      else
        t.set(ref, {
          uid,
          nome: decodedToken.name?.trim() || email.split("@")[0],
          email,
          status: "pendente",
          criadoEm: FieldValue.serverTimestamp(),
          ...extras,
        });
    });
    return Response.json({ ok: true });
  } catch (error) {
    if ((error as { status?: number }).status === 409) {
      return Response.json({ error: "Seu pedido já foi analisado pelo Comitê." }, { status: 409 });
    }
    const { apiErrorResponse } = await import("@/lib/server/firebaseRequest");
    return apiErrorResponse(error, "Não foi possível enviar o pedido para a fila agora.");
  }
}
