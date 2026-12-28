/**
 * Retrospectiva: regras puras (sem navegador) para transformar as fotos e
 * vídeos de uma pasta num roteiro de cenas: capítulos por subpasta, ordem
 * pela data em que a foto foi tirada, duplas de fotos em pé, mosaicos de vez
 * em quando, legenda do mês e o tempo de cada cena (inclusive ajustado à música).
 */

export type TipoArquivo = "foto" | "heic" | "video";

export interface ItemRetro {
  id: string;
  nome: string;
  url: string;
  tipo: "foto" | "video";
  /** Quando foi tirada (EXIF) ou, sem isso, a data do arquivo (ms). */
  data: number;
  /** Subpasta de primeiro nível ("" = fotos soltas na pasta escolhida). */
  capitulo: string;
  retrato: boolean;
  /** Vídeo: duração em segundos. */
  duracao?: number;
  favorita?: boolean;
  oculta?: boolean;
}

export interface OpcoesRetro {
  /** Segundos de cada foto. */
  segundos: number;
  repetir: boolean;
  embaralhar: boolean;
  legendas: boolean;
  /** Ajusta o tempo das fotos para acabar junto com a música. */
  ajustarMusica: boolean;
  /** Montagens com várias fotos (colagem, grade, filme, trio); desligado, uma ou duas por vez. */
  montagens: boolean;
  /** Cena "em números" antes do encerramento: do ano até a reunião, do período da reunião ou nenhuma. */
  numeros: "ano" | "reuniao" | "nao";
}

/** Os totais do portal para a cena de números (só somas, sem nomes). */
export interface NumerosDaRetro {
  /** "2026 em números", "3º Trimestre em números". */
  titulo: string;
  itens: NumeroDaRetro[];
}

export interface NumeroDaRetro {
  rotulo: string;
  valor: number;
  /** Casas decimais ao mostrar (km pode ter 1). */
  casas?: number;
}

/**
 * Como o comitê organizou a retrospectiva (fica salvo na reunião; as fotos
 * ficam só no computador). Capítulos = os eventos (subpastas): a ordem da
 * lista manda, com título e uma frase de cada um. Frases nas fotos, pelo id
 * do arquivo (caminho e tamanho: o mesmo em qualquer computador).
 */
export interface OrganizacaoRetro {
  capitulos?: { nome: string; titulo?: string; texto?: string }[];
  frases?: Record<string, string>;
}

export const OPCOES_PADRAO: OpcoesRetro = { segundos: 5, repetir: false, embaralhar: false, legendas: true, ajustarMusica: false, montagens: true, numeros: "ano" };

/** Cenas que mostram fotos (o tempo delas se ajusta à música). */
export const CENAS_DE_FOTO = ["foto", "dupla", "mosaico", "colagem", "grade", "faixa", "diagonal", "pilha", "tiras"] as const;
const ehCenaDeFoto = (c: Cena): c is Extract<Cena, { tipo: (typeof CENAS_DE_FOTO)[number] }> => (CENAS_DE_FOTO as readonly string[]).includes(c.tipo);

export type Cena =
  /**
   * mes/ano: o mês do evento (pela data do meio das fotos), para a régua do
   * ano; mesDe: onde a régua estava no capítulo anterior do mesmo ano.
   */
  | { tipo: "capitulo"; titulo: string; texto: string | null; quantidade: number; fotos: ItemRetro[]; duracao: number; mes: number | null; ano: number | null; mesDe: number | null }
  /** `frase`: o que o comitê escreveu para esta foto. */
  | { tipo: "foto"; item: ItemRetro; legenda: string | null; frase: string | null; duracao: number }
  | { tipo: "dupla"; itens: [ItemRetro, ItemRetro]; legenda: string | null; duracao: number }
  | { tipo: "mosaico"; itens: ItemRetro[]; legenda: string | null; duracao: number }
  /** Fotos impressas caindo sobre a mesa, uma a uma (4 ou 5). */
  | { tipo: "colagem"; itens: ItemRetro[]; legenda: string | null; duracao: number }
  /** Grade de 6 ou 9 que se revela em onda. */
  | { tipo: "grade"; itens: ItemRetro[]; legenda: string | null; duracao: number }
  /** Tira de filme passando de lado (4 a 6). */
  | { tipo: "faixa"; itens: ItemRetro[]; legenda: string | null; duracao: number }
  /** Duas fotos cortadas na diagonal, cada uma entrando do seu lado. */
  | { tipo: "diagonal"; itens: [ItemRetro, ItemRetro]; legenda: string | null; duracao: number }
  /** Pilha de fotos impressas: a de cima voa e mostra a de baixo. */
  | { tipo: "pilha"; itens: ItemRetro[]; legenda: string | null; duracao: number }
  /** Três faixas em pé, cada uma deslizando num sentido. */
  | { tipo: "tiras"; itens: ItemRetro[]; legenda: string | null; duracao: number }
  | { tipo: "video"; item: ItemRetro; legenda: string | null; frase: string | null; duracao: number }
  | { tipo: "numeros"; titulo: string; numeros: NumeroDaRetro[]; fotos: ItemRetro[]; duracao: number }
  | { tipo: "encerramento"; total: number; duracao: number };

