"use client";

import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { FOTO_LADO } from "@/lib/fotoRegras";
import { idDoAtleta } from "@/lib/modalidade";

/**
 * Reduz a imagem no próprio aparelho antes de enviar: corrige a rotação da
 * câmera, recorta no centro quando `quadrada` e devolve um JPEG em data URL.
 */
export async function reduzirImagem(
  arquivo: File,
  { lado, quadrada = false, qualidade = 0.82 }: { lado: number; quadrada?: boolean; qualidade?: number },
): Promise<string> {
  if (!arquivo.type.startsWith("image/")) throw new Error("Escolha uma imagem (JPG ou PNG).");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Não foi possível abrir esta imagem. Tente outra foto.");
  }
  const { width: w, height: h } = bitmap;
  let sx = 0, sy = 0, sw = w, sh = h;
  if (quadrada) {
    const m = Math.min(w, h);
    sx = (w - m) / 2;
    sy = (h - m) / 2;
    sw = sh = m;
  }
  const escala = Math.min(1, lado / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * escala);
  canvas.height = Math.round(sh * escala);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não conseguiu preparar a imagem.");
  ctx.fillStyle = "#ffffff"; // PNG transparente vira fundo branco no JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", qualidade);
}

/**
 * Imagem para o slide personalizado: até `lado` px e `maximo` bytes. Logo ou
 * figura com fundo transparente continua transparente (PNG); foto vira JPEG.
 * Devolve também a proporção, para o elemento nascer no formato da imagem.
 */
export async function prepararImagemSlide(arquivo: File, { lado, maximo }: { lado: number; maximo: number }): Promise<{ dataUrl: string; proporcao: number }> {
  if (!arquivo.type.startsWith("image/")) throw new Error("Escolha uma imagem (JPG, PNG ou SVG).");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  } catch {
    // SVG não abre direto em todo navegador: passa por um <img>.
    const url = URL.createObjectURL(arquivo);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      bitmap = await createImageBitmap(img);
    } catch {
      throw new Error("Não foi possível abrir esta imagem. Tente outra.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const proporcao = bitmap.width / Math.max(1, bitmap.height);
  const desenhar = (limite: number) => {
    const escala = Math.min(1, limite / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * escala));
    canvas.height = Math.max(1, Math.round(bitmap.height * escala));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Seu navegador não conseguiu preparar a imagem.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { canvas, ctx };
  };
  try {
    const primeira = desenhar(lado);
    // Transparência: algum pixel com alfa abaixo de 250 (amostra em grade).
    const { width: w, height: h } = primeira.canvas;
    const px = primeira.ctx.getImageData(0, 0, w, h).data;
    const passo = Math.max(1, Math.floor((w * h) / 40000));
    let transparente = false;
    for (let i = 3; i < px.length; i += 4 * passo) {
      if (px[i] < 250) {
        transparente = true;
        break;
      }
    }
    for (let limite = lado; limite >= 320; limite = Math.round(limite * 0.8)) {
      const { canvas } = limite === lado ? primeira : desenhar(limite);
      const dataUrl = transparente ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.86);
      if (dataUrl.length <= maximo) return { dataUrl, proporcao };
    }
    throw new Error("A imagem ficou grande demais. Tente uma versão menor.");
  } finally {
    bitmap.close();
  }
}

async function api<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sua sessão expirou. Entre novamente.");
  const resposta = await fetch(caminho, {
    ...init,
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json", ...init.headers },
  });
  const corpo = (await resposta.json().catch(() => ({}))) as T & { error?: string };
  if (!resposta.ok) throw new Error(corpo.error || "Não foi possível concluir agora.");
  return corpo;
}

// Cache da sessão: id → { versão, foto ou null (sem foto) }. A versão vem do cadastro (fotoVersao).
const cache = new Map<string, { versao: number; url: string | null }>();
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

// Pedidos de várias telas/linhas no mesmo instante viram uma chamada só.
const fila = new Map<string, number>();
const emVoo = new Set<string>();
let agendado: ReturnType<typeof setTimeout> | null = null;

