import { test } from "node:test";
import assert from "node:assert/strict";
import { montarHistoricoAcesso, textoDaEspera, dataHora } from "../src/lib/historicoAcesso";
import type { SolicitacaoAcessoDoc } from "../src/lib/types";

const ts = (iso: string) => ({ toMillis: () => Date.parse(iso) });
const pedido = (uid: string, extra: Partial<SolicitacaoAcessoDoc> = {}) =>
  ({ uid, nome: uid.toUpperCase(), email: `${uid}@x.com`, status: "vinculado", criadoEm: ts("2026-03-12T17:20:00Z"), atualizadoEm: ts("2026-03-12T21:02:00Z"), ...extra }) as SolicitacaoAcessoDoc;

test("liberação: gravada no pedido, senão da auditoria, senão do atualizadoEm", () => {
  const linhas = montarHistoricoAcesso(
    [
      pedido("novo", { liberadoEm: ts("2026-11-30T20:00:00Z"), liberadoPorNome: "Marcos Serra", atletaId: "a1", criadoEm: ts("2026-11-30T19:48:00Z") }),
      pedido("antigo"),
      pedido("semauditoria", { atualizadoEm: ts("2026-02-01T12:00:00Z"), criadoEm: ts("2026-01-30T12:00:00Z") }),
      pedido("pendente", { status: "pendente" }),
    ],
    [
      { acao: "vincular_acesso", entidadeId: "a2", dados: { solicitacaoUid: "antigo" }, criadoEm: ts("2026-03-12T21:01:58Z"), criadoPorNome: "Ana Souza" },
      { acao: "vincular_acesso", entidadeId: "a2", dados: { solicitacaoUid: "antigo" }, criadoEm: ts("2026-03-10T10:00:00Z"), criadoPorNome: "Velho" },
    ],
  );
  assert.deepEqual(linhas.map((l) => l.uid), ["novo", "antigo", "semauditoria"]);
  assert.equal(linhas[0].liberadoPorNome, "Marcos Serra");
  assert.equal(linhas[0].espera, 12 * 60000);
  assert.equal(linhas[1].liberadoPorNome, "Ana Souza");
  assert.equal(linhas[1].liberadoEm, Date.parse("2026-03-12T21:01:58Z"));
  assert.equal(linhas[1].atletaId, "a2");
  assert.equal(linhas[1].aproximado, false);
  assert.equal(linhas[2].aproximado, true);
  assert.equal(linhas[2].liberadoPorNome, null);
});

test("textos de espera e data", () => {
  assert.equal(textoDaEspera(20_000), "na hora");
  assert.equal(textoDaEspera(12 * 60000), "12 min");
  assert.equal(textoDaEspera(222 * 60000), "3h 42min");
  assert.equal(textoDaEspera(3 * 3600000), "3h");
  assert.equal(textoDaEspera(50 * 3600000), "2 dias");
  assert.equal(dataHora(Date.parse("2026-03-12T17:20:00Z")), "12/03/2026 às 14:20");
});
