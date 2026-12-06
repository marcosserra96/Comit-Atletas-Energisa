import { DIMENSOES, MEDIDAS, combinacaoInvalida, type Dimensao, type Medida } from "./motor";
import { ESCOLHA_PADRAO, PERIODOS, PRONTAS, escreverEscolha, lerEscolha, type EscolhaAnalise, type PresetPeriodo } from "./config";

/**
 * Perguntar às Análises em português: a IA só traduz a pergunta numa escolha
 * do construtor (medida, recorte, período, filtros). Ela nunca vê os dados
 * dos atletas; quem calcula é o motor do portal, com os números exatos.
 */

export interface ContextoDaPergunta {
  hoje: string;
  criterios: { id: string; descricao: string }[];
  trimestres: { nome: string; inicio: string; fim: string }[];
}

export interface RespostaDaPergunta {
  /** A análise pronta para abrir (null se a pergunta não dá para responder aqui). */
  escolha: EscolhaAnalise | null;
  /** Como a IA entendeu, numa frase ("Aderência por faixas, Time Bike, trimestre atual"). */
  entendimento: string;
  /** Por que não dá, ou o que ficou de fora (ex.: filtro por nome de atleta). */
  aviso: string | null;
}

const lista = <T extends string>(r: Record<T, unknown>) => Object.keys(r) as T[];

/** As regras que vão para a IA (só a "receita" das análises, nenhum dado). */
export function regrasDaPergunta(): string {
  const medidas = lista(MEDIDAS)
    .map((m) => `- ${m}: ${MEDIDAS[m].rotulo}. ${MEDIDAS[m].descricao}`)
    .join("\n");
  const dims = lista(DIMENSOES)
    .map((d) => `- ${d}: ${DIMENSOES[d].rotulo}`)
    .join("\n");
  const periodos = lista(PERIODOS)
    .map((p) => `- ${p}: ${PERIODOS[p]}`)
    .join("\n");
  const exemplos = PRONTAS.map((p) => `- "${p.descricao}" → ${JSON.stringify(p.escolha)}`).join("\n");
  return `Você traduz perguntas do comitê de um programa de atletas (corrida e bike) de uma empresa em uma análise do portal, chamando a ferramenta montar_analise.
Você não vê dados; só escolhe os campos. O portal calcula.

Medidas (campo "medida"):
${medidas}

Recortes (campos "linhas" e "colunas"; "colunas" é opcional e diferente de "linhas"):
${dims}
- "faixa" agrupa os atletas pelo valor da medida (ex.: quantos com 100%, de 80 a 99%…). Para "quantos atletas com X acima de N", use linhas "faixa" com "faixas" começando em N (ex.: [80]) ou, se pedirem a lista de quem, linhas "atleta" com "minimo": N.
- "faixas": onde começa cada faixa, em ordem crescente (ex.: [50, 80, 100]). Sem números na pergunta, deixe null (automáticas). Faixa nunca vai em "colunas".

Períodos (campo "periodo"):
${periodos}
- "personalizado" exige "de" e "ate" no formato AAAA-MM-DD. Use os trimestres informados quando a pergunta citar um trimestre pelo nome.

Filtros: "equipe" (todas, corrida, bicicleta — "bike" é bicicleta), "sexo" (todos, M, F), "criterio" (o id de um critério da lista, ou ""), "tipo" (treino, evento, avulso, reuniao, importacao, ou ""), "somenteAtivos" (padrão true), "modo" (total ou media: média por atleta em recortes que não são atleta), "minimo" (só linhas com valor >= N), "top" (só as N primeiras), "comparar" (true para comparar com o período anterior: evolução, cresceu, caiu), "ordem" ("variacao" para quem mais evoluiu, com comparar true), "baseMensal" (só na média mensal: "periodo" ou "inicio").

Combinações que não existem: aderência por critério, tipo ou dia da semana; meses com treino ou média mensal por mês ou dia da semana; atletas por faixa.

Exemplos (pergunta → campos):
${exemplos}

Regras:
- Escolha o mais próximo do que foi perguntado. Se a pergunta pedir algo que o portal não filtra (ex.: o nome de um atleta, uma cidade específica), monte a análise mais útil e explique em "aviso" o que ficou de fora (ex.: "Não filtro por um atleta só: a lista mostra todos; procure o nome na tabela.").
- Se a pergunta não tiver nada a ver com os treinos dos atletas, devolva "respondivel": false e explique em "aviso".
- "entendimento": uma frase curta em português dizendo o que a análise mostra, ex.: "Aderência dos atletas do Time Bike em faixas, no trimestre atual".`;
}

