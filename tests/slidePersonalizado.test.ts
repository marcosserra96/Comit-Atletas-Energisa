import { test } from "node:test";
import assert from "node:assert/strict";
import {
  alinharElementos,
  caixaDoGrupo,
  distribuirElementos,
  noLaco,
  escalaDoConteudo,
  escalarFonte,
  calcularEntradas,
  encaixar,
  limitarCaixa,
  novoElemento,
  redimensionar,
  resolverElementos,
  usaNumerosDoAno,
  validarElementos,
  validarFundo,
  validarOrdem,
  type ElementoSlide,
  type NumerosDoPeriodo,
} from "../src/lib/slidePersonalizado";
import { duplicarReuniao, imagensDoLivre, montarRoteiro, novoSlideLivre, passosDoSlide, temaDaReuniao, validarCamadas, validarReuniao } from "../src/lib/reuniaoResultados";

const linha = (id: string, nome: string, posicao: number, pontos: number, treinos: number, km: number) => ({ id, nome, posicao, pontos, treinos, km });
const totais = (atletas: number, treinos: number, pontos: number, km: number) => ({ atletas, treinos, pontos, km });

const numeros: NumerosDoPeriodo = {
  corrida: {
    ranking: [linha("ana", "Ana Souza", 1, 300, 20, 150.4), linha("bia", "Bia Lima", 2, 200, 25, 90), linha("caio", "Caio Reis", 3, 200, 10, 90), linha("duda", "Duda Alves", 4, 0, 0, 0)],
    totais: totais(3, 55, 700, 330.4),
  },
  bicicleta: {
    // Quem trocou de modalidade aparece com o id da fatia ("bia~bicicleta").
    ranking: [linha("edu", "Edu Prado", 1, 400, 12, 800), linha("bia~bicicleta", "Bia Lima", 2, 50, 3, 60)],
    totais: totais(2, 15, 450, 860),
  },
};

function el<T extends ElementoSlide["tipo"]>(tipo: T, extra: Partial<Extract<ElementoSlide, { tipo: T }>> = {}) {
  return { ...novoElemento(tipo), ...extra } as Extract<ElementoSlide, { tipo: T }>;
}

test("entradas: ao abrir em sequência, cliques numerados e 'junto' no mesmo clique", () => {
  const a = el("texto", { id: "a", entrada: { efeito: "subir", quando: "abrir" } });
  const b = el("texto", { id: "b", entrada: { efeito: "aparece", quando: "abrir" } });
  const c = el("forma", { id: "c", entrada: { efeito: "zoom", quando: "clique" } });
  const d = el("forma", { id: "d", entrada: { efeito: "subir", quando: "junto" } });
  const e = el("texto", { id: "e", entrada: { efeito: "nenhum", quando: "clique" } });
  const parado = el("texto", { id: "parado" });
  const { porId, passos } = calcularEntradas([a, b, c, d, e, parado]);
  assert.equal(passos, 2);
  assert.deepEqual(porId.get("a"), { passo: 0, atraso: 0, efeito: "subir" });
  assert.deepEqual(porId.get("b"), { passo: 0, atraso: 150, efeito: "aparece" });
  assert.deepEqual(porId.get("c"), { passo: 1, atraso: 0, efeito: "zoom" });
  assert.deepEqual(porId.get("d"), { passo: 1, atraso: 150, efeito: "subir" });
  assert.deepEqual(porId.get("e"), { passo: 2, atraso: 0, efeito: "nenhum" });
  assert.equal(porId.has("parado"), false);
});

test("entradas: a ordem escolhida vale sobre a de criação; 'junto' sem clique antes entra ao abrir", () => {
  const a = el("texto", { id: "a", entrada: { efeito: "subir", quando: "clique" } });
  const b = el("texto", { id: "b", entrada: { efeito: "subir", quando: "clique" } });
  const j = el("texto", { id: "j", entrada: { efeito: "subir", quando: "junto" } });
  const { porId } = calcularEntradas([a, b, j], ["j", "b", "a"]);
  assert.equal(porId.get("j")!.passo, 0);
  assert.equal(porId.get("b")!.passo, 1);
  assert.equal(porId.get("a")!.passo, 2);
});

