/**
 * Relatório das Análises: uma pergunta com vários pedidos vira um ou mais
 * quadros. Cada quadro junta várias medidas lado a lado, filtra por qualquer
 * coisa do atleta (nome, cidade, faixa etária…), aceita condições ("aderência
 * ≥ 80 e pelo menos 1 prova"), contas (km por treino, % do total, variação),
 * destaques por grupo ("os 2 melhores de cada modalidade") e quem ficou zerado.
 *
 * A IA só escreve a receita (o `PedidoDeRelatorio`); quem calcula é o motor das
 * Análises, com os números exatos. Ela nunca vê os dados dos atletas.
 */

import { resolverPeriodo, type PresetPeriodo, type TrimestreSimples } from "./config";
import { chaveDoAtleta, combinacaoInvalida, DIMENSOES, executarAnalise, MEDIDAS, temOrdemNatural, type ConfigAnalise, type DadosAnalise, type Dimensao, type Medida, type Modo } from "./motor";
import type { AtletaDoc, TipoLancamento } from "@/lib/types";

// ---------- a receita (o que a IA escreve) ----------

export type RecorteDoAtleta = "atleta" | "equipe" | "sexo" | "faixaEtaria" | "localidade" | "empresa" | "entrada";
export const RECORTES_DO_ATLETA: RecorteDoAtleta[] = ["atleta", "equipe", "sexo", "faixaEtaria", "localidade", "empresa", "entrada"];

export interface ColunaDeMedida {
  /** Identificador curto da coluna (para contas, condições e ordem). */
  id: string;
  medida: Medida;
  /** Em grupos (não atleta): total ou média por atleta. */
  modo?: Modo;
  /** Mostrar também o período anterior e a variação. */
  comparar?: boolean;
  rotulo?: string;
}

export type Conta = "dividir" | "multiplicar" | "somar" | "subtrair" | "percentualDoTotal" | "variacaoPercentual" | "acumulado" | "posicao";

export interface ColunaCalculada {
  id: string;
  rotulo: string;
  conta: Conta;
  /** Coluna de base. */
  a: string;
  /** Outra coluna ou um número (não usado em "percentualDoTotal"). */
  b?: string | number;
  unidade?: "" | "%" | "km" | "pts";
  casas?: number;
}

export type Operador = ">=" | ">" | "<=" | "<" | "=" | "!=";

export interface Condicao {
  coluna: string;
  op: Operador;
  valor: number;
}

export interface FiltroPorValor {
  recorte: RecorteDoAtleta;
  /** Nomes como a pessoa escreveu ("Cuiabá", "40 a 49", "Ana"): parecido já vale. */
  valores: string[];
  /** true = todos menos esses. */
  excluir?: boolean;
}

/** Como o quadro aparece. */
export type Visual = "tabela" | "barras" | "colunas" | "empilhadas" | "linha" | "rosca" | "cartoes" | "podio" | "calor" | "dispersao";
export const VISUAIS: Visual[] = ["tabela", "barras", "colunas", "empilhadas", "linha", "rosca", "cartoes", "podio", "calor", "dispersao"];

export interface QuadroPedido {
  titulo: string;
  periodo: PresetPeriodo;
  de?: string;
  ate?: string;
  linhas: Dimensao;
  /** Só com uma medida: abre a medida em colunas por mês, equipe… */
  colunasPor?: Dimensao | null;
  medidas: ColunaDeMedida[];
  calculos?: ColunaCalculada[];
  equipe?: "todas" | "corrida" | "bicicleta";
  sexo?: "todos" | "M" | "F";
  somenteAtivos?: boolean;
  criterio?: string;
  tipo?: TipoLancamento | "";
  filtros?: FiltroPorValor[];
  /** Todas precisam valer (E). */
  condicoes?: Condicao[];
  ordenarPor?: string | null;
  crescente?: boolean;
  top?: number | null;
  /** Os N primeiros de cada grupo (ex.: 2 por equipe). Só com linhas "atleta". */
  destaquePorGrupo?: { recorte: RecorteDoAtleta; n: number } | null;
  /** Antigo (só barras ou nada); vale "visual". */
  grafico?: "barras" | "nenhum";
  visual?: Visual;
  /** Mostrar a tabela embaixo do gráfico (padrão: sim, menos em cartões e pódio). */
  mostrarTabela?: boolean;
  /** Ocupa a largura toda ou metade (dois quadros lado a lado). */
  largura?: "inteira" | "metade";
  /** Uma frase de como ler o quadro (escrita pela IA, sem números). */
  nota?: string;
}

