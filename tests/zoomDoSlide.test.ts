import { test } from "node:test";
import assert from "node:assert/strict";
import { arrastarZoom, fatorDaRoda, limitarZoom, pontoNoSlide, semZoom, transformDoZoom, ZOOM_MAXIMO, zoomNoPonto } from "../src/lib/zoomDoSlide";

const L = 1920;
const A = 1080;

test("zoom mantém parado o ponto embaixo do mouse", () => {
  const z0 = semZoom(L, A);
  const antes = pontoNoSlide(z0, 0.25, 0.75, L, A);
  const z = zoomNoPonto(z0, 2, 0.25, 0.75, L, A);
  const depois = pontoNoSlide(z, 0.25, 0.75, L, A);
  assert.equal(z.escala, 2);
  assert.ok(Math.abs(antes.x - depois.x) < 1e-9 && Math.abs(antes.y - depois.y) < 1e-9);
});

test("nunca mostra fora do slide e respeita os limites de escala", () => {
  const canto = zoomNoPonto(semZoom(L, A), 2, 0, 0, L, A);
  assert.deepEqual(canto, { escala: 2, x: L / 4, y: A / 4 });
  assert.equal(limitarZoom({ escala: 0.3, x: 0, y: 0 }, L, A).escala, 1);
  assert.equal(limitarZoom({ escala: 99, x: 0, y: 0 }, L, A).escala, ZOOM_MAXIMO);
  const longe = arrastarZoom({ escala: 2, x: 960, y: 540 }, 5, 5, L, A);
  assert.deepEqual(longe, { escala: 2, x: L / 4, y: A / 4 });
});

test("arrastar move o slide junto com a mão", () => {
  const z = arrastarZoom({ escala: 2, x: 960, y: 540 }, 0.1, 0, L, A);
  assert.equal(z.x, 960 - (0.1 * L) / 2);
});

test("transform do CSS e a roda do mouse", () => {
  assert.equal(transformDoZoom(semZoom(L, A), L, A), "none");
  assert.equal(transformDoZoom({ escala: 2, x: 480, y: 270 }, L, A), "translate(0.00px, 0.00px) scale(2.0000)");
  assert.equal(transformDoZoom({ escala: 2, x: 1440, y: 810 }, L, A), "translate(-1920.00px, -1080.00px) scale(2.0000)");
  assert.ok(fatorDaRoda(-100, 0) > 1, "rodar para cima aproxima");
  assert.ok(fatorDaRoda(100, 0) < 1);
  assert.equal(fatorDaRoda(-3, 1), fatorDaRoda(-48, 0));
});
