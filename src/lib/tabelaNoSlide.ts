/**
 * Tabela do slide personalizado: colunas com tipo (texto, etiqueta de data,
 * logo, local, situação, número), linhas em grupos ("Time Corrida",
 * "Time Bike") e o desenho do tema. Também o que transforma o que se cola
 * (Excel, Google Sheets, texto com tabulação) numa tabela. Tudo aqui é puro.
 */

export type TipoColuna = "texto" | "etiqueta" | "imagem" | "local" | "situacao" | "numero";
export type Situacao = "feito" | "cancelado" | "pendente" | "";

export interface ColunaTabela {
  titulo: string;
  tipo: TipoColuna;
  /** Peso da largura (1 a 6), como "fr" no CSS. */
  largura: number;
}

export interface CelulaTabela {
  /** O texto (na coluna de situação: feito, cancelado, pendente ou vazio). */
  t: string;
  /** Linha pequena embaixo (opcional). */
  sub?: string;
  /** Logo ou imagem da célula (id das imagens da reunião). */
  img?: string;
}

export interface GrupoTabela {
  /** Vazio = sem barra de título. */
  titulo: string;
  linhas: CelulaTabela[][];
}

export interface DadosDaTabela {
  colunas: ColunaTabela[];
  grupos: GrupoTabela[];
  /** Mostra os títulos das colunas. */
  cabecalho: boolean;
}

export const MAX_COLUNAS = 8;
export const MAX_LINHAS_TABELA = 40;
export const MAX_GRUPOS = 4;
const MAX_CELULA = 120;
const MAX_SUB = 80;

export const TIPOS_DE_COLUNA: { id: TipoColuna; nome: string; dica: string }[] = [
  { id: "texto", nome: "Texto", dica: "Nome, descrição" },
  { id: "etiqueta", nome: "Data / etiqueta", dica: "Fica numa etiqueta colorida" },
  { id: "imagem", nome: "Logo", dica: "Logo do evento; sem logo, mostra o texto" },
  { id: "local", nome: "Local", dica: "Com o alfinete de lugar" },
  { id: "situacao", nome: "Situação", dica: "Realizado, cancelado ou a confirmar" },
  { id: "numero", nome: "Número", dica: "Alinhado à direita" },
];

export const SITUACOES: { id: Situacao; nome: string; simbolo: string }[] = [
  { id: "feito", nome: "Realizado", simbolo: "✓" },
  { id: "cancelado", nome: "Cancelado", simbolo: "✗" },
  { id: "pendente", nome: "A confirmar", simbolo: "…" },
  { id: "", nome: "Sem marca", simbolo: "—" },
];

const LARGURA_PADRAO: Record<TipoColuna, number> = { texto: 3, etiqueta: 1, imagem: 3, local: 2, situacao: 1, numero: 1 };

export const novaColuna = (tipo: TipoColuna = "texto", titulo = ""): ColunaTabela => ({ titulo, tipo, largura: LARGURA_PADRAO[tipo] });
export const linhaVazia = (colunas: number): CelulaTabela[] => Array.from({ length: colunas }, () => ({ t: "" }));

/** Tabela de exemplo de quando se insere uma tabela nova. */
export function tabelaDeExemplo(): DadosDaTabela {
  return {
    colunas: [novaColuna("etiqueta", "Data"), novaColuna("texto", "Evento"), novaColuna("local", "Local"), novaColuna("situacao", "Situação")],
    grupos: [
      {
        titulo: "",
        linhas: [
          [{ t: "14/06" }, { t: "Corrida de rua" }, { t: "Cataguases" }, { t: "feito" }],
          [{ t: "18/07" }, { t: "Trail run" }, { t: "Cataguases" }, { t: "feito" }],
          [{ t: "06/09" }, { t: "Corrida da Independência" }, { t: "A definir" }, { t: "pendente" }],
        ],
      },
    ],
    cabecalho: true,
  };
}