export interface PedidoDeRelatorio {
  respondivel: boolean;
  titulo: string;
  entendimento: string;
  aviso?: string | null;
  quadros: QuadroPedido[];
}

// ---------- o resultado (o que a tela mostra) ----------

export interface ColunaDoQuadro {
  id: string;
  rotulo: string;
  unidade: "" | "%" | "km" | "pts";
  casas: number;
  /** "valor" (medida), "anterior", "variacao" ou "conta". */
  papel: "valor" | "anterior" | "variacao" | "conta";
  medida?: Medida;
}

export interface LinhaDoQuadro {
  chave: string;
  rotulo: string;
  /** Contexto da linha de atleta (equipe). */
  detalhe?: string;
  /** Com destaque por grupo: o grupo e a posição nele. */
  grupo?: string;
  posicao?: number;
  valores: Record<string, number | null>;
}

/** Um número grande (cartões). */
export interface Cartao {
  id: string;
  rotulo: string;
  unidade: "" | "%" | "km" | "pts";
  casas: number;
  valor: number | null;
  anterior: number | null;
  medida?: Medida;
}

/** Uma série dos gráficos (colunas, linhas, empilhadas): o id da coluna e o nome na legenda. */
export interface SerieDoQuadro {
  id: string;
  rotulo: string;
}

export interface QuadroCalculado {
  titulo: string;
  periodoTitulo: string;
  linhasPor: Dimensao;
  colunas: ColunaDoQuadro[];
  linhas: LinhaDoQuadro[];
  /** Linha de total (só sem condições nem cortes, para não enganar). */
  total: Record<string, number | null> | null;
  /** O que foi aplicado, em palavras ("Corrida", "localidade: Cuiabá", "aderência ≥ 80"). */
  filtros: string[];
  /** Avisos (filtro sem ninguém, combinação que não existe…). */
  notas: string[];
  grafico: "barras" | "nenhum";
  /** Coluna do gráfico. */
  colunaDoGrafico: string | null;
  atletasNoFiltro: number;
  visual: Visual;
  mostrarTabela: boolean;
  largura: "inteira" | "metade";
  nota: string;
  /** Séries dos gráficos de várias linhas/colunas (mesma unidade). */
  series: SerieDoQuadro[];
  cartoes: Cartao[];
  /** Por que o visual pedido virou outro (ex.: dispersão sem duas medidas). */
  trocaDeVisual: string | null;
}

export const MAX_QUADROS = 8;
export const MAX_MEDIDAS = 6;

const sem = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** O atleta entra no filtro? (nome: basta conter; o resto: igual ou contendo, sem acento). */
export function passaNosFiltros(a: AtletaDoc, filtros: readonly FiltroPorValor[], referencia: string) {
  return filtros.every((f) => {
    const alvos = f.valores.map(sem).filter(Boolean);
    if (!alvos.length) return true;
    const k = chaveDoAtleta(f.recorte, a, referencia);
    const textos = [sem(k.rotulo), sem(k.chave)];
    const bate = alvos.some((alvo) => textos.some((t) => t === alvo || (alvo.length >= 3 && t.includes(alvo)) || (f.recorte === "faixaEtaria" && t.replace(/\s/g, "").includes(alvo.replace(/\s/g, "")))));
    return f.excluir ? !bate : bate;
  });
}

