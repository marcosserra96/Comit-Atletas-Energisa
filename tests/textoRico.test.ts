import { test } from "node:test";
import assert from "node:assert/strict";
import { alternarMarca, escreverTrechos, lerTrechos, temMarca, textoSemMarcas } from "../src/lib/textoRico";

test("lê negrito e destaque, e marca sem par fica como texto", () => {
  assert.deepEqual(lerTrechos("Bateu **100%** da ==meta=="), [{ texto: "Bateu " }, { texto: "100%", negrito: true }, { texto: " da " }, { texto: "meta", destaque: true }]);
  assert.deepEqual(lerTrechos("5 ** 2 = 25"), [{ texto: "5 ** 2 = 25" }]);
  assert.deepEqual(lerTrechos("==**tudo**=="), [{ texto: "tudo", negrito: true, destaque: true }]);
  assert.equal(textoSemMarcas("Bateu **100%** da ==meta=="), "Bateu 100% da meta");
});

test("ida e volta preserva o texto, e espaços ficam fora da marca", () => {
  for (const t of ["Bateu **100%** da ==meta==", "linha 1\n**linha 2**", "==**a**== b", "sem marca"]) assert.equal(escreverTrechos(lerTrechos(t)), t);
  assert.equal(escreverTrechos([{ texto: "a " }, { texto: " b ", negrito: true }]), "a  **b** ");
  // Marca atravessando a quebra de linha: fecha e reabre.
  assert.equal(escreverTrechos([{ texto: "um\ndois", negrito: true }]), "**um**\n**dois**");
});

test("alternar liga na seleção e desliga quando já está toda marcada", () => {
  const t = lerTrechos("Bateu 100% da meta");
  const com = alternarMarca(t, 6, 10, "negrito");
  assert.equal(escreverTrechos(com), "Bateu **100%** da meta");
  assert.ok(temMarca(com, 6, 10, "negrito"));
  assert.equal(escreverTrechos(alternarMarca(com, 6, 10, "negrito")), "Bateu 100% da meta");
  // Parte marcada: liga em tudo.
  assert.equal(escreverTrechos(alternarMarca(com, 0, 10, "negrito")), "**Bateu 100%** da meta");
  assert.equal(escreverTrechos(alternarMarca(t, 14, 18, "destaque")), "Bateu 100% da ==meta==");
});
