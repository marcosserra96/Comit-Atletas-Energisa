import { test } from "node:test";
import assert from "node:assert/strict";
import {
  agendaDoAno,
  intervaloDeMeses,
  mesesDoPeriodo,
  montarRoteiro,
  novosAtletas,
  paginarClassificacao,
  periodosDeApuracao,
  regrasParaSlide,
  resultadosDaEquipe,
  reuniaoPadrao,
  validarReuniao,
  verificarAntesDeApresentar,
  aniversariantesDoPeriodo,
  completarSecoes,
  destaquesDoPeriodo,
  paginarDestaques,
  periodoDoAno,
  noPeriodo,
  periodoAnterior,
  trechoEquivalente,
  sortearEntre,
  resumoParaAtletas,
  estiloDoLivre,
  estiloSalvo,
  fundoEscuro,
  temaDaReuniao,
  passosDoSlide,
  categoriasDaSecao,
  categoriaDoDestaque,
  nomeDaSecao,
  periodoDoAnoAte,
  textoDoSlide,
  duplicarReuniao,
  acrescentarAoRoteiro,
  moverNoRoteiro,
  camposDeTexto,
  nomeDoDestaque,
  CATEGORIAS_DESTAQUE,
  TEXTOS_PADRAO,
} from "../src/lib/reuniaoResultados";
import type { AtletaDoc, EventoDoc, HistoricoPontoDoc, RegraPontuacaoDoc } from "../src/lib/types";

const atleta = (id: string, nome: string, equipe: AtletaDoc["equipe"], extra: Partial<AtletaDoc> = {}) =>
  ({ id, nome, equipe, ativo: true, email: null, role: "atleta", pontuacaoTotal: 0, authUid: null, criadoEm: null, atualizadoEm: null, ...extra }) as AtletaDoc;

const lanc = (atletaId: string, dataTreino: string, pontos: number, km = 5) =>
  ({ id: `${atletaId}-${dataTreino}-${pontos}`, atletaId, dataTreino, pontos, kmPercorrido: km, regraId: "r1", tipoLancamento: "treino", loteId: `${atletaId}-${dataTreino}`, estornado: false }) as unknown as HistoricoPontoDoc;

test("meses do período como na reunião", () => {
  assert.equal(mesesDoPeriodo("2026-06-01", "2026-08-31"), "Junho – Julho – Agosto");
  assert.equal(mesesDoPeriodo("2026-03-01", "2026-11-30"), "Março a Novembro");
  assert.equal(intervaloDeMeses("2026-06-01", "2026-08-31"), "(Junho a Agosto)");
});

test("resultados da equipe: só o período, empates e totais com km por treino", () => {
  const atletas = [atleta("a", "Ana", "corrida"), atleta("b", "Bia", "corrida"), atleta("c", "Caio", "corrida"), atleta("x", "Xis", "bicicleta"), atleta("i", "Inativo", "corrida", { ativo: false })];
  const lancamentos = [
    lanc("a", "2026-06-02", 2, 10), lanc("a", "2026-06-09", 2, 8),
    lanc("b", "2026-06-03", 2, 5), lanc("b", "2026-07-03", 2, 7),
    lanc("c", "2026-06-05", 1, 4),
    lanc("a", "2026-05-30", 9, 9), // fora do período
    lanc("x", "2026-06-02", 2, 40),
  ];
  const r = resultadosDaEquipe({ modalidade: "corrida", atletas, lancamentos, resumosMensais: [], inicio: "2026-06-01", fim: "2026-08-31", novos: new Set(["c"]) });
  assert.deepEqual(r.ranking.map((l) => [l.nome, l.posicao, l.pontos]), [["Ana", 1, 4], ["Bia", 1, 4], ["Caio", 2, 1]]);
  assert.equal(r.totais.atletas, 3);
  assert.equal(r.totais.treinos, 5);
  assert.equal(r.totais.km, 34);
  assert.ok(Math.abs(r.totais.kmPorTreino - 6.8) < 0.001);
  assert.equal(r.podio[0].total, 2);
  assert.equal(r.ranking[2].novo, true);
});

test("novos atletas: entrou na equipe no período, com ajustes do comitê", () => {
  const atletas = [
    atleta("a", "Ana", "corrida", { entrouNaEquipeEm: "2026-07-10" }),
    atleta("b", "Bia", "bicicleta", { entrouNaEquipeEm: "2026-01-10" }),
    atleta("c", "Caio", "corrida"),
    atleta("f", "Fila", "fila_corrida", { entrouNaEquipeEm: "2026-07-10" }),
  ];
  const ids = (xs: AtletaDoc[]) => xs.map((a) => a.id);
  assert.deepEqual(ids(novosAtletas({ atletas, inicio: "2026-06-01", ate: "2026-09-30" })), ["a"]);
  assert.deepEqual(ids(novosAtletas({ atletas, inicio: "2026-06-01", ate: "2026-09-30", incluir: ["c"], excluir: ["a"] })), ["c"]);
});