function conta(c: ColunaCalculada, v: Record<string, number | null>, totais: Record<string, number>): number | null {
  const a = v[c.a];
  const b = typeof c.b === "number" ? c.b : c.b != null ? v[c.b] : null;
  const casas = c.casas ?? 1;
  const r = (n: number) => Math.round(n * 10 ** casas) / 10 ** casas;
  if (a == null) return null;
  switch (c.conta) {
    case "dividir":
      return b ? r(a / b) : null;
    case "multiplicar":
      return b == null ? null : r(a * b);
    case "somar":
      return b == null ? null : r(a + b);
    case "subtrair":
      return b == null ? null : r(a - b);
    case "percentualDoTotal":
      return totais[c.a] ? r((a / totais[c.a]) * 100) : null;
    case "variacaoPercentual":
      return b ? r(((a - b) / Math.abs(b)) * 100) : null;
    default:
      // "acumulado" e "posicao" dependem da ordem das linhas: calculados depois de ordenar.
      return null;
  }
}

function compara(v: number | null, op: Operador, alvo: number) {
  if (v == null) return false;
  switch (op) {
    case ">=":
      return v >= alvo;
    case ">":
      return v > alvo;
    case "<=":
      return v <= alvo;
    case "<":
      return v < alvo;
    case "=":
      return v === alvo;
    case "!=":
      return v !== alvo;
  }
}

const SIMBOLO: Record<Operador, string> = { ">=": "≥", ">": ">", "<=": "≤", "<": "<", "=": "=", "!=": "≠" };

