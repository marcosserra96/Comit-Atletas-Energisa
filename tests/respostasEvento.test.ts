import { test } from "node:test";
import assert from "node:assert/strict";
import { deveResponder, proximoLembretePermitido, semResposta, textoParaWhatsApp, INTERVALO_LEMBRETE_MS } from "../src/lib/respostasEvento";

const a = (id: string, extra: Record<string, unknown> = {}) => ({ id, nome: id, ativo: true, equipe: "corrida", ...extra });

test("quem deve responder: ativos e visíveis da modalidade do evento", () => {
  assert.equal(deveResponder({ modalidade: "ambas" }, a("x", { equipe: "bicicleta" })), true);
  assert.equal(deveResponder({ modalidade: "corrida" }, a("x", { equipe: "bicicleta" })), false);
  assert.equal(deveResponder({ modalidade: "ambas" }, a("x", { equipe: "fila_corrida" })), false);
  assert.equal(deveResponder({ modalidade: "ambas" }, a("x", { ativo: false })), false);
  assert.equal(deveResponder({ modalidade: "ambas" }, a("x", { visivelNasListas: false })), false);
});

test("sem resposta: nem confirmou, nem avisou que não vai", () => {
  const lista = semResposta({ modalidade: "ambas", inscritos: ["a"] }, [a("a"), a("b"), a("c"), a("d", { ativo: false })], new Set(["b"]));
  assert.deepEqual(lista.map((x) => x.id), ["c"]);
});

test("um lembrete a cada 6 horas", () => {
  const agora = Date.parse("2026-11-30T20:00:00Z");
  assert.equal(proximoLembretePermitido(null, agora), null);
  assert.equal(proximoLembretePermitido("2026-11-30T10:00:00Z", agora), null);
  assert.equal(proximoLembretePermitido("2026-11-30T19:00:00Z", agora), Date.parse("2026-11-30T19:00:00Z") + INTERVALO_LEMBRETE_MS);
});

test("mensagem para o WhatsApp", () => {
  const t = textoParaWhatsApp({ titulo: "Confraternização 2026" }, "10/12/2026", ["Ana", "Bia"]);
  assert.match(t, /\*Confraternização 2026\* \(10\/12\/2026\)/);
  assert.match(t, /• Ana\n• Bia$/);
});
