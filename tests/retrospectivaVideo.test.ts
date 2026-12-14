import { test } from "node:test";
import assert from "node:assert/strict";
import { montarCenas, OPCOES_PADRAO, SEGUNDOS_ABERTURA, type ItemRetro } from "../src/lib/retrospectiva";
import { bezier, CURVA, linhaDoTempo, nomeDoArquivo, progresso, SEGUNDOS_ENCERRAMENTO, totalDeQuadros, trechoNoTempo } from "../src/lib/retroVideo/linhaDoTempo";
import { quebrarLinhas } from "../src/lib/retroVideo/desenho";

const item = (id: string, extra: Partial<ItemRetro> = {}): ItemRetro => ({ id, nome: `${id}.jpg`, url: `blob:${id}`, tipo: "foto", data: Date.parse("2026-03-01T12:00:00Z") + Number(id.slice(1)) * 1000, capitulo: "", retrato: false, ...extra });

test("linha do tempo: abertura, as cenas e um encerramento de duração fixa (mesmo com repetir)", () => {
  const itens = [item("f1"), item("f2"), item("f3")];
  const { cenas } = montarCenas(itens, { ...OPCOES_PADRAO, montagens: false, repetir: true });
  const linha = linhaDoTempo(cenas);
  assert.equal(linha.trechos[0].tipo, "abertura");
  assert.equal(linha.trechos.at(-1)!.tipo, "encerramento");
  const somaCenas = cenas.reduce((t, c) => t + c.duracao, 0);
  assert.equal(linha.total, SEGUNDOS_ABERTURA + somaCenas + SEGUNDOS_ENCERRAMENTO);
  // Os trechos se encostam, sem buraco.
  for (let k = 1; k < linha.trechos.length; k++) assert.equal(linha.trechos[k].inicio, linha.trechos[k - 1].fim);
  assert.equal(totalDeQuadros(linha.total), Math.ceil(linha.total * 30));
});

test("na troca, a cena nova aparece por cima da anterior", () => {
  const { cenas } = montarCenas([item("f1"), item("f2")], { ...OPCOES_PADRAO, montagens: false });
  const linha = linhaDoTempo(cenas);
  const segunda = linha.trechos[1];
  const logoDepois = trechoNoTempo(linha, segunda.inicio + 0.1);
  assert.equal(logoDepois.atual, segunda);
  assert.equal(logoDepois.anterior, linha.trechos[0]);
  assert.ok(logoDepois.mistura > 0 && logoDepois.mistura < 0.5);
  const assentada = trechoNoTempo(linha, segunda.inicio + 2);
  assert.equal(assentada.anterior, null);
  assert.equal(assentada.mistura, 1);
  // Depois do fim, fica no encerramento.
  assert.equal(trechoNoTempo(linha, linha.total + 5).atual.tipo, "encerramento");
});

test("curvas iguais às do CSS", () => {
  const ease = bezier(0.25, 0.1, 0.25, 1);
  assert.equal(ease(0), 0);
  assert.equal(ease(1), 1);
  assert.ok(Math.abs(ease(0.5) - 0.8024) < 0.002);
  assert.ok(CURVA.queda(0.7) > 1, "a queda passa um pouco e volta");
  assert.equal(progresso(0.2, 0.3, 1), 0);
  assert.equal(progresso(2, 0.3, 1), 1);
  assert.ok(Math.abs(progresso(0.8, 0.3, 1) - 0.5) < 1e-9);
});

test("nome do arquivo sem acentos", () => {
  assert.equal(nomeDoArquivo("Retrospectiva 2026 – Atletas Energisa!"), "retrospectiva-2026-atletas-energisa.mp4");
  assert.equal(nomeDoArquivo("   "), "retrospectiva.mp4");
});

test("quebra de linhas pela largura", () => {
  const medir = (s: string) => s.length * 10;
  assert.deepEqual(quebrarLinhas(medir, "Obrigado por cada momento", 120), ["Obrigado por", "cada momento"]);
  assert.deepEqual(quebrarLinhas(medir, "Supercalifragilístico", 50), ["Supercalifragilístico"]);
});
