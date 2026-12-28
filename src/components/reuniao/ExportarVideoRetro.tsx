"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, Film, Music, Pause, Play, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/cn";
import { duracaoLegivel, type ItemRetro, type NumerosDaRetro, type OpcoesRetro, type OrganizacaoRetro } from "@/lib/retrospectiva";
import type { MusicaRetro } from "@/lib/retrospectivaFotos";
import { nomeDoArquivo } from "@/lib/retroVideo/linhaDoTempo";
import { MAIS_TRILHAS_URL, SUGESTOES_DE_TRILHA } from "@/lib/retroVideo/trilha";
import { apagarTrilhaPadrao, guardarTrilhaPadrao, lerTrilhaPadrao, type TrilhaPadrao } from "@/lib/retroVideo/trilhaPadrao";
import { useTelaAcesa } from "@/lib/useTelaAcesa";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

type Escolha = "padrao" | "retro" | "outra" | "nenhum";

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

/** Ouvir uma música escolhida antes de gerar (um arquivo por vez). */
function useOuvir() {
  const [tocando, setTocando] = useState<string | null>(null);
  const atual = useRef<{ audio: HTMLAudioElement; url: string } | null>(null);
  const parar = () => {
    const a = atual.current;
    atual.current = null;
    if (a) {
      a.audio.pause();
      URL.revokeObjectURL(a.url);
    }
    setTocando(null);
  };
  const ouvir = (id: string, arquivo: Blob) => {
    const era = tocando;
    parar();
    if (era === id) return;
    const url = URL.createObjectURL(arquivo);
    const audio = new Audio(url);
    audio.onended = () => parar();
    void audio.play().catch(() => parar());
    atual.current = { audio, url };
    setTocando(id);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => parar, []);
  return { tocando, ouvir, parar };
}