export const totalDeLinhas = (d: Pick<DadosDaTabela, "grupos">) => d.grupos.reduce((n, g) => n + g.linhas.length, 0);

/* ---------- situação ---------- */

const SIM = /^(✓|✔|☑|✅|x?ok|sim|s|feito|realizad[oa]s?|conclu[ií]d[oa]s?|confirmad[oa]s?|yes|done|true)$/i;
const NAO = /^(✗|✘|❌|❎|x|não|nao|n|cancelad[oa]s?|adiad[oa]s?|no|false)$/i;
const TALVEZ = /^(…|\.\.\.|\?|⏳|pendente|a confirmar|aguardando|em aberto|talvez)$/i;

/** Lê "✓", "sim", "cancelado"… como situação (null se não parece uma). */
export function lerSituacao(v: string): Situacao | null {
  const s = v.trim();
  if (!s || s === "—" || s === "-") return "";
  if (SIM.test(s)) return "feito";
  if (NAO.test(s)) return "cancelado";
  if (TALVEZ.test(s)) return "pendente";
  return null;
}

/* ---------- colar (Excel, Sheets, texto) ---------- */

const NUMERO = /^[-+]?(R\$\s*)?\d{1,3}([.\s]\d{3})*(,\d+)?\s*(%|km|pts?|h|min)?$|^[-+]?\d+([.,]\d+)?\s*(%|km|pts?|h|min)?$/i;
const DATA = /^(\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?|\d{1,2}\s+de\s+\p{L}+|(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)\p{L}*\.?(\/\d{2,4})?)$/iu;

/** Texto com tabulação (o que o Excel e o Sheets põem como texto) em linhas e colunas. */
export function matrizDoTexto(texto: string): string[][] {
  const linhas = texto.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  return linhas.map((l) => l.split("\t").map((c) => c.trim()));
}

/** Parece uma tabela colada (mais de uma coluna em pelo menos duas linhas)? */
export function pareceTabela(texto: string): boolean {
  if (!texto.includes("\t")) return false;
  const m = matrizDoTexto(texto).filter((l) => l.some((c) => c));
  return m.length >= 2 && m.filter((l) => l.length >= 2).length >= 2;
}

function tipoDaColuna(valores: string[]): TipoColuna {
  const cheios = valores.filter((v) => v.trim());
  if (!cheios.length) return "texto";
  const todos = (f: (v: string) => boolean) => cheios.every(f);
  if (todos((v) => lerSituacao(v) !== null)) return "situacao";
  if (todos((v) => DATA.test(v.trim()))) return "etiqueta";
  if (todos((v) => NUMERO.test(v.trim()))) return "numero";
  return "texto";
}

/**
 * Linhas e colunas coladas viram os dados de uma tabela: a primeira linha é
 * o cabeçalho quando parece um (texto em cima de números ou datas); o tipo
 * de cada coluna vem dos valores; linha com só a primeira célula preenchida
 * no meio da tabela abre um grupo ("Time Bike").
 */
