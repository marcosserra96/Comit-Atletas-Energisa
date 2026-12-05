import { test } from "node:test";
import assert from "node:assert/strict";
import { cortesAutomaticos, executarEmFaixas, montarFaixas, normalizarCortes, rotuloDaFaixa, faixaDoValor, textoDaFaixa } from "../src/lib/analises/faixas";
import { analiseParaSlide } from "../src/lib/analises/noSlide";
import { ESCOLHA_PADRAO, escreverEscolha, lerEscolha } from "../src/lib/analises/config";
import { tituloDaAnalise } from "../src/lib/analises/formatar";
import type { ConfigAnalise, DadosAnalise } from "../src/lib/analises/motor";
import type { AtletaDoc, HistoricoPontoDoc } from "../src/lib/types";

const atleta = (id: string, extra: Partial<AtletaDoc> = {}) => ({ id, nome: id.toUpperCase(), equipe: "corrida", ativo: true, pontuacaoTotal: 0, sexo: "F", ...extra }) as AtletaDoc;
let n = 0;
const lanc = (atletaId: string, dataTreino: string) =>
  ({ id: `l${++n}`, atletaId, atletaNome: atletaId, equipe: "corrida", regraId: "treino", regraDesc: "Treino", pontos: 2, tipoLancamento: "treino", dataTreino, loteId: `lote${n}`, estornado: false }) as HistoricoPontoDoc;

// ana 12 treinos, bia 5, caio 1, duda 0, edu (bike) 25
const treinos = (id: string, qtd: number, mes = "07") => Array.from({ length: qtd }, (_, i) => lanc(id, `2026-${mes}-${String((i % 28) + 1).padStart(2, "0")}`));
const dados: DadosAnalise = {
  hoje: "2026-11-09",
  atletas: [atleta("ana"), atleta("bia", { sexo: "M" }), atleta("caio"), atleta("duda"), atleta("edu", { equipe: "bicicleta" })],
  lancamentos: [...treinos("ana", 12), ...treinos("bia", 5), ...treinos("caio", 1), ...treinos("edu", 20), ...treinos("edu", 5, "08")],
  resumos: [],
};
const cfg = (extra: Partial<ConfigAnalise> = {}): ConfigAnalise => ({
  medida: "treinos", linhas: "faixa", colunas: null, periodo: { de: "2026-07-01", ate: "2026-09-30" }, anterior: null,
  equipe: "todas", criterios: [], tipos: [], sexo: "todos", somenteAtivos: true, modo: "total", minimo: null, top: null, ...extra,
});

test("faixas: rótulos legíveis, o zero sempre presente e a faixa de cada valor", () => {
  assert.deepEqual(montarFaixas("aderencia", [100, 80, 50, 1]).map((f) => f.rotulo), ["100%", "80 a 99%", "50 a 79%", "1 a 49%", "0%"]);
  assert.deepEqual(normalizarCortes([10, -3, 10, 5]), [10, 5, 0]);
  assert.equal(rotuloDaFaixa("km", 5, 10), "5 a 9,9 km");
  assert.equal(rotuloDaFaixa("treinos", 30, null), "30 ou mais");
  const f = montarFaixas("aderencia", [100, 80, 50, 1, 0]);
  assert.equal(faixaDoValor(f, 99)?.rotulo, "80 a 99%");
  assert.equal(faixaDoValor(f, 0)?.rotulo, "0%");
  assert.equal(faixaDoValor(f, null), null);
  assert.equal(textoDaFaixa(3, 12), "3 atletas (25%)");
});

test("faixas automáticas: passos redondos e o zero sozinho nas contagens", () => {
  assert.deepEqual(cortesAutomaticos("treinos", [37, 2, 0]), [30, 20, 10, 1, 0]);
  assert.deepEqual(cortesAutomaticos("aderencia", [12]), [100, 80, 50, 1, 0]);
  assert.deepEqual(cortesAutomaticos("mesesComTreino", [3, 1]), [3, 2, 1, 0]);
  assert.deepEqual(cortesAutomaticos("km", [123.4]), [100, 75, 50, 25, 0]);
  assert.deepEqual(cortesAutomaticos("treinos", [0, 0]), [0]);
});

test("faixas: conta os atletas em cada uma, com mediana e quem está nela", () => {
  const r = executarEmFaixas(cfg({ faixas: [20, 10, 1] }), dados);
  assert.deepEqual(r.linhas.map((l) => [l.rotulo, l.valor]), [["20 ou mais", 1], ["10 a 19", 1], ["1 a 9", 2], ["0", 1]]);
  assert.equal(r.total, 5);
  assert.equal(r.mediana, 5);
  assert.deepEqual(r.membros?.["f1"]?.map((m) => m.nome), ["BIA", "CAIO"]);
});

test("faixas: por mês conta a faixa de cada mês; por sexo, a de cada grupo", () => {
  const m = executarEmFaixas(cfg({ faixas: [10, 1], colunas: "mes" }), dados);
  const zero = m.linhas.find((l) => l.chave === "f0")!;
  assert.equal(zero.celulas?.["2026-08"], 4); // só o edu treinou em agosto
  assert.equal(zero.celulas?.["2026-09"], 5);
  const s = executarEmFaixas(cfg({ faixas: [10, 1], colunas: "sexo" }), dados);
  const de1a9 = s.linhas.find((l) => l.chave === "f1")!;
  assert.equal(de1a9.celulas?.["M"], 1);
  assert.equal(de1a9.celulas?.["F"], 1);
});

test("faixas: comparação conta quantos estavam em cada faixa antes", () => {
  const r = executarEmFaixas(cfg({ faixas: [10, 1], anterior: { de: "2026-04-01", ate: "2026-06-30" } }), dados);
  assert.equal(r.linhas.find((l) => l.chave === "f0")?.anterior, 5);
  assert.equal(r.linhas.find((l) => l.chave === "f10")?.anterior, 0);
  assert.equal(r.membros?.["f10"]?.[0].anterior, 0);
});

test("faixas na URL, no título e no slide", () => {
  const e = { ...ESCOLHA_PADRAO, linhas: "faixa" as const, faixas: [20, 10, 1, 0] };
  const url = escreverEscolha(e);
  assert.equal(url, "?por=faixa&faixas=20%3B10%3B1%3B0");
  assert.deepEqual(lerEscolha(url).faixas, [20, 10, 1, 0]);
  assert.equal(lerEscolha("?por=faixa&col=criterio").colunas, null);
  assert.equal(tituloDaAnalise({ medida: "aderencia", modo: "total", linhas: "faixa", colunas: null }), "Atletas por faixa de aderência");
  const trimestres = [{ nome: "3º trimestre", inicio: "2026-07-01", fim: "2026-09-30" }, { nome: "4º trimestre", inicio: "2026-10-01", fim: "2026-12-31" }];
  const a = analiseParaSlide("?por=faixa&faixas=20;10;1&periodo=trimestrePassado", { dados, trimestres }, 2);
  assert.equal(a.rotuloValor, "Atletas");
  assert.equal(a.linhas.length, 4);
  assert.equal(a.linhas[2].texto, "2 atletas (40%)");
});
