/**
 * Resumo do dia da tela de início do comitê: uma vez por dia, a IA (Haiku) lê
 * os números do programa e escreve o que mais importa, com 2 ou 3 ações. Ela
 * só recebe números agregados e títulos de eventos (nenhum nome de atleta);
 * os nomes, quando precisa, quem mostra é o portal pelos atalhos.
 */

import { calcularEstatisticasDashboard } from "@/lib/dashboardStats";
import type { AtletaDoc, DespesaDoc, EventoDoc, HistoricoMensalDoc, HistoricoPontoDoc, RegraPontuacaoDoc } from "@/lib/types";

export interface FatosDoResumo {
  hoje: string;
  diaDaSemana: string;
  ativos: { total: number; corrida: number; bike: number };
  engajamento30d: { geral: number; corrida: number; bike: number };
  aderencia30d: { corrida: number | null; bike: number | null };
  parados30d: { corrida: number; bike: number };
  /** Mês até hoje × mês passado até o mesmo dia. */
  mes: { participacoes: number; participacoesAntes: number; km: number; kmAntes: number };
  /** Ano até hoje × ano passado até a mesma data. */
  ano: { participacoes: number; participacoesAntes: number; km: number; kmAntes: number; semParticipacao: number };
  /** Participações dos últimos 6 meses (o último é o atual, incompleto). */
  ultimosMeses: { mes: string; participacoes: number }[];
  proximosEventos: { titulo: string; data: string; emDias: number; confirmados: number }[];
  trimestre: { nome: string; diasParaAcabar: number } | null;
  /** Já aparecem no painel de atenção (a IA não repete). */
  pendencias: { pedidosDeAcesso: number; eventosSemPontos: number; filaDeEspera: number };
}

export type Atalho = "lembrete_parados" | "agenda" | "analises" | "pontuacao" | "atletas" | "notificacoes" | "reuniao";

export const ATALHOS: Record<Atalho, { href: string; rotulo: string }> = {
  /** Abre a lista de parados do painel de atenção, com o lembrete. */
  lembrete_parados: { href: "/gestao", rotulo: "Avisar os parados" },
  agenda: { href: "/gestao/eventos", rotulo: "Abrir a agenda" },
  analises: { href: "/gestao/analises", rotulo: "Abrir as análises" },
  pontuacao: { href: "/gestao/pontuacao", rotulo: "Lançar pontos" },
  atletas: { href: "/gestao/atletas", rotulo: "Ver atletas" },
  notificacoes: { href: "/gestao/notificacoes", rotulo: "Mandar um aviso" },
  reuniao: { href: "/gestao/reuniao", rotulo: "Preparar a reunião" },
};

export interface ResumoDoDia {
  manchete: string;
  destaques: { texto: string; tom: "bom" | "atencao" | "neutro" }[];
  acoes: { texto: string; atalho: Atalho | null }[];
}

export interface ResumoGuardado extends ResumoDoDia {
  dia: string;
  geradoEm: number;
}

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/** Os números que a IA recebe (calculados do mesmo jeito que o resto da tela). */
export function montarFatos(p: {
  hoje: Date;
  atletas: AtletaDoc[];
  lancamentos: HistoricoPontoDoc[];
  resumosMensais: HistoricoMensalDoc[];
  despesas: DespesaDoc[];
  eventos: EventoDoc[];
  regras: RegraPontuacaoDoc[];
  aderencia30d: { corrida: number | null; bicicleta: number | null };
  trimestres: { nome: string; inicio: string; fim: string }[];
  pedidosDeAcesso: number;
}): FatosDoResumo {
  const hoje = iso(p.hoje);
  const base = { atletas: p.atletas, lancamentos: p.lancamentos, resumosMensais: p.resumosMensais, despesas: p.despesas, eventos: p.eventos, regras: p.regras };
  const calc = (de: string, ate: string) => calcularEstatisticasDashboard({ ...base, periodo: { de, ate } });
  const y = p.hoje.getFullYear();
  const m = p.hoje.getMonth();
  const dia = p.hoje.getDate();
  const mesAtual = calc(iso(new Date(y, m, 1)), hoje);
  const ultimoDiaMesPassado = new Date(y, m, 0).getDate();
  const mesPassado = calc(iso(new Date(y, m - 1, 1)), iso(new Date(y, m - 1, Math.min(dia, ultimoDiaMesPassado))));
  const anoAtual = calc(`${y}-01-01`, hoje);
  const anoPassado = calc(`${y - 1}-01-01`, iso(new Date(y - 1, m, dia)));
  const geral = calcularEstatisticasDashboard({ ...base, periodo: null });
  const ultimosMeses = Array.from({ length: 6 }, (_, i) => {
    const ref = new Date(y, m - (5 - i), 1);
    const fim = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
    return { mes: `${MESES[ref.getMonth()]}/${String(ref.getFullYear()).slice(2)}`, participacoes: calc(iso(ref), iso(fim > p.hoje ? p.hoje : fim)).participacoesTotal };
  });
  const tri = p.trimestres.find((t) => t.inicio <= hoje && t.fim >= hoje);
  return {
    hoje,
    diaDaSemana: DIAS[p.hoje.getDay()],
    ativos: { total: geral.ativosCount, corrida: geral.corrida.total, bike: geral.bike.total },
    engajamento30d: { geral: geral.engajamento30d, corrida: geral.corrida.engajamento, bike: geral.bike.engajamento },
    aderencia30d: { corrida: p.aderencia30d.corrida, bike: p.aderencia30d.bicicleta },
    parados30d: { corrida: geral.corrida.inativos, bike: geral.bike.inativos },
    mes: { participacoes: mesAtual.participacoesTotal, participacoesAntes: mesPassado.participacoesTotal, km: Math.round(mesAtual.kmTotal), kmAntes: Math.round(mesPassado.kmTotal) },
    ano: { participacoes: anoAtual.participacoesTotal, participacoesAntes: anoPassado.participacoesTotal, km: Math.round(anoAtual.kmTotal), kmAntes: Math.round(anoPassado.kmTotal), semParticipacao: anoAtual.atletasSemAtividade },
    ultimosMeses,
    proximosEventos: p.eventos
      .filter((e) => !e.cancelado && e.data >= hoje && diasEntre(hoje, e.data) <= 14)
      .slice(0, 6)
      .map((e) => ({ titulo: e.titulo.slice(0, 80), data: e.data, emDias: diasEntre(hoje, e.data), confirmados: e.inscritos?.length ?? 0 })),
    trimestre: tri ? { nome: tri.nome, diasParaAcabar: diasEntre(hoje, tri.fim) } : null,
    pendencias: { pedidosDeAcesso: p.pedidosDeAcesso, eventosSemPontos: geral.eventosPendentesLancamento, filaDeEspera: geral.filaAguardando },
  };
}

