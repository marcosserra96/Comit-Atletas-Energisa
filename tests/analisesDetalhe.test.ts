import { test } from "node:test";
import assert from "node:assert/strict";
import { executarAnalise, registrosDaLinha, type ConfigAnalise } from "../src/lib/analises/motor";
import { validarAnaliseSalva } from "../src/lib/analises/salvas";
import type { AtletaDoc, HistoricoMensalDoc, HistoricoPontoDoc } from "../src/lib/types";

const atleta = (id: string, extra: Partial<AtletaDoc> = {}) => ({ id, nome: id.toUpperCase(), equipe: "corrida", ativo: true, pontuacaoTotal: 0, sexo: "F", ...extra }) as AtletaDoc;
let n = 0;
const lanc = (atletaId: string, dataTreino: string, km: number, extra: Partial<HistoricoPontoDoc> = {}) =>
  ({ id: `l${++n}`, atletaId, atletaNome: atletaId, equipe: "corrida", regraId: "treino", regraDesc: "Treino", pontos: 2, kmPercorrido: km, tipoLancamento: "treino", dataTreino, loteId: `lote${n}`, estornado: false, ...extra }) as HistoricoPontoDoc;

const dados = {
  hoje: "2026-11-30",
  atletas: [atleta("ana"), atleta("bia", { equipe: "bicicleta" })],
  lancamentos: [
    lanc("ana", "2026-08-01", 10),
    lanc("ana", "2026-08-20", 12),
    lanc("ana", "2026-09-02", 5, { estornado: true }),
    lanc("ana", "2026-09-03", 0, { regraId: "falta_justificada" }),
    lanc("ana", "2026-09-10", 21, { tipoLancamento: "evento", regraDesc: "Prova" }),
    lanc("ana", "2026-12-01", 30),
    lanc("bia", "2026-08-05", 40),
  ],
  resumos: [{ atletaId: "ana", competencia: "2026-07", km: 50, pontos: 10, treinos: 4 }] as HistoricoMensalDoc[],
};
const cfg = (extra: Partial<ConfigAnalise> = {}): ConfigAnalise => ({
  medida: "km", linhas: "atleta", colunas: null, periodo: { de: "2026-07-01", ate: "2026-09-30" }, anterior: null, equipe: "todas",
  criterios: [], tipos: [], sexo: "todos", somenteAtivos: true, modo: "total", minimo: null, top: null, ...extra,
});

test("o detalhe da linha soma exatamente o número da análise", () => {
  const c = cfg();
  const r = registrosDaLinha(c, dados, "ana");
  const valor = executarAnalise(c, dados).linhas.find((l) => l.chave === "ana")!.valor;
  const soma = r.lancamentos.reduce((s, l) => s + (l.kmPercorrido ?? 0), 0) + r.resumos.reduce((s, x) => s + x.km, 0);
  assert.equal(soma, valor);
  assert.deepEqual(r.lancamentos.map((l) => l.dataTreino), ["2026-09-10", "2026-08-20", "2026-08-01"]);
  assert.equal(r.resumos.length, 1);
  assert.equal(r.lancamentos[0].nomeDoAtleta, "ANA");
});

test("provas: só eventos e sem histórico mensal; maior distância vem do maior", () => {
  assert.deepEqual(registrosDaLinha(cfg({ medida: "provas" }), dados, "ana").lancamentos.map((l) => l.regraDesc), ["Prova"]);
  assert.equal(registrosDaLinha(cfg({ medida: "provas" }), dados, "ana").resumos.length, 0);
  assert.equal(registrosDaLinha(cfg({ medida: "maiorDistancia" }), dados, "ana").lancamentos[0].kmPercorrido, 21);
});

test("linha que não é atleta: por mês junta todo mundo daquele mês", () => {
  const r = registrosDaLinha(cfg({ linhas: "mes" }), dados, "2026-08");
  assert.deepEqual(r.lancamentos.map((l) => l.atletaId).sort(), ["ana", "ana", "bia"]);
  assert.equal(registrosDaLinha(cfg({ linhas: "mes" }), dados, "2026-07").resumos.length, 1);
});

test("filtro de equipe vale no detalhe", () => {
  assert.equal(registrosDaLinha(cfg({ equipe: "corrida", linhas: "mes" }), dados, "2026-08").lancamentos.length, 2);
});

test("análise salva: nome e consulta validados", () => {
  assert.deepEqual(validarAnaliseSalva({ nome: "  Km  do ano ", consulta: "?medida=km&periodo=ano" }), { nome: "Km do ano", nomeBusca: "km do ano", consulta: "?medida=km&periodo=ano" });
  assert.ok("erro" in validarAnaliseSalva({ nome: "", consulta: "?x=1" }));
  assert.ok("erro" in validarAnaliseSalva({ nome: "x", consulta: "javascript:alert(1)" }));
  assert.ok("erro" in validarAnaliseSalva({ nome: "x".repeat(61), consulta: "?" }));
  assert.ok(!("erro" in validarAnaliseSalva({ nome: "Padrão", consulta: "?" })));
});
