import { test } from "node:test";
import assert from "node:assert/strict";
import { desafiosParaOSlide } from "../src/lib/desafiosNoSlide";
import { camposDeTexto, montarRoteiro, validarReuniao } from "../src/lib/reuniaoResultados";
import type { DesafioDoc } from "../src/lib/desafios";

const desafio = (id: string, inicio: string, fim: string, extra: Partial<DesafioDoc> = {}): DesafioDoc => ({
  id,
  titulo: `Desafio ${id}`,
  modalidade: "todas",
  tipo: "treinos",
  metas: { corrida: 12, bicicleta: 12 },
  inicio,
  fim,
  icone: "estrela",
  nivel: 3,
  pontos: 50,
  ...extra,
});

test("desafios do slide: os que terminam depois do período, em ordem, com meta e datas em texto", () => {
  const r = desafiosParaOSlide(
    [
      desafio("passado", "2026-07-01", "2026-07-31"),
      desafio("b", "2027-03-01", "2027-03-31"),
      desafio("a", "2027-01-10", "2027-02-10", { tipo: "km", metas: { corrida: 40, bicicleta: 150 }, pontos: 0 }),
      desafio("so-bike", "2027-05-01", "2027-05-31", { modalidade: "bicicleta", metas: { bicicleta: 3 }, tipo: "provas" }),
    ],
    "2026-12-31",
  );
  assert.equal(r.ano, "2027");
  assert.deepEqual(r.desafios.map((d) => d.id), ["a", "b", "so-bike"]);
  assert.equal(r.desafios[0].meta, "40 km na Corrida, 150 km na Bike");
  assert.equal(r.desafios[0].pontos, 0);
  assert.equal(r.desafios[1].meta, "Faça 12 treinos");
  assert.equal(r.desafios[1].quando, "1 a 31 de março");
  assert.equal(r.desafios[2].quem, "Só Bike");
  assert.equal(r.restantes, 0);
});

test("desafios do slide: sem nenhum, o ano seguinte; mais de quatro, o resto contado", () => {
  assert.deepEqual(desafiosParaOSlide([], "2026-09-30"), { ano: "2027", desafios: [], restantes: 0 });
  const muitos = Array.from({ length: 6 }, (_, i) => desafio(`d${i}`, `2027-0${i + 1}-01`, `2027-0${i + 1}-20`));
  const r = desafiosParaOSlide(muitos, "2026-12-31");
  assert.equal(r.desafios.length, 4);
  assert.equal(r.restantes, 2);
});

test("seção Desafios: entra no roteiro, sobrevive à validação e tem os textos editáveis", () => {
  const vazio = { modalidade: "corrida" as const, ranking: [], podio: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0, kmPorTreino: 0 } };
  const reuniao = { periodo: { nome: "4º trimestre", inicio: "2026-10-01", fim: "2026-12-31" }, secoes: [{ id: "s-d", tipo: "desafios" as const, ativo: true }], livres: [] };
  const slides = montarRoteiro({
    reuniao,
    corrida: vazio,
    bicicleta: { ...vazio, modalidade: "bicicleta" },
    novos: [],
    regras: [],
    periodos: [],
    agenda: [],
    evento: null,
    pontosReuniao: null,
    hoje: "2026-12-05",
    desafios: [desafio("x", "2027-02-01", "2027-02-28")],
  });
  assert.equal(slides.length, 1);
  assert.equal(slides[0].tipo, "desafios");
  if (slides[0].tipo === "desafios") assert.equal(slides[0].desafios[0].titulo, "Desafio x");
  const v = validarReuniao({ titulo: "R", ...reuniao, eventoId: null, novosIncluir: [], novosExcluir: [] });
  assert.ok("dados" in v && v.dados.secoes.some((s) => s.tipo === "desafios"));
  assert.ok(camposDeTexto("desafios", "esportivo").some((c) => c.chave === "desafios.passo1"));
});
