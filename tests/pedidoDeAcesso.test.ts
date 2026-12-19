import { test } from "node:test";
import assert from "node:assert/strict";
import { digitosDoTelefone, extrasDaFila, formatarTelefone, lerDadosDaFila, pedidoPreparado, prepararPedido, telefoneValido, validarDadosDaFila } from "../src/lib/pedidoDeAcesso";

test("telefone: máscara enquanto digita, celular e fixo, +55", () => {
  assert.equal(formatarTelefone("6"), "(6");
  assert.equal(formatarTelefone("659"), "(65) 9");
  assert.equal(formatarTelefone("65999998888"), "(65) 99999-8888");
  assert.equal(formatarTelefone("6533334444"), "(65) 3333-4444");
  assert.equal(formatarTelefone("+55 65 99999-8888"), "(65) 99999-8888");
  assert.equal(digitosDoTelefone("+55 (65) 99999-8888"), "65999998888");
  assert.ok(telefoneValido("(65) 99999-8888"));
  assert.ok(!telefoneValido("99999-8888"));
  assert.ok(!telefoneValido("(05) 99999-8888"));
});

test("formulário da fila: aponta cada campo que falta", () => {
  assert.deepEqual(Object.keys(validarDadosDaFila({})).sort(), ["empresa", "localidade", "modalidade", "telefone"]);
  assert.deepEqual(validarDadosDaFila({ modalidade: "corrida", empresa: "Energisa MT", localidade: "Cuiabá", telefone: "65999998888" }), {});
});

test("servidor só aceita o pedido completo e grava limpo", () => {
  assert.equal(lerDadosDaFila({ modalidade: "natacao", empresa: "x", localidade: "y", telefone: "65999998888" }), null);
  assert.equal(lerDadosDaFila("lixo"), null);
  const dados = lerDadosDaFila({ modalidade: "bicicleta", empresa: "  Energisa   PB ", localidade: "João Pessoa", telefone: "83988887777", extra: "ignorado" });
  assert.ok(dados);
  assert.deepEqual(extrasDaFila(dados), { tipo: "fila", modalidade: "bicicleta", empresa: "Energisa PB", localidade: "João Pessoa", telefone: "(83) 98888-7777" });
  const longo = extrasDaFila({ ...dados, empresa: "a".repeat(200) });
  assert.equal(longo.empresa.length, 80);
});

test("nome preparado antes de criar a conta (a sessão pode abrir o pedido primeiro)", () => {
  prepararPedido(" Ana@Energisa.com.br ", "Ana Souza");
  assert.deepEqual(pedidoPreparado("ana@energisa.com.br"), { nome: "Ana Souza" });
  assert.equal(pedidoPreparado("outra@energisa.com.br"), undefined);
});
