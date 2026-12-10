/**
 * Slide personalizado da reunião: uma tela em branco (com a moldura do tema)
 * onde o comitê põe o que quiser, onde quiser: textos, imagens, formas e
 * blocos com números do portal (atleta, número grande, mini ranking, fotos).
 *
 * Posições e tamanhos em px do slide (1920 × 1080). Os números dos blocos são
 * calculados na hora, como nos outros slides. Tudo aqui é puro.
 */
import { textoSemMarcas } from "@/lib/textoRico";
import { lerLinkDeVideo, type FonteDeVideo, type LinkDeVideo } from "@/lib/videoNoSlide";
import { caixaParaTabela, tabelaDeExemplo, totalDeLinhas, validarDadosDaTabela, type DadosDaTabela } from "@/lib/tabelaNoSlide";
import { idDoAtleta } from "@/lib/modalidade";
import { formatNumero, formatPontos, plural } from "@/lib/format";
import type { Modalidade } from "@/lib/types";
import type { AnaliseNoSlide } from "@/lib/analises/noSlide";

export const LARGURA_SLIDE = 1920;
export const ALTURA_SLIDE = 1080;
export const MAX_ELEMENTOS = 40;
export const MAX_FOTOS_GRUPO = 24;
const TAMANHO_MINIMO = 24;

export type TipoElemento = "texto" | "lista" | "imagem" | "forma" | "atleta" | "numero" | "ranking" | "fotos" | "analise" | "tabela" | "video";
export type EfeitoEntrada = "nenhum" | "aparece" | "subir" | "esquerda" | "direita" | "zoom";
/** "abrir": entra quando o slide abre; "clique": no próximo clique; "junto": com o anterior. */
export type QuandoEntra = "abrir" | "clique" | "junto";
export type PeriodoDoDado = "reuniao" | "ano";
export type EquipeDoDado = Modalidade | "todas";
export type DadoDoAtleta = "pontos" | "treinos" | "km" | "posicao" | "nenhum";
export type DadoGeral = "km" | "treinos" | "pontos" | "atletas";
export type CriterioRanking = "pontos" | "treinos" | "km";

export interface EntradaElemento {
  efeito: EfeitoEntrada;
  quando: QuandoEntra;
}

interface Caixa {
  id: string;
  x: number;
  y: number;
  /** Largura. */
  l: number;
  /** Altura. */
  a: number;
  entrada?: EntradaElemento;
  /** Escondido pelo painel de seleção: fica guardado, mas não aparece no slide, na apresentação nem no PowerPoint. */
  oculto?: boolean;
}

export interface ElementoTexto extends Caixa {
  tipo: "texto";
  texto: string;
  /** Título usa a fonte de títulos do tema; texto, a de corpo. */
  fonte: "titulo" | "texto";
  tamanho: number;
  /** null = automática (escura no fundo claro, branca no escuro). */
  cor: string | null;
  negrito: boolean;
  italico: boolean;
  caixaAlta: boolean;
  alinhar: "esquerda" | "centro" | "direita";
  vertical: "topo" | "meio" | "base";
  /** Preenchimento atrás do texto (null = sem). */
  fundo: string | null;
}

export interface ElementoLista extends Caixa {
  tipo: "lista";
  itens: string[];
  /** Número grande (como no slide de regras), bolinha, check, seta ou nada. */
  marcador: "numero" | "bolinha" | "check" | "seta" | "nenhum";
  tamanho: number;
  /** null = automática. */
  cor: string | null;
  corMarcador: string | null;
  /** Linha fina entre os itens. */
  separador: boolean;
  /** "clique": um item por clique; "sequencia": entram um depois do outro sozinhos. */
  itemAItem: "nao" | "clique" | "sequencia";
}

export const MAX_ITENS_LISTA = 12;

export interface ElementoImagem extends Caixa {
  tipo: "imagem";
  imagemId: string | null;
  ajuste: "cobrir" | "conter";
  /** Arredondamento dos cantos em px; 9999 = círculo/pílula. */
  raio: number;
}

export interface ElementoForma extends Caixa {
  tipo: "forma";
  forma: "retangulo" | "circulo" | "linha";
  cor: string;
  /** 0,1 a 1. */
  opacidade: number;
  raio: number;
}

export interface ElementoAtleta extends Caixa {
  tipo: "atleta";
  atletaId: string | null;
  dado: DadoDoAtleta;
  periodo: PeriodoDoDado;
  visual: "cartao" | "circulo";
  /** Linha extra opcional ("Atleta do mês"). */
  legenda: string;
}

export interface ElementoNumero extends Caixa {
  tipo: "numero";
  dado: DadoGeral;
  equipe: EquipeDoDado;
  periodo: PeriodoDoDado;
  /** Vazio = texto automático ("km rodados · Corrida"). */
  rotulo: string;
  cor: string | null;
}

export interface ElementoRanking extends Caixa {
  tipo: "ranking";
  equipe: EquipeDoDado;
  criterio: CriterioRanking;
  quantos: number;
  periodo: PeriodoDoDado;
  fotos: boolean;
}

export interface ElementoFotos extends Caixa {
  tipo: "fotos";
  atletaIds: string[];
  nomes: boolean;
  forma: "circulo" | "quadrado";
}

export interface ElementoAnalise extends Caixa {
  tipo: "analise";
  /** A consulta da tela de Análises ("?medida=km&por=mes…"). */
  consulta: string;
  /** Nome que veio junto (análise salva ou pronta); o título do bloco usa ele se não houver outro. */
  nome: string;
  /** Título escrito pelo comitê (vazio = o nome ou o título automático). */
  titulo: string;
  mostrarTitulo: boolean;
  visual: "barras" | "tabela";
  /** Quantas linhas aparecem (meses e dias da semana vão inteiros). */
  linhas: number;
  /** Cor das barras (null = a do tema). */
  cor: string | null;
}

/** Tabela com colunas de tipos diferentes (data, logo, local, situação…), em grupos. */
export interface ElementoTabela extends Caixa, DadosDaTabela {
  tipo: "tabela";
  /** "cartoes": cada linha num cartão (como no ranking); "linhas": linhas finas, mais compacta. */
  visual: "cartoes" | "linhas";
  /** Grupos um embaixo do outro ou lado a lado. */
  disposicao: "abaixo" | "lado";
  /** Fonte (diminui sozinha se as linhas não cabem na caixa). */
  tamanho: number;
  /** Cor das etiquetas e dos títulos dos grupos (null = a do tema). */
  cor: string | null;
}

