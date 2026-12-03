import { test } from "node:test";
import assert from "node:assert/strict";
import { comAnimacoes, formasDoSlide, xmlDeAnimacoes, xmlDeTransicao } from "../src/lib/pptxAnimacoes";

/** Confere que toda tag aberta fecha, na ordem (XML bem formado). */
function balanceado(xml: string) {
  const pilha: string[] = [];
  for (const m of xml.matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g)) {
    if (m[3]) continue;
    if (m[1]) {
      if (pilha.pop() !== m[2]) return false;
    } else pilha.push(m[2]);
  }
  return pilha.length === 0;
}

test("PowerPoint: animações sozinhas e no clique, com ids únicos", () => {
  const xml = xmlDeAnimacoes(
    [
      { id: 5, efeito: "subir", atraso: 120, texto: true },
      { id: 4, efeito: "esquerda", atraso: 0, texto: true },
    ],
    [[{ id: 2, efeito: "zoom", atraso: 300, texto: false }, { id: 6, efeito: "subir", atraso: 500, texto: true }], [{ id: 3, efeito: "zoom", atraso: 0, texto: false }]],
  );
  assert.ok(balanceado(xml));
  const ids = [...xml.matchAll(/cTn id="(\d+)"/g)].map((m) => Number(m[1]));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.slice(0, 5), [1, 2, 3, 4, 5]);
  // Um "depois do anterior" ao abrir o slide e um clique por grupo.
  assert.equal((xml.match(/afterEffect/g) ?? []).length, 1);
  assert.equal((xml.match(/clickEffect/g) ?? []).length, 2);
  // No clique, o atraso conta do começo do grupo.
  assert.match(xml, /nodeType="clickEffect"><p:stCondLst><p:cond delay="0"\/>/);
  assert.match(xml, /<p:cond delay="200"\/>/);
  // bldP só para formas com texto.
  assert.deepEqual([...xml.matchAll(/bldP spid="(\d+)"/g)].map((m) => m[1]).sort(), ["4", "5", "6"]);
  assert.equal(xmlDeAnimacoes([], []), "");
});

test("PowerPoint: transição e lugar certo no XML do slide", () => {
  assert.equal(xmlDeTransicao("nenhuma"), "");
  assert.match(xmlDeTransicao("deslizar"), /<p:push dir="l"\/>/);
  const slide = `<p:sld><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="7" name="ae-0-1"/></p:nvSpPr></p:sp><p:pic><p:nvPicPr><p:cNvPr id="8" name="ae-0-2"/></p:nvPicPr></p:pic></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  assert.deepEqual([...formasDoSlide(slide)], [["ae-0-1", { id: 7, texto: true }], ["ae-0-2", { id: 8, texto: false }]]);
  const final = comAnimacoes(slide, xmlDeTransicao("esmaecer"), "<p:timing></p:timing>");
  assert.ok(final.indexOf("</p:clrMapOvr><p:transition") > 0 && final.indexOf("</p:transition><p:timing>") > 0);
  assert.equal(comAnimacoes(slide, "", ""), slide);
});