export function tabelaDaMatriz(matriz: string[][]): DadosDaTabela | null {
  const cheias = matriz.map((l) => l.map((c) => c.replace(/\s+/g, " ").trim())).filter((l) => l.some((c) => c));
  if (cheias.length === 0) return null;
  const nCol = Math.min(MAX_COLUNAS, Math.max(...cheias.map((l) => l.length)));
  if (nCol < 1) return null;
  const quadrada = cheias.map((l) => Array.from({ length: nCol }, (_, i) => l[i] ?? ""));

  // Cabeçalho: a primeira linha é toda texto e alguma coluna embaixo não é texto, ou tem palavras típicas.
  const [primeira, ...resto] = quadrada;
  const tiposDoResto = Array.from({ length: nCol }, (_, i) => tipoDaColuna(resto.map((l) => l[i])));
  const primeiraSoTexto = primeira.every((c) => !c || (!NUMERO.test(c) && !DATA.test(c) && lerSituacao(c) === null));
  // Só a primeira célula preenchida é título de grupo, não cabeçalho.
  const tituloDeGrupo = nCol > 1 && !!primeira[0] && primeira.slice(1).every((c) => !c);
  const cabecalho = resto.length > 0 && primeiraSoTexto && !tituloDeGrupo && (tiposDoResto.some((t) => t !== "texto") || primeira.some((c) => /^(nome|data|evento|local|status|situa[cç][aã]o|atleta|equipe|total|km|pontos|posi[cç][aã]o|dia|m[eê]s)$/i.test(c)));
  const corpo = cabecalho ? resto : quadrada;

  // Grupos: linha só com a primeira célula (e que não é do tipo da coluna) separa as partes.
  const grupos: GrupoTabela[] = [];
  let atual: GrupoTabela = { titulo: "", linhas: [] };
  const tipos = Array.from({ length: nCol }, (_, i) => tipoDaColuna(corpo.filter((l) => l.filter((c) => c).length > 1).map((l) => l[i])));
  const soPrimeira = (l: string[]) => nCol > 1 && !!l[0] && l.slice(1).every((c) => !c);
  // Só vira grupo se forem poucas (senão é só uma coluna meio vazia).
  const usaGrupos = corpo.filter(soPrimeira).length <= Math.min(MAX_GRUPOS, corpo.length / 3);
  for (const l of corpo) {
    if (usaGrupos && soPrimeira(l)) {
      if (atual.linhas.length || atual.titulo) grupos.push(atual);
      atual = { titulo: l[0].slice(0, MAX_CELULA), linhas: [] };
      continue;
    }
    atual.linhas.push(l.map((c, i) => ({ t: tipos[i] === "situacao" ? (lerSituacao(c) ?? "") : c.slice(0, MAX_CELULA) })));
  }
  if (atual.linhas.length || atual.titulo) grupos.push(atual);
  const limitados = limitarLinhas(grupos.slice(0, MAX_GRUPOS));
  if (totalDeLinhas({ grupos: limitados }) === 0) return null;
  // O nome da coluna ajuda quando os valores não dizem (ex.: "Local" é texto, mas ganha o alfinete).
  const peloNome = (t: TipoColuna, nome: string): TipoColuna => {
    if (t !== "texto" || !cabecalho) return t;
    if (/^(local|cidade|lugar|onde)$/i.test(nome)) return "local";
    if (/^(logo|marca)$/i.test(nome)) return "imagem";
    return t;
  };
  return {
    colunas: tipos.map((t, i) => novaColuna(peloNome(t, primeira[i] ?? ""), cabecalho ? primeira[i].slice(0, 40) : "")),
    grupos: limitados,
    cabecalho,
  };
}

function limitarLinhas(grupos: GrupoTabela[]): GrupoTabela[] {
  let resta = MAX_LINHAS_TABELA;
  return grupos.map((g) => {
    const linhas = g.linhas.slice(0, Math.max(0, resta));
    resta -= linhas.length;
    return { ...g, linhas };
  });
}

/* ---------- validar (servidor) ---------- */

const textoLimpo = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, "").slice(0, max) : "");
// Ids das imagens da reunião, das logos da Agenda ("logo-evento:…") ou temporários da revisão.
const imgValida = (v: unknown) => (typeof v === "string" && v.length > 0 && v.length < 80 && /^[\w:-]+$/.test(v) ? v : undefined);

