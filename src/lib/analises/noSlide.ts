/**
 * Uma análise (a mesma consulta da tela de Análises) pronta para o slide:
 * título, período, e as linhas já com os números em texto. É recalculada com
 * os dados do dia, como os outros números da apresentação.
 */
import { analisar, textoDaFaixa } from "./faixas";
import { combinacaoInvalida, MEDIDAS, temOrdemNatural, variacao, type DadosAnalise, type Medida } from "./motor";
import { configDaEscolha, lerEscolha, resolverPeriodo, type TrimestreSimples } from "./config";
import { filtrosDaAnalise, formatValor, formatVariacao, tituloDaAnalise } from "./formatar";

export interface LinhaDaAnaliseNoSlide {
  rotulo: string;
  /** Equipe do atleta, quando a linha é um atleta. */
  detalhe?: string;
  valor: number | null;
  texto: string;
  /** Com comparação: "+12" e o tom. */
  variacao?: { texto: string; pct: string | null; tom: "sobe" | "desce" | "igual" } | null;
  /** Análise cruzada: valor de cada coluna. */
  celulas?: string[];
}

export interface AnaliseNoSlide {
  titulo: string;
  /** "3º trimestre de 2026 · Corrida · só ativos". */
  subtitulo: string;
  medida: Medida;
  linhas: LinhaDaAnaliseNoSlide[];
  /** Linhas que existem além das mostradas. */
  restantes: number;
  colunas: string[] | null;
  comparando: boolean;
  /** "Treinos", "Total"… (cabeçalho da coluna de valor). */
  rotuloValor: string;
  /** Meses, dias da semana: ordem natural, fica melhor em colunas verticais. */
  temporal: boolean;
  /** Por que não deu para calcular (combinação inválida). */
  erro?: string;
}

export function analiseParaSlide(
  consulta: string,
  ctx: { dados: DadosAnalise; trimestres: readonly TrimestreSimples[]; criterios?: ReadonlyMap<string, string> },
  maxLinhas: number,
): AnaliseNoSlide {
  const escolha = lerEscolha(consulta);
  const titulo = tituloDaAnalise(escolha);
  const periodo = resolverPeriodo(escolha, ctx.dados.hoje, ctx.trimestres);
  const filtros = filtrosDaAnalise(escolha, escolha.criterio ? ctx.criterios?.get(escolha.criterio) : undefined).filter((f) => f !== "só ativos");
  const subtitulo = [periodo.titulo, ...filtros].join(" · ");
  const base = { titulo, subtitulo, medida: escolha.medida, linhas: [], restantes: 0, colunas: null, comparando: false, rotuloValor: MEDIDAS[escolha.medida].rotulo, temporal: false };
  const invalida = combinacaoInvalida(escolha.medida, escolha.linhas) ?? combinacaoInvalida(escolha.medida, escolha.colunas);
  if (invalida) return { ...base, erro: invalida };
  const r = analisar(configDaEscolha(escolha, periodo), ctx.dados);
  // Em faixas, os números são de atletas ("12 atletas (30%)"), não da medida.
  const emFaixas = escolha.linhas === "faixa";
  const texto = (v: number | null | undefined) => (emFaixas ? textoDaFaixa(v, r.total) : formatValor(escolha.medida, v));
  // Mais gente numa faixa não é bom nem ruim por si (pode ser a faixa do 0%): sem cor.
  const variacaoDaLinha = (atual: number | null, anterior: number | null | undefined) => {
    if (!variacao(atual, anterior)) return null;
    const v = formatVariacao(emFaixas ? "atletas" : escolha.medida, atual, anterior);
    return v && emFaixas ? { ...v, tom: "igual" as const } : v;
  };
  const comparando = escolha.comparar && !escolha.colunas && !!periodo.anterior;
  // Meses e dias da semana vão inteiros (cortar escondia o fim do ano); o resto, os primeiros.
  const temporal = temOrdemNatural(escolha.linhas);
  const mostradas = r.linhas.slice(0, temporal || emFaixas ? 24 : Math.max(1, maxLinhas));
  return {
    ...base,
    comparando,
    rotuloValor: r.colunas ? "Total" : emFaixas ? "Atletas" : MEDIDAS[escolha.medida].rotulo,
    temporal,
    colunas: r.colunas ? r.colunas.map((c) => c.rotulo) : null,
    restantes: Math.max(0, r.linhas.length - mostradas.length),
    linhas: mostradas.map((l) => ({
      rotulo: l.rotulo,
      ...(l.detalhe ? { detalhe: l.detalhe } : {}),
      valor: l.valor,
      texto: texto(l.valor),
      ...(comparando ? { variacao: variacaoDaLinha(l.valor, l.anterior) } : {}),
      ...(r.colunas ? { celulas: r.colunas.map((c) => formatValor(emFaixas ? "atletas" : escolha.medida, l.celulas?.[c.chave])) } : {}),
    })),
  };
}