test("classificação em colunas iguais, até 45 por slide", () => {
  const n = (k: number) => Array.from({ length: k }, (_, i) => i);
  assert.deepEqual(paginarClassificacao(n(44)).map((s) => s.map((c) => c.length)), [[15, 15, 14]]);
  assert.deepEqual(paginarClassificacao(n(22)).map((s) => s.map((c) => c.length)), [[11, 11]]);
  assert.deepEqual(paginarClassificacao(n(10)).map((s) => s.map((c) => c.length)), [[10]]);
  // Sobra pequena cabe no mesmo slide, com linhas mais baixas.
  assert.deepEqual(paginarClassificacao(n(46)).map((s) => s.map((c) => c.length)), [[16, 16, 14]]);
  assert.deepEqual(paginarClassificacao(n(54)).map((s) => s.map((c) => c.length)), [[18, 18, 18]]);
  // Passou do limite: divide por igual, nunca um slide com um nome só.
  assert.deepEqual(paginarClassificacao(n(55)).map((s) => s.map((c) => c.length)), [[14, 14], [14, 13]]);
  assert.deepEqual(paginarClassificacao(n(109)).map((s) => s.flat().length), [37, 37, 35]);
  assert.deepEqual(paginarClassificacao(n(0)), []);
});

test("regras, agenda e períodos para os slides", () => {
  const regras = [
    { id: "a", descricao: "Treino fora", pontos: 1, modalidade: "ambas" },
    { id: "b", descricao: "Treino oficial", pontos: 2, modalidade: "ambas" },
    { id: "falta_justificada", descricao: "Falta", pontos: 0, modalidade: "ambas" },
  ] as RegraPontuacaoDoc[];
  assert.deepEqual(regrasParaSlide(regras).map((r) => r.pontos), [2, 1]);
  const ev = (id: string, data: string, modalidade: EventoDoc["modalidade"], tipo?: EventoDoc["tipo"]) => ({ id, data, modalidade, tipo, titulo: id, local: "x" }) as EventoDoc;
  const agenda = agendaDoAno([ev("c1", "2026-06-14", "corrida"), ev("b1", "2026-07-12", "bicicleta"), ev("r", "2026-07-01", "ambas", "reuniao"), ev("velho", "2025-12-01", "corrida")], "2026", "2026-07-01");
  assert.deepEqual(agenda.map((c) => [c.titulo, c.eventos.map((e) => [e.id, e.feito])]), [["Time Corrida", [["c1", true]]], ["Time Bike", [["b1", false]]]]);
  const p = periodosDeApuracao([{ nome: "1º", inicio: "2026-03-01", fim: "2026-05-31" }, { nome: "2º", inicio: "2026-06-01", fim: "2026-08-31" }, { nome: "3º", inicio: "2026-09-01", fim: "2026-11-30" }], "2026", "2026-07-15");
  assert.deepEqual(p.map((x) => x.situacao), ["fechado", "andamento", "proximo"]);
});

test("roteiro padrão segue a reunião de setembro e pula seções vazias", () => {
  const base = reuniaoPadrao({ nome: "2º Trimestre", inicio: "2026-06-01", fim: "2026-08-31" }, "ev1");
  const equipe = (modalidade: "corrida" | "bicicleta", nomes: string[]) =>
    resultadosDaEquipe({ modalidade, atletas: nomes.map((n) => atleta(n, n, modalidade)), lancamentos: nomes.map((n, i) => lanc(n, "2026-06-10", 10 - i)), resumosMensais: [], inicio: "2026-06-01", fim: "2026-08-31" });
  const slides = montarRoteiro({
    reuniao: base,
    corrida: equipe("corrida", ["A", "B", "C"]),
    bicicleta: equipe("bicicleta", ["X", "Y"]),
    novos: [],
    regras: [],
    periodos: [],
    agenda: [],
    evento: { id: "ev1", titulo: "Reunião", horario: "19:00 às 20:00" },
    pontosReuniao: 3,
    hoje: "2026-09-10",
  });
  assert.deepEqual(slides.map((s) => s.tipo), [
    "capa", "presenca", "divisoria", "conteudo", "regras", "divisoria", "totais",
    "divisoria", "podio", "classificacao", "podio", "classificacao", "divisoria", "divisoria", "app", "obrigado",
  ]);
  assert.equal(new Set(slides.map((s) => s.chave)).size, slides.length, "chaves únicas");
  // Cada slide sabe de que seção veio e tem um nome para a miniatura.
  assert.ok(slides.every((s) => s.secaoId && s.rotulo));
  assert.deepEqual(slides.slice(7, 10).map((s) => s.rotulo), ["Premiação · abertura", "Pódio · Corrida", "Classificação · Corrida"]);
  assert.equal(slides[2].rotulo, "Fala da Diretoria");
});

test("antes de apresentar: eventos sem pontos, período aberto, fotos, QR e slide vazio", () => {
  const base = reuniaoPadrao({ nome: "3º Trimestre", inicio: "2026-09-01", fim: "2026-11-30" }, null);
  base.livres[1].texto = "";
  const v = verificarAntesDeApresentar({
    reuniao: base,
    eventos: [
      { id: "e1", titulo: "Serra da Onça", data: "2026-10-04" },
      { id: "e2", titulo: "Corrida X", data: "2026-09-06" },
      { id: "e3", titulo: "Futura", data: "2026-11-20" },
      { id: "r1", titulo: "Reunião", data: "2026-10-07", tipo: "reuniao" },
    ],
    lancamentos: [{ eventoId: "e2", estornado: false }],
    semFoto: [{ id: "a", nome: "Ana" }],
    hoje: "2026-10-12",
  });
  assert.deepEqual(v.map((x) => x.id), ["eventos", "periodo", "fotos", "presenca", "vazios"]);
  assert.match(v[0].texto, /^1 evento/);
  assert.equal(v[0].acao?.href, "/gestao/pontuacao?evento=e1");
  // Período fechado, tudo certo: lista vazia.
  const ok = reuniaoPadrao({ nome: "2º", inicio: "2026-06-01", fim: "2026-08-31" }, "r1");
  assert.deepEqual(verificarAntesDeApresentar({ reuniao: ok, eventos: [], lancamentos: [], semFoto: [], hoje: "2026-10-12" }), []);
});

