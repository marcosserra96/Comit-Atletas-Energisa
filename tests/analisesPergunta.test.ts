import { test } from "node:test";
import assert from "node:assert/strict";
import { ferramentaDaPergunta, lerRespostaDaPergunta, pedidoDaPergunta, regrasDaPergunta } from "../src/lib/analises/pergunta";
import { letrasQueCabem } from "../src/lib/ideiasDeDesign";

const ctx = { criterios: [{ id: "c1", descricao: "Treino de corrida" }] };

test("resposta da IA vira escolha válida; o que não existe é descartado", () => {
  const r = lerRespostaDaPergunta(
    { respondivel: true, entendimento: "Aderência do Time Bike em faixas", medida: "aderencia", linhas: "faixa", colunas: "faixa", periodo: "trimestre", equipe: "bicicleta", faixas: [100, 50, 80], criterio: "nao-existe", tipo: "xyz", top: 5.6 },
    ctx,
  );
  assert.ok(r.escolha);
  assert.equal(r.escolha.medida, "aderencia");
  assert.equal(r.escolha.linhas, "faixa");
  assert.equal(r.escolha.colunas, null);
  assert.equal(r.escolha.equipe, "bicicleta");
  assert.deepEqual([...(r.escolha.faixas ?? [])].sort((a, b) => a - b), [0, 50, 80, 100]);
  assert.equal(r.escolha.criterio, "");
  assert.equal(r.escolha.tipo, "");
  assert.equal(r.entendimento, "Aderência do Time Bike em faixas");
});

test("critério da lista vale; combinação impossível e pergunta fora do tema não abrem análise", () => {
  const ok = lerRespostaDaPergunta({ respondivel: true, entendimento: "x", medida: "lancamentos", linhas: "atleta", periodo: "ano", criterio: "c1", minimo: 3 }, ctx);
  assert.equal(ok.escolha?.criterio, "c1");
  assert.equal(ok.escolha?.minimo, 3);
  const impossivel = lerRespostaDaPergunta({ respondivel: true, entendimento: "x", medida: "aderencia", linhas: "criterio", periodo: "ano" }, ctx);
  assert.equal(impossivel.escolha, null);
  assert.match(impossivel.aviso ?? "", /Aderência/);
  const fora = lerRespostaDaPergunta({ respondivel: false, entendimento: "", aviso: "Não é sobre treinos." }, ctx);
  assert.equal(fora.escolha, null);
  assert.equal(fora.aviso, "Não é sobre treinos.");
});

test("o que vai para a IA não tem dados de atletas", () => {
  const regras = regrasDaPergunta();
  assert.match(regras, /montar_analise/);
  assert.equal(ferramentaDaPergunta().name, "montar_analise");
  const pedido = JSON.parse(pedidoDaPergunta("quem mais treinou?", { hoje: "2026-12-06", criterios: [{ id: "c1", descricao: "Corrida" }], trimestres: [{ nome: "4º Trimestre", inicio: "2026-10-01", fim: "2026-12-31" }] }));
  assert.deepEqual(Object.keys(pedido).sort(), ["criterios", "hoje", "pergunta", "trimestres"]);
});

test("letras que cabem: null quando cabe, menos que o texto quando não cabe", () => {
  assert.equal(letrasQueCabem({ texto: "Curto", tamanho: 40, l: 800, a: 100 }), null);
  const longo = "Um texto bem comprido ".repeat(10);
  const n = letrasQueCabem({ texto: longo, tamanho: 60, l: 600, a: 160 })!;
  assert.ok(n > 8 && n < longo.length);
});
