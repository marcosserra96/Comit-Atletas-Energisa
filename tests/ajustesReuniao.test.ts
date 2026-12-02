import { test } from "node:test";
import assert from "node:assert/strict";
import { lancamentosAte, mensaisAte, msDoCarimbo, mudancasDesde, textoDasMudancas, diaDoFechamento } from "../src/lib/numerosFechados";
import { enquadramentosValidos, pessoasNosSlides, resultadosDaEquipe, validarReuniao, type SlideDef } from "../src/lib/reuniaoResultados";
import { calcularPremio, novoPremio } from "../src/lib/premiacaoPersonalizada";
import type { AtletaDoc, HistoricoMensalDoc, HistoricoPontoDoc } from "../src/lib/types";

const ts = (iso: string) => ({ toMillis: () => Date.parse(iso) });
const atleta = (id: string, extra: Partial<AtletaDoc> = {}) => ({ id, nome: id.toUpperCase(), equipe: "corrida", ativo: true, pontuacaoTotal: 0, sexo: "F", ...extra }) as AtletaDoc;
let n = 0;
const lanc = (atletaId: string, dataTreino: string, pontos: number, extra: Partial<HistoricoPontoDoc> = {}) =>
  ({ id: `l${++n}`, atletaId, atletaNome: atletaId, equipe: "corrida", regraId: "treino", regraDesc: "Treino", pontos, kmPercorrido: 5, tipoLancamento: "treino", dataTreino, loteId: `lote${n}`, estornado: false, criadoEm: ts("2026-10-02T12:00:00Z"), ...extra }) as HistoricoPontoDoc;

test("carimbos do Firestore em qualquer forma", () => {
  assert.equal(msDoCarimbo(ts("2026-11-29T22:10:00Z")), Date.parse("2026-11-29T22:10:00Z"));
  assert.equal(msDoCarimbo({ seconds: 10, nanoseconds: 5e6 }), 10_005);
  assert.equal(msDoCarimbo({ _seconds: 2 }), 2000);
  assert.equal(msDoCarimbo("2026-01-01T00:00:00Z"), Date.parse("2026-01-01T00:00:00Z"));
  assert.equal(msDoCarimbo(null), null);
  assert.equal(msDoCarimbo({}), null);
});

test("números fechados: o que entrou depois fica de fora, o estorno depois é desconsiderado", () => {
  const ate = "2026-11-29T22:00:00.000Z";
  const antigo = lanc("ana", "2026-09-10", 5);
  const novo = lanc("ana", "2026-09-11", 5, { criadoEm: ts("2026-11-30T09:00:00Z") });
  const estornadoDepois = lanc("caio", "2026-09-12", 5, { estornado: true, estornadoEm: ts("2026-11-30T10:00:00Z") });
  const estornadoAntes = lanc("caio", "2026-09-13", 5, { estornado: true, estornadoEm: ts("2026-11-01T10:00:00Z") });
  const semCarimbo = lanc("bia", "2026-09-14", 5, { criadoEm: undefined });
  const lista = lancamentosAte([antigo, novo, estornadoDepois, estornadoAntes, semCarimbo], ate);
  assert.deepEqual(lista.map((l) => [l.id, l.estornado]), [[antigo.id, false], [estornadoDepois.id, false], [estornadoAntes.id, true], [semCarimbo.id, false]]);

  const mensais = [{ criadoEm: ts("2026-12-01T00:00:00Z") }, { criadoEm: ts("2026-01-01T00:00:00Z") }] as HistoricoMensalDoc[];
  assert.equal(mensaisAte(mensais, ate).length, 1);

  const editado = lanc("ana", "2026-09-15", 9, { editadoEm: ts("2026-11-30T11:00:00Z") });
  const doProximoPeriodo = lanc("ana", "2026-10-05", 9, { criadoEm: ts("2026-11-30T11:00:00Z") });
  const m = mudancasDesde([antigo, novo, estornadoDepois, editado, doProximoPeriodo], mensais, ate, "2026-09-30");
  assert.deepEqual(m, { novos: 2, estornos: 1, edicoes: 1, total: 4 });
  assert.equal(textoDasMudancas(m), "2 lançamentos novos, 1 estorno e 1 edição");
  assert.equal(textoDasMudancas({ novos: 1, estornos: 0, edicoes: 0, total: 1 }), "1 lançamento novo");
  // 01:30 em UTC ainda é dia 29 em Brasília.
  assert.equal(diaDoFechamento("2026-11-30T01:30:00Z"), "2026-11-29");
});

