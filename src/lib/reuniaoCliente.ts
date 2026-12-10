"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { codigoDinamico, gerarCodigoFixo, gerarSegredo, janelaDoCodigo, urlDoCheckin, type SegredoCheckinDoc } from "@/lib/reunioes";
import { useQrDataUrl } from "@/lib/useQrDataUrl";
import type { ReuniaoResultadosDoc } from "@/lib/reuniaoResultados";
import type { EventoDoc } from "@/lib/types";
import type { LeituraDaTabela } from "@/lib/tabelaNoSlide";

async function api<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sua sessão expirou. Entre novamente.");
  const resposta = await fetch(caminho, {
    ...init,
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json", ...init.headers },
  });
  const corpo = (await resposta.json().catch(() => ({}))) as T & { error?: string; conflito?: ConflitoDeEdicao };
  if (resposta.status === 409 && corpo.conflito) throw new ReuniaoAlteradaError(corpo.conflito);
  if (!resposta.ok) throw new Error(corpo.error || "Não foi possível concluir agora.");
  return corpo;
}

/** Quem salvou a reunião por último, quando outra pessoa (ou outra aba) salvou no meio da edição. */
export interface ConflitoDeEdicao {
  porNome: string | null;
  porUid: string | null;
  /** ISO. */
  em: string;
}

export class ReuniaoAlteradaError extends Error {
  constructor(readonly conflito: ConflitoDeEdicao) {
    super("Outra pessoa salvou esta reunião enquanto você editava.");
    this.name = "ReuniaoAlteradaError";
  }
}

export const listarReunioes = () =>
  api<{ reunioes: ReuniaoResultadosDoc[] }>("/api/reunioes-resultados").then((r) => r.reunioes);

/**
 * Salva e devolve o id e a nova versão (atualizadoEm). `base` é a versão que
 * esta tela abriu: se alguém salvou depois, dá ReuniaoAlteradaError em vez de
 * sobrescrever (com `forcar`, sobrescreve).
 */
export const salvarReuniao = (reuniao: Omit<ReuniaoResultadosDoc, "id"> & { id?: string }, opcoes: { base?: string | null; forcar?: boolean } = {}) =>
  api<{ id: string; atualizadoEm: string }>("/api/reunioes-resultados", {
    method: "POST",
    body: JSON.stringify({ ...reuniao, ...(opcoes.base ? { base: opcoes.base } : {}), ...(opcoes.forcar ? { forcar: true } : {}) }),
  });

export interface PresencaNaReuniao {
  uid: string;
  nome: string;
  secao: string | null;
}

/** Edição ao mesmo tempo: registra onde esta pessoa está e diz se a reunião mudou e quem mais está nela. */
export const sincronizarReuniao = (id: string, versao: string | null, secao: string | null) =>
  api<{ atualizadoEm: string | null; atualizadoPorNome: string | null; mudou: boolean; presentes: PresencaNaReuniao[] }>(
    `/api/reunioes-resultados/sync?id=${encodeURIComponent(id)}${versao ? `&versao=${encodeURIComponent(versao)}` : ""}${secao ? `&secao=${encodeURIComponent(secao)}` : ""}`,
  );

/** Uma reunião, como está agora no servidor. */
export const buscarReuniao = (id: string) =>
  api<{ reuniao: ReuniaoResultadosDoc }>(`/api/reunioes-resultados?id=${encodeURIComponent(id)}`).then((r) => r.reuniao);

export const apagarReuniao = (id: string) =>
  api("/api/reunioes-resultados", { method: "DELETE", body: JSON.stringify({ id }) });

export const enviarImagemSlide = (dataUrl: string) =>
  api<{ id: string }>("/api/reunioes-resultados/imagens", { method: "POST", body: JSON.stringify({ dataUrl }) }).then((r) => r.id);

/** As ideias com IA estão ligadas (há chave da API na Vercel)? */
export const iaDasIdeiasLigada = () => api<{ ia: boolean }>("/api/reunioes-resultados/ideias").then((r) => r.ia);

/** Versões do slide propostas pela IA (só a estrutura vai para ela). */
/** Lê a tabela de um print com a IA (a imagem vai só para esta leitura). */
export const lerTabelaDoPrint = (imagem: string) => api<LeituraDaTabela>("/api/reunioes-resultados/ler-tabela", { method: "POST", body: JSON.stringify({ imagem }) });

/** Versões de um texto do slide reescritas pela IA (encurtar, corrigir, deixar direto). */
export const reescreverTexto = (texto: string, acao: "encurtar" | "corrigir" | "direto", maxLetras?: number | null) =>
  api<{ versoes: string[] }>("/api/reunioes-resultados/texto", { method: "POST", body: JSON.stringify({ texto, acao, maxLetras: maxLetras ?? undefined }) }).then((r) => r.versoes);

/** Título e capa (data URL) de um vídeo do YouTube ou do Vimeo. */
export const capaDoVideo = (url: string) => api<{ titulo: string; imagem: string | null }>("/api/reunioes-resultados/capa-video", { method: "POST", body: JSON.stringify({ url }) });

export const pedirIdeiasDaIA = (elementos: readonly unknown[]) =>
  api<{ propostas: { nome?: unknown; caixas?: unknown }[] }>("/api/reunioes-resultados/ideias", { method: "POST", body: JSON.stringify({ elementos }) }).then((r) => r.propostas);

