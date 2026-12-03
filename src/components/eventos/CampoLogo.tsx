"use client";

import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { prepararLogo } from "@/lib/logosEventos";

/**
 * Logo própria do evento: prévia nos dois fundos em que ela aparece (claro e
 * escuro), para o comitê ver se funciona antes de salvar.
 */
export function CampoLogo({ valor, onChange }: { valor: string | null; onChange: (dataUrl: string | null) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState("");
  const [preparando, setPreparando] = useState(false);

  async function escolher(arquivo: File | undefined) {
    if (!arquivo) return;
    setErro("");
    setPreparando(true);
    try {
      onChange(await prepararLogo(arquivo));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível usar esta imagem.");
    } finally {
      setPreparando(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-text">Logo do evento</span>
      {valor ? (
        <div className="flex items-stretch gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="flex h-20 flex-1 items-center justify-center rounded-[var(--radius)] border border-border bg-white p-2"><img src={valor} alt="Logo do evento em fundo claro" className="max-h-full max-w-full object-contain" /></span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="flex h-20 flex-1 items-center justify-center rounded-[var(--radius)] bg-navy p-2"><img src={valor} alt="Logo do evento em fundo escuro" className="max-h-full max-w-full object-contain" /></span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" loading={preparando} onClick={() => entrada.current?.click()}>
          <ImagePlus className="size-4" aria-hidden="true" />
          {valor ? "Trocar logo" : "Anexar logo"}
        </Button>
        {valor ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            <Trash2 className="size-4" aria-hidden="true" />
            Tirar
          </Button>
        ) : null}
        <input ref={entrada} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => void escolher(e.target.files?.[0])} />
      </div>
      <p className="text-xs text-text-muted">{erro || "Opcional. Aparece no slide de agenda no lugar do nome. PNG com fundo transparente fica melhor."}</p>
    </div>
  );
}
