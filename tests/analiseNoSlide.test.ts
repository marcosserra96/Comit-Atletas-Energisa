import { test } from "node:test";
import assert from "node:assert/strict";
import { analiseParaSlide } from "../src/lib/analises/noSlide";
import { validarElementos, novoElemento, resolverElementos } from "../src/lib/slidePersonalizado";
import { acrescentarAnalise, reuniaoPadrao } from "../src/lib/reuniaoResultados";
import type { DadosAnalise } from "../src/lib/analises/motor";
import type { AtletaDoc, HistoricoPontoDoc } from "../src/lib/types";

const atleta = (id: string, extra: Partial<AtletaDoc> = {}) => ({ id, nome: id.toUpperCase(), equipe: "corrida", ativo: true, pontuacaoTotal: 0, sexo: "F", ...extra }) as AtletaDoc;
let n = 0;
const lanc = (atletaId: string, dataTreino: string, extra: Partial<HistoricoPontoDoc> = {}) =>
  ({ id: `l${++n}`, atletaId, atletaNome: atletaId, equipe: "corrida", regraId: "treino", regraDesc: "Treino", pontos: 2, tipoLancamento: "treino", dataTreino, loteId: `lote${n}`, estornado: false, ...extra }) as HistoricoPontoDoc;

const dados: DadosAnalise = {
  hoje: "2026-11-09",
  atletas: [atleta("ana"), atleta("bia"), atleta("caio")],
  lancamentos: [
    lanc("ana", "2026-07-02"),
    lanc("ana", "2026-07-09"),
    lanc("ana", "2026-08-05"),
    lanc("bia", "2026-07-03"),
    lanc("bia", "2026-04-03"),
    lanc("bia", "2026-04-10"),
    lanc("caio", "2026-09-01"),
    lanc("caio", "2026-09-02"),
  ],
  resumos: [],
};
const trimestres = [
  { nome: "2º trimestre", inicio: "2026-04-01", fim: "2026-06-30" },
  { nome: "3º trimestre", inicio: "2026-07-01", fim: "2026-09-30" },
  { nome: "4º trimestre", inicio: "2026-10-01", fim: "2026-12-31" },
];

test("análise no slide: título, período, linhas cortadas e o resto contado", () => {
  const a = analiseParaSlide("?periodo=trimestrePassado", { dados, trimestres }, 2);
  assert.equal(a.titulo, "Treinos por atleta");
  assert.equal(a.subtitulo, "3º trimestre");
  assert.deepEqual(a.linhas.map((l) => [l.rotulo, l.texto]), [["ANA", "3"], ["CAIO", "2"]]);
  assert.equal(a.restantes, 1);
  assert.equal(a.temporal, false);
  assert.equal(a.comparando, false);
});

test("análise no slide: comparação traz a variação; por mês vai inteira", () => {
  const c = analiseParaSlide("?periodo=trimestrePassado&comparar=1", { dados, trimestres }, 10);
  assert.equal(c.comparando, true);
  const bia = c.linhas.find((l) => l.rotulo === "BIA");
  assert.equal(bia?.variacao?.tom, "desce");
  const m = analiseParaSlide("?por=mes&periodo=ano", { dados, trimestres }, 2);
  assert.equal(m.temporal, true);
  assert.ok(m.linhas.length > 2);
});

test("análise no slide: combinação inválida vira erro, sem quebrar", () => {
  const a = analiseParaSlide("?medida=aderencia&por=criterio", { dados, trimestres }, 5);
  assert.ok(a.erro);
  assert.equal(a.linhas.length, 0);
});

test("bloco de análise: valida a consulta e resolve com a função da tela", () => {
  const ok = { ...novoElemento("analise", { consulta: "?medida=km", nome: "Km" }) };
  const ruim = { ...ok, id: "x", consulta: "javascript:alert(1)" };
  const v = validarElementos([ok, ruim]);
  assert.equal(v.length, 1);
  const r = resolverElementos(v, { reuniao: { corrida: { ranking: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0 } }, bicicleta: { ranking: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0 } } }, analise: (consulta, linhas) => analiseParaSlide(consulta, { dados, trimestres }, linhas) });
  const d = r.elementos[0].dados;
  assert.equal(d?.tipo, "analise");
  if (d?.tipo === "analise") assert.equal(d.analise?.titulo, "Km por atleta");
});

test("levar para a apresentação: slide personalizado antes do encerramento", () => {
  const reuniao = reuniaoPadrao({ nome: "3º trimestre", inicio: "2026-07-01", fim: "2026-09-30" }, null);
  const { reuniao: r, id } = acrescentarAnalise(reuniao, { consulta: "?medida=km", nome: "Km do trimestre" });
  const i = r.secoes.findIndex((x) => x.id === id);
  assert.ok(i >= 0);
  assert.equal(r.secoes[i + 1].tipo, "app");
  const livre = r.livres.find((l) => l.id === id)!;
  assert.equal(livre.layout, "personalizado");
  assert.deepEqual(livre.elementos?.map((e) => e.tipo), ["texto", "analise"]);
  const t = livre.elementos?.[0];
  assert.equal(t?.tipo === "texto" && t.texto, "Km do trimestre");
});
