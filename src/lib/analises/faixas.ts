/**
 * Faixas: em vez de uma linha por atleta, quantos atletas caem em cada faixa
 * do valor ("12 atletas com 100% de aderência, 20 entre 80 e 99%…").
 *
 * As faixas são guardadas como os pontos onde cada uma começa (100, 80, 50, 1,
 * 0). Cada faixa vai do seu começo até logo antes do começo da de cima.
 */
import { formatNumero } from "@/lib/format";
import { MEDIDAS, executarAnalise, valoresPorAtleta, type ConfigAnalise, type DadosAnalise, type Dimensao, type LinhaResultado, type Medida, type MembroDaFaixa, type ResultadoAnalise } from "./motor";
import { formatValor } from "./formatar";

export const MAX_FAIXAS = 10;
/** Linha das faixas para quem não tem valor (ex.: aderência sem agenda no período). */
export const SEM_VALOR = "sem-valor";

/** Colunas que fazem sentido nas faixas: o mês, ou algo do próprio atleta. */
export const COLUNAS_DAS_FAIXAS: Dimensao[] = ["mes", "equipe", "sexo", "faixaEtaria", "localidade", "empresa", "entrada"];

export function faixaAceitaColuna(colunas: Dimensao | null) {
  return !colunas || COLUNAS_DAS_FAIXAS.includes(colunas);
}

/** Medidas com casas decimais: a faixa termina em ",9" (5 a 9,9 km), não em inteiro. */
function passoDaMedida(medida: Medida) {
  return medida === "km" || medida === "mediaMensal" || medida === "maiorDistancia" || medida === "pontos" ? 0.1 : 1;
}

/** Começos válidos: sem repetidos, sem negativos, do maior para o menor, sempre com o 0. */
export function normalizarCortes(cortes: readonly number[]): number[] {
  const validos = [...new Set(cortes.filter((c) => Number.isFinite(c) && c >= 0).map((c) => Math.round(c * 10) / 10))].sort((a, b) => b - a);
  if (!validos.includes(0)) validos.push(0);
  return validos.slice(0, MAX_FAIXAS);
}

/** Passo "redondo" (1, 2, 5, 10, 20, 50…) para dividir até o maior valor em ~5 faixas. */
function passoRedondo(maximo: number, minimo: number) {
  const bruto = Math.max(minimo, maximo / 5);
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  // 2,5 só quando não quebra o inteiro (25, 250…; nas contagens pequenas, não).
  const multiplos = minimo >= 1 && potencia < 10 ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
  const passo = multiplos.map((m) => m * potencia).find((p) => p >= bruto) ?? 10 * potencia;
  return Math.max(minimo, passo);
}

/**
 * Faixas automáticas, pelos valores do período. Aderência tem as faixas de
 * sempre; meses com treino, um número por faixa; o resto, passos redondos,
 * com o zero sozinho (quem não fez nada) nas medidas de contagem.
 */
export function cortesAutomaticos(medida: Medida, valores: readonly (number | null)[]): number[] {
  if (medida === "aderencia") return [100, 80, 50, 1, 0];
  const maximo = Math.max(0, ...valores.filter((v): v is number => v != null));
  if (maximo <= 0) return [0];
  const passo = passoDaMedida(medida);
  if (medida === "mesesComTreino" && maximo <= MAX_FAIXAS - 1) return Array.from({ length: maximo + 1 }, (_, i) => maximo - i);
  const largura = passoRedondo(maximo, passo === 1 ? 1 : 0.5);
  const cortes: number[] = [];
  for (let c = Math.floor(maximo / largura) * largura; c > 0; c -= largura) cortes.push(Math.round(c * 10) / 10);
  // Contagens: o zero é uma faixa própria ("não treinou"), a primeira começa em 1.
  if (passo === 1 && largura > 1) cortes.push(1);
  cortes.push(0);
  return normalizarCortes(cortes);
}

export interface Faixa {
  chave: string;
  rotulo: string;
  de: number;
  /** Começo da faixa de cima (exclusivo). Null na faixa mais alta. */
  ate: number | null;
}

function numeroDaMedida(medida: Medida, v: number) {
  return formatNumero(v, passoDaMedida(medida) < 1 && v % 1 ? 1 : 0);
}

/** "100%", "80 a 99%", "1 a 9", "30 ou mais", "0 km". */
export function rotuloDaFaixa(medida: Medida, de: number, ate: number | null) {
  const passo = passoDaMedida(medida);
  if (ate == null) {
    if (medida === "aderencia" && de >= 100) return "100%";
    return `${formatValor(medida, de)} ou mais`;
  }
  const fim = Math.round((ate - passo) * 10) / 10;
  if (fim <= de) return formatValor(medida, de);
  const unidade = MEDIDAS[medida].unidade;
  return `${numeroDaMedida(medida, de)} a ${unidade === "%" ? `${numeroDaMedida(medida, fim)}%` : formatValor(medida, fim)}`;
}

/** Faixas na ordem da tela: a mais alta primeiro. */
export function montarFaixas(medida: Medida, cortes: readonly number[]): Faixa[] {
  const c = normalizarCortes(cortes);
  return c.map((de, i) => ({ chave: `f${de}`, de, ate: i === 0 ? null : c[i - 1], rotulo: rotuloDaFaixa(medida, de, i === 0 ? null : c[i - 1]) }));
}

