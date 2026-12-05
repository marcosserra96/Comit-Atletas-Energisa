"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { MEDIDAS, type Medida } from "@/lib/analises/motor";
import { MAX_FAIXAS, montarFaixas, normalizarCortes } from "@/lib/analises/faixas";

const iguais = (a: readonly number[] | null, b: readonly number[] | null) => (a ?? []).join(";") === (b ?? []).join(";");

/**
 * Onde cada faixa começa. Automáticas: o portal escolhe pelos valores do
 * período. Definidas: o comitê digita os começos ("a partir de 80%") e a
 * prévia mostra como fica. O zero é sempre a última faixa.
 */
export function EditorDeFaixas({
  medida,
  faixas,
  cortesAtuais,
  mudar,
}: {
  medida: Medida;
  faixas: number[] | null;
  cortesAtuais: number[];
  mudar: (faixas: number[] | null) => void;
}) {
  const unidade = MEDIDAS[medida].unidade;
  const definidas = !!faixas?.length;
  // Rascunho do que está sendo digitado: só vira faixa ao sair do campo (senão a lista pula enquanto digita).
  const paraTexto = (c: number[] | null) => (c ?? []).filter((x) => x > 0).map((x) => String(x).replace(".", ","));
  const [rascunho, setRascunho] = useState<string[]>(() => paraTexto(faixas));
  const [faixasAntes, setFaixasAntes] = useState(faixas);
  if (!iguais(faixas, faixasAntes)) {
    setFaixasAntes(faixas);
    setRascunho(paraTexto(faixas));
  }

  function confirmar(lista: string[]) {
    const numeros = lista.map((t) => Number(t.replace(",", "."))).filter((n) => Number.isFinite(n) && n > 0);
    const cortes = normalizarCortes(numeros);
    if (iguais(cortes, faixas)) setRascunho(paraTexto(cortes));
    else mudar(cortes);
  }

  const previa = montarFaixas(medida, definidas ? faixas! : cortesAtuais);
  const podeAdicionar = rascunho.length < MAX_FAIXAS - 1;

  return (
    <div className="flex flex-col gap-2.5 rounded-[var(--radius-lg)] bg-bg-inset/60 p-3 sm:p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <span className="text-xs font-semibold text-text-light">Faixas</span>
        <SegmentedControl
          value={definidas ? "definidas" : "auto"}
          onChange={(v) => mudar(v === "auto" ? null : normalizarCortes(cortesAtuais.length ? cortesAtuais : [0]))}
          options={[
            { value: "auto", label: "Automáticas" },
            { value: "definidas", label: "Definir as faixas" },
          ]}
          className="w-full sm:w-auto [&>button]:flex-1 sm:[&>button]:whitespace-nowrap"
        />
        <p className="text-xs text-text-light [text-wrap:pretty]">
          {definidas ? "Digite onde cada faixa começa. Quem fica abaixo de todas cai na faixa do zero." : medida === "aderencia" ? "As faixas de sempre da aderência." : "Escolhidas pelos valores do período, em passos redondos."}
        </p>
      </div>

      {definidas ? (
        <div className="flex flex-wrap items-center gap-2">
          {rascunho.map((t, i) => (
            <div key={i} className="flex h-10 items-center gap-1 rounded-[var(--radius)] border border-border bg-bg-card pl-2.5 pr-1 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
              <span className="text-xs text-text-light">a partir de</span>
              <input
                type="text"
                inputMode="decimal"
                value={t}
                autoFocus={t === ""}
                aria-label={`Começo da faixa ${i + 1}`}
                onChange={(e) => setRascunho((r) => r.map((x, j) => (j === i ? e.target.value.replace(/[^\d.,]/g, "") : x)))}
                onBlur={() => confirmar(rascunho)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    (e.target as HTMLInputElement).blur();
                  }
                }}
                className="w-12 bg-transparent text-center text-sm font-semibold tabular-nums text-text outline-none"
              />
              {unidade && unidade !== "pts" ? <span className="text-sm text-text-secondary">{unidade}</span> : null}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => confirmar(rascunho.filter((_, j) => j !== i))}
                aria-label={`Tirar a faixa que começa em ${t || "vazio"}`}
                className="ml-0.5 flex size-7 items-center justify-center rounded text-text-muted hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
          {podeAdicionar ? (
            <button
              type="button"
              onClick={() => setRascunho((r) => [...r, ""])}
              className="inline-flex h-10 items-center gap-1.5 rounded-[var(--radius)] px-3 text-sm font-semibold text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Plus className="size-4" aria-hidden="true" />
              Faixa
            </button>
          ) : null}
        </div>
      ) : null}

      {previa.length ? (
        <p className="text-xs text-text-secondary">
          <span className="text-text-light">Fica assim: </span>
          {previa.map((f) => f.rotulo).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}
