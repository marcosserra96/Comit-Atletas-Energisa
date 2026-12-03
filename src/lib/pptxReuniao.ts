"use client";

/**
 * Exporta a apresentação da reunião para PowerPoint (.pptx), editável:
 * - Todo texto do slide vira caixa de texto do PowerPoint, no mesmo lugar,
 *   com a mesma fonte, tamanho, cor e peso (lido do slide já desenhado).
 * - O resto (fotos, artes, cartões, gráficos) vai numa imagem de fundo,
 *   desenhada sem os textos, para não aparecerem duas vezes.
 * - As anotações do apresentador vão para as anotações de cada slide.
 */
import type { SlideDef } from "@/lib/reuniaoResultados";

const L = 1920;
const A = 1080;
/** Slide 16:9 do PowerPoint: 13,333 × 7,5 polegadas. */
const POL = 13.333 / L;
/** 1080 px = 540 pt. */
const PT = 0.5;

/** Uma caixa de texto do PowerPoint, em px do slide (1920×1080). */
export interface CaixaDeTexto {
  x: number;
  y: number;
  w: number;
  h: number;
  trechos: { text: string; options: Record<string, unknown> }[];
  align: "left" | "center" | "right";
  /** Várias linhas: espaçamento entre elas (1 = simples). */
  espacamento?: number;
  quebra: boolean;
}

/** "rgba(255, 255, 255, 0.8)" → cor e transparência do PowerPoint. */
export function corDoCss(css: string, opacidade = 1): { color: string; transparency?: number } | null {
  const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/.exec(css);
  if (!m) {
    const h = /#([0-9a-f]{6})/i.exec(css);
    return h ? { color: h[1].toUpperCase() } : null;
  }
  const canal = (v: string) => Math.max(0, Math.min(255, Math.round(Number(v)))).toString(16).padStart(2, "0");
  const alfa = (m[4] ? (m[4].endsWith("%") ? Number(m[4].slice(0, -1)) / 100 : Number(m[4])) : 1) * opacidade;
  if (alfa <= 0.02) return null;
  const transparencia = Math.round((1 - alfa) * 100);
  return { color: `${canal(m[1])}${canal(m[2])}${canal(m[3])}`.toUpperCase(), ...(transparencia > 0 ? { transparency: transparencia } : {}) };
}