test("atleta: pontos somam as duas modalidades de quem trocou; posição é a da equipe atual", () => {
  const pessoas = new Map([["bia", { nome: "Bia Lima", equipe: "corrida" as const }]]);
  const r = resolverElementos(
    [el("atleta", { id: "p", atletaId: "bia", dado: "pontos" }), el("atleta", { id: "q", atletaId: "bia", dado: "posicao" }), el("atleta", { id: "z", atletaId: "duda", dado: "posicao" })],
    { reuniao: numeros, pessoas: new Map([...pessoas, ["duda", { nome: "Duda Alves", equipe: "corrida" as const }]]) },
  );
  const valor = (i: number) => (r.elementos[i].dados?.tipo === "atleta" ? r.elementos[i].dados.atleta?.valor : undefined);
  assert.equal(valor(0), "250 pts");
  assert.equal(valor(1), "2º lugar");
  assert.equal(valor(2), "Sem pontos no período");
});

test("atleta sem escolha ou que não existe mais: bloco vazio", () => {
  const r = resolverElementos([el("atleta", { atletaId: null }), el("atleta", { atletaId: "sumiu" })], { reuniao: numeros, pessoas: new Map() });
  for (const e of r.elementos) assert.deepEqual(e.dados, { tipo: "atleta", atleta: null });
});

test("número: soma as equipes e usa o ano quando pedido (sem ano, cai no período da reunião)", () => {
  const ano: NumerosDoPeriodo = { corrida: { ranking: [], totais: totais(10, 500, 9000, 4321.6) }, bicicleta: { ranking: [], totais: totais(5, 100, 2000, 1000) } };
  const km = el("numero", { dado: "km", equipe: "todas" });
  const kmAno = el("numero", { dado: "km", equipe: "todas", periodo: "ano", rotulo: "km no ano" });
  const r = resolverElementos([km, kmAno], { reuniao: numeros, ano });
  assert.deepEqual(r.elementos[0].dados, { tipo: "numero", valor: "1.190", rotulo: "km rodados · Corrida e bike" });
  assert.deepEqual(r.elementos[1].dados, { tipo: "numero", valor: "5.322", rotulo: "km no ano" });
  const semAno = resolverElementos([kmAno], { reuniao: numeros });
  assert.equal(semAno.elementos[0].dados?.tipo === "numero" && semAno.elementos[0].dados.valor, "1.190");
});

test("ranking por pontos usa a classificação oficial; por treinos, empates dividem a posição", () => {
  const pontos = resolverElementos([el("ranking", { equipe: "corrida", criterio: "pontos", quantos: 5 })], { reuniao: numeros });
  const lp = pontos.elementos[0].dados?.tipo === "ranking" ? pontos.elementos[0].dados.linhas : [];
  // Quem não pontuou fica de fora.
  assert.deepEqual(lp.map((l) => [l.nome, l.posicao, l.valor]), [["Ana Souza", 1, "300 pts"], ["Bia Lima", 2, "200 pts"], ["Caio Reis", 3, "200 pts"]]);

  const km = resolverElementos([el("ranking", { equipe: "corrida", criterio: "km", quantos: 3 })], { reuniao: numeros });
  const lk = km.elementos[0].dados?.tipo === "ranking" ? km.elementos[0].dados.linhas : [];
  assert.deepEqual(lk.map((l) => [l.nome, l.posicao]), [["Ana Souza", 1], ["Bia Lima", 2], ["Caio Reis", 2]]);

  // As duas equipes: quem trocou aparece uma vez, com a soma.
  const todas = resolverElementos([el("ranking", { equipe: "todas", criterio: "treinos", quantos: 3 })], { reuniao: numeros });
  const lt = todas.elementos[0].dados?.tipo === "ranking" ? todas.elementos[0].dados.linhas : [];
  assert.deepEqual(lt.map((l) => [l.id, l.posicao, l.valor]), [["bia", 1, "28 treinos"], ["ana", 2, "20 treinos"], ["edu", 3, "12 treinos"]]);
});

