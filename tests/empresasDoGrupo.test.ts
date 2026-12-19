import { test } from "node:test";
import assert from "node:assert/strict";
import { empresasForaDaLista, encontrarEmpresa, normalizarEmpresas } from "../src/lib/empresasDoGrupo";

test("lista limpa: sem vazios nem repetidos (acento e maiúsculas), em ordem", () => {
  assert.deepEqual(normalizarEmpresas(["Energisa MG", " energisa  mg ", "", 3, "Energisa Paraíba", "ENERGISA PARAIBA", "Energisa Tocantins"]), [
    "Energisa MG",
    "Energisa Paraíba",
    "Energisa Tocantins",
  ]);
  assert.deepEqual(normalizarEmpresas(undefined), []);
});

test("encontra a empresa na grafia da lista", () => {
  const lista = ["Energisa MG", "Energisa Paraíba"];
  assert.equal(encontrarEmpresa("energisa paraiba", lista), "Energisa Paraíba");
  assert.equal(encontrarEmpresa("Energisa MT", lista), null);
});

test("empresas do cadastro fora da lista, com quantos atletas usam", () => {
  assert.deepEqual(empresasForaDaLista(["Energisa MG", "Energisa MT", "energisa mt", null, "", "Holding"], ["Energisa MG"]), [
    { nome: "Energisa MT", atletas: 2 },
    { nome: "Holding", atletas: 1 },
  ]);
});