export function faixaDoValor(faixas: readonly Faixa[], v: number | null | undefined): Faixa | null {
  if (v == null) return null;
  return faixas.find((f) => v >= f.de) ?? faixas[faixas.length - 1] ?? null;
}

function mediana(valores: number[]) {
  if (!valores.length) return null;
  const o = [...valores].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return Math.round((o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2) * 10) / 10;
}

/**
 * A análise em faixas: uma linha por faixa, com quantos atletas estão nela
 * (e, com colunas, quantos em cada mês, equipe…). Com comparação, quantos
 * estavam nela no período anterior.
 */
export function executarEmFaixas(cfg: ConfigAnalise, dados: DadosAnalise): ResultadoAnalise & { faixas: Faixa[] } {
  const colunasValidas = faixaAceitaColuna(cfg.colunas) ? cfg.colunas : null;
  const v = valoresPorAtleta({ ...cfg, colunas: colunasValidas }, dados);
  const cortes = cfg.faixas?.length ? normalizarCortes(cfg.faixas) : cortesAutomaticos(cfg.medida, v.lista.map((a) => a.valor));
  const faixas = montarFaixas(cfg.medida, cortes);

  const membros: Record<string, MembroDaFaixa[]> = {};
  const celulas: Record<string, Record<string, number>> = {};
  const colunas = new Map<string, { chave: string; rotulo: string; ordem?: number }>();
  for (const c of v.colunas ?? []) colunas.set(c.chave, c);
  const somar = (linha: string, coluna: string) => {
    celulas[linha] ??= {};
    celulas[linha][coluna] = (celulas[linha][coluna] ?? 0) + 1;
  };

  for (const a of v.lista) {
    const f = faixaDoValor(faixas, a.valor);
    const chave = f?.chave ?? SEM_VALOR;
    (membros[chave] ??= []).push({ id: a.id, nome: a.nome, equipe: a.equipe, valor: a.valor, ...("anterior" in a ? { anterior: a.anterior } : {}) });
    if ("coluna" in a && a.coluna) {
      colunas.set(a.coluna.chave, a.coluna);
      if (f) somar(f.chave, a.coluna.chave);
    }
    if ("celulas" in a && a.celulas) {
      for (const [mes, valor] of Object.entries(a.celulas)) {
        const fm = faixaDoValor(faixas, valor);
        if (fm) somar(fm.chave, mes);
      }
    }
  }
  for (const lista of Object.values(membros)) lista.sort((x, y) => (y.valor ?? -Infinity) - (x.valor ?? -Infinity) || x.nome.localeCompare(y.nome, "pt-BR"));

  const anteriores = new Map<string, number>();
  if (v.anteriores) {
    for (const valor of v.anteriores.values()) {
      const f = faixaDoValor(faixas, valor);
      if (f) anteriores.set(f.chave, (anteriores.get(f.chave) ?? 0) + 1);
    }
  }

  const colunasOrdenadas = colunasValidas
    ? [...colunas.values()].sort((a, b) =>
        colunasValidas === "mes" ? a.chave.localeCompare(b.chave) : (a.ordem ?? 50) - (b.ordem ?? 50) || a.rotulo.localeCompare(b.rotulo, "pt-BR"),
      )
    : null;

  const linhas: LinhaResultado[] = faixas.map((f, i) => ({
    chave: f.chave,
    rotulo: f.rotulo,
    ordem: i,
    valor: membros[f.chave]?.length ?? 0,
    ...(v.anteriores ? { anterior: anteriores.get(f.chave) ?? 0 } : {}),
    ...(colunasOrdenadas ? { celulas: Object.fromEntries(colunasOrdenadas.map((c) => [c.chave, celulas[f.chave]?.[c.chave] ?? 0])) } : {}),
  }));
  const semValor = membros[SEM_VALOR]?.length ?? 0;
  if (semValor) linhas.push({ chave: SEM_VALOR, rotulo: "Sem dado", ordem: linhas.length, valor: semValor });

  const comValor = v.lista.filter((a) => a.valor != null);
  return {
    linhas,
    colunas: colunasOrdenadas,
    faixas,
    total: comValor.length,
    totalAnterior: v.anteriores ? [...v.anteriores.values()].filter((x) => x != null).length : null,
    atletasNoFiltro: v.atletasNoFiltro,
    linhasAntesDoCorte: linhas.length,
    semResumoMensal: v.semResumoMensal,
    membros,
    mediana: mediana(comValor.map((a) => a.valor!)),
  };
}

/** A análise da tela: em faixas ou a de sempre. */
export function analisar(cfg: ConfigAnalise, dados: DadosAnalise): ResultadoAnalise & { faixas?: Faixa[] } {
  return cfg.linhas === "faixa" ? executarEmFaixas(cfg, dados) : executarAnalise(cfg, dados);
}

/** Parte de quantos atletas (para "30%" ao lado do número). */
export function parteDoTotal(n: number | null | undefined, total: number | null | undefined) {
  if (!n || !total) return null;
  return Math.round((n / total) * 100);
}

/** "12 atletas (30%)". */
export function textoDaFaixa(n: number | null | undefined, total: number | null | undefined) {
  const pct = parteDoTotal(n, total);
  const qtd = n ?? 0;
  return `${formatNumero(qtd, 0)} ${qtd === 1 ? "atleta" : "atletas"}${pct != null ? ` (${pct}%)` : ""}`;
}