test("fotos: só quem ainda existe, na ordem escolhida", () => {
  const pessoas = new Map([
    ["ana", { nome: "Ana Souza", equipe: "corrida" as const, fotoVersao: 3 }],
    ["edu", { nome: "Edu Prado", equipe: "bicicleta" as const }],
  ]);
  const r = resolverElementos([el("fotos", { atletaIds: ["edu", "sumiu", "ana"] })], { reuniao: numeros, pessoas });
  assert.deepEqual(r.elementos[0].dados, { tipo: "fotos", pessoas: [{ id: "edu", nome: "Edu Prado", fotoVersao: undefined }, { id: "ana", nome: "Ana Souza", fotoVersao: 3 }] });
});

test("validar: descarta tipos desconhecidos, limita tamanhos e textos, não repete id", () => {
  const lixo = [
    { tipo: "video", x: 0, y: 0, l: 10, a: 10 },
    { id: "x1", tipo: "texto", x: 99999, y: -99999, l: 5, a: 99999, texto: "a".repeat(900), tamanho: 9000, cor: "red", entrada: { efeito: "voar", quando: "clique" } },
    { id: "x1", tipo: "forma", x: 10, y: 10, l: 100, a: 2, cor: "#ABCDEF", opacidade: 5 },
    { id: "x3", tipo: "fotos", x: 0, y: 0, l: 100, a: 100, atletaIds: Array.from({ length: 40 }, (_, i) => `a${i % 30}`) },
    "texto",
  ];
  const v = validarElementos(lixo);
  assert.equal(v.length, 3);
  const t = v[0];
  assert.equal(t.tipo, "texto");
  if (t.tipo === "texto") {
    assert.equal(t.texto.length, 600);
    assert.equal(t.tamanho, 320);
    assert.equal(t.cor, null);
    assert.deepEqual(t.entrada, { efeito: "nenhum", quando: "clique" });
  }
  assert.equal(t.l, 24);
  assert.equal(t.x, 1880);
  assert.notEqual(v[1].id, "x1");
  if (v[1].tipo === "forma") {
    assert.equal(v[1].cor, "#abcdef");
    assert.equal(v[1].opacidade, 1);
    assert.equal(v[1].a, 4);
  }
  if (v[2].tipo === "fotos") assert.equal(v[2].atletaIds.length, 24);
  assert.deepEqual(validarFundo({ tipo: "imagem", imagemId: "abc", escurecer: false, cor: "x" }), { tipo: "imagem", cor: "#0b2c5f", imagemId: "abc", escurecer: false });
  assert.deepEqual(validarOrdem(["x3", "nao-existe", "x3", 5], v), ["x3"]);
});

test("caixa: nunca some do slide e tem tamanho mínimo", () => {
  const r = limitarCaixa({ ...novoElemento("texto"), x: -5000, y: 5000, l: 2, a: 2 });
  assert.deepEqual([r.x, r.y, r.l, r.a], [16, 1040, 24, 24]);
});

test("encaixe: gruda no centro do slide e na borda de outro elemento", () => {
  const centro = encaixar({ x: 755, y: 100, l: 400, a: 100 }, []);
  assert.equal(centro.x, 760);
  assert.deepEqual(centro.guias, [{ eixo: "x", em: 960 }]);
  const borda = encaixar({ x: 300, y: 497, l: 100, a: 100 }, [{ x: 600, y: 600, l: 200, a: 200 }]);
  assert.equal(borda.y, 500);
  const longe = encaixar({ x: 300, y: 300, l: 100, a: 100 }, []);
  assert.deepEqual(longe, { x: 300, y: 300, guias: [] });
});