test("validação: período obrigatório, seções livres precisam do slide", () => {
  assert.ok("erro" in validarReuniao({ periodo: { inicio: "x", fim: "y" } }));
  const base = reuniaoPadrao({ nome: "T", inicio: "2026-06-01", fim: "2026-08-31" }, null);
  const r = validarReuniao({ ...base, livres: [] });
  assert.ok("dados" in r && r.dados.secoes.every((s) => s.tipo !== "livre"));
});

test("aniversariantes: dia e mês dentro do período, inclusive virando o ano", () => {
  const atletas = [
    atleta("a", "Ana", "corrida", { dataNascimento: "1990-07-12" }),
    atleta("b", "Bia", "bicicleta", { dataNascimento: "1985-06-01" }),
    atleta("c", "Caio", "corrida", { dataNascimento: "1992-09-01" }),
    atleta("d", "Duda", "fila_corrida", { dataNascimento: "1990-07-01" }),
    atleta("e", "Edu", "corrida", { dataNascimento: "2000-01-05" }),
  ];
  assert.deepEqual(aniversariantesDoPeriodo(atletas, "2026-06-01", "2026-08-31").map((x) => [x.nome, x.dia]), [["Bia", "01/06"], ["Ana", "12/07"]]);
  assert.deepEqual(aniversariantesDoPeriodo(atletas, "2026-12-01", "2027-02-28").map((x) => x.nome), ["Edu"]);
});

test("período anterior: trimestre do calendário ou a mesma duração logo antes", () => {
  const tri = [{ nome: "1º", inicio: "2026-03-01", fim: "2026-05-31" }, { nome: "2º", inicio: "2026-06-01", fim: "2026-08-31" }];
  assert.deepEqual(periodoAnterior({ inicio: "2026-06-01", fim: "2026-08-31" }, tri), { nome: "1º", inicio: "2026-03-01", fim: "2026-05-31" });
  assert.deepEqual(periodoAnterior({ inicio: "2026-10-01", fim: "2026-10-31" }, []), { nome: "período anterior", inicio: "2026-08-31", fim: "2026-09-30" });
});

const categoriasPadrao = categoriasDaSecao({});
const padrao = (d: { id: string }) => categoriasPadrao.has(categoriaDoDestaque(d.id));

test("destaques: evolução, sequência e mais km por equipe", () => {
  const atletas = ["A", "B", "X"].map((n, i) => atleta(n, n, i < 2 ? "corrida" : "bicicleta"));
  const res = (modalidade: "corrida" | "bicicleta", linhas: [string, number, number][]) =>
    ({ modalidade, podio: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0, kmPorTreino: 0 }, ranking: linhas.map(([id, treinos, km]) => ({ id, nome: id, posicao: 1, pontos: treinos * 5, treinos, km, novo: false })) });
  const d = destaquesDoPeriodo({
    atletas,
    atual: { corrida: res("corrida", [["A", 20, 150], ["B", 12, 200]]), bicicleta: res("bicicleta", [["X", 8, 900]]) },
    anterior: { nome: "2º Trimestre", corrida: res("corrida", [["A", 18, 0], ["B", 3, 0]]), bicicleta: res("bicicleta", [["X", 8, 0]]) },
    sequencias: new Map([["A", 9], ["B", 4]]),
    sequenciaAte: "2026-08-31",
  }).filter(padrao);
  assert.deepEqual(d.map((x) => [x.id, x.atleta.id, x.valor]), [["evolucao", "B", "+9"], ["sequencia", "A", "9"], ["km-corrida", "B", "200"], ["km-bicicleta", "X", "900"]]);
  // A comparação diz com o quê.
  assert.equal(d[0].detalhe, "12 treinos, contra 3 no 2º Trimestre");
  assert.equal(d[1].detalhe, "Treinou toda semana até 31/08");
});

test("destaques: quem não treinou no período anterior não conta como evolução", () => {
  const atletas = ["A", "N"].map((n) => atleta(n, n, "corrida"));
  const res = (linhas: [string, number][]) =>
    ({ modalidade: "corrida" as const, podio: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0, kmPorTreino: 0 }, ranking: linhas.map(([id, treinos]) => ({ id, nome: id, posicao: 1, pontos: treinos * 5, treinos, km: 0, novo: false })) });
  const vazio = { ...res([]), modalidade: "bicicleta" as const };
  const d = destaquesDoPeriodo({ atletas, atual: { corrida: res([["A", 10], ["N", 30]]), bicicleta: vazio }, anterior: { nome: "2025", corrida: res([["A", 6]]), bicicleta: vazio }, sequencias: new Map() });
  assert.equal(d[0].atleta.id, "A");
  assert.match(d[0].detalhe, /contra 6 em 2025$/);
});

