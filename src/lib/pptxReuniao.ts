"use client";

/**
 * Exporta a apresentação da reunião para PowerPoint (.pptx), editável:
 * - Todo texto do slide vira caixa de texto do PowerPoint, no mesmo lugar,
 *   com a mesma fonte, tamanho, cor e peso (lido do slide já desenhado).
 * - Fotos, logos e QR codes viram imagens soltas (dá para trocar e mover).
 * - O pódio e os cartões que aparecem no clique viram imagens próprias.
 * - O resto (artes, cartões, gráficos) vai numa imagem de fundo, desenhada
 *   sem nada disso, para não aparecer duas vezes.
 * - Animações de entrada, revelação no clique e transição, como no portal.
 * - As anotações do apresentador vão para as anotações de cada slide.
 */
import type { SlideDef, TransicaoSlide } from "@/lib/reuniaoResultados";
import { comAnimacoes, formasDoSlide, xmlDeAnimacoes, xmlDeTransicao, type Animacao, type EfeitoDeEntrada } from "@/lib/pptxAnimacoes";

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
  /** O bloco do slide de onde veio (para saber como ele entra). */
  origem: Element;
  /** Os elementos que pintam este texto (escondidos na imagem de fundo). */
  pintores: HTMLElement[];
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
/**
 * Quanto um elemento está aumentado em relação à raiz do slide (o "tamanho" das
 * partes de um slide pronto usa `scale`): o tamanho calculado da fonte não inclui isso.
 */
function zoomNaRaiz(el: Element, raiz: Element) {
  const fator = (x: Element) => {
    const largura = (x as HTMLElement).offsetWidth;
    return largura > 0 ? x.getBoundingClientRect().width / largura : 1;
  };
  const f = fator(el) / (fator(raiz) || 1);
  return Number.isFinite(f) && f > 0.2 && f < 5 ? Math.round(f * 100) / 100 : 1;
}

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
      maiorFonte = Math.max(maiorFonte, (parseFloat(getComputedStyle(t.parentElement!).fontSize) || 0) * zoomNaRaiz(t.parentElement!, raiz));
    }
    if (!Number.isFinite(x1)) continue;
    // Fora do slide (cortado por overflow): não vai.
    if (x2 < r0.left || y2 < r0.top || x1 > r0.right || y1 > r0.bottom) continue;
    const linhas = new Set(topos.map((t) => Math.round((t - r0.top) / Math.max(4, maiorFonte * escala * 0.5)))).size;

    const trechos: CaixaDeTexto["trechos"] = [];
    const daCaixa = new Set<HTMLElement>();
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
            // Parte com tamanho mudado (zoom no CSS): o tamanho calculado não inclui o zoom.
            fontSize: Math.round((parseFloat(cs.fontSize) || 16) * zoomNaRaiz(pai, raiz) * PT * 10) / 10,
            italic: cs.fontStyle === "italic",
            ...cor,
            ...(Number.isFinite(espacamento) && espacamento !== 0 ? { charSpacing: Math.round(espacamento * PT * 10) / 10 } : {}),
            ...(k < partes.length - 1 ? { breakLine: true } : {}),
          },
        });
      });
      pintores.add(pai);
      daCaixa.add(pai);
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
      origem: bloco,
      pintores: [...daCaixa],
    });
  }
  return { caixas, pintores: [...pintores] };
}

/** Esconde os textos (que vão como caixa) e as imagens soltas só durante a foto do fundo. */
function esconderDurante(pintores: HTMLElement[], escondidos: HTMLElement[]) {
  const todos = [...new Set([...pintores, ...escondidos])];
  const antes = todos.map((el) => el.getAttribute("style"));
  for (const el of pintores) {
    el.style.setProperty("-webkit-text-fill-color", "transparent", "important");
    el.style.setProperty("text-shadow", "none", "important");
    const cs = getComputedStyle(el);
    if (cs.backgroundClip === "text" || cs.getPropertyValue("-webkit-background-clip") === "text") el.style.setProperty("background-image", "none", "important");
  }
  for (const el of escondidos) el.style.setProperty("visibility", "hidden", "important");
  return () =>
    todos.forEach((el, i) => {
      if (antes[i] === null) el.removeAttribute("style");
      else el.setAttribute("style", antes[i]!);
    });
}

