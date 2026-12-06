import { chamarFerramentaDoClaude, MODELOS_PADRAO } from "@/lib/server/claude";
import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { descricaoParaIA } from "@/lib/ideiasDeDesign";
import { validarElementos } from "@/lib/slidePersonalizado";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Ideias de design pela IA (Claude). Opcional: só liga com ANTHROPIC_API_KEY
 * nas variáveis da Vercel (modelo em ANTHROPIC_MODEL; padrão Haiku 4.5, com Sonnet 5 de reserva).
 *
 * A IA recebe só a estrutura do slide (tipo, papel, quantas letras, caixa),
 * nunca nomes ou números de atletas. As propostas voltam para o navegador,
 * que aplica os mesmos limites das ideias do portal (ideiaDaProposta).
 */
const POR_HORA = 30;
const pedidos = new Map<string, number[]>();

const REGRAS = `Você é designer de apresentações. O slide tem 1920 × 1080 px.
Proponha 3 versões bem diferentes entre si da composição dos elementos dados, como o "Designer" do PowerPoint.
Regras:
- Área segura: x de 112 a 1808, y de 96 a 944 (fora dela só uma imagem que "sangra" até a borda).
- O elemento de papel "titulo" fica numa faixa de uma linha em cima (altura ~150) ou, numa versão com imagem ao lado, no topo da coluna de texto.
- Espaço entre elementos: 48 px; alinhe as bordas entre si (grade).
- Não sobreponha elementos, exceto "decoracao", que você não precisa mover.
- Blocos com "formaIdeal" (largura ÷ altura) ficam mais bonitos numa caixa com forma parecida; o conteúdo deles se ajusta à caixa.
- Textos com mais letras pedem caixas maiores; "destaque" (número grande) merece destaque visual.
- Dê a cada versão um nome curto em português (até 3 palavras).
Responda só chamando a ferramenta propor_versoes, com todas as caixas de cada versão.`;

const FERRAMENTA = {
  name: "propor_versoes",
  description: "Versões da composição do slide.",
  input_schema: {
    type: "object",
    properties: {
      versoes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            nome: { type: "string" },
            caixas: {
              type: "array",
              items: {
                type: "object",
                properties: { id: { type: "string" }, x: { type: "number" }, y: { type: "number" }, l: { type: "number" }, a: { type: "number" } },
                required: ["id", "x", "y", "l", "a"],
              },
            },
          },
          required: ["nome", "caixas"],
        },
      },
    },
    required: ["versoes"],
  },
};

/** GET → a IA está ligada? (para o botão aparecer ou explicar como ligar) */
export async function GET(request: Request) {
  try {
    await authenticatedPermissionRequest(request, "informativo");
    return Response.json({ ia: !!process.env.ANTHROPIC_API_KEY?.trim() });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível conferir as ideias de design.");
  }
}

/** POST { elementos } → { propostas: { nome, caixas }[] } */
export async function POST(request: Request) {
  try {
    const { decodedToken } = await authenticatedPermissionRequest(request, "informativo");
    if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new ApiAuthError("As ideias com IA ainda não foram ligadas.", 503);

    // Limite simples por pessoa (por instância do servidor): evita cliques em série.
    const agora = Date.now();
    const meus = (pedidos.get(decodedToken.uid) ?? []).filter((t) => agora - t < 3_600_000);
    if (meus.length >= POR_HORA) throw new ApiAuthError("Muitos pedidos de ideias nesta hora. Tente daqui a pouco.", 429);
    pedidos.set(decodedToken.uid, [...meus, agora]);

    const corpo = (await request.json().catch(() => ({}))) as { elementos?: unknown };
    const elementos = validarElementos(corpo.elementos);
    if (!elementos.length) throw new ApiAuthError("O slide não tem elementos para organizar.", 400);

    const entrada = (await chamarFerramentaDoClaude({
      modelos: [process.env.ANTHROPIC_MODEL, MODELOS_PADRAO.rapido, MODELOS_PADRAO.preciso],
      sistema: REGRAS,
      ferramenta: FERRAMENTA,
      conteudo: JSON.stringify({ slide: { largura: 1920, altura: 1080 }, elementos: descricaoParaIA(elementos) }),
      maxTokens: 2000,
      tempo: 25_000,
      rotulo: "ideias",
    })) as { versoes?: unknown } | null;
    const versoes = Array.isArray(entrada?.versoes) ? entrada.versoes.slice(0, 4) : [];
    return Response.json({ propostas: versoes });
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível pedir ideias à IA.");
  }
}
