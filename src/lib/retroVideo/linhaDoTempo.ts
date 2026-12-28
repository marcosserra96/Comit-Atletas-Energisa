/**
 * Retrospectiva em vídeo: regras puras (sem navegador) do tempo do vídeo.
 * A mesma sequência de cenas do telão, com a abertura antes, um encerramento
 * de duração fixa no fim e as curvas de animação (as mesmas do CSS do slide).
 */

import { SEGUNDOS_ABERTURA, SEGUNDOS_TRANSICAO, transicaoDa, type Cena, type Transicao } from "@/lib/retrospectiva";

export const QUADROS_POR_SEGUNDO = 30;
/** No telão o encerramento fica parado até alguém passar; no vídeo, este tempo. */
export const SEGUNDOS_ENCERRAMENTO = 6;
/** O vídeo escurece no último segundo. */
export const SEGUNDOS_ESCURECER = 1;

export type Trecho =
  | { tipo: "abertura"; inicio: number; fim: number }
  | { tipo: "cena"; cena: Exclude<Cena, { tipo: "encerramento" }>; indice: number; inicio: number; fim: number }
  | { tipo: "encerramento"; inicio: number; fim: number };

export interface LinhaDoTempo {
  trechos: Trecho[];
  total: number;
}

/** Abertura, as cenas na ordem e o encerramento (o vídeo sempre termina, mesmo com "repetir"). */
export function linhaDoTempo(cenas: readonly Cena[]): LinhaDoTempo {
  const trechos: Trecho[] = [{ tipo: "abertura", inicio: 0, fim: SEGUNDOS_ABERTURA }];
  let t = SEGUNDOS_ABERTURA;
  let indice = 0;
  for (const c of cenas) {
    if (c.tipo === "encerramento") continue;
    trechos.push({ tipo: "cena", cena: c, indice, inicio: t, fim: t + c.duracao });
    t += c.duracao;
    indice += 1;
  }
  trechos.push({ tipo: "encerramento", inicio: t, fim: t + SEGUNDOS_ENCERRAMENTO });
  t += SEGUNDOS_ENCERRAMENTO;
  return { trechos, total: Math.round(t * 1000) / 1000 };
}

/** Como o trecho entra por cima do anterior: a mesma escolha do telão. */
export function transicaoDoTrecho(t: Trecho): Transicao {
  return t.tipo === "cena" ? transicaoDa(t.cena, t.indice) : "esmaecer";
}

/** Quanto tempo a cena leva para aparecer por cima da anterior (a transição dela). */
export function segundosDeEntrada(t: Trecho) {
  if (t.tipo === "abertura") return 0;
  return SEGUNDOS_TRANSICAO[transicaoDoTrecho(t)];
}

/**
 * O que está na tela no segundo `t`: o trecho atual e, enquanto ele entra,
 * o anterior por baixo (`mistura` de 0 a 1 = quanto do atual já apareceu).
 */
export function trechoNoTempo(linha: LinhaDoTempo, t: number): { atual: Trecho; anterior: Trecho | null; mistura: number } {
  const { trechos } = linha;
  let i = trechos.findIndex((x) => t < x.fim);
  if (i < 0) i = trechos.length - 1;
  const atual = trechos[i];
  const entrada = segundosDeEntrada(atual);
  const decorrido = t - atual.inicio;
  if (i === 0 || entrada <= 0 || decorrido >= entrada) return { atual, anterior: null, mistura: 1 };
  return { atual, anterior: trechos[i - 1], mistura: Math.max(0, decorrido / entrada) };
}

/** Quadros do vídeo: um a cada 1/30 s, do 0 ao fim. */
export function totalDeQuadros(total: number, qps = QUADROS_POR_SEGUNDO) {
  return Math.max(1, Math.ceil(total * qps));
}

// ---------- curvas (as mesmas do CSS) ----------

/** cubic-bezier(x1, y1, x2, y2) do CSS: devolve a função de progresso. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const x = (s: number) => ((ax * s + bx) * s + cx) * s;
  const y = (s: number) => ((ay * s + by) * s + cy) * s;
  const dx = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
  return (p: number) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    // Newton, com bisseção de reserva.
    let s = p;
    for (let k = 0; k < 8; k++) {
      const erro = x(s) - p;
      if (Math.abs(erro) < 1e-6) return y(s);
      const d = dx(s);
      if (Math.abs(d) < 1e-6) break;
      s -= erro / d;
    }
    let lo = 0;
    let hi = 1;
    s = p;
    for (let k = 0; k < 30; k++) {
      const v = x(s);
      if (Math.abs(v - p) < 1e-6) break;
      if (v < p) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return y(s);
  };
}

export const CURVA = {
  ease: bezier(0.25, 0.1, 0.25, 1),
  easeOut: bezier(0, 0, 0.58, 1),
  linear: (p: number) => Math.min(1, Math.max(0, p)),
  /** A curva "macia" dos slides: cubic-bezier(.2,.7,.2,1). */
  macia: bezier(0.2, 0.7, 0.2, 1),
  /** A queda das fotos na mesa: passa um pouco e volta. */
  queda: bezier(0.2, 0.75, 0.25, 1.1),
  easeIn: bezier(0.42, 0, 1, 1),
  /** Transições: cortina, círculo, deslizar; a régua do ano; o voo da pilha; o traço da diagonal. */
  cortina: bezier(0.7, 0, 0.2, 1),
  circulo: bezier(0.6, 0, 0.2, 1),
  desliza: bezier(0.65, 0, 0.25, 1),
  regua: bezier(0.45, 0, 0.2, 1),
  voo: bezier(0.5, 0, 0.75, 0),
  traco: bezier(0.5, 0, 0.2, 1),
};

/** Progresso (0 a 1) de uma animação que começa em `atraso` segundos e dura `duracao`. */
export function progresso(t: number, atraso: number, duracao: number, curva: (p: number) => number = CURVA.linear) {
  if (duracao <= 0) return t >= atraso ? 1 : 0;
  return curva(Math.min(1, Math.max(0, (t - atraso) / duracao)));
}

export const entre = (de: number, ate: number, p: number) => de + (ate - de) * p;

/** "retrospectiva-2026.mp4": título sem acentos nem símbolos. */
export function nomeDoArquivo(titulo: string, extensao = "mp4") {
  const base = titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "retrospectiva"}.${extensao}`;
}
