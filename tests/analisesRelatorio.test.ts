import { test } from "node:test";
import assert from "node:assert/strict";
import type { DadosAnalise } from "../src/lib/analises/motor";
import { calcularQuadro, lerPedidoDeRelatorio, type QuadroPedido } from "../src/lib/analises/relatorio";
import { escolhaDoRelatorio } from "../src/lib/analises/pergunta";
import type { AtletaDoc, HistoricoPontoDoc } from "../src/lib/types";

/*
 * Perguntas com vários pedidos, como o comitê faz. Cada teste traz a receita
 * que a IA deve escrever para a pergunta e confere o que o portal calcula.
 */

const atleta = (id: string, extra: Partial<AtletaDoc> = {}) => ({ id, nome: id[0].toUpperCase() + id.slice(1), equipe: "corrida", ativo: true, pontuacaoTotal: 0, sexo: "F", ...extra }) as AtletaDoc;
let n = 0;
const treino = (atletaId: string, dataTreino: string, km = 5, extra: Partial<HistoricoPontoDoc> = {}) =>
  ({ id: `l${++n}`, atletaId, atletaNome: atletaId, equipe: "corrida", regraId: "treino", regraDesc: "Treino", pontos: 2, tipoLancamento: "treino", dataTreino, kmPercorrido: km, loteId: `lote${n}`, estornado: false, ...extra }) as HistoricoPontoDoc;

// Terças e quintas de maio e junho de 2026 (dias de treino da agenda).
const diasDoTreino = (mes: string) =>
  Array.from({ length: 31 }, (_, i) => `2026-${mes}-${String(i + 1).padStart(2, "0")}`).filter((d) => {
    const dt = new Date(`${d}T12:00:00Z`);
    return dt.getUTCMonth() + 1 === Number(mes) && [2, 4].includes(dt.getUTCDay());
  });
const agenda = [...diasDoTreino("05"), ...diasDoTreino("06")];

const dados: DadosAnalise = {
  hoje: "2026-12-13",
  atletas: [
    atleta("ana", { localidade: "Cuiabá", dataNascimento: "1990-01-01" }),
    atleta("bruno", { sexo: "M", localidade: "Cuiabá", dataNascimento: "1980-01-01" }),
    atleta("carla", { localidade: "Várzea Grande" }),
    atleta("davi", { sexo: "M", equipe: "bicicleta", localidade: "Cuiabá" }),
    atleta("eva", { equipe: "bicicleta", localidade: "Rondonópolis" }),
    atleta("fabio", { sexo: "M", equipe: "bicicleta" }),
    atleta("gil", { sexo: "M" }),
  ],
  lancamentos: [
    // Corrida: Ana treina em todos os dias da agenda; Bruno na metade; Carla em 3; Gil nada.
    ...agenda.map((d) => treino("ana", d, 6)),
    ...agenda.filter((_, i) => i % 2 === 0).map((d) => treino("bruno", d, 10)),
    ...agenda.slice(0, 3).map((d) => treino("carla", d, 4)),
    // Bike: Davi quase todos; Eva poucos; Fabio um.
    ...agenda.slice(0, agenda.length - 2).map((d) => treino("davi", d, 30, { equipe: "bicicleta" })),
    ...agenda.slice(0, 5).map((d) => treino("eva", d, 25, { equipe: "bicicleta" })),
    treino("fabio", agenda[0], 40, { equipe: "bicicleta" }),
    // Trimestre seguinte (jul–set): Ana cai, Bruno sobe.
    treino("ana", "2026-07-07"),
    ...["2026-07-02", "2026-07-07", "2026-07-09", "2026-08-04", "2026-08-06", "2026-09-01", "2026-09-03", "2026-09-08", "2026-09-10", "2026-09-15", "2026-09-17", "2026-09-22", "2026-09-24", "2026-09-29", "2026-09-30", "2026-08-11", "2026-08-13", "2026-08-18", "2026-08-20", "2026-08-25", "2026-08-27"].map((d) => treino("bruno", d)),
  ],
  resumos: [],
  diasTreino: { corrida: { dias: [2, 4], desde: "2026-01-01" }, bicicleta: { dias: [2, 4], desde: "2026-01-01" }, semTreino: [] } as unknown as DadosAnalise["diasTreino"],
};
const ctx = { hoje: dados.hoje, trimestres: [], criterios: [] };
const maioJunho = { periodo: "personalizado" as const, de: "2026-05-01", ate: "2026-06-30" };

