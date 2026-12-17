import assert from "node:assert/strict";
import test from "node:test";
import { calcularEstatisticasDashboard } from "../src/lib/dashboardStats";
import type { AtletaDoc, HistoricoPontoDoc } from "../src/lib/types";

const hoje = new Date();
const iso = (diasAtras: number) => {
  const d = new Date(hoje.getTime() - diasAtras * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function atleta(id: string, equipe: "corrida" | "bicicleta", pontuacaoTotal = 0): AtletaDoc {
  return { id, nome: id, email: null, role: "atleta", equipe, ativo: true, pontuacaoTotal, authUid: null, criadoEm: null, atualizadoEm: null } as AtletaDoc;
}

function lanc(p: Partial<HistoricoPontoDoc> & { atletaId: string; pontos: number; dataTreino: string; loteId: string }): HistoricoPontoDoc {
  return { id: `${p.atletaId}-${p.loteId}-${p.regraId ?? "r"}`, regraId: "r", regraDesc: "Regra", tipoLancamento: "treino", estornado: false, kmPercorrido: 0, ...p } as HistoricoPontoDoc;
}

test("cartão de modalidades usa a mesma consolidação do Ranking", () => {
  const atletas = [atleta("ana", "corrida"), atleta("paula", "bicicleta", 12), atleta("bruno", "bicicleta")];
  const lancamentos = [
    // Uma atividade com duas regras: 1 participação, 15 pontos, km contado uma vez.
    lanc({ atletaId: "ana", loteId: "l1", dataTreino: iso(2), pontos: 5, regraId: "treino", kmPercorrido: 8 }),
    lanc({ atletaId: "ana", loteId: "l1", dataTreino: iso(2), pontos: 10, regraId: "recorde", kmPercorrido: 8 }),
    // Falta justificada não conta como atividade.
    lanc({ atletaId: "bruno", loteId: "l2", dataTreino: iso(3), pontos: 0, regraId: "falta_justificada" }),
    lanc({ atletaId: "bruno", loteId: "l3", dataTreino: iso(40), pontos: 5 }),
  ];
  const s = calcularEstatisticasDashboard({ atletas, lancamentos, despesas: [], eventos: [], regras: [] });

  assert.equal(s.corrida.participacoes, 1);
  assert.equal(s.corrida.pontos, 15);
  assert.equal(s.corrida.km, 8);
  assert.equal(s.participacoesTotal, 2);

  // Pontuação importada sem lançamentos (paula) não entra no pódio nem nos totais.
  assert.deepEqual(s.podioBike.map((a) => [a.id, a.pontuacaoTotal]), [["bruno", 5]]);
  assert.equal(s.bike.pontos, 5);
  // Bruno só teve falta justificada nos últimos 30 dias: segue inativo.
  assert.deepEqual(s.bike.inativosList.map((a) => a.id).sort(), ["bruno", "paula"]);
  assert.equal(s.podioCorrida[0].pontuacaoTotal, s.corrida.pontos);
});

test("período da tela: totais e pódio só do período; engajamento continua de 30 dias", async () => {
  const { calcularEstatisticasDashboard: calc, custoNoPeriodo, mesesDoGrafico } = await import("../src/lib/dashboardStats");
  const atletas = [atleta("ana", "corrida"), atleta("bia", "corrida")];
  const lancamentos = [
    lanc({ atletaId: "ana", loteId: "a1", dataTreino: "2025-11-10", pontos: 50, kmPercorrido: 10 }),
    lanc({ atletaId: "bia", loteId: "b1", dataTreino: iso(1), pontos: 5, kmPercorrido: 3 }),
  ];
  const ano = String(new Date().getFullYear());
  const s = calc({ atletas, lancamentos, despesas: [], eventos: [], regras: [], periodo: { de: `${ano}-01-01`, ate: `${ano}-12-31` } });
  assert.equal(s.participacoesTotal, iso(1).startsWith(ano) ? 1 : 0);
  if (iso(1).startsWith(ano)) assert.equal(s.podioCorrida[0].id, "bia");
  const tudo = calc({ atletas, lancamentos, despesas: [], eventos: [], regras: [], periodo: null });
  assert.equal(tudo.participacoesTotal, 2);
  assert.equal(tudo.podioCorrida[0].id, "ana");
  assert.equal(s.engajamento30d, tudo.engajamento30d);

  // Custos: mensalidade pelo mês da parcela; com mês pelo mês; só com o ano, quando o período cobre o ano.
  const base = { id: "d", categoria: "outros", equipe: "", evento: "", avulso: false, totalProposto: 0, criadoEm: null, criadoPor: "", criadoPorNome: "" };
  const tri = { de: "2026-01-01", ate: "2026-03-31" };
  assert.equal(custoNoPeriodo({ ...base, anoReferencia: 2026, recorrente: true, totalRealizado: 300, parcelas: [1, 2, 3, 4].map((mes) => ({ mes, valorPrevisto: 100, valorPago: 75, pago: true })) } as never, tri).valor, 225);
  assert.equal(custoNoPeriodo({ ...base, anoReferencia: 2026, mesReferencia: 5, totalRealizado: 90 } as never, tri).valor, 0);
  assert.deepEqual(custoNoPeriodo({ ...base, anoReferencia: 2026, totalRealizado: 90 } as never, tri), { valor: 0, semMesFora: true });
  assert.equal(custoNoPeriodo({ ...base, anoReferencia: 2026, totalRealizado: 90 } as never, { de: "2026-01-01", ate: "2026-12-31" }).valor, 90);

  // Gráfico: meses do período até o mês atual.
  const meses = mesesDoGrafico({ de: "2026-01-01", ate: "2026-12-31" }, new Date(2026, 4, 15));
  assert.deepEqual(meses.map((m) => m.prefixo), ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05"]);
  assert.equal(mesesDoGrafico({ de: "2025-01-01", ate: "2025-12-31" }, new Date(2026, 4, 15)).length, 12);
  assert.equal(mesesDoGrafico(null, new Date(2026, 4, 15)).length, 12);
});