/** Vídeo por link (YouTube, Vimeo, Drive, arquivo): player no telão, capa no resto. */
export interface ElementoVideo extends Caixa {
  tipo: "video";
  /** O link como foi colado. */
  url: string;
  fonte: FonteDeVideo;
  videoId: string;
  /** Vimeo não listado. */
  hash: string;
  /** Começar em (segundos). */
  inicio: number;
  /** Título do vídeo (vem do YouTube/Vimeo; aparece na capa). */
  titulo: string;
  /** Capa guardada nas imagens da reunião (null = capa desenhada). */
  capaId: string | null;
  /** Começa a tocar sozinho quando o slide aparece. */
  autoplay: boolean;
  /** Começa sem som. */
  mudo: boolean;
  /** Cantos arredondados (px do slide). */
  raio: number;
}

export type ElementoSlide = ElementoTexto | ElementoLista | ElementoImagem | ElementoForma | ElementoAtleta | ElementoNumero | ElementoRanking | ElementoFotos | ElementoAnalise | ElementoTabela | ElementoVideo;

/** Mesma regra das análises salvas: só o "?…" da URL, curto e sem caracteres estranhos. */
export const consultaValida = (v: unknown): v is string => typeof v === "string" && v.length <= 1000 && /^\?[\w%=&.,~+-]*$/.test(v);

export interface FundoPersonalizado {
  /** "claro"/"escuro": a moldura do tema; "cor": cor sólida; "imagem": uma imagem sua. */
  tipo: "claro" | "escuro" | "cor" | "imagem";
  cor: string;
  imagemId: string | null;
  /** Imagem de fundo: uma camada escura por cima, para o texto aparecer. */
  escurecer: boolean;
}

export const FUNDO_PADRAO: FundoPersonalizado = { tipo: "claro", cor: "#0b2c5f", imagemId: null, escurecer: true };

export const NOMES_ELEMENTO: Record<TipoElemento, string> = {
  texto: "Texto",
  lista: "Lista",
  imagem: "Imagem",
  forma: "Forma",
  atleta: "Atleta",
  numero: "Número",
  ranking: "Ranking",
  fotos: "Fotos de atletas",
  analise: "Análise",
  tabela: "Tabela",
  video: "Vídeo",
};

export const EFEITOS: { id: EfeitoEntrada; nome: string }[] = [
  { id: "nenhum", nome: "Sem efeito" },
  { id: "aparece", nome: "Aparecer" },
  { id: "subir", nome: "Subir" },
  { id: "esquerda", nome: "Da esquerda" },
  { id: "direita", nome: "Da direita" },
  { id: "zoom", nome: "Crescer" },
];

export const QUANDO: { id: QuandoEntra; nome: string }[] = [
  { id: "abrir", nome: "Ao abrir o slide" },
  { id: "clique", nome: "No clique" },
  { id: "junto", nome: "Junto com o anterior" },
];

// ---------- criar ----------

function novoId() {
  return `e-${Math.random().toString(36).slice(2, 9)}`;
}

/** Elemento novo, no meio do slide, com um tamanho bom para o tipo. */
export function novoElemento(tipo: TipoElemento, extra: { imagemId?: string; proporcao?: number; titulo?: boolean; consulta?: string; nome?: string; tabela?: DadosDaTabela; video?: LinkDeVideo & { url: string; titulo?: string; capaId?: string | null } } = {}): ElementoSlide {
  const centro = (l: number, a: number) => ({ id: novoId(), x: Math.round((LARGURA_SLIDE - l) / 2), y: Math.round((ALTURA_SLIDE - a) / 2), l, a });
  switch (tipo) {
    case "texto":
      return extra.titulo
        ? { ...centro(1200, 160), tipo, texto: "Título", fonte: "titulo", tamanho: 120, cor: null, negrito: true, italico: false, caixaAlta: true, alinhar: "esquerda", vertical: "meio", fundo: null }
        : { ...centro(900, 140), tipo, texto: "Escreva aqui", fonte: "texto", tamanho: 44, cor: null, negrito: false, italico: false, caixaAlta: false, alinhar: "esquerda", vertical: "topo", fundo: null };
    case "lista":
      return { ...centro(1100, 480), tipo, itens: ["Primeiro item", "Segundo item", "Terceiro item"], marcador: "numero", tamanho: 44, cor: null, corMarcador: null, separador: true, itemAItem: "clique" };
    case "imagem": {
      const p = extra.proporcao && Number.isFinite(extra.proporcao) ? Math.min(4, Math.max(0.25, extra.proporcao)) : 16 / 9;
      const l = p >= 1 ? 800 : Math.round(600 * p);
      const a = Math.round(l / p);
      return { ...centro(l, a), tipo, imagemId: extra.imagemId ?? null, ajuste: "cobrir", raio: 20 };
    }
    case "forma":
      return { ...centro(600, 320), tipo, forma: "retangulo", cor: "#9cc31f", opacidade: 1, raio: 24 };
    case "atleta":
      return { ...centro(420, 600), tipo, atletaId: null, dado: "pontos", periodo: "reuniao", visual: "cartao", legenda: "" };
    case "numero":
      return { ...centro(640, 300), tipo, dado: "km", equipe: "todas", periodo: "reuniao", rotulo: "", cor: null };
    case "ranking":
      return { ...centro(760, 620), tipo, equipe: "corrida", criterio: "pontos", quantos: 5, periodo: "reuniao", fotos: true };
    case "fotos":
      return { ...centro(1200, 420), tipo, atletaIds: [], nomes: true, forma: "circulo" };
    case "analise":
      return { ...centro(1400, 720), tipo, consulta: extra.consulta ?? "?", nome: extra.nome ?? "", titulo: "", mostrarTitulo: true, visual: "barras", linhas: 8, cor: null };
    case "video": {
      const v = extra.video;
      return { ...centro(1280, 720), tipo, url: v?.url ?? "", fonte: v?.fonte ?? "youtube", videoId: v?.videoId ?? "", hash: v?.hash ?? "", inicio: v?.inicio ?? 0, titulo: v?.titulo ?? "", capaId: v?.capaId ?? null, autoplay: false, mudo: false, raio: 16 };
    }
    case "tabela": {
      const dados = extra.tabela ?? tabelaDeExemplo();
      // Dois ou três grupos curtos ficam melhores lado a lado (como "Time Corrida" e "Time Bike").
      const lado = dados.grupos.length > 1 && dados.grupos.length <= 3 && dados.colunas.length <= 5;
      const { l, a, tamanho } = caixaParaTabela(dados, lado);
      return { ...centro(l, a), tipo, ...dados, visual: "cartoes", disposicao: lado ? "lado" : "abaixo", tamanho, cor: null };
    }
  }
}

