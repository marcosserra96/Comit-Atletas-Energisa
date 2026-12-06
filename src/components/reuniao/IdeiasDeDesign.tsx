"use client";

import type { ReactNode } from "react";
import { Check, Loader2, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SlideEscalado } from "@/components/reuniao/Apresentador";
import { cn } from "@/lib/cn";
import type { Ideia } from "@/lib/ideiasDeDesign";
import type { ElementoSlide } from "@/lib/slidePersonalizado";

export interface EstadoDaIA {
  /** null: ainda conferindo se está ligada. */
  ligada: boolean | null;
  carregando: boolean;
  erro: string | null;
  onPedir: () => void;
}

const mesmaComposicao = (a: readonly ElementoSlide[], b: readonly ElementoSlide[]) =>
  a.length === b.length && a.every((x, i) => x.x === b[i].x && x.y === b[i].y && x.l === b[i].l && x.a === b[i].a);

/**
 * Ideias de design: versões do slide com o conteúdo de verdade. Clicar aplica
 * (Ctrl+Z desfaz); o painel continua aberto para comparar com as outras.
 */
export function PainelDeIdeias({
  atuais,
  ideias,
  renderPrevia,
  onAplicar,
  ia,
}: {
  atuais: readonly ElementoSlide[];
  ideias: readonly Ideia[];
  renderPrevia: (elementos: ElementoSlide[]) => ReactNode;
  onAplicar: (ideia: Ideia) => void;
  ia: EstadoDaIA;
}) {
  if (!ideias.length)
    return (
      <div className="flex flex-col items-center gap-2 rounded-[var(--radius)] bg-bg-inset/60 px-4 py-6 text-center">
        <Wand2 className="size-6 text-text-muted" aria-hidden="true" />
        <p className="text-sm text-text-secondary [text-wrap:pretty]">Coloque no slide o que ele precisa ter (título, gráfico, foto, número) e as ideias aparecem aqui.</p>
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-text-light [text-wrap:pretty]">Versões do seu slide com outra organização. Clique para usar; Ctrl+Z desfaz.</p>
      <ul className="flex flex-col gap-3">
        {ideias.map((ideia) => {
          const emUso = mesmaComposicao(atuais, ideia.elementos);
          return (
            <li key={ideia.id}>
              <button
                type="button"
                onClick={() => onAplicar(ideia)}
                aria-pressed={emUso}
                className={cn(
                  "group flex w-full flex-col gap-1.5 rounded-[var(--radius)] p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  emUso ? "bg-primary-subtle/60" : "hover:bg-bg-inset",
                )}
              >
                <div className={cn("pointer-events-none overflow-hidden rounded-[var(--radius-sm)] ring-2", emUso ? "ring-primary" : "ring-border group-hover:ring-primary/50")}>
                  <SlideEscalado>{renderPrevia(ideia.elementos)}</SlideEscalado>
                </div>
                <span className="flex items-center gap-1.5 px-0.5 text-sm font-semibold text-text">
                  {ideia.ia ? <Sparkles className="size-3.5 shrink-0 text-accent" aria-label="Ideia da IA" /> : null}
                  <span className="min-w-0 flex-1 truncate">{ideia.nome}</span>
                  {emUso ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      <Check className="size-3.5" aria-hidden="true" />
                      Em uso
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* IA: um extra, quando ligada; o portal funciona igual sem ela. */}
      {ia.ligada === true ? (
        <div className="flex flex-col gap-1.5 border-t border-border pt-3">
          <Button variant="secondary" onClick={ia.onPedir} disabled={ia.carregando}>
            {ia.carregando ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
            {ia.carregando ? "Pensando em ideias…" : "Mais ideias com IA"}
          </Button>
          {ia.erro ? <p className="text-xs text-danger">{ia.erro}</p> : <p className="text-xs text-text-light">A IA vê só a estrutura do slide, sem nomes nem números de atletas.</p>}
        </div>
      ) : ia.ligada === false ? (
        <p className="border-t border-border pt-3 text-xs text-text-light [text-wrap:pretty]">
          Ideias com IA: desligadas. Para ligar, um administrador cadastra a chave <code className="rounded bg-bg-inset px-1">ANTHROPIC_API_KEY</code> nas variáveis da Vercel.
        </p>
      ) : null}
    </div>
  );
}
