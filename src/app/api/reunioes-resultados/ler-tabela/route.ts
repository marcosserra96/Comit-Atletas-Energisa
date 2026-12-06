import { ApiAuthError, apiErrorResponse, authenticatedPermissionRequest } from "@/lib/server/firebaseRequest";
import { imagemSlideValida } from "@/lib/fotoRegras";
import { lerRespostaDaLeitura } from "@/lib/tabelaNoSlide";
import { chamarFerramentaDoClaude, MODELOS_PADRAO } from "@/lib/server/claude";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Lê uma tabela de um print (Claude, com visão) e devolve os dados para a
 * janela de revisão. Só roda quando a pessoa pede ("Transformar em tabela")
 * e liga com a mesma ANTHROPIC_API_KEY das ideias de design. A imagem vai
 * para a IA só para esta leitura; nada é guardado aqui.
 */
const POR_HORA = 20;
const pedidos = new Map<string, number[]>();

const REGRAS = `Você lê tabelas e listas de prints (planilhas, relatórios, quadros de eventos, rankings) para refazê-las como uma tabela editável num slide.
Responda só chamando a ferramenta montar_tabela.
Regras:
- Copie textos e números exatamente como estão (acentos, vírgulas, pontos). Não invente, não complete, não traduza. Se não der para ler, deixe vazio.
- Tipos de coluna: "etiqueta" para datas ou códigos curtos em destaque; "imagem" quando a coluna mostra logos; "local" para lugares (cidade, local, com ou sem alfinete); "situacao" para ícones ou palavras de status; "numero" para valores numéricos; "texto" para o resto.
- Situação: check, ✓, verde, "ok", "sim" → "feito"; X, ✗, vermelho, "cancelado" → "cancelado"; relógio, "?", "a confirmar", amarelo → "pendente"; nada → "".
- Seções com título próprio (ex.: barras "TIME CORRIDA" e "TIME BIKE", blocos separados) viram grupos, na ordem de leitura (esquerda para a direita, depois de cima para baixo). Todos os grupos usam as mesmas colunas; se um grupo tiver uma coluna a menos, deixe a célula vazia.
- Uma linha solta fora das seções (ex.: "Treinão Corrida e Bike") vira um grupo próprio com esse título.
- Quando uma célula mostra uma logo em vez de texto, ponha em "t" o nome que a logo mostra (ex.: "Corrida Unimed") e em "logo" a caixa da logo na imagem, em frações da largura e da altura da imagem (x, y, l, a entre 0 e 1), bem justa na logo.
- Texto pequeno embaixo do principal na mesma célula vai em "sub".
- Ícones decorativos (alfinete, setas) não viram texto.
- "cabecalho": true só se a imagem mostra nomes de colunas. Sem nomes visíveis, dê nomes curtos você mesmo (ex.: Data, Evento, Local, Situação) e "cabecalho": false.
- "ladoALado": true se os grupos aparecem lado a lado na imagem.
- Se a imagem não tem tabela nem lista, devolva "colunas" vazio.`;

const CELULA = {
  type: "object",
  properties: {
    t: { type: "string" },
    sub: { type: "string" },
    logo: { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, l: { type: "number" }, a: { type: "number" } }, required: ["x", "y", "l", "a"] },
  },
  required: ["t"],
};

const FERRAMENTA = {
  name: "montar_tabela",
  description: "Os dados da tabela lida na imagem.",
  input_schema: {
    type: "object",
    properties: {
      colunas: {
        type: "array",
        items: { type: "object", properties: { titulo: { type: "string" }, tipo: { type: "string", enum: ["texto", "etiqueta", "imagem", "local", "situacao", "numero"] } }, required: ["titulo", "tipo"] },
      },
      grupos: {
        type: "array",
        items: { type: "object", properties: { titulo: { type: "string" }, linhas: { type: "array", items: { type: "array", items: CELULA } } }, required: ["titulo", "linhas"] },
      },
      cabecalho: { type: "boolean" },
      ladoALado: { type: "boolean" },
    },
    required: ["colunas", "grupos", "cabecalho", "ladoALado"],
  },
};

/** POST { imagem: dataURL } → { dados, logos, ladoALado } */
export async function POST(request: Request) {
  try {
    const { decodedToken } = await authenticatedPermissionRequest(request, "informativo");
    if (!process.env.ANTHROPIC_API_KEY?.trim()) throw new ApiAuthError("A IA ainda não foi ligada.", 503);

    const agora = Date.now();
    const meus = (pedidos.get(decodedToken.uid) ?? []).filter((t) => agora - t < 3_600_000);
    if (meus.length >= POR_HORA) throw new ApiAuthError("Muitas leituras nesta hora. Tente daqui a pouco.", 429);
    pedidos.set(decodedToken.uid, [...meus, agora]);

    const corpo = (await request.json().catch(() => ({}))) as { imagem?: unknown };
    if (!imagemSlideValida(corpo.imagem)) throw new ApiAuthError("Imagem inválida ou grande demais.", 400);
    const [cabeca, base64] = corpo.imagem.split(",");
    const tipo = cabeca.slice(5, cabeca.indexOf(";"));

    const entrada = await chamarFerramentaDoClaude({
      modelos: [process.env.ANTHROPIC_MODEL_VISAO, MODELOS_PADRAO.preciso, MODELOS_PADRAO.rapido],
      sistema: REGRAS,
      ferramenta: FERRAMENTA,
      conteudo: [
        { type: "image", source: { type: "base64", media_type: tipo, data: base64 } },
        { type: "text", text: "Leia a tabela desta imagem." },
      ],
      maxTokens: 6000,
      tempo: 55_000,
      rotulo: "ler-tabela",
    });
    const lida = lerRespostaDaLeitura(entrada);
    if (!lida) throw new ApiAuthError("Não encontrei uma tabela nesta imagem.", 422);
    return Response.json(lida);
  } catch (error) {
    return apiErrorResponse(error, "Não foi possível ler a tabela da imagem.");
  }
}
