import { test } from "node:test";
import assert from "node:assert/strict";
import {
  capituloDoCaminho,
  contagem,
  duracaoLegivel,
  ehMusica,
  mesDoCapitulo,
  montarCenas,
  OPCOES_PADRAO,
  ordenarItens,
  rotuloDoMes,
  SEGUNDOS_TRANSICAO,
  tamanhoReduzido,
  tipoDoArquivo,
  tituloDoCapitulo,
  transicaoDa,
  type Cena,
  type ItemRetro,
} from "../src/lib/retrospectiva";
import { lugaresDosNumeros, saidaDaPilha } from "../src/lib/retrospectivaCenas";
import { numerosDaRetrospectiva, opcoesDaRetrospectiva, validarReuniao, type ResultadoEquipe } from "../src/lib/reuniaoResultados";

const dia = (iso: string) => Date.parse(`${iso}T12:00:00Z`);
const item = (id: string, data: string, extra: Partial<ItemRetro> = {}): ItemRetro => ({ id, nome: `${id}.jpg`, url: `blob:${id}`, tipo: "foto", data: dia(data), capitulo: "", retrato: false, ...extra });

test("arquivos aceitos: fotos, HEIC do iPhone, vídeos e música", () => {
  assert.equal(tipoDoArquivo({ type: "image/jpeg", name: "a.jpg" }), "foto");
  assert.equal(tipoDoArquivo({ type: "", name: "IMG_1.PNG" }), "foto");
  assert.equal(tipoDoArquivo({ type: "image/heic", name: "a.heic" }), "heic");
  assert.equal(tipoDoArquivo({ type: "", name: "IMG_2.HEIC" }), "heic");
  assert.equal(tipoDoArquivo({ type: "video/quicktime", name: "v.mov" }), "video");
  assert.equal(tipoDoArquivo({ type: "text/plain", name: "x.txt" }), null);
  assert.equal(tipoDoArquivo({ type: "image/jpeg", name: "._lixo.jpg" }), null);
  assert.equal(ehMusica({ type: "audio/mpeg", name: "trilha.mp3" }), true);
  assert.equal(ehMusica({ type: "", name: "trilha.M4A" }), true);
});

test("capítulos pelas subpastas e ordem pela data", () => {
  assert.equal(capituloDoCaminho("Retro/Corrida de março/IMG_1.jpg"), "Corrida de março");
  assert.equal(capituloDoCaminho("Retro/IMG_1.jpg"), "");
  assert.equal(capituloDoCaminho("Retro/A/B/IMG_1.jpg"), "A");
  assert.equal(tituloDoCapitulo("01 - Largada"), "Largada");
  assert.equal(tituloDoCapitulo("2026"), "2026");
  // Sem números: o capítulo que começa antes vem antes.
  const porData = ordenarItens([item("b2", "2026-05-02", { capitulo: "Bike" }), item("c1", "2026-03-01", { capitulo: "Corrida" }), item("b1", "2026-05-01", { capitulo: "Bike" }), item("solta", "2026-09-01")]);
  assert.deepEqual(porData.map((i) => i.id), ["solta", "c1", "b1", "b2"]);
  // Numerados: vale o número.
  const numerados = ordenarItens([item("x", "2026-01-01", { capitulo: "02 - Final" }), item("y", "2026-12-01", { capitulo: "01 - Começo" })]);
  assert.deepEqual(numerados.map((i) => i.id), ["y", "x"]);
});

test("cenas: capítulo, duplas de fotos em pé, legenda do mês, favorita, oculta e encerramento", () => {
  const itens = [
    item("a", "2026-03-01", { capitulo: "Corrida" }),
    item("b", "2026-03-02", { capitulo: "Corrida", retrato: true }),
    item("c", "2026-03-03", { capitulo: "Corrida", retrato: true }),
    item("d", "2026-04-01", { capitulo: "Corrida", favorita: true }),
    item("e", "2026-04-02", { capitulo: "Corrida", oculta: true }),
    item("v", "2026-04-03", { capitulo: "Corrida", tipo: "video", duracao: 42 }),
  ];
  const { cenas, total } = montarCenas(itens, OPCOES_PADRAO);
  assert.deepEqual(
    cenas.map((c) => c.tipo),
    ["capitulo", "foto", "dupla", "foto", "video", "encerramento"],
  );
  assert.deepEqual(cenas.map((c) => ("legenda" in c ? c.legenda : "-")), ["-", "Março 2026", null, "Abril 2026", null, "-"]);
  assert.equal(cenas[3].duracao, 8);
  assert.equal(cenas[4].duracao, 20);
  assert.equal(cenas[5].tipo === "encerramento" && cenas[5].total, 5);
  assert.equal(total, 4 + 3.5 + 5 + 6.5 + 8 + 20);
  // Repetir: sem encerramento. Sem legendas: nenhuma.
  const r = montarCenas(itens, { ...OPCOES_PADRAO, repetir: true, legendas: false }).cenas;
  assert.equal(r.at(-1)!.tipo, "video");
  assert.ok(r.every((c) => !("legenda" in c) || c.legenda === null));
});