test("destaques: treino mais longo de cada equipe e divisão em dois slides", () => {
  const atletas = [atleta("A", "Ana", "corrida"), atleta("X", "Xavier", "bicicleta")];
  const res = (modalidade: "corrida" | "bicicleta", id: string) =>
    ({ modalidade, podio: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0, kmPorTreino: 0 }, ranking: [{ id, nome: id, posicao: 1, pontos: 50, treinos: 10, km: 100, novo: false }] });
  const ativ = (atletaId: string, data: string, km: number, tipo: "treino" | "evento" | "avulso", descricao = "Treino") => ({ chave: `${atletaId}${data}`, atletaId, data, tipo, descricao, pontos: 5, km });
  const d = destaquesDoPeriodo({
    atletas,
    atual: { corrida: res("corrida", "A"), bicicleta: res("bicicleta", "X") },
    anterior: { nome: "2º Trimestre", corrida: res("corrida", "A"), bicicleta: { ...res("bicicleta", "X"), ranking: [{ ...res("bicicleta", "X").ranking[0], treinos: 5 }] } },
    sequencias: new Map([["A", 6]]),
    atividades: [ativ("A", "2026-09-12", 21.1, "evento", "Meia de Cuiabá"), ativ("A", "2026-09-20", 12, "treino"), ativ("X", "2026-10-02", 92.4, "treino"), ativ("X", "2026-10-03", 500, "avulso")],
  }).filter(padrao);
  const longos = d.filter((x) => x.id.startsWith("longo-"));
  assert.deepEqual(longos.map((x) => [x.id, x.valor, x.detalhe]), [["longo-corrida", "21,1", "Meia de Cuiabá · 12/09"], ["longo-bicicleta", "92,4", "Num só treino, em 02/10"]]);
  const paginas = paginarDestaques(d);
  assert.deepEqual(paginas.map((p) => p.map((x) => x.id)), [["evolucao", "sequencia"], ["km-corrida", "longo-corrida", "km-bicicleta", "longo-bicicleta"]]);
  assert.equal(paginarDestaques(d.slice(0, 4)).length, 1);
  // Só um cartão geral: vai junto com a Corrida.
  assert.deepEqual(paginarDestaques(d.filter((x) => x.id !== "evolucao")).map((p) => p.map((x) => x.id)), [["sequencia", "km-corrida", "longo-corrida"], ["km-bicicleta", "longo-bicicleta"]]);
});

test("fechamento do ano: período do calendário e comparação com o ano anterior", () => {
  const tri = [
    { nome: "1º", inicio: "2025-03-01", fim: "2025-05-31" }, { nome: "4º", inicio: "2025-12-01", fim: "2026-02-28" },
    { nome: "1º", inicio: "2026-03-01", fim: "2026-05-31" }, { nome: "4º", inicio: "2026-12-01", fim: "2027-02-28" },
  ];
  const ano = periodoDoAno(tri, "2026");
  assert.deepEqual(ano, { nome: "Ano de 2026", inicio: "2026-03-01", fim: "2027-02-28" });
  assert.deepEqual(periodoAnterior(ano, tri), { nome: "2025", inicio: "2025-03-01", fim: "2026-02-28" });
  // Sem calendário: ano civil, comparado com o ano civil anterior.
  assert.deepEqual(periodoAnterior(periodoDoAno([], "2026"), []), { nome: "2025", inicio: "2025-01-01", fim: "2025-12-31" });
  assert.equal(noPeriodo("2º Trimestre até 12/07"), "no 2º Trimestre até 12/07");
  assert.equal(noPeriodo("Período anterior"), "no período anterior");
});

test("reuniões antigas ganham as seções novas no lugar certo", () => {
  const velha = { secoes: reuniaoPadrao({ nome: "T", inicio: "2026-06-01", fim: "2026-08-31" }, null).secoes.filter((x) => x.tipo !== "destaques" && x.tipo !== "aniversariantes") };
  const nova = completarSecoes(velha).secoes.map((x) => x.tipo);
  assert.equal(nova[nova.indexOf("novos") + 1], "aniversariantes");
  assert.equal(nova[nova.indexOf("resultados") + 1], "destaques");
  const completa = { secoes: completarSecoes(velha).secoes };
  assert.equal(completarSecoes(completa), completa);
});

test("período em andamento compara com o mesmo trecho do anterior", () => {
  const t = trechoEquivalente({ nome: "2º Trimestre", inicio: "2026-06-01", fim: "2026-08-31" }, "2026-09-01", "2026-10-12");
  assert.deepEqual(t, { nome: "2º Trimestre até 12/07", inicio: "2026-06-01", fim: "2026-07-12" });
  const inteiro = { nome: "2º", inicio: "2026-06-01", fim: "2026-08-31" };
  assert.equal(trechoEquivalente(inteiro, "2026-09-01", "2026-12-15"), inteiro);
});

test("sorteio: sorteia um elegível e nunca sai da lista", () => {
  assert.equal(sortearEntre([], () => 0.5), null);
  assert.equal(sortearEntre(["a", "b", "c"], () => 0), "a");
  assert.equal(sortearEntre(["a", "b", "c"], () => 0.999999), "c");
  assert.equal(sortearEntre(["a", "b"], () => 1), "b");
});

test("sorteio entra desligado no roteiro e antes do encerramento", () => {
  const r = reuniaoPadrao({ nome: "T", inicio: "2026-06-01", fim: "2026-08-31" }, null);
  const tipos = r.secoes.map((x) => x.tipo);
  assert.equal(tipos[tipos.indexOf("obrigado") - 1], "sorteio");
  assert.equal(r.secoes.find((x) => x.tipo === "sorteio")?.ativo, false);
  const velha = { secoes: r.secoes.filter((x) => x.tipo !== "sorteio") };
  const nova = completarSecoes(velha).secoes;
  assert.equal(nova[nova.findIndex((x) => x.tipo === "obrigado") - 1].tipo, "sorteio");
});

