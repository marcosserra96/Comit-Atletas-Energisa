import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { chamarFerramentaDoClaude, MODELOS_PADRAO } from "@/lib/server/claude";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Reescrever um texto do slide com a IA: encurtar para caber, corrigir o
 * português ou deixar mais direto. Devolve até três versões para a pessoa
 * escolher; nada muda no slide sem o clique dela.
 */
const POR_HORA = 60;
const pedidos = new Map<string, number[]>();
const ACOES = ["encurtar", "corrigir", "direto"] as const;
type Acao = (typeof ACOES)[number];

const REGRAS = `Você revisa textos curtos de slides de uma reunião de resultados de um programa de atletas (corrida e bike) de uma empresa, em português do Brasil.
Responda só chamando a ferramenta propor_textos, com 2 ou 3 versões diferentes entre si.
Regras para todas as versões:
- Português do Brasil, claro, tom positivo e respeitoso, sem gírias nem emojis.
- Não invente fatos, números, nomes, datas ou lugares. Mantenha os que estão no texto.
- Mantenha as marcas de formatação: **palavra** (negrito) e ==palavra== (destaque) continuam em volta das mesmas palavras, se elas ficarem.
- Mantenha quebras de linha só se forem uma lista ou se ajudarem a leitura.
- Texto de slide: frases curtas, sem ponto final em títulos.`;

const PEDIDO: Record<Acao, string> = {
  encurtar: "Encurte o texto para caber no slide, sem perder a ideia principal.",
  corrigir: "Corrija ortografia, acentos, pontuação e concordância. Mude o mínimo possível; a primeira versão deve ser só a correção.",
  direto: "Deixe o texto mais direto e fácil de ler de longe, num telão.",
};

const FERRAMENTA = {
  name: "propor_textos",
  description: "Versões do texto, da melhor para a menos boa.",
  input_schema: {
    type: "object",
    properties: { versoes: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 3 } },
    required: ["versoes"],
  },
};

/** POST { texto, acao, maxLetras? } → { versoes: string[] } */
export async function POST(request: Request) {
  try {
    const { decodedToken } = await authenticatedPermissionRequest(request, "informativo");
    if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new ApiAuthError("A IA ainda não foi ligada.", 503);
    const agora = Date.now();
    const meus = (pedidos.get(decodedToken.uid) ?? []).filter((t) => agora - t < 3_600_000);
    if (meus.length >= POR_HORA) throw new ApiAuthError("Muitos pedidos nesta hora. Tente daqui a pouco.", 429);
    pedidos.set(decodedToken.uid, [...meus, agora]);

    const corpo = (await request.json().catch(() => ({}))) as { texto?: unknown; acao?: unknown; maxLetras?: unknown };
    const texto = typeof corpo.texto === "string" ? corpo.texto.trim().slice(0, 600) : "";
    if (!texto) throw new ApiAuthError("O texto está vazio.", 400);
    const acao: Acao = ACOES.includes(corpo.acao as Acao) ? (corpo.acao as Acao) : "corrigir";
    const maxLetras = acao === "encurtar" && typeof corpo.maxLetras === "number" && corpo.maxLetras >= 8 ? Math.round(Math.min(600, corpo.maxLetras)) : null;

    const pedido = `${PEDIDO[acao]}${maxLetras ? ` Cada versão deve ter no máximo ${maxLetras} letras (contando espaços, sem contar as marcas ** e ==).` : ""}\n\nTexto:\n"""${texto}"""`;
    const entrada = (await chamarFerramentaDoClaude({
      modelos: [process.env.ANTHROPIC_MODEL, MODELOS_PADRAO.rapido, MODELOS_PADRAO.preciso],
      sistema: REGRAS,
      ferramenta: FERRAMENTA,
      conteudo: pedido,
      maxTokens: 1200,
      tempo: 20_000,
      rotulo: "texto",
    })) as { versoes?: unknown } | null;
    const semMarcas = (t: string) => t.replace(/\*\*|==/g, "");
    const versoes = (Array.isArray(entrada?.versoes) ? entrada.versoes : [])
      .filter((v): v is string => typeof v === "string")
      .map((v) => v.trim().replace(/^"+|"+$/g, "").slice(0, 600))
      .filter((v, i, a) => v && v !== texto && a.indexOf(v) === i)
      // Encurtar: aceita uma pequena folga sobre o limite.
      .filter((v) => !maxLetras || semMarcas(v).length <= maxLetras * 1.15)
      .slice(0, 3);
    if (!versoes.length) throw new ApiAuthError(acao === "corrigir" ? "Não achei nada para corrigir neste texto." : "A IA não trouxe uma versão boa desta vez. Tente de novo.", 422);
    return Response.json({ versoes });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível reescrever o texto agora.");
  }
}
