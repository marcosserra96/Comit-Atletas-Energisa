import { test } from "node:test";
import assert from "node:assert/strict";
import { SORTEIO_PADRAO, ehPadrao, participantesDoSorteio, proximaRodada, resumoDoSorteio, validarConfigSorteio } from "../src/lib/sorteio";

const pessoas = [
  { id: "a", nome: "Ana", equipe: "corrida", sexo: "F" },
  { id: "b", nome: "Bia", equipe: "bicicleta", sexo: "F" },
  { id: "c", nome: "Caio", equipe: "corrida", sexo: "M" },
  { id: "d", nome: "Davi", equipe: "bicicleta", sexo: "M" },
  { id: "e", nome: "Eli", equipe: "corrida", sexo: "Outro" },
  { id: "a", nome: "Ana (de novo)", equipe: "corrida", sexo: "F" },
];
const treinos = new Map([["a", 10], ["b", 2], ["c", 5], ["d", 0], ["e", 7]]);

test("validar: limites e padrão", () => {
  assert.deepEqual(validarConfigSorteio(undefined), SORTEIO_PADRAO);
  const c = validarConfigSorteio({ quantidade: 99.4, sexo: "X", separar: "sexo", minimoTreinos: -3, premio: "  Kit de corrida  " });
  assert.equal(c.quantidade, 30);
  assert.equal(c.sexo, "todos");
  assert.equal(c.separar, "sexo");
  assert.equal(c.minimoTreinos, 0);
  assert.equal(c.premio, "Kit de corrida");
  assert.ok(ehPadrao(validarConfigSorteio({})));
});

test("filtros: equipe, sexo, mínimo de treinos e sem repetir", () => {
  const cfg = (x: object) => ({ ...SORTEIO_PADRAO, ...x });
  assert.deepEqual(participantesDoSorteio(cfg({}), pessoas, treinos).map((p) => p.id), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(participantesDoSorteio(cfg({ sexo: "F" }), pessoas, treinos).map((p) => p.id), ["a", "b"]);
  assert.deepEqual(participantesDoSorteio(cfg({ equipe: "corrida", minimoTreinos: 6 }), pessoas, treinos).map((p) => p.id), ["a", "e"]);
});

test("quantidade: encerra ao chegar; sem limite segue até acabar a lista", () => {
  const cfg = { ...SORTEIO_PADRAO, quantidade: 2 };
  const ps = participantesDoSorteio(cfg, pessoas, treinos);
  assert.equal(proximaRodada(cfg, ps, []).elegiveis.length, 5);
  assert.equal(proximaRodada(cfg, ps, ["a"]).elegiveis.length, 4);
  assert.equal(proximaRodada(cfg, ps, ["a", "b"]).encerrado, true);
  const livre = proximaRodada(SORTEIO_PADRAO, ps, ["a", "b", "c", "d"]);
  assert.equal(livre.encerrado, false);
  assert.equal(proximaRodada(SORTEIO_PADRAO, ps, ["a", "b", "c", "d", "e"]).encerrado, true);
});

test("separado por sexo: alterna feminino e masculino; 'Outro' fica fora da divisão", () => {
  const cfg = { ...SORTEIO_PADRAO, separar: "sexo" as const, quantidade: 1 };
  const ps = participantesDoSorteio(cfg, pessoas, treinos);
  const r1 = proximaRodada(cfg, ps, []);
  assert.equal(r1.grupo?.rotulo, "Feminino");
  assert.deepEqual(r1.elegiveis.map((p) => p.id), ["a", "b"]);
  const r2 = proximaRodada(cfg, ps, ["b"]);
  assert.equal(r2.grupo?.rotulo, "Masculino");
  assert.deepEqual(r2.elegiveis.map((p) => p.id), ["c", "d"]);
  const r3 = proximaRodada(cfg, ps, ["b", "d"]);
  assert.equal(r3.encerrado, true);
  assert.equal(r3.total, 2);
  assert.deepEqual(r3.sorteados, [{ id: "b", grupo: "F" }, { id: "d", grupo: "M" }]);
});

test("separado por equipe com filtro de sexo; resumo em palavras", () => {
  const cfg = { ...SORTEIO_PADRAO, separar: "equipe" as const, sexo: "M" as const, quantidade: 1 };
  const ps = participantesDoSorteio(cfg, pessoas, treinos);
  assert.deepEqual(proximaRodada(cfg, ps, []).elegiveis.map((p) => p.id), ["c"]);
  assert.equal(resumoDoSorteio({ ...SORTEIO_PADRAO, sexo: "F", equipe: "bicicleta", minimoTreinos: 4 }, 12), "Entre os 12 presentes · mulheres do Time Bike · com 4+ treinos");
  assert.equal(resumoDoSorteio({ ...SORTEIO_PADRAO, publico: "ativos" }, 1), "1 atleta concorre");
});
