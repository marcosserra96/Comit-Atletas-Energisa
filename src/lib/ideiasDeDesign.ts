/**
 * Ideias de design: versões do mesmo slide personalizado com uma composição
 * melhor (como o "Designer" do PowerPoint). O motor entende o papel de cada
 * elemento (título, destaque, dados, imagem, texto), tenta composições que
 * fazem sentido para aquela combinação, encaixa a fonte dos textos no espaço,
 * dá nota a cada uma e devolve as melhores. Só mexe em posição, tamanho e no
 * encaixe dos textos; conteúdo, cores e animações ficam como estão.
 *
 * As propostas da IA (rota /api/reunioes-resultados/ideias) passam por
 * `ideiaDaProposta`, que aplica os mesmos limites.
 */
import { textoSemMarcas } from "@/lib/textoRico";
import { ALTURA_SLIDE, LARGURA_SLIDE, TAMANHO_BASE, escalaDoConteudo, limitarCaixa, type ElementoSlide, type Retangulo } from "./slidePersonalizado";

export type Papel = "titulo" | "destaque" | "dados" | "midia" | "texto" | "decoracao";

export interface Ideia {
  id: string;
  nome: string;
  elementos: ElementoSlide[];
  /** Menor é melhor (só para ordenar). */
  nota: number;
  /** Veio da IA. */
  ia?: boolean;
}

/** Área segura do slide: longe das bordas e do rodapé da moldura do tema. */
export const AREA_UTIL: Retangulo = { x: 112, y: 96, l: 1696, a: 848 };
const GAP = 48;
const ALTURA_TITULO = 150;

const PRIORIDADE: Record<Papel, number> = { titulo: 0, destaque: 1, dados: 2, midia: 3, texto: 4, decoracao: 9 };

export function papelDe(el: ElementoSlide, tituloId: string | null): Papel {
  if (el.id === tituloId) return "titulo";
  switch (el.tipo) {
    case "numero":
      return "destaque";
    case "analise":
    case "ranking":
    case "tabela":
      return "dados";
    case "video":
    case "imagem":
    case "fotos":
    case "atleta":
      return "midia";
    case "texto":
    case "lista":
      return "texto";
    default:
      return "decoracao";
  }
}

/** O título do slide: o texto com fonte de título (o primeiro), ou nenhum. */
export function tituloDoSlide(elementos: readonly ElementoSlide[]): ElementoSlide | null {
  return elementos.find((e) => !e.oculto && e.tipo === "texto" && e.fonte === "titulo") ?? null;
}

/** Fonte do título para caber numa linha da área útil. */
export function tamanhoDoTituloNaLinha(texto: string, largura = AREA_UTIL.l) {
  const n = Math.max(1, texto.length);
  // Fonte de título condensada: ~0,5 da altura por letra.
  return Math.max(48, Math.min(120, Math.floor(largura / (n * 0.52))));
}

/** A maior fonte (até `maximo`) em que o texto cabe na caixa, por estimativa de linhas. */
export function fonteQueCabe(texto: string, l: number, a: number, maximo = 64, minimo = 24): number {
  const palavras = texto.length || 1;
  for (let t = maximo; t > minimo; t -= 2) {
    const porLinha = Math.max(1, Math.floor(l / (t * 0.52)));
    const linhas = texto.split("\n").reduce((s, p) => s + Math.max(1, Math.ceil(p.length / porLinha)), 0) || Math.ceil(palavras / porLinha);
    if (linhas * t * 1.3 <= a) return t;
  }
  return minimo;
}

/** Fonte de uma lista para os itens caberem na caixa. */
function fonteDaLista(itens: readonly string[], l: number, a: number) {
  for (let t = 56; t > 20; t -= 2) {
    const porLinha = Math.max(1, Math.floor((l - t * 1.6) / (t * 0.52)));
    const linhas = itens.reduce((s, i) => s + Math.max(1, Math.ceil(i.length / porLinha)), 0);
    if (linhas * t * 1.35 + itens.length * t * 0.5 <= a) return t;
  }
  return 20;
}

/* ------------------------------------------------------------------ */
/* Composições                                                          */
/* ------------------------------------------------------------------ */

type Composicao = { id: string; nome: string; caixas: (area: Retangulo, n: number) => Retangulo[] | null };