/** Separa a lista do box-shadow (vírgulas fora de parênteses). */
export function partesDaSombra(css: string) {
  const partes: string[] = [];
  let nivel = 0;
  let atual = "";
  for (const ch of css) {
    if (ch === "(") nivel++;
    if (ch === ")") nivel--;
    if (ch === "," && nivel === 0) {
      partes.push(atual.trim());
      atual = "";
    } else atual += ch;
  }
  if (atual.trim()) partes.push(atual.trim());
  return partes;
}

/** Aro feito com sombra ("0 0 0 8px cor"): devolve espessura e cor; senão, null. */
export function aroDaSombra(parte: string): { espessura: number; cor: string } | null {
  const cor = /(rgba?\([^)]*\)|#[0-9a-f]{3,8})/i.exec(parte)?.[1];
  const numeros = parte.replace(cor ?? "", "").trim().split(/\s+/).filter((x) => /^-?[\d.]+px$/.test(x)).map((x) => parseFloat(x));
  if (!cor || parte.includes("inset") || numeros.length !== 4) return null;
  const [dx, dy, blur, spread] = numeros;
  return dx === 0 && dy === 0 && blur === 0 && spread > 0 ? { espessura: spread, cor } : null;
}

const NO_SAFARI = typeof navigator !== "undefined" && /^((?!chrome|chromium|crios|edg|android).)*safari/i.test(navigator.userAgent);

/**
 * O Safari desenha fora do lugar as sombras (box-shadow) ao gerar a imagem: o
 * aro vira um disco deslocado e a sombra vira um quadrado escuro ao lado.
 * Enquanto desenha, o aro vira contorno (outline), que fica no mesmo lugar em
 * qualquer navegador; no Safari, as outras sombras saem.
 */
function aroSemSombra(raiz: HTMLElement) {
  const trocados: { el: HTMLElement; antes: string | null }[] = [];
  for (const el of raiz.querySelectorAll<HTMLElement>("*")) {
    const sombra = getComputedStyle(el).boxShadow;
    if (!sombra || sombra === "none") continue;
    const partes = partesDaSombra(sombra);
    const aro = partes.map(aroDaSombra).find((a) => a);
    if (!aro && !NO_SAFARI) continue;
    trocados.push({ el, antes: el.getAttribute("style") });
    el.style.setProperty("box-shadow", NO_SAFARI ? "none" : partes.filter((p) => !aroDaSombra(p)).join(", ") || "none", "important");
    if (aro) {
      el.style.setProperty("outline", `${aro.espessura}px solid ${aro.cor}`, "important");
      el.style.setProperty("outline-offset", "0px", "important");
    }
  }
  return () =>
    trocados.forEach(({ el, antes }) => {
      if (antes === null) el.removeAttribute("style");
      else el.setAttribute("style", antes);
    });
}

/** Espera as imagens do slide carregarem (fotos, QR) antes de desenhar. */
export async function esperarImagens(nos: (HTMLElement | null | undefined)[]) {
  const imgs = nos.flatMap((n) => (n ? [...n.querySelectorAll("img")] : []));
  await Promise.all(imgs.map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => undefined))));
}

const px = (n: number) => n * POL;

/** Como o elemento entra: a marca mais próxima, ou a ordem do filho no slide Clássico. */
function entradaDe(el: Element, raiz: Element): { efeito: EfeitoDeEntrada; atraso: number } | null {
  const marcado = el.closest("[data-pptx-efeito]");
  if (marcado && raiz.contains(marcado)) return { efeito: marcado.getAttribute("data-pptx-efeito") as EfeitoDeEntrada, atraso: Number(marcado.getAttribute("data-pptx-atraso")) || 0 };
  const sequencia = el.closest("[data-pptx-sequencia]");
  if (sequencia && raiz.contains(sequencia)) {
    let filho: Element | null = el;
    while (filho && filho.parentElement !== sequencia) filho = filho.parentElement;
    if (!filho) return null;
    // Igual ao portal: cada filho do slide entra 120 ms depois do anterior (até o 6º).
    const i = [...sequencia.children].indexOf(filho);
    return i < 0 ? null : { efeito: "subir", atraso: Math.min(i, 5) * 120 };
  }
  return null;
}

