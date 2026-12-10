"use client";

import { useRef, useState, type FormEvent } from "react";
import { CircleCheck, HardDrive, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { NOME_DA_FONTE, lerLinkDeVideo } from "@/lib/videoNoSlide";

/**
 * Colar o link de um vídeo: o portal reconhece YouTube, Vimeo, Google Drive
 * e arquivos de vídeo, busca o título e a capa, e põe o player no slide.
 */
export function InserirVideo({
  inicial = "",
  rotulo = "Inserir vídeo",
  onInserir,
  onArquivo,
  onCancelar,
}: {
  inicial?: string;
  rotulo?: string;
  onInserir: (url: string) => Promise<string | null>;
  /** Vídeo escolhido no computador (fica só neste navegador). */
  onArquivo: (arquivo: File) => Promise<string | null>;
  onCancelar: () => void;
}) {
  const [url, setUrl] = useState(inicial.startsWith("local:") ? "" : inicial);
  const campoDeArquivo = useRef<HTMLInputElement>(null);
  const [preparando, setPreparando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const link = url.trim() ? lerLinkDeVideo(url.trim()) : null;
  const invalido = url.trim().length > 8 && !link;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!link || enviando) return;
    setEnviando(true);
    setErro(null);
    const problema = await onInserir(url.trim());
    setEnviando(false);
    if (problema) setErro(problema);
  }

  return (
    <form onSubmit={(e) => void enviar(e)} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="link-do-video" className="text-sm font-semibold text-text">
          Link do vídeo
        </label>
        <input
          id="link-do-video"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value.slice(0, 500));
            setErro(null);
          }}
          placeholder="https://www.youtube.com/watch?v=…"
          inputMode="url"
          autoComplete="off"
          autoFocus
          aria-invalid={invalido || !!erro}
          aria-describedby="video-situacao"
          className="h-11 w-full rounded-[var(--radius)] border border-border bg-bg-card px-3.5 text-[15px] text-text outline-none placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/15 aria-[invalid=true]:border-danger"
        />
        <p id="video-situacao" className="min-h-5 text-sm" aria-live="polite">
          {erro ? (
            <span className="text-danger">{erro}</span>
          ) : link ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-success">
              <CircleCheck className="size-4" aria-hidden="true" />
              Vídeo do {NOME_DA_FONTE[link.fonte]}
              {link.inicio ? `, começando em ${Math.floor(link.inicio / 60)}:${String(link.inicio % 60).padStart(2, "0")}` : ""}
            </span>
          ) : invalido ? (
            <span className="text-danger">Esse link não é de um vídeo. Use um link do YouTube, do Vimeo, do Google Drive ou de um arquivo .mp4.</span>
          ) : null}
        </p>
      </div>
      <div className="flex flex-col gap-2 rounded-[var(--radius)] border border-dashed border-border px-3.5 py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="mr-auto text-sm font-semibold text-text">Ou um vídeo do computador</p>
          <Button type="button" variant="secondary" size="sm" disabled={preparando || enviando} onClick={() => campoDeArquivo.current?.click()}>
            {preparando ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <HardDrive className="size-4" aria-hidden="true" />}
            {preparando ? "Preparando o vídeo…" : "Escolher arquivo"}
          </Button>
        </div>
        <p className="text-xs text-text-light">Como na retrospectiva: o vídeo não vai para o portal. Fica guardado neste navegador e toca neste computador; em outro, é preciso escolher de novo. Use MP4 ou WebM.</p>
        <input
          ref={campoDeArquivo}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/*"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            setPreparando(true);
            setErro(null);
            const problema = await onArquivo(f);
            setPreparando(false);
            if (problema) setErro(problema);
          }}
        />
      </div>
      <ul className="flex flex-col gap-1 rounded-[var(--radius)] bg-bg-inset/60 px-3.5 py-3 text-xs text-text-light">
        <li>
          <span className="font-semibold text-text">YouTube:</span> o vídeo precisa ser público ou não listado.
        </li>
        <li>
          <span className="font-semibold text-text">Google Drive:</span> compartilhe como “Qualquer pessoa com o link”.
        </li>
        <li>O vídeo toca na apresentação, com internet. No editor, no PDF e no PowerPoint aparece a capa.</li>
      </ul>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!link || enviando}>
          {enviando ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {enviando ? "Buscando o vídeo…" : rotulo}
        </Button>
      </div>
    </form>
  );
}
