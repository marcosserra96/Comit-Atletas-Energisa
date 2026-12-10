import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { enderecosDaCapa, lerLinkDeVideo } from "@/lib/videoNoSlide";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Até este tamanho a capa vira imagem da reunião (o mesmo limite das imagens do slide). */
const MAXIMO = 800_000;

async function baixar(url: string, aceita: RegExp): Promise<{ tipo: string; dados: ArrayBuffer } | null> {
  const r = await fetch(url, { signal: AbortSignal.timeout(6000), redirect: "follow" }).catch(() => null);
  if (!r?.ok) return null;
  const tipo = (r.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!aceita.test(tipo)) return null;
  const dados = await r.arrayBuffer();
  return dados.byteLength > 0 && dados.byteLength <= MAXIMO ? { tipo, dados } : null;
}

/**
 * Título e capa de um vídeo do YouTube ou do Vimeo, buscados aqui no servidor
 * (no navegador esses sites bloqueiam). A capa volta como data URL, para virar
 * imagem da reunião e sair igual no editor, no PDF e no PowerPoint.
 */
export async function POST(request: Request) {
  try {
    await authenticatedPermissionRequest(request, "informativo");
    const corpo = (await request.json().catch(() => ({}))) as { url?: unknown };
    const link = typeof corpo.url === "string" ? lerLinkDeVideo(corpo.url) : null;
    if (!link) throw new ApiAuthError("Esse link não é de um vídeo que dá para tocar.", 400);
    const { oembed, capa } = enderecosDaCapa(link);
    let titulo = "";
    let capaUrl = capa;
    if (oembed) {
      const r = await fetch(oembed, { signal: AbortSignal.timeout(6000) }).catch(() => null);
      if (r?.ok) {
        const d = (await r.json().catch(() => ({}))) as { title?: unknown; thumbnail_url?: unknown };
        if (typeof d.title === "string") titulo = d.title.slice(0, 140);
        if (!capaUrl && typeof d.thumbnail_url === "string" && d.thumbnail_url.startsWith("https://")) capaUrl = d.thumbnail_url;
      } else if (r && (r.status === 401 || r.status === 403 || r.status === 404) && link.fonte === "youtube") {
        // Vídeo privado ou apagado: o player também não vai tocar.
        throw new ApiAuthError("Esse vídeo do YouTube é privado ou não existe mais. Use um vídeo público ou não listado.", 422);
      }
    }
    let imagem: string | null = null;
    // YouTube: a capa grande (1280×720) quando existe; senão a média.
    const candidatas = link.fonte === "youtube" ? [`https://i.ytimg.com/vi/${link.videoId}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${link.videoId}/sddefault.jpg`, capaUrl] : [capaUrl];
    for (const c of candidatas) {
      if (!c) continue;
      const b = await baixar(c, /^image\/(jpeg|png|webp)$/);
      if (b) {
        imagem = `data:${b.tipo};base64,${Buffer.from(b.dados).toString("base64")}`;
        break;
      }
    }
    return Response.json({ titulo, imagem });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível buscar a capa do vídeo.");
  }
}