test("“Treinos por atleta de maio a junho, com os 2 que mais se destacaram em aderência em cada modalidade”", () => {
  const pedido = lerPedidoDeRelatorio({
    respondivel: true,
    titulo: "Treinos de maio a junho e destaques",
    entendimento: "Treinos por atleta e os 2 melhores de aderência de cada modalidade.",
    quadros: [
      { titulo: "Treinos por atleta (maio–junho)", ...maioJunho, linhas: "atleta", medidas: [{ id: "treinos", medida: "treinos" }] },
      { titulo: "Destaques de aderência por modalidade", ...maioJunho, linhas: "atleta", medidas: [{ id: "ad", medida: "aderencia" }, { id: "treinos", medida: "treinos" }], ordenarPor: "ad", destaquePorGrupo: { recorte: "equipe", n: 2 } },
    ],
  });
  assert.equal(pedido.quadros.length, 2);
  assert.equal(escolhaDoRelatorio(pedido, []), null, "dois quadros: vira relatório");
  const [q1, q2] = pedido.quadros.map((q) => calcularQuadro(q, dados, ctx));
  assert.equal(q1.linhas[0].rotulo, "Ana");
  assert.equal(q1.linhas.find((l) => l.rotulo === "Gil")?.valores.treinos, 0, "quem não treinou aparece com 0");
  // Dois por modalidade, cada grupo em ordem de aderência.
  assert.deepEqual(
    q2.linhas.map((l) => [l.grupo, l.posicao, l.rotulo]),
    [
      ["Bike", 1, "Davi"],
      ["Bike", 2, "Eva"],
      ["Corrida", 1, "Ana"],
      ["Corrida", 2, "Bruno"],
    ],
  );
  assert.equal(q2.linhas[2].valores.ad, 100);
  assert.deepEqual(q2.colunas.map((c) => c.id), ["ad", "treinos"]);
});

test("“Treinos, km e aderência de quem é de Cuiabá, com km por treino, só quem passou de 80%”", () => {
  const [q] = lerPedidoDeRelatorio({
    respondivel: true,
    titulo: "Cuiabá",
    entendimento: "",
    quadros: [
      {
        titulo: "Atletas de Cuiabá",
        ...maioJunho,
        linhas: "atleta",
        medidas: [
          { id: "treinos", medida: "treinos" },
          { id: "km", medida: "km" },
          { id: "ad", medida: "aderencia" },
        ],
        calculos: [{ id: "kmPorTreino", rotulo: "Km por treino", conta: "dividir", a: "km", b: "treinos", unidade: "km" }],
        filtros: [{ recorte: "localidade", valores: ["cuiaba"] }],
        condicoes: [{ coluna: "ad", op: ">=", valor: 80 }],
      },
    ],
  }).quadros;
  const r = calcularQuadro(q, dados, ctx);
  assert.deepEqual(r.linhas.map((l) => l.rotulo).sort(), ["Ana", "Davi"]);
  const ana = r.linhas.find((l) => l.rotulo === "Ana")!;
  assert.equal(ana.valores.kmPorTreino, 6);
  assert.ok(r.filtros.some((f) => f.includes("Cuiabá") || f.includes("cuiaba")));
  assert.ok(r.filtros.some((f) => f.includes("≥ 80")));
  assert.equal(r.total, null, "com condição, sem total (não enganar)");
});

test("“Quem não treinou em junho, e quem caiu de um trimestre para o outro”", () => {
  const pedido = lerPedidoDeRelatorio({
    respondivel: true,
    titulo: "Atenção",
    entendimento: "",
    quadros: [
      { titulo: "Não treinaram em junho", periodo: "personalizado", de: "2026-06-01", ate: "2026-06-30", linhas: "atleta", medidas: [{ id: "t", medida: "treinos" }], condicoes: [{ coluna: "t", op: "=", valor: 0 }], grafico: "nenhum" },
      { titulo: "Caíram em treinos", periodo: "personalizado", de: "2026-07-01", ate: "2026-09-30", linhas: "atleta", medidas: [{ id: "t", medida: "treinos", comparar: true }], condicoes: [{ coluna: "t_var", op: "<", valor: 0 }], ordenarPor: "t_var", crescente: true },
    ],
  });
  const [zerados, caiu] = pedido.quadros.map((q) => calcularQuadro(q, dados, ctx));
  assert.deepEqual(zerados.linhas.map((l) => l.rotulo).sort(), ["Carla", "Eva", "Fabio", "Gil"]);
  assert.equal(caiu.linhas[0].rotulo, "Ana", "quem mais caiu primeiro");
  assert.ok(!caiu.linhas.some((l) => l.rotulo === "Bruno"), "quem subiu fica de fora");
  assert.ok(caiu.colunas.some((c) => c.papel === "anterior") && caiu.colunas.some((c) => c.papel === "variacao"));
});

