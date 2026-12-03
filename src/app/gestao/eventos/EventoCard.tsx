"use client";

import Link from "next/link";
import { Ban, CalendarClock, CheckCircle2, ChevronRight, MapPin, Pencil, QrCode, RotateCcw, Trash2, UserCheck, Users } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { MenuAcoes } from "@/components/ui/MenuAcoes";
import { cn } from "@/lib/cn";
import { ehReuniao, horarioDoEvento } from "@/lib/eventos";
import { resumoDaPresenca, situacaoDoEvento } from "@/lib/eventosSituacao";
import { formatKm, formatShortDate, plural } from "@/lib/format";
import type { EventoDoc } from "@/lib/types";
import type { AcaoSituacao } from "./SituacaoEventoModal";

export const modalidadeDoEvento: Record<EventoDoc["modalidade"], string> = {
  ambas: "Corrida e Bike",
  corrida: "Corrida",
  bicicleta: "Bike",
};

const botaoIcone =
  "flex size-11 shrink-0 items-center justify-center rounded-[var(--radius)] text-text-muted transition-colors";

export function EventoCard({
  evento,
  logo,
  hoje,
  onConfirmados,
  onPresenca,
  onEditar,
  onRemover,
  onSituacao,
  onReativar,
}: {
  evento: EventoDoc;
  logo?: string;
  hoje: string;
  onConfirmados: () => void;
  onPresenca: () => void;
  onEditar: () => void;
  onRemover: () => void;
  onSituacao: (acao: AcaoSituacao) => void;
  onReativar: () => void;
}) {
  const confirmados = evento.inscritos?.length ?? 0;
  const reuniao = ehReuniao(evento);
  const situacao = situacaoDoEvento(evento, hoje);
  const presenca = resumoDaPresenca(evento);
  const jaComecou = evento.data <= hoje;
  return (
    <Card className={cn("flex flex-col gap-3 pb-2", situacao === "cancelado" && "bg-bg-inset/40")}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-3">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" className="size-12 shrink-0 rounded-[var(--radius)] border border-border bg-white object-contain p-1" />
          ) : null}
          <div className="min-w-0">
            <p className={cn("font-semibold text-text", situacao === "cancelado" && "text-text-light line-through decoration-text-muted")}>{evento.titulo}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-text-light">
              <MapPin className="size-3.5 shrink-0" />
              <span className="truncate">{evento.local}</span>
            </p>
          </div>
        </div>
        <div className="-mr-2 -mt-2 flex shrink-0">
          <button
            type="button"
            onClick={onEditar}
            aria-label={`Editar “${evento.titulo}”`}
            className={`${botaoIcone} hover:bg-primary/10 hover:text-primary`}
          >
            <Pencil className="size-4" />
          </button>
          <MenuAcoes
            rotulo={`Mais ações de “${evento.titulo}”`}
            acoes={[
              ...(situacao === "cancelado"
                ? [{ rotulo: "Reativar evento", icone: RotateCcw, onSelect: onReativar }]
                : [
                    { rotulo: "Adiar", icone: CalendarClock, onSelect: () => onSituacao("adiar") },
                    { rotulo: "Cancelar evento", icone: Ban, onSelect: () => onSituacao("cancelar") },
                  ]),
              { rotulo: "Excluir da agenda", icone: Trash2, onSelect: onRemover, perigo: true },
            ]}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {situacao === "cancelado" ? <Badge tone="danger">Cancelado</Badge> : null}
        {situacao === "realizado" && !reuniao ? (
          <Badge tone="success">
            <CheckCircle2 className="mr-1 size-3" aria-hidden="true" />
            Realizado
          </Badge>
        ) : null}
        <Badge tone="primary">{modalidadeDoEvento[evento.modalidade]}</Badge>
        {reuniao ? <Badge tone="accent">Reunião</Badge> : null}
        <Badge tone="neutral">
          {formatShortDate(evento.data)}
          {horarioDoEvento(evento) ? ` · ${horarioDoEvento(evento)}` : ""}
        </Badge>
        {evento.adiadoDe && situacao !== "cancelado" ? <Badge tone="warning">Adiado · era {formatShortDate(evento.adiadoDe)}</Badge> : null}
        {evento.km && !reuniao ? <Badge tone="neutral">{formatKm(evento.km)}</Badge> : null}
      </div>
      {situacao === "cancelado" && evento.cancelado?.motivo ? <p className="-mt-1 text-xs text-text-light">Motivo: {evento.cancelado.motivo}</p> : null}
      {reuniao && situacao !== "cancelado" ? (
        <Link
          href={`/gestao/eventos/${evento.id}/presenca`}
          className="flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] border border-primary/30 bg-primary-subtle text-sm font-semibold text-primary transition-colors hover:bg-primary/15"
        >
          <QrCode className="size-4" />
          Presença e QR code
        </Link>
      ) : null}
      {!reuniao && situacao !== "cancelado" && jaComecou ? (
        presenca.conferido ? (
          <button
            type="button"
            onClick={onPresenca}
            className="flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius)] border border-success/30 bg-success/5 px-3 text-sm font-semibold text-text transition-colors hover:bg-success/10"
          >
            <span className="flex items-center gap-2">
              <UserCheck className="size-4 text-success" aria-hidden="true" />
              {plural(presenca.foram.length, "foi", "foram")}
              {presenca.semConfirmar.length ? <span className="font-normal text-text-light">· {presenca.semConfirmar.length} sem confirmar</span> : null}
            </span>
            <span className="text-primary">Ver presença</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onPresenca}
            className="flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] border border-warning/40 bg-warning/10 text-sm font-semibold text-text transition-colors hover:bg-warning/15"
          >
            <UserCheck className="size-4" aria-hidden="true" />
            {situacao === "aguardando" ? "Aconteceu? Conferir quem foi" : "Conferir quem foi"}
          </button>
        )
      ) : null}
      {!reuniao && situacao !== "cancelado" && !jaComecou ? (
        <Link
          href={`/gestao/eventos/${evento.id}/presenca`}
          className="flex min-h-10 items-center justify-center gap-2 rounded-[var(--radius)] text-sm font-semibold text-text-light transition-colors hover:bg-bg-inset hover:text-text"
        >
          <QrCode className="size-4" aria-hidden="true" />
          QR code de presença no local
        </Link>
      ) : null}
      <button
        type="button"
        onClick={onConfirmados}
        className="-mx-2 mt-auto flex min-h-11 items-center justify-between gap-2 rounded-[var(--radius)] border-t border-border px-2 pt-2 text-sm font-semibold text-text transition-colors hover:text-primary"
      >
        <span className="flex items-center gap-2">
          <Users className="size-4 text-text-muted" />
          {confirmados === 0 ? "Ninguém confirmou" : plural(confirmados, "confirmado")}
        </span>
        <span className="flex items-center gap-0.5 text-primary">
          Ver respostas
          <ChevronRight className="size-4" />
        </span>
      </button>
    </Card>
  );
}

