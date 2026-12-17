import { test } from "node:test";
import assert from "node:assert/strict";
import { lerResumo, montarFatos } from "../src/lib/resumoDoDia";
import type { AtletaDoc, HistoricoPontoDoc } from "../src/lib/types";

const atleta = (id: string, equipe: "corrida" | "bicicleta") => ({ id, nome: `Nome ${id}`, equipe, ativo: true, pontuacaoTotal: 0 }) as AtletaDoc;
let n = 0;
const treino = (atletaId: string, dataTreino: string, km = 5) => ({ id: `l${++n}`, atletaId, regraId: "r", regraDesc: "Treino", pontos: 2, tipoLancamento: "treino", dataTreino, kmPercorrido: km, loteId: `lote${n}`, estornado: false }) as HistoricoPontoDoc;

test("fatos do resumo: mês até hoje × mesmo ponto do mês passado, sem nomes", () => {
  const hoje = new Date(2026, 11, 17, 9);
  const f = montarFatos({
    hoje,
    atletas: [atleta("a", "corrida"), atleta("b", "bicicleta")],
    lancamentos: [treino("a", "2026-12-02"), treino("a", "2026-12-10"), treino("b", "2026-11-05"), treino("b", "2026-11-25"), treino("a", "2025-12-01")],
    resumosMensais: [],
    despesas: [],
    eventos: [{ id: "e", titulo: "Corrida de Natal", data: "2026-12-20", inscritos: ["x"], cancelado: false } as never, { id: "f", titulo: "Longe", data: "2027-02-01" } as never],
    regras: [],
    aderencia30d: { corrida: 80, bicicleta: null },
    trimestres: [{ nome: "4º trimestre", inicio: "2026-10-01", fim: "2026-12-31" }],
    pedidosDeAcesso: 2,
  });
  assert.equal(f.hoje, "2026-12-17");
  assert.equal(f.diaDaSemana, "quinta-feira");
  assert.deepEqual(f.mes, { participacoes: 2, participacoesAntes: 1, km: 10, kmAntes: 5 }, "o treino de 25/11 fica fora (depois do dia 17)");
  assert.equal(f.ano.participacoes, 4);
  assert.equal(f.ano.participacoesAntes, 1);
  assert.deepEqual(f.proximosEventos, [{ titulo: "Corrida de Natal", data: "2026-12-20", emDias: 3, confirmados: 1 }]);
  assert.deepEqual(f.trimestre, { nome: "4º trimestre", diasParaAcabar: 14 });
  assert.equal(f.ultimosMeses.length, 6);
  assert.equal(f.pendencias.pedidosDeAcesso, 2);
  assert.ok(!JSON.stringify(f).includes("Nome "), "nenhum nome de atleta vai para a IA");
});

test("resposta da IA: limpa e com atalhos válidos", () => {
  const r = lerResumo({
    manchete: "  Dezembro   já supera novembro  ",
    destaques: [{ texto: "Participações subiram 12%.", tom: "bom" }, { texto: "", tom: "bom" }, { texto: "Bike parada.", tom: "estranho" }],
    acoes: [{ texto: "Avise os parados", atalho: "lembrete_parados" }, { texto: "Abra o ranking", atalho: "ranking" }],
  });
  assert.ok(r);
  assert.equal(r.manchete, "Dezembro já supera novembro");
  assert.deepEqual(r.destaques.map((d) => d.tom), ["bom", "neutro"]);
  assert.deepEqual(r.acoes.map((a) => a.atalho), ["lembrete_parados", null]);
  assert.equal(lerResumo({ manchete: "", destaques: [] }), null);
});
