/**
 * Reunião de resultados: o que vai em cada slide, calculado a partir dos dados
 * do portal. Mesmas regras do ranking publicado (pontos definem a posição,
 * empates dividem a colocação, só treinos únicos contam).
 *
 * Tudo aqui é puro: a tela carrega os dados e chama estas funções.
 */
import { ehPadrao, validarConfigSorteio, type ConfigSorteio } from "@/lib/sorteio";
import { aplicarOrdem } from "@/lib/ordemDosSlides";
import { textoSemMarcas } from "@/lib/textoRico";
import { calcularResultadosRanking } from "@/lib/rankingPeriods";
import { idDoAtleta, valeNoPeriodo, type AtletaNaModalidade } from "@/lib/modalidade";
import { calcularPosicoesRanking, montarPodio, type DegrauDoPodio } from "@/lib/rankingPosition";
import type { AtividadeConsolidada, RegrasDeTreino } from "@/lib/activityConsolidation";
import { formatKmTotal, formatNumero, formatPontos, plural } from "@/lib/format";
import { modalidadeLabel } from "@/lib/labels";
import { opcoesDaEnquete } from "@/lib/enquete";
import { OPCOES_PADRAO, type NumerosDaRetro, type OpcoesRetro, type OrganizacaoRetro } from "@/lib/retrospectiva";
import { novoPremio, pesosNormalizados, rotuloDoCriterio, textoDoValor, validarDetalhes, validarPremio, type DetalheDoPodio, type PremioPersonalizado, type ResultadoPremio } from "@/lib/premiacaoPersonalizada";
import type { AtletaDoc, EventoDoc, HistoricoMensalDoc, HistoricoPontoDoc, Modalidade, RegraPontuacaoDoc } from "@/lib/types";
import {
  FUNDO_PADRAO,
  imagensDoElemento,
  novoElemento,
  resolverElementos,
  validarElementos,
  validarFundo,
  validarOrdem,
  type ElementoResolvido,
  type ElementoSlide,
  type FundoPersonalizado,
  type PessoaDoSlide,
} from "@/lib/slidePersonalizado";
import type { AnaliseNoSlide } from "@/lib/analises/noSlide";
import { desafiosParaOSlide, type DesafioNoSlide } from "@/lib/desafiosNoSlide";
import { problemasDeDesign, type ProblemaDeDesign } from "@/lib/ideiasDeDesign";
import type { DesafioDoc } from "@/lib/desafios";

// ---------- configuração salva da reunião ----------

export type TipoSecao =
  | "capa"
  | "presenca"
  | "novos"
  | "aniversariantes"
  | "regras"
  | "resultados"
  | "destaques"
  | "premiacao"
  | "agenda"
  /** Novidade: como funcionam os desafios e os que vêm aí, com os pontos. */
  | "desafios"
  | "app"
  | "sorteio"
  | "obrigado"
  | "contagem"
  | "livre"
  /** Premiação com critérios e pesos do comitê (id da seção = id do prêmio em `premios`). */
  | "premio";

export interface SecaoReuniao {
  id: string;
  tipo: TipoSecao;
  ativo: boolean;
  /**
   * Resultados, destaques e premiação: de qual período são os números. Sem
   * valor, o da reunião; "ano", do começo do ano até o fim do período da
   * reunião (ex.: reunião do 3º trimestre com os destaques do ano).
   */
  periodo?: PeriodoDaSecao;
  /** Destaques: quais categorias entram (ids de CATEGORIAS_DESTAQUE). Sem valor, as padrão. */
  destaques?: string[];
  /** Destaques: como os cartões aparecem ao apresentar. */
  revelar?: RevelarDestaques;
  /** Premiação: o que aparece no pódio além dos pontos (sem valor, treinos e km). */
  detalhesPodio?: { criterio: boolean; dados: DetalheDoPodio[] };
  /** Sorteio: quem concorre, quantos saem, separado por sexo ou equipe. Sem valor, o padrão. */
  sorteio?: ConfigSorteio;
}

/**
 * Destaques ao vivo: todos de uma vez; um cartão por clique; ou as
 * categorias primeiro (com "?") e, a cada clique, quem ganhou e os números.
 */
export type RevelarDestaques = "junto" | "um" | "suspense";
export const MODOS_REVELAR_DESTAQUES: { id: RevelarDestaques; nome: string; dica: string }[] = [
  { id: "junto", nome: "Todos juntos", dica: "Os cartões aparecem de uma vez." },
  { id: "um", nome: "Um por clique", dica: "Cada clique mostra o próximo cartão." },
  { id: "suspense", nome: "Suspense", dica: "Primeiro as categorias; cada clique revela quem ganhou e os números." },
];

export type PeriodoDaSecao = "reuniao" | "ano";
/** Nome das seções do ano no roteiro e título do slide de destaques do ano. */
export const TITULO_DO_ANO = { resultados: "Resultados do ano", destaques: "Destaques do ano", premiacao: "Premiação do ano" } as const;
/** Seções que podem se repetir no roteiro, cada uma com seu período. */
export const SECOES_COM_PERIODO: readonly TipoSecao[] = ["resultados", "destaques", "premiacao"];

/** Slide escrito pelo comitê: divisória (título grande) ou conteúdo (texto e/ou imagem). */
export interface SlideLivre {
  id: string;
  /**
   * "fala" (Com a palavra): chama quem vai falar ao vivo. Foto, nome (título),
   * cargo (linha de cima) e uma linha de apoio opcional (texto), como
   * "Participou do programa de 2021 a 2024".
   * "retrospectiva": fotos de uma pasta do computador, escolhidas na hora de
   * apresentar e nunca enviadas ao portal; título e subtítulo abrem o slide.
   */
  layout: "divisoria" | "conteudo" | "enquete" | "fala" | "retrospectiva" | "personalizado";
  titulo: string;
  /** Linha de cima, colorida, nas divisórias ("Fala da"). */
  sobretitulo: string;
  texto: string;
  imagemId: string | null;
  /** Formatação escolhida pelo comitê (fonte, cores, fundo…). Ausente = visual padrão. */
  estilo?: Partial<EstiloLivre>;
  /** Enquete: a pesquisa criada quando a votação foi aberta. */
  pesquisaId?: string | null;
  /** Retrospectiva: segundos de cada foto. */
  segundos?: number;
  /** Retrospectiva: repetir, embaralhar, legenda do mês e ajustar à música; a ordem e os textos dos eventos e as frases nas fotos. */
  retro?: Partial<Omit<OpcoesRetro, "segundos">> & OrganizacaoRetro;
  /** Personalizado: o que está no slide, de trás para a frente. */
  elementos?: ElementoSlide[];
  /** Personalizado: fundo (moldura do tema, cor ou imagem). */
  fundo?: FundoPersonalizado;
  /** Personalizado: ordem em que os elementos animados entram. */
  ordemEntrada?: string[];
}

/** Imagens que um slide escrito usa (a do slide, as do personalizado e o fundo). */
export function imagensDoLivre(l: Pick<SlideLivre, "imagemId" | "elementos" | "fundo">): string[] {
  const ids = [l.imagemId, l.fundo?.tipo === "imagem" ? l.fundo.imagemId : null, ...(l.elementos ?? []).flatMap(imagensDoElemento)];
  return [...new Set(ids.filter((x): x is string => !!x))];
}

// ---------- formatação dos slides livres ----------

export type FonteSlide = "barlow" | "condensada" | "montserrat" | "dmsans" | "segoe" | "serifada";
export type FundoLivre = "conteudo" | "claro" | "divisoria" | "resultados" | "premiacao" | "agenda" | "cor";

export interface EstiloLivre {
  fonte: FonteSlide;
  /** Escala do texto sobre o tamanho automático. */
  tamanho: "auto" | "p" | "m" | "g" | "gg";
  /** null = cor padrão do layout (ajusta sozinha a fundos escuros). */
  corTitulo: string | null;
  corTexto: string | null;
  /** Linha de cima das divisórias, borda e número dos itens. */
  corDestaque: string | null;
  alinhamento: "esquerda" | "centro";
  lista: "numerada" | "marcadores" | "paragrafo";
  fundo: FundoLivre;
  corFundo: string;
  imagemLado: "direita" | "esquerda";
}

export const FONTES_SLIDE: Record<FonteSlide, { nome: string; familia: string }> = {
  barlow: { nome: "Padrão", familia: "'Barlow', 'Helvetica Neue', Arial, sans-serif" },
  condensada: { nome: "Condensada", familia: "'Barlow Condensed', 'Barlow', Arial, sans-serif" },
  montserrat: { nome: "Montserrat", familia: "'Montserrat', 'Helvetica Neue', Arial, sans-serif" },
  dmsans: { nome: "DM Sans", familia: "'DM Sans', 'Helvetica Neue', Arial, sans-serif" },
  // Segoe UI é a fonte do Windows (não pode ser embutida): fora do Windows, cai numa parecida.
  segoe: { nome: "Segoe UI", familia: "'Segoe UI', 'Segoe UI Variable', 'Selawik', 'DM Sans', system-ui, sans-serif" },
  serifada: { nome: "Serifada", familia: "'Merriweather', Georgia, serif" },
};

export const ESCALA_TAMANHO: Record<EstiloLivre["tamanho"], number> = { auto: 1, p: 0.8, m: 1, g: 1.2, gg: 1.4 };

const HEX = /^#[0-9a-f]{6}$/i;

/** Formatação completa do slide livre: o que o comitê escolheu sobre o padrão do layout. */
export function estiloDoLivre(l: Pick<SlideLivre, "layout" | "estilo">): EstiloLivre {
  const e = l.estilo ?? {};
  const cor = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : null);
  const um = <T extends string>(v: unknown, opcoes: readonly T[], padrao: T): T => (opcoes.includes(v as T) ? (v as T) : padrao);
  const divisoria = l.layout === "divisoria";
  return {
    fonte: um(e.fonte, ["barlow", "condensada", "montserrat", "dmsans", "segoe", "serifada"] as const, "barlow"),
    tamanho: um(e.tamanho, ["auto", "p", "m", "g", "gg"] as const, "auto"),
    corTitulo: cor(e.corTitulo),
    corTexto: cor(e.corTexto),
    corDestaque: cor(e.corDestaque),
    alinhamento: um(e.alinhamento, ["esquerda", "centro"] as const, divisoria ? "centro" : "esquerda"),
    lista: um(e.lista, ["numerada", "marcadores", "paragrafo"] as const, "numerada"),
    fundo: um(e.fundo, ["conteudo", "claro", "divisoria", "resultados", "premiacao", "agenda", "cor"] as const, divisoria ? "divisoria" : "conteudo"),
    corFundo: cor(e.corFundo) ?? "#0b2c5f",
    imagemLado: um(e.imagemLado, ["direita", "esquerda"] as const, "direita"),
  };
}

/** Só o que difere do padrão (para salvar pouco e voltar ao padrão quando tudo é desfeito). */
export function estiloSalvo(layout: SlideLivre["layout"], estilo: Partial<EstiloLivre> | undefined): Partial<EstiloLivre> | undefined {
  if (!estilo) return undefined;
  const padrao = estiloDoLivre({ layout });
  const completo = estiloDoLivre({ layout, estilo });
  const out: Partial<EstiloLivre> = {};
  for (const k of Object.keys(completo) as (keyof EstiloLivre)[]) {
    if (completo[k] !== padrao[k]) (out as Record<string, unknown>)[k] = completo[k];
  }
  if (completo.fundo === "cor") out.corFundo = completo.corFundo;
  else delete out.corFundo;
  return Object.keys(out).length ? out : undefined;
}

/** "varrer": uma faixa diagonal (lime e laranja) atravessa e revela o slide seguinte. */
export type TransicaoSlide = "nenhuma" | "esmaecer" | "deslizar" | "zoom" | "varrer";

/** Visual da apresentação inteira: o original (fundos ilustrados) ou o esportivo (layout editorial, movimento). */
export type EstiloApresentacao = "classico" | "esportivo";

export interface TemaReuniao {
  estilo: EstiloApresentacao;
  /** Fonte dos slides no estilo Clássico (o Esportivo tem a tipografia dele). */
  fonte: FonteSlide;
  transicao: TransicaoSlide;
  /** Os elementos de cada slide entram um a um. */
  animacoes: boolean;
  /** No pódio, cada clique revela um lugar: 3º, 2º e por fim o 1º. */
  revelarPodio: boolean;
  /** Velocidade das animações e transições. */
  velocidade: VelocidadeAnimacao;
  /** Esportivo: número grande (01, 02…) nas divisórias. Desligado por padrão. */
  numerarDivisorias: boolean;
}

export type VelocidadeAnimacao = "lenta" | "normal" | "rapida";
/** Multiplica a duração das animações: lenta demora mais, rápida menos. */
export const FATOR_VELOCIDADE: Record<VelocidadeAnimacao, number> = { lenta: 1.7, normal: 1, rapida: 0.55 };

export function temaDaReuniao(tema: Partial<TemaReuniao> | undefined): TemaReuniao {
  const t = tema ?? {};
  return {
    estilo: t.estilo === "esportivo" ? "esportivo" : "classico",
    fonte: (["barlow", "condensada", "montserrat", "dmsans", "segoe", "serifada"] as const).includes(t.fonte as FonteSlide) ? (t.fonte as FonteSlide) : "barlow",
    transicao: (["nenhuma", "esmaecer", "deslizar", "zoom", "varrer"] as const).includes(t.transicao as TransicaoSlide) ? (t.transicao as TransicaoSlide) : "esmaecer",
    animacoes: t.animacoes !== false,
    revelarPodio: t.revelarPodio !== false,
    velocidade: (["lenta", "normal", "rapida"] as const).includes(t.velocidade as VelocidadeAnimacao) ? (t.velocidade as VelocidadeAnimacao) : "normal",
    numerarDivisorias: t.numerarDivisorias === true,
  };
}

/** Quantos cliques um slide tem antes de passar para o próximo (pódio revelado aos poucos). */
export function passosDoSlide(slide: SlideDef | undefined, tema: TemaReuniao) {
  return passosProprios(slide, tema) + (slide?.extras?.passos ?? 0);
}

/** Cliques do desenho do slide (sem os elementos acrescentados por cima). */
export function passosProprios(slide: SlideDef | undefined, tema: TemaReuniao) {
  // Personalizado: os cliques são os que o comitê escolheu em cada elemento.
  if (slide?.tipo === "personalizado") return slide.passos;
  // Destaques têm o modo na própria seção (independe do "revelar o pódio").
  if (slide?.tipo === "destaques") return slide.revelar && slide.revelar !== "junto" ? slide.itens.length : 0;
  if (!tema.revelarPodio) return 0;
  if (slide?.tipo === "podio") return slide.podio.length;
  if (slide?.tipo === "premio") return slide.colocados.length;
  return 0;
}

/** Fundo escuro pede texto claro: luminância relativa abaixo de ~0,35. */
export function fundoEscuro(hex: string) {
  if (!HEX.test(hex)) return false;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.35;
}

export interface ReuniaoResultadosDoc {
  id: string;
  titulo: string;
  /** Período dos números (normalmente um trimestre do calendário). */
  periodo: { nome: string; inicio: string; fim: string };
  /** Reunião da agenda (QR de presença). */
  eventoId: string | null;
  secoes: SecaoReuniao[];
  livres: SlideLivre[];
  /** Premiações com critérios do comitê ("Atleta do ano"), cada uma ligada a uma seção do roteiro. */
  premios?: PremioPersonalizado[];
  /** Ajustes manuais na lista de novos atletas. */
  novosIncluir: string[];
  novosExcluir: string[];
  /**
   * Quem o comitê tirou desta apresentação (pódio, classificação, destaques,
   * premiações, novos e aniversariantes). O próximo sobe; os totais das
   * equipes continuam contando os treinos dessas pessoas.
   */
  excluidos?: string[];
  /** Enquadramento das fotos nesta apresentação, por atleta (ajustado no editor). */
  enquadramentos?: Record<string, Enquadramento>;
  /**
   * Números fechados: os cálculos usam só os lançamentos até este instante
   * (ISO). O que entrar ou for estornado depois não muda os slides até o
   * comitê atualizar. Sem valor, os números são ao vivo.
   */
  numerosAte?: string | null;
  numerosFechadosPorNome?: string | null;
  /** Anotações do apresentador por seção (aparecem só na tela do apresentador). */
  notas?: Record<string, string>;
  /** Aparência da apresentação inteira: fonte, transição e animações. */
  tema?: Partial<TemaReuniao>;
  /** Textos trocados nos slides automáticos (chave de TEXTOS_PADRAO → texto). */
  textos?: Record<string, string>;
  /** Minutos planejados por seção do roteiro (id da seção → minutos). */
  tempos?: Record<string, number>;
  /** Contagem regressiva antes de começar. */
  contagem?: { minutos: number };
  /** Camada livre dos slides prontos (chave do slide → elementos e partes escondidas). */
  camadas?: Record<string, CamadaDoSlide>;
  /**
   * Ordem própria dos slides (chaves), quando o comitê muda um slide de lugar
   * sozinho, fora do bloco da seção. Vazio: os slides seguem as seções.
   */
  ordemDosSlides?: string[];
  /** Slides escondidos um a um (chaves): continuam no editor, mas não vão ao telão, ao PDF nem ao PowerPoint. */
  slidesOcultos?: string[];
  atualizadoEm?: string | null;
  atualizadoPorNome?: string | null;
}

