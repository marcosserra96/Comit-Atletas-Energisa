/**
 * Zoom no slide durante a apresentação (regras puras). O zoom guarda a escala
 * e o ponto do slide que fica no centro da tela, em pixels do slide
 * (1920 × 1080). Nunca mostra fora do slide: o centro fica preso às bordas.
 */

export interface Zoom {
  escala: number;
  /** Centro da vista, em pixels do slide. */
  x: number;
  y: number;
}

export const ZOOM_MAXIMO = 5;
export const PASSO_DO_ZOOM = 1.25;

export const semZoom = (largura: number, altura: number): Zoom => ({ escala: 1, x: largura / 2, y: altura / 2 });

const entre = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Escala entre 1 e o máximo, e centro que não deixa aparecer nada fora do slide. */
export function limitarZoom(z: Zoom, largura: number, altura: number): Zoom {
  const escala = entre(Number.isFinite(z.escala) ? z.escala : 1, 1, ZOOM_MAXIMO);
  const meiaL = largura / (2 * escala);
  const meiaA = altura / (2 * escala);
  return { escala, x: entre(z.x, meiaL, largura - meiaL), y: entre(z.y, meiaA, altura - meiaA) };
}

/** Ponto do slide que está em (fx, fy) da tela (frações de 0 a 1). */
export function pontoNoSlide(z: Zoom, fx: number, fy: number, largura: number, altura: number) {
  return { x: z.x + (fx - 0.5) * (largura / z.escala), y: z.y + (fy - 0.5) * (altura / z.escala) };
}

/** Muda a escala mantendo parado o ponto que está embaixo do mouse (ou do meio dos dedos). */
export function zoomNoPonto(z: Zoom, escala: number, fx: number, fy: number, largura: number, altura: number): Zoom {
  const p = pontoNoSlide(z, fx, fy, largura, altura);
  const e = entre(escala, 1, ZOOM_MAXIMO);
  return limitarZoom({ escala: e, x: p.x - (fx - 0.5) * (largura / e), y: p.y - (fy - 0.5) * (altura / e) }, largura, altura);
}

/** Arrastar: o slide acompanha a mão (dx, dy em frações da tela). */
export function arrastarZoom(z: Zoom, dx: number, dy: number, largura: number, altura: number): Zoom {
  return limitarZoom({ ...z, x: z.x - (dx * largura) / z.escala, y: z.y - (dy * altura) / z.escala }, largura, altura);
}

/** O `transform` do CSS (com `transform-origin: 0 0`). */
export function transformDoZoom(z: Zoom, largura: number, altura: number) {
  if (z.escala === 1) return "none";
  const tx = -(z.x - largura / (2 * z.escala)) * z.escala + 0;
  const ty = -(z.y - altura / (2 * z.escala)) * z.escala + 0;
  return `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${z.escala.toFixed(4)})`;
}

/** Roda do mouse (com Ctrl) ou pinça do trackpad: quanto multiplica a escala. */
export function fatorDaRoda(deltaY: number, modo: number) {
  // Linhas e páginas viram pixels; a pinça do trackpad manda deltas pequenos e contínuos.
  const px = modo === 1 ? deltaY * 16 : modo === 2 ? deltaY * 400 : deltaY;
  return Math.exp(-entre(px, -100, 100) / 400);
}
