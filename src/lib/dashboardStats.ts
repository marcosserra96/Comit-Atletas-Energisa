import { ateTerceiroLugar } from "@/lib/rankingPosition";
import { dataIsoLocal } from "@/lib/date";
import { ehMembroDoElenco } from "@/lib/labels";
import { perfilAtletaVisivel } from "@/lib/athleteVisibility";
import { separarPorModalidade } from "@/lib/modalidade";
import { consolidarAtividades, regrasDeTreino, type AtividadeConsolidada } from "@/lib/activityConsolidation";
import type {
  AtletaDoc,
  DespesaDoc,
  EventoDoc,
  HistoricoMensalDoc,
  HistoricoPontoDoc,
  Modalidade,
  RegraPontuacaoDoc,
} from "@/lib/types";
import { formatPontos, plural, formatKmTotal } from "@/lib/format";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export interface ModalidadeStats {
  total: number;
  engajamento: number;
  ativos30d: number;
  inativos: number;
  participacoes: number;
  pontos: number;
  /** Pontos divididos pelo número de atletas da modalidade. */
  media: number;
  km: number;
  /** `pontuacaoTotal` aqui é a pontuação calculada, a mesma do Ranking geral. */
  top: AtletaDoc | undefined;
  inativosList: AtletaDoc[];
}

export interface EstatisticasDashboard {
  ativosCount: number;
  ativosRecentesCount: number;
  engajamento30d: number;
  participacoesTotal: number;
  kmTotal: number;
  investimentoTotal: number;
  custoPorAtleta: number;
  custoParticipacao: number;
  custoKm: number;
  bike: ModalidadeStats;
  corrida: ModalidadeStats;
  /** Até 3 atletas; `pontuacaoTotal` é a pontuação calculada, a mesma do Ranking geral. */
  podioBike: AtletaDoc[];
  podioCorrida: AtletaDoc[];
  filaAguardando: number;
  /** Quem está nas filas de espera, na ordem de entrada. */
  filaLista: AtletaDoc[];
  seriesMensal: { label: string; count: number }[];
  /** Atletas ativos que nunca tiveram nenhuma participação registrada. */
  atletasSemAtividade: number;
  atletasSemAtividadeLista: AtletaDoc[];
  /** Eventos que já ocorreram (últimos 7 dias) e ainda não tiveram pontos lançados. */
  eventosPendentesLancamento: number;
  eventosPendentesLista: EventoDoc[];
  /** Critérios de pontuação nunca usados em nenhum lançamento. */
  regrasSemUso: number;
  regrasSemUsoLista: RegraPontuacaoDoc[];
  modalidadeMaisKm: "Bike" | "Corrida" | "—";
  analisesExecutivas: string[];
  /** Custos lançados só com o ano (sem mês) que ficaram fora de um período menor que o ano. */
  custosSemMesFora: number;
}

/** Período da tela de início (datas aaaa-mm-dd); null = todo o histórico. */
export interface PeriodoDashboard {
  de: string;
  ate: string;
}

const mesIso = (ano: number, mes: number) => `${ano}-${String(mes).padStart(2, "0")}`;

/**
 * Custo realizado de uma despesa dentro do período: mensalidades pelo mês de
 * cada parcela; despesa com mês pelo mês; despesa só com o ano entra quando o
 * período cobre o ano inteiro (senão fica fora e é contada à parte).
 */
