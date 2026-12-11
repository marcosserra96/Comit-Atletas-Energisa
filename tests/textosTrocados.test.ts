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
