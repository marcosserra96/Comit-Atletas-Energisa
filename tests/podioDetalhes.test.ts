import { test } from "node:test";
import assert from "node:assert/strict";
import { detalhesDosAtletas, validarDetalhes } from "../src/lib/premiacaoPersonalizada";
import { validarReuniao } from "../src/lib/reuniaoResultados";
import type { DadosAnalise } from "../src/lib/analises/motor";
import type { AtletaDoc, HistoricoPontoDoc } from "../src/lib/types";

const atleta = (id: string) => ({ id, nome: id.toUpperCase(), equipe: "corrida", ativo: true, pontuacaoTotal: 0, sexo: "F" }) as AtletaDoc;
let n = 0;
const lanc = (atletaId: string, dataTreino: string, extra: Partial<HistoricoPontoDoc> = {}) =>
  ({ id: `l${++n}`, atletaId, atletaNome: atletaId, equipe: "corrida", regraId: "treino", regraDesc: "Treino", pontos: 2, tipoLancamento: "treino", dataTreino, loteId: `lote${n}`, estornado: false, ...extra }) as HistoricoPontoDoc;

const dados: DadosAnalise = {
  hoje: "2026-11-09",
  atletas: [atleta("ana"), atleta("bia")],
  lancamentos: [lanc("ana", "2026-07-02", { kmPercorrido: 10 }), lanc("ana", "2026-08-05", { kmPercorrido: 21 }), lanc("ana", "2026-09-10", { tipoLancamento: "evento", regraId: "prova", regraDesc: "Prova", pontos: 5 }), lanc("bia", "2026-07-03")],
  resumos: [],
};

test("detalhes do pódio: textos na ordem escolhida, média por mês e zero para quem não fez", () => {
  const m = detalhesDosAtletas(
    [
      { medida: "treinos", exibir: "total" },
      { medida: "km", exibir: "total" },
      { medida: "treinos", exibir: "mediaMensal" },
      { medida: "provas", exibir: "total" },
    ].slice(0, 4) as never,
    dados,
    "corrida",
    { inicio: "2026-07-01", fim: "2026-09-30" },
  );
  assert.deepEqual(m.get("ana"), ["2 treinos", "31 km", "0,7 treinos/mês", "1 prova"]);
  assert.deepEqual(m.get("bia")?.[3], "0 provas");
});

test("detalhes do pódio: validação tira repetidos, medidas inválidas e passa de 3", () => {
  assert.deepEqual(
    validarDetalhes([{ medida: "km" }, { medida: "km", exibir: "total" }, { medida: "voo" }, { medida: "aderencia", exibir: "mediaMensal" }, { medida: "treinos", exibir: "mediaMensal" }, { medida: "provas" }]),
    [
      { medida: "km", exibir: "total" },
      { medida: "aderencia", exibir: "total" },
      { medida: "treinos", exibir: "mediaMensal" },
    ],
  );
  const v = validarReuniao({ periodo: { nome: "T", inicio: "2026-07-01", fim: "2026-09-30" }, secoes: [{ id: "p", tipo: "premiacao", detalhesPodio: { criterio: true, dados: [{ medida: "provas" }] } }, { id: "d", tipo: "destaques", detalhesPodio: { criterio: true, dados: [] } }], livres: [] });
  assert.ok("dados" in v);
  if ("dados" in v) {
    assert.deepEqual(v.dados.secoes[0].detalhesPodio, { criterio: true, dados: [{ medida: "provas", exibir: "total" }] });
    assert.equal(v.dados.secoes[1].detalhesPodio, undefined);
  }
});