export const SEGUNDOS_NUMEROS = 7.5;

/**
 * Como cada cena entra por cima da anterior. A mesma escolha no telão e no
 * vídeo: capítulo abre com cortina, números com um círculo, estrela com
 * clarão; as fotos alternam esmaecer, zoom e deslizar para o ritmo não cansar.
 */
export type Transicao = "esmaecer" | "cortina" | "circulo" | "deslizar" | "zoom" | "clarao";

export const SEGUNDOS_TRANSICAO: Record<Transicao, number> = { esmaecer: 0.9, cortina: 0.9, circulo: 1, deslizar: 0.85, zoom: 0.8, clarao: 0.7 };

const GIRO_DAS_FOTOS: Transicao[] = ["esmaecer", "zoom", "esmaecer", "deslizar", "esmaecer", "cortina"];
const GIRO_DAS_MONTAGENS: Transicao[] = ["deslizar", "zoom", "cortina", "esmaecer"];

export function transicaoDa(cena: Cena, indice: number): Transicao {
  switch (cena.tipo) {
    case "capitulo":
      return "cortina";
    case "numeros":
      return "circulo";
    case "encerramento":
    case "video":
      return "esmaecer";
    case "foto":
      return cena.item.favorita ? "clarao" : GIRO_DAS_FOTOS[indice % GIRO_DAS_FOTOS.length];
    case "dupla":
      return GIRO_DAS_FOTOS[indice % GIRO_DAS_FOTOS.length];
    default:
      return GIRO_DAS_MONTAGENS[indice % GIRO_DAS_MONTAGENS.length];
  }
}

/** Mês (0 a 11) e ano da data do meio das fotos, no fuso de Brasília. */
export function mesDoCapitulo(fotos: readonly ItemRetro[]): { mes: number; ano: number } | null {
  const datas = fotos.map((f) => f.data).filter((d) => d > 0).sort((a, b) => a - b);
  if (!datas.length) return null;
  const d = new Date(datas[Math.floor(datas.length / 2)] - 3 * 3600 * 1000);
  return { mes: d.getUTCMonth(), ano: d.getUTCFullYear() };
}

export const SEGUNDOS_ABERTURA = 4;
export const SEGUNDOS_CAPITULO = 3.5;
/** Vídeos longos são cortados: a retrospectiva é de momentos. */
export const MAX_SEGUNDOS_VIDEO = 20;

const FOTO = /^image\/(jpeg|png|webp|gif|avif)$/;
const HEIC = /^image\/(heic|heif)(-sequence)?$/;
const VIDEO = /^video\/(mp4|webm|quicktime)$/;

export function tipoDoArquivo(arquivo: Pick<File, "type" | "name">): TipoArquivo | null {
  const t = arquivo.type.toLowerCase();
  const n = arquivo.name.toLowerCase();
  if (n.startsWith(".")) return null;
  if (FOTO.test(t) || (!t && /\.(jpe?g|png|webp|gif|avif)$/.test(n))) return "foto";
  if (HEIC.test(t) || /\.(heic|heif)$/.test(n)) return "heic";
  if (VIDEO.test(t) || (!t && /\.(mp4|webm|mov|m4v)$/.test(n))) return "video";
  return null;
}

export function ehMusica(arquivo: Pick<File, "type" | "name">) {
  return /^audio\//.test(arquivo.type) || /\.(mp3|m4a|aac|wav|ogg|oga|flac)$/i.test(arquivo.name);
}