/** A ferramenta que a IA chama (os campos do construtor). */
export function ferramentaDaPergunta() {
  return {
    name: "montar_analise",
    description: "Os campos da análise que responde a pergunta.",
    input_schema: {
      type: "object",
      properties: {
        respondivel: { type: "boolean" },
        entendimento: { type: "string" },
        aviso: { type: "string" },
        medida: { type: "string", enum: lista(MEDIDAS) },
        linhas: { type: "string", enum: lista(DIMENSOES) },
        colunas: { type: ["string", "null"], enum: [...lista(DIMENSOES), null] },
        periodo: { type: "string", enum: lista(PERIODOS) },
        de: { type: "string" },
        ate: { type: "string" },
        comparar: { type: "boolean" },
        equipe: { type: "string", enum: ["todas", "corrida", "bicicleta"] },
        sexo: { type: "string", enum: ["todos", "M", "F"] },
        criterio: { type: "string" },
        tipo: { type: "string" },
        somenteAtivos: { type: "boolean" },
        modo: { type: "string", enum: ["total", "media"] },
        minimo: { type: ["number", "null"] },
        top: { type: ["number", "null"] },
        ordem: { type: "string", enum: ["valor", "variacao"] },
        baseMensal: { type: "string", enum: ["periodo", "inicio"] },
        faixas: { type: ["array", "null"], items: { type: "number" } },
      },
      required: ["respondivel", "entendimento", "medida", "linhas", "periodo"],
    },
  };
}

/** O pedido do usuário para a IA: a pergunta e o contexto (datas, critérios, trimestres). */
export function pedidoDaPergunta(pergunta: string, ctx: ContextoDaPergunta): string {
  return JSON.stringify({
    pergunta,
    hoje: ctx.hoje,
    criterios: ctx.criterios.slice(0, 80).map((c) => ({ id: c.id, nome: c.descricao })),
    trimestres: ctx.trimestres.slice(0, 12),
  });
}

/**
 * A resposta da IA vira uma escolha válida: passa pela mesma leitura da URL
 * (lerEscolha), que descarta o que não existe; critério só da lista.
 */
export function lerRespostaDaPergunta(v: unknown, ctx: Pick<ContextoDaPergunta, "criterios">): RespostaDaPergunta {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const texto = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
  const entendimento = texto(r.entendimento, 200);
  const aviso = texto(r.aviso, 300) || null;
  if (r.respondivel === false) return { escolha: null, entendimento, aviso: aviso ?? "Essa pergunta não dá para responder com as análises." };
  const numero = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
  const bruta: EscolhaAnalise = {
    ...ESCOLHA_PADRAO,
    medida: r.medida as Medida,
    linhas: r.linhas as Dimensao,
    colunas: (r.colunas as Dimensao | null) ?? null,
    periodo: r.periodo as PresetPeriodo,
    de: texto(r.de, 10),
    ate: texto(r.ate, 10),
    comparar: r.comparar === true,
    equipe: (r.equipe as EscolhaAnalise["equipe"]) ?? "todas",
    sexo: (r.sexo as EscolhaAnalise["sexo"]) ?? "todos",
    criterio: ctx.criterios.some((c) => c.id === r.criterio) ? (r.criterio as string) : "",
    tipo: (texto(r.tipo, 20) as EscolhaAnalise["tipo"]) || "",
    somenteAtivos: r.somenteAtivos !== false,
    modo: r.modo === "media" ? "media" : "total",
    minimo: numero(r.minimo),
    top: numero(r.top) != null ? Math.round(numero(r.top)!) || null : null,
    ordem: r.ordem === "variacao" ? "variacao" : "valor",
    baseMensal: r.baseMensal === "inicio" ? "inicio" : "periodo",
    faixas: Array.isArray(r.faixas) ? (r.faixas.map(numero).filter((x) => x != null) as number[]) : null,
  };
  const escolha = lerEscolha(escreverEscolha(bruta));
  const invalida = combinacaoInvalida(escolha.medida, escolha.linhas) ?? combinacaoInvalida(escolha.medida, escolha.colunas);
  if (invalida) return { escolha: null, entendimento, aviso: invalida };
  return { escolha, entendimento: entendimento || "Análise montada a partir da pergunta", aviso };
}