test("redimensionar: alça de canto com proporção, alça lateral livre, mínimo respeitado", () => {
  const orig = { x: 100, y: 100, l: 400, a: 200 };
  assert.deepEqual(redimensionar(orig, "se", 200, 10, true), { x: 100, y: 100, l: 600, a: 300 });
  assert.deepEqual(redimensionar(orig, "nw", 100, 0, true), { x: 200, y: 150, l: 300, a: 150 });
  assert.deepEqual(redimensionar(orig, "e", 50, 999, true), { x: 100, y: 100, l: 450, a: 200 });
  assert.deepEqual(redimensionar(orig, "w", 1000, 0, false), { x: 476, y: 100, l: 24, a: 200 });
});

test("roteiro: slide personalizado sai com os números, conta os cliques e salva limpo", () => {
  const livre = novoSlideLivre("personalizado");
  assert.equal(livre.elementos?.length, 1);
  const bloco = el("numero", { id: "n", dado: "treinos", equipe: "corrida", entrada: { efeito: "zoom", quando: "clique" } });
  const img = el("imagem", { id: "i", imagemId: "img1" });
  livre.elementos = [...(livre.elementos ?? []), bloco, img];
  livre.fundo = { tipo: "imagem", cor: "#000000", imagemId: "fundo1", escurecer: true };
  assert.deepEqual(imagensDoLivre(livre).sort(), ["fundo1", "img1"]);
  assert.equal(usaNumerosDoAno(livre.elementos), false);

  const vazio = { modalidade: "corrida" as const, ranking: [], podio: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0, kmPorTreino: 0 } };
  const corrida = { ...vazio, ranking: numeros.corrida.ranking.map((l) => ({ ...l, novo: false })), totais: { ...numeros.corrida.totais, kmPorTreino: 6 } };
  const slides = montarRoteiro({
    reuniao: { periodo: { nome: "3º Trimestre", inicio: "2026-07-01", fim: "2026-09-30" }, secoes: [{ id: livre.id, tipo: "livre", ativo: true }], livres: [livre] },
    corrida,
    bicicleta: { ...vazio, modalidade: "bicicleta" },
    novos: [],
    regras: [],
    periodos: [],
    agenda: [],
    evento: null,
    pontosReuniao: null,
    hoje: "2026-10-01",
  });
  assert.equal(slides.length, 1);
  const s = slides[0];
  assert.equal(s.tipo, "personalizado");
  if (s.tipo !== "personalizado") return;
  assert.equal(s.passos, 1);
  assert.equal(passosDoSlide(s, temaDaReuniao({ revelarPodio: false })), 1);
  assert.equal(s.rotulo, "Título");
  const n = s.elementos.find((e) => e.id === "n");
  assert.deepEqual(n?.dados, { tipo: "numero", valor: "55", rotulo: "treinos · Corrida" });

  const salvo = validarReuniao({ periodo: { nome: "T", inicio: "2026-07-01", fim: "2026-09-30" }, secoes: [{ id: livre.id, tipo: "livre" }], livres: [{ ...livre, ordemEntrada: ["n", "fantasma"] }] });
  assert.ok("dados" in salvo);
  if ("dados" in salvo) {
    const l = salvo.dados.livres[0];
    assert.equal(l.layout, "personalizado");
    assert.equal(l.elementos?.length, 3);
    assert.deepEqual(l.ordemEntrada, ["n"]);
    assert.equal(l.fundo?.imagemId, "fundo1");
  }
});