/** "Retro/Corrida de março/IMG_1.jpg" → "Corrida de março". Fotos soltas → "". */
export function capituloDoCaminho(caminho: string) {
  const partes = caminho.split("/").filter(Boolean);
  return partes.length > 2 ? partes[1].trim() : "";
}

/** Nome do capítulo sem o número que só serve para ordenar: "01 - Largada" → "Largada". */
export function tituloDoCapitulo(nome: string) {
  return nome.replace(/^\s*\d+\s*[-_.)–]?\s*/, "").trim() || nome;
}

const porNome = (a: string, b: string) => a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });

/**
 * Ordem: fotos soltas primeiro; depois os capítulos. Com uma ordem escolhida
 * pelo comitê, vale ela (capítulos fora dela vão para o fim). Senão: se todos
 * começam com número ("01 - …"), o número; senão, a data da primeira foto.
 * Dentro do capítulo: data e, empatando, nome.
 */
export function ordenarItens(itens: readonly ItemRetro[], ordemEscolhida?: readonly string[]) {
  const grupos = new Map<string, ItemRetro[]>();
  for (const i of itens) grupos.set(i.capitulo, [...(grupos.get(i.capitulo) ?? []), i]);
  for (const lista of grupos.values()) lista.sort((a, b) => a.data - b.data || porNome(a.nome, b.nome));
  const nomes = [...grupos.keys()].filter(Boolean);
  const numerados = nomes.length > 0 && nomes.every((n) => /^\s*\d/.test(n));
  const inicio = (n: string) => grupos.get(n)![0].data;
  nomes.sort((a, b) => (numerados ? porNome(a, b) : inicio(a) - inicio(b) || porNome(a, b)));
  if (ordemEscolhida?.length) {
    const lugar = (n: string) => {
      const i = ordemEscolhida.indexOf(n);
      return i < 0 ? ordemEscolhida.length : i;
    };
    nomes.sort((a, b) => lugar(a) - lugar(b));
  }
  return [...(grupos.get("") ?? []), ...nomes.flatMap((n) => grupos.get(n)!)];
}

