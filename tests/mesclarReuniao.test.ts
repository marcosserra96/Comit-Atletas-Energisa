import { test } from "node:test";
import assert from "node:assert/strict";
import { iguais, mesclar, mesclarReuniao } from "../src/lib/mesclarReuniao";

const base = {
  id: "r",
  titulo: "Reunião",
  atualizadoEm: "v1",
  secoes: [
    { id: "a", tipo: "capa", ativo: true },
    { id: "b", tipo: "livre", ativo: true },
    { id: "c", tipo: "obrigado", ativo: true },
  ],
  livres: [{ id: "b", titulo: "Avisos", elementos: [{ id: "e1", x: 0, texto: "oi" }, { id: "e2", x: 10, texto: "tchau" }] }],
  textos: { "capa.titulo": "Resultados" } as Record<string, string>,
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

test("só um lado mudou: vale a mudança dele; campos do servidor vêm do remoto", () => {
  const local = clone(base);
  local.titulo = "Nova";
  const remoto = { ...clone(base), atualizadoEm: "v2" };
  const m = mesclarReuniao(base, local, remoto);
  assert.equal(m.titulo, "Nova");
  assert.equal(m.atualizadoEm, "v2");
});

test("cada um mexeu num elemento diferente do mesmo slide: os dois ficam", () => {
  const local = clone(base);
  local.livres[0].elementos[0].x = 500;
  const remoto = clone(base);
  remoto.livres[0].elementos[1].texto = "até logo";
  const m = mesclarReuniao(base, local, remoto);
  assert.deepEqual(m.livres[0].elementos, [{ id: "e1", x: 500, texto: "oi" }, { id: "e2", x: 10, texto: "até logo" }]);
});

test("mesmo campo do mesmo elemento: vale o daqui; campos diferentes do mesmo elemento se juntam", () => {
  const local = clone(base);
  local.livres[0].elementos[0].x = 1;
  local.livres[0].elementos[0].texto = "aqui";
  const remoto = clone(base);
  remoto.livres[0].elementos[0].texto = "lá";
  const m = mesclarReuniao(base, local, remoto);
  assert.deepEqual(m.livres[0].elementos[0], { id: "e1", x: 1, texto: "aqui" });
});

test("slides acrescentados dos dois lados entram; apagado de um lado sai", () => {
  const local = clone(base);
  local.secoes.splice(1, 0, { id: "novoL", tipo: "livre", ativo: true });
  local.textos = {};
  const remoto = clone(base);
  remoto.secoes = remoto.secoes.filter((s) => s.id !== "b");
  remoto.secoes.splice(2, 0, { id: "novoR", tipo: "regras", ativo: true });
  remoto.textos["agenda.titulo"] = "Agenda";
  const m = mesclarReuniao(base, local, remoto);
  assert.deepEqual(m.secoes.map((s) => s.id), ["a", "novoL", "c", "novoR"]);
  // Aqui apagou o texto da capa, lá acrescentaram o da agenda.
  assert.deepEqual(m.textos, { "agenda.titulo": "Agenda" });
});

test("ordem: se só lá reordenaram, vale a de lá; se aqui reordenou, vale a daqui", () => {
  const remoto = clone(base);
  remoto.secoes.reverse();
  assert.deepEqual(mesclarReuniao(base, clone(base), remoto).secoes.map((s) => s.id), ["c", "b", "a"]);
  const local = clone(base);
  [local.secoes[0], local.secoes[1]] = [local.secoes[1], local.secoes[0]];
  const r2 = clone(base);
  r2.secoes[2].ativo = false;
  const m = mesclarReuniao(base, local, r2);
  assert.deepEqual(m.secoes.map((s) => [s.id, s.ativo]), [["b", true], ["a", true], ["c", false]]);
});

test("iguais e mesclar com valores ausentes", () => {
  assert.ok(iguais({ a: 1, b: undefined }, { a: 1 }));
  assert.ok(!iguais([1, 2], [2, 1]));
  assert.equal(mesclar(undefined, undefined, 5), 5);
  assert.equal(mesclar(3, undefined, 3), undefined);
  assert.deepEqual(mesclar(undefined, { x: 1 }, { y: 2 }), { x: 1, y: 2 });
});