const dividir = (inicio: number, total: number, partes: number, pesos?: number[]) => {
  const p = pesos ?? Array(partes).fill(1);
  const soma = p.reduce((s, x) => s + x, 0);
  const livre = total - GAP * (partes - 1);
  let cursor = inicio;
  return p.map((x) => {
    const tam = (livre * x) / soma;
    const r = { inicio: cursor, tam };
    cursor += tam + GAP;
    return r;
  });
};

const COMPOSICOES: Composicao[] = [
  {
    id: "inteiro",
    nome: "Ocupa tudo",
    caixas: (r, n) => (n === 1 ? [r] : null),
  },
  {
    id: "foco",
    nome: "Foco no centro",
    caixas: (r, n) => (n === 1 ? [{ x: r.x + r.l * 0.15, y: r.y + r.a * 0.08, l: r.l * 0.7, a: r.a * 0.84 }] : null),
  },
  {
    id: "colunas",
    nome: "Lado a lado",
    caixas: (r, n) => (n >= 2 && n <= 4 ? dividir(r.x, r.l, n).map((c) => ({ x: c.inicio, y: r.y, l: c.tam, a: r.a })) : null),
  },
  {
    id: "linhas",
    nome: "Um embaixo do outro",
    caixas: (r, n) => (n >= 2 && n <= 3 ? dividir(r.y, r.a, n).map((c) => ({ x: r.x, y: c.inicio, l: r.l, a: c.tam })) : null),
  },
  {
    id: "destaque-esquerda",
    nome: "Principal à esquerda",
    caixas: (r, n) => {
      if (n < 2 || n > 4) return null;
      const [grande, lado] = dividir(r.x, r.l, 2, [1.45, 1]);
      const pilha = dividir(r.y, r.a, n - 1);
      return [{ x: grande.inicio, y: r.y, l: grande.tam, a: r.a }, ...pilha.map((c) => ({ x: lado.inicio, y: c.inicio, l: lado.tam, a: c.tam }))];
    },
  },
  {
    id: "destaque-direita",
    nome: "Principal à direita",
    caixas: (r, n) => {
      if (n < 2 || n > 4) return null;
      const [lado, grande] = dividir(r.x, r.l, 2, [1, 1.45]);
      const pilha = dividir(r.y, r.a, n - 1);
      return [{ x: grande.inicio, y: r.y, l: grande.tam, a: r.a }, ...pilha.map((c) => ({ x: lado.inicio, y: c.inicio, l: lado.tam, a: c.tam }))];
    },
  },
  {
    id: "destaque-topo",
    nome: "Principal em cima",
    caixas: (r, n) => {
      if (n < 2 || n > 4) return null;
      const [cima, baixo] = dividir(r.y, r.a, 2, [1.5, 1]);
      const fila = dividir(r.x, r.l, n - 1);
      return [{ x: r.x, y: cima.inicio, l: r.l, a: cima.tam }, ...fila.map((c) => ({ x: c.inicio, y: baixo.inicio, l: c.tam, a: baixo.tam }))];
    },
  },
  {
    id: "grade",
    nome: "Grade",
    caixas: (r, n) => {
      if (n < 3 || n > 9) return null;
      const colunas = n <= 4 ? 2 : 3;
      const linhas = Math.ceil(n / colunas);
      const faixas = dividir(r.y, r.a, linhas);
      const out: Retangulo[] = [];
      faixas.forEach((f, i) => {
        // A última linha, se incompleta, divide a largura entre os que sobraram.
        const nessa = Math.min(colunas, n - i * colunas);
        for (const c of dividir(r.x, r.l, nessa)) out.push({ x: c.inicio, y: f.inicio, l: c.tam, a: f.tam });
      });
      return out;
    },
  },
];

/* ------------------------------------------------------------------ */
/* Montagem e nota                                                      */
/* ------------------------------------------------------------------ */

const arredondar = (r: Retangulo): Retangulo => ({ x: Math.round(r.x), y: Math.round(r.y), l: Math.round(r.l), a: Math.round(r.a) });