const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/** "Março 2026" (no fuso de Brasília). */
export function rotuloDoMes(ms: number) {
  const d = new Date(ms - 3 * 3600 * 1000);
  return `${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Embaralha de um jeito repetível (a mesma pasta dá a mesma ordem na prévia e ao vivo). */
function embaralharLista<T>(lista: readonly T[], semente: number) {
  let s = semente >>> 0 || 1;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...lista];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * O ritmo das montagens: entre fotos sozinhas, de vez em quando uma
 * colagem, uma grade, um trio ou uma tira de filme. Sem fotos suficientes
 * seguidas (mesmo capítulo, sem vídeo nem estrela no meio), vira foto sozinha.
 */
const RITMO = ["foto", "colagem", "foto", "diagonal", "foto", "grade", "foto", "pilha", "foto", "mosaico", "foto", "tiras", "foto", "faixa"] as const;
type Montagem = Exclude<(typeof RITMO)[number], "foto">;
const QUANTAS: Record<Montagem, { min: number; max: number }> = {
  colagem: { min: 4, max: 5 },
  grade: { min: 6, max: 9 },
  mosaico: { min: 3, max: 3 },
  faixa: { min: 4, max: 6 },
  diagonal: { min: 2, max: 2 },
  pilha: { min: 3, max: 4 },
  tiras: { min: 3, max: 3 },
};
const DURACAO_DA_MONTAGEM: Record<Montagem, (s: number, n: number) => number> = {
  colagem: (s, n) => s + 0.9 * n,
  grade: (s, n) => s + 0.5 * n,
  faixa: (s) => s * 2,
  mosaico: (s) => s * 1.6,
  diagonal: (s) => s * 1.3,
  pilha: (s, n) => Math.max(s * 1.4, 1.6 * n + 1),
  tiras: (s) => s * 1.5,
};

/**
 * Monta as cenas, na ordem. Fotos ocultas ficam de fora; favoritas ficam
 * mais tempo e sempre sozinhas. Com música e "ajustar", o tempo das fotos
 * (não dos vídeos) é esticado ou encolhido para acabar junto com ela.
 */
export function montarCenas(
  todos: readonly ItemRetro[],
  opcoes: OpcoesRetro,
  duracaoMusica?: number | null,
  organizacao?: OrganizacaoRetro,
  numeros?: NumerosDaRetro | null,
): { cenas: Cena[]; total: number } {
  const ordenados = ordenarItens(
    todos.filter((i) => !i.oculta),
    organizacao?.capitulos?.map((c) => c.nome),
  );
  const doCapitulo = new Map((organizacao?.capitulos ?? []).map((c) => [c.nome, c]));
  const fraseDe = (i: ItemRetro) => organizacao?.frases?.[i.id]?.trim() || null;
  // Embaralhar mexe dentro de cada capítulo: os capítulos continuam na ordem.
  const itens = opcoes.embaralhar
    ? [...new Set(ordenados.map((i) => i.capitulo))].flatMap((c) =>
        embaralharLista(
          ordenados.filter((i) => i.capitulo === c),
          ordenados.length * 31 + c.length,
        ),
      )
    : ordenados;
  const temCapitulos = new Set(itens.map((i) => i.capitulo)).size > 1 || (itens[0]?.capitulo ?? "") !== "";
  const s = opcoes.segundos;
  const cenas: Cena[] = [];
  let mesAnterior = "";
  let passo = 0;
  // Régua do ano dos capítulos: onde ela parou no capítulo anterior.
  let reguaAnterior: { mes: number; ano: number } | null = null;
  const legendaDe = (i: ItemRetro) => {
    if (!opcoes.legendas || opcoes.embaralhar) return null;
    const mes = rotuloDoMes(i.data);
    if (mes === mesAnterior) return null;
    mesAnterior = mes;
    return mes;
  };
  // Foto com frase fica sozinha (a frase é dela).
  const livre = (i: ItemRetro | undefined, capitulo: string) => !!i && i.tipo === "foto" && !i.favorita && !fraseDe(i) && i.capitulo === capitulo;

  for (let k = 0; k < itens.length; ) {
    const i = itens[k];
    const anterior = itens[k - 1];
    if (temCapitulos && i.capitulo && (!anterior || anterior.capitulo !== i.capitulo)) {
      const fotosDoCapitulo = itens.filter((x) => x.capitulo === i.capitulo);
      const org = doCapitulo.get(i.capitulo);
      const texto = org?.texto?.trim() || null;
      // Com "embaralhar" a ordem não é a do tempo: a régua não faria sentido.
      const quando = opcoes.embaralhar ? null : mesDoCapitulo(fotosDoCapitulo.filter((x) => x.tipo === "foto"));
      const mesDe = quando && reguaAnterior && reguaAnterior.ano === quando.ano && reguaAnterior.mes <= quando.mes ? reguaAnterior.mes : null;
      if (quando) reguaAnterior = quando;
      cenas.push({
        tipo: "capitulo",
        titulo: org?.titulo?.trim() || tituloDoCapitulo(i.capitulo),
        texto,
        quantidade: fotosDoCapitulo.length,
        fotos: fotosDoCapitulo.filter((x) => x.tipo === "foto").slice(0, 3),
        // Com frase, o cartão do evento fica um pouco mais para dar tempo de ler.
        duracao: texto ? SEGUNDOS_CAPITULO + 1.5 : SEGUNDOS_CAPITULO,
        mes: quando?.mes ?? null,
        ano: quando?.ano ?? null,
        mesDe,
      });
      mesAnterior = "";
    }
    if (i.tipo === "video") {
      // Vídeo não tem a data em que foi gravado (só a do arquivo): não puxa legenda.
      cenas.push({ tipo: "video", item: i, legenda: null, frase: fraseDe(i), duracao: Math.min(MAX_SEGUNDOS_VIDEO, Math.max(2, i.duracao ?? s)) });
      k += 1;
      continue;
    }
    // Montagem da vez no ritmo, se houver fotos comuns seguidas suficientes.
    const vez = opcoes.montagens ? RITMO[passo % RITMO.length] : "foto";
    passo += 1;
    if (vez !== "foto") {
      const { min, max } = QUANTAS[vez];
      let n = 0;
      while (n < max && livre(itens[k + n], i.capitulo)) n++;
      // Grade: 6 ou 9 (fecha as linhas de 3).
      if (vez === "grade") n = n >= 9 ? 9 : n >= 6 ? 6 : 0;
      // Diagonal corta as fotos ao meio: só com fotos deitadas.
      if (vez === "diagonal" && itens.slice(k, k + n).some((x) => x.retrato)) n = 0;
      if (n >= min) {
        const grupo = itens.slice(k, k + n);
        const duracao = Math.round(DURACAO_DA_MONTAGEM[vez](s, n) * 10) / 10;
        const legenda = legendaDe(i);
        if (vez === "diagonal") cenas.push({ tipo: "diagonal", itens: [grupo[0], grupo[1]], legenda, duracao });
        else cenas.push({ tipo: vez, itens: grupo, legenda, duracao });
        k += n;
        continue;
      }
    }
    // Duas fotos em pé seguidas viram uma dupla, lado a lado.
    const prox = itens[k + 1];
    if (i.retrato && livre(i, i.capitulo) && livre(prox, i.capitulo) && prox!.retrato) {
      cenas.push({ tipo: "dupla", itens: [i, prox!], legenda: legendaDe(i), duracao: s * 1.3 });
      k += 2;
      continue;
    }
    const frase = fraseDe(i);
    // Foto com frase fica um pouco mais na tela (dá para ler).
    cenas.push({ tipo: "foto", item: i, legenda: legendaDe(i), frase, duracao: i.favorita || frase ? s * 1.6 : s });
    k += 1;
  }
  const cenaDeNumeros = numeros && opcoes.numeros !== "nao" && itens.length > 0 ? montarCenaDeNumeros(numeros, itens, cenas) : null;
  if (cenaDeNumeros) cenas.push(cenaDeNumeros);
  if (!opcoes.repetir && itens.length > 0) cenas.push({ tipo: "encerramento", total: itens.length, duracao: 0 });

  // Ajuste à música: só as cenas de foto mudam (vídeo tem o tempo dele).
  if (opcoes.ajustarMusica && duracaoMusica && duracaoMusica > 0) {
    const fixo = SEGUNDOS_ABERTURA + cenas.reduce((t, c) => t + (c.tipo === "video" || c.tipo === "capitulo" || c.tipo === "numeros" ? c.duracao : 0), 0);
    const variavel = cenas.reduce((t, c) => t + (ehCenaDeFoto(c) ? c.duracao : 0), 0);
    if (variavel > 0) {
      const fator = Math.max(0.4, (duracaoMusica - fixo) / variavel);
      for (const c of cenas) {
        if (ehCenaDeFoto(c)) c.duracao = Math.min(30, Math.max(1.5, Math.round(c.duracao * fator * 10) / 10));
      }
    }
  }
  const total = SEGUNDOS_ABERTURA + cenas.reduce((t, c) => t + c.duracao, 0);
  return { cenas, total };
}

/**
 * Os números do portal mais os da própria retrospectiva: quantos eventos
 * (capítulos) e quantos momentos (fotos e vídeos). Zeros ficam de fora; no
 * máximo 6, na ordem de importância.
 */
function montarCenaDeNumeros(numeros: NumerosDaRetro, itens: readonly ItemRetro[], cenas: readonly Cena[]): Extract<Cena, { tipo: "numeros" }> | null {
  const capitulos = cenas.filter((c) => c.tipo === "capitulo").length;
  const lista: NumeroDaRetro[] = [
    ...numeros.itens,
    ...(capitulos >= 2 ? [{ rotulo: capitulos === 1 ? "evento" : "eventos", valor: capitulos }] : []),
    { rotulo: itens.length === 1 ? "momento registrado" : "momentos registrados", valor: itens.length },
  ].filter((n) => Number.isFinite(n.valor) && n.valor > 0);
  if (lista.length < 2) return null;
  return { tipo: "numeros", titulo: numeros.titulo, numeros: lista.slice(0, 6), fotos: itens.filter((i) => i.tipo === "foto").slice(0, 24), duracao: SEGUNDOS_NUMEROS };
}

/** Valor de 0 até o final, freando no fim (os contadores da cena de números). */
export function contagem(valor: number, p: number) {
  const q = Math.min(1, Math.max(0, p));
  return valor * (1 - Math.pow(1 - q, 3));
}

/** "3 min 20 s", "45 s". */
export function duracaoLegivel(segundos: number) {
  const s = Math.round(segundos);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}

/** Lado maior da foto preparada: o tamanho do telão (Full HD). Mais que isso só pesa. */
export const LADO_MAXIMO_FOTO = 1920;

export function tamanhoReduzido(largura: number, altura: number, lado = LADO_MAXIMO_FOTO) {
  const f = Math.min(1, lado / Math.max(largura, altura));
  return { largura: Math.round(largura * f), altura: Math.round(altura * f) };
}
