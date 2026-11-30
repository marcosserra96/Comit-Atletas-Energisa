/**
 * Quem deve responder a um evento e o que o comitê pode registrar por alguém.
 * Puro: usado na tela das respostas e no servidor (lembrete de quem não respondeu).
 */
import type { EventoDoc } from "@/lib/types";

/** Quem precisa responder: atletas ativos e visíveis da modalidade do evento (a fila fica de fora). */
export function deveResponder(evento: Pick<EventoDoc, "modalidade">, atleta: { ativo?: boolean; visivelNasListas?: boolean; equipe?: string }) {
  if (!atleta.ativo || atleta.visivelNasListas === false) return false;
  if (atleta.equipe !== "corrida" && atleta.equipe !== "bicicleta") return false;
  return evento.modalidade === "ambas" || evento.modalidade === atleta.equipe;
}

/** Ids de quem ainda não respondeu (nem confirmou, nem avisou que não vai). */
export function semResposta<A extends { id: string; ativo?: boolean; visivelNasListas?: boolean; equipe?: string }>(
  evento: Pick<EventoDoc, "modalidade" | "inscritos">,
  atletas: readonly A[],
  avisaramQueNaoVao: ReadonlySet<string>,
): A[] {
  const inscritos = new Set(evento.inscritos ?? []);
  return atletas.filter((a) => deveResponder(evento, a) && !inscritos.has(a.id) && !avisaramQueNaoVao.has(a.id));
}

export type RespostaPeloComite = "vai" | "nao-vai" | "limpar";

/** Resposta registrada pelo comitê no lugar do atleta (avisou no WhatsApp, pessoalmente...). */
export interface RegistroDoComite {
  resposta: "vai" | "nao-vai";
  porNome: string;
  /** ISO. */
  em: string;
}

/** Um lembrete a cada 6 horas por evento, para não virar spam. */
export const INTERVALO_LEMBRETE_MS = 6 * 60 * 60 * 1000;

export function proximoLembretePermitido(ultimoIso: string | null | undefined, agora = Date.now()) {
  if (!ultimoIso) return null;
  const proximo = Date.parse(ultimoIso) + INTERVALO_LEMBRETE_MS;
  return Number.isNaN(proximo) || proximo <= agora ? null : proximo;
}

/** Texto pronto para colar no WhatsApp com quem ainda não respondeu. */
export function textoParaWhatsApp(evento: Pick<EventoDoc, "titulo">, dataTexto: string, nomes: readonly string[]) {
  const lista = nomes.map((n) => `• ${n}`).join("\n");
  return `Pessoal, ainda falta a resposta de vocês para *${evento.titulo}* (${dataTexto}). Confirmem no portal se vão ou não, para o comitê se organizar:\n\n${lista}`;
}