test("“Km por equipe e quanto cada uma representa do total”", () => {
  const [q] = lerPedidoDeRelatorio({
    respondivel: true,
    titulo: "Km",
    entendimento: "",
    quadros: [{ titulo: "Km por equipe", ...maioJunho, linhas: "equipe", medidas: [{ id: "km", medida: "km" }, { id: "atl", medida: "atletas" }], calculos: [{ id: "pct", rotulo: "% do total", conta: "percentualDoTotal", a: "km" }] }],
  }).quadros;
  const r = calcularQuadro(q, dados, ctx);
  const soma = r.linhas.reduce((s, l) => s + (l.valores.pct ?? 0), 0);
  assert.ok(Math.abs(soma - 100) < 0.5);
  assert.ok(r.total && r.total.km != null, "sem cortes: tem total");
});

test("filtro por nome, faixa etária e “todos menos”", () => {
  const base: QuadroPedido = { titulo: "x", ...maioJunho, linhas: "atleta", medidas: [{ id: "t", medida: "treinos" }] };
  const nomes = calcularQuadro({ ...base, filtros: [{ recorte: "atleta", valores: ["ana", "Bru"] }] }, dados, ctx);
  assert.deepEqual(nomes.linhas.map((l) => l.rotulo).sort(), ["Ana", "Bruno"]);
  const idade = calcularQuadro({ ...base, filtros: [{ recorte: "faixaEtaria", valores: ["40 a 49"] }] }, dados, ctx);
  assert.deepEqual(idade.linhas.map((l) => l.rotulo), ["Bruno"]);
  const semCuiaba = calcularQuadro({ ...base, filtros: [{ recorte: "localidade", valores: ["Cuiabá"], excluir: true }] }, dados, ctx);
  assert.ok(!semCuiaba.linhas.some((l) => ["Ana", "Bruno", "Davi"].includes(l.rotulo)));
  const ninguem = calcularQuadro({ ...base, filtros: [{ recorte: "localidade", valores: ["Sinop"] }] }, dados, ctx);
  assert.equal(ninguem.linhas.length, 0);
  assert.ok(ninguem.notas.some((x) => x.includes("Sinop")));
});

test("receita estranha da IA: descarta o que não existe sem quebrar", () => {
  const r = lerPedidoDeRelatorio({
    respondivel: true,
    titulo: "x",
    quadros: [
      { titulo: "ok", periodo: "personalizado", de: "2026-13-01", ate: "x", linhas: "planeta", medidas: [{ id: "a b", medida: "pace" }, { medida: "km" }], condicoes: [{ coluna: "km0", op: "~", valor: 1 }], top: -3 },
      { titulo: "sem medida", medidas: [] },
    ],
  });
  assert.equal(r.quadros.length, 1);
  const q = r.quadros[0];
  assert.equal(q.periodo, "trimestre", "datas inválidas: volta ao trimestre");
  assert.equal(q.linhas, "atleta");
  assert.deepEqual(q.medidas.map((m) => m.medida), ["km"]);
  assert.deepEqual(q.condicoes, []);
  assert.equal(q.top, null);
  assert.equal(lerPedidoDeRelatorio({ respondivel: false, aviso: "Não é sobre treinos." }).respondivel, false);
});

test("pergunta simples continua abrindo no construtor", () => {
  const r = lerPedidoDeRelatorio({
    respondivel: true,
    titulo: "Aderência",
    entendimento: "",
    quadros: [{ titulo: "Aderência do Bike", periodo: "trimestre", linhas: "atleta", equipe: "bicicleta", medidas: [{ id: "ad", medida: "aderencia" }], condicoes: [{ coluna: "ad", op: ">=", valor: 80 }] }],
  });
  const e = escolhaDoRelatorio(r, []);
  assert.ok(e);
  assert.equal(e.medida, "aderencia");
  assert.equal(e.equipe, "bicicleta");
  assert.equal(e.minimo, 80);
});

