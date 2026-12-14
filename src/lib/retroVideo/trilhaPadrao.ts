"use client";

/**
 * A trilha padrão do comitê para o vídeo da retrospectiva: uma música que a
 * pessoa escolhe uma vez e fica guardada no navegador deste computador
 * (IndexedDB). Não vai para o portal (direitos da música e tamanho do arquivo).
 */

const BANCO = "atletas-trilha";
const LOJA = "trilha";
const CHAVE = "padrao";

export interface TrilhaPadrao {
  arquivo: Blob;
  nome: string;
  duracao: number;
}

function abrir(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((ok) => {
    try {
      const p = indexedDB.open(BANCO, 1);
      p.onupgradeneeded = () => p.result.createObjectStore(LOJA);
      p.onsuccess = () => ok(p.result);
      p.onerror = () => ok(null);
      p.onblocked = () => ok(null);
    } catch {
      ok(null);
    }
  });
}

async function naLoja<T>(modo: IDBTransactionMode, acao: (l: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const banco = await abrir();
  if (!banco) return null;
  return new Promise((ok) => {
    try {
      const t = banco.transaction(LOJA, modo);
      const pedido = acao(t.objectStore(LOJA));
      t.oncomplete = () => {
        banco.close();
        ok(pedido.result ?? null);
      };
      t.onerror = t.onabort = () => {
        banco.close();
        ok(null);
      };
    } catch {
      banco.close();
      ok(null);
    }
  });
}

export async function lerTrilhaPadrao(): Promise<TrilhaPadrao | null> {
  const v = await naLoja<TrilhaPadrao>("readonly", (l) => l.get(CHAVE));
  return v && v.arquivo instanceof Blob ? v : null;
}

export async function guardarTrilhaPadrao(t: TrilhaPadrao) {
  await naLoja("readwrite", (l) => l.put(t, CHAVE));
}

export async function apagarTrilhaPadrao() {
  await naLoja("readwrite", (l) => l.delete(CHAVE));
}