/** Dados da tabela vindos de fora (navegador, IA), limpos e dentro dos limites. */
export function validarDadosDaTabela(v: unknown): DadosDaTabela {
  const d = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const colunas = (Array.isArray(d.colunas) ? d.colunas : [])
    .slice(0, MAX_COLUNAS)
    .map((c): ColunaTabela => {
      const o = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
      const tipo = TIPOS_DE_COLUNA.some((x) => x.id === o.tipo) ? (o.tipo as TipoColuna) : "texto";
      const largura = typeof o.largura === "number" && Number.isFinite(o.largura) ? Math.round(Math.min(6, Math.max(1, o.largura))) : LARGURA_PADRAO[tipo];
      return { titulo: textoLimpo(o.titulo, 40), tipo, largura };
    });
  if (colunas.length === 0) colunas.push(novaColuna("texto"));
  const grupos = limitarLinhas(
    (Array.isArray(d.grupos) ? d.grupos : []).slice(0, MAX_GRUPOS).map((g): GrupoTabela => {
      const o = (g && typeof g === "object" ? g : {}) as Record<string, unknown>;
      const linhas = (Array.isArray(o.linhas) ? o.linhas : []).slice(0, MAX_LINHAS_TABELA).map((l) =>
        colunas.map((col, i): CelulaTabela => {
          const bruta = Array.isArray(l) ? (l[i] as unknown) : undefined;
          const c = (bruta && typeof bruta === "object" ? bruta : { t: bruta }) as Record<string, unknown>;
          const t = col.tipo === "situacao" ? (lerSituacao(textoLimpo(c.t, 30)) ?? "") : textoLimpo(c.t, MAX_CELULA);
          const sub = textoLimpo(c.sub, MAX_SUB).trim();
          const img = col.tipo === "imagem" ? imgValida(c.img) : undefined;
          return { t, ...(sub ? { sub } : {}), ...(img ? { img } : {}) };
        }),
      );
      return { titulo: textoLimpo(o.titulo, MAX_CELULA).trim(), linhas };
    }),
  );
  if (grupos.length === 0) grupos.push({ titulo: "", linhas: [linhaVazia(colunas.length)] });
  return { colunas, grupos, cabecalho: d.cabecalho !== false };
}

/* ---------- leitura de um print (IA) ---------- */

/** Caixa em frações da imagem (0 a 1). */
export interface CaixaNaImagem {
  x: number;
  y: number;
  l: number;
  a: number;
}

export interface LeituraDaTabela {
  dados: DadosDaTabela;
  /** Logos vistas no print: célula (grupo, linha, coluna) e onde estão na imagem. */
  logos: { g: number; l: number; c: number; caixa: CaixaNaImagem }[];
  ladoALado: boolean;
}

const fracao = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null);

/** A resposta da IA, limpa pelos mesmos limites (null se não veio tabela). */
export function lerRespostaDaLeitura(v: unknown): LeituraDaTabela | null {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  if (!Array.isArray(r.colunas) || r.colunas.length === 0 || !Array.isArray(r.grupos)) return null;
  const dados = validarDadosDaTabela(r);
  // A IA às vezes manda grupos vazios: ficam de fora.
  dados.grupos = dados.grupos.filter((g) => g.linhas.length > 0);
  if (totalDeLinhas(dados) === 0) return null;
  const logos: LeituraDaTabela["logos"] = [];
  const brutos = (r.grupos as unknown[]).filter((g) => Array.isArray((g as { linhas?: unknown })?.linhas) && ((g as { linhas: unknown[] }).linhas.length > 0));
  brutos.slice(0, dados.grupos.length).forEach((g, gi) => {
    ((g as { linhas: unknown[] }).linhas ?? []).slice(0, dados.grupos[gi].linhas.length).forEach((linha, li) => {
      (Array.isArray(linha) ? linha : []).slice(0, dados.colunas.length).forEach((cel, ci) => {
        const b = (cel as { logo?: Record<string, unknown> } | null)?.logo;
        if (!b) return;
        const [x, y, l, a] = [fracao(b.x), fracao(b.y), fracao(b.l), fracao(b.a)];
        if (x === null || y === null || l === null || a === null || l < 0.01 || a < 0.005) return;
        logos.push({ g: gi, l: li, c: ci, caixa: { x, y, l: Math.min(l, 1 - x), a: Math.min(a, 1 - y) } });
      });
    });
  });
  return { dados, logos, ladoALado: r.ladoALado === true && dados.grupos.length > 1 };
}

