/**
 * Monta o MP4 da retrospectiva aqui no navegador: desenha quadro a quadro
 * (desenho.ts), codifica com o WebCodecs (mediabunny) e junta o áudio (trilha
 * padrão do comitê, música escolhida ou nada). Nada é enviado ao portal.
 * Bem mais rápido que tempo real num computador comum.
 */

import { ALL_FORMATS, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec, Input, Mp4OutputFormat, Output, QUALITY_HIGH, type InputVideoTrack, type WrappedCanvas } from "mediabunny";
import { montarCenas, type ItemRetro, type NumerosDaRetro, type OpcoesRetro, type OrganizacaoRetro } from "@/lib/retrospectiva";
import { A, desenharQuadro, L, type Recursos, type Textos } from "@/lib/retroVideo/desenho";
import { linhaDoTempo, QUADROS_POR_SEGUNDO, totalDeQuadros, trechoNoTempo, type LinhaDoTempo, type Trecho } from "@/lib/retroVideo/linhaDoTempo";
import { ajustarMusica } from "@/lib/retroVideo/trilha";

export type AudioDoVideo = { tipo: "arquivo"; arquivo: Blob } | { tipo: "nenhum" };
export type AlturaDoVideo = 1080 | 720;

export interface PedidoDeVideo {
  titulo: string;
  subtitulo: string;
  itens: ItemRetro[];
  opcoes: OpcoesRetro;
  organizacao?: OrganizacaoRetro;
  /** Totais do portal para a cena "em números" (a mesma do telão). */
  numeros?: NumerosDaRetro | null;
  audio: AudioDoVideo;
  altura: AlturaDoVideo;
  sinal?: AbortSignal;
  aoProgredir?: (p: { etapa: "audio" | "quadros" | "final"; fracao: number }) => void;
}

export class ErroDoVideo extends Error {
  constructor(
    readonly motivo: "navegador" | "musica" | "vazio",
    mensagem: string,
  ) {
    super(mensagem);
  }
}

/** O navegador consegue montar vídeo (WebCodecs)? Chrome, Edge e Safari recentes, sim. */
export const navegadorFazVideo = () => typeof window !== "undefined" && "VideoEncoder" in window && "OfflineAudioContext" in window;

/** Duração do vídeo antes de montar (para mostrar na tela). */
export function duracaoDoVideo(itens: readonly ItemRetro[], opcoes: OpcoesRetro, organizacao?: OrganizacaoRetro, duracaoMusica?: number | null, numeros?: NumerosDaRetro | null) {
  return linhaDoTempo(montarCenas(itens, { ...opcoes, repetir: false }, duracaoMusica, organizacao, numeros).cenas).total;
}

const proximaTarefa = () =>
  new Promise<void>((ok) => {
    // MessageChannel não é segurado como o setTimeout quando a aba fica em segundo plano.
    const c = new MessageChannel();
    c.port1.onmessage = () => ok();
    c.port2.postMessage(0);
  });

function abortar(sinal?: AbortSignal) {
  if (sinal?.aborted) throw new DOMException("Cancelado", "AbortError");
}

// ---------- fotos ----------

type Imagem = ImageBitmap | HTMLCanvasElement;

class Fotos {
  private imagens = new Map<string, Imagem>();
  private desfocadas = new Map<string, HTMLCanvasElement>();
  private carregando = new Map<string, Promise<void>>();

  imagem = (url: string) => this.imagens.get(url) ?? null;
  desfocada = (url: string) => this.desfocadas.get(url) ?? null;

  carregar(url: string): Promise<void> {
    if (this.imagens.has(url)) return Promise.resolve();
    const ja = this.carregando.get(url);
    if (ja) return ja;
    const p = fetch(url)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
      .then((bmp) => {
        this.imagens.set(url, bmp);
        // Fundo desfocado: a foto bem pequena (ampliada, fica macia), com um desfoque leve.
        const c = document.createElement("canvas");
        c.width = 160;
        c.height = 90;
        const ctx = c.getContext("2d")!;
        if ("filter" in ctx) ctx.filter = "blur(3px) saturate(1.2)";
        const f = Math.max(160 / bmp.width, 90 / bmp.height);
        ctx.drawImage(bmp, (160 - bmp.width * f) / 2, (90 - bmp.height * f) / 2, bmp.width * f, bmp.height * f);
        this.desfocadas.set(url, c);
      })
      .catch(() => undefined)
      .finally(() => this.carregando.delete(url));
    this.carregando.set(url, p);
    return p;
  }

  /** Solta da memória o que não vai mais aparecer. */
  manterSo(urls: Set<string>) {
    if (this.imagens.size < 60) return;
    for (const [url, img] of this.imagens) {
      if (urls.has(url)) continue;
      if ("close" in img) img.close();
      this.imagens.delete(url);
      this.desfocadas.delete(url);
    }
  }
}

