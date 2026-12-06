"use client";

import type { CaixaNaImagem } from "@/lib/tabelaNoSlide";

/**
 * Recorta uma logo de um print, pela caixa que a IA indicou (aproximada):
 * abre um pouco a caixa, acha onde está o desenho de verdade (o que difere
 * do fundo) e deixa o fundo liso transparente, a partir das bordas.
 */
export async function recortarLogo(dataUrl: string, caixa: CaixaNaImagem): Promise<string | null> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  // A caixa da IA pode errar um pouco: abre 12% para os lados.
  const folgaX = caixa.l * W * 0.12;
  const folgaY = caixa.a * H * 0.12;
  const x0 = Math.max(0, Math.floor(caixa.x * W - folgaX));
  const y0 = Math.max(0, Math.floor(caixa.y * H - folgaY));
  const x1 = Math.min(W, Math.ceil((caixa.x + caixa.l) * W + folgaX));
  const y1 = Math.min(H, Math.ceil((caixa.y + caixa.a) * H + folgaY));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w < 6 || h < 6) return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, x0, y0, w, h, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h);
  const d = px.data;

  // Fundo: a cor mais comum na borda do recorte.
  const contagem = new Map<number, number>();
  const chave = (i: number) => ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
  const borda = (x: number, y: number) => {
    const k = chave((y * w + x) * 4);
    contagem.set(k, (contagem.get(k) ?? 0) + 1);
  };
  for (let x = 0; x < w; x++) (borda(x, 0), borda(x, h - 1));
  for (let y = 0; y < h; y++) (borda(0, y), borda(w - 1, y));
  const fundoK = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const fundo = [((fundoK >> 8) & 15) * 16 + 8, ((fundoK >> 4) & 15) * 16 + 8, (fundoK & 15) * 16 + 8];
  const pareceFundo = (i: number) => Math.abs(d[i] - fundo[0]) + Math.abs(d[i + 1] - fundo[1]) + Math.abs(d[i + 2] - fundo[2]) < 60;

  // Fundo ligado às bordas fica transparente (o branco de dentro da logo continua).
  const visto = new Uint8Array(w * h);
  const fila: number[] = [];
  const entrar = (p: number) => {
    if (visto[p] || !pareceFundo(p * 4)) return;
    visto[p] = 1;
    fila.push(p);
  };
  for (let x = 0; x < w; x++) (entrar(x), entrar((h - 1) * w + x));
  for (let y = 0; y < h; y++) (entrar(y * w), entrar(y * w + w - 1));
  while (fila.length) {
    const p = fila.pop()!;
    d[p * 4 + 3] = 0;
    const x = p % w;
    if (x > 0) entrar(p - 1);
    if (x < w - 1) entrar(p + 1);
    if (p >= w) entrar(p - w);
    if (p < w * (h - 1)) entrar(p + w);
  }

  // Corta no desenho (o que sobrou visível), sem pedaços soltos das bordas.
  let mx = w, my = h, Mx = -1, My = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 0) {
        if (x < mx) mx = x;
        if (x > Mx) Mx = x;
        if (y < my) my = y;
        if (y > My) My = y;
      }
  if (Mx < 0 || Mx - mx < 4 || My - my < 4) return null;
  ctx.putImageData(px, 0, 0);
  const saida = document.createElement("canvas");
  const margem = 2;
  saida.width = Mx - mx + 1 + margem * 2;
  saida.height = My - my + 1 + margem * 2;
  saida.getContext("2d")!.drawImage(c, mx, my, Mx - mx + 1, My - my + 1, margem, margem, Mx - mx + 1, My - my + 1);
  return saida.toDataURL("image/png");
}