/** Põe o elemento na caixa nova, com o texto encaixado no espaço. */
function encaixar(el: ElementoSlide, r: Retangulo, papel: Papel): ElementoSlide {
  const caixa = arredondar(r);
  if (el.tipo === "texto") {
    if (papel === "titulo") return limitarCaixa({ ...el, ...caixa, tamanho: tamanhoDoTituloNaLinha(textoSemMarcas(el.texto), caixa.l), vertical: "meio" });
    return limitarCaixa({ ...el, ...caixa, tamanho: fonteQueCabe(textoSemMarcas(el.texto), caixa.l, caixa.a), vertical: "meio" });
  }
  if (el.tipo === "lista") return limitarCaixa({ ...el, ...caixa, tamanho: fonteDaLista(el.itens, caixa.l, caixa.a) });
  if (el.tipo === "imagem") return limitarCaixa({ ...el, ...caixa, ajuste: "cobrir" });
  return limitarCaixa({ ...el, ...caixa });
}

/**
 * Nota de uma versão (menor é melhor): blocos com dados numa caixa com a forma
 * parecida com a deles (o conteúdo aproveita o espaço), nada pequeno demais
 * para ler na tela, textos com fonte confortável.
 */
export function notaDaVersao(elementos: readonly ElementoSlide[]): number {
  let nota = 0;
  for (const el of elementos) {
    if (el.oculto) continue;
    const base = TAMANHO_BASE[el.tipo];
    if (base) {
      nota += Math.abs(Math.log(el.l / el.a / (base.l / base.a)));
      const s = escalaDoConteudo(el);
      if (s < 0.5) nota += (0.5 - s) * 8;
    }
    if (el.tipo === "texto" && el.fonte !== "titulo" && el.tamanho < 30) nota += (30 - el.tamanho) / 6;
    if (el.tipo === "lista" && el.tamanho < 28) nota += (28 - el.tamanho) / 6;
    if (el.tipo === "imagem") nota += Math.abs(Math.log(el.l / el.a / (16 / 9))) * 0.3;
  }
  return Math.round(nota * 1000) / 1000;
}

const mesmaComposicao = (a: readonly ElementoSlide[], b: readonly ElementoSlide[]) => a.every((x, i) => x.x === b[i].x && x.y === b[i].y && x.l === b[i].l && x.a === b[i].a);

/**
 * As melhores versões do slide (até `quantas`). Elementos escondidos e formas
 * (decoração) ficam onde estão. Sem nada para organizar, nenhuma.
 */