test("tirar alguém: sai da classificação e o próximo sobe, mas os totais da equipe continuam", () => {
  const atletas = [atleta("ana"), atleta("bia"), atleta("caio")];
  const lancamentos = [lanc("ana", "2026-08-01", 30), lanc("bia", "2026-08-02", 20), lanc("caio", "2026-08-03", 10)];
  const base = { modalidade: "corrida" as const, atletas, lancamentos, resumosMensais: [], inicio: "2026-07-01", fim: "2026-09-30" };
  const todos = resultadosDaEquipe(base);
  const semAna = resultadosDaEquipe({ ...base, excluir: new Set(["ana"]) });
  assert.deepEqual(semAna.ranking.map((r) => [r.id, r.posicao]), [["bia", 1], ["caio", 2]]);
  assert.equal(semAna.podio[0].atletas[0].id, "bia");
  assert.deepEqual(semAna.totais, todos.totais);
  assert.equal(semAna.totais.pontos, 60);
});

test("tirar alguém da premiação com critérios: a nota é contra quem fica", () => {
  const dados = {
    hoje: "2026-11-30",
    atletas: [atleta("ana"), atleta("bia"), atleta("caio")],
    lancamentos: [lanc("ana", "2026-08-01", 40), lanc("bia", "2026-08-02", 20), lanc("caio", "2026-08-03", 10)],
    resumos: [],
  };
  const premio = { ...novoPremio("atleta-do-ano"), equipe: "todas" as const, criterios: [{ id: "c", medida: "pontos" as const, peso: 100, exibir: "total" as const }] };
  const periodo = { nome: "3º", inicio: "2026-07-01", fim: "2026-09-30" };
  const r = calcularPremio(premio, dados, periodo, { excluir: new Set(["ana"]) });
  assert.deepEqual(r.grupos[0].classificacao.map((c) => [c.id, c.posicao, c.nota]), [["bia", 1, 100], ["caio", 2, 50]]);
});

test("quem aparece nos slides, sem repetir e pelo id de verdade", () => {
  const slides = [
    { chave: "p", tipo: "podio", modalidade: "corrida", periodo: "", podio: [{ posicao: 1, total: 1, atletas: [{ id: "ana", nome: "Ana" }] }] },
    { chave: "d", tipo: "destaques", periodo: "", pagina: 1, paginas: 1, desafios: [], itens: [{ id: "km-bicicleta", titulo: "Mais km", atleta: { id: "ana~bicicleta", nome: "Ana", modalidade: "bicicleta" }, valor: "", unidade: "", detalhe: "" }, { id: "evolucao", titulo: "Quem mais evoluiu", atleta: { id: "bia", nome: "Bia", modalidade: "corrida" }, valor: "", unidade: "", detalhe: "" }] },
    { chave: "a", tipo: "aniversariantes", pagina: 1, paginas: 1, atletas: [{ id: "caio", nome: "Caio", modalidade: "corrida", dia: "12/07" }] },
    { chave: "c", tipo: "classificacao", modalidade: "corrida", periodo: "", colunas: [[{ id: "zeca", nome: "Zeca" }]], pagina: 1, paginas: 1, temNovos: false },
  ] as unknown as SlideDef[];
  assert.deepEqual(pessoasNosSlides(slides), [
    { id: "ana", nome: "Ana", onde: "1º lugar · Corrida" },
    { id: "bia", nome: "Bia", onde: "Quem mais evoluiu · Corrida" },
    { id: "caio", nome: "Caio", onde: "Aniversário em 12/07" },
  ]);
});

test("a reunião guarda quem saiu e o fechamento dos números", () => {
  const base = { periodo: { nome: "3º", inicio: "2026-07-01", fim: "2026-09-30" }, secoes: [{ id: "s", tipo: "capa", ativo: true }], livres: [] };
  const r = validarReuniao({ ...base, excluidos: ["ana", 3], numerosAte: "2026-11-29T22:10:00.000Z", numerosFechadosPorNome: "Marcos" });
  assert.ok("dados" in r);
  assert.deepEqual(r.dados.excluidos, ["ana"]);
  assert.equal(r.dados.numerosAte, "2026-11-29T22:10:00.000Z");
  assert.equal(r.dados.numerosFechadosPorNome, "Marcos");
  const vivo = validarReuniao({ ...base, numerosAte: "bobagem", numerosFechadosPorNome: "Marcos" });
  assert.ok("dados" in vivo);
  assert.equal(vivo.dados.numerosAte, null);
  assert.equal(vivo.dados.numerosFechadosPorNome, null);
});

test("enquadramento: limita valores, descarta o padrão e lixo", () => {
  const r = enquadramentosValidos({
    a: { x: 30, y: 10, zoom: 1.5 },
    b: { x: 50, y: 24, zoom: 1 },
    c: { x: -20, y: 140, zoom: 9 },
    d: "lixo",
    [""]: { x: 10, y: 10, zoom: 1 },
  });
  assert.deepEqual(r, { a: { x: 30, y: 10, zoom: 1.5 }, c: { x: 0, y: 100, zoom: 2.5 } });
  assert.deepEqual(enquadramentosValidos(null), {});
});