test("montagens no ritmo: colagem, diagonal, grade, pilha, trio, faixas e filme entre fotos sozinhas", () => {
  const itens = Array.from({ length: 40 }, (_, i) => item(`f${String(i).padStart(2, "0")}`, `2026-05-${String((i % 28) + 1).padStart(2, "0")}`, { nome: `f${String(i).padStart(2, "0")}.jpg`, data: dia("2026-05-01") + i * 60000 }));
  const { cenas } = montarCenas(itens, OPCOES_PADRAO);
  assert.deepEqual(
    cenas.map((c) => ("itens" in c ? `${c.tipo}:${c.itens.length}` : c.tipo)),
    ["foto", "colagem:5", "foto", "diagonal:2", "foto", "grade:9", "foto", "pilha:4", "foto", "mosaico:3", "foto", "tiras:3", "foto", "faixa:6", "foto", "encerramento"],
  );
  // Cada foto aparece uma vez, na ordem.
  const vistas = cenas.flatMap((c) => (c.tipo === "foto" ? [c.item.id] : "itens" in c ? c.itens.map((x) => x.id) : []));
  assert.deepEqual(vistas, itens.map((x) => x.id));
  // Sem montagens: uma por vez.
  assert.ok(montarCenas(itens, { ...OPCOES_PADRAO, montagens: false }).cenas.every((c) => c.tipo === "foto" || c.tipo === "encerramento"));
  // Estrela no meio quebra a montagem (favorita fica sozinha).
  const comEstrela = itens.map((x, k) => (k === 3 ? { ...x, favorita: true } : x));
  assert.deepEqual(montarCenas(comEstrela, OPCOES_PADRAO).cenas.slice(0, 3).map((c) => ("itens" in c ? `${c.tipo}:${c.itens.length}` : c.tipo)), ["foto", "foto", "foto"]);
});

test("ajuste à música estica as cenas de foto", () => {
  const itens = Array.from({ length: 12 }, (_, i) => item(`f${i}`, `2026-05-${String(i + 1).padStart(2, "0")}`));
  const normal = montarCenas(itens, OPCOES_PADRAO);
  const ajustado = montarCenas(itens, { ...OPCOES_PADRAO, ajustarMusica: true }, normal.total * 2 - 4);
  assert.equal(Math.round(ajustado.total), Math.round(normal.total * 2 - 4));
  assert.equal(montarCenas(itens, { ...OPCOES_PADRAO, ajustarMusica: true }, null).total, normal.total);
});

test("embaralhar é repetível e não mistura capítulos", () => {
  const itens = [...Array.from({ length: 6 }, (_, i) => item(`a${i}`, `2026-01-0${i + 1}`, { capitulo: "01 A" })), ...Array.from({ length: 6 }, (_, i) => item(`b${i}`, `2026-02-0${i + 1}`, { capitulo: "02 B" }))];
  const ordem = (o: typeof OPCOES_PADRAO) => montarCenas(itens, o).cenas.flatMap((c) => (c.tipo === "foto" ? [c.item.id] : "itens" in c ? c.itens.map((i) => i.id) : []));
  const um = ordem({ ...OPCOES_PADRAO, embaralhar: true });
  assert.deepEqual(um, ordem({ ...OPCOES_PADRAO, embaralhar: true }));
  assert.notDeepEqual(um, ordem(OPCOES_PADRAO));
  assert.ok(um.slice(0, 6).every((id) => id.startsWith("a")));
});