function urlsDoTrecho(t: Trecho, textos: Textos): string[] {
  if (t.tipo === "abertura") return textos.fotos.slice(0, 8).map((f) => f.url);
  if (t.tipo === "encerramento") return textos.fotos.slice(0, 18).map((f) => f.url);
  const c = t.cena;
  if (c.tipo === "foto") return [c.item.url];
  if (c.tipo === "video") return [];
  if (c.tipo === "capitulo" || c.tipo === "numeros") return c.fotos.map((f) => f.url);
  return c.itens.map((i) => i.url);
}

// ---------- vídeos dentro da retrospectiva ----------

/** Lê os quadros de um vídeo em ordem, no tamanho certo; guarda o último numa tela própria. */
class Clipe {
  readonly tela = document.createElement("canvas");
  private gerador: AsyncGenerator<WrappedCanvas | null, void, unknown> | null = null;
  private input: Input | null = null;
  private elemento: HTMLVideoElement | null = null;
  private inicio = 0;
  temQuadro = false;

  private constructor(readonly item: ItemRetro) {}

  static async abrir(item: ItemRetro, duracao: number): Promise<Clipe> {
    const c = new Clipe(item);
    try {
      const blob = await fetch(item.url).then((r) => r.blob());
      c.input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });
      const faixa: InputVideoTrack | null = await c.input.getPrimaryVideoTrack();
      if (!faixa || !(await faixa.canDecode())) throw new Error("sem decodificador");
      c.inicio = await faixa.getFirstTimestamp();
      const largura = Math.min(L, faixa.displayWidth);
      const sink = new CanvasSink(faixa, { width: largura, poolSize: 2 });
      const n = Math.ceil(duracao * QUADROS_POR_SEGUNDO) + 2;
      const tempos = Array.from({ length: n }, (_, k) => c.inicio + k / QUADROS_POR_SEGUNDO);
      c.gerador = sink.canvasesAtTimestamps(tempos);
    } catch {
      // Reserva: o próprio elemento de vídeo, pulando quadro a quadro (mais lento).
      c.input?.dispose();
      c.input = null;
      c.gerador = null;
      const v = document.createElement("video");
      v.muted = true;
      v.preload = "auto";
      v.src = item.url;
      await new Promise<void>((ok) => {
        v.onloadeddata = () => ok();
        v.onerror = () => ok();
        window.setTimeout(ok, 8000);
      });
      c.elemento = v;
    }
    return c;
  }

  private copiar(fonte: CanvasImageSource, w: number, h: number) {
    if (!w || !h) return;
    if (this.tela.width !== w || this.tela.height !== h) {
      this.tela.width = w;
      this.tela.height = h;
    }
    this.tela.getContext("2d")!.drawImage(fonte, 0, 0, w, h);
    this.temQuadro = true;
  }

  /** Avança para o próximo quadro (chamado uma vez por quadro do vídeo final). */
  async avancar(tLocal: number) {
    if (this.gerador) {
      const r = await this.gerador.next().catch(() => ({ done: true as const, value: undefined }));
      if (!r.done && r.value) this.copiar(r.value.canvas, r.value.canvas.width, r.value.canvas.height);
      return;
    }
    const v = this.elemento;
    if (!v || !v.videoWidth) return;
    const alvo = Math.min(tLocal, Math.max(0, v.duration - 0.05));
    if (Math.abs(v.currentTime - alvo) > 0.001) {
      await new Promise<void>((ok) => {
        const fim = window.setTimeout(ok, 1500);
        v.onseeked = () => {
          window.clearTimeout(fim);
          ok();
        };
        v.currentTime = alvo;
      });
    }
    const f = Math.min(1, L / v.videoWidth);
    this.copiar(v, Math.round(v.videoWidth * f), Math.round(v.videoHeight * f));
  }

  fechar() {
    void this.gerador?.return(undefined).catch(() => undefined);
    this.input?.dispose();
    if (this.elemento) {
      this.elemento.removeAttribute("src");
      this.elemento.load();
    }
  }
}

// ---------- áudio ----------

async function decodificar(arquivo: Blob) {
  const ctx = new OfflineAudioContext(2, 1, 44100);
  try {
    return await ctx.decodeAudioData(await arquivo.arrayBuffer());
  } catch {
    throw new ErroDoVideo("musica", "O navegador não conseguiu abrir essa música. Use MP3 ou M4A.");
  }
}

// ---------- montagem ----------