test("lista item a item: um clique por item, em sequência no mesmo passo, e valida os itens", () => {
  const titulo = el("texto", { id: "t", entrada: { efeito: "subir", quando: "clique" } });
  const lista = el("lista", { id: "l", itens: ["a", "b", "c"], itemAItem: "clique" });
  const depois = el("forma", { id: "f", entrada: { efeito: "zoom", quando: "clique" } });
  const { porId, passos } = calcularEntradas([titulo, lista, depois]);
  assert.equal(passos, 5);
  assert.deepEqual(porId.get("l")?.itens?.map((i) => i.passo), [2, 3, 4]);
  assert.equal(porId.get("l")?.efeito, "subir");
  assert.equal(porId.get("f")?.passo, 5);

  const seq = el("lista", { id: "s", itens: ["a", "b"], itemAItem: "sequencia", entrada: { efeito: "esquerda", quando: "abrir" } });
  const r = calcularEntradas([seq]);
  assert.equal(r.passos, 0);
  assert.deepEqual(r.porId.get("s")?.itens, [{ passo: 0, atraso: 0 }, { passo: 0, atraso: 280 }]);

  const [v] = validarElementos([{ ...lista, itens: ["x".repeat(300), 5, ...Array(20).fill("i")], marcador: "estrela", itemAItem: "voando" }]);
  assert.equal(v.tipo, "lista");
  if (v.tipo === "lista") {
    assert.equal(v.itens.length, 12);
    assert.equal(v.itens[0].length, 200);
    assert.equal(v.marcador, "numero");
    assert.equal(v.itemAItem, "nao");
  }
});

test("camada livre: valida, entra no slide pronto com os cliques depois dos dele, e acompanha a cópia", () => {
  const texto = el("texto", { id: "x", entrada: { efeito: "subir", quando: "clique" } });
  const camadas = validarCamadas({
    "s-capa": { elementos: [texto], ocultos: ["0.1", "0.1", "abc", "1.2.3"] },
    "vazia": { elementos: [], ocultos: [] },
    "chave com espaço": { elementos: [texto] },
  });
  assert.deepEqual(Object.keys(camadas), ["s-capa"]);
  assert.deepEqual(camadas["s-capa"].ocultos, ["0.1", "1.2.3"]);

  const vazio = { modalidade: "corrida" as const, ranking: [], podio: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0, kmPorTreino: 0 } };
  const slides = montarRoteiro({
    reuniao: { periodo: { nome: "T", inicio: "2026-07-01", fim: "2026-09-30" }, secoes: [{ id: "s", tipo: "capa", ativo: true }], livres: [] },
    corrida: vazio,
    bicicleta: { ...vazio, modalidade: "bicicleta" },
    novos: [],
    regras: [],
    periodos: [],
    agenda: [],
    evento: null,
    pontosReuniao: null,
    hoje: "2026-10-01",
    camadas: { [`s`]: camadas["s-capa"] },
  });
  assert.equal(slides[0].chave, "s");
  assert.equal(slides[0].extras?.elementos.length, 1);
  assert.equal(passosDoSlide(slides[0], temaDaReuniao({})), 1);

  const copia = duplicarReuniao(
    { titulo: "t", periodo: { nome: "T", inicio: "2026-07-01", fim: "2026-09-30" }, eventoId: null, secoes: [{ id: "s", tipo: "premiacao", ativo: true }], livres: [], novosIncluir: [], novosExcluir: [], camadas: { "s-corrida-podio": camadas["s-capa"], "outra-x": camadas["s-capa"] } },
    { nome: "4º", inicio: "2026-10-01", fim: "2026-12-31" },
    null,
  );
  const novaSecao = copia.secoes[0].id;
  assert.deepEqual(Object.keys(copia.camadas ?? {}), [`${novaSecao}-corrida-podio`]);
});

test("elemento escondido (painel de seleção): guardado, mas fora do slide e das animações", () => {
  const titulo = { ...novoElemento("texto", { titulo: true }), entrada: { efeito: "subir" as const, quando: "clique" as const } };
  const escondido = { ...novoElemento("texto"), oculto: true, entrada: { efeito: "subir" as const, quando: "clique" as const } };
  const [a, b] = validarElementos([titulo, escondido]);
  assert.equal(a.oculto, undefined);
  assert.equal(b.oculto, true);
  // Escondido não vira um clique a mais na apresentação.
  assert.equal(calcularEntradas([a, b]).passos, 1);
  const r = resolverElementos([a, b], { reuniao: numeros });
  assert.deepEqual(r.elementos.map((e) => e.id), [a.id]);
  assert.equal(r.passos, 1);
});