export const TITULO_SECAO: Record<Exclude<TipoSecao, "livre">, { titulo: string; dica: string }> = {
  capa: { titulo: "Capa", dica: "Resultados do ano e o período" },
  presenca: { titulo: "Registre sua presença", dica: "QR code da reunião, ao vivo" },
  novos: { titulo: "Boas-vindas aos novos atletas", dica: "Quem entrou nas equipes no período" },
  aniversariantes: { titulo: "Aniversariantes", dica: "Quem fez aniversário no período (só aparece se houver)" },
  regras: { titulo: "Regras de pontuação", dica: "Critérios cadastrados e períodos de apuração" },
  resultados: { titulo: "Resultados totais", dica: "Atletas, treinos, pontos e km, com o período anterior" },
  destaques: { titulo: "Destaques do período", dica: "Quem mais evoluiu, maior sequência, mais km, treino mais longo e desafios" },
  premiacao: { titulo: "Premiação", dica: "Pódio e classificação de cada equipe" },
  agenda: { titulo: "Agenda", dica: "Programação de eventos do ano" },
  app: { titulo: "Aplicativo", dica: "QR code para instalar o app" },
  desafios: { titulo: "Desafios", dica: "Novidade: como funcionam e os desafios que vêm aí, com os pontos" },
  sorteio: { titulo: "Sorteio", dica: "Sorteio ao vivo entre quem registrou presença" },
  obrigado: { titulo: "Obrigado", dica: "Encerramento" },
  contagem: { titulo: "Contagem regressiva", dica: "“Começamos em 5:00” no telão, com o QR de presença" },
  premio: { titulo: "Premiação com critérios", dica: "Pódio pela nota dos critérios e pesos do comitê" },
};

/** Textos fixos dos slides automáticos que o comitê pode trocar. */
export const TEXTOS_PADRAO = {
  "capa.titulo": "Resultados",
  "presenca.linha1": "Registre sua",
  "presenca.linha2": "Presença",
  "novos.sobretitulo": "Boas-vindas",
  "novos.titulo": "Novos Atletas",
  "novos.cabecalho": "Novos atletas",
  "aniversariantes.titulo": "Aniversariantes",
  "regras.titulo": "Regras do programa",
  "resultados.sobretitulo": "Resultados",
  "resultados.titulo": "Resultados totais",
  "destaques.titulo": "Destaques do período",
  "premiacao.sobretitulo": "Premiação",
  "premiacao.podio": "Time de",
  "agenda.sobretitulo": "Agenda",
  "agenda.titulo": "Programação",
  "desafios.sobretitulo": "Novidade",
  "desafios.titulo": "Desafios",
  "desafios.chamada": "Metas com prazo que valem medalha e pontos no ranking",
  "desafios.passo1": "O comitê lança",
  "desafios.passo1texto": "Cada desafio tem meta, prazo e pontos. Chega um aviso no app.",
  "desafios.passo2": "Você treina",
  "desafios.passo2texto": "Treinos e provas lançados contam sozinhos. O app mostra quanto falta.",
  "desafios.passo3": "Completou, ganhou",
  "desafios.passo3texto": "A medalha aparece na hora e os pontos entram no ranking.",
  "desafios.lista": "Vêm aí",
  "desafios.vazio": "Os primeiros desafios saem em breve. Fique de olho no app!",
  "app.linha1": "Aplicativo",
  "app.linha2": "Atletas Energisa",
  "sorteio.titulo": "Sorteio",
  "obrigado.linha1": "Obrigado!",
  "obrigado.linha2": "BORA TREINAR!",
  "contagem.linha1": "Começamos em",
  "capa.sobretitulo": "Reunião do comitê",
  "contagem.fim": "Vamos começar!",
  "contagem.qr1": "Já chegou?",
  "contagem.qr2": "Registre sua presença",
  "aniversariantes.sobretitulo": "Parabéns",
  "regras.criterios": "Regras para pontuação",
  "regras.periodos": "Períodos de apuração",
  "resultados.total": "No período",
  "destaques.misterio": "Quem será?",
  "destaques.desafios": "Desafios do comitê",
  "app.sobretitulo": "Instale no celular",
  "sorteio.misterio": "Quem será?",
  "sorteio.parabens": "Parabéns!",
  "sorteio.regra": "Só concorre quem registrou presença nesta reunião.",
  "premio.criterios": "Como a nota é calculada",
  // Nome de cada cartão de destaque (por categoria). Vazio: o nome automático.
  "destaque.evolucao": "Quem mais evoluiu",
  "destaque.sequencia": "Maior sequência",
  "destaque.km": "Mais km",
  "destaque.longo": "Treino mais longo",
  "destaque.mais-treinos": "Mais treinos",
  "destaque.constancia": "Mais constante",
  "destaque.provas": "Mais provas",
  "destaque.estreante": "Estreante do período",
} as const;
export type ChaveTexto = keyof typeof TEXTOS_PADRAO;

/** Onde o estilo Esportivo diz diferente do Clássico. */
const TEXTOS_ESPORTIVO: Partial<Record<ChaveTexto, string>> = {
  "regras.criterios": "Como se pontua",
};

/** Campo de texto do editor; `so` quando o texto só existe em um dos estilos. */
export interface CampoDeTexto {
  chave: ChaveTexto;
  rotulo: string;
  so?: "classico" | "esportivo";
}

/** Campos de texto editáveis de cada seção, na ordem em que aparecem. */
export const CAMPOS_DE_TEXTO: Partial<Record<TipoSecao, CampoDeTexto[]>> = {
  capa: [
    { chave: "capa.sobretitulo", rotulo: "Linha acima do título", so: "esportivo" },
    { chave: "capa.titulo", rotulo: "Título" },
  ],
  presenca: [
    { chave: "presenca.linha1", rotulo: "Linha de cima" },
    { chave: "presenca.linha2", rotulo: "Linha de baixo" },
  ],
  novos: [
    { chave: "novos.sobretitulo", rotulo: "Abertura, linha de cima" },
    { chave: "novos.titulo", rotulo: "Abertura, título" },
    { chave: "novos.cabecalho", rotulo: "Título dos cartões" },
  ],
  aniversariantes: [
    { chave: "aniversariantes.sobretitulo", rotulo: "Linha acima do título", so: "esportivo" },
    { chave: "aniversariantes.titulo", rotulo: "Título" },
  ],
  regras: [
    { chave: "regras.titulo", rotulo: "Título" },
    { chave: "regras.criterios", rotulo: "Título dos critérios" },
    { chave: "regras.periodos", rotulo: "Título dos períodos" },
  ],
  resultados: [
    { chave: "resultados.sobretitulo", rotulo: "Abertura, linha de cima" },
    { chave: "resultados.titulo", rotulo: "Título dos números" },
    { chave: "resultados.total", rotulo: "Faixa do total", so: "classico" },
  ],
  destaques: [
    { chave: "destaques.titulo", rotulo: "Título" },
    { chave: "destaques.desafios", rotulo: "Faixa dos desafios" },
    { chave: "destaques.misterio", rotulo: "Cartão ainda escondido" },
  ],
  premiacao: [
    { chave: "premiacao.sobretitulo", rotulo: "Abertura, linha de cima" },
    { chave: "premiacao.podio", rotulo: "Pódio, linha de cima" },
  ],
  agenda: [
    { chave: "agenda.sobretitulo", rotulo: "Abertura, linha de cima" },
    { chave: "agenda.titulo", rotulo: "Título da programação" },
  ],
  desafios: [
    { chave: "desafios.sobretitulo", rotulo: "Linha acima do título" },
    { chave: "desafios.titulo", rotulo: "Título (o ano vem depois)" },
    { chave: "desafios.chamada", rotulo: "Frase abaixo do título" },
    { chave: "desafios.passo1", rotulo: "Passo 1" },
    { chave: "desafios.passo1texto", rotulo: "Passo 1, explicação" },
    { chave: "desafios.passo2", rotulo: "Passo 2" },
    { chave: "desafios.passo2texto", rotulo: "Passo 2, explicação" },
    { chave: "desafios.passo3", rotulo: "Passo 3" },
    { chave: "desafios.passo3texto", rotulo: "Passo 3, explicação" },
    { chave: "desafios.lista", rotulo: "Título da lista de desafios" },
    { chave: "desafios.vazio", rotulo: "Sem desafios cadastrados" },
  ],
  app: [
    { chave: "app.sobretitulo", rotulo: "Linha acima do título", so: "esportivo" },
    { chave: "app.linha1", rotulo: "Linha de cima" },
    { chave: "app.linha2", rotulo: "Linha de baixo" },
  ],
  sorteio: [
    { chave: "sorteio.titulo", rotulo: "Título" },
    { chave: "sorteio.misterio", rotulo: "Antes de sortear" },
    { chave: "sorteio.regra", rotulo: "Aviso de quem concorre" },
    { chave: "sorteio.parabens", rotulo: "Ao revelar o ganhador" },
  ],
  obrigado: [
    { chave: "obrigado.linha1", rotulo: "Linha de cima" },
    { chave: "obrigado.linha2", rotulo: "Linha de baixo" },
  ],
  contagem: [
    { chave: "contagem.linha1", rotulo: "Texto acima do relógio" },
    { chave: "contagem.fim", rotulo: "Quando o tempo acaba" },
    { chave: "contagem.qr1", rotulo: "Ao lado do QR, linha de cima" },
    { chave: "contagem.qr2", rotulo: "Ao lado do QR, linha de baixo" },
  ],
  premio: [{ chave: "premio.criterios", rotulo: "Título da nota (vale para todas as premiações)" }],
};

/** Os campos que existem no estilo escolhido. */
export function camposDeTexto(tipo: TipoSecao, estilo: "classico" | "esportivo"): CampoDeTexto[] {
  return (CAMPOS_DE_TEXTO[tipo] ?? []).filter((c) => !c.so || c.so === estilo);
}

/** O texto padrão de um campo no estilo escolhido. */
export function textoPadrao(chave: ChaveTexto, esportivo = false) {
  return (esportivo && TEXTOS_ESPORTIVO[chave]) || TEXTOS_PADRAO[chave];
}

/** Nome trocado de um cartão de destaque, ou nada (fica o automático). */
export function nomeDoDestaque(textos: Record<string, string> | undefined, idDoDestaque: string) {
  const chave = `destaque.${categoriaDoDestaque(idDoDestaque)}`;
  return chave in TEXTOS_PADRAO ? textos?.[chave]?.trim() || undefined : undefined;
}

/** Texto do slide: o que o comitê escreveu ou o padrão. */
export function textoDoSlide(textos: Record<string, string> | undefined, chave: ChaveTexto, esportivo = false) {
  const t = textos?.[chave]?.trim();
  return t ? t : textoPadrao(chave, esportivo);
}

/**
 * Nova reunião a partir de outra: mesmo roteiro, slides escritos, textos,
 * aparência, tempos e anotações. Período, reunião da agenda e ajustes de
 * novos atletas recomeçam (são de cada reunião).
 */
export function duplicarReuniao(
  origem: Omit<ReuniaoResultadosDoc, "id" | "atualizadoEm" | "atualizadoPorNome"> & Partial<Pick<ReuniaoResultadosDoc, "id" | "atualizadoEm" | "atualizadoPorNome">>,
  periodo: { nome: string; inicio: string; fim: string },
  eventoId: string | null,
): Omit<ReuniaoResultadosDoc, "id"> {
  // Ids novos para os slides livres: a cópia é independente da original.
  const mapa = new Map(origem.livres.map((l) => [l.id, novoId("l")]));
  const mapaPremios = new Map((origem.premios ?? []).map((p) => [p.id, novoId("p")]));
  const novoIdSecao = (s: SecaoReuniao) =>
    s.tipo === "livre" ? (mapa.get(s.id) ?? novoId("l")) : s.tipo === "premio" ? (mapaPremios.get(s.id) ?? novoId("p")) : novoId("s");
  const secoes = origem.secoes.map((s) => ({ ...s, id: novoIdSecao(s) }));
  const deParaSecao = new Map(origem.secoes.map((s, i) => [s.id, secoes[i].id]));
  const remapear = <T,>(r: Record<string, T> | undefined) =>
    Object.fromEntries(Object.entries(r ?? {}).flatMap(([k, v]) => (deParaSecao.has(k) ? [[deParaSecao.get(k)!, v]] : [])));
  return {
    titulo: `Reunião de resultados · ${periodo.nome}`,
    periodo,
    eventoId,
    secoes,
    livres: origem.livres.map((l) => ({ ...l, id: mapa.get(l.id)! })),
    premios: (origem.premios ?? []).map((p) => ({ ...p, id: mapaPremios.get(p.id)! })),
    novosIncluir: [],
    novosExcluir: [],
    tema: origem.tema,
    textos: origem.textos,
    tempos: remapear(origem.tempos),
    contagem: origem.contagem,
    notas: remapear(origem.notas),
    // A foto de cada atleta é a mesma na próxima reunião: o enquadramento vai junto.
    ...(origem.enquadramentos ? { enquadramentos: origem.enquadramentos } : {}),
    // A ordem própria dos slides também usa as chaves (que começam pelo id da seção).
    ordemDosSlides: (origem.ordemDosSlides ?? []).flatMap((chave) => {
      const secao = origem.secoes.find((s) => chave === s.id || chave.startsWith(`${s.id}-`));
      return secao ? [`${deParaSecao.get(secao.id)}${chave.slice(secao.id.length)}`] : [];
    }),
    slidesOcultos: (origem.slidesOcultos ?? []).flatMap((chave) => {
      const secao = origem.secoes.find((s) => chave === s.id || chave.startsWith(`${s.id}-`));
      return secao ? [`${deParaSecao.get(secao.id)}${chave.slice(secao.id.length)}`] : [];
    }),
    // Camadas: a chave do slide começa pelo id da seção, que mudou na cópia.
    camadas: Object.fromEntries(
      Object.entries(origem.camadas ?? {}).flatMap(([chave, c]) => {
        const secao = origem.secoes.find((s) => chave === s.id || chave.startsWith(`${s.id}-`));
        return secao ? [[`${deParaSecao.get(secao.id)}${chave.slice(secao.id.length)}`, c]] : [];
      }),
    ),
  };
}

