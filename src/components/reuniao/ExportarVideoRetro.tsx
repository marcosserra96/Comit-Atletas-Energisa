"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Film, Music, Pause, Play, Upload } from "lucide-react";
import { cn } from "@/lib/cn";
import { duracaoLegivel, type ItemRetro, type OpcoesRetro, type OrganizacaoRetro } from "@/lib/retrospectiva";
import type { MusicaRetro } from "@/lib/retrospectivaFotos";
import { nomeDoArquivo } from "@/lib/retroVideo/linhaDoTempo";
import { ESTILOS_TRILHA, renderizarTrilha, type EstiloTrilha } from "@/lib/retroVideo/trilha";
import { useTelaAcesa } from "@/lib/useTelaAcesa";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

type Escolha = EstiloTrilha | "retro" | "outra" | "nenhum";

type Fase =
  | { tipo: "escolher" }
  /** `restante`: segundos que faltam (estimativa, depois de uns quadros). */
  | { tipo: "gerando"; etapa: "audio" | "quadros" | "final"; fracao: number; desde: number; restante: number | null }
  | { tipo: "pronto"; url: string; tamanho: number; nome: string }
  | { tipo: "erro"; mensagem: string };

function baixar(url: string, nome: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
}

const megas = (bytes: number) => `${Math.max(1, Math.round(bytes / 1_048_576))} MB`;

/** Um trecho da trilha para ouvir antes de escolher (feito uma vez por estilo). */
const amostras = new Map<EstiloTrilha, Promise<AudioBuffer>>();
function amostra(estilo: EstiloTrilha) {
  // Introdução e o começo do refrão.
  if (!amostras.has(estilo)) amostras.set(estilo, renderizarTrilha(estilo, estilo === "animada" ? 36 : 48));
  return amostras.get(estilo)!;
}

function useOuvir() {
  const [tocando, setTocando] = useState<EstiloTrilha | null>(null);
  const [carregando, setCarregando] = useState<EstiloTrilha | null>(null);
  const atual = useRef<{ ctx: AudioContext; fonte: AudioBufferSourceNode } | null>(null);
  const parar = () => {
    const a = atual.current;
    atual.current = null;
    if (a) {
      a.fonte.onended = null;
      try {
        a.fonte.stop();
      } catch {
        /* já parou */
      }
      void a.ctx.close();
    }
    setTocando(null);
  };
  const ouvir = async (estilo: EstiloTrilha) => {
    const era = tocando;
    parar();
    if (era === estilo) return;
    setCarregando(estilo);
    try {
      const buffer = await amostra(estilo);
      const ctx = new AudioContext();
      const fonte = ctx.createBufferSource();
      fonte.buffer = buffer;
      fonte.connect(ctx.destination);
      fonte.onended = () => parar();
      fonte.start();
      atual.current = { ctx, fonte };
      setTocando(estilo);
    } finally {
      setCarregando(null);
    }
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => parar, []);
  return { tocando, carregando, ouvir, parar };
}

function OpcaoDeAudio({ valor, escolha, onEscolher, titulo, dica, children }: { valor: Escolha; escolha: Escolha; onEscolher: (e: Escolha) => void; titulo: string; dica?: string; children?: React.ReactNode }) {
  const marcada = valor === escolha;
  return (
    <div className={cn("flex items-center gap-3 rounded-[var(--radius)] border p-3 transition-colors", marcada ? "border-primary bg-primary/5" : "border-border hover:bg-bg-inset/60")}>
      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
        <input type="radio" name="audio-do-video" checked={marcada} onChange={() => onEscolher(valor)} className="mt-1 size-4 shrink-0 accent-[var(--color-primary)]" />
        <span className="min-w-0">
          <span className="block text-sm font-medium text-text">{titulo}</span>
          {dica ? <span className="block truncate text-xs text-text-light">{dica}</span> : null}
        </span>
      </label>
      {children}
    </div>
  );
}

/**
 * Baixar a retrospectiva como MP4: escolhe a música (a trilha do portal já vem
 * marcada), a qualidade, e o vídeo é montado aqui no computador.
 */