export function ideiasDeDesign(elementos: readonly ElementoSlide[], quantas = 4): Ideia[] {
  const titulo = tituloDoSlide(elementos);
  const tituloId = titulo?.id ?? null;
  const conteudo = elementos
    .filter((e) => !e.oculto && papelDe(e, tituloId) !== "decoracao" && e.id !== tituloId)
    .map((e, i) => ({ e, i }))
    .sort((a, b) => PRIORIDADE[papelDe(a.e, tituloId)] - PRIORIDADE[papelDe(b.e, tituloId)] || a.i - b.i)
    .map((x) => x.e);
  if (!conteudo.length && !titulo) return [];

  const area: Retangulo = titulo ? { x: AREA_UTIL.x, y: AREA_UTIL.y + ALTURA_TITULO + 32, l: AREA_UTIL.l, a: AREA_UTIL.a - ALTURA_TITULO - 32 } : AREA_UTIL;
  const caixaTitulo: Retangulo = { x: AREA_UTIL.x, y: AREA_UTIL.y, l: AREA_UTIL.l, a: ALTURA_TITULO };
  const versoes: Ideia[] = [];

  const montar = (id: string, nome: string, caixas: Retangulo[], extra?: (els: Map<string, ElementoSlide>) => void) => {
    const novos = new Map<string, ElementoSlide>();
    conteudo.forEach((e, i) => novos.set(e.id, encaixar(e, caixas[i], papelDe(e, tituloId))));
    if (titulo) novos.set(titulo.id, encaixar(titulo, caixaTitulo, "titulo"));
    extra?.(novos);
    const els = elementos.map((e) => novos.get(e.id) ?? e);
    versoes.push({ id, nome, elementos: els, nota: notaDaVersao(els) });
  };

  if (!conteudo.length && titulo) {
    // Só o título: no meio do slide, grande.
    const meio = { x: AREA_UTIL.x, y: (ALTURA_SLIDE - 240) / 2, l: AREA_UTIL.l, a: 240 };
    const novos = elementos.map((e) => (e.id === titulo.id ? limitarCaixa({ ...encaixar(e, meio, "titulo"), ...(e.tipo === "texto" ? { alinhar: "centro" as const } : {}) }) : e));
    return [{ id: "titulo-centro", nome: "Título no centro", elementos: novos, nota: 0 }];
  }

  for (const c of COMPOSICOES) {
    const caixas = c.caixas(area, conteudo.length);
    if (caixas) montar(c.id, c.nome, caixas);
  }

  // Imagem ao lado: a primeira imagem ocupa a metade esquerda inteira (sangrando), o resto à direita.
  const imagem = conteudo.find((e) => e.tipo === "imagem");
  if (imagem && conteudo.length <= 4) {
    const resto = conteudo.filter((e) => e !== imagem);
    const direita: Retangulo = { x: LARGURA_SLIDE / 2 + 64, y: AREA_UTIL.y, l: LARGURA_SLIDE / 2 - 64 - 112, a: AREA_UTIL.a };
    const topo = titulo ? { ...direita, a: 220 } : null;
    const corpo = titulo ? { ...direita, y: direita.y + 220 + 32, a: direita.a - 220 - 32 } : direita;
    const pilha = resto.length ? dividir(corpo.y, corpo.a, resto.length) : [];
    const novos = new Map<string, ElementoSlide>();
    novos.set(imagem.id, encaixar(imagem, { x: 0, y: 0, l: LARGURA_SLIDE / 2, a: ALTURA_SLIDE }, "midia"));
    resto.forEach((e, i) => novos.set(e.id, encaixar(e, { x: corpo.x, y: pilha[i].inicio, l: corpo.l, a: pilha[i].tam }, papelDe(e, tituloId))));
    if (titulo && topo) novos.set(titulo.id, limitarCaixa({ ...encaixar(titulo, topo, "titulo"), ...(titulo.tipo === "texto" ? { tamanho: Math.min(96, tamanhoDoTituloNaLinha(titulo.texto, topo.l * 1.8)) } : {}) }));
    const els = elementos.map((e) => novos.get(e.id) ?? e);
    // Imagem grande é escolha forte: entra entre as primeiras.
    versoes.push({ id: "imagem-lado", nome: "Imagem ao lado", elementos: els, nota: notaDaVersao(els) - 0.4 });
  }

  // As melhores, sem repetir a mesma composição.
  const unicas: Ideia[] = [];
  for (const v of versoes.sort((a, b) => a.nota - b.nota)) {
    if (unicas.some((u) => mesmaComposicao(u.elementos, v.elementos))) continue;
    unicas.push(v);
    if (unicas.length >= quantas) break;
  }
  return unicas;
}

/* ------------------------------------------------------------------ */
/* Proposta da IA                                                       */
/* ------------------------------------------------------------------ */

export interface PropostaDaIA {
  nome?: unknown;
  caixas?: unknown;
}

/** O que a IA recebe: só a estrutura (tipo, papel, tamanho do texto), sem nome nem número de atleta. */
export function descricaoParaIA(elementos: readonly ElementoSlide[]) {
  const tituloId = tituloDoSlide(elementos)?.id ?? null;
  return elementos
    .filter((e) => !e.oculto)
    .map((e) => ({
      id: e.id,
      tipo: e.tipo,
      papel: papelDe(e, tituloId),
      ...(e.tipo === "texto" ? { letras: textoSemMarcas(e.texto).length } : {}),
      ...(e.tipo === "lista" ? { itens: e.itens.length } : {}),
      ...(TAMANHO_BASE[e.tipo] ? { formaIdeal: Math.round((TAMANHO_BASE[e.tipo]!.l / TAMANHO_BASE[e.tipo]!.a) * 100) / 100 } : {}),
      caixa: { x: e.x, y: e.y, l: e.l, a: e.a },
    }));
}

/**
 * Proposta da IA → versão do slide, com os mesmos limites das nossas: só os
 * elementos que existem, caixas dentro do slide, textos encaixados de novo.
 */