function BotaoOuvir({ id, arquivo, previa }: { id: string; arquivo: Blob | null; previa: ReturnType<typeof useOuvir> }) {
  if (!arquivo) return null;
  const tocando = previa.tocando === id;
  return (
    <Button type="button" size="sm" variant="ghost" onClick={() => previa.ouvir(id, arquivo)} aria-label={tocando ? "Parar" : "Ouvir"}>
      {tocando ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
      {tocando ? "Parar" : "Ouvir"}
    </Button>
  );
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
 * Baixar a retrospectiva como MP4: a música (a trilha padrão do comitê,
 * guardada neste computador, vem marcada), a qualidade, e o vídeo é montado
 * aqui no computador.
 */
export function ExportarVideoRetro({
  aberto,
  onFechar,
  titulo,
  subtitulo,
  itens,
  opcoes,
  organizacao,
  numeros,
  musica,
}: {
  aberto: boolean;
  onFechar: () => void;
  titulo: string;
  subtitulo: string;
  itens: ItemRetro[];
  opcoes: OpcoesRetro;
  organizacao?: OrganizacaoRetro;
  numeros?: NumerosDaRetro | null;
  musica: MusicaRetro | null;
}) {
  const [escolha, setEscolha] = useState<Escolha | null>(musica ? "retro" : null);
  const [outra, setOutra] = useState<{ arquivo: File; duracao: number } | null>(null);
  // Trilha padrão guardada neste computador (undefined: ainda procurando).
  const [padrao, setPadrao] = useState<TrilhaPadrao | null | undefined>(undefined);
  const [guardarComoPadrao, setGuardarComoPadrao] = useState(true);
  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    void lerTrilhaPadrao().then((t) => vivo && setPadrao(t));
    return () => {
      vivo = false;
    };
  }, [aberto]);
  const [altura, setAltura] = useState<"1080" | "720">("1080");
  const [fase, setFase] = useState<Fase>({ tipo: "escolher" });
  const [duracao, setDuracao] = useState<number | null>(null);
  const cancelar = useRef<AbortController | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const previa = useOuvir();
  const gerando = fase.tipo === "gerando";
  useTelaAcesa(gerando);

  // O que vale: a escolha feita (se a opção existir) ou, sem escolha, a trilha padrão, a da retrospectiva ou nada.
  const existe = (e: Escolha | null) => (e === "padrao" ? !!padrao : e === "retro" ? !!musica : e === "outra" ? !!outra : e === "nenhum");
  const escolhaValida: Escolha = existe(escolha) ? escolha! : padrao ? "padrao" : musica ? "retro" : "nenhum";
  const duracaoMusica = escolhaValida === "padrao" ? (padrao?.duracao ?? null) : escolhaValida === "retro" ? (musica?.duracao ?? null) : escolhaValida === "outra" ? (outra?.duracao ?? null) : null;

  // A conta da duração importa o motor do vídeo: carrega só com o modal aberto.
  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    void import("@/lib/retroVideo/exportar").then(({ duracaoDoVideo }) => ativo && setDuracao(duracaoDoVideo(itens, opcoes, organizacao, duracaoMusica, numeros)));
    return () => {
      ativo = false;
    };
  }, [aberto, itens, opcoes, organizacao, duracaoMusica, numeros]);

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
    if (fase.tipo === "erro") setFase({ tipo: "escolher" });
    // Sem trilha padrão ainda (ou pedindo para trocar): guarda esta como padrão deste computador.
    if (guardarComoPadrao || !padrao) {
      const t = { arquivo: f, nome: f.name, duracao: d };
      await guardarTrilhaPadrao(t);
      setPadrao(t);
      setOutra(null);
      setEscolha("padrao");
      return;
    }
    setOutra({ arquivo: f, duracao: d });
    setEscolha("outra");
  }

  async function gerar() {
    previa.parar();
    const ctrl = new AbortController();
    cancelar.current = ctrl;
    setFase({ tipo: "gerando", etapa: "audio", fracao: 0, desde: Date.now(), restante: null });
    try {
      const { gerarVideoDaRetrospectiva } = await import("@/lib/retroVideo/exportar");
      const arquivo =
        escolhaValida === "padrao" && padrao
          ? padrao.arquivo
          : escolhaValida === "retro" && musica
            ? await fetch(musica.url).then((r) => r.blob())
            : escolhaValida === "outra" && outra
              ? outra.arquivo
              : null;
      const audio = arquivo ? ({ tipo: "arquivo", arquivo } as const) : ({ tipo: "nenhum" } as const);
      const blob = await gerarVideoDaRetrospectiva({
        titulo,
        subtitulo,
        itens,
        opcoes,
        organizacao,
        numeros,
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
            {padrao ? (
              <OpcaoDeAudio valor="padrao" escolha={escolhaValida} onEscolher={setEscolha} titulo="Trilha padrão" dica={`${padrao.nome} · ${duracaoLegivel(padrao.duracao)}`}>
                <BotaoOuvir id="padrao" arquivo={padrao.arquivo} previa={previa} />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label="Tirar a trilha padrão deste computador"
                  title="Tirar a trilha padrão"
                  onClick={() => {
                    previa.parar();
                    void apagarTrilhaPadrao().then(() => setPadrao(null));
                  }}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </OpcaoDeAudio>
            ) : padrao === null ? (
              <div className="rounded-[var(--radius)] border border-dashed border-border bg-bg-inset/40 p-3">
                <p className="text-sm font-medium text-text">Escolha a trilha padrão do vídeo</p>
                <p className="mt-0.5 text-xs text-text-light [text-wrap:pretty]">
                  Baixe uma música instrumental livre (dá para usar em vídeo sem pagar nem dar crédito) e escolha o arquivo aqui. O portal guarda neste computador e usa sempre.
                </p>
                <ul className="mt-2 flex flex-col gap-1">
                  {SUGESTOES_DE_TRILHA.map((t) => (
                    <li key={t.url}>
                      <a href={t.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                        {t.nome}
                        <span className="font-normal text-text-light">· {t.autor}</span>
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                  <li>
                    <a href={MAIS_TRILHAS_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-text-secondary hover:underline">
                      Ver mais trilhas de rock esportivo
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                  </li>
                </ul>
                <Button
                  type="button"
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    setGuardarComoPadrao(true);
                    entrada.current?.click();
                  }}
                >
                  <Upload className="size-4" aria-hidden="true" />
                  Escolher a música baixada
                </Button>
              </div>
            ) : null}
            {musica ? (
              <OpcaoDeAudio valor="retro" escolha={escolhaValida} onEscolher={setEscolha} titulo="A música da retrospectiva" dica={`${musica.nome} · ${duracaoLegivel(musica.duracao)}`} />
            ) : null}
            {padrao ? (
              <OpcaoDeAudio
                valor="outra"
                escolha={escolhaValida}
                onEscolher={() => (outra ? setEscolha("outra") : (setGuardarComoPadrao(false), entrada.current?.click()))}
                titulo="Outra música, só neste vídeo"
                dica={outra ? `${outra.arquivo.name} · ${duracaoLegivel(outra.duracao)}` : "MP3 ou M4A. Repete se for mais curta que o vídeo."}
              >
                <BotaoOuvir id="outra" arquivo={outra?.arquivo ?? null} previa={previa} />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setGuardarComoPadrao(false);
                    entrada.current?.click();
                  }}
                >
                  {outra ? <Music className="size-4" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
                  {outra ? "Trocar" : "Escolher"}
                </Button>
              </OpcaoDeAudio>
            ) : null}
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
            {padrao ? (
              <button
                type="button"
                className="self-start text-xs font-medium text-primary hover:underline"
                onClick={() => {
                  setGuardarComoPadrao(true);
                  entrada.current?.click();
                }}
              >
                Trocar a trilha padrão
              </button>
            ) : null}
            {escolhaValida !== "nenhum" && opcoes.ajustarMusica ? <p className="text-xs text-text-light">“Ajustar o tempo à música” está ligado: as fotos se ajustam para o vídeo durar o mesmo que ela.</p> : null}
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