/** Cópia um pouco deslocada, com id novo. */
/**
 * Tamanho de referência dos blocos com dados (o de quando são inseridos). O
 * conteúdo é desenhado nesse tamanho e aumentado ou diminuído para caber na
 * caixa: puxar a caixa muda fontes, espaços e fotos juntos, sem cortar.
 */
export const TAMANHO_BASE: Partial<Record<TipoElemento, { l: number; a: number }>> = {
  atleta: { l: 420, a: 600 },
  numero: { l: 640, a: 300 },
  ranking: { l: 760, a: 620 },
  fotos: { l: 1200, a: 420 },
  analise: { l: 1400, a: 720 },
};
export const ESCALA_CONTEUDO_MIN = 0.3;
export const ESCALA_CONTEUDO_MAX = 3;

/** Quanto o conteúdo de um bloco com dados é aumentado para caber na caixa (1 = tamanho de referência). */
export function escalaDoConteudo(el: { tipo: TipoElemento; l: number; a: number }): number {
  const base = TAMANHO_BASE[el.tipo];
  if (!base) return 1;
  const s = Math.min(el.l / base.l, el.a / base.a);
  return Math.round(Math.min(ESCALA_CONTEUDO_MAX, Math.max(ESCALA_CONTEUDO_MIN, s)) * 1000) / 1000;
}

/**
 * Texto e lista puxados pelo canto: a fonte acompanha a caixa (como no Canva).
 * Pelas laterais, só a largura muda e o texto quebra de outro jeito.
 */
export function escalarFonte<T extends ElementoSlide>(el: T, fator: number): T {
  if (el.tipo !== "texto" && el.tipo !== "lista" && el.tipo !== "tabela") return el;
  const [min, max] = el.tipo === "texto" ? [12, 320] : el.tipo === "tabela" ? [10, 80] : [16, 120];
  return { ...el, tamanho: Math.round(Math.min(max, Math.max(min, el.tamanho * fator))) };
}

export function duplicarElemento(el: ElementoSlide): ElementoSlide {
  return limitarCaixa({ ...el, id: novoId(), x: el.x + 40, y: el.y + 40 });
}

/** Mantém o elemento com tamanho mínimo e ao menos um pedaço dentro do slide. */
export function limitarCaixa<T extends Caixa & { tipo: TipoElemento }>(el: T): T {
  const l = Math.round(Math.min(LARGURA_SLIDE * 2, Math.max(TAMANHO_MINIMO, el.l)));
  const a = Math.round(Math.min(ALTURA_SLIDE * 2, Math.max(el.tipo === "forma" ? 4 : TAMANHO_MINIMO, el.a)));
  const x = Math.round(Math.min(LARGURA_SLIDE - 40, Math.max(40 - l, el.x)));
  const y = Math.round(Math.min(ALTURA_SLIDE - 40, Math.max(40 - a, el.y)));
  return { ...el, x, y, l, a };
}

// ---------- validar (servidor) ----------

const HEX = /^#[0-9a-f]{6}$/i;
const cor = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : null);
const um = <T extends string>(v: unknown, opcoes: readonly T[], padrao: T): T => (opcoes.includes(v as T) ? (v as T) : padrao);
const num = (v: unknown, min: number, max: number, padrao: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : padrao);
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const idValido = (v: unknown) => (typeof v === "string" && v.length > 0 && v.length < 200 ? v : null);

function validarEntrada(v: unknown): EntradaElemento | undefined {
  if (!v || typeof v !== "object") return undefined;
  const e = v as Partial<EntradaElemento>;
  const efeito = um(e.efeito, ["nenhum", "aparece", "subir", "esquerda", "direita", "zoom"] as const, "nenhum");
  const quando = um(e.quando, ["abrir", "clique", "junto"] as const, "abrir");
  return efeito === "nenhum" && quando === "abrir" ? undefined : { efeito, quando };
}