const cacheImagens = new Map<string, string>();

/** Imagens dos slides livres (id → data URL), com cache da sessão. */
export function useImagensReuniao(ids: readonly string[]) {
  const [, forcar] = useState(0);
  const chave = [...new Set(ids)].sort().join(",");
  useEffect(() => {
    const faltam = chave.split(",").filter((id) => id && !cacheImagens.has(id));
    if (faltam.length === 0) return;
    let ativo = true;
    // O servidor devolve até 30 por pedido: pede em lotes.
    const lotes: string[][] = [];
    for (let i = 0; i < faltam.length; i += 30) lotes.push(faltam.slice(i, i + 30));
    void Promise.all(
      lotes.map((lote) =>
        api<{ imagens: Record<string, string> }>(`/api/reunioes-resultados/imagens?ids=${lote.join(",")}`)
          .then(({ imagens }) => {
            for (const [id, url] of Object.entries(imagens)) cacheImagens.set(id, url);
          })
          .catch(() => undefined),
      ),
    ).then(() => {
      if (ativo) forcar((n) => n + 1);
    });
    return () => {
      ativo = false;
    };
  }, [chave]);
  const out: Record<string, string> = {};
  for (const id of ids) {
    const url = cacheImagens.get(id);
    if (url) out[id] = url;
  }
  return out;
}

export function guardarImagemNoCache(id: string, dataUrl: string) {
  cacheImagens.set(id, dataUrl);
}

/**
 * QR de presença da reunião, igual ao da tela "Presença e QR code": código fixo
 * ou o dinâmico de 30 s. Sem a permissão de Eventos, o segredo não pode ser
 * lido e `semPermissao` volta verdadeiro.
 */
export function useQrPresenca(evento: EventoDoc | null) {
  const [segredo, setSegredo] = useState<{ id: string; dados: SegredoCheckinDoc | null; negado: boolean } | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const [dinamico, setDinamico] = useState<{ janela: number; codigo: string } | null>(null);
  const eventoId = evento?.id ?? null;
  const usaDinamico = evento?.checkin?.dinamico === true;

  useEffect(() => {
    if (!eventoId) return;
    let ativo = true;
    const ref = doc(db, "reunioes_checkin", eventoId);
    getDoc(ref)
      .then(async (s) => {
        if (s.exists()) return s.data() as SegredoCheckinDoc;
        // Reunião sem código ainda (nunca abriram a tela de presença): cria, igual àquela tela.
        const novo = { segredo: gerarSegredo(), codigoFixo: gerarCodigoFixo() };
        await setDoc(ref, { ...novo, atualizadoEm: serverTimestamp() });
        return novo;
      })
      .then((dados) => ativo && setSegredo({ id: eventoId, dados, negado: false }))
      .catch(() => ativo && setSegredo({ id: eventoId, dados: null, negado: true }));
    return () => {
      ativo = false;
    };
  }, [eventoId]);

  useEffect(() => {
    if (!usaDinamico) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [usaDinamico]);

  const atual = segredo?.id === eventoId ? segredo : null;
  const janela = janelaDoCodigo(agora);
  useEffect(() => {
    if (!usaDinamico || !atual?.dados) return;
    let ativo = true;
    codigoDinamico(atual.dados.segredo, janela).then((codigo) => ativo && setDinamico({ janela, codigo }));
    return () => {
      ativo = false;
    };
  }, [usaDinamico, atual?.dados, janela]);

  const codigo = !atual?.dados ? "" : usaDinamico ? (dinamico?.janela === janela ? dinamico.codigo : "") : atual.dados.codigoFixo;
  const origem = typeof window !== "undefined" ? window.location.origin : "";
  const qr = useQrDataUrl(codigo && eventoId ? urlDoCheckin(origem, eventoId, codigo) : "", 900);
  return { qr: qr || null, semPermissao: !!atual?.negado };
}

export interface PresenteNaReuniao {
  atletaId: string;
  nome: string;
  equipe: string;
}

/**
 * Quem já registrou presença na reunião, ao vivo (lançamentos de reunião
 * ligados ao evento, sem os estornados). Serve ao contador e ao sorteio.
 */
export function usePresentesNaReuniao(eventoId: string | null) {
  const [presentes, setPresentes] = useState<{ id: string; lista: PresenteNaReuniao[] } | null>(null);
  useEffect(() => {
    if (!eventoId) return;
    return onSnapshot(
      query(collection(db, "historico_pontos"), where("eventoId", "==", eventoId)),
      (snap) => {
        const porAtleta = new Map<string, PresenteNaReuniao>();
        for (const d of snap.docs) {
          const l = d.data() as { atletaId?: string; atletaNome?: string; equipe?: string; estornado?: boolean; tipoLancamento?: string };
          if (!l.atletaId || l.estornado || l.tipoLancamento !== "reuniao") continue;
          porAtleta.set(l.atletaId, { atletaId: l.atletaId, nome: l.atletaNome ?? "", equipe: l.equipe ?? "" });
        }
        setPresentes({ id: eventoId, lista: [...porAtleta.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")) });
      },
      () => setPresentes({ id: eventoId, lista: [] }),
    );
  }, [eventoId]);
  return eventoId && presentes?.id === eventoId ? presentes.lista : null;
}