export function ExportarVideoRetro({
  aberto,
  onFechar,
  titulo,
  subtitulo,
  itens,
  opcoes,
  organizacao,
  musica,
}: {
  aberto: boolean;
  onFechar: () => void;
  titulo: string;
  subtitulo: string;
  itens: ItemRetro[];
  opcoes: OpcoesRetro;
  organizacao?: OrganizacaoRetro;
  musica: MusicaRetro | null;
}) {
  const [escolha, setEscolha] = useState<Escolha>(musica ? "retro" : "animada");
  const [outra, setOutra] = useState<{ arquivo: File; duracao: number } | null>(null);
  const [altura, setAltura] = useState<"1080" | "720">("1080");
  const [fase, setFase] = useState<Fase>({ tipo: "escolher" });
  const [duracao, setDuracao] = useState<number | null>(null);
  const cancelar = useRef<AbortController | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const previa = useOuvir();
  const gerando = fase.tipo === "gerando";
  useTelaAcesa(gerando);

  // Sem música da retrospectiva, a opção some: volta para a trilha do portal.
  const escolhaValida: Escolha = escolha === "retro" && !musica ? "animada" : escolha === "outra" && !outra ? "animada" : escolha;
  const duracaoMusica = escolhaValida === "retro" ? (musica?.duracao ?? null) : escolhaValida === "outra" ? (outra?.duracao ?? null) : null;

  // A conta da duração importa o motor do vídeo: carrega só com o modal aberto.
  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    void import("@/lib/retroVideo/exportar").then(({ duracaoDoVideo }) => ativo && setDuracao(duracaoDoVideo(itens, opcoes, organizacao, duracaoMusica)));
    return () => {
      ativo = false;
    };
  }, [aberto, itens, opcoes, organizacao, duracaoMusica]);

  const fecharTudo = () => {
    cancelar.current?.abort();
    previa.parar();
    if (fase.tipo === "pronto") URL.revokeObjectURL(fase.url);
    setFase({ tipo: "escolher" });
    onFechar();
  };

  async function escolherOutra(f: File | undefined) {
    if (!f) return;
    const url = URL.createObjectURL(f);
    const d = await new Promise<number | null>((ok) => {
      const a = new Audio();
      a.preload = "metadata";
      a.onloadedmetadata = () => ok(Number.isFinite(a.duration) ? a.duration : 0);
      a.onerror = () => ok(null);
      a.src = url;
    });
    URL.revokeObjectURL(url);
    if (d == null) {
      setFase({ tipo: "erro", mensagem: "O navegador não conseguiu abrir essa música. Use MP3 ou M4A." });
      return;
    }
    setOutra({ arquivo: f, duracao: d });
    setEscolha("outra");
    if (fase.tipo === "erro") setFase({ tipo: "escolher" });
  }

  async function gerar() {
    previa.parar();
    const ctrl = new AbortController();
    cancelar.current = ctrl;
    setFase({ tipo: "gerando", etapa: "audio", fracao: 0, desde: Date.now(), restante: null });
    try {
      const { gerarVideoDaRetrospectiva } = await import("@/lib/retroVideo/exportar");
      const audio =
        escolhaValida === "nenhum"
          ? ({ tipo: "nenhum" } as const)
          : escolhaValida === "retro" && musica
            ? ({ tipo: "arquivo", arquivo: await fetch(musica.url).then((r) => r.blob()) } as const)
            : escolhaValida === "outra" && outra
              ? ({ tipo: "arquivo", arquivo: outra.arquivo } as const)
              : ({ tipo: "trilha", estilo: escolhaValida as EstiloTrilha } as const);
      const blob = await gerarVideoDaRetrospectiva({
        titulo,
        subtitulo,
        itens,
        opcoes,
        organizacao,
        audio,
        altura: altura === "720" ? 720 : 1080,
        sinal: ctrl.signal,
        aoProgredir: ({ etapa, fracao }) =>
          setFase((f) => {
            if (f.tipo !== "gerando") return f;
            const passou = (Date.now() - f.desde) / 1000;
            return { ...f, etapa, fracao, restante: etapa === "quadros" && fracao > 0.04 ? (passou / fracao) * (1 - fracao) : null };
          }),
      });
      const url = URL.createObjectURL(blob);
      const nome = nomeDoArquivo(titulo || "Retrospectiva");
      setFase({ tipo: "pronto", url, tamanho: blob.size, nome });
      // Já começa a baixar; o botão fica para baixar de novo.
      baixar(url, nome);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") setFase({ tipo: "escolher" });
      else setFase({ tipo: "erro", mensagem: e instanceof Error && "motivo" in e ? e.message : "Não deu para montar o vídeo. Tente de novo; se continuar, escolha HD (720p)." });
    } finally {
      cancelar.current = null;
    }
  }

  const progressoTotal = fase.tipo === "gerando" ? (fase.etapa === "audio" ? 0.03 * fase.fracao : fase.etapa === "final" ? 0.99 : 0.03 + 0.95 * fase.fracao) : 0;

  return (
    <Modal
      open={aberto}
      onClose={gerando ? () => undefined : fecharTudo}
      title="Baixar a retrospectiva em vídeo"
      description="O vídeo é montado aqui no computador, com as mesmas fotos, montagens e frases do telão. Nada é enviado ao portal."
      size="md"
      mobileSheet
      footer={
        fase.tipo === "gerando" ? (
          <Button variant="secondary" onClick={() => cancelar.current?.abort()}>
            Cancelar
          </Button>
        ) : fase.tipo === "pronto" ? (
          <div className="flex w-full flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setFase({ tipo: "escolher" })}>
              Gerar outro
            </Button>
            <Button onClick={() => baixar(fase.url, fase.nome)}>
              <Download className="size-4" aria-hidden="true" />
              Baixar o vídeo
            </Button>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between gap-3">
            <span className="text-sm text-text-secondary">{duracao != null ? `MP4 · cerca de ${duracaoLegivel(duracao)}` : ""}</span>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={fecharTudo}>
                Fechar
              </Button>
              <Button onClick={() => void gerar()} disabled={!itens.length}>
                <Film className="size-4" aria-hidden="true" />
                Gerar vídeo
              </Button>
            </div>
          </div>
        )
      }
    >
      {fase.tipo === "gerando" ? (
        <div className="flex flex-col gap-3 py-2" role="status" aria-live="polite">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-medium text-text">{fase.etapa === "audio" ? "Preparando a música…" : fase.etapa === "final" ? "Fechando o arquivo…" : "Montando o vídeo…"}</span>
            <span className="text-sm tabular-nums text-text-secondary">{Math.round(progressoTotal * 100)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-border">
            <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${progressoTotal * 100}%` }} />
          </div>
          <p className="text-xs text-text-light [text-wrap:pretty]">
            {fase.restante != null ? `Falta mais ou menos ${duracaoLegivel(Math.max(5, fase.restante))}. ` : ""}
            Deixe esta aba aberta; dá para usar outros programas enquanto isso.
          </p>
        </div>
      ) : fase.tipo === "pronto" ? (
        <div className="flex items-center gap-3 rounded-[var(--radius)] bg-bg-inset/60 p-4">
          <Film className="size-6 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-text">Vídeo pronto</p>
            <p className="break-all text-xs text-text-secondary">
              {fase.nome} · {megas(fase.tamanho)}
            </p>
            <p className="mt-0.5 text-xs text-text-light">O download já começou. Se não começar, use o botão abaixo.</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {fase.tipo === "erro" ? <InlineAlert tone="danger">{fase.mensagem}</InlineAlert> : null}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-text">Música</legend>
            {(Object.keys(ESTILOS_TRILHA) as EstiloTrilha[]).map((e) => (
              <OpcaoDeAudio key={e} valor={e} escolha={escolhaValida} onEscolher={setEscolha} titulo={`Trilha do portal: ${ESTILOS_TRILHA[e].nome}`} dica={ESTILOS_TRILHA[e].dica}>
                <Button type="button" size="sm" variant="ghost" onClick={() => void previa.ouvir(e)} loading={previa.carregando === e} aria-label={previa.tocando === e ? `Parar a trilha ${ESTILOS_TRILHA[e].nome}` : `Ouvir a trilha ${ESTILOS_TRILHA[e].nome}`}>
                  {previa.carregando === e ? null : previa.tocando === e ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
                  {previa.tocando === e ? "Parar" : "Ouvir"}
                </Button>
              </OpcaoDeAudio>
            ))}
            {musica ? <OpcaoDeAudio valor="retro" escolha={escolhaValida} onEscolher={setEscolha} titulo="A música da retrospectiva" dica={`${musica.nome} · ${duracaoLegivel(musica.duracao)}`} /> : null}
            <OpcaoDeAudio valor="outra" escolha={escolhaValida} onEscolher={() => (outra ? setEscolha("outra") : entrada.current?.click())} titulo="Outra música do computador" dica={outra ? `${outra.arquivo.name} · ${duracaoLegivel(outra.duracao)}` : "MP3 ou M4A. Repete se for mais curta que o vídeo."}>
              <Button type="button" size="sm" variant="ghost" onClick={() => entrada.current?.click()}>
                {outra ? <Music className="size-4" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
                {outra ? "Trocar" : "Escolher"}
              </Button>
            </OpcaoDeAudio>
            <OpcaoDeAudio valor="nenhum" escolha={escolhaValida} onEscolher={setEscolha} titulo="Sem música" />
            <input
              ref={entrada}
              type="file"
              accept="audio/*"
              className="sr-only"
              aria-label="Escolher outra música"
              onChange={(e) => {
                void escolherOutra(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {(escolhaValida === "retro" || escolhaValida === "outra") && opcoes.ajustarMusica ? <p className="text-xs text-text-light">“Ajustar o tempo à música” está ligado: as fotos se ajustam para o vídeo durar o mesmo que ela.</p> : null}
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-text">Qualidade</span>
            <SegmentedControl
              value={altura}
              onChange={(v) => setAltura(v as "1080" | "720")}
              className="w-full [&>button]:flex-1"
              options={[
                { value: "1080", label: "Full HD (1080p)" },
                { value: "720", label: "HD (720p), arquivo menor" },
              ]}
            />
          </div>
        </div>
      )}
    </Modal>
  );
}