test("notas do apresentador passam pela validação com limite", () => {
  const r = reuniaoPadrao({ nome: "T", inicio: "2026-06-01", fim: "2026-08-31" }, null);
  const v = validarReuniao({ ...r, notas: { [r.secoes[0].id]: "Abrir com a meta", x: "a".repeat(3000), y: 5 as unknown as string } });
  assert.ok("dados" in v);
  if ("dados" in v) {
    assert.equal(v.dados.notas?.[r.secoes[0].id], "Abrir com a meta");
    assert.equal(v.dados.notas?.x?.length, 2000);
    assert.equal(v.dados.notas?.y, undefined);
  }
});

test("resumo para os atletas com números, pódio e destaques", () => {
  const atletas = ["Ana", "Bia", "Caio"].map((n) => atleta(n, n, "corrida"));
  const lancamentos = [lanc("Ana", "2026-06-10", 30, 10), lanc("Bia", "2026-06-11", 20, 8), lanc("Caio", "2026-06-12", 10, 4)];
  const corrida = resultadosDaEquipe({ modalidade: "corrida", atletas, lancamentos, resumosMensais: [], inicio: "2026-06-01", fim: "2026-08-31" });
  const bicicleta = resultadosDaEquipe({ modalidade: "bicicleta", atletas: [], lancamentos: [], resumosMensais: [], inicio: "2026-06-01", fim: "2026-08-31" });
  const r = resumoParaAtletas({
    periodo: { nome: "2º Trimestre" },
    corrida,
    bicicleta,
    desafios: [{ titulo: "100 km", concluidos: 1, participantes: 3 }],
    novos: 2,
  });
  assert.equal(r.titulo, "Resultados do 2º Trimestre");
  assert.match(r.resumo, /3 treinos e 22 km/);
  assert.match(r.corpo, /^Corrida\n3 atletas · 3 treinos · 22 km\n1º Ana \(30 pts\)/);
  assert.doesNotMatch(r.corpo, /Bike/);
  assert.match(r.corpo, /100 km: 1 de 3 participantes concluiu/);
  assert.match(r.corpo, /aos 2 atletas novos/);
});

test("formatação do slide livre: guarda só o que muda e limpa o inválido", () => {
  assert.equal(estiloDoLivre({ layout: "divisoria" }).alinhamento, "centro");
  assert.equal(estiloDoLivre({ layout: "conteudo" }).fundo, "conteudo");
  assert.equal(estiloSalvo("conteudo", { fonte: "barlow", alinhamento: "esquerda" }), undefined);
  assert.deepEqual(estiloSalvo("conteudo", { fonte: "serifada", corTitulo: "#FF0000", fundo: "claro", corFundo: "#000000" }), { fonte: "serifada", corTitulo: "#ff0000", fundo: "claro" });
  const r = reuniaoPadrao({ nome: "T", inicio: "2026-06-01", fim: "2026-08-31" }, null);
  const livre = { ...r.livres[0], estilo: { fonte: "comic" as never, corTexto: "red", tamanho: "gg" as const, fundo: "cor" as const, corFundo: "#0B2C5F" } };
  const v = validarReuniao({ ...r, livres: [livre, ...r.livres.slice(1)] });
  assert.ok("dados" in v);
  if ("dados" in v) assert.deepEqual(v.dados.livres[0].estilo, { tamanho: "gg", fundo: "cor", corFundo: "#0b2c5f" });
  assert.equal(fundoEscuro("#0b2c5f"), true);
  assert.equal(fundoEscuro("#ffffff"), false);
  assert.equal(fundoEscuro("#e7a913"), false);
});

test("tema da apresentação: padrão, validação e cliques do pódio", () => {
  assert.deepEqual(temaDaReuniao(undefined), { estilo: "classico", fonte: "barlow", transicao: "esmaecer", animacoes: true, revelarPodio: true, velocidade: "normal", numerarDivisorias: false });
  assert.deepEqual(temaDaReuniao({ fonte: "xx" as never, transicao: "zoom", animacoes: false }), { estilo: "classico", fonte: "barlow", transicao: "zoom", animacoes: false, revelarPodio: true, velocidade: "normal", numerarDivisorias: false });
  assert.equal(temaDaReuniao({ numerarDivisorias: true }).numerarDivisorias, true);
  assert.equal(temaDaReuniao({ estilo: "esportivo" }).estilo, "esportivo");
  assert.equal(temaDaReuniao({ estilo: "neon" as never }).estilo, "classico");
  // A antiga transição "Transformar" saiu: quem tinha escolhido volta para o esmaecer.
  assert.equal(temaDaReuniao({ transicao: "transformar" as never }).transicao, "esmaecer");
  assert.equal(temaDaReuniao({ transicao: "varrer" }).transicao, "varrer");
  const podio = { chave: "p", tipo: "podio" as const, modalidade: "corrida" as const, periodo: "", podio: [1, 2, 3].map((posicao) => ({ posicao, atletas: [], total: 1 })) };
  assert.equal(passosDoSlide(podio, temaDaReuniao(undefined)), 3);
  assert.equal(passosDoSlide(podio, temaDaReuniao({ revelarPodio: false })), 0);
  assert.equal(passosDoSlide({ chave: "a", tipo: "app" }, temaDaReuniao(undefined)), 0);
  const r = reuniaoPadrao({ nome: "T", inicio: "2026-06-01", fim: "2026-08-31" }, null);
  const v = validarReuniao({ ...r, tema: { fonte: "serifada", transicao: "pular" as never, velocidade: "lenta" } });
  assert.ok("dados" in v);
  if ("dados" in v) assert.deepEqual(v.dados.tema, { estilo: "classico", fonte: "serifada", transicao: "esmaecer", animacoes: true, revelarPodio: true, velocidade: "lenta", numerarDivisorias: false });
});