/** Primeira fonte da pilha CSS, sem aspas. */
export const primeiraFonte = (familia: string) => familia.split(",")[0].replace(/['"]/g, "").trim();

const PESOS: Record<number, string> = { 100: "Thin", 200: "ExtraLight", 300: "Light", 500: "Medium", 600: "SemiBold", 800: "ExtraBold", 900: "Black" };

/**
 * Fonte e negrito como o PowerPoint entende: ele só conhece normal e negrito
 * por família; os outros pesos são famílias à parte ("Barlow Condensed ExtraBold").
 */
export function fonteDoPeso(familia: string, peso: number): { fontFace: string; bold: boolean } {
  const p = Math.round(peso / 100) * 100;
  if (p === 700) return { fontFace: familia, bold: true };
  if (p === 400 || !PESOS[p]) return { fontFace: familia, bold: p > 700 };
  return { fontFace: `${familia} ${PESOS[p]}`, bold: false };
}

/** Texto como aparece: espaços juntados (ou quebras mantidas) e maiúsculas do CSS. */
export function textoVisivel(texto: string, whiteSpace: string, transformacao: string) {
  let t = whiteSpace.startsWith("pre") ? texto.replace(/[ \t]+/g, " ") : texto.replace(/\s+/g, " ");
  if (transformacao === "uppercase") t = t.toLocaleUpperCase("pt-BR");
  else if (transformacao === "lowercase") t = t.toLocaleLowerCase("pt-BR");
  return t;
}

const BLOCOS_INLINE = new Set(["inline", "contents"]);

/** O bloco do texto: o elemento mais próximo que não é inline (uma caixa no PowerPoint por bloco). */
function blocoDe(el: Element, raiz: Element) {
  let atual: Element | null = el;
  while (atual && atual !== raiz) {
    if (!BLOCOS_INLINE.has(getComputedStyle(atual).display)) return atual;
    atual = atual.parentElement;
  }
  return raiz;
}

/** Opacidade somada até a raiz, e se algo no caminho gira o texto (aí ele fica na imagem). */
function caminho(el: Element, raiz: Element) {
  let opacidade = 1;
  let girado = false;
  for (let atual: Element | null = el; atual && atual !== raiz.parentElement; atual = atual.parentElement) {
    const cs = getComputedStyle(atual);
    opacidade *= Number(cs.opacity) || 0;
    if (cs.transform && cs.transform !== "none") {
      const m = /matrix\(([^)]+)\)/.exec(cs.transform);
      if (!m || Math.abs(Number(m[1].split(",")[1])) > 0.01) girado = true;
    }
  }
  return { opacidade, girado };
}

/**
 * Lê os textos do slide desenhado e devolve as caixas do PowerPoint, mais os
 * elementos que pintam esses textos (para escondê-los na imagem de fundo).
 */
export function extrairTextos(raiz: HTMLElement): { caixas: CaixaDeTexto[]; pintores: HTMLElement[] } {
  const r0 = raiz.getBoundingClientRect();
  const escala = r0.width / L || 1;
  const grupos = new Map<Element, (Text | "quebra")[]>();
  const andar = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let no = andar.nextNode(); no; no = andar.nextNode()) {
    if (no instanceof Element) {
      if (no.tagName === "BR" && no.parentElement) {
        const b = blocoDe(no.parentElement, raiz);
        grupos.get(b)?.push("quebra");
      }
      continue;
    }
    const t = no as Text;
    const pai = t.parentElement;
    if (!pai || !t.data || pai.closest("svg")) continue;
    // Só espaço: entra como separador ("Time de" + " " + "Corrida"), se o bloco já tem texto.
    if (!t.data.trim()) {
      const b = blocoDe(pai, raiz);
      if (grupos.get(b)?.length) grupos.get(b)!.push(t);
      continue;
    }
    const cs = getComputedStyle(pai);
    if (cs.visibility === "hidden" || cs.display === "none") continue;
    const { opacidade, girado } = caminho(pai, raiz);
    if (opacidade < 0.05 || girado) continue;
    const b = blocoDe(pai, raiz);
    if (!grupos.has(b)) grupos.set(b, []);
    grupos.get(b)!.push(t);
  }

  const caixas: CaixaDeTexto[] = [];
  const pintores = new Set<HTMLElement>();
  for (const [bloco, itens] of grupos) {
    const nos = itens.filter((i): i is Text => i !== "quebra");
    if (nos.length === 0) continue;
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    const topos: number[] = [];
    let maiorFonte = 0;
    let primeiroTopo = Infinity;
    for (const t of nos) {
      if (!t.data.trim()) continue;
      const r = document.createRange();
      r.selectNodeContents(t);
      for (const q of r.getClientRects()) {
        if (q.width < 0.5) continue;
        x1 = Math.min(x1, q.left); y1 = Math.min(y1, q.top); x2 = Math.max(x2, q.right); y2 = Math.max(y2, q.bottom);
        topos.push(q.top);
        if (primeiroTopo === Infinity) primeiroTopo = q.top;
      }
      maiorFonte = Math.max(maiorFonte, parseFloat(getComputedStyle(t.parentElement!).fontSize) || 0);
    }
    if (!Number.isFinite(x1)) continue;
    // Fora do slide (cortado por overflow): não vai.
    if (x2 < r0.left || y2 < r0.top || x1 > r0.right || y1 > r0.bottom) continue;
    const linhas = new Set(topos.map((t) => Math.round((t - r0.top) / Math.max(4, maiorFonte * escala * 0.5)))).size;

    const trechos: CaixaDeTexto["trechos"] = [];
    for (const item of itens) {
      if (item === "quebra") {
        if (trechos.length) trechos[trechos.length - 1].options.breakLine = true;
        continue;
      }
      const pai = item.parentElement!;
      const cs = getComputedStyle(pai);
      const gradiente = cs.backgroundClip === "text" || cs.getPropertyValue("-webkit-background-clip") === "text";
      const cor = gradiente ? corDoCss(cs.backgroundImage) : corDoCss(cs.getPropertyValue("-webkit-text-fill-color") || cs.color, caminho(pai, raiz).opacidade);
      if (!cor) continue;
      let texto = textoVisivel(item.data, cs.whiteSpace, cs.textTransform);
      // Texto cortado com reticências no slide: corta igual.
      if (cs.textOverflow === "ellipsis" && pai.scrollWidth > pai.clientWidth + 1) {
        const n = Math.max(1, Math.floor((texto.length * pai.clientWidth) / pai.scrollWidth) - 1);
        texto = `${texto.slice(0, n).trimEnd()}…`;
      }
      const espacamento = parseFloat(cs.letterSpacing);
      const partes = cs.whiteSpace.startsWith("pre") ? texto.split("\n") : [texto];
      partes.forEach((parte, k) => {
        trechos.push({
          text: parte,
          options: {
            ...fonteDoPeso(primeiraFonte(cs.fontFamily), Number(cs.fontWeight) || 400),
            fontSize: Math.round((parseFloat(cs.fontSize) || 16) * PT * 10) / 10,
            italic: cs.fontStyle === "italic",
            ...cor,
            ...(Number.isFinite(espacamento) && espacamento !== 0 ? { charSpacing: Math.round(espacamento * PT * 10) / 10 } : {}),
            ...(k < partes.length - 1 ? { breakLine: true } : {}),
          },
        });
      });
      pintores.add(pai);
    }
    // Espaços: tira do começo e do fim da caixa e junta os repetidos entre trechos.
    for (let k = 0; k < trechos.length; k++) {
      const anterior = trechos[k - 1];
      if (k === 0 || anterior?.options.breakLine) trechos[k].text = trechos[k].text.replace(/^ +/, "");
      else if (anterior.text.endsWith(" ")) trechos[k].text = trechos[k].text.replace(/^ +/, "");
      if (k === trechos.length - 1 || trechos[k].options.breakLine) trechos[k].text = trechos[k].text.replace(/ +$/, "");
    }
    const finais = trechos.filter((t) => t.text || t.options.breakLine);
    if (!finais.some((t) => t.text.trim())) continue;

    const csb = getComputedStyle(bloco);
    const align = csb.textAlign === "center" ? "center" : csb.textAlign === "right" || csb.textAlign === "end" ? "right" : "left";
    const alturaLinha = parseFloat(csb.lineHeight);
    let x = (x1 - r0.left) / escala;
    let w = (x2 - x1) / escala;
    // A mesma fonte mede um pouco diferente no PowerPoint: folga para não quebrar linha.
    const folga = w * 0.06 + 8;
    if (align === "center") x -= folga / 2;
    else if (align === "right") x -= folga;
    w += folga;
    // Uma linha: a caixa começa onde o texto começa (espaçamento simples, igual ao navegador).
    // Várias: o espaçamento vem da altura da linha do slide (simples ≈ 1,2 × o tamanho da fonte),
    // e a caixa sobe o que o PowerPoint desce a primeira linha.
    const multiplo = linhas > 1 && Number.isFinite(alturaLinha) && maiorFonte > 0 ? Math.round((alturaLinha / (maiorFonte * 1.2)) * 100) / 100 : undefined;
    const topo = (primeiroTopo - r0.top) / escala + (multiplo ? maiorFonte * 0.98 * (1 - multiplo) : 0);
    caixas.push({
      x,
      y: topo,
      w,
      h: (y2 - y1) / escala,
      trechos: finais,
      align,
      ...(multiplo ? { espacamento: multiplo } : {}),
      quebra: linhas > 1,
    });
  }
  return { caixas, pintores: [...pintores] };
}

