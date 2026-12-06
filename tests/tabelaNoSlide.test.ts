import { test } from "node:test";
import assert from "node:assert/strict";
import { eventoPeloNome, fonteDaTabela, lerRespostaDaLeitura, lerSituacao, matrizDoTexto, pareceTabela, tabelaDaMatriz, validarDadosDaTabela } from "../src/lib/tabelaNoSlide";
import { imagensDoElemento, novoElemento, validarElemento, type ElementoSlide } from "../src/lib/slidePersonalizado";

const EXCEL = "Data\tEvento\tLocal\tStatus\n14/06\tCorrida Unimed\tCataguases\t✓\n18/07\tKTA Trail Run\tCataguases\tok\n04/10\tSerra da Onça\tRegião de Cataguases\tcancelado\n";

test("texto do Excel vira tabela com cabeçalho e tipos das colunas", () => {
  assert.ok(pareceTabela(EXCEL));
  assert.ok(!pareceTabela("uma frase\ncom duas linhas"));
  const t = tabelaDaMatriz(matrizDoTexto(EXCEL))!;
  assert.equal(t.cabecalho, true);
  assert.deepEqual(t.colunas.map((c) => c.tipo), ["etiqueta", "texto", "local", "situacao"]);
  assert.deepEqual(t.colunas.map((c) => c.titulo), ["Data", "Evento", "Local", "Status"]);
  assert.equal(t.grupos.length, 1);
  assert.deepEqual(t.grupos[0].linhas.map((l) => l[3].t), ["feito", "feito", "cancelado"]);
});

test("linha só com a primeira célula abre um grupo; números viram coluna numérica", () => {
  const m = matrizDoTexto("Time Corrida\t\nAna\t1.240\nBia\t980\nTime Bike\t\nCaio\t1.100\nDuda\t870\nEli\t650");
  const t = tabelaDaMatriz(m)!;
  assert.deepEqual(t.grupos.map((g) => g.titulo), ["Time Corrida", "Time Bike"]);
  assert.deepEqual(t.grupos.map((g) => g.linhas.length), [2, 3]);
  assert.equal(t.colunas[1].tipo, "numero");
});

test("situação aceita símbolos e palavras", () => {
  assert.equal(lerSituacao("✅"), "feito");
  assert.equal(lerSituacao("X"), "cancelado");
  assert.equal(lerSituacao("a confirmar"), "pendente");
  assert.equal(lerSituacao(""), "");
  assert.equal(lerSituacao("Cataguases"), null);
});

test("validação limita e limpa; a fonte diminui para caber", () => {
  const d = validarDadosDaTabela({ colunas: Array.from({ length: 12 }, () => ({ tipo: "x" })), grupos: [{ titulo: 5, linhas: Array.from({ length: 60 }, () => ["a"]) }] });
  assert.equal(d.colunas.length, 8);
  assert.equal(d.colunas[0].tipo, "texto");
  assert.equal(d.grupos[0].linhas.length, 40);
  assert.equal(d.grupos[0].titulo, "");
  assert.ok(fonteDaTabela(d, 30, 400, false) < 30);
  assert.equal(fonteDaTabela({ ...d, grupos: [{ titulo: "", linhas: d.grupos[0].linhas.slice(0, 2) }] }, 30, 400, false), 30);
});

test("elemento tabela: novo, validado de ida e volta, e logos contam como imagens", () => {
  const el = novoElemento("tabela", { tabela: tabelaDaMatriz(matrizDoTexto(EXCEL))! }) as Extract<ElementoSlide, { tipo: "tabela" }>;
  el.colunas[1] = { ...el.colunas[1], tipo: "imagem" };
  el.grupos[0].linhas[0][1] = { t: "Corrida Unimed", img: "img_abc" };
  const volta = validarElemento(JSON.parse(JSON.stringify(el)));
  assert.deepEqual(volta, el);
  assert.deepEqual(imagensDoElemento(el), ["img_abc"]);
  assert.ok(el.x >= 0 && el.x + el.l <= 1920 && el.y >= 0 && el.y + el.a <= 1080);
});

test("leitura da IA: limpa, tira grupos vazios e guarda as caixas das logos", () => {
  const lida = lerRespostaDaLeitura({
    colunas: [{ titulo: "Data", tipo: "etiqueta" }, { titulo: "Evento", tipo: "imagem" }, { titulo: "Situação", tipo: "situacao" }],
    grupos: [
      { titulo: "Time Corrida", linhas: [[{ t: "14/06" }, { t: "Corrida Unimed", logo: { x: 0.13, y: 0.14, l: 0.17, a: 0.08 } }, { t: "✓" }]] },
      { titulo: "Vazio", linhas: [] },
      { titulo: "Time Bike", linhas: [[{ t: "12/07" }, { t: "Volta de Laranjal", logo: { x: 2, y: 0.1, l: 0, a: 0.1 } }, { t: "cancelado" }]] },
    ],
    cabecalho: false,
    ladoALado: true,
  })!;
  assert.deepEqual(lida.dados.grupos.map((g) => g.titulo), ["Time Corrida", "Time Bike"]);
  assert.equal(lida.dados.grupos[1].linhas[0][2].t, "cancelado");
  assert.equal(lida.logos.length, 1);
  assert.deepEqual(lida.logos[0], { g: 0, l: 0, c: 1, caixa: { x: 0.13, y: 0.14, l: 0.17, a: 0.08 } });
  assert.equal(lida.ladoALado, true);
  assert.equal(lerRespostaDaLeitura({ colunas: [], grupos: [] }), null);
});

test("logo da Agenda pelo nome do evento", () => {
  const eventos = [
    { id: "a", titulo: "KTA Trail Run 2026" },
    { id: "b", titulo: "Corrida Unimed Cataguases" },
    { id: "c", titulo: "Corrida da Independência" },
  ];
  assert.equal(eventoPeloNome("KTA TRAIL RUN", eventos)?.id, "a");
  assert.equal(eventoPeloNome("Corrida Unimed", eventos)?.id, "b");
  assert.equal(eventoPeloNome("Corrida da Independência Bahamas", eventos), null);
  assert.equal(eventoPeloNome("Corrida", eventos), null);
});
