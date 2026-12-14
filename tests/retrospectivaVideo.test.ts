import { test } from "node:test";
import assert from "node:assert/strict";
import { montarCenas, OPCOES_PADRAO, SEGUNDOS_ABERTURA, type ItemRetro } from "../src/lib/retrospectiva";
import { bezier, CURVA, linhaDoTempo, nomeDoArquivo, progresso, SEGUNDOS_ENCERRAMENTO, totalDeQuadros, trechoNoTempo } from "../src/lib/retroVideo/linhaDoTempo";
import { frequencia, partitura, secaoDoCompasso } from "../src/lib/retroVideo/trilha";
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

test("trilha: seções em ordem e fechamento nos dois últimos compassos", () => {
  assert.equal(secaoDoCompasso(0, 40), "intro");
  assert.equal(secaoDoCompasso(4, 40), "verso");
  assert.equal(secaoDoCompasso(12, 40), "refrao");
  assert.equal(secaoDoCompasso(20, 40), "respiro");
  assert.equal(secaoDoCompasso(24, 40), "verso");
  assert.equal(secaoDoCompasso(38, 40), "fim");
  assert.equal(secaoDoCompasso(39, 40), "fim");
});

test("trilha: notas dentro do tempo do vídeo, sempre iguais e com refrão animado", () => {
  for (const estilo of ["animada", "emocionante"] as const) {
    const segundos = 95;
    const a = partitura(estilo, segundos);
    const b = partitura(estilo, segundos);
    assert.deepEqual(a, b, "determinística");
    assert.ok(a.notas.length > 100);
    assert.ok(a.notas.every((n) => n.t >= 0 && n.t < segundos && n.vel > 0 && n.vel <= 1));
    assert.ok(a.compassos * a.segundosPorCompasso >= segundos);
    assert.ok(a.notas.some((n) => n.inst === "sino"), "melodia no refrão");
    assert.ok(a.notas.some((n) => n.inst === "bumbo"));
  }
  const curta = partitura("animada", 8);
  assert.ok(curta.notas.length > 0 && curta.notas.every((n) => n.t < 8));
  assert.ok(Math.abs(frequencia(69) - 440) < 1e-9);
});

test("trilha rock: rápida, com guitarra abafada no verso, acordes abertos e solo no refrão, e fim no Mi", async () => {
  const { partituraRock, secaoRock, BPM_ROCK } = await import("../src/lib/retroVideo/trilhaRock");
  assert.ok(BPM_ROCK >= 140);
  const p = partituraRock(120);
  assert.deepEqual(p, partituraRock(120), "determinística");
  assert.ok(p.notas.every((n) => n.t >= 0 && n.t < 120 && n.vel > 0 && n.vel <= 1));
  const compasso = p.segundosPorCompasso;
  const naSecao = (s: string) => p.notas.filter((n) => secaoRock(Math.floor(n.t / compasso), p.compassos) === s);
  assert.ok(naSecao("verso").some((n) => n.inst === "guitarra" && n.abafada));
  assert.ok(naSecao("refrao").some((n) => n.inst === "solo"));
  assert.ok(naSecao("refrao").filter((n) => n.inst === "prato").length >= 2);
  const ultima = p.notas.filter((n) => n.inst === "guitarra").at(-1)!;
  assert.equal(ultima.midi, 40, "termina no Mi");
  // Virada de tons antes de cada seção nova.
  assert.ok(p.notas.some((n) => n.inst === "tom" && secaoRock(Math.floor(n.t / compasso), p.compassos) === "verso"));
});