test("textos auxiliares e opções salvas", () => {
  assert.equal(rotuloDoMes(dia("2026-12-31")), "Dezembro 2026");
  assert.equal(duracaoLegivel(45), "45 s");
  assert.equal(duracaoLegivel(200), "3 min 20 s");
  assert.deepEqual(tamanhoReduzido(4032, 3024), { largura: 1920, altura: 1440 });
  assert.deepEqual(tamanhoReduzido(800, 600), { largura: 800, altura: 600 });
  assert.deepEqual(opcoesDaRetrospectiva({}), { segundos: 5, repetir: false, embaralhar: false, legendas: true, ajustarMusica: false, montagens: true, numeros: "ano" });
  const r = validarReuniao({
    periodo: { nome: "T", inicio: "2026-06-01", fim: "2026-08-31" },
    secoes: [{ id: "r", tipo: "livre", ativo: true }],
    livres: [{ id: "r", layout: "retrospectiva", titulo: "R", sobretitulo: "", texto: "", imagemId: null, segundos: 99, retro: { repetir: true, embaralhar: "x" } }],
  });
  assert.ok("dados" in r);
  if ("dados" in r) {
    assert.equal(r.dados.livres[0].segundos, 15);
    assert.deepEqual(r.dados.livres[0].retro, { repetir: true, embaralhar: false, legendas: true, ajustarMusica: false, montagens: true, numeros: "ano" });
  }
});

test("organização: ordem dos eventos, título e frase do evento e frase na foto", () => {
  const itens = [
    item("c1", "2026-03-01", { capitulo: "Corrida de março" }),
    item("c2", "2026-03-02", { capitulo: "Corrida de março" }),
    item("b1", "2026-05-01", { capitulo: "Pedal do lago" }),
    item("b2", "2026-05-02", { capitulo: "Pedal do lago" }),
  ];
  const org = {
    capitulos: [{ nome: "Pedal do lago", titulo: "Pedal das águas", texto: "120 km juntos" }, { nome: "Corrida de março" }],
    frases: { b2: "Chegamos!" },
  };
  const { cenas } = montarCenas(itens, { ...OPCOES_PADRAO, montagens: false, legendas: false }, null, org);
  const capitulos = cenas.filter((c) => c.tipo === "capitulo");
  assert.deepEqual(capitulos.map((c) => c.titulo), ["Pedal das águas", "Corrida de março"], "a ordem escolhida manda");
  assert.equal(capitulos[0].tipo === "capitulo" && capitulos[0].texto, "120 km juntos");
  const comFrase = cenas.find((c) => c.tipo === "foto" && c.item.id === "b2");
  assert.equal(comFrase?.tipo === "foto" && comFrase.frase, "Chegamos!");
  assert.equal(comFrase?.tipo === "foto" && comFrase.duracao, OPCOES_PADRAO.segundos * 1.6, "foto com frase fica mais tempo");
});

// ---------- números, régua do ano, montagens novas e transições ----------

const equipe = (treinos: number, km: number, atletas: number) => ({ modalidade: "corrida", ranking: [], podio: [], totais: { atletas, treinos, pontos: 0, km, kmPorTreino: 0 } }) as unknown as ResultadoEquipe;

test("o ano em números: totais das duas equipes, eventos e momentos, antes do encerramento", () => {
  const reuniao = { nome: "3º Trimestre", corrida: equipe(300, 1200.4, 20), bicicleta: equipe(100, 3000, 10) };
  const ano = { periodo: { nome: "2026", inicio: "2026-01-01", fim: "2026-09-30" }, corrida: equipe(900, 4000, 25), bicicleta: equipe(400, 9000.6, 12) };
  const doAno = numerosDaRetrospectiva({ numeros: "ano" }, reuniao, ano);
  assert.equal(doAno?.titulo, "2026 em números");
  assert.deepEqual(doAno?.itens.map((n) => n.valor), [1300, 13001, 37]);
  assert.equal(numerosDaRetrospectiva({ numeros: "reuniao" }, reuniao, ano)?.titulo, "3º Trimestre em números");
  // "Do ano" sem os dados do ano cai nos da reunião.
  assert.equal(numerosDaRetrospectiva({ numeros: "ano" }, reuniao, null)?.titulo, "3º Trimestre em números");
  assert.equal(numerosDaRetrospectiva({ numeros: "nao" }, reuniao, ano), null);

  const itens = [...Array.from({ length: 3 }, (_, i) => item(`a${i}`, "2026-03-10", { capitulo: "01 Corrida" })), ...Array.from({ length: 3 }, (_, i) => item(`b${i}`, "2026-06-10", { capitulo: "02 Pedal" }))];
  const { cenas } = montarCenas(itens, OPCOES_PADRAO, null, undefined, doAno);
  const n = cenas.at(-2);
  assert.equal(cenas.at(-1)?.tipo, "encerramento");
  assert.ok(n && n.tipo === "numeros");
  if (n?.tipo === "numeros") assert.deepEqual(n.numeros.map((x) => `${x.valor} ${x.rotulo}`), ["1300 treinos", "13001 km percorridos", "37 atletas", "2 eventos", "6 momentos registrados"]);
  // Sem números do portal, ou desligado: sem a cena.
  assert.ok(!montarCenas(itens, OPCOES_PADRAO).cenas.some((c) => c.tipo === "numeros"));
  assert.ok(!montarCenas(itens, { ...OPCOES_PADRAO, numeros: "nao" }, null, undefined, doAno).cenas.some((c) => c.tipo === "numeros"));
  // Zeros ficam de fora.
  const zerado = montarCenas(itens, OPCOES_PADRAO, null, undefined, { titulo: "X", itens: [{ rotulo: "treinos", valor: 0 }] }).cenas.find((c) => c.tipo === "numeros");
  assert.ok(zerado?.tipo === "numeros" && !zerado.numeros.some((x) => x.rotulo === "treinos"));
});