test("textos dos slides automáticos: padrão, troca e validação", () => {
  assert.equal(textoDoSlide(undefined, "obrigado.linha2"), "BORA TREINAR!");
  assert.equal(textoDoSlide({ "obrigado.linha2": "  Até a próxima!  " }, "obrigado.linha2"), "Até a próxima!");
  assert.equal(textoDoSlide({ "obrigado.linha2": "   " }, "obrigado.linha2"), "BORA TREINAR!");
  const r = reuniaoPadrao({ nome: "T", inicio: "2026-06-01", fim: "2026-08-31" }, null);
  const v = validarReuniao({ ...r, textos: { "capa.titulo": "Balanço", inventado: "x", "app.linha1": "" }, tempos: { [r.secoes[1].id]: 4.3, x: -1 }, contagem: { minutos: 999 } });
  assert.ok("dados" in v);
  if ("dados" in v) {
    assert.deepEqual(v.dados.textos, { "capa.titulo": "Balanço" });
    assert.deepEqual(v.dados.tempos, { [r.secoes[1].id]: 4.5 });
    assert.deepEqual(v.dados.contagem, { minutos: 60 });
  }
});

test("contagem regressiva entra desligada antes da capa", () => {
  const r = reuniaoPadrao({ nome: "T", inicio: "2026-06-01", fim: "2026-08-31" }, null);
  assert.equal(r.secoes[0].tipo, "contagem");
  assert.equal(r.secoes[0].ativo, false);
  const velha = { secoes: r.secoes.filter((x) => x.tipo !== "contagem") };
  assert.equal(completarSecoes(velha).secoes[0].tipo, "contagem");
});

test("duplicar reunião copia roteiro, textos e tempos com ids novos", () => {
  const r = { ...reuniaoPadrao({ nome: "2º", inicio: "2026-06-01", fim: "2026-08-31" }, "ev1"), novosIncluir: ["x"], textos: { "capa.titulo": "Balanço" } };
  const livre = r.secoes.find((x) => x.tipo === "livre")!;
  r.tempos = { [livre.id]: 5 };
  r.notas = { [livre.id]: "lembrar" };
  const c = duplicarReuniao(r, { nome: "3º", inicio: "2026-09-01", fim: "2026-11-30" }, "ev2");
  assert.equal(c.periodo.nome, "3º");
  assert.equal(c.eventoId, "ev2");
  assert.deepEqual(c.novosIncluir, []);
  assert.deepEqual(c.textos, { "capa.titulo": "Balanço" });
  assert.equal(c.secoes.length, r.secoes.length);
  const novaLivre = c.secoes.find((x) => x.tipo === "livre")!;
  assert.notEqual(novaLivre.id, livre.id);
  assert.ok(c.livres.some((l) => l.id === novaLivre.id));
  assert.deepEqual(c.tempos, { [novaLivre.id]: 5 });
  assert.deepEqual(c.notas, { [novaLivre.id]: "lembrar" });
});

test("destaques novos: mais treinos, mais constante, mais provas e estreante", () => {
  const atletas = [atleta("A", "Ana", "corrida"), atleta("B", "Beto", "corrida"), atleta("N", "Nina", "corrida")];
  const linha = (id: string, treinos: number, novo = false) => ({ id, nome: id, posicao: 1, pontos: treinos * 5, treinos, km: 0, novo });
  const corrida = { modalidade: "corrida" as const, podio: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0, kmPorTreino: 0 }, ranking: [linha("A", 9), linha("B", 12), linha("N", 4, true)] };
  const bicicleta = { ...corrida, modalidade: "bicicleta" as const, ranking: [] };
  const ativ = (atletaId: string, data: string, tipo: "treino" | "evento") => ({ chave: `${atletaId}${data}`, atletaId, data, tipo, descricao: "", pontos: 5, km: 0 });
  const d = destaquesDoPeriodo({
    atletas,
    atual: { corrida, bicicleta },
    anterior: null,
    sequencias: new Map(),
    atividades: [ativ("A", "2026-06-02", "treino"), ativ("A", "2026-07-02", "treino"), ativ("A", "2026-08-02", "treino"), ativ("B", "2026-06-03", "treino"), ativ("B", "2026-06-10", "treino"), ativ("B", "2026-07-15", "evento"), ativ("B", "2026-08-15", "evento")],
  });
  const porId = Object.fromEntries(d.map((x) => [x.id, [x.atleta.id, x.valor]]));
  assert.deepEqual(porId["mais-treinos"], ["B", "12"]);
  assert.deepEqual(porId.constancia, ["A", "3"]);
  assert.deepEqual(porId.provas, ["B", "2"]);
  assert.deepEqual(porId.estreante, ["N", "4"]);
});