export function custoNoPeriodo(d: DespesaDoc, periodo: PeriodoDashboard | null): { valor: number; semMesFora: boolean } {
  if (!periodo) return { valor: d.totalRealizado || 0, semMesFora: false };
  const deMes = periodo.de.slice(0, 7);
  const ateMes = periodo.ate.slice(0, 7);
  const ano = Number(d.anoReferencia);
  if (!ano) return { valor: 0, semMesFora: false };
  const dentro = (mes: number) => {
    const m = mesIso(ano, mes);
    return m >= deMes && m <= ateMes;
  };
  if (d.recorrente && d.parcelas?.length) return { valor: d.parcelas.filter((p) => dentro(p.mes)).reduce((t, p) => t + (p.valorPago || 0), 0), semMesFora: false };
  if (d.mesReferencia) return { valor: dentro(d.mesReferencia) ? d.totalRealizado || 0 : 0, semMesFora: false };
  const anoTodo = periodo.de <= `${ano}-01-01` && periodo.ate >= `${ano}-12-31`;
  if (anoTodo) return { valor: d.totalRealizado || 0, semMesFora: false };
  const tocaOAno = periodo.de <= `${ano}-12-31` && periodo.ate >= `${ano}-01-01`;
  return { valor: 0, semMesFora: tocaOAno && (d.totalRealizado || 0) > 0 };
}

/** Os meses do gráfico de evolução: os do período até o mês atual (no máximo 24); sem período, os últimos 12. */
export function mesesDoGrafico(periodo: PeriodoDashboard | null, hoje: Date): { prefixo: string; mes: number; ano: number }[] {
  const atual = mesIso(hoje.getFullYear(), hoje.getMonth() + 1);
  const fim = periodo ? (periodo.ate.slice(0, 7) < atual ? periodo.ate.slice(0, 7) : atual) : atual;
  let ini = periodo ? periodo.de.slice(0, 7) : null;
  const lista: { prefixo: string; mes: number; ano: number }[] = [];
  let [a, m] = fim.split("-").map(Number);
  const limite = periodo ? 24 : 12;
  while (lista.length < limite) {
    const prefixo = mesIso(a, m);
    if (ini && prefixo < ini) break;
    lista.unshift({ prefixo, mes: m, ano: a });
    m -= 1;
    if (m === 0) {
      m = 12;
      a -= 1;
    }
  }
  if (!lista.length && ini) {
    ini = null;
    const [ay, am] = periodo!.de.slice(0, 7).split("-").map(Number);
    lista.push({ prefixo: mesIso(ay, am), mes: am, ano: ay });
  }
  return lista;
}