/** Um elemento vindo do navegador, limpo; null se não dá para aproveitar. */
export function validarElemento(v: unknown): ElementoSlide | null {
  if (!v || typeof v !== "object") return null;
  const e = v as Record<string, unknown>;
  const tipo = um(e.tipo, ["texto", "lista", "imagem", "forma", "atleta", "numero", "ranking", "fotos", "analise", "tabela", "video"] as const, "texto");
  if (e.tipo !== tipo) return null;
  const entrada = validarEntrada(e.entrada);
  const base = limitarCaixa({
    id: typeof e.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(e.id) ? e.id : novoId(),
    x: num(e.x, -4000, 4000, 0),
    y: num(e.y, -4000, 4000, 0),
    l: num(e.l, 1, 4000, 400),
    a: num(e.a, 1, 4000, 200),
    tipo,
  });
  const caixa = { id: base.id, x: base.x, y: base.y, l: base.l, a: base.a, ...(entrada ? { entrada } : {}), ...(e.oculto === true ? { oculto: true } : {}) };
  const periodo = um(e.periodo, ["reuniao", "ano"] as const, "reuniao");
  switch (tipo) {
    case "texto":
      return {
        ...caixa,
        tipo,
        texto: texto(e.texto, 600),
        fonte: um(e.fonte, ["titulo", "texto"] as const, "texto"),
        tamanho: Math.round(num(e.tamanho, 12, 320, 44)),
        cor: cor(e.cor),
        negrito: e.negrito === true,
        italico: e.italico === true,
        caixaAlta: e.caixaAlta === true,
        alinhar: um(e.alinhar, ["esquerda", "centro", "direita"] as const, "esquerda"),
        vertical: um(e.vertical, ["topo", "meio", "base"] as const, "topo"),
        fundo: cor(e.fundo),
      };
    case "lista":
      return {
        ...caixa,
        tipo,
        itens: (Array.isArray(e.itens) ? e.itens : []).filter((x): x is string => typeof x === "string").slice(0, MAX_ITENS_LISTA).map((x) => x.slice(0, 200)),
        marcador: um(e.marcador, ["numero", "bolinha", "check", "seta", "nenhum"] as const, "numero"),
        tamanho: Math.round(num(e.tamanho, 12, 160, 44)),
        cor: cor(e.cor),
        corMarcador: cor(e.corMarcador),
        separador: e.separador !== false,
        itemAItem: um(e.itemAItem, ["nao", "clique", "sequencia"] as const, "nao"),
      };
    case "imagem":
      return { ...caixa, tipo, imagemId: typeof e.imagemId === "string" && e.imagemId.length < 60 ? e.imagemId : null, ajuste: um(e.ajuste, ["cobrir", "conter"] as const, "cobrir"), raio: Math.round(num(e.raio, 0, 9999, 0)) };
    case "forma":
      return { ...caixa, tipo, forma: um(e.forma, ["retangulo", "circulo", "linha"] as const, "retangulo"), cor: cor(e.cor) ?? "#9cc31f", opacidade: Math.round(num(e.opacidade, 0.1, 1, 1) * 100) / 100, raio: Math.round(num(e.raio, 0, 9999, 0)) };
    case "atleta":
      return { ...caixa, tipo, atletaId: idValido(e.atletaId), dado: um(e.dado, ["pontos", "treinos", "km", "posicao", "nenhum"] as const, "pontos"), periodo, visual: um(e.visual, ["cartao", "circulo"] as const, "cartao"), legenda: texto(e.legenda, 60) };
    case "numero":
      return { ...caixa, tipo, dado: um(e.dado, ["km", "treinos", "pontos", "atletas"] as const, "km"), equipe: um(e.equipe, ["corrida", "bicicleta", "todas"] as const, "todas"), periodo, rotulo: texto(e.rotulo, 80), cor: cor(e.cor) };
    case "ranking":
      return { ...caixa, tipo, equipe: um(e.equipe, ["corrida", "bicicleta", "todas"] as const, "corrida"), criterio: um(e.criterio, ["pontos", "treinos", "km"] as const, "pontos"), quantos: Math.round(num(e.quantos, 1, 10, 5)), periodo, fotos: e.fotos !== false };
    case "fotos":
      return {
        ...caixa,
        tipo,
        atletaIds: [...new Set((Array.isArray(e.atletaIds) ? e.atletaIds : []).map(idValido).filter((x): x is string => !!x))].slice(0, MAX_FOTOS_GRUPO),
        nomes: e.nomes !== false,
        forma: um(e.forma, ["circulo", "quadrado"] as const, "circulo"),
      };
    case "analise":
      if (!consultaValida(e.consulta)) return null;
      return {
        ...caixa,
        tipo,
        consulta: e.consulta,
        nome: texto(e.nome, 80),
        titulo: texto(e.titulo, 120),
        mostrarTitulo: e.mostrarTitulo !== false,
        visual: um(e.visual, ["barras", "tabela"] as const, "barras"),
        linhas: Math.round(num(e.linhas, 1, 20, 8)),
        cor: cor(e.cor),
      };
    case "video": {
      const url = texto(e.url, 500);
      // O link manda: id e fonte saem dele de novo (não confia no que veio).
      const link = lerLinkDeVideo(url);
      return {
        ...caixa,
        tipo,
        url,
        fonte: link?.fonte ?? "arquivo",
        videoId: link?.videoId ?? "",
        hash: link?.hash ?? "",
        inicio: Math.round(num(e.inicio, 0, 86_400, link?.inicio ?? 0)),
        titulo: texto(e.titulo, 140),
        capaId: typeof e.capaId === "string" && /^[\w-]{1,60}$/.test(e.capaId) ? e.capaId : null,
        autoplay: e.autoplay === true,
        mudo: e.mudo === true,
        raio: Math.round(num(e.raio, 0, 200, 16)),
      };
    }
    case "tabela":
      return {
        ...caixa,
        tipo,
        ...validarDadosDaTabela(e),
        visual: um(e.visual, ["cartoes", "linhas"] as const, "cartoes"),
        disposicao: um(e.disposicao, ["abaixo", "lado"] as const, "abaixo"),
        tamanho: Math.round(num(e.tamanho, 10, 80, 30)),
        cor: cor(e.cor),
      };
  }
}

export function validarElementos(v: unknown): ElementoSlide[] {
  const ids = new Set<string>();
  const out: ElementoSlide[] = [];
  for (const bruto of Array.isArray(v) ? v.slice(0, MAX_ELEMENTOS) : []) {
    const el = validarElemento(bruto);
    if (!el) continue;
    if (ids.has(el.id)) el.id = novoId();
    ids.add(el.id);
    out.push(el);
  }
  return out;
}

export function validarFundo(v: unknown): FundoPersonalizado {
  const f = (v && typeof v === "object" ? v : {}) as Partial<FundoPersonalizado>;
  return {
    tipo: um(f.tipo, ["claro", "escuro", "cor", "imagem"] as const, "claro"),
    cor: cor(f.cor) ?? FUNDO_PADRAO.cor,
    imagemId: typeof f.imagemId === "string" && f.imagemId.length < 60 ? f.imagemId : null,
    escurecer: f.escurecer !== false,
  };
}

/** Ordem das entradas: só ids que existem, sem repetir. */
export function validarOrdem(v: unknown, elementos: readonly ElementoSlide[]): string[] {
  const existe = new Set(elementos.map((e) => e.id));
  return [...new Set((Array.isArray(v) ? v : []).filter((id): id is string => typeof id === "string" && existe.has(id)))];
}

// ---------- animação ----------

export interface Entrou {
  /** 0: ao abrir; 1, 2…: no clique de número tal. */
  passo: number;
  /** Atraso (ms) dentro do passo. */
  atraso: number;
  efeito: EfeitoEntrada;
  /** Lista item a item: quando cada item entra. */
  itens?: { passo: number; atraso: number }[];
}