function novoId(prefixo: string) {
  return `${prefixo}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Roteiro padrão: o mesmo da reunião de setembro. */
export function reuniaoPadrao(periodo: { nome: string; inicio: string; fim: string }, eventoId: string | null): Omit<ReuniaoResultadosDoc, "id"> {
  const diretoria: SlideLivre = { id: novoId("l"), layout: "divisoria", sobretitulo: "Fala da", titulo: "Diretoria", texto: "", imagemId: null };
  const combinados: SlideLivre = {
    id: novoId("l"),
    layout: "conteudo",
    sobretitulo: "",
    titulo: "Relembrando nossos combinados",
    texto:
      "Presença nos treinos agendados, no mínimo 1 vez na semana\nRealizar pelo menos 2 treinos semanais\nParticipar dos eventos do programa\nUso do uniforme nos treinos e eventos\nTreino mínimo de 5 km (corrida) e 15 km (bike)",
    imagemId: null,
  };
  const avisos: SlideLivre = { id: novoId("l"), layout: "divisoria", sobretitulo: "Avisos", titulo: "Importantes!", texto: "", imagemId: null };
  const s = (tipo: TipoSecao, livreId?: string): SecaoReuniao => ({ id: livreId ?? novoId("s"), tipo, ativo: true });
  return {
    titulo: `Reunião de resultados · ${periodo.nome}`,
    periodo,
    eventoId,
    secoes: [
      { ...s("contagem"), ativo: false },
      s("capa"),
      s("presenca"),
      s("livre", diretoria.id),
      s("novos"),
      s("aniversariantes"),
      s("livre", combinados.id),
      s("regras"),
      s("resultados"),
      s("destaques"),
      s("premiacao"),
      s("agenda"),
      s("livre", avisos.id),
      s("app"),
      { ...s("sorteio"), ativo: false },
      s("obrigado"),
    ],
    livres: [diretoria, combinados, avisos],
    novosIncluir: [],
    novosExcluir: [],
  };
}

export type ModeloDeReuniao = "trimestre" | "fechamento" | "rapida";

export const MODELOS_DE_REUNIAO: { id: ModeloDeReuniao; titulo: string; descricao: string }[] = [
  { id: "trimestre", titulo: "Reunião do trimestre", descricao: "O roteiro completo: abertura, novos atletas, resultados, destaques, premiação, agenda e avisos." },
  { id: "fechamento", titulo: "Fechamento do ano", descricao: "O roteiro completo do ano, com o prêmio Atleta do ano (pontos e constância) e uma retrospectiva de fotos." },
  { id: "rapida", titulo: "Reunião rápida", descricao: "Só o essencial: capa, presença, resultados, destaques, premiação e agenda." },
];

/** Uma reunião nova já montada pelo modelo escolhido no assistente. */
export function reuniaoDoModelo(modelo: ModeloDeReuniao, periodo: { nome: string; inicio: string; fim: string }, eventoId: string | null): Omit<ReuniaoResultadosDoc, "id"> {
  const base = reuniaoPadrao(periodo, eventoId);
  if (modelo === "rapida") {
    const essenciais = new Set<TipoSecao>(["capa", "presenca", "resultados", "destaques", "premiacao", "agenda", "obrigado"]);
    return { ...base, secoes: base.secoes.map((x) => ({ ...x, ativo: essenciais.has(x.tipo) })) };
  }
  if (modelo === "fechamento") {
    // O período já é o ano: o prêmio usa os números da própria reunião.
    const premio = { ...novoPremio("atleta-do-ano"), periodo: "reuniao" as const };
    const retro: SlideLivre = { ...novoSlideLivre("retrospectiva"), titulo: `Retrospectiva ${periodo.fim.slice(0, 4)}`, texto: "Os momentos do nosso time" };
    const secoes = [...base.secoes];
    secoes.splice(secoes.findIndex((x) => x.tipo === "premiacao") + 1, 0, { id: premio.id, tipo: "premio", ativo: true });
    secoes.splice(secoes.findIndex((x) => x.tipo === "obrigado"), 0, { id: retro.id, tipo: "livre", ativo: true });
    return { ...base, titulo: `Fechamento de ${periodo.fim.slice(0, 4)}`, secoes, livres: [...base.livres, retro], premios: [premio] };
  }
  return base;
}

/**
 * Onde a foto do atleta fica no quadro: o ponto que aparece (x e y, em % da
 * foto, como no object-position) e o quanto aproxima (1 = sem zoom).
 */
export interface Enquadramento {
  x: number;
  y: number;
  zoom: number;
}

export const ENQUADRAMENTO_PADRAO: Enquadramento = { x: 50, y: 24, zoom: 1 };
export const ZOOM_MAXIMO = 2.5;

/** Enquadramentos válidos (números dentro dos limites; os iguais ao padrão saem). */
export function enquadramentosValidos(v: unknown): Record<string, Enquadramento> {
  const out: Record<string, Enquadramento> = {};
  if (!v || typeof v !== "object") return out;
  const num = (n: unknown, min: number, max: number, padrao: number) => (typeof n === "number" && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 10) / 10)) : padrao);
  for (const [id, e] of Object.entries(v as Record<string, unknown>).slice(0, 400)) {
    if (!id || id.length > 128 || !e || typeof e !== "object") continue;
    const q = e as Partial<Enquadramento>;
    const novo = { x: num(q.x, 0, 100, ENQUADRAMENTO_PADRAO.x), y: num(q.y, 0, 100, ENQUADRAMENTO_PADRAO.y), zoom: num(q.zoom, 1, ZOOM_MAXIMO, 1) };
    if (novo.x !== ENQUADRAMENTO_PADRAO.x || novo.y !== ENQUADRAMENTO_PADRAO.y || novo.zoom !== 1) out[id] = novo;
  }
  return out;
}

/** O que o assistente oferece acrescentar ao roteiro do modelo. */
export type ExtraDoRoteiro = "atleta-do-ano" | "retrospectiva" | "fala" | "conteudo";

export const EXTRAS_DO_ROTEIRO: { id: ExtraDoRoteiro; titulo: string; dica: string }[] = [
  { id: "atleta-do-ano", titulo: "Atleta do ano", dica: "Pódio pela nota de pontos e constância" },
  { id: "retrospectiva", titulo: "Retrospectiva de fotos", dica: "Os momentos do período, com música" },
  { id: "fala", titulo: "Com a palavra", dica: "Chama alguém para falar ao vivo" },
  { id: "conteudo", titulo: "Slide escrito", dica: "Avisos, combinados ou o que quiser" },
];

/**
 * Acrescenta um slide extra ao roteiro, antes do encerramento (o Atleta do
 * ano vai logo depois da premiação). Devolve a reunião e o id da seção nova.
 */
export function acrescentarAoRoteiro<T extends Pick<ReuniaoResultadosDoc, "secoes" | "livres" | "premios" | "periodo">>(reuniao: T, extra: ExtraDoRoteiro): { reuniao: T; id: string } {
  const secoes = [...reuniao.secoes];
  const antesDoFim = () => {
    const i = secoes.findIndex((x) => x.tipo === "app" || x.tipo === "obrigado");
    return i < 0 ? secoes.length : i;
  };
  if (extra === "atleta-do-ano") {
    const premio = { ...novoPremio("atleta-do-ano"), periodo: "reuniao" as const };
    const i = secoes.findIndex((x) => x.tipo === "premiacao");
    secoes.splice(i < 0 ? antesDoFim() : i + 1, 0, { id: premio.id, tipo: "premio", ativo: true });
    return { reuniao: { ...reuniao, secoes, premios: [...(reuniao.premios ?? []), premio] }, id: premio.id };
  }
  const livre: SlideLivre =
    extra === "retrospectiva"
      ? { ...novoSlideLivre("retrospectiva"), titulo: `Retrospectiva ${reuniao.periodo.fim.slice(0, 4)}`, texto: "Os momentos do nosso time" }
      : extra === "fala"
        ? { ...novoSlideLivre("fala"), titulo: "", sobretitulo: "" }
        : { ...novoSlideLivre("conteudo"), titulo: "Avisos" };
  secoes.splice(antesDoFim(), 0, { id: livre.id, tipo: "livre", ativo: true });
  return { reuniao: { ...reuniao, secoes, livres: [...reuniao.livres, livre] }, id: livre.id };
}

/**
 * Slide personalizado com uma análise (vindo da tela de Análises): o nome no
 * título e a análise ocupando o resto. Entra antes do encerramento.
 */
/** Fonte do título do slide de análise para caber numa linha de 1664 px (fonte condensada, em maiúsculas). */
export function tamanhoDoTitulo(texto: string) {
  const n = texto.length;
  return n <= 18 ? 120 : n <= 26 ? 100 : n <= 34 ? 84 : n <= 44 ? 68 : 56;
}

export function acrescentarAnalise<T extends Pick<ReuniaoResultadosDoc, "secoes" | "livres">>(reuniao: T, analise: { consulta: string; nome: string }): { reuniao: T; id: string } {
  const secoes = [...reuniao.secoes];
  const i = secoes.findIndex((x) => x.tipo === "app" || x.tipo === "obrigado");
  const base = novoSlideLivre("personalizado");
  const titulo = base.elementos?.[0];
  const nome = analise.nome.trim().slice(0, 80);
  const elementos: ElementoSlide[] = [
    // O título ocupa a largura toda numa linha: nomes longos ("Atletas por faixa de aderência") com fonte menor.
    ...(titulo && titulo.tipo === "texto" ? [{ ...titulo, texto: nome || "Análise", l: 1664, a: 150, tamanho: tamanhoDoTitulo(nome || "Análise") }] : []),
    { ...novoElemento("analise", { consulta: analise.consulta, nome }), x: 128, y: 250, l: 1664, a: 700, mostrarTitulo: false } as ElementoSlide,
  ];
  const livre: SlideLivre = { ...base, elementos };
  secoes.splice(i < 0 ? secoes.length : i, 0, { id: livre.id, tipo: "livre", ativo: true });
  return { reuniao: { ...reuniao, secoes, livres: [...reuniao.livres, livre] }, id: livre.id };
}

/** Uma seção sobe (-1) ou desce (+1) no roteiro. */
export function moverNoRoteiro<T extends Pick<ReuniaoResultadosDoc, "secoes">>(reuniao: T, id: string, direcao: -1 | 1): T {
  const i = reuniao.secoes.findIndex((x) => x.id === id);
  const j = i + direcao;
  if (i < 0 || j < 0 || j >= reuniao.secoes.length) return reuniao;
  const secoes = [...reuniao.secoes];
  [secoes[i], secoes[j]] = [secoes[j], secoes[i]];
  return { ...reuniao, secoes };
}

/**
 * Reuniões salvas antes de existirem seções novas ganham essas seções no lugar
 * certo (ligadas; as que dependem de dados somem sozinhas quando não há o que mostrar).
 */
export function completarSecoes<T extends Pick<ReuniaoResultadosDoc, "secoes">>(reuniao: T): T {
  const secoes = [...reuniao.secoes];
  const garantir = (tipo: TipoSecao, vizinho: TipoSecao, lado: "depois" | "antes" = "depois", ativo = true) => {
    if (secoes.some((x) => x.tipo === tipo)) return;
    const i = secoes.findIndex((x) => x.tipo === vizinho);
    secoes.splice(i < 0 ? secoes.length : lado === "depois" ? i + 1 : i, 0, { id: novoId("s"), tipo, ativo });
  };
  garantir("aniversariantes", "novos");
  garantir("destaques", "resultados");
  // Sorteio entra desligado: só faz sentido quando há brinde.
  garantir("sorteio", "obrigado", "antes", false);
  // Contagem regressiva entra desligada, antes da capa.
  if (!secoes.some((x) => x.tipo === "contagem")) secoes.unshift({ id: novoId("s"), tipo: "contagem", ativo: false });
  return secoes.length === reuniao.secoes.length ? reuniao : { ...reuniao, secoes };
}

/** Opções da retrospectiva com os padrões (slides antigos não têm). */
export function opcoesDaRetrospectiva(l: Partial<Pick<SlideLivre, "segundos" | "retro">>): OpcoesRetro {
  const r = l.retro && typeof l.retro === "object" ? l.retro : {};
  const sim = (v: unknown, padrao: boolean) => (typeof v === "boolean" ? v : padrao);
  return {
    segundos: Math.min(15, Math.max(2, Math.round(Number(l.segundos) || OPCOES_PADRAO.segundos))),
    repetir: sim(r.repetir, OPCOES_PADRAO.repetir),
    embaralhar: sim(r.embaralhar, OPCOES_PADRAO.embaralhar),
    legendas: sim(r.legendas, OPCOES_PADRAO.legendas),
    ajustarMusica: sim(r.ajustarMusica, OPCOES_PADRAO.ajustarMusica),
    montagens: sim(r.montagens, OPCOES_PADRAO.montagens),
    numeros: r.numeros === "ano" || r.numeros === "reuniao" || r.numeros === "nao" ? r.numeros : OPCOES_PADRAO.numeros,
  };
}

/**
 * A cena "em números" da retrospectiva: os totais das duas equipes (do ano
 * até a reunião ou do período dela). Só somas, sem nomes.
 */
export function numerosDaRetrospectiva(
  opcoes: Pick<OpcoesRetro, "numeros">,
  reuniao: { nome: string; corrida: ResultadoEquipe; bicicleta: ResultadoEquipe },
  ano: BlocoDoPeriodo | null | undefined,
): NumerosDaRetro | null {
  if (opcoes.numeros === "nao") return null;
  const doAno = opcoes.numeros === "ano" && ano ? ano : null;
  const bloco = doAno ?? reuniao;
  const soma = (campo: "treinos" | "km" | "atletas") => bloco.corrida.totais[campo] + bloco.bicicleta.totais[campo];
  const titulo = doAno ? `${doAno.periodo.fim.slice(0, 4)} em números` : `${reuniao.nome} em números`;
  return {
    titulo,
    itens: [
      { rotulo: "treinos", valor: soma("treinos") },
      { rotulo: "km percorridos", valor: Math.round(soma("km")) },
      { rotulo: "atletas", valor: soma("atletas") },
    ],
  };
}

/** Limites da organização da retrospectiva (cabe no documento da reunião). */
export const LIMITES_RETRO = { capitulos: 60, titulo: 60, texto: 140, frases: 400, frase: 120, id: 300 } as const;

/** A organização da retrospectiva, limpa e dentro dos limites. */
export function organizacaoDaRetrospectiva(l: Partial<Pick<SlideLivre, "retro">>): OrganizacaoRetro {
  const r = l.retro && typeof l.retro === "object" ? l.retro : {};
  const corta = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const capitulos = (Array.isArray(r.capitulos) ? r.capitulos : [])
    .filter((c) => c && typeof c.nome === "string" && c.nome.length <= LIMITES_RETRO.id)
    .slice(0, LIMITES_RETRO.capitulos)
    .map((c) => ({ nome: c.nome, ...(corta(c.titulo, LIMITES_RETRO.titulo).trim() ? { titulo: corta(c.titulo, LIMITES_RETRO.titulo) } : {}), ...(corta(c.texto, LIMITES_RETRO.texto).trim() ? { texto: corta(c.texto, LIMITES_RETRO.texto) } : {}) }));
  const frases: Record<string, string> = {};
  if (r.frases && typeof r.frases === "object") {
    for (const [id, f] of Object.entries(r.frases).slice(0, LIMITES_RETRO.frases)) {
      const t = corta(f, LIMITES_RETRO.frase);
      if (id.length <= LIMITES_RETRO.id && t.trim()) frases[id] = t;
    }
  }
  return { ...(capitulos.length ? { capitulos } : {}), ...(Object.keys(frases).length ? { frases } : {}) };
}

export function novoSlideLivre(layout: SlideLivre["layout"]): SlideLivre {
  if (layout === "fala") {
    return { id: novoId("l"), layout, sobretitulo: "", titulo: "", texto: "", imagemId: null };
  }
  if (layout === "retrospectiva") {
    return { id: novoId("l"), layout, sobretitulo: "", titulo: "Retrospectiva", texto: "Os momentos do nosso time", imagemId: null, segundos: 5 };
  }
  if (layout === "enquete") {
    return { id: novoId("l"), layout, sobretitulo: "", titulo: "Qual prova fazemos no próximo trimestre?", texto: "Opção 1\nOpção 2\nOpção 3", imagemId: null, pesquisaId: null };
  }
  if (layout === "personalizado") {
    // Começa com um título no lugar dos outros slides; o resto o comitê monta.
    const titulo = { ...novoElemento("texto", { titulo: true }), x: 128, y: 76, l: 1400, a: 140 };
    return { id: novoId("l"), layout, sobretitulo: "", titulo: "", texto: "", imagemId: null, elementos: [titulo], fundo: { ...FUNDO_PADRAO } };
  }
  return { id: novoId("l"), layout, sobretitulo: "", titulo: layout === "divisoria" ? "Novo tema" : "Novo slide", texto: "", imagemId: null };
}

/** Limpa o que veio do navegador antes de salvar (servidor). */
/** Lista de chaves de slide (ordem própria, ocultos): textos curtos, sem repetir. */
function listaDeChaves(v: unknown): string[] {
  return (Array.isArray(v) ? v : [])
    .filter((k: unknown): k is string => typeof k === "string" && k.length > 0 && k.length <= 160)
    .filter((k, i, a) => a.indexOf(k) === i)
    .slice(0, 500);
}

export function validarReuniao(entrada: unknown): { erro: string } | { dados: Omit<ReuniaoResultadosDoc, "id" | "atualizadoEm" | "atualizadoPorNome"> } {
  const e = (entrada ?? {}) as Partial<ReuniaoResultadosDoc>;
  const data = /^\d{4}-\d{2}-\d{2}$/;
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const periodo = e.periodo ?? ({} as ReuniaoResultadosDoc["periodo"]);
  if (!data.test(periodo.inicio ?? "") || !data.test(periodo.fim ?? "") || periodo.fim < periodo.inicio) {
    return { erro: "Escolha o período dos resultados." };
  }
  const tipos = new Set<TipoSecao>(["capa", "presenca", "novos", "aniversariantes", "regras", "resultados", "destaques", "premiacao", "agenda", "desafios", "app", "sorteio", "obrigado", "contagem", "livre", "premio"]);
  const layoutDe = (v: unknown): SlideLivre["layout"] =>
    v === "divisoria" || v === "enquete" || v === "fala" || v === "retrospectiva" || v === "personalizado" ? v : "conteudo";
  const livres = (Array.isArray(e.livres) ? e.livres : []).slice(0, 30).map((l) => ({
    id: texto(l?.id, 40) || novoId("l"),
    layout: layoutDe(l?.layout),
    ...(typeof l?.pesquisaId === "string" && /^[A-Za-z0-9_-]{1,60}$/.test(l.pesquisaId) ? { pesquisaId: l.pesquisaId } : {}),
    titulo: texto(l?.titulo, 120),
    sobretitulo: texto(l?.sobretitulo, 60),
    texto: texto(l?.texto, 1500),
    imagemId: typeof l?.imagemId === "string" && l.imagemId.length < 60 ? l.imagemId : null,
    ...(layoutDe(l?.layout) === "retrospectiva"
      ? (() => {
          const o = opcoesDaRetrospectiva(l ?? {});
          return { segundos: o.segundos, retro: { repetir: o.repetir, embaralhar: o.embaralhar, legendas: o.legendas, ajustarMusica: o.ajustarMusica, montagens: o.montagens, numeros: o.numeros, ...organizacaoDaRetrospectiva(l ?? {}) } };
        })()
      : {}),
    ...(() => {
      const layout = layoutDe(l?.layout);
      const estilo = estiloSalvo(layout, l?.estilo && typeof l.estilo === "object" ? l.estilo : undefined);
      return estilo ? { estilo } : {};
    })(),
    ...(layoutDe(l?.layout) === "personalizado"
      ? (() => {
          const elementos = validarElementos(l?.elementos);
          const ordemEntrada = validarOrdem(l?.ordemEntrada, elementos);
          return { elementos, fundo: validarFundo(l?.fundo), ...(ordemEntrada.length ? { ordemEntrada } : {}) };
        })()
      : {}),
  }));
  const idsLivres = new Set(livres.map((l) => l.id));
  const premios = (Array.isArray(e.premios) ? e.premios : [])
    .slice(0, 20)
    .map(validarPremio)
    .filter((p): p is PremioPersonalizado => !!p);
  const idsPremios = new Set(premios.map((p) => p.id));
  const secoes = (Array.isArray(e.secoes) ? e.secoes : [])
    .slice(0, 50)
    .filter((s) => s && tipos.has(s.tipo) && (s.tipo !== "livre" || idsLivres.has(s.id)) && (s.tipo !== "premio" || idsPremios.has(s.id)))
    .map((s) => ({
      id: texto(s.id, 40),
      tipo: s.tipo,
      ativo: s.ativo !== false,
      ...(SECOES_COM_PERIODO.includes(s.tipo) && s.periodo === "ano" ? { periodo: "ano" as const } : {}),
      ...(s.tipo === "destaques" && Array.isArray(s.destaques)
        ? { destaques: s.destaques.filter((d): d is string => typeof d === "string" && CATEGORIAS_DESTAQUE.some((c) => c.id === d)).slice(0, 20) }
        : {}),
      ...(s.tipo === "destaques" && (s.revelar === "um" || s.revelar === "suspense")
        ? { revelar: s.revelar }
        : {}),
      ...(s.tipo === "premiacao" && s.detalhesPodio && typeof s.detalhesPodio === "object"
        ? { detalhesPodio: { criterio: s.detalhesPodio.criterio === true, dados: validarDetalhes(s.detalhesPodio.dados) } }
        : {}),
      ...(s.tipo === "sorteio" && s.sorteio && !ehPadrao(validarConfigSorteio(s.sorteio)) ? { sorteio: validarConfigSorteio(s.sorteio) } : {}),
    }));
  if (secoes.length === 0) return { erro: "A reunião precisa de ao menos um slide." };
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length < 200).slice(0, 300) : []);
  return {
    dados: {
      titulo: texto(e.titulo, 120) || `Reunião de resultados · ${texto(periodo.nome, 60)}`,
      periodo: { nome: texto(periodo.nome, 60) || "Período", inicio: periodo.inicio, fim: periodo.fim },
      eventoId: typeof e.eventoId === "string" && e.eventoId ? e.eventoId.slice(0, 200) : null,
      secoes,
      livres,
      // Só os prêmios que estão no roteiro (um prêmio removido da lista sai junto).
      premios: premios.filter((p) => secoes.some((s) => s.tipo === "premio" && s.id === p.id)),
      novosIncluir: ids(e.novosIncluir),
      novosExcluir: ids(e.novosExcluir),
      excluidos: ids(e.excluidos),
      enquadramentos: enquadramentosValidos(e.enquadramentos),
      camadas: validarCamadas(e.camadas),
      ordemDosSlides: listaDeChaves(e.ordemDosSlides),
      slidesOcultos: listaDeChaves(e.slidesOcultos),
      ...(() => {
        const ate = typeof e.numerosAte === "string" && !Number.isNaN(Date.parse(e.numerosAte)) ? new Date(e.numerosAte).toISOString() : null;
        return { numerosAte: ate, numerosFechadosPorNome: ate && typeof e.numerosFechadosPorNome === "string" ? e.numerosFechadosPorNome.slice(0, 80) : null };
      })(),
      tema: temaDaReuniao(e.tema && typeof e.tema === "object" ? e.tema : undefined),
      textos: Object.fromEntries(
        Object.entries(e.textos && typeof e.textos === "object" ? e.textos : {})
          .filter(([k, v]) => k in TEXTOS_PADRAO && typeof v === "string" && v.trim())
          .map(([k, v]) => [k, (v as string).trim().slice(0, 80)]),
      ),
      tempos: Object.fromEntries(
        Object.entries(e.tempos && typeof e.tempos === "object" ? e.tempos : {})
          .filter(([k, v]) => k.length < 60 && typeof v === "number" && Number.isFinite(v) && v > 0)
          .slice(0, 60)
          .map(([k, v]) => [k, Math.min(180, Math.round((v as number) * 2) / 2)]),
      ),
      contagem: { minutos: Math.min(60, Math.max(1, Math.round(Number(e.contagem?.minutos) || 5))) },
      notas: Object.fromEntries(
        Object.entries(e.notas && typeof e.notas === "object" ? e.notas : {})
          .filter(([k, v]) => typeof v === "string" && v.trim() && k.length < 60)
          .slice(0, 60)
          .map(([k, v]) => [k, (v as string).slice(0, 2000)]),
      ),
    },
  };
}

// ---------- números do período ----------

export interface LinhaResultado {
  id: string;
  nome: string;
  posicao: number;
  pontos: number;
  treinos: number;
  km: number;
  fotoVersao?: number;
  /** Entrou na equipe dentro do período (marca na tabela). */
  novo: boolean;
}

export interface ResultadoEquipe {
  modalidade: Modalidade;
  ranking: LinhaResultado[];
  podio: DegrauDoPodio<LinhaResultado>[];
  totais: { atletas: number; treinos: number; pontos: number; km: number; kmPorTreino: number };
}

export function membroAtivoDaEquipe(a: AtletaDoc, mod: Modalidade) {
  return a.equipe === mod && a.ativo && a.visivelNasListas !== false;
}

/** Quem conta como novo: entrou na equipe dentro do período, mais os ajustes do comitê. */
export function novosAtletas(params: {
  atletas: AtletaDoc[];
  inicio: string;
  ate: string;
  incluir?: readonly string[];
  excluir?: readonly string[];
}) {
  const incluir = new Set(params.incluir ?? []);
  const excluir = new Set(params.excluir ?? []);
  return params.atletas
    .filter((a) => (a.equipe === "corrida" || a.equipe === "bicicleta") && a.visivelNasListas !== false)
    .filter((a) => {
      if (excluir.has(a.id)) return false;
      if (incluir.has(a.id)) return true;
      return !!a.entrouNaEquipeEm && a.entrouNaEquipeEm >= params.inicio && a.entrouNaEquipeEm <= params.ate;
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export function resultadosDaEquipe(params: {
  modalidade: Modalidade;
  atletas: AtletaDoc[];
  lancamentos: HistoricoPontoDoc[];
  resumosMensais: HistoricoMensalDoc[];
  inicio: string;
  fim: string;
  regrasTreino?: RegrasDeTreino;
  novos?: ReadonlySet<string>;
  /** Tirados da apresentação pelo comitê: saem da classificação (o próximo sobe), mas os totais contam. */
  excluir?: ReadonlySet<string>;
}): ResultadoEquipe {
  const { modalidade } = params;
  // Quem trocou de modalidade só conta na equipe em que estava no período.
  const daEquipe = params.atletas.filter((a) => membroAtivoDaEquipe(a, modalidade) && valeNoPeriodo(a as AtletaNaModalidade, params.inicio, params.fim));
  const porId = new Map(daEquipe.map((a) => [a.id, a]));
  const calculados = calcularResultadosRanking(
    daEquipe,
    params.lancamentos,
    "trimestre",
    params.inicio,
    params.fim,
    params.resumosMensais,
    params.regrasTreino,
  ).sort((a, b) => b.pontuacaoTotal - a.pontuacaoTotal || a.nome.localeCompare(b.nome, "pt-BR"));
  const classificados = params.excluir?.size ? calculados.filter((r) => !params.excluir!.has(idDoAtleta(r.atletaId))) : calculados;
  const posicoes = calcularPosicoesRanking(classificados.map((r) => r.pontuacaoTotal));
  const ranking: LinhaResultado[] = classificados.map((r, i) => ({
    id: r.atletaId,
    nome: r.nome,
    posicao: posicoes[i],
    pontos: r.pontuacaoTotal,
    treinos: r.treinos,
    km: r.km,
    fotoVersao: porId.get(r.atletaId)?.fotoVersao,
    novo: params.novos?.has(r.atletaId) ?? false,
  }));
  const treinos = calculados.reduce((s, r) => s + r.treinos, 0);
  const km = calculados.reduce((s, r) => s + r.km, 0);
  return {
    modalidade,
    ranking,
    podio: montarPodio(ranking, (r) => r.posicao, (r) => r.pontos),
    totais: {
      atletas: daEquipe.length,
      treinos,
      pontos: calculados.reduce((s, r) => s + r.pontuacaoTotal, 0),
      km,
      kmPorTreino: treinos > 0 ? km / treinos : 0,
    },
  };
}

/**
 * Tabela de classificação em slides. Cabem `porColuna` linhas por coluna com
 * folga até `maxPorColuna` (linhas mais baixas), em até `colunas` colunas.
 * Os atletas são divididos por igual entre os slides e as colunas, para nunca
 * sobrar um slide com um nome só (46 → um slide 16/15/15; 60 → dois de 30).
 */
export function paginarClassificacao<T>(linhas: readonly T[], porColuna = 15, colunas = 3, maxPorColuna = 18): T[][][] {
  if (linhas.length === 0) return [];
  const paginas = Math.ceil(linhas.length / (maxPorColuna * colunas));
  const porSlide = Math.ceil(linhas.length / paginas);
  const slides: T[][][] = [];
  for (let i = 0; i < linhas.length; i += porSlide) {
    const fatia = linhas.slice(i, i + porSlide);
    // Só as colunas necessárias, divididas por igual (44 → 15/15/14; 22 → 11/11).
    const nColunas = Math.min(colunas, Math.ceil(fatia.length / porColuna));
    const altura = Math.ceil(fatia.length / nColunas);
    const cols: T[][] = [];
    for (let c = 0; c < fatia.length; c += altura) cols.push(fatia.slice(c, c + altura));
    slides.push(cols);
  }
  return slides;
}

// ---------- regras e agenda ----------

export interface LinhaRegra {
  descricao: string;
  pontos: number;
  modalidade: RegraPontuacaoDoc["modalidade"];
}

/** Critérios para o slide: maiores pontuações primeiro, sem o técnico "falta justificada". */
export function regrasParaSlide(regras: readonly RegraPontuacaoDoc[]): LinhaRegra[] {
  return regras
    .filter((r) => r.id !== "falta_justificada" && r.pontos > 0)
    .map((r) => ({ descricao: r.descricao, pontos: r.pontos, modalidade: r.modalidade }))
    .sort((a, b) => b.pontos - a.pontos || a.descricao.localeCompare(b.descricao, "pt-BR"))
    .slice(0, 8);
}

export interface ColunaAgenda {
  titulo: string;
  eventos: {
    id: string;
    data: string;
    titulo: string;
    local: string;
    /** Já aconteceu (confirmado pelo comitê ou a data passou sem cancelar). */
    feito: boolean;
    cancelado?: boolean;
    /** Data original, se foi adiado. */
    adiadoDe?: string;
    /** Tem logo própria (a imagem vem em `imagens["logo-evento:{id}"]`). */
    logo?: boolean;
  }[];
}

/** Chave da logo do evento no mapa de imagens dos slides. */
export const chaveLogoEvento = (eventoId: string) => `logo-evento:${eventoId}`;

/**
 * Programação do ano por equipe (como o slide "Programação"): eventos de
 * reunião ficam de fora; os já realizados aparecem marcados.
 */
export function agendaDoAno(eventos: readonly EventoDoc[], ano: string, hoje: string): ColunaAgenda[] {
  const doAno = eventos
    .filter((e) => e.tipo !== "reuniao" && e.data.startsWith(ano))
    .sort((a, b) => a.data.localeCompare(b.data));
  const item = (e: EventoDoc) => ({
    id: e.id,
    data: e.data,
    titulo: e.titulo,
    local: e.local,
    feito: !e.cancelado && (e.realizado === true || e.data < hoje),
    ...(e.cancelado ? { cancelado: true } : {}),
    ...(e.adiadoDe ? { adiadoDe: e.adiadoDe } : {}),
    ...(e.logoVersao ? { logo: true } : {}),
  });
  const colunas: ColunaAgenda[] = [
    { titulo: "Time Corrida", eventos: doAno.filter((e) => e.modalidade === "corrida").map(item) },
    { titulo: "Time Bike", eventos: doAno.filter((e) => e.modalidade === "bicicleta").map(item) },
    { titulo: "Corrida + Bike", eventos: doAno.filter((e) => e.modalidade === "ambas").map(item) },
  ];
  return colunas.filter((c) => c.eventos.length > 0);
}

// ---------- roteiro: a lista final de slides ----------

const MESES_NOME = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

/** "Junho – Julho – Agosto" (até 4 meses) ou "Junho a Novembro". */
export function mesesDoPeriodo(inicio: string, fim: string) {
  const [a1, m1] = inicio.split("-").map(Number);
  const [a2, m2] = fim.split("-").map(Number);
  const total = (a2 - a1) * 12 + (m2 - m1) + 1;
  if (total <= 1) return MESES_NOME[m1 - 1];
  if (total <= 4) {
    return Array.from({ length: total }, (_, i) => MESES_NOME[(m1 - 1 + i) % 12]).join(" – ");
  }
  return `${MESES_NOME[m1 - 1]} a ${MESES_NOME[m2 - 1]}`;
}

/** "(Junho a Agosto)" */
export function intervaloDeMeses(inicio: string, fim: string) {
  const m1 = Number(inicio.slice(5, 7));
  const m2 = Number(fim.slice(5, 7));
  return m1 === m2 ? `(${MESES_NOME[m1 - 1]})` : `(${MESES_NOME[m1 - 1]} a ${MESES_NOME[m2 - 1]})`;
}

export interface PeriodoApuracao {
  nome: string;
  intervalo: string;
  situacao: "fechado" | "andamento" | "proximo";
}

export interface NovoAtletaSlide {
  id: string;
  nome: string;
  modalidade: Modalidade;
  fotoVersao?: number;
}

export type FundoDivisoria = "divisoria" | "resultados" | "premiacao" | "agenda";

export type SlideDef = (
  | { chave: string; tipo: "capa"; ano: string; meses: string }
  | {
      chave: string;
      tipo: "contagem";
      minutos: number;
      /** Início da reunião da agenda (ISO, horário de Brasília), quando houver. */
      inicioEm: string | null;
      evento: { titulo: string; horario: string } | null;
    }
  | { chave: string; tipo: "presenca"; evento: { id: string; titulo: string; horario: string } | null; pontos: number | null }
  | {
      chave: string;
      tipo: "divisoria";
      sobretitulo: string;
      titulo: string;
      subtitulo: string;
      fundo: FundoDivisoria;
      estilo?: EstiloLivre;
      /** Textos fixos que vêm do roteiro (editáveis clicando no slide). */
      chaves?: { sobretitulo?: ChaveTexto; titulo?: ChaveTexto };
    }
  | { chave: string; tipo: "novos"; atletas: NovoAtletaSlide[]; pagina: number; paginas: number }
  | { chave: string; tipo: "conteudo"; titulo: string; texto: string; imagemId: string | null; estilo: EstiloLivre }
  | { chave: string; tipo: "enquete"; livreId: string; pergunta: string; opcoes: string[]; pesquisaId: string | null }
  | { chave: string; tipo: "fala"; nome: string; cargo: string; frase: string; imagemId: string | null }
  | { chave: string; tipo: "personalizado"; livreId: string; fundo: FundoPersonalizado; elementos: ElementoResolvido[]; passos: number }
  | { chave: string; tipo: "retrospectiva"; livreId: string; titulo: string; subtitulo: string; opcoes: OpcoesRetro; organizacao?: OrganizacaoRetro; numeros?: NumerosDaRetro | null }
  | { chave: string; tipo: "regras"; regras: LinhaRegra[]; periodos: PeriodoApuracao[] }
  | {
      chave: string;
      tipo: "totais";
      titulo: string;
      periodo: string;
      corrida: ResultadoEquipe["totais"];
      bicicleta: ResultadoEquipe["totais"];
      /** Totais do período anterior, para mostrar a variação. */
      anterior: { nome: string; treinos: number; pontos: number; km: number } | null;
    }
  | { chave: string; tipo: "destaques"; periodo: string; itens: Destaque[]; desafios: DesafioConcluido[]; pagina: number; paginas: number; titulo?: string; revelar?: RevelarDestaques }
  | { chave: string; tipo: "aniversariantes"; atletas: Aniversariante[]; pagina: number; paginas: number }
  | {
      chave: string;
      tipo: "podio";
      modalidade: Modalidade;
      periodo: string;
      podio: ResultadoEquipe["podio"];
      /** Escolhidos pelo comitê: o critério do pódio à vista e os dados embaixo de cada nome. */
      detalhes?: { criterio: boolean; linhas: Record<string, string[]> };
    }
  | {
      chave: string;
      tipo: "premio";
      titulo: string;
      periodo: string;
      /** "todas" = corrida e bike concorrendo juntas. */
      equipe: "todas" | Modalidade;
      sexo: "todos" | "F" | "M";
      criterios: { rotulo: string; peso: number }[];
      /** Do 1º ao último do pódio; `valores` já escritos ("1.240 pontos"). */
      colocados: { posicao: number; atleta: { id: string; nome: string; modalidade: Modalidade; fotoVersao?: number }; nota: number; valores: string[] }[];
    }
  | { chave: string; tipo: "classificacao"; modalidade: Modalidade; periodo: string; colunas: LinhaResultado[][]; pagina: number; paginas: number; temNovos: boolean }
  | { chave: string; tipo: "agenda"; ano: string; colunas: ColunaAgenda[] }
  | { chave: string; tipo: "app" }
  | { chave: string; tipo: "desafios"; ano: string; desafios: DesafioNoSlide[]; restantes: number }
  | { chave: string; tipo: "sorteio" }
  | { chave: string; tipo: "obrigado" }
) & {
  /** Seção do roteiro que gerou o slide (para ligar a lista aos slides). */
  secaoId?: string;
  /** Elementos que o comitê pôs por cima e partes do slide que escondeu. */
  extras?: ExtrasDoSlide;
  /** Nome curto do slide na lista de miniaturas ("Premiação · Corrida"). */
  rotulo?: string;
  /** Posição que o slide teria seguindo só a ordem das seções. */
  natural?: number;
  /** Escondido sozinho: aparece no editor (apagado), mas não na apresentação. */
  oculto?: boolean;
};

/** O que o comitê acrescentou a um slide pronto, já com os números do dia. */
export interface ExtrasDoSlide {
  elementos: ElementoResolvido[];
  /** Cliques dos elementos (depois dos cliques do próprio slide). */
  passos: number;
  /** Partes do slide escondidas (caminho de índices a partir da raiz: "0.2.1"). */
  ocultos: string[];
  /** Partes com tamanho mudado (caminho → escala, 1 = original). */
  ajustes?: Record<string, number>;
  /** Textos trocados direto no slide (caminho do texto → o que aparece). */
  textos?: Record<string, string>;
  /** Partes arrastadas para outro lugar (caminho → deslocamento em px do slide). */
  posicoes?: Record<string, PosicaoDaParte>;
}

/** Camada livre de um slide pronto: elementos por cima e partes escondidas. Chave: a do slide. */
export interface CamadaDoSlide {
  elementos: ElementoSlide[];
  ordemEntrada?: string[];
  ocultos?: string[];
  /** Tamanho das partes do slide pronto (caminho → escala, 0,5 a 3; sem a parte = 1). */
  ajustes?: Record<string, number>;
  /**
   * Qualquer texto do slide pronto trocado clicando nele (caminho do texto → o
   * que aparece no lugar). Vale também para os automáticos (ano, período, nomes):
   * apagar tudo volta ao automático.
   */
  textos?: Record<string, string>;
  /** Partes arrastadas no slide pronto (caminho → deslocamento em px; sem a parte = no lugar). */
  posicoes?: Record<string, PosicaoDaParte>;
}

/** Quanto uma parte do slide pronto foi arrastada (px do slide, 1920 × 1080). */
export interface PosicaoDaParte {
  dx: number;
  dy: number;
}

/** Deslocamentos válidos: caminho certo, números inteiros dentro do slide, sem os zerados. */
export function posicoesValidas(v: unknown): Record<string, PosicaoDaParte> {
  if (!v || typeof v !== "object") return {};
  const lim = (n: unknown, max: number) => (typeof n === "number" && Number.isFinite(n) ? Math.round(Math.max(-max, Math.min(max, n))) : 0);
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .filter(([caminho, p]) => CAMINHO_PARTE.test(caminho) && !!p && typeof p === "object")
      .map(([caminho, p]) => [caminho, { dx: lim((p as PosicaoDaParte).dx, 1920), dy: lim((p as PosicaoDaParte).dy, 1080) }] as const)
      .filter(([, p]) => p.dx !== 0 || p.dy !== 0)
      .slice(0, MAX_AJUSTES),
  );
}

export const MAX_TEXTOS_TROCADOS = 60;
export const MAX_LETRAS_TEXTO_TROCADO = 400;

/** Textos trocados válidos: caminho certo, texto limpo e não vazio. */
export function textosTrocadosValidos(v: unknown): Record<string, string> {
  if (!v || typeof v !== "object") return {};
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .filter(([caminho, t]) => CAMINHO_PARTE.test(caminho) && typeof t === "string" && t.trim())
      .map(([caminho, t]) => [caminho, (t as string).replace(/\r/g, "").slice(0, MAX_LETRAS_TEXTO_TROCADO)] as const)
      .slice(0, MAX_TEXTOS_TROCADOS),
  );
}

export const MAX_OCULTOS = 30;
export const MAX_AJUSTES = 30;
export const ESCALA_MINIMA = 0.5;
export const ESCALA_MAXIMA = 3;

/** Escala de uma parte, dentro dos limites e com duas casas (1 = sem ajuste). */
export function escalaValida(v: unknown): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : 1;
  return Math.round(Math.min(ESCALA_MAXIMA, Math.max(ESCALA_MINIMA, n)) * 100) / 100;
}
const CAMINHO_PARTE = /^\d{1,3}(\.\d{1,3}){0,15}$/;

export function validarCamadas(v: unknown): Record<string, CamadaDoSlide> {
  if (!v || typeof v !== "object") return {};
  const out: Record<string, CamadaDoSlide> = {};
  for (const [chave, bruto] of Object.entries(v as Record<string, unknown>).slice(0, 300)) {
    if (!/^[\w~-]{1,120}$/.test(chave) || !bruto || typeof bruto !== "object") continue;
    const c = bruto as Partial<CamadaDoSlide>;
    const elementos = validarElementos(c.elementos);
    const ocultos = [...new Set((Array.isArray(c.ocultos) ? c.ocultos : []).filter((x): x is string => typeof x === "string" && CAMINHO_PARTE.test(x)))].slice(0, MAX_OCULTOS);
    const ajustes = Object.fromEntries(
      Object.entries(c.ajustes && typeof c.ajustes === "object" ? c.ajustes : {})
        .filter(([caminho]) => CAMINHO_PARTE.test(caminho))
        .map(([caminho, v]) => [caminho, escalaValida(v)] as const)
        .filter(([, v]) => v !== 1)
        .slice(0, MAX_AJUSTES),
    );
    const temAjustes = Object.keys(ajustes).length > 0;
    const textos = textosTrocadosValidos(c.textos);
    const temTextos = Object.keys(textos).length > 0;
    const posicoes = posicoesValidas(c.posicoes);
    const temPosicoes = Object.keys(posicoes).length > 0;
    if (!elementos.length && !ocultos.length && !temAjustes && !temTextos && !temPosicoes) continue;
    const ordemEntrada = validarOrdem(c.ordemEntrada, elementos);
    out[chave] = {
      elementos,
      ...(ordemEntrada.length ? { ordemEntrada } : {}),
      ...(ocultos.length ? { ocultos } : {}),
      ...(temAjustes ? { ajustes } : {}),
      ...(temTextos ? { textos } : {}),
      ...(temPosicoes ? { posicoes } : {}),
    };
  }
  return out;
}

/** Imagens usadas nas camadas (para carregar e para apagar junto com a reunião). */
export function imagensDasCamadas(camadas: Record<string, CamadaDoSlide> | undefined): string[] {
  return [...new Set(Object.values(camadas ?? {}).flatMap((c) => c.elementos.flatMap(imagensDoElemento)))];
}

export const NOVOS_POR_SLIDE = 10;
export const ANIVERSARIANTES_POR_SLIDE = 10;

// ---------- destaques, aniversariantes e período anterior ----------

export interface Destaque {
  /** "evolucao" | "sequencia" | "km-corrida" | "km-bicicleta" | "longo-corrida" | "longo-bicicleta" */
  id: string;
  titulo: string;
  atleta: { id: string; nome: string; modalidade: Modalidade; fotoVersao?: number };
  /** Número grande ("+12", "9", "1.370"). */
  valor: string;
  /** Unidade ao lado do número ("treinos a mais", "semanas seguidas", "km"). */
  unidade: string;
  detalhe: string;
}

/** Categorias de destaque que o comitê escolhe por slide. "km" e "longo" saem uma por equipe. */
export const CATEGORIAS_DESTAQUE: readonly { id: string; nome: string; descricao: string; padrao: boolean }[] = [
  { id: "evolucao", nome: "Quem mais evoluiu", descricao: "Mais treinos a mais que no período anterior", padrao: true },
  { id: "sequencia", nome: "Maior sequência", descricao: "Mais semanas seguidas treinando", padrao: true },
  { id: "km", nome: "Mais km", descricao: "Um por equipe", padrao: true },
  { id: "longo", nome: "Treino mais longo", descricao: "Um por equipe", padrao: true },
  { id: "mais-treinos", nome: "Mais treinos", descricao: "Quem treinou mais vezes", padrao: false },
  { id: "constancia", nome: "Mais constante", descricao: "Treinou em mais meses do período", padrao: false },
  { id: "provas", nome: "Mais provas", descricao: "Mais participações em eventos", padrao: false },
  { id: "estreante", nome: "Estreante do período", descricao: "Atleta novo com mais treinos", padrao: false },
];

export const categoriaDoDestaque = (id: string) => (id.startsWith("km-") ? "km" : id.startsWith("longo-") ? "longo" : id);

export function categoriasDaSecao(secao: Pick<SecaoReuniao, "destaques">) {
  return new Set(secao.destaques ?? CATEGORIAS_DESTAQUE.filter((c) => c.padrao).map((c) => c.id));
}

export interface DesafioConcluido {
  titulo: string;
  concluidos: number;
  participantes: number;
}

export interface Aniversariante {
  id: string;
  nome: string;
  modalidade: Modalidade;
  /** "12/07" */
  dia: string;
  fotoVersao?: number;
}

/** Quem faz aniversário entre as datas (vale para qualquer ano de nascimento). */
export function aniversariantesDoPeriodo(atletas: readonly AtletaDoc[], inicio: string, fim: string): Aniversariante[] {
  const dentro = (mmdd: string) => {
    for (let ano = Number(inicio.slice(0, 4)); ano <= Number(fim.slice(0, 4)); ano++) {
      const data = `${ano}-${mmdd}`;
      if (data >= inicio && data <= fim) return data;
    }
    return null;
  };
  return atletas
    .filter((a) => (membroAtivoDaEquipe(a, "corrida") || membroAtivoDaEquipe(a, "bicicleta")) && /^\d{4}-\d{2}-\d{2}$/.test(a.dataNascimento ?? ""))
    .map((a) => ({ a, data: dentro(a.dataNascimento!.slice(5)) }))
    .filter((x): x is { a: AtletaDoc; data: string } => x.data !== null)
    .sort((x, y) => x.data.localeCompare(y.data) || x.a.nome.localeCompare(y.a.nome, "pt-BR"))
    .map(({ a, data }) => ({ id: a.id, nome: a.nome, modalidade: a.equipe as Modalidade, dia: `${data.slice(8, 10)}/${data.slice(5, 7)}`, fotoVersao: a.fotoVersao }));
}

/**
 * Período anterior para comparar: o trimestre do calendário que termina antes
 * deste começar; sem calendário, a mesma quantidade de dias logo antes.
 */
export function periodoAnterior(periodo: { inicio: string; fim: string }, trimestres: readonly { nome: string; inicio: string; fim: string }[]) {
  const dia = (iso: string, n: number) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  // Fechamento do ano: compara com o ano anterior inteiro (os trimestres dele ou as mesmas datas um ano antes).
  if (ehPeriodoAnual(periodo, trimestres)) {
    const ano = Number(periodo.inicio.slice(0, 4)) - 1;
    const doAno = anoDoCalendario(trimestres, String(ano));
    if (doAno) return { nome: String(ano), inicio: doAno.inicio, fim: doAno.fim };
    const menosUmAno = (iso: string) => `${Number(iso.slice(0, 4)) - 1}${iso.slice(4)}`.replace(/-02-29$/, "-02-28");
    return { nome: String(ano), inicio: menosUmAno(periodo.inicio), fim: menosUmAno(periodo.fim) };
  }
  const t = [...trimestres].filter((x) => x.fim < periodo.inicio).sort((a, b) => a.fim.localeCompare(b.fim)).at(-1);
  if (t) return { nome: t.nome, inicio: t.inicio, fim: t.fim };
  const dias = Math.round((Date.parse(`${periodo.fim}T12:00:00Z`) - Date.parse(`${periodo.inicio}T12:00:00Z`)) / 86_400_000);
  const fim = dia(periodo.inicio, -1);
  return { nome: "período anterior", inicio: dia(fim, -dias), fim };
}

/**
 * O ano do programa pelo calendário de premiação: do início do primeiro ao fim
 * do último trimestre daquele ano. Sem trimestres no ano, null.
 */
export function anoDoCalendario(trimestres: readonly { inicio: string; fim: string }[], ano: string) {
  const doAno = trimestres.filter((t) => t.inicio.startsWith(ano));
  if (!doAno.length) return null;
  return { inicio: doAno.map((t) => t.inicio).sort()[0], fim: doAno.map((t) => t.fim).sort().at(-1)! };
}

/** Período do fechamento do ano: o ano do calendário ou, sem ele, 1/jan a 31/dez. */
export function periodoDoAno(trimestres: readonly { inicio: string; fim: string }[], ano: string) {
  const datas = anoDoCalendario(trimestres, ano) ?? { inicio: `${ano}-01-01`, fim: `${ano}-12-31` };
  return { nome: `Ano de ${ano}`, ...datas };
}

/** O período é um ano inteiro (o do calendário ou o civil)? */
export function ehPeriodoAnual(periodo: { inicio: string; fim: string }, trimestres: readonly { inicio: string; fim: string }[]) {
  const ano = periodo.inicio.slice(0, 4);
  const doAno = periodoDoAno(trimestres, ano);
  if (periodo.inicio === doAno.inicio && periodo.fim === doAno.fim) return true;
  return periodo.inicio === `${ano}-01-01` && periodo.fim === `${ano}-12-31`;
}

/** "2º Trimestre" → "no 2º Trimestre"; "2025" → "em 2025". */
export function noPeriodo(nome: string) {
  return /^\d{4}$/.test(nome.trim()) ? `em ${nome.trim()}` : `no ${nome.trim().replace(/^(\p{Lu})(?=\p{Ll})/u, (l) => l.toLowerCase())}`;
}

/** O começo do período anterior com a mesma duração já corrida ("2º Trimestre até 12/07"). */
export function trechoEquivalente(anterior: { nome: string; inicio: string; fim: string }, inicioAtual: string, ate: string) {
  const corridos = Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${inicioAtual}T12:00:00Z`)) / 86_400_000);
  const d = new Date(`${anterior.inicio}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + corridos);
  const fim = d.toISOString().slice(0, 10);
  if (fim >= anterior.fim) return anterior;
  return { nome: `${anterior.nome} até ${fim.slice(8, 10)}/${fim.slice(5, 7)}`, inicio: anterior.inicio, fim };
}

/**
 * Destaques além do pódio: quem mais evoluiu (treinos a mais que no período
 * anterior, entre quem treinou nos dois), a maior sequência de semanas
 * treinando até o fim do período, quem mais somou km e o treino mais longo
 * de cada equipe.
 */
export function destaquesDoPeriodo(params: {
  atletas: readonly AtletaDoc[];
  atual: { corrida: ResultadoEquipe; bicicleta: ResultadoEquipe };
  /** `nome`: com o que se compara ("2º Trimestre", "2025"), dito no cartão. */
  anterior: { nome: string; corrida: ResultadoEquipe; bicicleta: ResultadoEquipe } | null;
  /** Semanas seguidas até o fim do período, por atleta. */
  sequencias: ReadonlyMap<string, number>;
  /** Dia até onde a sequência foi contada (YYYY-MM-DD). */
  sequenciaAte?: string;
  /** Atividades do período (já consolidadas), para o treino mais longo, constância e provas. */
  atividades?: readonly AtividadeConsolidada[];
}): Destaque[] {
  return [...destaquesBase(params), ...destaquesExtras(params)].sort((a, b) => ordemDoDestaque(a.id) - ordemDoDestaque(b.id));
}

function ordemDoDestaque(id: string) {
  const i = CATEGORIAS_DESTAQUE.findIndex((c) => c.id === categoriaDoDestaque(id));
  return (i < 0 ? 99 : i) * 10 + (id.endsWith("bicicleta") ? 1 : 0);
}

/** Mais treinos, mais constante (meses com treino), mais provas e o estreante com mais treinos. */
function destaquesExtras(params: Parameters<typeof destaquesDoPeriodo>[0]): Destaque[] {
  const porId = new Map(params.atletas.map((a) => [a.id, a]));
  const linhas = (["corrida", "bicicleta"] as const).flatMap((m) => params.atual[m].ranking.map((l) => ({ ...l, modalidade: m })));
  const pessoa = (l: (typeof linhas)[number]) => ({ id: l.id, nome: porId.get(l.id)?.nome ?? l.nome, modalidade: l.modalidade, fotoVersao: porId.get(l.id)?.fotoVersao });
  const nomeOrdem = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, "pt-BR");
  const out: Destaque[] = [];

  const maisTreinos = [...linhas].filter((l) => l.treinos > 0).sort((a, b) => b.treinos - a.treinos || b.pontos - a.pontos || nomeOrdem(a, b))[0];
  if (maisTreinos) {
    out.push({ id: "mais-treinos", titulo: "Mais treinos", atleta: pessoa(maisTreinos), valor: String(maisTreinos.treinos), unidade: "treinos", detalhe: `${formatPontos(maisTreinos.pontos)} pontos no período` });
  }

  if (params.atividades) {
    const meses = new Map<string, Set<string>>();
    const provas = new Map<string, number>();
    for (const a of params.atividades) {
      if (a.tipo === "treino") {
        const m = meses.get(a.atletaId) ?? new Set<string>();
        m.add(a.data.slice(0, 7));
        meses.set(a.atletaId, m);
      } else if (a.tipo === "evento") provas.set(a.atletaId, (provas.get(a.atletaId) ?? 0) + 1);
    }
    const totalMeses = new Set(params.atividades.map((a) => a.data.slice(0, 7))).size;
    const constante = linhas
      .map((l) => ({ l, n: meses.get(l.id)?.size ?? 0 }))
      .filter((x) => x.n >= 2)
      .sort((a, b) => b.n - a.n || b.l.treinos - a.l.treinos || nomeOrdem(a.l, b.l))[0];
    if (constante) {
      out.push({
        id: "constancia",
        titulo: "Mais constante",
        atleta: pessoa(constante.l),
        valor: String(constante.n),
        unidade: constante.n === totalMeses ? "meses, todos" : "meses com treino",
        detalhe: `${plural(constante.l.treinos, "treino")}, média de ${formatNumero(constante.l.treinos / Math.max(1, totalMeses), 1)} por mês`,
      });
    }
    const maisProvas = linhas
      .map((l) => ({ l, n: provas.get(l.id) ?? 0 }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || b.l.pontos - a.l.pontos || nomeOrdem(a.l, b.l))[0];
    if (maisProvas) {
      out.push({ id: "provas", titulo: "Mais provas", atleta: pessoa(maisProvas.l), valor: String(maisProvas.n), unidade: maisProvas.n === 1 ? "prova" : "provas", detalhe: "Participações em eventos do programa" });
    }
  }

  const estreante = linhas.filter((l) => l.novo && l.treinos > 0).sort((a, b) => b.treinos - a.treinos || b.pontos - a.pontos || nomeOrdem(a, b))[0];
  if (estreante) {
    out.push({ id: "estreante", titulo: "Estreante do período", atleta: pessoa(estreante), valor: String(estreante.treinos), unidade: "treinos", detalhe: "Chegou agora e já é presença" });
  }
  return out;
}

function destaquesBase(params: Parameters<typeof destaquesDoPeriodo>[0]): Destaque[] {
  const porId = new Map(params.atletas.map((a) => [a.id, a]));
  const pessoa = (id: string, modalidade: Modalidade) => {
    const a = porId.get(id);
    return { id, nome: a?.nome ?? "", modalidade, fotoVersao: a?.fotoVersao };
  };
  const linhas = (["corrida", "bicicleta"] as const).flatMap((m) => params.atual[m].ranking.map((l) => ({ ...l, modalidade: m })));
  const out: Destaque[] = [];

  if (params.anterior) {
    const antes = new Map((["corrida", "bicicleta"] as const).flatMap((m) => params.anterior![m].ranking.map((l) => [l.id, l.treinos] as const)));
    const melhor = linhas
      // Só quem treinou nos dois períodos: quem acabou de chegar não "evoluiu" de zero.
      .filter((l) => (antes.get(l.id) ?? 0) > 0)
      .map((l) => ({ l, ganho: l.treinos - (antes.get(l.id) ?? 0) }))
      .filter((x) => x.ganho > 0)
      .sort((a, b) => b.ganho - a.ganho || b.l.treinos - a.l.treinos || a.l.nome.localeCompare(b.l.nome, "pt-BR"))[0];
    if (melhor) {
      const de = antes.get(melhor.l.id) ?? 0;
      out.push({
        id: "evolucao",
        titulo: "Quem mais evoluiu",
        atleta: pessoa(melhor.l.id, melhor.l.modalidade),
        valor: `+${melhor.ganho}`,
        unidade: melhor.ganho === 1 ? "treino a mais" : "treinos a mais",
        detalhe: `${plural(melhor.l.treinos, "treino")}, contra ${de} ${noPeriodo(params.anterior.nome)}`,
      });
    }
  }

  const seq = linhas
    .map((l) => ({ l, semanas: params.sequencias.get(l.id) ?? 0 }))
    .filter((x) => x.semanas >= 2)
    .sort((a, b) => b.semanas - a.semanas || b.l.treinos - a.l.treinos || a.l.nome.localeCompare(b.l.nome, "pt-BR"))[0];
  if (seq) {
    out.push({
      id: "sequencia",
      titulo: "Maior sequência",
      atleta: pessoa(seq.l.id, seq.l.modalidade),
      valor: String(seq.semanas),
      unidade: "semanas seguidas",
      detalhe: params.sequenciaAte
        ? `Treinou toda semana até ${params.sequenciaAte.slice(8, 10)}/${params.sequenciaAte.slice(5, 7)}`
        : "Treinou toda semana, sem falhar",
    });
  }

  for (const m of ["corrida", "bicicleta"] as const) {
    const top = [...params.atual[m].ranking].filter((l) => l.km > 0).sort((a, b) => b.km - a.km || a.nome.localeCompare(b.nome, "pt-BR"))[0];
    if (top) {
      out.push({
        id: `km-${m}`,
        titulo: `Mais km na ${m === "corrida" ? "Corrida" : "Bike"}`,
        atleta: pessoa(top.id, m),
        valor: Math.round(top.km).toLocaleString("pt-BR"),
        unidade: "km",
        detalhe: `Somados em ${plural(top.treinos, "treino")}`,
      });
    }
  }

  // Treino mais longo de cada equipe: a maior distância numa única atividade (treino ou prova).
  if (params.atividades) {
    for (const m of ["corrida", "bicicleta"] as const) {
      const daEquipe = new Set(params.atual[m].ranking.map((l) => l.id));
      const maior = params.atividades
        .filter((a) => daEquipe.has(a.atletaId) && a.km > 0 && (a.tipo === "treino" || a.tipo === "evento"))
        .sort((a, b) => b.km - a.km || a.data.localeCompare(b.data))[0];
      if (!maior) continue;
      const quando = `${maior.data.slice(8, 10)}/${maior.data.slice(5, 7)}`;
      const descricao = maior.tipo === "evento" && maior.descricao && maior.descricao.length <= 26 ? maior.descricao : null;
      out.push({
        id: `longo-${m}`,
        titulo: "Treino mais longo",
        atleta: pessoa(maior.atletaId, m),
        valor: formatNumero(maior.km, 1),
        unidade: "km",
        detalhe: descricao ? `${descricao} · ${quando}` : `Num só treino, em ${quando}`,
      });
    }
  }
  return out;
}

/** Cartões por slide de destaques. Acima disso, os recordes de cada equipe vão para um segundo slide. */
export const DESTAQUES_POR_SLIDE = 4;

/** Divide os destaques em slides de até 4: os gerais primeiro, depois os de cada equipe (mais km, treino mais longo). */
export function paginarDestaques(itens: readonly Destaque[]): Destaque[][] {
  if (itens.length <= DESTAQUES_POR_SLIDE) return itens.length ? [[...itens]] : [];
  const daEquipe = (d: Destaque) => d.id.startsWith("km-") || d.id.startsWith("longo-");
  const ordemEquipe = (d: Destaque) => (d.id.endsWith("corrida") ? 0 : 1) * 2 + (d.id.startsWith("longo-") ? 1 : 0);
  const gerais = itens.filter((d) => !daEquipe(d));
  const equipes = itens.filter(daEquipe).sort((a, b) => ordemEquipe(a) - ordemEquipe(b));
  // Um cartão geral sozinho deixaria o slide vazio: ele vai com os da Corrida, e a Bike fica no segundo.
  if (gerais.length < 2) {
    const corrida = equipes.filter((d) => d.id.endsWith("corrida"));
    const bike = equipes.filter((d) => d.id.endsWith("bicicleta"));
    return [[...gerais, ...corrida], bike].filter((p) => p.length);
  }
  const paginas: Destaque[][] = [];
  for (let i = 0; i < gerais.length; i += DESTAQUES_POR_SLIDE) paginas.push(gerais.slice(i, i + DESTAQUES_POR_SLIDE));
  // Um geral sobrando sozinho vai junto com os da equipe, se couber.
  const ultima = paginas.at(-1)!;
  let restoEquipes = equipes;
  if (ultima.length < DESTAQUES_POR_SLIDE) {
    const cabe = DESTAQUES_POR_SLIDE - ultima.length;
    if (ultima.length === 1 || equipes.length <= cabe) {
      ultima.push(...equipes.slice(0, cabe));
      restoEquipes = equipes.slice(cabe);
    }
  }
  for (let i = 0; i < restoEquipes.length; i += DESTAQUES_POR_SLIDE) paginas.push(restoEquipes.slice(i, i + DESTAQUES_POR_SLIDE));
  return paginas;
}

/**
 * Números de um período para os slides de resultados, destaques e premiação.
 * A reunião tem o seu; o "ano até agora" é calculado só se alguma seção pedir.
 */
export interface BlocoDoPeriodo {
  periodo: { nome: string; inicio: string; fim: string };
  corrida: ResultadoEquipe;
  bicicleta: ResultadoEquipe;
  anterior?: { nome: string; corrida: ResultadoEquipe["totais"]; bicicleta: ResultadoEquipe["totais"] } | null;
  destaques?: { itens: Destaque[]; desafios: DesafioConcluido[] };
}

/** O ano até o fim do período da reunião: do começo do ano do calendário (ou 1º/jan) até o fim da reunião. */
export function periodoDoAnoAte(trimestres: readonly { inicio: string; fim: string }[], fim: string) {
  const ano = fim.slice(0, 4);
  const inteiro = periodoDoAno(trimestres, ano);
  if (fim >= inteiro.fim) return inteiro;
  return { nome: `Ano de ${ano}`, inicio: inteiro.inicio, fim };
}

/** Junta a configuração da reunião com os números e devolve os slides, em ordem. */
export function montarRoteiro(params: {
  reuniao: Pick<ReuniaoResultadosDoc, "periodo" | "secoes" | "livres"> & Partial<Pick<ReuniaoResultadosDoc, "textos" | "contagem" | "premios" | "ordemDosSlides" | "slidesOcultos">>;
  corrida: ResultadoEquipe;
  bicicleta: ResultadoEquipe;
  novos: NovoAtletaSlide[];
  regras: LinhaRegra[];
  periodos: PeriodoApuracao[];
  agenda: ColunaAgenda[];
  evento: { id: string; titulo: string; horario: string; inicioEm?: string | null } | null;
  pontosReuniao: number | null;
  hoje: string;
  anterior?: { nome: string; corrida: ResultadoEquipe["totais"]; bicicleta: ResultadoEquipe["totais"] } | null;
  destaques?: { itens: Destaque[]; desafios: DesafioConcluido[] };
  aniversariantes?: Aniversariante[];
  /** Números do ano até agora, para as seções marcadas com o período "ano". */
  ano?: BlocoDoPeriodo | null;
  /** Premiações com critérios já calculadas (id do prêmio → resultado). */
  premios?: Record<string, ResultadoPremio>;
  /** Nome, equipe e foto de cada atleta (blocos dos slides personalizados). */
  pessoas?: ReadonlyMap<string, PessoaDoSlide>;
  /** Calcula uma análise para o bloco "Análise" dos slides personalizados. */
  analise?: (consulta: string, linhas: number) => AnaliseNoSlide | null;
  /** Camadas livres dos slides prontos (chave do slide → camada). */
  camadas?: Record<string, CamadaDoSlide>;
  /** Desafios cadastrados (o slide "Desafios" mostra os que vêm depois do período). */
  desafios?: readonly DesafioDoc[];
  /** Dados escolhidos para o pódio comum, por atleta (id → textos). */
  detalhesDoPodio?: (detalhes: readonly DetalheDoPodio[], equipe: Modalidade, periodo: { inicio: string; fim: string }) => Map<string, string[]>;
}): SlideDef[] {
  const { reuniao } = params;
  const { periodo } = reuniao;
  const ano = periodo.fim.slice(0, 4);
  const intervalo = intervaloDeMeses(periodo.inicio, periodo.fim);
  /** "2º Trimestre · Junho a Agosto 2026": contexto no canto dos slides de números. */
  const rotuloPeriodo = `${periodo.nome} · ${intervalo.replace(/[()]/g, "")} ${ano}`;
  const livres = new Map(reuniao.livres.map((l) => [l.id, l]));
  const premios = new Map((reuniao.premios ?? []).map((p) => [p.id, p]));
  const slides: SlideDef[] = [];
  const t = (chave: ChaveTexto) => textoDoSlide(reuniao.textos, chave);
  /** Os números que a seção usa: os da reunião ou os do ano. */
  const blocoDa = (secao: SecaoReuniao) => {
    if (secao.periodo === "ano" && params.ano) {
      const p = params.ano.periodo;
      const iv = intervaloDeMeses(p.inicio, p.fim);
      return {
        nome: p.nome,
        intervalo: iv,
        rotulo: `${p.nome} · ${iv.replace(/[()]/g, "")}`,
        corrida: params.ano.corrida,
        bicicleta: params.ano.bicicleta,
        anterior: params.ano.anterior ?? null,
        destaques: params.ano.destaques,
      };
    }
    return { nome: periodo.nome, intervalo, rotulo: rotuloPeriodo, corrida: params.corrida, bicicleta: params.bicicleta, anterior: params.anterior ?? null, destaques: params.destaques };
  };

  for (const secao of reuniao.secoes) {
    if (!secao.ativo) continue;
    const k = secao.id;
    const inicio = slides.length;
    switch (secao.tipo) {
      case "contagem":
        slides.push({
          chave: k,
          tipo: "contagem",
          minutos: reuniao.contagem?.minutos ?? 5,
          inicioEm: params.evento?.inicioEm ?? null,
          evento: params.evento ? { titulo: params.evento.titulo, horario: params.evento.horario } : null,
        });
        break;
      case "capa":
        slides.push({ chave: k, tipo: "capa", ano, meses: mesesDoPeriodo(periodo.inicio, periodo.fim) });
        break;
      case "presenca":
        slides.push({ chave: k, tipo: "presenca", evento: params.evento, pontos: params.pontosReuniao });
        break;
      case "livre": {
        const l = livres.get(secao.id);
        if (!l) break;
        if (l.layout === "personalizado") {
          const numeros = (b: { corrida: ResultadoEquipe; bicicleta: ResultadoEquipe }) => ({ corrida: b.corrida, bicicleta: b.bicicleta });
          const r = resolverElementos(l.elementos ?? [], { reuniao: numeros(params), ano: params.ano ? numeros(params.ano) : null, pessoas: params.pessoas, analise: params.analise }, l.ordemEntrada);
          slides.push({ chave: k, tipo: "personalizado", livreId: l.id, fundo: validarFundo(l.fundo), elementos: r.elementos, passos: r.passos });
        } else if (l.layout === "enquete") {
          slides.push({ chave: k, tipo: "enquete", livreId: l.id, pergunta: l.titulo, opcoes: opcoesDaEnquete(l.texto), pesquisaId: l.pesquisaId ?? null });
        } else if (l.layout === "fala") {
          slides.push({ chave: k, tipo: "fala", nome: l.titulo, cargo: l.sobretitulo, frase: l.texto, imagemId: l.imagemId });
        } else if (l.layout === "retrospectiva") {
          const opcoes = opcoesDaRetrospectiva(l);
          const numeros = numerosDaRetrospectiva(opcoes, { nome: periodo.nome, corrida: params.corrida, bicicleta: params.bicicleta }, params.ano);
          slides.push({ chave: k, tipo: "retrospectiva", livreId: l.id, titulo: l.titulo, subtitulo: l.texto, opcoes, organizacao: organizacaoDaRetrospectiva(l), numeros });
        } else if (l.layout === "divisoria") {
          slides.push({ chave: k, tipo: "divisoria", sobretitulo: l.sobretitulo, titulo: l.titulo, subtitulo: l.texto, fundo: "divisoria", estilo: estiloDoLivre(l) });
        } else {
          slides.push({ chave: k, tipo: "conteudo", titulo: l.titulo, texto: l.texto, imagemId: l.imagemId, estilo: estiloDoLivre(l) });
        }
        break;
      }
      case "novos": {
        if (params.novos.length === 0) break; // ninguém novo: a seção some
        slides.push({ chave: `${k}-div`, tipo: "divisoria", sobretitulo: t("novos.sobretitulo"), titulo: t("novos.titulo"), subtitulo: "", fundo: "divisoria", chaves: { sobretitulo: "novos.sobretitulo", titulo: "novos.titulo" } });
        const paginas = Math.ceil(params.novos.length / NOVOS_POR_SLIDE);
        for (let p = 0; p < paginas; p++) {
          slides.push({
            chave: `${k}-${p}`,
            tipo: "novos",
            atletas: params.novos.slice(p * NOVOS_POR_SLIDE, (p + 1) * NOVOS_POR_SLIDE),
            pagina: p + 1,
            paginas,
          });
        }
        break;
      }
      case "regras":
        slides.push({ chave: k, tipo: "regras", regras: params.regras, periodos: params.periodos });
        break;
      case "resultados": {
        const b = blocoDa(secao);
        slides.push({ chave: `${k}-div`, tipo: "divisoria", sobretitulo: t("resultados.sobretitulo"), titulo: b.nome, subtitulo: b.intervalo, fundo: "resultados", chaves: { sobretitulo: "resultados.sobretitulo" } });
        slides.push({
          chave: k,
          tipo: "totais",
          titulo: t("resultados.titulo"),
          periodo: b.rotulo,
          corrida: b.corrida.totais,
          bicicleta: b.bicicleta.totais,
          anterior: b.anterior
            ? {
                nome: b.anterior.nome,
                treinos: b.anterior.corrida.treinos + b.anterior.bicicleta.treinos,
                pontos: b.anterior.corrida.pontos + b.anterior.bicicleta.pontos,
                km: b.anterior.corrida.km + b.anterior.bicicleta.km,
              }
            : null,
        });
        break;
      }
      case "destaques": {
        const b = blocoDa(secao);
        const categorias = categoriasDaSecao(secao);
        const escolhidos = (b.destaques?.itens ?? [])
          .filter((d) => categorias.has(categoriaDoDestaque(d.id)))
          .map((d) => {
            const nome = nomeDoDestaque(reuniao.textos, d.id);
            return nome ? { ...d, titulo: nome } : d;
          });
        const desafiosDaSecao = b.destaques?.desafios ?? [];
        if (escolhidos.length === 0 && desafiosDaSecao.length === 0) break;
        const paginas = paginarDestaques(escolhidos);
        if (!paginas.length) paginas.push([]);
        paginas.forEach((itens, i) =>
          slides.push({
            chave: paginas.length > 1 ? `${k}-${i + 1}` : k,
            tipo: "destaques",
            periodo: b.rotulo,
            itens,
            // Do ano: o título padrão vira "Destaques do ano" (um texto trocado pelo comitê vale para os dois).
            ...(secao.periodo === "ano" && !reuniao.textos?.["destaques.titulo"] ? { titulo: TITULO_DO_ANO.destaques } : {}),
            // A faixa de desafios fica no primeiro slide.
            desafios: i === 0 ? desafiosDaSecao : [],
            pagina: i + 1,
            paginas: paginas.length,
            ...(secao.revelar && secao.revelar !== "junto" ? { revelar: secao.revelar } : {}),
          }),
        );
        break;
      }
      case "aniversariantes": {
        const lista = params.aniversariantes ?? [];
        if (lista.length === 0) break; // ninguém: a seção some
        const paginas = Math.ceil(lista.length / ANIVERSARIANTES_POR_SLIDE);
        for (let pg = 0; pg < paginas; pg++) {
          slides.push({ chave: `${k}-${pg}`, tipo: "aniversariantes", atletas: lista.slice(pg * ANIVERSARIANTES_POR_SLIDE, (pg + 1) * ANIVERSARIANTES_POR_SLIDE), pagina: pg + 1, paginas });
        }
        break;
      }
      case "premiacao": {
        const b = blocoDa(secao);
        slides.push({ chave: `${k}-div`, tipo: "divisoria", sobretitulo: t("premiacao.sobretitulo"), titulo: b.nome, subtitulo: b.intervalo, fundo: "premiacao", chaves: { sobretitulo: "premiacao.sobretitulo" } });
        for (const equipe of [b.corrida, b.bicicleta]) {
          if (equipe.ranking.length === 0) continue;
          if (equipe.podio.length > 0) {
            const opc = secao.detalhesPodio;
            let detalhes: { criterio: boolean; linhas: Record<string, string[]> } | undefined;
            if (opc && (opc.criterio || opc.dados.length) && params.detalhesDoPodio) {
              const datas = secao.periodo === "ano" && params.ano ? params.ano.periodo : periodo;
              const valores = opc.dados.length ? params.detalhesDoPodio(opc.dados, equipe.modalidade, datas) : new Map<string, string[]>();
              const linhas: Record<string, string[]> = {};
              for (const d of equipe.podio) for (const a of d.atletas) linhas[a.id] = valores.get(idDoAtleta(a.id)) ?? opc.dados.map(() => "");
              detalhes = { criterio: opc.criterio, linhas };
            } else if (opc && !opc.criterio && !opc.dados.length) {
              // Escolheu não mostrar nada além dos pontos.
              detalhes = { criterio: false, linhas: {} };
            }
            slides.push({ chave: `${k}-${equipe.modalidade}-podio`, tipo: "podio", modalidade: equipe.modalidade, periodo: b.rotulo, podio: equipe.podio, ...(detalhes ? { detalhes } : {}) });
          }
          const paginasTabela = paginarClassificacao(equipe.ranking);
          paginasTabela.forEach((colunas, p) =>
            slides.push({
              chave: `${k}-${equipe.modalidade}-tab-${p}`,
              tipo: "classificacao",
              modalidade: equipe.modalidade,
              periodo: b.rotulo,
              colunas,
              pagina: p + 1,
              paginas: paginasTabela.length,
              temNovos: colunas.some((c) => c.some((l) => l.novo)),
            }),
          );
        }
        break;
      }
      case "premio": {
        const p = premios.get(secao.id);
        const r = params.premios?.[secao.id];
        if (!p || !r) break;
        const iv = intervaloDeMeses(r.periodo.inicio, r.periodo.fim).replace(/[()]/g, "");
        const pesos = pesosNormalizados(p.criterios);
        const criterios = p.criterios.map((c, i) => ({ rotulo: rotuloDoCriterio(c), peso: Math.round(pesos[i]) }));
        for (const g of r.grupos) {
          slides.push({
            chave: `${k}-${g.equipe}`,
            tipo: "premio",
            titulo: p.titulo,
            periodo: `${r.periodo.nome} · ${iv}`,
            equipe: g.equipe,
            sexo: p.sexo,
            criterios,
            colocados: g.classificacao.slice(0, p.quantidade).map((c) => ({
              posicao: c.posicao,
              atleta: { id: c.id, nome: c.nome, modalidade: c.equipe, fotoVersao: c.fotoVersao },
              nota: c.nota,
              valores: p.criterios.map((cr, i) => textoDoValor(cr, c.valores[i])),
            })),
          });
        }
        break;
      }
      case "agenda":
        slides.push({ chave: `${k}-div`, tipo: "divisoria", sobretitulo: t("agenda.sobretitulo"), titulo: ano, subtitulo: "", fundo: "agenda", chaves: { sobretitulo: "agenda.sobretitulo" } });
        if (params.agenda.length > 0) slides.push({ chave: k, tipo: "agenda", ano, colunas: params.agenda });
        break;
      case "desafios":
        slides.push({ chave: k, tipo: "desafios", ...desafiosParaOSlide(params.desafios ?? [], periodo.fim) });
        break;
      case "app":
        slides.push({ chave: k, tipo: "app" });
        break;
      case "sorteio":
        slides.push({ chave: k, tipo: "sorteio" });
        break;
      case "obrigado":
        slides.push({ chave: k, tipo: "obrigado" });
        break;
    }
    const base = nomeDaSecao(secao, livres.get(secao.id), premios.get(secao.id));
    for (let j = inicio; j < slides.length; j++) slides[j] = { ...slides[j], secaoId: k, rotulo: rotuloDoSlide(slides[j], base) };
  }
  // Ordem própria do comitê (slide a slide), completada pelos slides novos.
  slides.forEach((s, i) => (s.natural = i));
  if (reuniao.slidesOcultos?.length) {
    const ocultos = new Set(reuniao.slidesOcultos);
    slides.forEach((s) => ocultos.has(s.chave) && (s.oculto = true));
  }
  if (reuniao.ordemDosSlides?.length) {
    const porChave = new Map(slides.map((s) => [s.chave, s]));
    const ordem = aplicarOrdem(
      slides.map((s) => s.chave),
      reuniao.ordemDosSlides,
    );
    slides.splice(0, slides.length, ...ordem.map((k) => porChave.get(k)!));
  }
  if (params.camadas) {
    const numeros = (b: { corrida: ResultadoEquipe; bicicleta: ResultadoEquipe }) => ({ corrida: b.corrida, bicicleta: b.bicicleta });
    for (let j = 0; j < slides.length; j++) {
      const c = params.camadas[slides[j].chave];
      if (!c || slides[j].tipo === "personalizado") continue;
      const r = resolverElementos(c.elementos, { reuniao: numeros(params), ano: params.ano ? numeros(params.ano) : null, pessoas: params.pessoas, analise: params.analise }, c.ordemEntrada);
      slides[j] = { ...slides[j], extras: { elementos: r.elementos, passos: r.passos, ocultos: c.ocultos ?? [], ...(c.ajustes ? { ajustes: c.ajustes } : {}), ...(c.textos ? { textos: c.textos } : {}), ...(c.posicoes ? { posicoes: c.posicoes } : {}) } };
    }
  }
  return slides;
}


/** Nome da seção como aparece no roteiro. */
export function nomeDaSecao(
  secao: Pick<SecaoReuniao, "tipo"> & Partial<Pick<SecaoReuniao, "periodo">>,
  livre?: Pick<SlideLivre, "sobretitulo" | "titulo" | "layout" | "elementos">,
  premio?: Pick<PremioPersonalizado, "titulo">,
) {
  if (secao.tipo === "premio") return premio?.titulo || "Premiação";
  if (secao.tipo === "livre") {
    if (livre?.layout === "fala") return `Com a palavra · ${livre.titulo || "Pessoa"}`;
    if (livre?.layout === "retrospectiva") return livre.titulo || "Retrospectiva";
    if (livre?.layout === "personalizado") {
      const titulo = livre.elementos?.find((e) => e.tipo === "texto" && e.texto.trim());
      return titulo && titulo.tipo === "texto" ? textoSemMarcas(titulo.texto).replace(/\s+/g, " ").trim().slice(0, 60) : "Slide personalizado";
    }
    return [livre?.sobretitulo, livre?.titulo].filter(Boolean).join(" ") || "Slide livre";
  }
  if (secao.periodo === "ano" && secao.tipo in TITULO_DO_ANO) return TITULO_DO_ANO[secao.tipo as keyof typeof TITULO_DO_ANO];
  return TITULO_SECAO[secao.tipo].titulo;
}

function rotuloDoSlide(slide: SlideDef, base: string) {
  const pag = (p: number, t: number) => (t > 1 ? ` (${p}/${t})` : "");
  switch (slide.tipo) {
    case "podio":
      return `Pódio · ${modalidadeLabel[slide.modalidade]}`;
    case "classificacao":
      return `Classificação · ${modalidadeLabel[slide.modalidade]}${pag(slide.pagina, slide.paginas)}`;
    case "premio":
      return slide.equipe === "todas" ? base : `${base} · ${modalidadeLabel[slide.equipe]}`;
    case "novos":
    case "aniversariantes":
      return `${base}${pag(slide.pagina, slide.paginas)}`;
    case "divisoria":
      // Divisória que abre uma seção automática (Resultados, Premiação…).
      return slide.chave.endsWith("-div") ? `${base} · abertura` : base;
    default:
      return base;
  }
}

// ---------- antes de apresentar ----------

export interface PessoaNoSlide {
  /** Id do atleta de verdade (a parte de outra modalidade vem pelo id dele). */
  id: string;
  nome: string;
  /** Onde aparece: "1º lugar · Corrida", "Mais km · Bike", "Aniversariante". */
  onde: string;
}

/**
 * Quem aparece com destaque nos slides (pódio, destaques, prêmios, novos e
 * aniversariantes), para o comitê poder tirar alguém. A classificação
 * completa fica de fora: é longa, e quem sai do pódio sai dela junto.
 */
export function pessoasNosSlides(slides: readonly SlideDef[]): PessoaNoSlide[] {
  const mod = (m: Modalidade) => (m === "bicicleta" ? "Bike" : "Corrida");
  const out: PessoaNoSlide[] = [];
  const vistos = new Set<string>();
  const add = (id: string, nome: string, onde: string) => {
    const real = idDoAtleta(id);
    if (vistos.has(real)) return;
    vistos.add(real);
    out.push({ id: real, nome, onde });
  };
  for (const sl of slides) {
    if (sl.tipo === "podio") sl.podio.forEach((d) => d.atletas.forEach((a) => add(a.id, a.nome, `${d.posicao}º lugar · ${mod(sl.modalidade)}`)));
    else if (sl.tipo === "destaques") sl.itens.forEach((d) => add(d.atleta.id, d.atleta.nome, `${d.titulo} · ${mod(d.atleta.modalidade)}`));
    else if (sl.tipo === "premio") sl.colocados.forEach((c) => add(c.atleta.id, c.atleta.nome, `${c.posicao}º · ${sl.titulo}`));
    else if (sl.tipo === "novos") sl.atletas.forEach((a) => add(a.id, a.nome, `Novo atleta · ${mod(a.modalidade)}`));
    else if (sl.tipo === "aniversariantes") sl.atletas.forEach((a) => add(a.id, a.nome, `Aniversário em ${a.dia}`));
  }
  return out;
}

export interface Verificacao {
  id: string;
  nivel: "atencao" | "info";
  texto: string;
  detalhe?: string;
  acao?: { rotulo: string; href: string };
  /** Seção do primeiro slide com o problema (botão "Ver o slide"). */
  slide?: string;
}

/**
 * O que pode sair errado no telão: números incompletos, fotos faltando,
 * QR sem reunião, slide escrito vazio. Lista vazia = pronto para apresentar.
 */
export function verificarAntesDeApresentar(params: {
  reuniao: Pick<ReuniaoResultadosDoc, "periodo" | "secoes" | "livres" | "eventoId"> & { camadas?: Record<string, CamadaDoSlide> };
  eventos: readonly Pick<EventoDoc, "id" | "titulo" | "data" | "tipo">[];
  lancamentos: readonly Pick<HistoricoPontoDoc, "eventoId" | "estornado">[];
  /** Quem aparece com foto nos slides (pódio e novos). */
  semFoto: readonly { id: string; nome: string }[];
  hoje: string;
  /** Quem apresenta pode abrir votação (permissão Pesquisas). */
  podeEnquete?: boolean;
}): Verificacao[] {
  const { reuniao, hoje } = params;
  const { periodo } = reuniao;
  const ativa = (tipo: TipoSecao) => reuniao.secoes.some((s) => s.tipo === tipo && s.ativo);
  const out: Verificacao[] = [];

  const lancados = new Set(params.lancamentos.filter((l) => !l.estornado && l.eventoId).map((l) => l.eventoId));
  const semPontos = params.eventos
    .filter((e) => e.tipo !== "reuniao" && e.data >= periodo.inicio && e.data <= periodo.fim && e.data < hoje && !lancados.has(e.id))
    .sort((a, b) => a.data.localeCompare(b.data));
  if (semPontos.length > 0 && (ativa("resultados") || ativa("premiacao"))) {
    out.push({
      id: "eventos",
      nivel: "atencao",
      texto: semPontos.length === 1 ? "1 evento do período está sem pontos lançados" : `${semPontos.length} eventos do período estão sem pontos lançados`,
      detalhe: `O ranking e o pódio ainda não contam: ${semPontos.map((e) => e.titulo).join(", ")}.`,
      acao: { rotulo: "Lançar pontos", href: `/gestao/pontuacao?evento=${encodeURIComponent(semPontos[0].id)}` },
    });
  }

  if (hoje <= periodo.fim && (ativa("resultados") || ativa("premiacao"))) {
    const [a, m, d] = periodo.fim.split("-");
    out.push({
      id: "periodo",
      nivel: "info",
      texto: "O período ainda não terminou",
      detalhe: `Os números vão mudar até ${Number(d)}/${m}/${a}. Para apresentar o resultado fechado, escolha um período encerrado.`,
    });
  }

  if (params.semFoto.length > 0) {
    out.push({
      id: "fotos",
      nivel: "atencao",
      texto: params.semFoto.length === 1 ? "1 atleta aparece sem foto" : `${params.semFoto.length} atletas aparecem sem foto`,
      detalhe: `Nos slides, só com as iniciais: ${params.semFoto.map((a) => a.nome).join(", ")}.`,
      acao: { rotulo: `Abrir a ficha de ${params.semFoto[0].nome.split(" ")[0]}`, href: `/gestao/atletas?ficha=${encodeURIComponent(params.semFoto[0].id)}` },
    });
  }

  if (ativa("presenca") && !reuniao.eventoId) {
    out.push({
      id: "presenca",
      nivel: "atencao",
      texto: "O slide de presença está sem reunião da agenda",
      detalhe: "Sem ela, não há QR code para registrar presença. Escolha a reunião em \"Reunião da agenda\" ou desligue o slide.",
    });
  }

  const ligadasEnquete = new Set(reuniao.secoes.filter((s) => s.tipo === "livre" && s.ativo).map((s) => s.id));
  const enquetes = reuniao.livres.filter((l) => l.layout === "enquete" && ligadasEnquete.has(l.id));
  const incompletas = enquetes.filter((l) => opcoesDaEnquete(l.texto).length < 2);
  if (incompletas.length > 0) {
    out.push({ id: "enquete", nivel: "atencao", texto: "Enquete com menos de 2 opções", detalhe: `Escreva pelo menos duas opções, uma por linha: ${incompletas.map((l) => l.titulo || "Enquete").join(", ")}.` });
  } else if (enquetes.length > 0 && params.podeEnquete === false) {
    out.push({ id: "enquete", nivel: "atencao", texto: "Você não pode abrir a votação", detalhe: "A enquete usa as Pesquisas do portal: peça a um administrador a permissão Pesquisas ou apresente com quem tem." });
  }

  // Sorteio entre todos os atletas ativos não precisa do QR de presença.
  const sorteioPorPresenca = reuniao.secoes.some((x) => x.tipo === "sorteio" && x.ativo && validarConfigSorteio(x.sorteio).publico === "presentes");
  if (ativa("sorteio") && sorteioPorPresenca && !reuniao.eventoId) {
    out.push({
      id: "sorteio",
      nivel: "atencao",
      texto: "O sorteio está sem reunião da agenda",
      detalhe: "Só concorre quem registra presença pelo QR code da reunião. Escolha a reunião em \"Reunião da agenda\" ou desligue o sorteio.",
    });
  }

  const ligados = new Set(reuniao.secoes.filter((s) => s.tipo === "livre" && s.ativo).map((s) => s.id));
  const vazios = reuniao.livres.filter((l) => ligados.has(l.id) && l.layout === "conteudo" && !l.texto.trim() && !l.imagemId);
  if (vazios.length > 0) {
    out.push({
      id: "vazios",
      nivel: "atencao",
      texto: vazios.length === 1 ? "1 slide de conteúdo está vazio" : `${vazios.length} slides de conteúdo estão vazios`,
      detalhe: `Escreva o texto ou adicione uma imagem: ${vazios.map((l) => l.titulo || "sem título").join(", ")}.`,
    });
  }
  // Personalizado com bloco sem conteúdo: no telão ele some (fica um buraco no slide).
  const incompletos = reuniao.livres.filter(
    (l) =>
      ligados.has(l.id) &&
      l.layout === "personalizado" &&
      (l.elementos ?? []).some((e) => (e.tipo === "atleta" && !e.atletaId) || (e.tipo === "imagem" && !e.imagemId) || (e.tipo === "fotos" && e.atletaIds.length === 0)),
  );
  if (incompletos.length > 0) {
    out.push({
      id: "personalizado",
      nivel: "atencao",
      texto: incompletos.length === 1 ? "1 slide personalizado tem bloco sem conteúdo" : `${incompletos.length} slides personalizados têm blocos sem conteúdo`,
      detalhe: `Escolha o atleta, a imagem ou as fotos (ou apague o bloco): ${incompletos.map((l) => nomeDaSecao({ tipo: "livre" }, l)).join(", ")}.`,
    });
  }
  // Revisão de design: o que um designer apontaria nos slides com elementos.
  const comElementos: { secao: string; nome: string; elementos: ElementoSlide[] }[] = [
    ...reuniao.livres.filter((l) => ligados.has(l.id) && l.layout === "personalizado").map((l) => ({ secao: l.id, nome: nomeDaSecao({ tipo: "livre" }, l), elementos: l.elementos ?? [] })),
    ...Object.entries(reuniao.camadas ?? {}).flatMap(([chave, c]) => {
      // A chave da camada é a do slide: começa com o id da seção.
      const s = reuniao.secoes.filter((x) => x.ativo && (chave === x.id || chave.startsWith(x.id))).sort((a, b) => b.id.length - a.id.length)[0];
      return s && c.elementos.length ? [{ secao: s.id, nome: nomeDaSecao(s, reuniao.livres.find((l) => l.id === s.id)), elementos: c.elementos }] : [];
    }),
  ];
  const AVISOS_DE_DESIGN: Record<ProblemaDeDesign, { nivel: Verificacao["nivel"]; texto: string; detalhe: string }> = {
    cortado: { nivel: "atencao", texto: "Texto que não cabe na caixa", detalhe: "Aumente a caixa ou diminua a fonte" },
    sobreposto: { nivel: "atencao", texto: "Blocos um em cima do outro", detalhe: "Afaste-os ou use as Ideias de design" },
    fora: { nivel: "atencao", texto: "Elemento saindo da borda do slide", detalhe: "Traga-o para dentro do slide" },
    pequeno: { nivel: "info", texto: "Letra pequena para o telão", detalhe: "Quem está no fundo da sala pode não conseguir ler" },
  };
  const porProblema = new Map<ProblemaDeDesign, { secao: string; nome: string }[]>();
  for (const s of comElementos) for (const p of problemasDeDesign(s.elementos)) porProblema.set(p, [...(porProblema.get(p) ?? []), s]);
  for (const [p, onde] of porProblema) {
    const a = AVISOS_DE_DESIGN[p];
    out.push({ id: `design-${p}`, nivel: a.nivel, texto: a.texto, detalhe: `${a.detalhe}: ${[...new Set(onde.map((o) => o.nome))].join(", ")}.`, slide: onde[0].secao });
  }

  const falasSemNome = reuniao.livres.filter((l) => ligados.has(l.id) && l.layout === "fala" && !l.titulo.trim());
  if (falasSemNome.length > 0) {
    out.push({ id: "fala", nivel: "atencao", texto: "Slide \"Com a palavra\" sem o nome da pessoa", detalhe: "Escreva o nome (e, se quiser, a foto e uma linha de apoio) no roteiro." });
  }
  if (reuniao.livres.some((l) => ligados.has(l.id) && l.layout === "retrospectiva")) {
    out.push({
      id: "retrospectiva",
      nivel: "info",
      texto: "Retrospectiva: deixe a pasta de fotos no computador da apresentação",
      detalhe: "As fotos não ficam no portal. Ao chegar no slide, toque em \"Escolher a pasta de fotos\" (fotos em JPG, PNG ou WebP).",
    });
  }
  return out;
}

/** Períodos de apuração do ano (slide de regras), a partir do calendário de premiação. */
export function periodosDeApuracao(
  trimestres: readonly { nome: string; inicio: string; fim: string }[],
  ano: string,
  hoje: string,
): PeriodoApuracao[] {
  return trimestres
    .filter((t) => t.inicio.startsWith(ano) || t.fim.startsWith(ano))
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .slice(0, 4)
    .map((t) => ({
      nome: t.nome,
      intervalo: intervaloDeMeses(t.inicio, t.fim).replace(/[()]/g, ""),
      situacao: hoje > t.fim ? "fechado" : hoje >= t.inicio ? "andamento" : "proximo",
    }));
}

// ---------- sorteio ----------

/** Escolhe um entre os elegíveis com o número aleatório dado (em [0, 1)). */
export function sortearEntre<T>(elegiveis: readonly T[], aleatorio: () => number): T | null {
  if (elegiveis.length === 0) return null;
  const i = Math.min(elegiveis.length - 1, Math.floor(aleatorio() * elegiveis.length));
  return elegiveis[i];
}

// ---------- resumo para os atletas ----------

const ORDINAL = ["1º", "2º", "3º"];

/**
 * Texto da notícia "Resultados do período" para mandar aos atletas depois da
 * reunião: números das equipes, pódio, destaques e desafios. Só texto (a notícia
 * não leva anexo); o PDF continua sendo baixado à parte.
 */
export function resumoParaAtletas(params: {
  periodo: { nome: string };
  corrida: ResultadoEquipe;
  bicicleta: ResultadoEquipe;
  destaques?: readonly Destaque[];
  desafios?: readonly DesafioConcluido[];
  novos?: number;
  /** O período ainda não terminou: os números são parciais. */
  parcial?: boolean;
}): { titulo: string; resumo: string; corpo: string } {
  const { periodo, corrida, bicicleta } = params;
  const equipes = [corrida, bicicleta].filter((e) => e.totais.treinos > 0);
  const treinos = corrida.totais.treinos + bicicleta.totais.treinos;
  const km = corrida.totais.km + bicicleta.totais.km;
  const titulo = `Resultados do ${periodo.nome}`;
  const resumo =
    treinos > 0
      ? `Juntos, somamos ${plural(treinos, "treino")} e ${formatKmTotal(km)}${params.parcial ? " até agora" : ""}. Veja o pódio e os destaques do período.`
      : `Os resultados do ${periodo.nome} já estão no ranking do portal.`;

  const blocos: string[] = [];
  for (const e of equipes) {
    const linhas = [
      modalidadeLabel[e.modalidade],
      `${plural(e.totais.atletas, "atleta")} · ${plural(e.totais.treinos, "treino")} · ${formatKmTotal(e.totais.km)}`,
    ];
    for (const d of e.podio.slice(0, 3)) {
      const nomes = d.atletas.map((a) => a.nome).join(", ");
      const extra = d.total > d.atletas.length ? ` e mais ${d.total - d.atletas.length}` : "";
      const pontos = d.atletas[0] ? ` (${formatPontos(d.atletas[0].pontos)} pts)` : "";
      linhas.push(`${ORDINAL[d.posicao - 1] ?? `${d.posicao}º`} ${nomes}${extra}${pontos}`);
    }
    blocos.push(linhas.join("\n"));
  }

  const destaques = params.destaques ?? [];
  if (destaques.length) {
    blocos.push(["Destaques", ...destaques.map((d) => `${d.titulo}${d.id.startsWith("longo-") ? ` na ${modalidadeLabel[d.atleta.modalidade]}` : ""}: ${d.atleta.nome}, ${d.valor} ${d.unidade}`)].join("\n"));
  }
  const desafios = (params.desafios ?? []).filter((d) => d.participantes > 0);
  if (desafios.length) {
    blocos.push(
      ["Desafios", ...desafios.map((d) => `${d.titulo}: ${d.concluidos} de ${plural(d.participantes, "participante")} ${d.concluidos === 1 ? "concluiu" : "concluíram"}`)].join("\n"),
    );
  }
  if (params.novos) blocos.push(`Boas-vindas ${params.novos === 1 ? "ao atleta novo" : `aos ${params.novos} atletas novos`} que chegaram no período.`);
  blocos.push(params.parcial ? "O período ainda está em andamento: siga registrando seus treinos." : "Obrigado a todos que treinaram e registraram. Bora para o próximo!");

  return { titulo, resumo, corpo: blocos.join("\n\n") };
}