// ---------- visuais ----------

const periodo = { periodo: "personalizado" as const, de: "2026-05-01", ate: "2026-09-30" };
const montar = (q: Record<string, unknown>) => {
  const p = lerPedidoDeRelatorio({ respondivel: true, titulo: "t", entendimento: "e", quadros: [{ titulo: "q", ...periodo, ...q }] });
  assert.ok(p, "pedido válido");
  return calcularQuadro(p.quadros[0], dados, ctx);
};

test("lê visual, largura, nota e mostrarTabela; ignora visual inventado", () => {
  const p = lerPedidoDeRelatorio({
    respondivel: true,
    titulo: "t",
    entendimento: "e",
    quadros: [
      { titulo: "a", ...periodo, linhas: "equipe", visual: "rosca", largura: "metade", nota: "Leia assim.", mostrarTabela: false, medidas: [{ id: "km", medida: "km" }] },
      { titulo: "b", ...periodo, linhas: "equipe", visual: "pizza3d", largura: "gigante", medidas: [{ id: "t", medida: "treinos" }] },
    ],
  });
  assert.ok(p);
  const [a, b] = p.quadros;
  assert.equal(a.visual, "rosca");
  assert.equal(a.largura, "metade");
  assert.equal(a.nota, "Leia assim.");
  assert.equal(a.mostrarTabela, false);
  assert.notEqual(b.visual, "pizza3d");
  assert.notEqual(b.largura, "gigante");
});

test("cartões: um por medida com o total do período, mais a contagem", () => {
  const r = montar({ linhas: "equipe", visual: "cartoes", medidas: [{ id: "t", medida: "treinos" }, { id: "km", medida: "km" }] });
  assert.equal(r.visual, "cartoes");
  const treinos = r.cartoes.find((c) => c.id === "t");
  assert.ok(treinos);
  const somaDasLinhas = r.linhas.reduce((t, l) => t + (l.valores.t ?? 0), 0);
  assert.equal(treinos.valor, somaDasLinhas);
  assert.ok(r.cartoes.length >= 2);
});

test("visual que não cabe nos dados volta para um que cabe, com aviso", () => {
  const disp = montar({ linhas: "atleta", visual: "dispersao", medidas: [{ id: "t", medida: "treinos" }] });
  assert.notEqual(disp.visual, "dispersao");
  assert.ok(disp.trocaDeVisual);
  const calor = montar({ linhas: "atleta", visual: "calor", medidas: [{ id: "t", medida: "treinos" }] });
  assert.notEqual(calor.visual, "calor");
  const emp = montar({ linhas: "mes", visual: "empilhadas", medidas: [{ id: "t", medida: "treinos" }] });
  assert.notEqual(emp.visual, "empilhadas");
});

test("visual que cabe é mantido, com as séries do cruzamento", () => {
  const calor = montar({ linhas: "atleta", colunasPor: "mes", visual: "calor", medidas: [{ id: "t", medida: "treinos" }] });
  assert.equal(calor.visual, "calor");
  assert.equal(calor.series.length, 5);
  const disp = montar({ linhas: "atleta", visual: "dispersao", medidas: [{ id: "t", medida: "treinos" }, { id: "km", medida: "km" }] });
  assert.equal(disp.visual, "dispersao");
  assert.equal(disp.trocaDeVisual, null);
});

test("acumulado soma em ordem e posição numera o ranking", () => {
  const r = montar({
    linhas: "mes",
    visual: "linha",
    medidas: [{ id: "t", medida: "treinos" }],
    calculos: [{ id: "ac", rotulo: "Acumulado", conta: "acumulado", a: "t" }],
  });
  let soma = 0;
  for (const l of r.linhas) {
    soma += l.valores.t ?? 0;
    assert.equal(l.valores.ac, soma);
  }
  const rk = montar({
    linhas: "atleta",
    visual: "barras",
    ordenarPor: "t",
    medidas: [{ id: "t", medida: "treinos" }],
    calculos: [{ id: "pos", rotulo: "Posição", conta: "posicao", a: "t" }],
  });
  assert.equal(rk.linhas[0].valores.pos, 1);
  assert.ok((rk.linhas[0].valores.t ?? 0) >= (rk.linhas[1].valores.t ?? 0));
});