/** Calcula um quadro do relatório com o motor das Análises. */
export function calcularQuadro(q: QuadroPedido, dados: DadosAnalise, contexto: { hoje: string; trimestres: readonly TrimestreSimples[]; criterios: { id: string; descricao: string }[] }): QuadroCalculado {
  const notas: string[] = [];
  const medidas = q.medidas.filter((m) => MEDIDAS[m.medida]).slice(0, MAX_MEDIDAS);
  const comparar = medidas.some((m) => m.comparar);
  const p = resolverPeriodo({ periodo: q.periodo, de: q.de ?? "", ate: q.ate ?? "", comparar }, contexto.hoje, contexto.trimestres);
  const referencia = p.periodo.ate;
  const linhasPor: Dimensao = q.destaquePorGrupo ? "atleta" : q.linhas;
  const colunasPor = medidas.length === 1 && q.colunasPor && q.colunasPor !== linhasPor && q.colunasPor !== "faixa" ? q.colunasPor : null;
  if (q.colunasPor && !colunasPor && medidas.length > 1) notas.push("Com várias medidas, as colunas são as medidas (sem abrir por outro recorte).");

  // Filtros por valor: tiram os atletas antes de calcular.
  const filtros = (q.filtros ?? []).filter((f) => RECORTES_DO_ATLETA.includes(f.recorte) && f.valores?.length);
  const atletas = filtros.length ? dados.atletas.filter((a) => passaNosFiltros(a, filtros, referencia)) : dados.atletas;
  for (const f of filtros) {
    const algum = dados.atletas.some((a) => passaNosFiltros(a, [f], referencia));
    if (!algum && !f.excluir) notas.push(`Ninguém com ${DIMENSOES[f.recorte].curto} “${f.valores.join(", ")}”.`);
  }
  const base = { ...dados, atletas };
  const criterio = q.criterio && contexto.criterios.some((c) => c.id === q.criterio) ? q.criterio : "";

  // Uma rodada do motor por medida; as linhas se juntam pela chave.
  const colunas: ColunaDoQuadro[] = [];
  const porChave = new Map<string, LinhaDoQuadro>();
  const ordemDasChaves: string[] = [];
  const totais: Record<string, number | null> = {};
  const totaisAnteriores: Record<string, number | null> = {};
  let atletasNoFiltro = 0;
  for (const m of medidas) {
    const invalida = combinacaoInvalida(m.medida, linhasPor) ?? combinacaoInvalida(m.medida, colunasPor);
    if (invalida) {
      notas.push(invalida);
      continue;
    }
    const cfg: ConfigAnalise = {
      medida: m.medida,
      linhas: linhasPor,
      colunas: colunasPor,
      periodo: p.periodo,
      anterior: m.comparar && !colunasPor ? p.anterior : null,
      equipe: q.equipe ?? "todas",
      criterios: criterio ? [criterio] : [],
      tipos: q.tipo ? [q.tipo] : [],
      sexo: q.sexo ?? "todos",
      somenteAtivos: q.somenteAtivos !== false,
      modo: m.modo ?? "total",
      minimo: null,
      top: null,
    };
    const r = executarAnalise(cfg, base);
    atletasNoFiltro = Math.max(atletasNoFiltro, r.atletasNoFiltro);
    const info = MEDIDAS[m.medida];
    const rotulo = m.rotulo?.trim() || info.rotulo + (m.modo === "media" && info.agregacao === "soma" && linhasPor !== "atleta" ? " (média)" : "");
    const casas = info.unidade === "%" ? 0 : 1;
    if (colunasPor && r.colunas) {
      for (const c of r.colunas) colunas.push({ id: `${m.id}:${c.chave}`, rotulo: c.rotulo, unidade: info.unidade, casas, papel: "valor", medida: m.medida });
      colunas.push({ id: m.id, rotulo: "Total", unidade: info.unidade, casas, papel: "valor", medida: m.medida });
    } else {
      colunas.push({ id: m.id, rotulo, unidade: info.unidade, casas, papel: "valor", medida: m.medida });
      if (cfg.anterior) {
        colunas.push({ id: `${m.id}_ant`, rotulo: `${rotulo} (${p.tituloAnterior ?? "antes"})`, unidade: info.unidade, casas, papel: "anterior", medida: m.medida });
        colunas.push({ id: `${m.id}_var`, rotulo: `Variação de ${info.curto}`, unidade: info.unidade === "%" ? "%" : info.unidade, casas, papel: "variacao", medida: m.medida });
      }
    }
    totais[m.id] = r.total;
    totaisAnteriores[m.id] = cfg.anterior ? r.totalAnterior : null;
    for (const l of r.linhas) {
      let linha = porChave.get(l.chave);
      if (!linha) {
        linha = { chave: l.chave, rotulo: l.rotulo, ...(l.detalhe ? { detalhe: l.detalhe } : {}), valores: {} };
        porChave.set(l.chave, linha);
        ordemDasChaves.push(l.chave);
      }
      linha.valores[m.id] = l.valor;
      if (cfg.anterior) {
        linha.valores[`${m.id}_ant`] = l.anterior ?? null;
        linha.valores[`${m.id}_var`] = l.valor != null && l.anterior != null ? Math.round((l.valor - l.anterior) * 10) / 10 : null;
      }
      if (colunasPor && l.celulas) for (const [k, v] of Object.entries(l.celulas)) linha.valores[`${m.id}:${k}`] = v;
    }
  }

  // Contas (km por treino, % do total…), na ordem pedida (uma conta pode usar a anterior).
  let linhas = ordemDasChaves.map((k) => porChave.get(k)!);
  const somas: Record<string, number> = {};
  const somar = (id: string) => (somas[id] ??= linhas.reduce((s, l) => s + (l.valores[id] ?? 0), 0));
  for (const c of (q.calculos ?? []).slice(0, 6)) {
    const existe = (id: string | number | undefined) => typeof id !== "string" || colunas.some((x) => x.id === id);
    if (!existe(c.a) || !existe(c.b)) {
      notas.push(`A conta “${c.rotulo}” usa uma coluna que não existe.`);
      continue;
    }
    // % do total: sobre a soma das linhas (o total de médias não somaria).
    const totaisDaConta = c.conta === "percentualDoTotal" ? { [c.a]: somar(c.a) } : {};
    if (c.conta !== "acumulado" && c.conta !== "posicao") for (const l of linhas) l.valores[c.id] = conta(c, l.valores, totaisDaConta);
    const ref = colunas.find((x) => x.id === c.a);
    const posicao = c.conta === "posicao";
    colunas.push({
      id: c.id,
      rotulo: c.rotulo,
      unidade: posicao ? "" : (c.unidade ?? (c.conta === "percentualDoTotal" || c.conta === "variacaoPercentual" ? "%" : (ref?.unidade ?? ""))),
      casas: posicao ? 0 : (c.casas ?? 1),
      papel: "conta",
    });
  }

  // Condições (todas precisam valer).
  const condicoes = (q.condicoes ?? []).filter((c) => colunas.some((x) => x.id === c.coluna) && Number.isFinite(c.valor));
  if (condicoes.length) linhas = linhas.filter((l) => condicoes.every((c) => compara(l.valores[c.coluna] ?? (c.op === "=" || c.op === "<=" || c.op === "<" ? 0 : null), c.op, c.valor)));

  // Ordem: a coluna pedida; sem pedido, a ordem natural (mês, faixa…) ou a 1ª medida, do maior para o menor.
  const ordem = q.ordenarPor && colunas.some((x) => x.id === q.ordenarPor) ? q.ordenarPor : null;
  const primeira = colunas.find((c) => c.papel === "valor")?.id ?? null;
  if (ordem || !temOrdemNatural(linhasPor)) {
    const col = ordem ?? primeira;
    if (col) {
      const sinal = q.crescente ? 1 : -1;
      linhas = [...linhas].sort((a, b) => {
        const va = a.valores[col];
        const vb = b.valores[col];
        if (va == null && vb == null) return a.rotulo.localeCompare(b.rotulo, "pt-BR");
        if (va == null) return 1;
        if (vb == null) return -1;
        return sinal * (va - vb) || a.rotulo.localeCompare(b.rotulo, "pt-BR");
      });
    }
  }

  // Contas que dependem da ordem: acumulado (soma corrida, ex.: km acumulados mês a mês) e posição (1º, 2º…).
  for (const c of (q.calculos ?? []).slice(0, 6)) {
    if (c.conta === "acumulado") {
      let soma = 0;
      for (const l of linhas) {
        soma += l.valores[c.a] ?? 0;
        l.valores[c.id] = Math.round(soma * 10) / 10;
      }
    } else if (c.conta === "posicao") {
      const ordenadas = [...linhas].filter((l) => l.valores[c.a] != null).sort((x, y) => (q.crescente ? 1 : -1) * ((x.valores[c.a] ?? 0) - (y.valores[c.a] ?? 0)));
      let pos = 0;
      let anterior: number | null = null;
      ordenadas.forEach((l, i) => {
        if (l.valores[c.a] !== anterior) pos = i + 1;
        anterior = l.valores[c.a] ?? null;
        l.valores[c.id] = pos;
      });
    }
  }

  // Destaque por grupo: os N primeiros de cada (equipe, sexo, cidade…).
  const destaque = q.destaquePorGrupo && RECORTES_DO_ATLETA.includes(q.destaquePorGrupo.recorte) && q.destaquePorGrupo.recorte !== "atleta" ? q.destaquePorGrupo : null;
  if (destaque) {
    const porId = new Map(atletas.map((a) => [a.id, a]));
    const n = Math.max(1, Math.min(20, Math.round(destaque.n)));
    const contagem = new Map<string, number>();
    const grupoDe = (l: LinhaDoQuadro) => {
      if (destaque.recorte === "equipe" && l.detalhe) return l.detalhe;
      const a = porId.get(l.chave.split("~")[0]);
      return a ? chaveDoAtleta(destaque.recorte, a, referencia).rotulo : "—";
    };
    const marcadas = linhas.map((l) => ({ ...l, grupo: grupoDe(l) }));
    const grupos = [...new Set(marcadas.map((l) => l.grupo))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    linhas = grupos.flatMap((g) =>
      marcadas
        .filter((l) => l.grupo === g)
        .filter((l) => {
          const k = (contagem.get(g) ?? 0) + 1;
          contagem.set(g, k);
          return k <= n;
        })
        .map((l, i) => ({ ...l, posicao: i + 1 })),
    );
  }
  const top = q.top && q.top > 0 ? Math.round(q.top) : null;
  if (top && !destaque) linhas = linhas.slice(0, top);

  const cortou = condicoes.length > 0 || !!top || !!destaque;
  const total = !cortou && linhasPor !== "atleta" && colunas.length ? Object.fromEntries(colunas.filter((c) => c.papel === "valor" && !c.id.includes(":")).map((c) => [c.id, totais[c.id] ?? null])) : null;

  const nomeDaColuna = (id: string) => colunas.find((c) => c.id === id)?.rotulo ?? id;
  const descricao = [
    q.equipe && q.equipe !== "todas" ? (q.equipe === "corrida" ? "Corrida" : "Bike") : null,
    q.sexo && q.sexo !== "todos" ? (q.sexo === "F" ? "feminino" : "masculino") : null,
    q.somenteAtivos === false ? "ativos e inativos" : null,
    criterio ? `critério ${contexto.criterios.find((c) => c.id === criterio)?.descricao ?? ""}` : null,
    ...filtros.map((f) => `${f.excluir ? "sem " : ""}${DIMENSOES[f.recorte].curto}: ${f.valores.join(", ")}`),
    ...condicoes.map((c) => `${nomeDaColuna(c.coluna).toLowerCase()} ${SIMBOLO[c.op]} ${c.valor}`),
    destaque ? `os ${destaque.n} primeiros de cada ${DIMENSOES[destaque.recorte].curto}` : null,
    top && !destaque ? `top ${top}` : null,
  ].filter((x): x is string => !!x);

  // Visual: o pedido, se fizer sentido com o que saiu; senão, o mais próximo (e o porquê).
  const valores = colunas.filter((c) => c.papel === "valor" && !c.id.includes(":"));
  const pivot = colunas.filter((c) => c.id.includes(":"));
  const unidade0 = valores[0]?.unidade;
  const seriesDeMedidas = valores.filter((c) => c.unidade === unidade0).slice(0, 6).map((c) => ({ id: c.id, rotulo: c.rotulo }));
  const series = pivot.length ? pivot.slice(0, 8).map((c) => ({ id: c.id, rotulo: c.rotulo })) : seriesDeMedidas;
  const pedido: Visual = q.visual ?? (q.grafico === "nenhum" ? "tabela" : "barras");
  let visual: Visual = pedido;
  let trocaDeVisual: string | null = null;
  const trocar = (para: Visual, motivo: string) => {
    visual = para;
    trocaDeVisual = motivo;
  };
  if (!linhas.length && visual !== "cartoes") visual = "tabela";
  else if (visual === "dispersao" && valores.length < 2) trocar("barras", "A dispersão precisa de duas medidas; mostrei em barras.");
  else if (visual === "calor" && !pivot.length) trocar("tabela", "O mapa de calor precisa de colunas por um recorte (ex.: mês); mostrei a tabela.");
  else if (visual === "empilhadas" && !pivot.length && seriesDeMedidas.length < 2) trocar("colunas", "Empilhar precisa de mais de uma série; mostrei em colunas.");
  else if (visual === "rosca" && (linhas.length > 12 || valores[0]?.unidade === "%")) trocar("barras", linhas.length > 12 ? "Fatias demais para uma rosca; mostrei em barras." : "Porcentagens não somam um todo; mostrei em barras.");
  else if ((visual === "colunas" || visual === "barras") && linhas.length > 60) trocar("tabela", "Linhas demais para o gráfico; mostrei a tabela.");
  else if (visual === "linha" && linhas.length < 2) trocar("colunas", "A linha precisa de pelo menos dois pontos.");

  // Cartões: o total de cada medida (do conjunto todo; com cortes, das linhas que ficaram).
  const cartoes: Cartao[] = valores.map((c) => {
    if (!cortou || !c.medida) return { id: c.id, rotulo: c.rotulo, unidade: c.unidade, casas: c.casas, valor: totais[c.id] ?? null, anterior: totaisAnteriores[c.id] ?? null, medida: c.medida };
    const vs = linhas.map((l) => l.valores[c.id]).filter((v): v is number => v != null);
    const info = MEDIDAS[c.medida];
    const media = info.agregacao === "media" || medidas.find((m) => m.id === c.id)?.modo === "media";
    const valor = !vs.length ? null : info.agregacao === "maximo" ? Math.max(...vs) : media ? Math.round((vs.reduce((t, v) => t + v, 0) / vs.length) * 10) / 10 : Math.round(vs.reduce((t, v) => t + v, 0) * 10) / 10;
    return { id: c.id, rotulo: media ? `${c.rotulo} (média)` : c.rotulo, unidade: c.unidade, casas: c.casas, valor, anterior: null, medida: c.medida };
  });
  if (cortou) cartoes.unshift({ id: "_linhas", rotulo: linhasPor === "atleta" ? "Atletas" : "Linhas", unidade: "", casas: 0, valor: linhas.length, anterior: null });

  const grafico = visual === "tabela" || linhas.length < 2 || linhas.length > 40 ? "nenhum" : "barras";
  return {
    titulo: q.titulo?.trim() || "Quadro",
    periodoTitulo: p.titulo,
    linhasPor,
    colunas,
    linhas,
    total,
    filtros: descricao,
    notas,
    grafico,
    colunaDoGrafico: ordem && colunas.find((c) => c.id === ordem)?.papel !== "anterior" ? ordem : primeira,
    atletasNoFiltro,
    visual,
    mostrarTabela: q.mostrarTabela ?? !(visual === "cartoes" || visual === "podio" || visual === "tabela"),
    largura: q.largura === "metade" ? "metade" : "inteira",
    nota: q.nota?.trim() ?? "",
    series,
    cartoes,
    trocaDeVisual,
  };
}

// ---------- leitura segura do que a IA devolve ----------

const MEDIDAS_VALIDAS = Object.keys(MEDIDAS) as Medida[];
const DIMS_VALIDAS = Object.keys(DIMENSOES) as Dimensao[];
const PRESETS: PresetPeriodo[] = ["mes", "mesPassado", "trimestre", "trimestrePassado", "ano", "anoPassado", "personalizado"];
const TIPOS: TipoLancamento[] = ["treino", "evento", "avulso", "reuniao", "importacao"];
const CONTAS: Conta[] = ["dividir", "multiplicar", "somar", "subtrair", "percentualDoTotal", "variacaoPercentual", "acumulado", "posicao"];
const OPS: Operador[] = [">=", ">", "<=", "<", "=", "!="];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-zA-Z][\w]{0,24}$/;

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const de = <T extends string>(v: unknown, ok: readonly T[], padrao: T): T => (typeof v === "string" && (ok as readonly string[]).includes(v) ? (v as T) : padrao);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const arr = (v: unknown) => (Array.isArray(v) ? v : []);

