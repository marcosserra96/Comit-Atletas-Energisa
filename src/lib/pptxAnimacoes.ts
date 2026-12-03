/**
 * Animações e transições do PowerPoint (XML do PresentationML), para entrar no
 * .pptx depois de gerado: o pptxgenjs não escreve nenhuma das duas.
 * Tudo puro: recebe os ids das formas e devolve o XML.
 */
import type { TransicaoSlide } from "@/lib/reuniaoResultados";

export type EfeitoDeEntrada = "esquerda" | "direita" | "subir" | "zoom" | "aparece" | "barra";

export interface Animacao {
  /** Id da forma no slide (cNvPr id). */
  id: number;
  efeito: EfeitoDeEntrada;
  /** Atraso em ms, contado do começo do grupo (slide ou clique). */
  atraso: number;
  /** Forma com texto (precisa de bldP); imagem não precisa. */
  texto: boolean;
}

const DURACAO = 500;

/** Preset que o PowerPoint mostra no painel de animação para cada efeito. */
const PRESET: Record<EfeitoDeEntrada, { id: number; sub: number }> = {
  aparece: { id: 10, sub: 0 }, // Esmaecer
  subir: { id: 42, sub: 0 }, // Flutuar para dentro
  esquerda: { id: 42, sub: 0 },
  direita: { id: 42, sub: 0 },
  zoom: { id: 53, sub: 16 }, // Zoom
  barra: { id: 22, sub: 8 }, // Revelar da esquerda
};

/** Ids dos nós de tempo (cTn), únicos no slide. */
function contador() {
  let n = 0;
  return () => ++n;
}

function alvo(id: number) {
  return `<p:tgtEl><p:spTgt spid="${id}"/></p:tgtEl>`;
}

function movimento(proximo: () => number, id: number, atributo: "ppt_x" | "ppt_y" | "ppt_w" | "ppt_h", de: string, para: string) {
  return (
    `<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="${proximo()}" dur="${DURACAO}" fill="hold"/>${alvo(id)}` +
    `<p:attrNameLst><p:attrName>${atributo}</p:attrName></p:attrNameLst></p:cBhvr>` +
    `<p:tavLst><p:tav tm="0"><p:val><p:strVal val="${de}"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="${para}"/></p:val></p:tav></p:tavLst></p:anim>`
  );
}

function esmaecer(proximo: () => number, id: number, filtro = "fade", dur = DURACAO) {
  return `<p:animEffect transition="in" filter="${filtro}"><p:cBhvr><p:cTn id="${proximo()}" dur="${dur}"/>${alvo(id)}</p:cBhvr></p:animEffect>`;
}

function efeito(proximo: () => number, a: Animacao, tipo: "withEffect" | "afterEffect" | "clickEffect") {
  const p = PRESET[a.efeito];
  // Ids em ordem de leitura, como o PowerPoint grava.
  const idPar = proximo();
  const idSet = proximo();
  const comportamento = (() => {
    switch (a.efeito) {
      case "subir":
        return esmaecer(proximo, a.id) + movimento(proximo, a.id, "ppt_y", "#ppt_y+.04", "#ppt_y");
      case "esquerda":
        return esmaecer(proximo, a.id) + movimento(proximo, a.id, "ppt_x", "#ppt_x-.04", "#ppt_x");
      case "direita":
        return esmaecer(proximo, a.id) + movimento(proximo, a.id, "ppt_x", "#ppt_x+.04", "#ppt_x");
      case "zoom":
        return esmaecer(proximo, a.id) + movimento(proximo, a.id, "ppt_w", "#ppt_w*.7", "#ppt_w") + movimento(proximo, a.id, "ppt_h", "#ppt_h*.7", "#ppt_h");
      case "barra":
        return esmaecer(proximo, a.id, "wipe(left)", 800);
      default:
        return esmaecer(proximo, a.id);
    }
  })();
  return (
    `<p:par><p:cTn id="${idPar}" presetID="${p.id}" presetClass="entr" presetSubtype="${p.sub}" fill="hold"${a.texto ? ' grpId="0"' : ""} nodeType="${tipo}">` +
    `<p:stCondLst><p:cond delay="${Math.max(0, Math.round(a.atraso))}"/></p:stCondLst><p:childTnLst>` +
    `<p:set><p:cBhvr><p:cTn id="${idSet}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${alvo(a.id)}` +
    `<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>` +
    comportamento +
    `</p:childTnLst></p:cTn></p:par>`
  );
}

