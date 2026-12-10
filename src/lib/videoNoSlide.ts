/**
 * Vídeo no slide: um link (YouTube, Vimeo, Google Drive ou arquivo de vídeo
 * na internet) vira o player na apresentação. No editor, nas miniaturas, no
 * PDF e no PowerPoint aparece a capa com o botão de play.
 */

/** "local": arquivo escolhido no computador, guardado só no navegador dele (nunca vai ao portal). */
export type FonteDeVideo = "youtube" | "vimeo" | "drive" | "arquivo" | "local";

export interface LinkDeVideo {
  fonte: FonteDeVideo;
  /** Id do vídeo (YouTube, Vimeo, Drive) ou o endereço do arquivo. */
  videoId: string;
  /** Vimeo não listado: o código depois do id. */
  hash?: string;
  /** Começar em (segundos), quando o link já diz (?t=90). */
  inicio: number;
}

export const NOME_DA_FONTE: Record<FonteDeVideo, string> = { youtube: "YouTube", vimeo: "Vimeo", drive: "Google Drive", arquivo: "Vídeo", local: "Vídeo do computador" };

/** Endereço guardado no slide para um vídeo do computador. */
export const enderecoLocal = (id: string) => `local:${id}`;

/** "1h2m3s", "90s", "90" → segundos. */
export function lerTempo(t: string | null | undefined): number {
  if (!t) return 0;
  const s = t.trim();
  if (/^\d+$/.test(s)) return Number(s);
  const m = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (!m || !s) return 0;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

const ID_YOUTUBE = /^[\w-]{11}$/;

/** Entende o link colado (null se não é um vídeo que dá para tocar). */
export function lerLinkDeVideo(texto: string): LinkDeVideo | null {
  const local = texto.trim().match(/^local:(vl-[a-z0-9]{6,30})$/);
  if (local) return { fonte: "local", videoId: local[1], inicio: 0 };
  let url: URL;
  try {
    url = new URL(texto.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const partes = url.pathname.split("/").filter(Boolean);
  const inicio = lerTempo(url.searchParams.get("t") ?? url.searchParams.get("start") ?? url.hash.match(/t=([\dhms]+)/)?.[1]);

  if (host === "youtu.be" && partes[0] && ID_YOUTUBE.test(partes[0])) return { fonte: "youtube", videoId: partes[0], inicio };
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const v = url.searchParams.get("v");
    if (v && ID_YOUTUBE.test(v)) return { fonte: "youtube", videoId: v, inicio };
    if (["shorts", "embed", "live", "v"].includes(partes[0]) && partes[1] && ID_YOUTUBE.test(partes[1])) return { fonte: "youtube", videoId: partes[1], inicio };
    return null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const i = partes.findIndex((p) => /^\d{5,12}$/.test(p));
    if (i < 0) return null;
    const hash = url.searchParams.get("h") ?? (partes[i + 1] && /^[\da-f]{6,20}$/i.test(partes[i + 1]) ? partes[i + 1] : undefined);
    return { fonte: "vimeo", videoId: partes[i], ...(hash ? { hash } : {}), inicio };
  }
  if (host === "drive.google.com") {
    const id = (partes[0] === "file" && partes[1] === "d" ? partes[2] : null) ?? url.searchParams.get("id");
    return id && /^[\w-]{10,100}$/.test(id) ? { fonte: "drive", videoId: id, inicio: 0 } : null;
  }
  if (/\.(mp4|webm|ogv|ogg|mov|m4v)$/i.test(url.pathname) && url.protocol === "https:") return { fonte: "arquivo", videoId: url.toString(), inicio };
  return null;
}

/** Endereço do player para pôr no iframe (ou no <video>, para arquivo). */
export function enderecoDoPlayer(v: LinkDeVideo, opcoes: { autoplay: boolean; mudo: boolean }): string {
  const { autoplay, mudo } = opcoes;
  switch (v.fonte) {
    case "youtube": {
      const q = new URLSearchParams({ rel: "0", modestbranding: "1", playsinline: "1", ...(v.inicio ? { start: String(v.inicio) } : {}), ...(autoplay ? { autoplay: "1" } : {}), ...(mudo ? { mute: "1" } : {}) });
      return `https://www.youtube-nocookie.com/embed/${v.videoId}?${q}`;
    }
    case "vimeo": {
      const q = new URLSearchParams({ dnt: "1", ...(v.hash ? { h: v.hash } : {}), ...(autoplay ? { autoplay: "1" } : {}), ...(mudo ? { muted: "1" } : {}) });
      return `https://player.vimeo.com/video/${v.videoId}?${q}${v.inicio ? `#t=${v.inicio}s` : ""}`;
    }
    case "drive":
      return `https://drive.google.com/file/d/${v.videoId}/preview`;
    case "arquivo":
      return `${v.videoId}${v.inicio ? `#t=${v.inicio}` : ""}`;
    case "local":
      return "";
  }
}

/** Link para abrir o vídeo no site (PowerPoint e PDF levam a pessoa até ele). */
export function linkParaAbrir(v: LinkDeVideo): string {
  switch (v.fonte) {
    case "youtube":
      return `https://www.youtube.com/watch?v=${v.videoId}${v.inicio ? `&t=${v.inicio}s` : ""}`;
    case "vimeo":
      return `https://vimeo.com/${v.videoId}${v.hash ? `/${v.hash}` : ""}`;
    case "drive":
      return `https://drive.google.com/file/d/${v.videoId}/view`;
    case "arquivo":
      return v.videoId;
    case "local":
      return "";
  }
}

/** Onde buscar a capa e o título (o servidor busca: no navegador o YouTube e o Vimeo bloqueiam). */
export function enderecosDaCapa(v: LinkDeVideo): { oembed: string | null; capa: string | null } {
  if (v.fonte === "youtube") return { oembed: `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(linkParaAbrir(v))}`, capa: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg` };
  if (v.fonte === "vimeo") return { oembed: `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(linkParaAbrir(v))}`, capa: null };
  return { oembed: null, capa: null };
}
