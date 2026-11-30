/**
 * Quando cada pessoa pediu acesso ao portal e quando foi liberada (e por quem).
 *
 * Desde que este registro existe, a liberação grava `liberadoEm` e
 * `liberadoPorNome` no próprio pedido. Para os pedidos anteriores, a data
 * vem da auditoria da liberação (mesmo instante, com o nome de quem liberou)
 * e, sem ela, do `atualizadoEm` do pedido, gravado junto com a liberação.
 */
import { msDoCarimbo } from "@/lib/numerosFechados";
import type { SolicitacaoAcessoDoc } from "@/lib/types";

/** Ações da auditoria que liberam um pedido. */
export const ACOES_DE_LIBERACAO = ["vincular_acesso", "criar_perfil_acesso", "substituir_login"] as const;

export interface AuditoriaDeLiberacao {
  acao: string;
  entidadeId: string;
  dados?: { solicitacaoUid?: string } | null;
  criadoEm: unknown;
  criadoPorNome?: string | null;
}

export interface LinhaHistoricoAcesso {
  uid: string;
  nome: string;
  email: string;
  atletaId: string | null;
  /** ms. */
  solicitadoEm: number | null;
  liberadoEm: number | null;
  liberadoPorNome: string | null;
  /** Liberação lida do `atualizadoEm` do pedido (sem auditoria). Gravado junto com a liberação, então na prática é o mesmo instante. */
  aproximado: boolean;
  /** Tempo de espera, em ms. */
  espera: number | null;
}

export function montarHistoricoAcesso(solicitacoes: readonly SolicitacaoAcessoDoc[], auditorias: readonly AuditoriaDeLiberacao[]): LinhaHistoricoAcesso[] {
  // A liberação mais recente de cada pedido (quem trocou de e-mail pode ter mais de uma).
  const porPedido = new Map<string, AuditoriaDeLiberacao>();
  for (const a of auditorias) {
    const uid = a.dados?.solicitacaoUid;
    if (!uid) continue;
    const atual = porPedido.get(uid);
    if (!atual || (msDoCarimbo(a.criadoEm) ?? 0) > (msDoCarimbo(atual.criadoEm) ?? 0)) porPedido.set(uid, a);
  }
  return solicitacoes
    .filter((s) => s.status === "vinculado")
    .map((s) => {
      const auditoria = porPedido.get(s.uid);
      const gravado = msDoCarimbo(s.liberadoEm);
      const daAuditoria = auditoria ? msDoCarimbo(auditoria.criadoEm) : null;
      const liberadoEm = gravado ?? daAuditoria ?? msDoCarimbo(s.atualizadoEm);
      const solicitadoEm = msDoCarimbo(s.criadoEm);
      return {
        uid: s.uid,
        nome: s.nome,
        email: s.email,
        atletaId: s.atletaId ?? auditoria?.entidadeId ?? null,
        solicitadoEm,
        liberadoEm,
        liberadoPorNome: s.liberadoPorNome ?? auditoria?.criadoPorNome ?? null,
        aproximado: gravado === null && daAuditoria === null && liberadoEm !== null,
        espera: solicitadoEm !== null && liberadoEm !== null ? Math.max(0, liberadoEm - solicitadoEm) : null,
      };
    })
    .sort((a, b) => (b.liberadoEm ?? 0) - (a.liberadoEm ?? 0));
}

/** "12 min", "3h 40min", "2 dias". */
export function textoDaEspera(ms: number) {
  const min = Math.round(ms / 60000);
  if (min < 1) return "na hora";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h}h ${min % 60}min` : `${h}h`;
  const dias = Math.round(h / 24);
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

/** "12/03/2026 às 14:20" no horário de Brasília. */
export function dataHora(ms: number) {
  const partes = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(ms));
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "";
  return `${p("day")}/${p("month")}/${p("year")} às ${p("hour")}:${p("minute")}`;
}
