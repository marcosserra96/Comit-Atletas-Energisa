"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { auth } from "@/lib/firebase";
import { dataIsoLocal } from "@/lib/date";
import { formatShortDate, plural } from "@/lib/format";
import type { EventoDoc } from "@/lib/types";

export type AcaoSituacao = "cancelar" | "adiar";

/**
 * Cancelar ou adiar um evento: com motivo opcional e, se alguém confirmou, o
 * aviso no celular de quem confirmou (ligado por padrão).
 */
export function SituacaoEventoModal({ evento, acao, onClose }: { evento: EventoDoc | null; acao: AcaoSituacao; onClose: () => void }) {
  const { show } = useToast();
  const confirmados = evento?.inscritos?.length ?? 0;
  const [novaData, setNovaData] = useState("");
  const [motivo, setMotivo] = useState("");
  const [avisar, setAvisar] = useState(true);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const adiar = acao === "adiar";

  async function confirmar() {
    if (!evento) return;
    if (adiar && !/^\d{4}-\d{2}-\d{2}$/.test(novaData)) return setErro("Escolha a nova data.");
    if (adiar && novaData === evento.data) return setErro("A nova data é igual à atual.");
    setSalvando(true);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Entre de novo para continuar.");
      const r = await fetch("/api/eventos/situacao", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ eventoId: evento.id, acao, novaData: adiar ? novaData : undefined, motivo: motivo.trim() || undefined, avisar: avisar && confirmados > 0 }),
      });
      const corpo = (await r.json().catch(() => ({}))) as { avisados?: number; error?: string };
      if (!r.ok) throw new Error(corpo.error || "Não foi possível agora.");
      const aviso = corpo.avisados ? ` ${plural(corpo.avisados, "pessoa avisada", "pessoas avisadas")} no celular.` : "";
      show("success", `${adiar ? `Evento adiado para ${formatShortDate(novaData)}.` : "Evento cancelado."}${aviso}`);
      onClose();
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível agora.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Modal
      open={!!evento}
      onClose={onClose}
      title={adiar ? "Adiar evento" : "Cancelar evento"}
      description={evento ? `${evento.titulo} · ${formatShortDate(evento.data)}` : undefined}
      mobileSheet
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Voltar
          </Button>
          <Button variant={adiar ? "primary" : "danger"} loading={salvando} onClick={() => void confirmar()}>
            {adiar ? "Adiar" : "Cancelar evento"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {adiar ? (
          <TextField
            label="Nova data"
            type="date"
            value={novaData}
            min={dataIsoLocal()}
            onChange={(e) => {
              setNovaData(e.target.value);
              setErro("");
            }}
            error={erro}
            required
          />
        ) : (
          <p className="text-sm text-text-light [text-wrap:pretty]">
            O evento continua na agenda marcado como cancelado (e aparece assim no slide de agenda). Para desfazer, use “Reativar” no mesmo menu.
          </p>
        )}
        <TextField label="Motivo" placeholder={adiar ? "Opcional · ex.: previsão de chuva" : "Opcional · ex.: prova cancelada pela organização"} value={motivo} maxLength={120} onChange={(e) => setMotivo(e.target.value)} />
        {confirmados > 0 ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius)] border border-border px-3 py-2.5 hover:bg-bg-inset">
            <input type="checkbox" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--color-primary)]" />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-text">
                <BellRing className="size-4 text-primary" aria-hidden="true" />
                {confirmados === 1 ? "Avisar quem confirmou" : `Avisar os ${confirmados} confirmados`}
              </span>
              <span className="block text-xs text-text-light">
                Notificação no celular de {plural(confirmados, "pessoa", "pessoas")} que {confirmados === 1 ? "disse" : "disseram"} que ia.{adiar ? " As confirmações continuam valendo." : ""}
              </span>
            </span>
          </label>
        ) : null}
      </div>
    </Modal>
  );
}