test("roteiro: destaques escolhidos, período do ano e slides de fala e retrospectiva", () => {
  const vazio = (modalidade: "corrida" | "bicicleta") => ({ modalidade, podio: [], ranking: [], totais: { atletas: 0, treinos: 0, pontos: 0, km: 0, kmPorTreino: 0 } });
  const d = (id: string) => ({ id, titulo: id, atleta: { id: "A", nome: "Ana", modalidade: "corrida" as const }, valor: "1", unidade: "", detalhe: "" });
  const reuniao = {
    periodo: { nome: "3º Trimestre", inicio: "2026-06-01", fim: "2026-08-31" },
    secoes: [
      { id: "d1", tipo: "destaques" as const, ativo: true },
      { id: "d2", tipo: "destaques" as const, ativo: true, periodo: "ano" as const, destaques: ["provas"] },
      { id: "f", tipo: "livre" as const, ativo: true },
      { id: "r", tipo: "livre" as const, ativo: true },
    ],
    livres: [
      { id: "f", layout: "fala" as const, sobretitulo: "Diretora", titulo: "Maria", texto: "Bom demais", imagemId: null },
      { id: "r", layout: "retrospectiva" as const, sobretitulo: "", titulo: "Retrospectiva", texto: "2026", imagemId: null, segundos: 4 },
    ],
  };
  const slides = montarRoteiro({
    reuniao,
    corrida: vazio("corrida"),
    bicicleta: vazio("bicicleta"),
    novos: [],
    regras: [],
    periodos: [],
    agenda: [],
    evento: null,
    pontosReuniao: null,
    hoje: "2026-09-10",
    destaques: { itens: [d("evolucao"), d("provas")], desafios: [] },
    ano: { periodo: { nome: "Ano de 2026", inicio: "2026-01-01", fim: "2026-08-31" }, corrida: vazio("corrida"), bicicleta: vazio("bicicleta"), destaques: { itens: [d("evolucao"), d("provas"), d("estreante")], desafios: [] } },
  });
  const destaques = slides.filter((x) => x.tipo === "destaques");
  assert.deepEqual(destaques.map((x) => (x.tipo === "destaques" ? [x.periodo.startsWith("Ano de 2026"), x.itens.map((i) => i.id)] : null)), [[false, ["evolucao"]], [true, ["provas"]]]);
  assert.deepEqual(slides.filter((x) => x.tipo === "fala" || x.tipo === "retrospectiva").map((x) => x.tipo), ["fala", "retrospectiva"]);
  assert.equal(nomeDaSecao(reuniao.secoes[1]), "Destaques do ano");
  assert.deepEqual(periodoDoAnoAte([], "2026-08-31"), { nome: "Ano de 2026", inicio: "2026-01-01", fim: "2026-08-31" });
});

test("validar guarda período da seção, destaques escolhidos e os slides novos", () => {
  const r = validarReuniao({
    periodo: { nome: "T", inicio: "2026-06-01", fim: "2026-08-31" },
    secoes: [
      { id: "a", tipo: "destaques", ativo: true, periodo: "ano", destaques: ["provas", "inventada"] },
      { id: "b", tipo: "capa", ativo: true, periodo: "ano" },
      { id: "f", tipo: "livre", ativo: true },
      { id: "r", tipo: "livre", ativo: true },
    ],
    livres: [
      { id: "f", layout: "fala", titulo: "Maria", sobretitulo: "Diretora", texto: "Oi", imagemId: null },
      { id: "r", layout: "retrospectiva", titulo: "Retro", sobretitulo: "", texto: "", imagemId: null, segundos: 99 },
    ],
  });
  assert.ok("dados" in r);
  if (!("dados" in r)) return;
  assert.deepEqual(r.dados.secoes[0], { id: "a", tipo: "destaques", ativo: true, periodo: "ano", destaques: ["provas"] });
  assert.equal(r.dados.secoes[1].periodo, undefined);
  assert.deepEqual(r.dados.livres.map((l) => [l.layout, l.segundos]), [["fala", undefined], ["retrospectiva", 15]]);
});

test("modelos de reunião do assistente", async () => {
  const { reuniaoDoModelo } = await import("../src/lib/reuniaoResultados");
  const ano = { nome: "Ano de 2026", inicio: "2026-03-01", fim: "2026-11-30" };
  const fechamento = reuniaoDoModelo("fechamento", ano, "ev1");
  assert.equal(fechamento.titulo, "Fechamento de 2026");
  const tipos = fechamento.secoes.map((x) => x.tipo);
  assert.equal(tipos[tipos.indexOf("premiacao") + 1], "premio");
  assert.equal(tipos.at(-2), "livre");
  assert.equal(fechamento.premios?.[0].titulo, "Atleta do ano");
  assert.equal(fechamento.livres.at(-1)?.layout, "retrospectiva");
  assert.equal(fechamento.eventoId, "ev1");
  const rapida = reuniaoDoModelo("rapida", ano, null);
  assert.deepEqual(rapida.secoes.filter((x) => x.ativo).map((x) => x.tipo), ["capa", "presenca", "resultados", "destaques", "premiacao", "agenda", "obrigado"]);
  // O fechamento passa pela validação do servidor sem perder o prêmio nem a retrospectiva.
  const v = validarReuniao(fechamento);
  assert.ok("dados" in v && v.dados.premios?.length === 1 && v.dados.secoes.length === fechamento.secoes.length);
});

test("destaques revelados aos poucos: um passo por cartão, independente do pódio", () => {
  const item = (id: string) => ({ id, titulo: "Maior sequência", atleta: { id, nome: id, modalidade: "corrida" as const }, valor: "5", unidade: "semanas", detalhe: "" });
  const slide = { chave: "d", tipo: "destaques" as const, periodo: "T", itens: [item("a"), item("b"), item("c")], desafios: [], pagina: 1, paginas: 1 };
  const semPodio = temaDaReuniao({ revelarPodio: false });
  assert.equal(passosDoSlide(slide, semPodio), 0);
  assert.equal(passosDoSlide({ ...slide, revelar: "um" }, semPodio), 3);
  assert.equal(passosDoSlide({ ...slide, revelar: "suspense" }, semPodio), 3);
  const v = validarReuniao({
    periodo: { nome: "T", inicio: "2026-07-01", fim: "2026-09-30" },
    secoes: [
      { id: "d1", tipo: "destaques", ativo: true, revelar: "suspense" },
      { id: "d2", tipo: "destaques", ativo: true, revelar: "inventado" },
      { id: "c", tipo: "capa", ativo: true, revelar: "um" },
    ],
    livres: [],
  });
  assert.ok("dados" in v);
  if ("dados" in v) assert.deepEqual(v.dados.secoes.map((x) => x.revelar), ["suspense", undefined, undefined]);
});