test("tamanho das partes do slide pronto: valida a escala e chega ao slide", () => {
  const camadas = validarCamadas({
    so: { elementos: [], ajustes: { "0.1": 1.5, "0.2": 9, "0.3": 0.1, "0.4": 1, abc: 2 } },
    nada: { elementos: [], ajustes: { "0.1": 1 } },
  });
  assert.deepEqual(Object.keys(camadas), ["so"]);
  // Fora dos limites vai para o limite; 1 (original) e caminho inválido saem.
  assert.deepEqual(camadas.so.ajustes, { "0.1": 1.5, "0.2": 3, "0.3": 0.5 });
  const vazio = { modalidade: "corrida" as const, ranking: [], podio: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0, kmPorTreino: 0 } };
  const slides = montarRoteiro({
    reuniao: { periodo: { nome: "T", inicio: "2026-07-01", fim: "2026-09-30" }, secoes: [{ id: "s", tipo: "capa", ativo: true }], livres: [] },
    corrida: vazio,
    bicicleta: { ...vazio, modalidade: "bicicleta" },
    novos: [],
    regras: [],
    periodos: [],
    agenda: [],
    evento: null,
    pontosReuniao: null,
    hoje: "2026-10-01",
    camadas: { s: camadas.so },
  });
  assert.deepEqual(slides[0].extras?.ajustes, { "0.1": 1.5, "0.2": 3, "0.3": 0.5 });
});

test("conteúdo acompanha a caixa: blocos com dados escalam para caber; texto pelo canto escala a fonte", () => {
  const numero = novoElemento("numero");
  assert.equal(escalaDoConteudo(numero), 1);
  // O lado que limita manda (cabe sem cortar).
  assert.equal(escalaDoConteudo({ ...numero, l: 1280, a: 900 }), 2);
  assert.equal(escalaDoConteudo({ ...numero, l: 320, a: 300 }), 0.5);
  assert.equal(escalaDoConteudo({ ...numero, l: 40, a: 40 }), 0.3);
  assert.equal(escalaDoConteudo(novoElemento("texto")), 1);
  const texto = novoElemento("texto");
  const maior = escalarFonte(texto, 1.5);
  assert.equal(maior.tipo === "texto" && maior.tamanho, 66);
  const grande = escalarFonte({ ...texto, tamanho: 300 } as typeof texto, 2);
  assert.equal(grande.tipo === "texto" && grande.tamanho, 320);
  const forma = novoElemento("forma");
  assert.deepEqual(escalarFonte(forma, 2), forma);
});

test("vários elementos: alinhar entre si (ou no slide, sozinho), distribuir e laço", () => {
  const a = { ...novoElemento("forma"), id: "a", x: 100, y: 100, l: 200, a: 100 };
  const b = { ...novoElemento("forma"), id: "b", x: 500, y: 300, l: 100, a: 100 };
  const c = { ...novoElemento("forma"), id: "c", x: 1000, y: 200, l: 300, a: 100 };
  const els = [a, b, c];
  assert.deepEqual(alinharElementos(els, ["a", "b"], "esquerda").map((e) => e.x), [100, 100, 1000]);
  assert.deepEqual(alinharElementos(els, ["a", "b"], "base").map((e) => e.y), [300, 300, 200]);
  // Sozinho: no slide (1920 × 1080).
  assert.equal(alinharElementos(els, ["b"], "centro")[1].x, 910);
  // Distribuir: espaços iguais entre a, b e c (100..1300; sobra 600 → 300 cada).
  const d = distribuirElementos(els, ["a", "b", "c"], "h");
  assert.deepEqual(d.map((e) => e.x), [100, 600, 1000]);
  assert.deepEqual(distribuirElementos(els, ["a", "b"], "h"), els);
  assert.deepEqual(noLaco(els, { x: 50, y: 50, l: 500, a: 300 }), ["a", "b"]);
  assert.deepEqual(caixaDoGrupo([a, c]), { x: 100, y: 100, l: 1200, a: 200 });
});
