"use client";

import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import type { EventoDoc } from "@/lib/types";

/**
 * Logo própria do evento (prova, circuito): fica num documento à parte
 * (`agenda_eventos_logos/{id}`, pelo servidor) para a agenda, que todo atleta
 * lê, continuar leve. `logoVersao` no evento diz que existe e quando mudou.
 */

const LADO = 640;
/** Teto do documento (o Firestore aceita 1 MB; sobra para o resto). */
const MAXIMO = 700_000;

/** Reduz a logo mantendo o fundo transparente (PNG; WebP se o PNG ficar grande). */
export async function prepararLogo(arquivo: File): Promise<string> {
  if (!arquivo.type.startsWith("image/")) throw new Error("Escolha uma imagem (PNG, JPG ou SVG).");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(arquivo);
  } catch {
    // SVG não abre direto no createImageBitmap em todo navegador: passa por um <img>.
    const url = URL.createObjectURL(arquivo);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      bitmap = await createImageBitmap(img);
    } catch {
      throw new Error("Não foi possível abrir esta imagem. Tente um PNG.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const escala = Math.min(1, LADO / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * escala));
  canvas.height = Math.max(1, Math.round(bitmap.height * escala));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não conseguiu preparar a imagem.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let dataUrl = canvas.toDataURL("image/png");
  if (dataUrl.length > MAXIMO) dataUrl = canvas.toDataURL("image/webp", 0.9);
  if (dataUrl.length > MAXIMO) throw new Error("A imagem ficou grande demais. Tente uma versão mais simples da logo.");
  return dataUrl;
}

async function api<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sua sessão expirou. Entre novamente.");
  const r = await fetch(caminho, { ...init, headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json", ...init.headers } });
  const corpo = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(corpo.error || "Não foi possível concluir agora.");
  return corpo;
}

export async function salvarLogoEvento(eventoId: string, dataUrl: string | null) {
  await api("/api/eventos/logo", { method: "POST", body: JSON.stringify({ eventoId, dataUrl }) });
  cache.delete(eventoId);
}

const cache = new Map<string, { versao: number; dataUrl: string | null }>();

/** Logos dos eventos que têm (id → data URL). Busca só o que mudou. */
export function useLogosEventos(eventos: readonly Pick<EventoDoc, "id" | "logoVersao">[] | null | undefined) {
  const [, setVersao] = useState(0);
  const chave = (eventos ?? [])
    .filter((e) => e.logoVersao)
    .map((e) => `${e.id}:${e.logoVersao}`)
    .join(",");
  useEffect(() => {
    if (!chave) return;
    let vivo = true;
    const faltam = chave.split(",").map((p) => p.split(":")).filter(([id, v]) => (cache.get(id)?.versao ?? 0) < Number(v));
    if (faltam.length === 0) return;
    void api<{ logos: Record<string, string> }>(`/api/eventos/logo?ids=${faltam.map(([id]) => encodeURIComponent(id)).join(",")}`)
      .then(({ logos }) => {
        for (const [id, v] of faltam) cache.set(id, { versao: Number(v), dataUrl: logos[id] ?? null });
      })
      .catch(() => {
        for (const [id, v] of faltam) cache.set(id, { versao: Number(v), dataUrl: null });
      })
      .then(() => {
        if (vivo) setVersao((n) => n + 1);
      });
    return () => {
      vivo = false;
    };
  }, [chave]);
  const out: Record<string, string> = {};
  for (const e of eventos ?? []) {
    const c = cache.get(e.id);
    if (e.logoVersao && c?.dataUrl) out[e.id] = c.dataUrl;
  }
  return out;
}