test("assistente: acrescenta extras antes do encerramento e reordena", () => {
  const base = reuniaoPadrao({ nome: "3º Trimestre", inicio: "2026-07-01", fim: "2026-09-30" }, null);
  const tipos = (r: typeof base) => r.secoes.map((x) => x.tipo);
  const { reuniao: comFala, id } = acrescentarAoRoteiro(base, "fala");
  assert.equal(comFala.livres.find((l) => l.id === id)?.layout, "fala");
  assert.equal(tipos(comFala).indexOf("livre", tipos(comFala).indexOf("agenda")) < tipos(comFala).indexOf("app"), true);
  assert.equal(comFala.secoes[comFala.secoes.findIndex((x) => x.id === id) + 1].tipo, "app", "entra antes do app e do obrigado");

  const { reuniao: comPremio, id: idPremio } = acrescentarAoRoteiro(base, "atleta-do-ano");
  const i = comPremio.secoes.findIndex((x) => x.id === idPremio);
  assert.equal(comPremio.secoes[i - 1].tipo, "premiacao", "o Atleta do ano vem logo depois da premiação");
  assert.equal(comPremio.premios?.length, 1);

  const capa = base.secoes.find((x) => x.tipo === "capa")!;
  const desceu = moverNoRoteiro(base, capa.id, 1);
  assert.equal(desceu.secoes.findIndex((x) => x.id === capa.id), base.secoes.findIndex((x) => x.id === capa.id) + 1);
  assert.equal(moverNoRoteiro(base, base.secoes[0].id, -1), base, "a primeira não sobe");
});

test("retrospectiva: a organização (eventos e frases) é salva e limitada", () => {
  const r = reuniaoPadrao({ nome: "Ano", inicio: "2026-01-01", fim: "2026-12-31" }, null);
  const { reuniao } = acrescentarAoRoteiro(r, "retrospectiva");
  const retro = reuniao.livres.find((l) => l.layout === "retrospectiva")!;
  retro.retro = {
    repetir: true,
    capitulos: [{ nome: "Pedal", titulo: "Pedal das águas", texto: "x".repeat(500) }, { nome: 5 as unknown as string }],
    frases: { "Retro/Pedal/a.jpg:123": "Chegamos!", vazia: "   " },
  };
  const v = validarReuniao(reuniao);
  assert.ok("dados" in v);
  const salvo = v.dados.livres.find((l) => l.id === retro.id)!.retro!;
  assert.equal(salvo.repetir, true);
  assert.deepEqual(salvo.capitulos?.map((c) => c.nome), ["Pedal"]);
  assert.equal(salvo.capitulos?.[0].texto?.length, 140);
  assert.deepEqual(salvo.frases, { "Retro/Pedal/a.jpg:123": "Chegamos!" });
});

test("textos: campos por estilo, padrão do Esportivo e nome dos cartões de destaque", () => {
  assert.ok(camposDeTexto("capa", "esportivo").some((c) => c.chave === "capa.sobretitulo"));
  assert.ok(!camposDeTexto("capa", "classico").some((c) => c.chave === "capa.sobretitulo"));
  assert.ok(camposDeTexto("resultados", "classico").some((c) => c.chave === "resultados.total"));
  assert.equal(textoDoSlide(undefined, "regras.criterios"), "Regras para pontuação");
  assert.equal(textoDoSlide(undefined, "regras.criterios", true), "Como se pontua");
  assert.equal(textoDoSlide({ "regras.criterios": "Pontos" }, "regras.criterios", true), "Pontos");
  // Cada categoria de destaque tem o seu campo, com o nome do assistente como padrão.
  for (const c of CATEGORIAS_DESTAQUE) assert.equal(TEXTOS_PADRAO[`destaque.${c.id}` as keyof typeof TEXTOS_PADRAO], c.nome);
  assert.equal(nomeDoDestaque({ "destaque.km": " Maior distância " }, "km-corrida"), "Maior distância");
  assert.equal(nomeDoDestaque({ "destaque.km": "  " }, "km-corrida"), undefined);
  assert.equal(nomeDoDestaque({}, "evolucao"), undefined);
});

test("agenda: cancelado, adiado, realizado antes da data e logo", () => {
  const ev = (id: string, data: string, extra: Partial<EventoDoc> = {}) => ({ id, data, modalidade: "corrida", titulo: id, local: "x", ...extra }) as EventoDoc;
  const [coluna] = agendaDoAno(
    [ev("cancelado", "2026-05-01", { cancelado: { em: "x", porNome: "y" } }), ev("adiado", "2026-08-10", { adiadoDe: "2026-06-20", logoVersao: 1 }), ev("hoje", "2026-07-01", { realizado: true }), ev("passou", "2026-06-01")],
    "2026",
    "2026-07-01",
  );
  assert.deepEqual(
    coluna.eventos.map((e) => [e.id, e.feito, !!e.cancelado, e.adiadoDe ?? null, !!e.logo]),
    [["cancelado", false, true, null, false], ["passou", true, false, null, false], ["hoje", true, false, null, false], ["adiado", false, false, "2026-06-20", true]],
  );
});