export const REGRAS_DO_RESUMO = `Você escreve o "Resumo do dia" da tela inicial do comitê de um programa de atletas de corrida e bike de uma empresa (Energisa). Quem lê são os membros do comitê, de manhã, em poucos segundos.
Você recebe só números agregados (nenhum nome de atleta) e devolve, pela ferramenta escrever_resumo:
- "manchete": uma frase curta (até 90 letras) com a coisa mais importante de hoje.
- "destaques": 2 a 4 frases curtas, cada uma com um número concreto e o que ele significa (comparando com o mês ou o ano anterior quando fizer sentido). "tom": "bom", "atencao" ou "neutro".
- "acoes": 0 a 3 ações práticas para hoje ou esta semana, cada uma com um atalho da lista (ou null).
Regras:
- Português do Brasil, direto e humano, sem jargão ("participações", não "atividades consolidadas"). Sem emojis, sem exclamações em excesso.
- Use só os números recebidos; nunca invente dados nem nomes. Arredonde de forma natural ("quase o dobro", "12% a mais").
- O mês atual está incompleto: compare sempre com o mesmo ponto do mês anterior (os números já vêm assim).
- Não repita as pendências (pedidos de acesso, eventos sem pontos, fila): elas já aparecem no painel de atenção. Só cite se forem o motivo de uma ação diferente.
- Atalhos: lembrete_parados (avisar quem está parado), agenda (eventos), analises, pontuacao (lançar pontos), atletas, notificacoes (mandar aviso geral), reuniao (preparar a reunião mensal).
- Se um evento estiver perto e com poucos confirmados, vale uma ação. Se o trimestre estiver acabando (até 15 dias), vale lembrar.
- Varie o assunto conforme o dia: não comece sempre pelo engajamento.`;

export const FERRAMENTA_DO_RESUMO = {
  name: "escrever_resumo",
  description: "O resumo do dia para a tela inicial do comitê.",
  input_schema: {
    type: "object",
    properties: {
      manchete: { type: "string" },
      destaques: {
        type: "array",
        minItems: 2,
        maxItems: 4,
        items: { type: "object", properties: { texto: { type: "string" }, tom: { type: "string", enum: ["bom", "atencao", "neutro"] } }, required: ["texto", "tom"] },
      },
      acoes: {
        type: "array",
        maxItems: 3,
        items: { type: "object", properties: { texto: { type: "string" }, atalho: { type: ["string", "null"], enum: [...Object.keys(ATALHOS), null] } }, required: ["texto"] },
      },
    },
    required: ["manchete", "destaques", "acoes"],
  },
};

/** O que a IA devolve, limpo: textos curtos, tom e atalho válidos. */
export function lerResumo(v: unknown): ResumoDoDia | null {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const txt = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const manchete = txt(r.manchete, 140);
  const destaques = (Array.isArray(r.destaques) ? r.destaques : [])
    .map((d) => {
      const x = (d ?? {}) as Record<string, unknown>;
      const texto = txt(x.texto, 220);
      const tom = x.tom === "bom" || x.tom === "atencao" ? x.tom : "neutro";
      return texto ? { texto, tom: tom as "bom" | "atencao" | "neutro" } : null;
    })
    .filter((d): d is NonNullable<typeof d> => !!d)
    .slice(0, 4);
  const acoes = (Array.isArray(r.acoes) ? r.acoes : [])
    .map((a) => {
      const x = (a ?? {}) as Record<string, unknown>;
      const texto = txt(x.texto, 160);
      const atalho = typeof x.atalho === "string" && x.atalho in ATALHOS ? (x.atalho as Atalho) : null;
      return texto ? { texto, atalho } : null;
    })
    .filter((a): a is NonNullable<typeof a> => !!a)
    .slice(0, 3);
  if (!manchete || destaques.length === 0) return null;
  return { manchete, destaques, acoes };
}