/** Retângulo do elemento em px do slide. */
function retanguloNoSlide(el: Element, raiz: HTMLElement) {
  const r0 = raiz.getBoundingClientRect();
  const e = r0.width / L || 1;
  const r = el.getBoundingClientRect();
  return { x: (r.left - r0.left) / e, y: (r.top - r0.top) / e, w: r.width / e, h: r.height / e };
}

/**
 * Põe o slide na tela (invisível) para perguntar ao navegador o que está por
 * cima de cada ponto: só sai solta a imagem que não tem nada desenhado em cima.
 */
function comSlideNaTela<T>(raiz: HTMLElement, fn: () => T): T {
  const antes = raiz.getAttribute("style");
  const k = Math.min(window.innerWidth / L, window.innerHeight / A, 1);
  raiz.style.cssText += `;position:fixed;left:0;top:0;z-index:2147483647;opacity:0;pointer-events:auto;transform:scale(${k});transform-origin:0 0;`;
  try {
    return fn();
  } finally {
    if (antes === null) raiz.removeAttribute("style");
    else raiz.setAttribute("style", antes);
  }
}

/** Elemento que não pinta nada (só texto ou caixa vazia): não conta como "por cima". */
function transparente(el: Element) {
  if (el instanceof HTMLImageElement || el instanceof SVGElement || el instanceof HTMLCanvasElement) return false;
  const cs = getComputedStyle(el);
  const fundo = corDoCss(cs.backgroundColor);
  return !fundo && cs.backgroundImage === "none" && (parseFloat(cs.borderTopWidth) || 0) === 0 && cs.boxShadow === "none";
}

/** As fotos, logos e QR codes do slide: todos saem como imagem solta. */
function imagensDoSlide(raiz: HTMLElement): HTMLImageElement[] {
  return [...raiz.querySelectorAll("img")].filter((img) => {
    if (!img.naturalWidth) return false;
    const cs = getComputedStyle(img);
    if (cs.visibility === "hidden" || cs.display === "none") return false;
    const { opacidade, girado } = caminho(img, raiz);
    return opacidade > 0.95 && !girado && !img.closest("[style*='clip-path']");
  });
}

/**
 * O que está desenhado por cima de cada imagem (degradê do cartão, moldura…):
 * vai numa camada própria acima da foto, para a foto poder ficar solta sem
 * perder o efeito. Medalhas (outra imagem) e textos já saem por conta própria.
 */
function porCimaDasImagens(raiz: HTMLElement, imgs: HTMLImageElement[]): HTMLElement[] {
  const achados = new Set<HTMLElement>();
  comSlideNaTela(raiz, () => {
    for (const img of imgs) {
      const r = img.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      for (const fx of [0.2, 0.5, 0.8]) {
        for (const fy of [0.2, 0.5, 0.8]) {
          for (const el of document.elementsFromPoint(r.left + r.width * fx, r.top + r.height * fy)) {
            if (el === img || !raiz.contains(el)) break;
            if (el instanceof HTMLImageElement || el.contains(img) || transparente(el) || !(el instanceof HTMLElement)) continue;
            achados.add(el);
          }
        }
      }
    }
  });
  // Só os de fora (o de dentro vem junto ao desenhar o de fora).
  return [...achados].filter((el) => ![...achados].some((o) => o !== el && o.contains(el)));
}

/** Recorte visível da imagem: o que os elementos de cima (overflow) deixam aparecer. */
function recorteVisivel(img: HTMLImageElement, raiz: HTMLElement) {
  const ri = img.getBoundingClientRect();
  let x1 = ri.left, y1 = ri.top, x2 = ri.right, y2 = ri.bottom;
  const cortes: Element[] = [img];
  for (let el = img.parentElement; el && el !== raiz.parentElement; el = el.parentElement) {
    if (getComputedStyle(el).overflow === "visible") continue;
    const r = el.getBoundingClientRect();
    x1 = Math.max(x1, r.left); y1 = Math.max(y1, r.top); x2 = Math.min(x2, r.right); y2 = Math.min(y2, r.bottom);
    cortes.push(el);
  }
  // O arredondamento vale do elemento que tem o tamanho do que aparece (a foto com
  // zoom é maior que o círculo que a corta: o círculo é o de fora).
  let circulo = false;
  let raio = 0;
  for (const el of cortes) {
    const r = el.getBoundingClientRect();
    if (Math.abs(r.left - x1) > 3 || Math.abs(r.top - y1) > 3 || Math.abs(r.right - x2) > 3 || Math.abs(r.bottom - y2) > 3) continue;
    const v = getComputedStyle(el).borderTopLeftRadius;
    const menor = Math.min(r.width, r.height);
    const n = v.endsWith("%") ? (parseFloat(v) / 100) * menor : parseFloat(v) || 0;
    if (n >= menor / 2 - 1) circulo = true;
    else raio = Math.max(raio, n);
  }
  return { x1, y1, x2, y2, circulo, raio };
}

