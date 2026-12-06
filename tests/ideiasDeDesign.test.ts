import { test } from "node:test";
import assert from "node:assert/strict";
import { AREA_UTIL, problemasDeDesign, descricaoParaIA, fonteQueCabe, ideiaDaProposta, ideiasDeDesign, papelDe, tituloDoSlide } from "../src/lib/ideiasDeDesign";
import { novoElemento, type ElementoSlide } from "../src/lib/slidePersonalizado";

const dentroDaArea = (e: ElementoSlide) => e.x >= 0 && e.y >= 0 && e.x + e.l <= 1920 && e.y + e.a <= 1080;
const sobrepoe = (a: ElementoSlide, b: ElementoSlide) => a.x < b.x + b.l && a.x + a.l > b.x && a.y < b.y + b.a && a.y + a.a > b.y;

test("ideias: título em cima, conteúdo organizado sem sobrepor, dentro do slide", () => {
  const titulo = { ...novoElemento("texto", { titulo: true }), id: "t", texto: "Resultados do trimestre", x: 900, y: 700 };
  const analise = { ...novoElemento("analise", { consulta: "?", nome: "A" }), id: "a", x: 30, y: 30, l: 300, a: 200 };
  const numero = { ...novoElemento("numero"), id: "n", x: 1500, y: 900 };
  const ideias = ideiasDeDesign([titulo, analise, numero]);
  assert.ok(ideias.length >= 3 && ideias.length <= 4);
  for (const i of ideias) {
    const [t, a, n] = i.elementos;
    assert.equal(t.y, AREA_UTIL.y);
    assert.ok(a.y > t.y + t.a && n.y > t.y + t.a, i.nome);
    assert.ok(!sobrepoe(a, n), i.nome);
    assert.ok(i.elementos.every(dentroDaArea), i.nome);
  }
  // Ordenadas pela nota e sem composições repetidas.
  assert.deepEqual([...ideias].sort((x, y) => x.nota - y.nota).map((x) => x.id), ideias.map((x) => x.id));
});

test("ideias: formas e escondidos ficam onde estão; texto ganha fonte que cabe", () => {
  const forma = { ...novoElemento("forma"), id: "f", x: 10, y: 10 };
  const escondido = { ...novoElemento("texto"), id: "e", oculto: true, x: 5, y: 5 };
  const texto = { ...novoElemento("texto"), id: "x", texto: "Uma frase curta" };
  const [primeira] = ideiasDeDesign([forma, escondido, texto]);
  assert.deepEqual(primeira.elementos[0], forma);
  assert.deepEqual(primeira.elementos[1], escondido);
  assert.equal(papelDe(forma, null), "decoracao");
  assert.ok(fonteQueCabe("Uma frase curta", 1696, 848) === 64);
  assert.ok(fonteQueCabe("x".repeat(600), 400, 200) < 30);
  assert.deepEqual(ideiasDeDesign([forma]), []);
});

test("ideias: imagem ao lado e só título", () => {
  const titulo = { ...novoElemento("texto", { titulo: true }), id: "t" };
  const imagem = { ...novoElemento("imagem", { imagemId: "i" }), id: "i" };
  const texto = { ...novoElemento("texto"), id: "x" };
  const ideias = ideiasDeDesign([titulo, imagem, texto]);
  const lado = ideias.find((i) => i.id === "imagem-lado");
  assert.ok(lado);
  assert.deepEqual([lado.elementos[1].x, lado.elementos[1].y, lado.elementos[1].a], [0, 0, 1080]);
  const so = ideiasDeDesign([titulo]);
  assert.equal(so.length, 1);
  assert.equal(so[0].elementos[0].tipo === "texto" && so[0].elementos[0].alinhar, "centro");
  assert.equal(tituloDoSlide([texto]), null);
});

test("IA: recebe só a estrutura; a proposta passa pelos limites", () => {
  const titulo = { ...novoElemento("texto", { titulo: true }), id: "t", texto: "Nome de Atleta Secreto" };
  const numero = { ...novoElemento("numero"), id: "n" };
  const d = descricaoParaIA([titulo, numero]);
  assert.ok(!JSON.stringify(d).includes("Secreto"));
  assert.equal(d[0].papel, "titulo");
  const ideia = ideiaDaProposta([titulo, numero], { nome: "Minha", caixas: [{ id: "n", x: -50, y: 300, l: 9000, a: 400 }, { id: "fantasma", x: 0, y: 0, l: 100, a: 100 }] }, 0);
  assert.ok(ideia);
  assert.equal(ideia.ia, true);
  assert.ok(ideia.elementos.every(dentroDaArea));
  assert.equal(ideia.elementos[0], titulo);
  assert.equal(ideiaDaProposta([numero], { caixas: "x" }, 1), null);
});

test("revisão: fora da borda, texto cortado, letra pequena e blocos sobrepostos", () => {
  const ok = { ...novoElemento("texto"), id: "ok", texto: "Curto" };
  assert.deepEqual(problemasDeDesign([ok]), []);
  assert.deepEqual(problemasDeDesign([{ ...ok, x: 1800 }]), ["fora"]);
  assert.deepEqual(problemasDeDesign([{ ...ok, texto: "palavra ".repeat(80) } as ElementoSlide]), ["cortado"]);
  assert.deepEqual(problemasDeDesign([{ ...ok, tamanho: 16 } as ElementoSlide]), ["pequeno"]);
  const n1 = { ...novoElemento("numero"), id: "n1" };
  const n2 = { ...n1, id: "n2", x: n1.x + 40 };
  assert.deepEqual(problemasDeDesign([n1, n2]), ["sobreposto"]);
  // Imagem sangrando e escondidos não contam.
  assert.deepEqual(problemasDeDesign([{ ...novoElemento("imagem", { imagemId: "i" }), x: -100 }, { ...ok, oculto: true, x: 5000 }]), []);
});