/** A receita da IA vira um pedido válido: o que não existe é descartado. */
export function lerPedidoDeRelatorio(v: unknown): PedidoDeRelatorio {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const quadros: QuadroPedido[] = [];
  for (const bruto of arr(r.quadros).slice(0, MAX_QUADROS)) {
    const q = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
    const ids = new Set<string>();
    const medidas: ColunaDeMedida[] = arr(q.medidas)
      .map((m, i) => {
        const x = (m && typeof m === "object" ? m : {}) as Record<string, unknown>;
        const medida = de<Medida | "">(x.medida, MEDIDAS_VALIDAS, "");
        if (!medida) return null;
        let id = typeof x.id === "string" && ID.test(x.id) ? x.id : `${medida}${i}`;
        if (ids.has(id)) id = `${id}_${i}`;
        ids.add(id);
        return { id, medida, modo: x.modo === "media" ? ("media" as const) : ("total" as const), comparar: x.comparar === true, ...(txt(x.rotulo, 40) ? { rotulo: txt(x.rotulo, 40) } : {}) };
      })
      .filter((m): m is NonNullable<typeof m> => !!m)
      .slice(0, MAX_MEDIDAS);
    if (!medidas.length) continue;
    const calculos: ColunaCalculada[] = arr(q.calculos)
      .map((c) => {
        const x = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
        const id = typeof x.id === "string" && ID.test(x.id) ? x.id : "";
        const contaLida = de<Conta | "">(x.conta, CONTAS, "");
        const a = txt(x.a, 40);
        if (!id || !contaLida || !a) return null;
        const b = typeof x.b === "number" && Number.isFinite(x.b) ? x.b : txt(x.b, 40) || undefined;
        const unidade = de<"" | "%" | "km" | "pts" | "x">(x.unidade, ["", "%", "km", "pts"], "x");
        const casas = num(x.casas);
        return { id, rotulo: txt(x.rotulo, 40) || id, conta: contaLida, a, ...(b !== undefined ? { b } : {}), ...(unidade !== "x" ? { unidade } : {}), ...(casas != null ? { casas: Math.max(0, Math.min(2, Math.round(casas))) } : {}) } satisfies ColunaCalculada;
      })
      .filter((c): c is ColunaCalculada => !!c)
      .slice(0, 6);
    const filtros: FiltroPorValor[] = arr(q.filtros)
      .map((f) => {
        const x = (f && typeof f === "object" ? f : {}) as Record<string, unknown>;
        const recorte = de<RecorteDoAtleta | "">(x.recorte, RECORTES_DO_ATLETA, "");
        const valores = arr(x.valores).map((s) => txt(s, 60)).filter(Boolean).slice(0, 30);
        return recorte && valores.length ? { recorte, valores, ...(x.excluir === true ? { excluir: true } : {}) } : null;
      })
      .filter((f): f is FiltroPorValor => !!f)
      .slice(0, 6);
    const condicoes: Condicao[] = arr(q.condicoes)
      .map((c) => {
        const x = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
        const valor = num(x.valor);
        const op = de<Operador | "">(x.op, OPS, "");
        const coluna = txt(x.coluna, 40);
        return coluna && op && valor != null ? { coluna, op, valor } : null;
      })
      .filter((c): c is Condicao => !!c)
      .slice(0, 6);
    const destaqueBruto = q.destaquePorGrupo && typeof q.destaquePorGrupo === "object" ? (q.destaquePorGrupo as Record<string, unknown>) : null;
    const recorteDestaque = destaqueBruto ? de<RecorteDoAtleta | "">(destaqueBruto.recorte, RECORTES_DO_ATLETA, "") : "";
    const nDestaque = destaqueBruto ? num(destaqueBruto.n) : null;
    const periodo = de<PresetPeriodo>(q.periodo, PRESETS, "trimestre");
    const deData = txt(q.de, 10);
    const ateData = txt(q.ate, 10);
    const personalizadoOk = periodo !== "personalizado" || (ISO.test(deData) && ISO.test(ateData) && deData <= ateData);
    const top = num(q.top);
    quadros.push({
      titulo: txt(q.titulo, 80) || "Quadro",
      periodo: personalizadoOk ? periodo : "trimestre",
      ...(periodo === "personalizado" && personalizadoOk ? { de: deData, ate: ateData } : {}),
      linhas: de<Dimensao>(q.linhas, DIMS_VALIDAS, "atleta"),
      colunasPor: q.colunasPor ? de<Dimensao | "">(q.colunasPor, DIMS_VALIDAS, "") || null : null,
      medidas,
      calculos,
      equipe: de(q.equipe, ["todas", "corrida", "bicicleta"] as const, "todas"),
      sexo: de(q.sexo, ["todos", "M", "F"] as const, "todos"),
      somenteAtivos: q.somenteAtivos !== false,
      criterio: txt(q.criterio, 60),
      tipo: de<TipoLancamento | "">(q.tipo, TIPOS, ""),
      filtros,
      condicoes,
      ordenarPor: txt(q.ordenarPor, 40) || null,
      crescente: q.crescente === true,
      top: top != null && top > 0 ? Math.min(200, Math.round(top)) : null,
      destaquePorGrupo: recorteDestaque && recorteDestaque !== "atleta" && nDestaque != null && nDestaque > 0 ? { recorte: recorteDestaque, n: Math.min(20, Math.round(nDestaque)) } : null,
      grafico: q.grafico === "nenhum" ? "nenhum" : "barras",
      ...(typeof q.visual === "string" && (VISUAIS as string[]).includes(q.visual) ? { visual: q.visual as Visual } : {}),
      ...(typeof q.mostrarTabela === "boolean" ? { mostrarTabela: q.mostrarTabela } : {}),
      largura: q.largura === "metade" ? "metade" : "inteira",
      ...(txt(q.nota, 200) ? { nota: txt(q.nota, 200) } : {}),
    });
  }
  const respondivel = r.respondivel !== false && quadros.length > 0;
  return {
    respondivel,
    titulo: txt(r.titulo, 100) || "Relatório",
    entendimento: txt(r.entendimento, 300),
    aviso: txt(r.aviso, 300) || (respondivel ? null : "Essa pergunta não dá para responder com os dados de treino do portal."),
    quadros: respondivel ? quadros : [],
  };
}