/** Desenha a imagem como ela aparece (corte, posição, zoom), em PNG, no tamanho visível. */
async function imagemComoAparece(img: HTMLImageElement, raiz: HTMLElement) {
  const r0 = raiz.getBoundingClientRect();
  const e = r0.width / L || 1;
  const v = recorteVisivel(img, raiz);
  if (v.x2 - v.x1 < 2 || v.y2 - v.y1 < 2) return null;
  const fonte = await (async () => {
    try {
      const blob = await (await fetch(img.currentSrc || img.src)).blob();
      return await createImageBitmap(blob);
    } catch {
      return null;
    }
  })();
  if (!fonte) return null;
  const cs = getComputedStyle(img);
  const ri = img.getBoundingClientRect();
  // Caixa sem o zoom do CSS (transform: scale em volta do transform-origin).
  const m = /matrix\(([^)]+)\)/.exec(cs.transform);
  const z = m ? Number(m[1].split(",")[0]) || 1 : 1;
  const [ox, oy] = cs.transformOrigin.split(" ").map((n) => parseFloat(n) || 0);
  const bx = ri.left - ox * e * (1 - z);
  const by = ri.top - oy * e * (1 - z);
  const bw = ri.width / z;
  const bh = ri.height / z;
  // object-fit e object-position.
  const nw = fonte.width;
  const nh = fonte.height;
  const s = cs.objectFit === "contain" ? Math.min(bw / nw, bh / nh) : cs.objectFit === "fill" ? 0 : Math.max(bw / nw, bh / nh);
  const dw = s ? nw * s : bw;
  const dh = s ? nh * s : bh;
  const pos = (valor: string, livre: number) => (valor.endsWith("%") ? (parseFloat(valor) / 100) * livre : valor === "left" || valor === "top" ? 0 : valor === "right" || valor === "bottom" ? livre : valor === "center" ? livre / 2 : parseFloat(valor) * e || 0);
  const [px1 = "50%", py1 = "50%"] = cs.objectPosition.split(" ");
  const dx = pos(px1, bw - dw);
  const dy = pos(py1, bh - dh);

  const nitidez = 2 / e;
  const cw = Math.max(1, Math.round((v.x2 - v.x1) * nitidez));
  const ch = Math.max(1, Math.round((v.y2 - v.y1) * nitidez));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(nitidez, nitidez);
  ctx.translate(-v.x1, -v.y1);
  if (v.raio > 0 && !v.circulo) {
    ctx.beginPath();
    ctx.roundRect(v.x1, v.y1, v.x2 - v.x1, v.y2 - v.y1, v.raio * e);
    ctx.clip();
  }
  const origemX = bx + ox * e;
  const origemY = by + oy * e;
  ctx.translate(origemX, origemY);
  ctx.scale(z, z);
  ctx.translate(-origemX, -origemY);
  ctx.beginPath();
  ctx.rect(bx, by, bw, bh);
  ctx.clip();
  ctx.drawImage(fonte, bx + dx, by + dy, dw, dh);
  fonte.close();
  return {
    data: canvas.toDataURL("image/png"),
    x: (v.x1 - r0.left) / e,
    y: (v.y1 - r0.top) / e,
    w: (v.x2 - v.x1) / e,
    h: (v.y2 - v.y1) / e,
    circulo: v.circulo,
  };
}