export function calcularEstatisticasDashboard(params: {
  atletas: AtletaDoc[];
  lancamentos: HistoricoPontoDoc[];
  resumosMensais?: HistoricoMensalDoc[];
  despesas: DespesaDoc[];
  eventos: EventoDoc[];
  regras: RegraPontuacaoDoc[];
  /** Período dos totais, do pódio e do gráfico (null = tudo). O engajamento é sempre dos últimos 30 dias. */
  periodo?: PeriodoDashboard | null;
}): EstatisticasDashboard {
  const { atletas, lancamentos, resumosMensais = [], despesas, eventos, regras } = params;
  const periodo = params.periodo ?? null;
  const naData = (data: string) => !periodo || (data >= periodo.de && data <= periodo.ate);
  const naCompetencia = (c: string) => !periodo || (c >= periodo.de.slice(0, 7) && c <= periodo.ate.slice(0, 7));
  const regrasTreino = regrasDeTreino(regras);
  const hoje = new Date();
  const ha30dias = new Date(hoje.getTime() - 30 * 24 * 60 * 60 * 1000);
  const iso30 = dataIsoLocal(ha30dias);

  const atletasProgram = atletas.filter(
    (a) => perfilAtletaVisivel(a) && ehMembroDoElenco(a.equipe),
  );
  const atletaIdsVisiveis = new Set(atletasProgram.map((atleta) => atleta.id));
  // Atleta na fila de espera ainda não entrou no programa — não conta como
  // ativo em nenhuma estatística (engajamento, pódio, ranking, etc.), mesmo
  // que o campo "ativo" esteja com valor incorreto para ele.
  const ativos = atletasProgram.filter((a) => a.ativo && a.equipe !== "fila_bicicleta" && a.equipe !== "fila_corrida");

  const validos = lancamentos.filter(
    (l) => !l.estornado && atletaIdsVisiveis.has(l.atletaId),
  );
  const regrasUsadas = new Set(validos.map((l) => l.regraId));
  const resumosValidos = resumosMensais.filter((item) => atletaIdsVisiveis.has(item.atletaId));

  // Mesma consolidação do Ranking: cada atividade conta uma vez, soma os pontos
  // de todas as regras e usa a maior quilometragem informada. Faltas
  // justificadas não contam como atividade.
  const lancamentosPorAtleta = new Map<string, HistoricoPontoDoc[]>();
  for (const l of validos) {
    const lista = lancamentosPorAtleta.get(l.atletaId) ?? [];
    lista.push(l);
    lancamentosPorAtleta.set(l.atletaId, lista);
  }
  const atividadesPorAtleta = new Map<string, AtividadeConsolidada[]>();
  const participacoesPorAtleta = new Map<string, number>();
  const kmPorAtleta = new Map<string, number>();
  const pontosPorAtleta = new Map<string, number>();
  const ultimoPorAtleta = new Map<string, string>();
  for (const [atletaId, lista] of lancamentosPorAtleta) {
    const todas = consolidarAtividades(lista, regrasTreino);
    if (todas.length === 0) continue;
    // A última atividade (engajamento de 30 dias) olha tudo; os totais, só o período.
    ultimoPorAtleta.set(atletaId, todas.reduce((u, a) => (a.data > u ? a.data : u), ""));
    atividadesPorAtleta.set(atletaId, todas);
    const atividades = todas.filter((a) => naData(a.data));
    if (atividades.length === 0) continue;
    participacoesPorAtleta.set(atletaId, atividades.length);
    kmPorAtleta.set(atletaId, atividades.reduce((t, a) => t + a.km, 0));
    pontosPorAtleta.set(atletaId, atividades.reduce((t, a) => t + a.pontos, 0));
  }

  // Histórico mensal complementa os totais gerais, mas não "fabrica" uma
  // última data de atividade para os indicadores de 30 dias.
  for (const resumo of resumosValidos) {
    if (!naCompetencia(resumo.competencia)) continue;
    participacoesPorAtleta.set(
      resumo.atletaId,
      (participacoesPorAtleta.get(resumo.atletaId) ?? 0) + (resumo.treinos || 0),
    );
    kmPorAtleta.set(
      resumo.atletaId,
      (kmPorAtleta.get(resumo.atletaId) ?? 0) + (resumo.km || 0),
    );
    pontosPorAtleta.set(
      resumo.atletaId,
      (pontosPorAtleta.get(resumo.atletaId) ?? 0) + (resumo.pontos || 0),
    );
  }
  // Por modalidade: quem trocou conta cada ponto onde estava no dia (a parte
  // da modalidade anterior é uma "fatia" com id próprio).
  const sep = separarPorModalidade({ atletas: ativos, lancamentos: validos, resumos: resumosValidos });
  const fatiaPontos = new Map<string, number>();
  const fatiaKm = new Map<string, number>();
  const fatiaParticipacoes = new Map<string, number>();
  const somar = (m: Map<string, number>, id: string, v: number) => m.set(id, (m.get(id) ?? 0) + v);
  for (const a of consolidarAtividades(sep.lancamentos, regrasTreino)) {
    if (!naData(a.data)) continue;
    somar(fatiaPontos, a.atletaId, a.pontos);
    somar(fatiaKm, a.atletaId, a.km);
    somar(fatiaParticipacoes, a.atletaId, 1);
  }
  for (const r of sep.resumos) {
    if (!naCompetencia(r.competencia)) continue;
    somar(fatiaPontos, r.atletaId, r.pontos || 0);
    somar(fatiaKm, r.atletaId, r.km || 0);
    somar(fatiaParticipacoes, r.atletaId, r.treinos || 0);
  }
  const pontosNaModalidade = (fatia: AtletaDoc) => fatiaPontos.get(fatia.id) ?? 0;
  const porPontosNaModalidade = (a: AtletaDoc, b: AtletaDoc) => pontosNaModalidade(b) - pontosNaModalidade(a) || a.nome.localeCompare(b.nome, "pt-BR");
  const comPontosNaModalidade = (fatia: AtletaDoc): AtletaDoc => ({ ...fatia, pontuacaoTotal: pontosNaModalidade(fatia) });

  const pontosDe = (atleta: AtletaDoc) => pontosPorAtleta.get(atleta.id) ?? 0;
  /** Cópia do atleta com a pontuação calculada, para pódio e relatórios. */
  const comPontos = (atleta: AtletaDoc): AtletaDoc => ({ ...atleta, pontuacaoTotal: pontosDe(atleta) });
  const porPontos = (a: AtletaDoc, b: AtletaDoc) =>
    pontosDe(b) - pontosDe(a) || a.nome.localeCompare(b.nome, "pt-BR");

  const participacoesTotal = [...participacoesPorAtleta.values()].reduce((s, v) => s + v, 0);
  const kmTotal = [...kmPorAtleta.values()].reduce((s, v) => s + v, 0);
  const custos = despesas.map((d) => custoNoPeriodo(d, periodo));
  const investimentoTotal = custos.reduce((s, c) => s + c.valor, 0);
  const custosSemMesFora = custos.filter((c) => c.semMesFora).length;

  const ativosRecentes = ativos.filter((a) => {
    const ultimo = ultimoPorAtleta.get(a.id);
    return ultimo && ultimo >= iso30;
  });
  const engajamento30d = ativos.length > 0 ? Math.round((ativosRecentes.length / ativos.length) * 100) : 0;

  function porModalidade(mod: Modalidade): ModalidadeStats {
    const grupo = ativos.filter((a) => a.equipe === mod);
    const recentes = grupo.filter((a) => {
      const ultimo = ultimoPorAtleta.get(a.id);
      return ultimo && ultimo >= iso30;
    });
    const fatias = sep.atletas.filter((a) => a.equipe === mod);
    const participacoes = fatias.reduce((s, a) => s + (fatiaParticipacoes.get(a.id) ?? 0), 0);
    const pontos = fatias.reduce((s, a) => s + pontosNaModalidade(a), 0);
    const km = fatias.reduce((s, a) => s + (fatiaKm.get(a.id) ?? 0), 0);
    const primeiro = [...fatias].sort(porPontosNaModalidade).find((a) => pontosNaModalidade(a) > 0);
    const top = primeiro ? comPontosNaModalidade(primeiro) : undefined;
    const inativos = grupo.filter((a) => {
      const ultimo = ultimoPorAtleta.get(a.id);
      return !ultimo || ultimo < iso30;
    });
    return {
      total: grupo.length,
      engajamento: grupo.length > 0 ? Math.round((recentes.length / grupo.length) * 100) : 0,
      ativos30d: recentes.length,
      inativos: inativos.length,
      participacoes,
      pontos,
      media: grupo.length > 0 ? Math.round(pontos / grupo.length) : 0,
      km,
      top,
      inativosList: inativos,
    };
  }

  const bike = porModalidade("bicicleta");
  const corrida = porModalidade("corrida");

  // Do 1º ao 3º lugar (com empate, podem ser mais de 3 nomes).
  const podio = (mod: Modalidade) =>
    ateTerceiroLugar(
      sep.atletas.filter((a) => a.equipe === mod && pontosNaModalidade(a) > 0).sort(porPontosNaModalidade),
      pontosNaModalidade,
    ).map(comPontosNaModalidade);

  const custoParticipacao = participacoesTotal > 0 ? investimentoTotal / participacoesTotal : 0;
  const custoKm = kmTotal > 0 ? investimentoTotal / kmTotal : 0;
  const custoPorAtleta = ativos.length > 0 ? investimentoTotal / ativos.length : 0;

  const filaLista = atletasProgram
    .filter((a) => a.equipe === "fila_bicicleta" || a.equipe === "fila_corrida")
    .sort((a, b) => (a.ordemFila ?? 1e9) - (b.ordemFila ?? 1e9) || a.nome.localeCompare(b.nome, "pt-BR"));
  const filaAguardando = filaLista.length;

  const meses = mesesDoGrafico(periodo, hoje);
  const variosAnos = new Set(meses.map((m) => m.ano)).size > 1;
  const seriesMensal = meses.map(({ prefixo, mes, ano }) => {
    let count = 0;
    for (const atividades of atividadesPorAtleta.values()) {
      count += atividades.filter((a) => a.data.startsWith(prefixo)).length;
    }
    count += resumosValidos
      .filter((item) => item.competencia === prefixo)
      .reduce((total, item) => total + (item.treinos || 0), 0);
    return { label: variosAnos && mes === 1 ? `${MESES[0]}/${String(ano).slice(2)}` : MESES[mes - 1], count };
  });

  const atletasSemAtividadeLista = ativos
    .filter((a) => !participacoesPorAtleta.has(a.id))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const atletasSemAtividade = atletasSemAtividadeLista.length;

  const eventosLancados = new Set(validos.filter((l) => l.eventoId).map((l) => l.eventoId));
  const limiteInferior = new Date(hoje);
  limiteInferior.setDate(limiteInferior.getDate() - 7);
  const isoHoje = dataIsoLocal(hoje);
  const isoLimite = dataIsoLocal(limiteInferior);
  const eventosPendentesLista = eventos
    // Cancelado não tem pontos a lançar.
    .filter((e) => !e.cancelado && !eventosLancados.has(e.id) && e.data < isoHoje && e.data >= isoLimite)
    .sort((a, b) => b.data.localeCompare(a.data));
  const eventosPendentesLancamento = eventosPendentesLista.length;

  const regrasSemUsoLista = regras.filter((r) => !regrasUsadas.has(r.id));
  const regrasSemUso = regrasSemUsoLista.length;

  const modalidadeMaisKm: EstatisticasDashboard["modalidadeMaisKm"] =
    bike.km === 0 && corrida.km === 0 ? "—" : bike.km >= corrida.km ? "Bike" : "Corrida";

  const mediaKmPorAtleta = ativos.length > 0 ? kmTotal / ativos.length : 0;
  const mediaPontosPorParticipacao = participacoesTotal > 0 ? (bike.pontos + corrida.pontos) / participacoesTotal : 0;

  const analisesExecutivas = [
    `Engajamento recente em ${engajamento30d}%, considerando atletas com atividade nos últimos 30 dias.`,
    `Foram registradas ${participacoesTotal} participações e ${formatKmTotal(kmTotal)} acumulados no período analisado.`,
    `Média de ${formatKmTotal(mediaKmPorAtleta)} por atleta ativo e ${formatPontos(mediaPontosPorParticipacao)} pontos por participação.`,
    atletasSemAtividade > 0
      ? `${plural(atletasSemAtividade, "atleta ativo", "atletas ativos")} ainda ${atletasSemAtividade === 1 ? "não possui" : "não possuem"} participação registrada.`
      : `Todos os atletas ativos possuem ao menos uma participação registrada.`,
    `Modalidade com maior volume de KM: ${modalidadeMaisKm}.`,
  ];

  return {
    ativosCount: ativos.length,
    ativosRecentesCount: ativosRecentes.length,
    engajamento30d,
    participacoesTotal,
    kmTotal,
    investimentoTotal,
    custoPorAtleta,
    custoParticipacao,
    custoKm,
    bike,
    corrida,
    podioBike: podio("bicicleta"),
    podioCorrida: podio("corrida"),
    filaAguardando,
    filaLista,
    seriesMensal,
    atletasSemAtividade,
    atletasSemAtividadeLista,
    eventosPendentesLancamento,
    eventosPendentesLista,
    regrasSemUso,
    regrasSemUsoLista,
    modalidadeMaisKm,
    analisesExecutivas,
    custosSemMesFora,
  };
}
