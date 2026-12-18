import { test } from "node:test";
import assert from "node:assert/strict";
import { blocoColado, colarBloco, estadoDaCelula, idadeEm, lerCelula, lerData, resumirAlteracoes, type Alteracoes } from "../src/lib/atletasPlanilha";
import type { AtletaDoc } from "../src/lib/types";

const hoje = "2026-12-18";
const atleta = (id: string, extra: Partial<AtletaDoc> = {}) =>
  ({ id, nome: `Atleta ${id}`, email: null, equipe: "corrida", ativo: true, pontuacaoTotal: 0, authUid: null, role: "atleta", criadoEm: null, atualizadoEm: null, ...extra }) as AtletaDoc;

test("datas: aceita dd/mm/aaaa, dd/mm/aa, ISO e recusa o impossível", () => {
  assert.deepEqual(lerData("05/03/1990", hoje), { ok: true, valor: "1990-03-05" });
  assert.deepEqual(lerData("5-3-90", hoje), { ok: true, valor: "1990-03-05" });
  assert.deepEqual(lerData("01/01/05", hoje), { ok: true, valor: "2005-01-01" });
  assert.deepEqual(lerData("1988-11-30", hoje), { ok: true, valor: "1988-11-30" });
  assert.deepEqual(lerData("", hoje), { ok: true, valor: null });
  assert.equal(lerData("31/02/1990", hoje).ok, false);
  assert.equal(lerData("10/10/2030", hoje).ok, false);
  assert.equal(lerData("ontem", hoje).ok, false);
});

test("células: e-mail, ano, sexo e nome", () => {
  assert.deepEqual(lerCelula("email", " Maria@Energisa.com.br ", hoje), { ok: true, valor: "maria@energisa.com.br" });
  assert.equal(lerCelula("email", "maria@", hoje).ok, false);
  assert.deepEqual(lerCelula("anoEntrada", "2024", hoje), { ok: true, valor: 2024 });
  assert.equal(lerCelula("anoEntrada", "24", hoje).ok, false);
  assert.deepEqual(lerCelula("sexo", "Feminino", hoje), { ok: true, valor: "F" });
  assert.equal(lerCelula("sexo", "x", hoje).ok, false);
  assert.equal(lerCelula("nome", "  ", hoje).ok, false);
  assert.deepEqual(lerCelula("empresa", "  Energisa   MT ", hoje), { ok: true, valor: "Energisa MT" });
});

test("só conta o que mudou de fato; voltar ao original não é alteração", () => {
  const a = atleta("1", { localidade: "Cuiabá", dataNascimento: "1990-03-05", sexo: "F" });
  const alt: Alteracoes = { "1": { localidade: " Cuiabá ", dataNascimento: "05/03/1990", sexo: "F", empresa: "Energisa MT" } };
  const r = resumirAlteracoes([a], alt, hoje);
  assert.equal(r.celulasAlteradas, 1);
  assert.deepEqual(r.mudancas[0].patch, { empresa: "Energisa MT" });
  assert.equal(estadoDaCelula(a, "localidade", alt, hoje).mudou, false);
  assert.equal(estadoDaCelula(a, "empresa", alt, hoje).mudou, true);
});

test("erro bloqueia: conta como célula para corrigir e não entra no que salva", () => {
  const a = atleta("1");
  const r = resumirAlteracoes([a], { "1": { email: "sem-arroba", empresa: "Energisa PB" } }, hoje);
  assert.equal(r.erros, 1);
  assert.deepEqual(r.mudancas[0].patch, { empresa: "Energisa PB" });
  assert.equal(estadoDaCelula(a, "email", { "1": { email: "sem-arroba" } }, hoje).erro, "E-mail incompleto.");
});

test("colar do Excel: preenche para a direita e para baixo, sem passar da borda", () => {
  const bloco = blocoColado("Energisa MT\tCuiabá\r\nEnergisa PB\tJoão Pessoa\r\nSobra\tSobra\r\n");
  assert.equal(bloco.length, 3);
  // começa na coluna Empresa (índice 2) da 1ª linha; só há 2 linhas visíveis
  const { alteracoes, celulas } = colarBloco({}, bloco, { linha: 0, coluna: 2 }, ["a", "b"]);
  assert.equal(celulas, 4);
  assert.deepEqual(alteracoes, { a: { empresa: "Energisa MT", localidade: "Cuiabá" }, b: { empresa: "Energisa PB", localidade: "João Pessoa" } });
  // na última coluna, o que passa da direita é ignorado
  const borda = colarBloco({}, blocoColado("2023\t2024"), { linha: 0, coluna: 6 }, ["a"]);
  assert.deepEqual(borda.alteracoes, { a: { anoEntrada: "2023" } });
});

test("idade completa na data", () => {
  assert.equal(idadeEm("1990-12-19", hoje), 35);
  assert.equal(idadeEm("1990-12-18", hoje), 36);
  assert.equal(idadeEm(undefined, hoje), null);
});
