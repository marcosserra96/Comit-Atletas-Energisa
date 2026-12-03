import type { EventoDoc } from "@/lib/types";

/**
 * Depois de cadastrado, o evento pode acontecer, ser cancelado ou adiado. Aqui
 * fica tudo que decide a situação e a presença, puro (testado à parte).
 */

/** previsto: ainda vai acontecer · aguardando: já passou e ninguém disse se aconteceu. */
export type SituacaoEvento = "previsto" | "aguardando" | "realizado" | "cancelado";

export function situacaoDoEvento(evento: Pick<EventoDoc, "data" | "cancelado" | "realizado" | "presenca">, hoje: string): SituacaoEvento {
  if (evento.cancelado) return "cancelado";
  if (evento.realizado || evento.presenca?.conferidoEm) return "realizado";
  return evento.data < hoje ? "aguardando" : "previsto";
}

export const ROTULO_SITUACAO: Record<SituacaoEvento, string> = {
  previsto: "Previsto",
  aguardando: "Aconteceu?",
  realizado: "Realizado",
  cancelado: "Cancelado",
};

/** Presença comparada com quem tinha confirmado. */
export function resumoDaPresenca(evento: Pick<EventoDoc, "inscritos" | "presenca">) {
  const confirmados = new Set(evento.inscritos ?? []);
  const foram = new Set(evento.presenca?.foram ?? []);
  return {
    conferido: !!evento.presenca?.conferidoEm || foram.size > 0,
    foram: [...foram],
    /** Confirmou e foi. */
    confirmaramEForam: [...foram].filter((id) => confirmados.has(id)),
    /** Confirmou e não apareceu. */
    faltaram: [...confirmados].filter((id) => !foram.has(id)),
    /** Apareceu sem ter confirmado. */
    semConfirmar: [...foram].filter((id) => !confirmados.has(id)),
    peloApp: new Set(evento.presenca?.peloApp ?? []),
  };
}

/** Data ISO válida e real ("2026-02-30" não passa). */
export function dataValida(data: unknown): data is string {
  if (typeof data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const d = new Date(`${data}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === data;
}

/** O que muda no evento ao adiar: nova data, guardando a original (só a primeira). */
export function mudancaAoAdiar(evento: Pick<EventoDoc, "data" | "adiadoDe">, novaData: string) {
  return {
    data: novaData,
    adiadoDe: evento.adiadoDe ?? evento.data,
  };
}

/** Texto do aviso enviado aos confirmados. */
export function avisoDaMudanca(evento: Pick<EventoDoc, "titulo" | "local">, acao: "cancelar" | "adiar", novaData?: string, motivo?: string) {
  const dataBr = (d: string) => d.split("-").reverse().join("/");
  if (acao === "cancelar") {
    return {
      titulo: `Cancelado: ${evento.titulo}`.slice(0, 60),
      corpo: `${motivo ? `${motivo}. ` : ""}O evento não vai mais acontecer. Qualquer dúvida, fale com o comitê.`.slice(0, 180),
    };
  }
  return {
    titulo: `Nova data: ${evento.titulo}`.slice(0, 60),
    corpo: `O evento foi adiado para ${dataBr(novaData!)}${evento.local ? ` · ${evento.local}` : ""}.${motivo ? ` ${motivo}.` : ""} Confira se você ainda vai.`.slice(0, 180),
  };
}