/**
 * `<p:timing>` do slide: o que entra sozinho quando o slide abre (em sequência,
 * pelos atrasos) e, depois, cada grupo que aparece num clique.
 */
export function xmlDeAnimacoes(sozinhas: Animacao[], cliques: Animacao[][]): string {
  const grupos = cliques.filter((g) => g.length > 0);
  if (sozinhas.length === 0 && grupos.length === 0) return "";
  const proximo = contador();
  const raiz = proximo();
  const sequencia = proximo();
  const passos: string[] = [];
  if (sozinhas.length) {
    const ordenadas = [...sozinhas].sort((a, b) => a.atraso - b.atraso);
    passos.push(
      `<p:par><p:cTn id="${proximo()}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="${sequencia}"/></p:cond></p:stCondLst><p:childTnLst>` +
        `<p:par><p:cTn id="${proximo()}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>` +
        ordenadas.map((a, i) => efeito(proximo, a, i === 0 ? "afterEffect" : "withEffect")).join("") +
        `</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`,
    );
  }
  for (const g of grupos) {
    const base = Math.min(...g.map((a) => a.atraso));
    const ordenadas = [...g].sort((a, b) => a.atraso - b.atraso).map((a) => ({ ...a, atraso: a.atraso - base }));
    passos.push(
      `<p:par><p:cTn id="${proximo()}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst>` +
        `<p:par><p:cTn id="${proximo()}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>` +
        ordenadas.map((a, i) => efeito(proximo, a, i === 0 ? "clickEffect" : "withEffect")).join("") +
        `</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`,
    );
  }
  const textos = [...new Set([...sozinhas, ...grupos.flat()].filter((a) => a.texto).map((a) => a.id))];
  return (
    `<p:timing><p:tnLst><p:par><p:cTn id="${raiz}" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>` +
    `<p:seq concurrent="1" nextAc="seek"><p:cTn id="${sequencia}" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${passos.join("")}</p:childTnLst></p:cTn>` +
    `<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>` +
    `<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>` +
    `</p:childTnLst></p:cTn></p:par></p:tnLst>` +
    (textos.length ? `<p:bldLst>${textos.map((id) => `<p:bldP spid="${id}" grpId="0"/>`).join("")}</p:bldLst>` : "") +
    `</p:timing>`
  );
}

/** `<p:transition>` igual à da apresentação no portal. */
export function xmlDeTransicao(transicao: TransicaoSlide): string {
  switch (transicao) {
    case "esmaecer":
      return `<p:transition spd="med"><p:fade/></p:transition>`;
    case "deslizar":
      return `<p:transition spd="med"><p:push dir="l"/></p:transition>`;
    case "zoom":
      return `<p:transition spd="med"><p:zoom/></p:transition>`;
    case "varrer":
      return `<p:transition spd="med"><p:wipe dir="r"/></p:transition>`;
    default:
      return "";
  }
}

/** Ids das formas do slide pelo nome que demos a elas (e se é texto ou imagem). */
export function formasDoSlide(xml: string): Map<string, { id: number; texto: boolean }> {
  const mapa = new Map<string, { id: number; texto: boolean }>();
  const re = /<p:(sp|pic)>\s*<p:nv(?:Sp|Pic)Pr>\s*<p:cNvPr id="(\d+)" name="([^"]*)"/g;
  for (let m = re.exec(xml); m; m = re.exec(xml)) mapa.set(m[3], { id: Number(m[2]), texto: m[1] === "sp" });
  return mapa;
}

/** Põe transição e animações no XML do slide, no lugar que o formato pede. */
export function comAnimacoes(xml: string, transicao: string, timing: string): string {
  if (!transicao && !timing) return xml;
  const semAntigos = xml.replace(/<p:transition[\s\S]*?<\/p:transition>/, "").replace(/<p:timing>[\s\S]*?<\/p:timing>/, "");
  const extra = transicao + timing;
  if (semAntigos.includes("</p:clrMapOvr>")) return semAntigos.replace("</p:clrMapOvr>", `</p:clrMapOvr>${extra}`);
  return semAntigos.replace("</p:cSld>", `</p:cSld>${extra}`);
}