/** Recorta um pedaço (em px do slide) de uma imagem do slide inteiro. */
async function recortar(dataUrl: string, r: { x: number; y: number; w: number; h: number }, escala: number) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(r.w * escala));
  canvas.height = Math.max(1, Math.round(r.h * escala));
  canvas.getContext("2d")!.drawImage(img, r.x * escala, r.y * escala, r.w * escala, r.h * escala, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

type Pptx = InstanceType<typeof import("pptxgenjs").default>;
type SlidePptx = ReturnType<Pptx["addSlide"]>;
type Desenhar = (no: HTMLElement, opcoes: { width: number; height: number; pixelRatio: number; quality?: number; cacheBust?: boolean }) => Promise<string>;
type AnimacaoDaForma = { nome: string; efeito: EfeitoDeEntrada; atraso: number; clique?: number };

function adicionarTexto(s: SlidePptx, c: CaixaDeTexto, nome: string) {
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
    objectName: nome,
  });
}

/**
 * Slide personalizado: cada elemento que o comitê pôs vira as formas dele,
 * na ordem em que estão no slide (o de trás primeiro): formas desenhadas viram
 * formas do PowerPoint, fotos e imagens ficam soltas, textos viram caixas e o
 * resto do bloco (cartão, linhas do ranking) vai numa imagem logo atrás.
 */
async function slidePersonalizado(p: { pptx: Pptx; s: SlidePptx; no: HTMLElement; i: number; anims: AnimacaoDaForma[]; animacoes: boolean; toPng: Desenhar; toJpeg: Desenhar }) {
  const { pptx, s, no, i, anims } = p;
  let n = 0;
  const nome = () => `ap-${i}-${++n}`;
  const elementos = [...no.querySelectorAll<HTMLElement>("[data-pptx-elemento]")];
  const marcar = (nomeDaForma: string, el: HTMLElement) => {
    const efeito = el.getAttribute("data-pptx-efeito") as EfeitoDeEntrada | null;
    if (!efeito) return;
    const atraso = Number(el.getAttribute("data-pptx-atraso")) || 0;
    const clique = Number(el.getAttribute("data-pptx-clique")) || 0;
    if (clique) anims.push({ nome: nomeDaForma, efeito, atraso, clique });
    else if (p.animacoes) anims.push({ nome: nomeDaForma, efeito, atraso });
  };
  const { caixas, pintores } = extrairTextos(no);
  const restaurarAros = aroSemSombra(no);
  try {
    // Fundo: a moldura sem os elementos e sem os textos dela (rodapé), que vão como caixa.
    const restaurar = esconderDurante(pintores, elementos);
    try {
      await p.toJpeg(no, { width: L, height: A, pixelRatio: 0.2 });
      s.background = { data: await p.toJpeg(no, { width: L, height: A, pixelRatio: 1, quality: 0.9, cacheBust: true }) };
    } finally {
      restaurar();
    }
    for (const c of caixas.filter((c) => !elementos.some((el) => el.contains(c.origem)))) adicionarTexto(s, c, nome());

    const todasImagens = imagensDoSlide(no);
    for (const el of elementos) {
      const textos = caixas.filter((c) => el.contains(c.origem));
      const formas = [...el.querySelectorAll<HTMLElement>("[data-pptx-forma]")];
      const imgs = todasImagens.filter((img) => el.contains(img));
      // Base: o que o bloco pinta além de textos, imagens e formas (cartão, linhas, iniciais).
      const temBase = [...el.querySelectorAll<HTMLElement>("*")].some((x) => !(x instanceof HTMLImageElement) && !formas.includes(x) && !formas.some((f) => f.contains(x)) && !transparente(x));
      if (temBase) {
        const r = retanguloNoSlide(el, no);
        const folga = 32;
        const ret = { x: Math.max(0, r.x - folga), y: Math.max(0, r.y - folga), w: 0, h: 0 };
        ret.w = Math.min(L, r.x + r.w + folga) - ret.x;
        ret.h = Math.min(A, r.y + r.h + folga) - ret.y;
        if (ret.w > 2 && ret.h > 2) {
          const restaurarCamada = esconderDurante(pintores, [...imgs, ...formas]);
          const antesRaiz = no.style.visibility;
          const antesEl = el.style.visibility;
          no.style.visibility = "hidden";
          el.style.visibility = "visible";
          let inteiro: string;
          try {
            await p.toPng(no, { width: L, height: A, pixelRatio: 0.2 });
            inteiro = await p.toPng(no, { width: L, height: A, pixelRatio: 1.5, cacheBust: true });
          } finally {
            no.style.visibility = antesRaiz;
            el.style.visibility = antesEl;
            restaurarCamada();
          }
          const nomeDaForma = nome();
          s.addImage({ data: await recortar(inteiro, ret, 1.5), x: px(ret.x), y: px(ret.y), w: px(ret.w), h: px(ret.h), objectName: nomeDaForma });
          marcar(nomeDaForma, el);
        }
      }
      for (const f of formas) {
        const r = retanguloNoSlide(f, no);
        const cs = getComputedStyle(f);
        const cor = corDoCss(cs.backgroundColor, caminho(f, no).opacidade);
        if (!cor || r.w < 1 || r.h < 1) continue;
        const elipse = f.getAttribute("data-pptx-forma") === "elipse";
        const raio = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, Math.min(r.w, r.h) / 2);
        const nomeDaForma = nome();
        s.addShape(elipse ? pptx.ShapeType.ellipse : raio > 0.5 ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, {
          x: px(r.x),
          y: px(r.y),
          w: px(r.w),
          h: px(r.h),
          fill: cor,
          line: { type: "none" },
          ...(raio > 0.5 && !elipse ? { rectRadius: px(raio) } : {}),
          objectName: nomeDaForma,
        });
        marcar(nomeDaForma, el);
      }
      for (const img of imgs) {
        const d = await imagemComoAparece(img, no);
        if (!d) continue;
        const nomeDaForma = nome();
        s.addImage({ data: d.data, x: px(d.x), y: px(d.y), w: px(d.w), h: px(d.h), rounding: d.circulo, objectName: nomeDaForma });
        marcar(nomeDaForma, el);
      }
      for (const c of textos) {
        const nomeDaForma = nome();
        adicionarTexto(s, c, nomeDaForma);
        // Lista item a item: o texto anima com o item dele.
        const item = c.origem.closest<HTMLElement>("[data-pptx-efeito]");
        marcar(nomeDaForma, item && el.contains(item) ? item : el);
      }
    }
  } finally {
    restaurarAros();
  }
}