/** Esconde os textos (que vão como caixa) só durante a foto do fundo. */
function semOsTextos(pintores: HTMLElement[]) {
  const antes = pintores.map((el) => el.getAttribute("style"));
  for (const el of pintores) {
    el.style.setProperty("-webkit-text-fill-color", "transparent", "important");
    el.style.setProperty("text-shadow", "none", "important");
    const cs = getComputedStyle(el);
    if (cs.backgroundClip === "text" || cs.getPropertyValue("-webkit-background-clip") === "text") el.style.setProperty("background-image", "none", "important");
  }
  return () =>
    pintores.forEach((el, i) => {
      if (antes[i] === null) el.removeAttribute("style");
      else el.setAttribute("style", antes[i]!);
    });
}

/** Espera as imagens do slide carregarem (fotos, QR) antes de desenhar. */
export async function esperarImagens(nos: (HTMLElement | null | undefined)[]) {
  const imgs = nos.flatMap((n) => (n ? [...n.querySelectorAll("img")] : []));
  await Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => undefined))));
}

const px = (n: number) => n * POL;

export async function gerarPptxDosSlides(params: {
  slides: SlideDef[];
  /** Mesmos nós renderizados para o PDF, na ordem dos slides (um por slide). */
  nos: (HTMLElement | null | undefined)[];
  notas: (indice: number) => string;
  nomeArquivo: string;
  titulo: string;
  onProgresso?: (feitos: number) => void;
}) {
  const [{ default: PptxGenJS }, { toJpeg }] = await Promise.all([import("pptxgenjs"), import("html-to-image")]);
  await document.fonts.ready;
  await esperarImagens(params.nos);
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Comitê Atletas Energisa";
  pptx.title = params.titulo;

  for (const [i] of params.slides.entries()) {
    const s = pptx.addSlide();
    const no = params.nos[i];
    if (no) {
      const { caixas, pintores } = extrairTextos(no);
      const restaurar = semOsTextos(pintores);
      try {
        s.background = { data: await toJpeg(no, { width: L, height: A, pixelRatio: 1, quality: 0.9, cacheBust: true }) };
      } finally {
        restaurar();
      }
      for (const c of caixas) {
        s.addText(c.trechos as never, {
          x: px(c.x),
          y: px(c.y),
          w: px(c.w),
          h: px(c.h),
          margin: 0,
          align: c.align,
          valign: "top",
          ...(c.espacamento ? { lineSpacingMultiple: c.espacamento } : {}),
          wrap: c.quebra,
          fit: "none",
        });
      }
    }
    const nota = params.notas(i).trim();
    if (nota) s.addNotes(nota);
    params.onProgresso?.(i + 1);
  }
  await pptx.writeFile({ fileName: params.nomeArquivo });
}
