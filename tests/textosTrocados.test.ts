import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_LETRAS_TEXTO_TROCADO, textosTrocadosValidos, validarCamadas } from "../src/lib/reuniaoResultados";

test("textos trocados: caminho válido, sem vazios, com limite de letras", () => {
  const t = textosTrocadosValidos({ "0.1.2": " 2027 ", "x.1": "não", "0.3": "   ", "0.4": 5, "0.5": "a".repeat(MAX_LETRAS_TEXTO_TROCADO + 50) });
  assert.deepEqual(Object.keys(t), ["0.1.2", "0.5"]);
  assert.equal(t["0.1.2"], " 2027 ");
  assert.equal(t["0.5"].length, MAX_LETRAS_TEXTO_TROCADO);
  assert.deepEqual(textosTrocadosValidos(null), {});
});

test("camada só com texto trocado é guardada", () => {
  const c = validarCamadas({ capa: { elementos: [], textos: { "0.2": "Outubro – Novembro" } }, vazia: { elementos: [], textos: { "0.2": "" } } });
  assert.deepEqual(c.capa.textos, { "0.2": "Outubro – Novembro" });
  assert.equal(c.vazia, undefined);
});

test("partes arrastadas: inteiros dentro do slide, sem os zerados", async () => {
  const { posicoesValidas } = await import("../src/lib/reuniaoResultados");
  assert.deepEqual(posicoesValidas({ "0.1": { dx: 10.4, dy: -5000 }, "0.2": { dx: 0, dy: 0 }, "x": { dx: 1, dy: 1 }, "0.3": null }), { "0.1": { dx: 10, dy: -1080 } });
  const c = validarCamadas({ capa: { elementos: [], posicoes: { "0.2": { dx: 30, dy: 0 } } } });
  assert.deepEqual(c.capa.posicoes, { "0.2": { dx: 30, dy: 0 } });
});