export const ATRASO_ENTRE_ELEMENTOS = 150;
export const ATRASO_ENTRE_ITENS = 280;

/** Elemento que tem animação (efeito ou espera um clique). */
export const temEntrada = (el: ElementoSlide) => !el.oculto && ((el.tipo === "lista" && el.itemAItem !== "nao" && el.itens.length > 0) || (!!el.entrada && (el.entrada.efeito !== "nenhum" || el.entrada.quando !== "abrir")));

/** Os animados, na ordem de entrada: a ordem escolhida e, depois, a de criação. */
export function ordemDasEntradas(elementos: readonly ElementoSlide[], ordem: readonly string[] | undefined): ElementoSlide[] {
  const animados = elementos.filter(temEntrada);
  const pos = new Map((ordem ?? []).map((id, i) => [id, i]));
  return animados
    .map((el, i) => ({ el, k: pos.get(el.id) ?? (ordem?.length ?? 0) + i }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.el);
}

/** Quando cada elemento entra e quantos cliques o slide tem. */
export function calcularEntradas(elementos: readonly ElementoSlide[], ordem?: readonly string[]): { porId: Map<string, Entrou>; passos: number } {
  const porId = new Map<string, Entrou>();
  let passo = 0;
  let noPasso = 0;
  let abrindo = 0;
  for (const el of ordemDasEntradas(elementos, ordem)) {
    const { efeito: efeitoBruto, quando } = el.entrada ?? { efeito: "nenhum" as const, quando: "abrir" as const };
    const porItem = el.tipo === "lista" && el.itemAItem !== "nao" && el.itens.length > 0 ? el.itemAItem : null;
    // Item a item sem efeito escolhido: os itens sobem (sem efeito não dá para ver a entrada).
    const efeito = porItem && efeitoBruto === "nenhum" ? "subir" : efeitoBruto;
    if (porItem === "clique" && el.tipo === "lista") {
      // Cada item, um clique (como "por parágrafo" no PowerPoint).
      const itens = el.itens.map(() => {
        passo += 1;
        return { passo, atraso: 0 };
      });
      porId.set(el.id, { passo: itens[0].passo, atraso: 0, efeito, itens });
      noPasso = 1;
      continue;
    }
    if (quando === "clique") {
      passo += 1;
      noPasso = 0;
      porId.set(el.id, { passo, atraso: 0, efeito });
      noPasso = 1;
    } else if (quando === "junto" && passo > 0) {
      porId.set(el.id, { passo, atraso: noPasso * ATRASO_ENTRE_ELEMENTOS, efeito });
      noPasso += 1;
    } else {
      porId.set(el.id, { passo: 0, atraso: abrindo * ATRASO_ENTRE_ELEMENTOS, efeito });
      abrindo += 1;
    }
    if (porItem === "sequencia" && el.tipo === "lista") {
      const e = porId.get(el.id)!;
      e.itens = el.itens.map((_, i) => ({ passo: e.passo, atraso: e.atraso + i * ATRASO_ENTRE_ITENS }));
      if (e.passo === 0) abrindo += el.itens.length;
      else noPasso += el.itens.length;
    }
  }
  return { porId, passos: passo };
}

// ---------- números ----------

/** Uma linha do ranking de uma equipe (o mesmo formato dos resultados da reunião). */
export interface LinhaDoPeriodo {
  id: string;
  nome: string;
  posicao: number;
  pontos: number;
  treinos: number;
  km: number;
  fotoVersao?: number;
}

export interface NumerosDoPeriodo {
  corrida: { ranking: readonly LinhaDoPeriodo[]; totais: { atletas: number; treinos: number; pontos: number; km: number } };
  bicicleta: { ranking: readonly LinhaDoPeriodo[]; totais: { atletas: number; treinos: number; pontos: number; km: number } };
}

export interface PessoaDoSlide {
  nome: string;
  equipe: Modalidade | null;
  fotoVersao?: number;
}

export interface AtletaResolvido {
  id: string;
  nome: string;
  equipe: Modalidade | null;
  fotoVersao?: number;
  /** "1.240 pts", "3º lugar"… (null quando o dado escolhido é "nenhum"). */
  valor: string | null;
}

export interface LinhaRanking {
  id: string;
  nome: string;
  posicao: number;
  valor: string;
  fotoVersao?: number;
}

export type DadosDoElemento =
  | { tipo: "atleta"; atleta: AtletaResolvido | null }
  | { tipo: "numero"; valor: string; rotulo: string }
  | { tipo: "ranking"; titulo: string; linhas: LinhaRanking[] }
  | { tipo: "fotos"; pessoas: { id: string; nome: string; fotoVersao?: number }[] }
  | { tipo: "analise"; analise: AnaliseNoSlide | null };

export type ElementoResolvido = ElementoSlide & { dados?: DadosDoElemento; entrou?: Entrou };

const NOME_EQUIPE: Record<EquipeDoDado, string> = { corrida: "Corrida", bicicleta: "Bike", todas: "Corrida e bike" };

const kmTexto = (km: number) => `${formatPontos(Math.round(km))} km`;
function valorDe(criterio: CriterioRanking, l: Pick<LinhaDoPeriodo, "pontos" | "treinos" | "km">) {
  if (criterio === "pontos") return `${formatPontos(l.pontos)} pts`;
  if (criterio === "treinos") return plural(l.treinos, "treino");
  return kmTexto(l.km);
}

/** Linha do atleta: a da equipe dele; quem trocou de modalidade soma as duas. */
function linhaDoAtleta(numeros: NumerosDoPeriodo, id: string, equipe: Modalidade | null) {
  const achar = (m: Modalidade) => numeros[m].ranking.find((l) => idDoAtleta(l.id) === id) ?? null;
  const corrida = achar("corrida");
  const bike = achar("bicicleta");
  const principal = (equipe === "bicicleta" ? bike : corrida) ?? bike ?? corrida;
  if (!principal) return null;
  const outra = principal === corrida ? bike : corrida;
  return {
    ...principal,
    pontos: principal.pontos + (outra?.pontos ?? 0),
    treinos: principal.treinos + (outra?.treinos ?? 0),
    km: principal.km + (outra?.km ?? 0),
    // A posição é a da equipe onde ele está.
    posicao: principal.posicao,
  };
}

/** Posições de competição (1, 1, 3) pelo valor, do maior para o menor. */
function classificar<T>(itens: readonly T[], valor: (t: T) => number): { item: T; posicao: number }[] {
  const ordenados = [...itens].sort((a, b) => valor(b) - valor(a));
  const out: { item: T; posicao: number }[] = [];
  ordenados.forEach((item, i) => {
    const empate = i > 0 && valor(ordenados[i - 1]) === valor(item);
    out.push({ item, posicao: empate ? out[i - 1].posicao : i + 1 });
  });
  return out;
}

/** Rótulo automático do número grande. */
export function rotuloDoNumero(dado: DadoGeral, equipe: EquipeDoDado) {
  const base = dado === "km" ? "km rodados" : dado === "treinos" ? "treinos" : dado === "pontos" ? "pontos" : "atletas treinando";
  return `${base} · ${NOME_EQUIPE[equipe]}`;
}

export function resolverElementos(
  elementos: readonly ElementoSlide[],
  ctx: {
    reuniao: NumerosDoPeriodo;
    ano?: NumerosDoPeriodo | null;
    pessoas?: ReadonlyMap<string, PessoaDoSlide>;
    /** Calcula uma análise com os dados do dia (null enquanto os dados não chegaram). */
    analise?: (consulta: string, linhas: number) => AnaliseNoSlide | null;
  },
  ordem?: readonly string[],
): { elementos: ElementoResolvido[]; passos: number } {
  const { porId, passos } = calcularEntradas(elementos, ordem);
  const numerosDe = (p: PeriodoDoDado) => (p === "ano" && ctx.ano ? ctx.ano : ctx.reuniao);
  const pessoa = (id: string) => ctx.pessoas?.get(id) ?? null;
  // Os escondidos pelo painel de seleção não vão para o slide.
  const out = elementos.filter((el) => !el.oculto).map((el): ElementoResolvido => {
    const entrou = porId.get(el.id);
    const com = (dados: DadosDoElemento): ElementoResolvido => ({ ...el, dados, ...(entrou ? { entrou } : {}) });
    switch (el.tipo) {
      case "atleta": {
        if (!el.atletaId) return com({ tipo: "atleta", atleta: null });
        const p = pessoa(el.atletaId);
        const numeros = numerosDe(el.periodo);
        const linha = linhaDoAtleta(numeros, el.atletaId, p?.equipe ?? null);
        const nome = p?.nome ?? linha?.nome;
        if (!nome) return com({ tipo: "atleta", atleta: null });
        const zerado = { pontos: 0, treinos: 0, km: 0 };
        const valor =
          el.dado === "nenhum"
            ? null
            : el.dado === "posicao"
              ? linha && linha.pontos > 0
                ? `${linha.posicao}º lugar`
                : "Sem pontos no período"
              : valorDe(el.dado, linha ?? zerado);
        return com({ tipo: "atleta", atleta: { id: el.atletaId, nome, equipe: p?.equipe ?? null, fotoVersao: p?.fotoVersao ?? linha?.fotoVersao, valor } });
      }
      case "numero": {
        const n = numerosDe(el.periodo);
        const equipes = el.equipe === "todas" ? [n.corrida, n.bicicleta] : [n[el.equipe]];
        const soma = equipes.reduce((s, e) => s + e.totais[el.dado], 0);
        const valor = el.dado === "km" ? formatPontos(Math.round(soma)) : formatNumero(soma, 0);
        return com({ tipo: "numero", valor, rotulo: el.rotulo.trim() || rotuloDoNumero(el.dado, el.equipe) });
      }
      case "ranking": {
        const n = numerosDe(el.periodo);
        const titulo = `${NOME_EQUIPE[el.equipe]} · ${el.criterio === "pontos" ? "pontos" : el.criterio === "treinos" ? "treinos" : "km"}`;
        let linhas: LinhaRanking[];
        if (el.criterio === "pontos" && el.equipe !== "todas") {
          // A classificação oficial da equipe (mesmas posições do ranking).
          linhas = n[el.equipe].ranking.filter((l) => l.pontos > 0).slice(0, el.quantos).map((l) => ({ id: idDoAtleta(l.id), nome: l.nome, posicao: l.posicao, valor: valorDe("pontos", l), fotoVersao: l.fotoVersao }));
        } else {
          const base = el.equipe === "todas" ? [...n.corrida.ranking, ...n.bicicleta.ranking] : [...n[el.equipe].ranking];
          // Quem trocou de modalidade aparece uma vez, com a soma.
          const porAtleta = new Map<string, LinhaDoPeriodo>();
          for (const l of base) {
            const id = idDoAtleta(l.id);
            const atual = porAtleta.get(id);
            porAtleta.set(id, atual ? { ...atual, pontos: atual.pontos + l.pontos, treinos: atual.treinos + l.treinos, km: atual.km + l.km } : { ...l, id });
          }
          const valor = (l: LinhaDoPeriodo) => l[el.criterio];
          linhas = classificar([...porAtleta.values()].filter((l) => valor(l) > 0), valor)
            .slice(0, el.quantos)
            .map(({ item, posicao }) => ({ id: item.id, nome: pessoa(item.id)?.nome ?? item.nome, posicao, valor: valorDe(el.criterio, item), fotoVersao: item.fotoVersao }));
        }
        return com({ tipo: "ranking", titulo, linhas });
      }
      case "fotos":
        return com({
          tipo: "fotos",
          pessoas: el.atletaIds.flatMap((id) => {
            const p = pessoa(id);
            return p ? [{ id, nome: p.nome, fotoVersao: p.fotoVersao }] : [];
          }),
        });
      case "analise":
        return com({ tipo: "analise", analise: ctx.analise?.(el.consulta, el.linhas) ?? null });
      default:
        return { ...el, ...(entrou ? { entrou } : {}) };
    }
  });
  return { elementos: out, passos };
}

/** Atletas que aparecem nos elementos (para buscar as fotos). */
export function atletasDosElementos(elementos: readonly ElementoResolvido[]): { id: string; nome: string; fotoVersao?: number }[] {
  return elementos.flatMap((el) => {
    const d = el.dados;
    if (!d) return [];
    if (d.tipo === "atleta") return d.atleta ? [d.atleta] : [];
    if (d.tipo === "ranking" && el.tipo === "ranking" && el.fotos) return d.linhas;
    if (d.tipo === "fotos") return d.pessoas;
    return [];
  });
}

/**
 * Fotos escolhidas juntas: uma grade dentro da área útil do slide, todas do
 * mesmo tamanho (cortadas para preencher), com espaço igual entre elas.
 */
export function gradeDeFotos(imagemIds: string[]): ElementoImagem[] {
  const n = imagemIds.length;
  const colunas = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4;
  const linhas = Math.ceil(n / colunas);
  const area = { x: 112, y: 116, l: 1696, a: 848 };
  const gap = 24;
  // Células 3:2 quando cabem; senão, o que a altura deixar.
  let l = (area.l - gap * (colunas - 1)) / colunas;
  let a = l / 1.5;
  if (a * linhas + gap * (linhas - 1) > area.a) {
    a = (area.a - gap * (linhas - 1)) / linhas;
    l = Math.min(l, a * 1.5);
  }
  const larguraTotal = l * colunas + gap * (colunas - 1);
  const alturaTotal = a * linhas + gap * (linhas - 1);
  const x0 = area.x + (area.l - larguraTotal) / 2;
  const y0 = area.y + (area.a - alturaTotal) / 2;
  return imagemIds.map((imagemId, i) => {
    const linha = Math.floor(i / colunas);
    // Última linha incompleta fica centralizada.
    const naLinha = Math.min(colunas, n - linha * colunas);
    const desloca = ((colunas - naLinha) * (l + gap)) / 2;
    const base = novoElemento("imagem", { imagemId, proporcao: 1.5 }) as ElementoImagem;
    return { ...base, x: Math.round(x0 + desloca + (i % colunas) * (l + gap)), y: Math.round(y0 + linha * (a + gap)), l: Math.round(l), a: Math.round(a), ajuste: "cobrir" };
  });
}

/** Imagens que um elemento usa (a da imagem, as logos da tabela). */
export function imagensDoElemento(e: ElementoSlide): string[] {
  if (e.tipo === "imagem") return e.imagemId ? [e.imagemId] : [];
  if (e.tipo === "video") return e.capaId ? [e.capaId] : [];
  // As logos da Agenda ("logo-evento:…") são dos eventos, não da reunião.
  if (e.tipo === "tabela") return e.grupos.flatMap((g) => g.linhas.flatMap((l) => l.flatMap((c) => (c.img && !c.img.startsWith("logo-evento:") ? [c.img] : []))));
  return [];
}

/** Algum elemento usa os números do ano (para a tela calcular o ano também). */
export const usaNumerosDoAno = (elementos: readonly ElementoSlide[]) => elementos.some((el) => "periodo" in el && el.periodo === "ano");

/** Nome do elemento na lista de camadas ("Texto · Bem-vindos"). */
export function nomeDoElemento(el: ElementoSlide, nomeDoAtleta?: (id: string) => string | undefined) {
  const base = NOMES_ELEMENTO[el.tipo];
  if (el.tipo === "texto") return `${el.fonte === "titulo" ? "Título" : "Texto"} · ${textoSemMarcas(el.texto).replace(/\s+/g, " ").trim().slice(0, 28) || "vazio"}`;
  if (el.tipo === "lista") return `${base} · ${el.itens.length} ${el.itens.length === 1 ? "item" : "itens"}`;
  if (el.tipo === "atleta") return `${base} · ${(el.atletaId && nomeDoAtleta?.(el.atletaId)) || "escolher"}`;
  if (el.tipo === "numero") return `${base} · ${el.rotulo.trim() || rotuloDoNumero(el.dado, el.equipe)}`;
  if (el.tipo === "ranking") return `${base} · ${NOME_EQUIPE[el.equipe]}`;
  if (el.tipo === "fotos") return `${base} · ${el.atletaIds.length}`;
  if (el.tipo === "analise") return `${base} · ${el.titulo.trim() || el.nome || "sem nome"}`;
  if (el.tipo === "tabela") {
    const n = totalDeLinhas(el);
    return `${base} · ${n} ${n === 1 ? "linha" : "linhas"}`;
  }
  if (el.tipo === "forma") return el.forma === "circulo" ? "Círculo" : el.forma === "linha" ? "Linha" : "Retângulo";
  return base;
}

// ---------- alinhar ----------

export interface Guia {
  eixo: "x" | "y";
  /** Posição da linha no slide. */
  em: number;
}

/**
 * Encaixe ao arrastar: bordas e centro do elemento grudam nas bordas e no
 * centro do slide e dos outros elementos, quando chegam perto (`folga` px).
 */
export function encaixar(caixa: { x: number; y: number; l: number; a: number }, outros: readonly { x: number; y: number; l: number; a: number }[], folga = 10): { x: number; y: number; guias: Guia[] } {
  const alvosX = [0, LARGURA_SLIDE / 2, LARGURA_SLIDE, 128, LARGURA_SLIDE - 128, ...outros.flatMap((o) => [o.x, o.x + o.l / 2, o.x + o.l])];
  const alvosY = [0, ALTURA_SLIDE / 2, ALTURA_SLIDE, ...outros.flatMap((o) => [o.y, o.y + o.a / 2, o.y + o.a])];
  const melhor = (pontos: number[], alvos: number[]) => {
    let achado: { delta: number; em: number } | null = null;
    for (const p of pontos) {
      for (const alvo of alvos) {
        const d = alvo - p;
        if (Math.abs(d) <= folga && (!achado || Math.abs(d) < Math.abs(achado.delta))) achado = { delta: d, em: alvo };
      }
    }
    return achado;
  };
  const gx = melhor([caixa.x, caixa.x + caixa.l / 2, caixa.x + caixa.l], alvosX);
  const gy = melhor([caixa.y, caixa.y + caixa.a / 2, caixa.y + caixa.a], alvosY);
  const guias: Guia[] = [];
  if (gx) guias.push({ eixo: "x", em: gx.em });
  if (gy) guias.push({ eixo: "y", em: gy.em });
  return { x: Math.round(caixa.x + (gx?.delta ?? 0)), y: Math.round(caixa.y + (gy?.delta ?? 0)), guias };
}

// ---------- mudar o tamanho ----------

export type Alca = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export type Retangulo = { x: number; y: number; l: number; a: number };

/** Novo retângulo ao puxar uma alça. `proporcao`: mantém a forma (cantos). */
export function redimensionar(orig: Retangulo, modo: Alca, dx: number, dy: number, proporcao: boolean, minimo = 24): Retangulo {
  let { x, y, l, a } = orig;
  if (modo.includes("e")) l = orig.l + dx;
  if (modo.includes("w")) l = orig.l - dx;
  if (modo.includes("s")) a = orig.a + dy;
  if (modo.includes("n")) a = orig.a - dy;
  if (proporcao && modo.length === 2) {
    const r = orig.l / orig.a;
    // Vale a mudança maior, relativa ao tamanho.
    if (Math.abs(l / orig.l - 1) >= Math.abs(a / orig.a - 1)) a = l / r;
    else l = a * r;
  }
  l = Math.max(minimo, l);
  a = Math.max(minimo, a);
  if (modo.includes("w")) x = orig.x + orig.l - l;
  if (modo.includes("n")) y = orig.y + orig.a - a;
  return { x: Math.round(x), y: Math.round(y), l: Math.round(l), a: Math.round(a) };
}


/* ------------------------------------------------------------------ */
/* Vários elementos: alinhar, distribuir, laço                          */
/* ------------------------------------------------------------------ */

export type Alinhamento = "esquerda" | "centro" | "direita" | "topo" | "meio" | "base";

/** A caixa que abraça todos (o "grupo" da seleção). */
export function caixaDoGrupo(rs: readonly Retangulo[]): Retangulo {
  const x = Math.min(...rs.map((r) => r.x));
  const y = Math.min(...rs.map((r) => r.y));
  return { x, y, l: Math.max(...rs.map((r) => r.x + r.l)) - x, a: Math.max(...rs.map((r) => r.y + r.a)) - y };
}

/**
 * Alinha os escolhidos entre si (pela caixa do grupo) ou, sozinho, no slide,
 * como no PowerPoint.
 */
export function alinharElementos<T extends ElementoSlide>(elementos: readonly T[], ids: readonly string[], como: Alinhamento): T[] {
  const escolhidos = elementos.filter((e) => ids.includes(e.id));
  if (!escolhidos.length) return [...elementos];
  const ref: Retangulo = escolhidos.length === 1 ? { x: 0, y: 0, l: LARGURA_SLIDE, a: ALTURA_SLIDE } : caixaDoGrupo(escolhidos);
  return elementos.map((e) => {
    if (!ids.includes(e.id)) return e;
    const x = como === "esquerda" ? ref.x : como === "centro" ? ref.x + (ref.l - e.l) / 2 : como === "direita" ? ref.x + ref.l - e.l : e.x;
    const y = como === "topo" ? ref.y : como === "meio" ? ref.y + (ref.a - e.a) / 2 : como === "base" ? ref.y + ref.a - e.a : e.y;
    return limitarCaixa({ ...e, x: Math.round(x), y: Math.round(y) });
  });
}

/** Espaços iguais entre os escolhidos (três ou mais), do primeiro ao último na direção. */
export function distribuirElementos<T extends ElementoSlide>(elementos: readonly T[], ids: readonly string[], eixo: "h" | "v"): T[] {
  const escolhidos = elementos.filter((e) => ids.includes(e.id));
  if (escolhidos.length < 3) return [...elementos];
  const pos = (r: Retangulo) => (eixo === "h" ? r.x : r.y);
  const tam = (r: Retangulo) => (eixo === "h" ? r.l : r.a);
  const ordem = [...escolhidos].sort((a, b) => pos(a) + tam(a) / 2 - (pos(b) + tam(b) / 2));
  const inicio = pos(ordem[0]);
  const fim = pos(ordem[ordem.length - 1]) + tam(ordem[ordem.length - 1]);
  const espaco = (fim - inicio - ordem.reduce((s, e) => s + tam(e), 0)) / (ordem.length - 1);
  const novaPos = new Map<string, number>();
  let cursor = inicio;
  for (const e of ordem) {
    novaPos.set(e.id, Math.round(cursor));
    cursor += tam(e) + espaco;
  }
  return elementos.map((e) => (novaPos.has(e.id) ? limitarCaixa({ ...e, ...(eixo === "h" ? { x: novaPos.get(e.id)! } : { y: novaPos.get(e.id)! }) }) : e));
}

/** Quem o laço (retângulo arrastado no slide) toca. */
export function noLaco(elementos: readonly ElementoSlide[], laco: Retangulo): string[] {
  return elementos.filter((e) => !e.oculto && e.x < laco.x + laco.l && e.x + e.l > laco.x && e.y < laco.y + laco.a && e.y + e.a > laco.y).map((e) => e.id);
}

/** Estilos de texto do tema: um clique deixa o texto no padrão da apresentação. */
export const ESTILOS_DE_TEXTO = [
  { id: "titulo", nome: "Título", campos: { fonte: "titulo", tamanho: 120, negrito: true, italico: false, caixaAlta: true } },
  { id: "subtitulo", nome: "Subtítulo", campos: { fonte: "texto", tamanho: 60, negrito: true, italico: false, caixaAlta: false } },
  { id: "destaque", nome: "Destaque", campos: { fonte: "titulo", tamanho: 88, negrito: true, italico: false, caixaAlta: true } },
  { id: "corpo", nome: "Corpo", campos: { fonte: "texto", tamanho: 44, negrito: false, italico: false, caixaAlta: false } },
  { id: "legenda", nome: "Legenda", campos: { fonte: "texto", tamanho: 30, negrito: false, italico: false, caixaAlta: false } },
] as const satisfies readonly { id: string; nome: string; campos: Partial<ElementoTexto> }[];

/** O estilo em que o texto está (ou null, se foi mexido à mão). */
export function estiloDoTexto(el: ElementoTexto): (typeof ESTILOS_DE_TEXTO)[number]["id"] | null {
  return ESTILOS_DE_TEXTO.find((e) => Object.entries(e.campos).every(([k, v]) => el[k as keyof ElementoTexto] === v))?.id ?? null;
}