function pedir(id: string, versao: number) {
  if (emVoo.has(id)) return; // já está sendo buscada; a resposta avisa todas as telas
  fila.set(id, Math.max(versao, fila.get(id) ?? 0));
  if (agendado) return;
  agendado = setTimeout(() => void buscarFila(), 25);
}

async function buscarFila() {
  agendado = null;
  const itens = [...fila.entries()];
  fila.clear();
  itens.forEach(([id]) => emVoo.add(id));
  for (let i = 0; i < itens.length; i += 150) {
    const lote = itens.slice(i, i + 150);
    // A versão vai na URL: trocar a foto muda o endereço e o navegador não reaproveita a antiga do cache.
    const versoes = lote.map(([, v]) => v).join(".");
    try {
      const { fotos } = await api<{ fotos: Record<string, string> }>(`/api/fotos/atletas?ids=${lote.map(([id]) => id).join(",")}&v=${versoes}`);
      for (const [id, versao] of lote) cache.set(id, { versao, url: fotos[id] ?? null });
    } catch {
      // Sem foto, o avatar mostra as iniciais (tenta de novo na próxima vez que a tela pedir).
    }
    lote.forEach(([id]) => emVoo.delete(id));
  }
  avisar();
}

export async function salvarFotoAtleta(atletaId: string, dataUrl: string | null) {
  await api("/api/fotos/atletas", { method: "POST", body: JSON.stringify({ atletaId, dataUrl }) });
  cache.set(atletaId, { versao: Date.now(), url: dataUrl });
  avisar();
}

function useAvisos() {
  const [, forcar] = useState(0);
  useEffect(() => {
    const f = () => forcar((n) => n + 1);
    ouvintes.add(f);
    return () => {
      ouvintes.delete(f);
    };
  }, []);
}

/**
 * Pessoa para buscar foto:
 * - com `fotoVersao` (cadastro completo): busca quando a versão é nova; sem o campo, não tem foto;
 * - `porId: true` (lista que só conhece o id, ex.: confirmados de evento): busca uma vez pelo id.
 */
export type PessoaComFoto = { id: string; fotoVersao?: number | null; porId?: boolean };

// Quem trocou de modalidade aparece também como `id~modalidade`: a foto é a mesma.
const precisa = (p: PessoaComFoto) => {
  const id = idDoAtleta(p.id);
  if (p.porId) return !cache.has(id);
  return !!p.fotoVersao && (cache.get(id)?.versao ?? 0) < p.fotoVersao;
};

/** Fotos de uma lista de pessoas: id → data URL (só de quem tem foto). */
export function useFotosAtletas(pessoas: readonly PessoaComFoto[]) {
  useAvisos();
  const chave = pessoas
    .filter((p) => p.porId || p.fotoVersao)
    .map((p) => `${p.id}:${p.porId ? "id" : p.fotoVersao}`)
    .sort()
    .join(",");
  useEffect(() => {
    if (!chave) return;
    for (const p of pessoas) if (precisa(p)) pedir(idDoAtleta(p.id), p.porId ? 0 : (p.fotoVersao ?? 0));
    // `pessoas` muda de identidade a cada render; a chave resume o que importa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  // Calculado a cada render (barato): o cache muda fora do React e `avisar` re-renderiza.
  const out: Record<string, string> = {};
  for (const p of pessoas) {
    const c = cache.get(idDoAtleta(p.id));
    if (c?.url && (p.porId || p.fotoVersao)) out[p.id] = c.url;
  }
  return out;
}

/** Foto de uma pessoa só (barra do topo, menu, ficha, linha de lista). */
export function useFotoAtleta(pessoa: PessoaComFoto | null | undefined) {
  const fotos = useFotosAtletas(pessoa ? [pessoa] : []);
  return pessoa ? fotos[pessoa.id] : undefined;
}

export { FOTO_LADO };