export async function gerarVideoDaRetrospectiva(p: PedidoDeVideo): Promise<Blob> {
  if (!navegadorFazVideo()) throw new ErroDoVideo("navegador", "Este navegador não monta vídeo. Use o Chrome ou o Edge atualizados.");
  const { sinal, aoProgredir } = p;
  const escala = p.altura / A;
  const largura = Math.round(L * escala);
  const altura = p.altura;

  const codecVideo = await getFirstEncodableVideoCodec(["avc", "vp9", "av1", "hevc"], { width: largura, height: altura });
  if (!codecVideo) throw new ErroDoVideo("navegador", "Este navegador não consegue gerar MP4. Use o Chrome ou o Edge atualizados.");

  // 1. Música (define o tempo das fotos, se "ajustar à música" estiver ligado).
  aoProgredir?.({ etapa: "audio", fracao: 0 });
  const musica = p.audio.tipo === "arquivo" ? await decodificar(p.audio.arquivo) : null;
  const opcoes: OpcoesRetro = { ...p.opcoes, repetir: false };
  const { cenas } = montarCenas(p.itens, opcoes, musica && opcoes.ajustarMusica ? musica.duration : null, p.organizacao, p.numeros);
  if (!cenas.some((c) => c.tipo !== "encerramento")) throw new ErroDoVideo("vazio", "Escolha a pasta de fotos antes de gerar o vídeo.");
  const linha: LinhaDoTempo = linhaDoTempo(cenas);
  abortar(sinal);
  const audio = musica ? await ajustarMusica(musica, linha.total) : null;
  abortar(sinal);
  const codecAudio = audio ? await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: audio.numberOfChannels, sampleRate: audio.sampleRate }) : null;
  aoProgredir?.({ etapa: "audio", fracao: 1 });

  // 2. Telas de desenho e recursos.
  await Promise.all([900, 800, 700, 600].map((peso) => document.fonts.load(`${peso} 40px Barlow`).catch(() => undefined)));
  const tela = document.createElement("canvas");
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext("2d", { alpha: false })!;
  const telaCamada = document.createElement("canvas");
  telaCamada.width = largura;
  telaCamada.height = altura;
  const camada = telaCamada.getContext("2d")!;
  for (const c of [ctx, camada]) {
    c.setTransform(escala, 0, 0, escala, 0, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
  }
  const logo = await fetch("/logos/logo-comite-branca-trim.png")
    .then((r) => r.blob())
    .then((b) => createImageBitmap(b))
    .catch(() => null);
  const fotos = new Fotos();
  const clipes = new Map<number, Clipe>();
  const textos: Textos = { titulo: p.titulo.trim(), subtitulo: p.subtitulo.trim(), fotos: p.itens.filter((i) => !i.oculta && i.tipo === "foto") };
  const recursos: Recursos = {
    imagem: fotos.imagem,
    desfocada: fotos.desfocada,
    quadroDoVideo: (item) => {
      for (const c of clipes.values()) if (c.item.id === item.id && c.temQuadro) return c.tela;
      return null;
    },
    logo,
  };

  // 3. Saída MP4.
  const saida = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const fonteVideo = new CanvasSource(tela, { codec: codecVideo, quality: QUALITY_HIGH, keyFrameInterval: 2 });
  saida.addVideoTrack(fonteVideo, { frameRate: QUADROS_POR_SEGUNDO });
  const fonteAudio = audio && codecAudio ? new AudioBufferSource({ codec: codecAudio, quality: QUALITY_HIGH }) : null;
  if (fonteAudio) saida.addAudioTrack(fonteAudio);
  await saida.start();

  try {
    if (fonteAudio && audio) await fonteAudio.add(audio);
    fonteAudio?.close();

    const quadros = totalDeQuadros(linha.total);
    const indiceDe = (t: Trecho) => linha.trechos.indexOf(t);
    let ultimoAtual = -1;
    for (let q = 0; q < quadros; q++) {
      abortar(sinal);
      const t = q / QUADROS_POR_SEGUNDO;
      const { atual, anterior } = trechoNoTempo(linha, t);
      const ia = indiceDe(atual);
      const visiveis = anterior ? [anterior, atual] : [atual];

      // Fotos da cena atual (e da que sai), e já pede as das próximas.
      await Promise.all(visiveis.flatMap((v) => urlsDoTrecho(v, textos).map((u) => fotos.carregar(u))));
      if (ia !== ultimoAtual) {
        ultimoAtual = ia;
        const proximos = linha.trechos.slice(ia + 1, ia + 3);
        proximos.forEach((v) => urlsDoTrecho(v, textos).forEach((u) => void fotos.carregar(u)));
        const manter = new Set([...visiveis, ...proximos].flatMap((v) => urlsDoTrecho(v, textos)));
        fotos.manterSo(manter);
        // Fecha os vídeos que já saíram.
        for (const [i, c] of clipes) {
          if (i < ia - 1) {
            c.fechar();
            clipes.delete(i);
          }
        }
      }
      // Vídeos: o da cena atual avança um quadro; o que sai fica no último.
      if (atual.tipo === "cena" && atual.cena.tipo === "video") {
        let c = clipes.get(ia);
        if (!c) {
          c = await Clipe.abrir(atual.cena.item, atual.cena.duracao);
          clipes.set(ia, c);
        }
        await c.avancar(t - atual.inicio);
      }

      desenharQuadro(ctx, camada, recursos, textos, linha, t);
      await fonteVideo.add(t, 1 / QUADROS_POR_SEGUNDO);
      if (q % 10 === 0) {
        aoProgredir?.({ etapa: "quadros", fracao: q / quadros });
        await proximaTarefa();
      }
    }
    fonteVideo.close();
    aoProgredir?.({ etapa: "final", fracao: 1 });
    await saida.finalize();
  } catch (e) {
    await saida.cancel().catch(() => undefined);
    throw e;
  } finally {
    clipes.forEach((c) => c.fechar());
  }
  const buffer = saida.target.buffer;
  if (!buffer) throw new Error("vídeo vazio");
  return new Blob([buffer], { type: "video/mp4" });
}
