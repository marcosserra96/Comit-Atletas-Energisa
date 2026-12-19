"use client";

import { useEffect, useState } from "react";
import { Hourglass } from "lucide-react";
import { apiAutenticada } from "@/lib/apiCliente";
import { cn } from "@/lib/cn";

type Resposta = { naFila: false } | { naFila: true; posicao: number; total: number };

/** Para quem está na fila de espera: em que lugar está e o que acontece depois. */
export function PosicaoNaFila({ nomeModalidade, className }: { nomeModalidade: string; className?: string }) {
  const [fila, setFila] = useState<Resposta | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let vivo = true;
    apiAutenticada<Resposta>("/api/fila/posicao")
      .then((r) => {
        if (vivo) setFila(r);
      })
      .catch(() => {
        if (vivo) setErro(true);
      });
    return () => {
      vivo = false;
    };
  }, []);

  if (fila && !fila.naFila) return null;
  const posicao = fila?.naFila && fila.posicao > 0 ? fila : null;

  return (
    <section
      className={cn("flex items-center gap-4 rounded-[var(--radius-lg)] border border-secondary/25 bg-bg-card p-4 shadow-[var(--shadow-card)] sm:p-5", className)}
      aria-live="polite"
    >
      <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-secondary/10 text-secondary">
        {posicao ? (
          <span className="text-2xl font-extrabold tabular-nums leading-none">{posicao.posicao}º</span>
        ) : (
          <Hourglass className="size-6" aria-hidden="true" />
        )}
      </div>
      <div className="min-w-0">
        <h2 className="text-base font-extrabold text-text">
          {posicao ? `Você está em ${posicao.posicao}º lugar na fila de ${nomeModalidade}` : `Você está na fila de espera de ${nomeModalidade}`}
        </h2>
        <p className="mt-0.5 text-sm text-text-light [text-wrap:pretty]">
          {posicao && posicao.total > 1 ? `${posicao.total} pessoas aguardam vaga. ` : ""}
          {erro ? "Não deu para ver sua posição agora. " : ""}O Comitê chama por ordem quando abrir vaga.
        </p>
      </div>
    </section>
  );
}
