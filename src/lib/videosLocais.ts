"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";

/**
 * Vídeos escolhidos no computador para os slides, como na retrospectiva:
 * nunca vão para o portal. Ficam guardados no próprio navegador deste
 * computador (IndexedDB) e tocam daqui; recarregar a página ou reabrir o
 * navegador não perde nada. Em outro computador, é preciso escolher o
 * arquivo de novo (o slide avisa).
 */

const BANCO = "atletas-videos";
const LOJA = "videos";

interface Guardado {
  blob: Blob;
  nome: string;
  salvoEm: number;
}

/** url: object URL pronto; null: não está neste computador; undefined: ainda procurando. */
const urls = new Map<string, string | null>();
const ouvintes = new Set<() => void>();
let versao = 0;

function avisar() {
  versao++;
  ouvintes.forEach((o) => o());
}

function abrirBanco(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((ok) => {
    try {
      const pedido = indexedDB.open(BANCO, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore(LOJA);
      pedido.onsuccess = () => ok(pedido.result);
      pedido.onerror = () => ok(null);
      pedido.onblocked = () => ok(null);
    } catch {
      ok(null);
    }
  });
}

async function naLoja<T>(modo: IDBTransactionMode, acao: (loja: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const banco = await abrirBanco();
  if (!banco) return null;
  return new Promise((ok, falha) => {
    try {
      const t = banco.transaction(LOJA, modo);
      const pedido = acao(t.objectStore(LOJA));
      t.oncomplete = () => {
        banco.close();
        ok(pedido.result ?? null);
      };
      t.onerror = t.onabort = () => {
        banco.close();
        falha(t.error ?? new Error("IndexedDB"));
      };
    } catch (e) {
      banco.close();
      falha(e);
    }
  });
}

const procurando = new Set<string>();
async function procurar(id: string) {
  if (urls.has(id) || procurando.has(id)) return;
  procurando.add(id);
  const g = await naLoja<Guardado | undefined>("readonly", (l) => l.get(id) as IDBRequest<Guardado | undefined>).catch(() => null);
  procurando.delete(id);
  urls.set(id, g?.blob ? URL.createObjectURL(g.blob) : null);
  avisar();
}

/** O vídeo deste id, se estiver neste computador (undefined enquanto procura). */
export function useVideoLocal(id: string | null): string | null | undefined {
  useEffect(() => {
    if (id) void procurar(id);
  }, [id]);
  useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => ouvintes.delete(o);
    },
    () => versao,
    () => 0,
  );
  return id ? urls.get(id) : null;
}

/** Para a revisão antes de apresentar: procura os ids e diz quais faltam neste computador. */
export function useVideosLocaisQueFaltam(ids: readonly string[]): string[] {
  const chave = ids.join(",");
  useEffect(() => {
    for (const id of chave.split(",")) if (id) void procurar(id);
  }, [chave]);
  useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => ouvintes.delete(o);
    },
    () => versao,
    () => 0,
  );
  const faltam = ids.filter((id) => urls.get(id) === null).join(",");
  // Mesma lista enquanto nada muda (quem usa pode pôr nas dependências).
  return useMemo(() => (faltam ? faltam.split(",") : []), [faltam]);
}

export interface VideoPreparado {
  id: string;
  nome: string;
  duracao: number;
  /** Um quadro do vídeo (JPEG, data URL) para a capa no editor, no PDF e no PowerPoint. */
  capa: string | null;
}

/** Abre o vídeo, confere se o navegador toca, tira um quadro para a capa. */
function lerVideo(url: string): Promise<{ duracao: number; capa: string | null }> {
  return new Promise((ok, falha) => {
    const v = document.createElement("video");
    v.muted = true;
    v.preload = "auto";
    v.playsInline = true;
    let pronto = false;
    const tempo = window.setTimeout(() => !pronto && falha(new Error("O vídeo demorou demais para abrir.")), 20_000);
    v.onerror = () => {
      window.clearTimeout(tempo);
      falha(new Error("Esse vídeo não toca no navegador. Use MP4 (H.264) ou WebM; vídeos .mov do iPhone às vezes precisam ser convertidos."));
    };
    v.onloadedmetadata = () => {
      // Um quadro um pouco depois do começo (o primeiro costuma ser preto).
      v.currentTime = Math.min(1, (v.duration || 0) / 3);
    };
    v.onseeked = () => {
      pronto = true;
      window.clearTimeout(tempo);
      let capa: string | null = null;
      try {
        const lado = 1280;
        const escala = Math.min(1, lado / Math.max(v.videoWidth, v.videoHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(v.videoWidth * escala));
        c.height = Math.max(1, Math.round(v.videoHeight * escala));
        c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
        capa = c.toDataURL("image/jpeg", 0.8);
      } catch {
        capa = null;
      }
      ok({ duracao: Number.isFinite(v.duration) ? v.duration : 0, capa });
    };
    v.src = url;
  });
}

/** Guarda o vídeo neste computador e devolve o id para o slide. */
export async function guardarVideoLocal(arquivo: File): Promise<VideoPreparado> {
  if (!arquivo.type.startsWith("video/") && !/\.(mp4|webm|m4v|mov|ogv)$/i.test(arquivo.name)) throw new Error("Escolha um arquivo de vídeo (MP4 ou WebM).");
  const url = URL.createObjectURL(arquivo);
  try {
    const { duracao, capa } = await lerVideo(url);
    const id = `vl-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    try {
      await naLoja("readwrite", (l) => l.put({ blob: arquivo, nome: arquivo.name, salvoEm: Date.now() } satisfies Guardado, id));
    } catch {
      throw new Error("Não há espaço no navegador para guardar esse vídeo. Libere espaço ou use um vídeo menor.");
    }
    urls.set(id, url);
    avisar();
    return { id, nome: arquivo.name.replace(/\.[^.]+$/, ""), duracao, capa };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}
