import { Timestamp } from "firebase-admin/firestore";
import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { imagensDasCamadas, imagensDoLivre, validarReuniao, type CamadaDoSlide, type ReuniaoResultadosDoc, type SlideLivre } from "@/lib/reuniaoResultados";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COLECAO = "reunioes_resultados";

function paraApi(id: string, d: FirebaseFirestore.DocumentData): ReuniaoResultadosDoc {
  const em = d.atualizadoEm as Timestamp | undefined;
  return {
    id,
    titulo: d.titulo,
    periodo: d.periodo,
    eventoId: d.eventoId ?? null,
    secoes: d.secoes ?? [],
    livres: d.livres ?? [],
    novosIncluir: d.novosIncluir ?? [],
    novosExcluir: d.novosExcluir ?? [],
    // Sem os prêmios, as seções de "Premiação com critérios" sumiam no salvamento seguinte.
    premios: d.premios ?? [],
    excluidos: d.excluidos ?? [],
    numerosAte: d.numerosAte ?? null,
    numerosFechadosPorNome: d.numerosFechadosPorNome ?? null,
    notas: d.notas ?? {},
    tema: d.tema ?? {},
    textos: d.textos ?? {},
    tempos: d.tempos ?? {},
    contagem: d.contagem ?? { minutos: 5 },
    // Sem estes dois, o enquadramento das fotos e as camadas sumiam ao reabrir.
    enquadramentos: d.enquadramentos ?? {},
    camadas: d.camadas ?? {},
    ordemDosSlides: d.ordemDosSlides ?? [],
    slidesOcultos: d.slidesOcultos ?? [],
    atualizadoEm: em?.toDate ? em.toDate().toISOString() : null,
    atualizadoPorNome: d.atualizadoPorNome ?? null,
  };
}

/** GET → reuniões salvas (mais recentes primeiro). GET ?id= → uma reunião. */
export async function GET(request: Request) {
  try {
    const { db } = await authenticatedPermissionRequest(request, "informativo");
    const id = new URL(request.url).searchParams.get("id");
    if (id) {
      const snap = await db.collection(COLECAO).doc(id).get();
      if (!snap.exists) throw new ApiAuthError("Reunião não encontrada.", 404);
      return Response.json({ reuniao: paraApi(snap.id, snap.data()!) });
    }
    const snap = await db.collection(COLECAO).orderBy("atualizadoEm", "desc").limit(30).get();
    return Response.json({ reunioes: snap.docs.map((d) => paraApi(d.id, d.data())) });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível carregar as reuniões.");
  }
}

/**
 * POST { id?, base?, forcar?, ...reunião } → cria ou atualiza.
 * `base`: o atualizadoEm da versão que a pessoa abriu. Se alguém salvou
 * depois disso, responde 409 com quem e quando (nada é sobrescrito), a não
 * ser com `forcar`.
 */
export async function POST(request: Request) {
  try {
    const { db, decodedToken, usuario } = await authenticatedPermissionRequest(request, "informativo");
    const corpo = (await request.json().catch(() => ({}))) as { id?: unknown; base?: unknown; forcar?: unknown };
    const r = validarReuniao(corpo);
    if ("erro" in r) throw new ApiAuthError(r.erro, 400);
    const ref = typeof corpo.id === "string" && corpo.id ? db.collection(COLECAO).doc(corpo.id.slice(0, 60)) : db.collection(COLECAO).doc();
    const agora = Timestamp.now();
    const conflito = await db.runTransaction(async (t) => {
      const atual = await t.get(ref);
      if (atual.exists && typeof corpo.base === "string" && corpo.forcar !== true) {
        const em = atual.data()?.atualizadoEm as Timestamp | undefined;
        const naBase = em?.toDate ? em.toDate().toISOString() : null;
        if (naBase && naBase !== corpo.base) {
          return { porNome: (atual.data()?.atualizadoPorNome as string | null) ?? null, porUid: (atual.data()?.atualizadoPor as string | null) ?? null, em: naBase };
        }
      }
      t.set(ref, { ...r.dados, atualizadoEm: agora, atualizadoPor: decodedToken.uid, atualizadoPorNome: usuario.nome ?? null }, { merge: false });
      return null;
    });
    if (conflito) return Response.json({ error: "Outra pessoa salvou esta reunião enquanto você editava.", conflito }, { status: 409 });
    return Response.json({ id: ref.id, atualizadoEm: agora.toDate().toISOString() });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível salvar a reunião agora.");
  }
}

/** DELETE { id } → apaga a reunião e as imagens dos slides livres dela. */
export async function DELETE(request: Request) {
  try {
    const { db } = await authenticatedPermissionRequest(request, "informativo");
    const corpo = (await request.json().catch(() => ({}))) as { id?: unknown };
    if (typeof corpo.id !== "string" || !corpo.id) throw new ApiAuthError("Reunião inválida.", 400);
    const ref = db.collection(COLECAO).doc(corpo.id);
    const snap = await ref.get();
    const imagens = [
      ...new Set([
        ...((snap.data()?.livres ?? []) as SlideLivre[]).flatMap((l) => imagensDoLivre({ imagemId: l.imagemId ?? null, elementos: l.elementos, fundo: l.fundo })),
        ...imagensDasCamadas(snap.data()?.camadas as Record<string, CamadaDoSlide> | undefined),
      ]),
    ];
    const batch = db.batch();
    batch.delete(ref);
    for (const id of imagens) batch.delete(db.collection("reunioes_imagens").doc(id));
    await batch.commit();
    return Response.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível apagar a reunião agora.");
  }
}
