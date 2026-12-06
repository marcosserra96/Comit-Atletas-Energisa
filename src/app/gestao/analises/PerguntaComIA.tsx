"use client";

import { useState, type FormEvent } from "react";
import { Loader2, RotateCcw, Sparkles } from "lucide-react";
import { apiAutenticada } from "@/lib/apiCliente";
import { cn } from "@/lib/cn";
import type { EscolhaAnalise, TrimestreSimples } from "@/lib/analises/config";
import type { RespostaDaPergunta } from "@/lib/analises/pergunta";

const EXEMPLOS = [
  "Quantos atletas com 100% de aderência no trimestre?",
  "Quem mais evoluiu em km este ano?",
  "Treinos por mês das mulheres do Time Corrida",
  "Aderência do Time Bike em faixas de 50, 80 e 100%",
];

/**
 * A caixa "Pergunte em português": a IA monta a análise (nunca vê os dados
 * dos atletas) e o portal calcula. Mostra como entendeu e deixa desfazer.
 */
export function PerguntaComIA({
  escolhaAtual,
  aplicar,
  hoje,
  criterios,
  trimestres,
}: {
  escolhaAtual: EscolhaAnalise;
  aplicar: (e: EscolhaAnalise) => void;
  hoje: string;
  criterios: { id: string; descricao: string }[];
  trimestres: readonly TrimestreSimples[];
}) {
  const [pergunta, setPergunta] = useState("");
  const [pensando, setPensando] = useState(false);
  const [resposta, setResposta] = useState<(RespostaDaPergunta & { antes: EscolhaAnalise }) | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function perguntar(texto: string) {
    const p = texto.trim();
    if (p.length < 4 || pensando) return;
    setPergunta(p);
    setPensando(true);
    setErro(null);
    try {
      const r = await apiAutenticada<RespostaDaPergunta>("/api/analises/perguntar", {
        method: "POST",
        body: JSON.stringify({ pergunta: p, hoje, criterios, trimestres: trimestres.map((t) => ({ nome: t.nome, inicio: t.inicio, fim: t.fim })) }),
      });
      setResposta({ ...r, antes: escolhaAtual });
      if (r.escolha) aplicar(r.escolha);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível responder agora.");
    } finally {
      setPensando(false);
    }
  }

  return (
    <section aria-labelledby="pergunta-titulo" className="flex flex-col gap-2.5 rounded-[var(--radius-lg)] border border-primary/25 bg-primary-subtle/40 p-3.5 sm:p-4">
      <h2 id="pergunta-titulo" className="flex items-center gap-1.5 text-sm font-bold text-text">
        <Sparkles className="size-4 text-primary" aria-hidden="true" />
        Pergunte em português
      </h2>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void perguntar(pergunta);
        }}
      >
        <label htmlFor="pergunta-analise" className="sr-only">
          Sua pergunta sobre os treinos dos atletas
        </label>
        <input
          id="pergunta-analise"
          value={pergunta}
          onChange={(e) => setPergunta(e.target.value.slice(0, 300))}
          placeholder="Ex.: quantos atletas do Time Bike estão com aderência acima de 80%?"
          autoComplete="off"
          className="h-11 w-full min-w-0 rounded-[var(--radius)] sm:flex-1 border border-border bg-bg-card px-3.5 text-[15px] text-text outline-none placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
        <button
          type="submit"
          disabled={pensando || pergunta.trim().length < 4}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[var(--radius)] bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
        >
          {pensando ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {pensando ? "Montando…" : "Perguntar"}
        </button>
      </form>

      <div aria-live="polite" className="flex flex-col gap-2">
        {erro ? <p className="text-sm text-danger">{erro}</p> : null}
        {resposta && !pensando ? (
          <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", resposta.escolha ? "text-text" : "text-text-light")}>
            {resposta.escolha ? (
              <>
                <span>
                  <span className="font-semibold">Entendi assim:</span> {resposta.entendimento}.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    aplicar(resposta.antes);
                    setResposta(null);
                  }}
                  className="inline-flex min-h-8 items-center gap-1 rounded-[var(--radius-sm)] px-2 text-sm font-semibold text-primary hover:bg-primary-subtle"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Desfazer
                </button>
              </>
            ) : null}
            {resposta.aviso ? <span className="basis-full text-text-light">{resposta.aviso}</span> : null}
          </div>
        ) : null}
        {!resposta && !erro ? (
          <ul className="flex flex-wrap gap-1.5" aria-label="Exemplos de pergunta">
            {EXEMPLOS.map((x) => (
              <li key={x}>
                <button type="button" onClick={() => void perguntar(x)} disabled={pensando} className="min-h-8 rounded-full border border-border bg-bg-card px-3 py-1.5 text-left text-xs text-text-light hover:border-primary/40 hover:text-text disabled:opacity-50">
                  {x}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-[11px] text-text-muted">A IA só monta a análise; os números são calculados aqui no portal. Ela não vê os dados dos atletas.</p>
      </div>
    </section>
  );
}