const PALAVRAS_FRACAS = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "corrida", "prova", "run", "km", "the", "circuito", "etapa"]);
const palavras = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((p) => p.length >= 2);

/**
 * O evento da Agenda com esse nome (para usar a logo dele): as palavras
 * fortes do texto precisam estar no título do evento ("KTA Trail Run" acha
 * "KTA Trail Run 2026"). Null quando não há um claro.
 */
export function eventoPeloNome<T extends { id: string; titulo: string }>(nome: string, eventos: readonly T[]): T | null {
  const minhas = palavras(nome);
  const fortes = minhas.filter((p) => !PALAVRAS_FRACAS.has(p));
  if (fortes.length === 0) return null;
  let melhor: { e: T; nota: number } | null = null;
  for (const e of eventos) {
    const dele = new Set(palavras(e.titulo));
    const achadas = fortes.filter((p) => dele.has(p)).length;
    const nota = achadas / fortes.length + minhas.filter((p) => dele.has(p)).length * 0.01;
    if (achadas / fortes.length >= 0.75 && (!melhor || nota > melhor.nota)) melhor = { e, nota };
  }
  return melhor?.e ?? null;
}

/* ---------- desenho ---------- */

/** Altura de uma linha em relação à fonte. */
export const ALTURA_DA_LINHA = 2.35;
const ESPACO_ENTRE_LINHAS = 0.32;
const ALTURA_DO_TITULO_DO_GRUPO = 1.95;
const ALTURA_DO_CABECALHO = 1.45;

/** Grupos lado a lado: no máximo dois por fileira (o terceiro desce, como no quadro de eventos). */
export const gruposPorFileira = (grupos: number, ladoALado: boolean) => (ladoALado ? Math.min(2, Math.max(1, grupos)) : 1);

/** Altura que a tabela precisa com a fonte `f`. */
export function alturaDaTabela(d: DadosDaTabela, f: number, ladoALado: boolean): number {
  const doGrupo = (g: GrupoTabela) => {
    const linhas = Math.max(1, g.linhas.length);
    return (g.titulo ? ALTURA_DO_TITULO_DO_GRUPO + ESPACO_ENTRE_LINHAS * 1.5 : 0) + (d.cabecalho ? ALTURA_DO_CABECALHO : 0) + linhas * ALTURA_DA_LINHA + (linhas - 1) * ESPACO_ENTRE_LINHAS;
  };
  const k = gruposPorFileira(d.grupos.length, ladoALado);
  const fileiras: number[] = [];
  d.grupos.forEach((g, i) => {
    const r = Math.floor(i / k);
    fileiras[r] = Math.max(fileiras[r] ?? 0, doGrupo(g));
  });
  return (fileiras.reduce((a, b) => a + b, 0) + (fileiras.length - 1) * 1.1) * f;
}

/** Fonte que faz a tabela caber na caixa (nunca maior que a escolhida). */
export function fonteDaTabela(d: DadosDaTabela, tamanho: number, alturaDaCaixa: number, ladoALado: boolean): number {
  const precisa = alturaDaTabela(d, tamanho, ladoALado);
  if (precisa <= alturaDaCaixa) return tamanho;
  return Math.max(10, Math.floor((tamanho * alturaDaCaixa) / precisa));
}

/** Tamanho bom para uma tabela nova (caixa e fonte), dentro da área do slide. */
export function caixaParaTabela(d: DadosDaTabela, ladoALado: boolean): { l: number; a: number; tamanho: number } {
  const l = ladoALado && d.grupos.length > 1 ? 1700 : Math.min(1700, 360 + d.colunas.reduce((s, c) => s + c.largura, 0) * 140);
  const tamanho = 30;
  const a = Math.min(880, Math.max(200, Math.round(alturaDaTabela(d, tamanho, ladoALado && d.grupos.length > 1))));
  return { l, a, tamanho: fonteDaTabela(d, tamanho, a, ladoALado && d.grupos.length > 1) };
}
