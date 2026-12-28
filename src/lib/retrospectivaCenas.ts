/**
 * Medidas e tempos das cenas novas da retrospectiva (números, régua do ano,
 * diagonal, pilha e faixas), usados igual pelo telão e pelo vídeo MP4.
 * Tudo em pixels do slide de 1920 × 1080 e em segundos do começo da cena.
 */

import type { NumeroDaRetro } from "@/lib/retrospectiva";

export const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
/** A régua do ano nos capítulos: de 140 a 1780, um trecho por mês. */
export const REGUA = { x: 140, largura: 1640, y: 968 };
export const xDoMes = (mes: number) => REGUA.x + ((mes + 0.5) * REGUA.largura) / 12;
/** Diagonal: o corte vai de 60% da largura no alto a 40% embaixo. */
export const DIAGONAL = { topo: 0.6, base: 0.4 };
/** Lugar de cada foto da pilha (centro, giro e para onde voa). */
export const PILHA = [
  { dx: 0, dy: 0, giro: -2.5, vx: -1500, vr: -28 },
  { dx: 26, dy: 14, giro: 3, vx: 1500, vr: 24 },
  { dx: -22, dy: 22, giro: -4, vx: -1500, vr: -22 },
  { dx: 18, dy: -12, giro: 1.5, vx: 1500, vr: 26 },
];
/** Quando a foto `k` (de n) voa, em segundos do começo da cena. A última fica. */
export function saidaDaPilha(k: number, n: number, duracao: number) {
  const intervalo = (duracao - 1.2) / n;
  return 0.9 + intervalo * (k + 1) - 0.4;
}
export const tamanhoNaPilha = (retrato: boolean) => (retrato ? { w: 640, h: 860 } : { w: 1060, h: 780 });
/** Faixas: o vão entre elas e quanto a foto é mais alta que a tela (o quanto ela anda). */
export const TIRAS = { vao: 10, sobra: 0.22 };
/** Onde cada número fica: até 3 por linha, centralizados. */
export function lugaresDosNumeros(n: number) {
  const porLinha = n <= 3 ? n : n === 4 ? 2 : 3;
  const linhas = Math.ceil(n / porLinha);
  const largura = 1640 / porLinha;
  // Bloco centrado entre o título (até ~250) e o pé da tela.
  const topo = linhas === 1 ? 420 : 320;
  return Array.from({ length: n }, (_, k) => {
    const linha = Math.floor(k / porLinha);
    const naLinha = Math.min(porLinha, n - linha * porLinha);
    const sobra = (porLinha - naLinha) * largura;
    return { x: 140 + sobra / 2 + (k % porLinha) * largura, y: topo + linha * 340, largura };
  });
}

/** Tamanho dos algarismos: maiores quando cabem numa linha só. */
export const tamanhoDoNumero = (n: number) => (n > 3 ? 168 : 200);
/** Quando cada número começa a aparecer e quanto tempo leva para contar. */
export const ENTRADA_NUMERO = (k: number) => 0.6 + k * 0.35;
export const SEGUNDOS_CONTANDO = 1.8;
export const textoDoNumero = (n: NumeroDaRetro, valor: number) => valor.toLocaleString("pt-BR", { maximumFractionDigits: n.casas ?? 0, minimumFractionDigits: 0 });
