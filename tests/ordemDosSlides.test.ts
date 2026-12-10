import { test } from "node:test";
import assert from "node:assert/strict";
import { aplicarOrdem, ehOrdemNatural, moverNaLista, secoesNaOrdem, trechosDaOrdem } from "../src/lib/ordemDosSlides";

const nat = ["capa", "prem-div", "prem-c", "prem-b", "atleta-c", "atleta-b", "fim"];

test("sem ordem própria, segue as seções", () => {
  assert.deepEqual(aplicarOrdem(nat, undefined), nat);
  assert.deepEqual(aplicarOrdem(nat, []), nat);
});

test("a ordem do comitê vale; slide novo entra depois do que vinha antes; o que sumiu sai", () => {
  const ordem = ["capa", "prem-div", "prem-c", "atleta-c", "prem-b", "atleta-b", "fim"];
  assert.deepEqual(aplicarOrdem(nat, ordem), ordem);
  // A classificação ganhou uma página nova (prem-c2), e "atleta-b" deixou de existir.
  const novos = ["capa", "prem-div", "prem-c", "prem-c2", "prem-b", "atleta-c", "fim"];
  assert.deepEqual(aplicarOrdem(novos, ordem), ["capa", "prem-div", "prem-c", "prem-c2", "atleta-c", "prem-b", "fim"]);
  // Primeiro slide novo, sem ninguém antes: entra no começo.
  assert.deepEqual(aplicarOrdem(["zero", ...nat], ordem)[0], "zero");
  // Chave repetida na ordem guardada não duplica.
  assert.deepEqual(aplicarOrdem(["a", "b"], ["b", "b", "a"]), ["b", "a"]);
});

test("trechos: slides seguidos da mesma seção ficam juntos; a seção pode voltar depois", () => {
  const t = trechosDaOrdem([
    { chave: "a1", secaoId: "A" },
    { chave: "a2", secaoId: "A" },
    { chave: "b1", secaoId: "B" },
    { chave: "a3", secaoId: "A" },
  ]);
  assert.deepEqual(t, [
    { secaoId: "A", chaves: ["a1", "a2"], parte: 0 },
    { secaoId: "B", chaves: ["b1"], parte: 0 },
    { secaoId: "A", chaves: ["a3"], parte: 1 },
  ]);
});

test("mover, ordem natural e seções acompanhando a ordem", () => {
  assert.deepEqual(moverNaLista(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
  assert.deepEqual(moverNaLista(["a", "b"], 0, 5), ["a", "b"]);
  assert.ok(ehOrdemNatural(nat, nat));
  assert.ok(!ehOrdemNatural(moverNaLista(nat, 1, 2), nat));
  const secoes = [{ id: "A" }, { id: "oculta" }, { id: "B" }, { id: "C" }];
  const final = [{ secaoId: "B" }, { secaoId: "A" }, { secaoId: "C" }];
  assert.deepEqual(secoesNaOrdem(secoes, final).map((s) => s.id), ["B", "A", "oculta", "C"]);
});