export function ideiaDaProposta(elementos: readonly ElementoSlide[], proposta: PropostaDaIA, i: number): Ideia | null {
  if (!Array.isArray(proposta.caixas)) return null;
  const tituloId = tituloDoSlide(elementos)?.id ?? null;
  const novos = new Map<string, ElementoSlide>();
  for (const c of proposta.caixas as Record<string, unknown>[]) {
    const el = elementos.find((e) => e.id === c?.id);
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);
    const r = { x: n(c?.x), y: n(c?.y), l: n(c?.l), a: n(c?.a) };
    if (!el || Object.values(r).some(Number.isNaN) || r.l < 40 || r.a < 24) continue;
    novos.set(el.id, encaixar(el, { x: Math.max(0, r.x), y: Math.max(0, r.y), l: Math.min(LARGURA_SLIDE, r.l), a: Math.min(ALTURA_SLIDE, r.a) }, papelDe(el, tituloId)));
  }
  if (!novos.size) return null;
  const els = elementos.map((e) => novos.get(e.id) ?? e);
  const nome = typeof proposta.nome === "string" && proposta.nome.trim() ? proposta.nome.trim().slice(0, 40) : `Ideia ${i + 1}`;
  return { id: `ia-${i}`, nome, elementos: els, nota: notaDaVersao(els), ia: true };
}

/* ------------------------------------------------------------------ */
/* Revisão: o que um designer apontaria                                 */
/* ------------------------------------------------------------------ */

export type ProblemaDeDesign = "fora" | "cortado" | "pequeno" | "sobreposto";

const CONTEUDO = new Set<ElementoSlide["tipo"]>(["texto", "lista", "numero", "analise", "ranking", "atleta", "fotos", "tabela"]);

/** Linhas que o texto ocupa na fonte dele (estimativa, a mesma das ideias). */
function alturaDoTexto(texto: string, tamanho: number, largura: number) {
  const porLinha = Math.max(1, Math.floor(largura / (tamanho * 0.52)));
  const linhas = texto.split("\n").reduce((s, p) => s + Math.max(1, Math.ceil(p.length / porLinha)), 0);
  return linhas * tamanho * 1.3;
}

/**
 * Quantas letras cabem num texto que hoje não cabe na caixa (para pedir à IA
 * uma versão mais curta). Null se o texto já cabe.
 */
export function letrasQueCabem(el: { texto: string; tamanho: number; l: number; a: number; caixaAlta?: boolean }): number | null {
  const limpo = textoSemMarcas(el.texto);
  const altura = alturaDoTexto(el.caixaAlta ? limpo.toUpperCase() : limpo, el.tamanho, el.l);
  if (altura <= el.a * 1.05) return null;
  return Math.max(8, Math.floor(limpo.length * (el.a / altura) * 0.9));
}

/**
 * Problemas de um slide: elemento saindo da borda, texto que não cabe na
 * caixa, letra pequena demais para ler no telão, blocos um em cima do outro.
 */
export function problemasDeDesign(elementos: readonly ElementoSlide[]): ProblemaDeDesign[] {
  const visiveis = elementos.filter((e) => !e.oculto);
  const achados = new Set<ProblemaDeDesign>();
  for (const e of visiveis) {
    // Imagem e forma podem sangrar de propósito.
    if (e.tipo !== "imagem" && e.tipo !== "forma" && (e.x < -8 || e.y < -8 || e.x + e.l > LARGURA_SLIDE + 8 || e.y + e.a > ALTURA_SLIDE + 8)) achados.add("fora");
    if (e.tipo === "texto" && e.texto.trim() && alturaDoTexto(e.caixaAlta ? textoSemMarcas(e.texto).toUpperCase() : textoSemMarcas(e.texto), e.tamanho, e.l) > e.a * 1.2) achados.add("cortado");
    if ((e.tipo === "texto" && e.tamanho < 24) || (e.tipo === "lista" && e.tamanho < 22) || (TAMANHO_BASE[e.tipo] && escalaDoConteudo(e) < 0.4)) achados.add("pequeno");
  }
  const blocos = visiveis.filter((e) => CONTEUDO.has(e.tipo));
  for (let i = 0; i < blocos.length; i++)
    for (let j = i + 1; j < blocos.length; j++) {
      const a = blocos[i];
      const b = blocos[j];
      const l = Math.min(a.x + a.l, b.x + b.l) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.a, b.y + b.a) - Math.max(a.y, b.y);
      if (l > 0 && h > 0 && l * h > 0.15 * Math.min(a.l * a.a, b.l * b.a)) achados.add("sobreposto");
    }
  return [...achados];
}