export async function gerarPptxDosSlides(params: {
  slides: SlideDef[];
  /** Mesmos nós renderizados para o PDF, na ordem dos slides (um por slide). */
  nos: (HTMLElement | null | undefined)[];
  notas: (indice: number) => string;
  /** Animações de entrada (como "Animações" ligado no portal). */
  animacoes: boolean;
  transicao: TransicaoSlide;
  /** Se o slide revela no clique (pódio com revelação, destaques um a um). */
  revelaNoClique: (indice: number) => boolean;
  nomeArquivo: string;
  titulo: string;
  onProgresso?: (feitos: number) => void;
}) {
  const [{ default: PptxGenJS }, { toJpeg, toPng }, { default: JSZip }] = await Promise.all([import("pptxgenjs"), import("html-to-image"), import("jszip")]);
  await document.fonts.ready;
  await esperarImagens(params.nos);
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Comitê Atletas Energisa";
  pptx.title = params.titulo;

  /** Por slide: como cada forma (pelo nome) entra. */
  const animacoesPorSlide: AnimacaoDaForma[][] = [];

  for (const [i] of params.slides.entries()) {
    const s = pptx.addSlide();
    const anims: (typeof animacoesPorSlide)[number] = [];
    animacoesPorSlide.push(anims);
    const no = params.nos[i];
    if (no && params.slides[i].tipo === "personalizado") {
      await slidePersonalizado({ pptx, s, no, i, anims, animacoes: params.animacoes, toPng, toJpeg });
    } else if (no) {
      let n = 0;
      const nome = () => `ae-${i}-${++n}`;
      const cliques = params.revelaNoClique(i) ? [...no.querySelectorAll<HTMLElement>("[data-pptx-clique]")].filter((g) => !g.parentElement?.closest("[data-pptx-clique]")) : [];
      const cliqueDe = (el: Element) => {
        const g = cliques.find((c) => c.contains(el));
        return g ? Number(g.getAttribute("data-pptx-clique")) || 1 : undefined;
      };
      const marcar = (nomeDaForma: string, el: Element, padrao?: EfeitoDeEntrada) => {
        const clique = cliqueDe(el);
        const entrada = params.animacoes || clique ? entradaDe(el, no) : null;
        if (clique) anims.push({ nome: nomeDaForma, efeito: entrada?.efeito ?? padrao ?? "zoom", atraso: entrada?.atraso ?? 0, clique });
        else if (entrada) anims.push({ nome: nomeDaForma, ...entrada });
      };

      const extraidos = extrairTextos(no);
      // Texto com algo desenhado por cima (iniciais sob o degradê do cartão) fica no desenho.
      const encobertos = new Set(
        comSlideNaTela(no, () =>
          extraidos.caixas.filter((c) => {
            const r0 = no.getBoundingClientRect();
            const e = r0.width / L || 1;
            const x = r0.left + (c.x + c.w / 2) * e;
            const y = r0.top + (c.y + c.h / 2) * e;
            // Descendo do topo: achar o próprio texto primeiro = nada por cima dele.
            for (const el of document.elementsFromPoint(x, y)) {
              if (!no.contains(el)) continue;
              if (el === c.origem || el.contains(c.origem) || c.origem.contains(el)) return false;
              if (!transparente(el) && !(el instanceof HTMLImageElement)) return true;
            }
            return false;
          }),
        ),
      );
      const caixas = extraidos.caixas.filter((c) => !encobertos.has(c));
      const pintores = [...new Set(caixas.flatMap((c) => c.pintores))];
      // Fotos sempre desenhadas por nós (corte, posição e zoom calculados): é o que
      // sai igual em qualquer navegador. O resto do desenho fica em camadas.
      const imgs = imagensDoSlide(no);
      const desenhos = (await Promise.all(imgs.map(async (img) => ({ img, d: await imagemComoAparece(img, no) })))).filter((x) => x.d);
      const soltas = desenhos.map((x) => x.img);
      const porCima = porCimaDasImagens(no, soltas);
      // Daqui até o fundo, os aros de sombra viram contorno (ver aroSemSombra).
      const restaurarAros = aroSemSombra(no);

      /**
       * Desenha o slide só com `mostrar` visível (sem textos, fotos soltas e o que
       * vai em outra camada) e recorta a área deles: mesmas coordenadas do fundo.
       */
      const camada = async (mostrar: HTMLElement[], esconder: HTMLElement[], folga: number) => {
        // A área inclui o que transborda (o brilho atrás do campeão é bem maior que o lugar).
        const r = mostrar.flatMap((el) => [el, ...el.querySelectorAll<HTMLElement>("*")]).map((el) => retanguloNoSlide(el, no)).filter((q) => q.w >= 2 && q.h >= 2);
        if (r.length === 0) return null;
        const x1 = Math.max(0, Math.min(...r.map((q) => q.x)) - folga);
        const y1 = Math.max(0, Math.min(...r.map((q) => q.y)) - folga);
        const x2 = Math.min(L, Math.max(...r.map((q) => q.x + q.w)) + folga);
        const y2 = Math.min(A, Math.max(...r.map((q) => q.y + q.h)) + folga);
        const restaurar = esconderDurante(pintores, esconder);
        const antesRaiz = no.style.visibility;
        const antes = mostrar.map((el) => el.style.visibility);
        no.style.visibility = "hidden";
        mostrar.forEach((el) => (el.style.visibility = "visible"));
        let inteiro: string;
        try {
          // O Safari às vezes deixa imagens de fora na primeira vez: desenha duas.
          await toPng(no, { width: L, height: A, pixelRatio: 0.2 });
          inteiro = await toPng(no, { width: L, height: A, pixelRatio: 1.5, cacheBust: true });
        } finally {
          no.style.visibility = antesRaiz;
          mostrar.forEach((el, k) => (el.style.visibility = antes[k]));
          restaurar();
        }
        const ret = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
        return { data: await recortar(inteiro, ret, 1.5), ret };
      };

      // Grupos do clique: a base de cada um (sem fotos e sem o que vai por cima delas).
      const grupos: { el: HTMLElement; data: string; ret: ReturnType<typeof retanguloNoSlide> }[] = [];
      const porCimaNoGrupo: { el: HTMLElement; data: string; ret: ReturnType<typeof retanguloNoSlide> }[] = [];
      for (const g of cliques) {
        const outros = cliques.filter((c) => c !== g);
        const base = await camada([g], [...outros, ...soltas, ...porCima], 48);
        if (base) grupos.push({ el: g, ...base });
        const deCima = porCima.filter((el) => g.contains(el));
        const cima = deCima.length ? await camada(deCima, [...outros, ...soltas], 8) : null;
        if (cima) porCimaNoGrupo.push({ el: g, ...cima });
      }
      // O que vai por cima das fotos fora dos grupos.
      const deCimaFora = porCima.filter((el) => !cliques.some((g) => g.contains(el)));
      const cimaFora = deCimaFora.length ? await camada(deCimaFora, [...cliques, ...soltas], 8) : null;

      const restaurar = esconderDurante(pintores, [...cliques, ...soltas, ...porCima]);
      try {
        await toJpeg(no, { width: L, height: A, pixelRatio: 0.2 });
        s.background = { data: await toJpeg(no, { width: L, height: A, pixelRatio: 1, quality: 0.9, cacheBust: true }) };
      } finally {
        restaurar();
        restaurarAros();
      }

      for (const g of grupos) {
        const nomeDaForma = nome();
        s.addImage({ data: g.data, x: px(g.ret.x), y: px(g.ret.y), w: px(g.ret.w), h: px(g.ret.h), objectName: nomeDaForma });
        marcar(nomeDaForma, g.el, "zoom");
      }
      for (const { img, d } of desenhos) {
        const nomeDaForma = nome();
        s.addImage({ data: d!.data, x: px(d!.x), y: px(d!.y), w: px(d!.w), h: px(d!.h), rounding: d!.circulo, objectName: nomeDaForma, altText: img.alt || undefined });
        marcar(nomeDaForma, img);
      }
      // Por cima das fotos: degradês e molduras (no clique, junto com o grupo).
      for (const c of porCimaNoGrupo) {
        const nomeDaForma = nome();
        s.addImage({ data: c.data, x: px(c.ret.x), y: px(c.ret.y), w: px(c.ret.w), h: px(c.ret.h), objectName: nomeDaForma });
        marcar(nomeDaForma, c.el, "zoom");
      }
      if (cimaFora) {
        const nomeDaForma = nome();
        s.addImage({ data: cimaFora.data, x: px(cimaFora.ret.x), y: px(cimaFora.ret.y), w: px(cimaFora.ret.w), h: px(cimaFora.ret.h), objectName: nomeDaForma });
        marcar(nomeDaForma, deCimaFora[0]);
      }
      for (const c of caixas) {
        const nomeDaForma = nome();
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
          objectName: nomeDaForma,
        });
        marcar(nomeDaForma, c.origem);
      }
    }
    const nota = params.notas(i).trim();
    if (nota) s.addNotes(nota);
    params.onProgresso?.(i + 1);
  }

  // O pptxgenjs não escreve animação nem transição: entram direto no XML de cada slide.
  const zip = await JSZip.loadAsync((await pptx.write({ outputType: "arraybuffer" })) as ArrayBuffer);
  const transicao = xmlDeTransicao(params.transicao);
  for (const [i, anims] of animacoesPorSlide.entries()) {
    const caminhoXml = `ppt/slides/slide${i + 1}.xml`;
    const arquivo = zip.file(caminhoXml);
    if (!arquivo) continue;
    const xml = await arquivo.async("string");
    const formas = formasDoSlide(xml);
    const paraAnimacao = (a: (typeof anims)[number]): Animacao | null => {
      const f = formas.get(a.nome);
      return f ? { id: f.id, efeito: a.efeito, atraso: a.atraso, texto: f.texto } : null;
    };
    const sozinhas = anims.filter((a) => !a.clique).map(paraAnimacao).filter((a): a is Animacao => !!a);
    const passos = [...new Set(anims.filter((a) => a.clique).map((a) => a.clique!))].sort((a, b) => a - b);
    const porClique = passos.map((p) => anims.filter((a) => a.clique === p).map(paraAnimacao).filter((a): a is Animacao => !!a));
    zip.file(caminhoXml, comAnimacoes(xml, transicao, xmlDeAnimacoes(sozinhas, porClique)));
  }
  const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = params.nomeArquivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
