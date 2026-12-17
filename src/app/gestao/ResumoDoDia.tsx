"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, RefreshCw, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { apiAutenticada } from "@/lib/apiCliente";
import { ATALHOS, type FatosDoResumo, type ResumoGuardado } from "@/lib/resumoDoDia";

const TOM = {
  bom: "bg-success",
  atencao: "bg-warning",
  neutro: "bg-primary",
} as const;

const hora = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/**
 * Resumo do dia (IA, uma vez por dia, igual para todo o comitê). Sem IA ou se
 * ela falhar, mostra a leitura feita pelas regras do portal.
 */
export function ResumoDoDia({
  fatos,
  leituraDasRegras,
  tituloDoPeriodo,
  onAvisarParados,
  className,
}: {
  /** Os números do programa (null enquanto carrega). */
  fatos: FatosDoResumo | null;
  /** A leitura de sempre (regras), para quando não há IA. */
  leituraDasRegras: string[];
  tituloDoPeriodo: string;
  onAvisarParados?: () => void;
  className?: string;
}) {
  const [ia, setIa] = useState<boolean | null>(null);
  const [resumo, setResumo] = useState<ResumoGuardado | null>(null);
  const [escrevendo, setEscrevendo] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const pediu = useRef(false);
  // Relógio do botão "Atualizar" (libera uma hora depois do resumo).
  const [agora, setAgora] = useState(0);
  useEffect(() => {
    const tic = () => setAgora(Date.now());
    tic();
    const id = setInterval(tic, 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let vivo = true;
    apiAutenticada<{ ia: boolean; resumo: ResumoGuardado | null }>("/api/inicio/resumo-do-dia")
      .then((r) => {
        if (!vivo) return;
        setIa(r.ia);
        setResumo(r.resumo);
      })
      .catch(() => vivo && setIa(false));
    return () => {
      vivo = false;
    };
  }, []);

  async function escrever(atualizar: boolean) {
    if (!fatos) return;
    setEscrevendo(true);
    setFalhou(false);
    try {
      let r: { resumo: ResumoGuardado } | null = null;
      // Outro membro pode estar escrevendo agora: espera um pouco e pega o dele.
      for (let tentativa = 0; tentativa < 3 && !r; tentativa++) {
        try {
          r = await apiAutenticada<{ resumo: ResumoGuardado }>("/api/inicio/resumo-do-dia", { method: "POST", body: JSON.stringify({ fatos, atualizar }) });
        } catch (e) {
          if (!(e instanceof Error && /sendo escrito/.test(e.message)) || tentativa === 2) throw e;
          await new Promise((ok) => setTimeout(ok, 6000));
        }
      }
      if (r) setResumo(r.resumo);
    } catch {
      setFalhou(true);
    } finally {
      setEscrevendo(false);
    }
  }

  // Primeira visita do dia: escreve assim que os números estiverem prontos.
  useEffect(() => {
    if (ia && !resumo && fatos && !pediu.current) {
      pediu.current = true;
      void escrever(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ia, resumo, fatos]);

  const painel = cn("rounded-[var(--radius-lg)] border border-border bg-bg-card p-4 shadow-[var(--shadow-card)] sm:p-5", className);

  // Sem IA (ou falhou sem nada guardado): a leitura de sempre.
  if (ia === false || (falhou && !resumo)) {
    if (!leituraDasRegras.length) return null;
    return (
      <section aria-labelledby="titulo-leitura" className={painel}>
        <h2 id="titulo-leitura" className="text-base font-bold text-text">
          Leitura do período <span className="font-normal text-text-light">· {tituloDoPeriodo}</span>
        </h2>
        <ul className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 lg:grid-cols-2">
          {leituraDasRegras.map((texto, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-text-secondary">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              {texto}
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const podeAtualizar = !!resumo && agora - resumo.geradoEm > 3_600_000;
  return (
    <section aria-labelledby="titulo-resumo" aria-busy={escrevendo || ia === null} className={painel}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 id="titulo-resumo" className="flex items-center gap-2 text-base font-bold text-text">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          Resumo do dia
        </h2>
        {resumo ? (
          <span className="flex items-center gap-2 text-xs text-text-light">
            Escrito pela IA às {hora(resumo.geradoEm)}, com os números do portal
            {podeAtualizar ? (
              <button type="button" onClick={() => void escrever(true)} disabled={escrevendo} className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-1.5 py-1 font-semibold text-primary hover:bg-primary/10 disabled:opacity-50">
                <RefreshCw className={cn("size-3.5", escrevendo && "animate-spin")} aria-hidden="true" />
                Atualizar
              </button>
            ) : null}
          </span>
        ) : null}
      </div>

      {!resumo ? (
        <div className="mt-3 flex flex-col gap-2" aria-live="polite">
          <p className="text-sm text-text-light">{escrevendo ? "Lendo os números do programa…" : "Preparando o resumo…"}</p>
          <div className="h-5 w-3/4 animate-pulse rounded bg-bg-inset" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-bg-inset" />
        </div>
      ) : (
        <>
          <p className="mt-2 text-lg font-bold leading-snug text-text [text-wrap:balance]">{resumo.manchete}</p>
          <ul className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 lg:grid-cols-2">
            {resumo.destaques.map((d, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-text-secondary">
                <span className={cn("mt-2 size-1.5 shrink-0 rounded-full", TOM[d.tom])} aria-hidden="true" />
                {d.texto}
              </li>
            ))}
          </ul>
          {resumo.acoes.length ? (
            <div className="mt-4 border-t border-border pt-3">
              <p className="text-xs font-semibold text-text-light">Para hoje</p>
              <ul className="mt-2 flex flex-col gap-2">
                {resumo.acoes.map((a, i) => {
                  const atalho = a.atalho ? ATALHOS[a.atalho] : null;
                  const botao = "inline-flex shrink-0 items-center gap-1 rounded-[var(--radius)] border border-border px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5";
                  return (
                    <li key={i} className="flex flex-col gap-1.5 text-sm text-text sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <span className="[text-wrap:pretty]">{a.texto}</span>
                      {a.atalho === "lembrete_parados" && onAvisarParados ? (
                        <button type="button" onClick={onAvisarParados} className={botao}>
                          {atalho!.rotulo}
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </button>
                      ) : atalho && a.atalho !== "lembrete_parados" ? (
                        <Link href={atalho.href} className={botao}>
                          {atalho.rotulo}
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
