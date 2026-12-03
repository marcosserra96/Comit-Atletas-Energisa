import { test } from "node:test";
import assert from "node:assert/strict";
import { avisoDaMudanca, dataValida, mudancaAoAdiar, resumoDaPresenca, situacaoDoEvento } from "../src/lib/eventosSituacao";

test("situação do evento: previsto, aguardando, realizado, cancelado", () => {
  const hoje = "2026-07-10";
  assert.equal(situacaoDoEvento({ data: "2026-07-12" }, hoje), "previsto");
  assert.equal(situacaoDoEvento({ data: "2026-07-01" }, hoje), "aguardando");
  assert.equal(situacaoDoEvento({ data: "2026-07-01", realizado: true }, hoje), "realizado");
  assert.equal(situacaoDoEvento({ data: "2026-07-01", presenca: { foram: [], conferidoEm: "x" } }, hoje), "realizado");
  assert.equal(situacaoDoEvento({ data: "2026-07-01", realizado: true, cancelado: { em: "x", porNome: "y" } }, hoje), "cancelado");
});

test("presença: quem foi, faltou e apareceu sem confirmar", () => {
  const r = resumoDaPresenca({ inscritos: ["a", "b", "c"], presenca: { foram: ["a", "d"], peloApp: ["d"] } });
  assert.deepEqual(r.confirmaramEForam, ["a"]);
  assert.deepEqual(r.faltaram, ["b", "c"]);
  assert.deepEqual(r.semConfirmar, ["d"]);
  assert.ok(r.peloApp.has("d"));
  assert.equal(resumoDaPresenca({ inscritos: ["a"] }).conferido, false);
});

test("adiar guarda a data original (só a primeira) e o aviso diz a nova data", () => {
  assert.deepEqual(mudancaAoAdiar({ data: "2026-06-20" }, "2026-07-04"), { data: "2026-07-04", adiadoDe: "2026-06-20" });
  assert.deepEqual(mudancaAoAdiar({ data: "2026-07-04", adiadoDe: "2026-06-20" }, "2026-07-11"), { data: "2026-07-11", adiadoDe: "2026-06-20" });
  assert.match(avisoDaMudanca({ titulo: "Corrida X", local: "Parque" }, "adiar", "2026-07-04").corpo, /04\/07\/2026 · Parque/);
  assert.match(avisoDaMudanca({ titulo: "Corrida X", local: "" }, "cancelar", undefined, "Chuva forte").corpo, /^Chuva forte\. O evento não vai mais acontecer/);
  assert.ok(dataValida("2026-02-28"));
  assert.ok(!dataValida("2026-02-30"));
  assert.ok(!dataValida("amanhã"));
});