test("contador freia no fim e os números se arrumam em linhas de até 3", () => {
  assert.equal(contagem(1000, 0), 0);
  assert.equal(contagem(1000, 1), 1000);
  assert.ok(contagem(1000, 0.5) > 500);
  assert.equal(new Set(lugaresDosNumeros(3).map((l) => l.y)).size, 1);
  assert.deepEqual(lugaresDosNumeros(4).map((l) => l.y), [320, 320, 660, 660]);
  // 5 números: a 2ª linha (2) fica centralizada.
  const cinco = lugaresDosNumeros(5);
  assert.ok(cinco[3].x > cinco[0].x);
});

test("régua do ano: mês do capítulo pela data do meio, andando desde o capítulo anterior", () => {
  assert.deepEqual(mesDoCapitulo([item("x", "2026-03-02"), item("y", "2026-03-20"), item("z", "2026-09-01")]), { mes: 2, ano: 2026 });
  assert.equal(mesDoCapitulo([]), null);
  const itens = [
    ...[1, 2].map((i) => item(`a${i}`, "2026-03-10", { capitulo: "01 A" })),
    ...[1, 2].map((i) => item(`b${i}`, "2026-06-10", { capitulo: "02 B" })),
    ...[1, 2].map((i) => item(`c${i}`, "2027-01-10", { capitulo: "03 C" })),
  ];
  const caps = montarCenas(itens, OPCOES_PADRAO).cenas.filter((c): c is Extract<Cena, { tipo: "capitulo" }> => c.tipo === "capitulo");
  assert.deepEqual(caps.map((c) => [c.mes, c.ano, c.mesDe]), [[2, 2026, null], [5, 2026, 2], [0, 2027, null]]);
  // Embaralhado: sem régua.
  assert.ok(montarCenas(itens, { ...OPCOES_PADRAO, embaralhar: true }).cenas.every((c) => c.tipo !== "capitulo" || c.mes === null));
});

test("diagonal só com fotos deitadas; pilha voa uma de cada vez antes do fim", () => {
  const emPe = Array.from({ length: 6 }, (_, i) => item(`p${i}`, "2026-05-01", { retrato: true, data: dia("2026-05-01") + i }));
  assert.ok(!montarCenas(emPe, OPCOES_PADRAO).cenas.some((c) => c.tipo === "diagonal"));
  const saidas = [0, 1, 2].map((k) => saidaDaPilha(k, 4, 7));
  assert.ok(saidas.every((t, k) => k === 0 || t > saidas[k - 1]));
  assert.ok(saidas[2] + 0.7 < 7);
});

test("transição de cada cena: igual para o telão e o vídeo", () => {
  const capitulo: Cena = { tipo: "capitulo", titulo: "A", texto: null, quantidade: 1, fotos: [], duracao: 3, mes: null, ano: null, mesDe: null };
  assert.equal(transicaoDa(capitulo, 0), "cortina");
  assert.equal(transicaoDa({ tipo: "numeros", titulo: "", numeros: [], fotos: [], duracao: 7 }, 3), "circulo");
  assert.equal(transicaoDa({ tipo: "foto", item: item("e", "2026-01-01", { favorita: true }), legenda: null, frase: null, duracao: 5 }, 2), "clarao");
  const giro = [0, 1, 2, 3, 4, 5].map((i) => transicaoDa({ tipo: "foto", item: item("f", "2026-01-01"), legenda: null, frase: null, duracao: 5 }, i));
  assert.ok(new Set(giro).size >= 3);
  assert.ok(Object.values(SEGUNDOS_TRANSICAO).every((s) => s > 0 && s <= 1));
});
