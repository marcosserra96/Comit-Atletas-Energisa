import { DIMENSOES, MEDIDAS, combinacaoInvalida, type Dimensao, type Medida } from "./motor";
import { ESCOLHA_PADRAO, PERIODOS, PRONTAS, escreverEscolha, lerEscolha, type EscolhaAnalise, type PresetPeriodo } from "./config";
import type { PedidoDeRelatorio } from "./relatorio";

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

// ---------- relatório (perguntas com vários pedidos) ----------

/** As regras do relatório para a IA (a receita; nenhum dado de atleta). */
export function regrasDoRelatorio(): string {
  const medidas = lista(MEDIDAS)
    .map((m) => `- ${m}: ${MEDIDAS[m].rotulo}. ${MEDIDAS[m].descricao}`)
    .join("\n");
  const dims = lista(DIMENSOES)
    .map((d) => `- ${d}: ${DIMENSOES[d].rotulo}`)
    .join("\n");
  const periodos = lista(PERIODOS)
    .map((p) => `- ${p}: ${PERIODOS[p]}`)
    .join("\n");
  return `Você monta relatórios para o comitê de um programa de atletas (corrida e bike) de uma empresa, chamando a ferramenta montar_relatorio.
Você não vê dados; só escreve a receita. O portal calcula os números exatos.

Um relatório tem 1 a 8 "quadros" e funciona como um painel: escolha para cada quadro a melhor forma de mostrar. Cada pedido diferente da pergunta vira um quadro (ex.: "treinos por atleta de maio a junho, com os 2 que mais se destacaram em aderência em cada modalidade" = quadro 1: treinos por atleta no período; quadro 2: os 2 melhores de aderência por equipe no mesmo período).

Cada quadro:
- "linhas": o recorte das linhas.
${dims}
- "medidas": 1 a 6 colunas, cada uma {id curto sem espaço, medida, modo ("total" ou "media" = média por atleta em grupos), comparar (true = mostra o período anterior e a variação), rotulo opcional}.
${medidas}
- "colunasPor": só com UMA medida, abre ela em colunas (ex.: "mes" para mês a mês). Com várias medidas, deixe null.
- "periodo": ${periodos.replace(/\n/g, "; ")}. "personalizado" exige "de" e "ate" (AAAA-MM-DD). "Maio a junho" sem ano = o ano de hoje (ou o passado, se ainda não chegou). Use os trimestres informados quando citarem um pelo nome.
- Filtros simples: "equipe" (todas, corrida, bicicleta; "bike" = bicicleta; "modalidade" = equipe), "sexo" (todos, M, F), "somenteAtivos" (padrão true), "criterio" (id da lista) e "tipo" (treino, evento, avulso, reuniao, importacao).
- "filtros": filtrar por qualquer coisa do atleta: [{recorte: atleta | equipe | sexo | faixaEtaria | localidade | empresa | entrada, valores: ["como a pessoa escreveu"], excluir: false}]. Nome de atleta vai aqui (recorte "atleta"). Faixas etárias têm o formato "30 a 39", "40 a 49"…
- "calculos": contas entre colunas: [{id, rotulo, conta: dividir | multiplicar | somar | subtrair | percentualDoTotal | variacaoPercentual | acumulado | posicao, a: id da coluna, b: id de outra coluna ou número, unidade: "" | "%" | "km" | "pts", casas}]. Ex.: km por treino = dividir km por treinos. "percentualDoTotal", "acumulado" (soma corrida na ordem das linhas, ex.: km acumulados mês a mês) e "posicao" (1º, 2º… pela coluna a) não usam b. Com comparar, existem também as colunas "<id>_ant" (anterior) e "<id>_var" (variação).
- "condicoes": todas precisam valer: [{coluna: id, op: ">=" | ">" | "<=" | "<" | "=" | "!=", valor}]. "Quem não treinou" = treinos = 0 (linhas "atleta"; atletas sem nada aparecem com 0). "Quem caiu" = comparar true e condição "<id>_var" < 0.
- "ordenarPor": id da coluna (padrão: a 1ª medida, do maior para o menor); "crescente": true para do menor para o maior.
- "top": só as N primeiras linhas. "destaquePorGrupo": {recorte, n} = os N primeiros de CADA grupo (ex.: {recorte: "equipe", n: 2} = os 2 melhores de cada modalidade); exige linhas "atleta" e ordena pelo "ordenarPor".
- "visual" (como o quadro aparece; escolha o que melhor responde):
  - "cartoes": números grandes (total de cada medida, com variação se comparar). Para "quantos", "qual o total", visão geral. Linhas podem ser "equipe".
  - "barras": barras deitadas, boas para comparar nomes (atletas, cidades) e rankings.
  - "colunas": colunas em pé, boas para meses e poucas categorias; com várias medidas da mesma unidade, colunas lado a lado.
  - "empilhadas": colunas empilhadas: uma medida com "colunasPor" (ex.: linhas "mes", colunasPor "equipe") mostra a composição.
  - "linha": evolução no tempo (linhas "mes"); com "colunasPor" ou várias medidas da mesma unidade, uma linha por série.
  - "rosca": divisão de um total (até 12 fatias; não use com %).
  - "podio": os 3 primeiros em destaque e os seguintes em lista (rankings, "melhores").
  - "calor": mapa de calor de uma medida com "colunasPor" (ex.: atleta × mês; equipe × dia da semana).
  - "dispersao": cada linha é um ponto com a 1ª medida no eixo X e a 2ª no Y (ex.: treinos × km por atleta).
  - "tabela": só a tabela.
- "mostrarTabela": false para esconder a tabela embaixo do gráfico (cartões e pódio já vêm sem).
- "largura": "metade" para dois quadros lado a lado (ex.: dois cartões, duas roscas); "inteira" (padrão) para gráficos largos e tabelas.
- "nota": uma frase opcional de como ler o quadro (sem números, você não vê os dados).

Combinações que não existem: aderência por critério, tipo ou dia da semana; meses com treino ou média mensal por mês ou dia da semana; "atletas" por faixa. Linhas "faixa" agrupam atletas pelo valor de UMA medida (use só uma medida).

Regras:
- Atenda TODOS os pedidos da pergunta; não simplifique. Destaques, rankings, contas e filtros pedidos precisam aparecer.
- Pedidos de "painel", "visão geral" ou "dashboard": comece com um quadro de cartões (largura inteira) e depois os gráficos, usando "metade" para pares.
- Títulos dos quadros curtos e claros, em português ("Treinos por atleta (maio–junho)", "Destaques de aderência por modalidade").
- Se algo não existir no portal (ex.: frequência cardíaca, pace), monte o mais útil e diga em "aviso" o que ficou de fora.
- Se a pergunta não tiver nada a ver com os atletas e seus treinos, "respondivel": false e explique em "aviso".
- "entendimento": uma ou duas frases dizendo o que o relatório mostra.`;
}

/** A ferramenta do relatório (o formato da receita). */
export function ferramentaDoRelatorio() {
  const coluna = { type: "string" };
  return {
    name: "montar_relatorio",
    description: "A receita do relatório que responde a pergunta (um quadro por pedido).",
    input_schema: {
      type: "object",
      properties: {
        respondivel: { type: "boolean" },
        titulo: { type: "string" },
        entendimento: { type: "string" },
        aviso: { type: ["string", "null"] },
        quadros: {
          type: "array",
          maxItems: 8,
          items: {
            type: "object",
            properties: {
              titulo: { type: "string" },
              visual: { type: "string", enum: ["tabela", "barras", "colunas", "empilhadas", "linha", "rosca", "cartoes", "podio", "calor", "dispersao"] },
              mostrarTabela: { type: "boolean" },
              largura: { type: "string", enum: ["inteira", "metade"] },
              nota: { type: "string" },
              periodo: { type: "string", enum: lista(PERIODOS) },
              de: { type: "string" },
              ate: { type: "string" },
              linhas: { type: "string", enum: lista(DIMENSOES) },
              colunasPor: { type: ["string", "null"], enum: [...lista(DIMENSOES), null] },
              medidas: {
                type: "array",
                minItems: 1,
                maxItems: 6,
                items: {
                  type: "object",
                  properties: { id: { type: "string" }, medida: { type: "string", enum: lista(MEDIDAS) }, modo: { type: "string", enum: ["total", "media"] }, comparar: { type: "boolean" }, rotulo: { type: "string" } },
                  required: ["id", "medida"],
                },
              },
              calculos: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    rotulo: { type: "string" },
                    conta: { type: "string", enum: ["dividir", "multiplicar", "somar", "subtrair", "percentualDoTotal", "variacaoPercentual", "acumulado", "posicao"] },
                    a: coluna,
                    b: { type: ["string", "number"] },
                    unidade: { type: "string", enum: ["", "%", "km", "pts"] },
                    casas: { type: "number" },
                  },
                  required: ["id", "rotulo", "conta", "a"],
                },
              },
              equipe: { type: "string", enum: ["todas", "corrida", "bicicleta"] },
              sexo: { type: "string", enum: ["todos", "M", "F"] },
              somenteAtivos: { type: "boolean" },
              criterio: { type: "string" },
              tipo: { type: "string" },
              filtros: {
                type: "array",
                items: {
                  type: "object",
                  properties: { recorte: { type: "string", enum: ["atleta", "equipe", "sexo", "faixaEtaria", "localidade", "empresa", "entrada"] }, valores: { type: "array", items: { type: "string" } }, excluir: { type: "boolean" } },
                  required: ["recorte", "valores"],
                },
              },
              condicoes: {
                type: "array",
                items: { type: "object", properties: { coluna, op: { type: "string", enum: [">=", ">", "<=", "<", "=", "!="] }, valor: { type: "number" } }, required: ["coluna", "op", "valor"] },
              },
              ordenarPor: { type: ["string", "null"] },
              crescente: { type: "boolean" },
              top: { type: ["number", "null"] },
              destaquePorGrupo: {
                type: ["object", "null"],
                properties: { recorte: { type: "string", enum: ["equipe", "sexo", "faixaEtaria", "localidade", "empresa", "entrada"] }, n: { type: "number" } },
              },
              grafico: { type: "string", enum: ["barras", "nenhum"] },
            },
            required: ["titulo", "periodo", "linhas", "medidas"],
          },
        },
      },
      required: ["respondivel", "titulo", "entendimento", "quadros"],
    },
  };
}

/**
 * Quando o relatório é uma análise só, sem nada além do construtor, abre no
 * construtor (com detalhe da linha, levar para a apresentação, salvar).
 */
export function escolhaDoRelatorio(r: PedidoDeRelatorio, criterios: { id: string }[]): EscolhaAnalise | null {
  if (r.quadros.length !== 1) return null;
  const q = r.quadros[0];
  if (q.medidas.length !== 1 || q.calculos?.length || q.filtros?.length || q.destaquePorGrupo) return null;
  // Visual que o construtor não tem: fica no relatório.
  if (q.visual && q.visual !== "barras" && q.visual !== "tabela" && q.visual !== "colunas") return null;
  const m = q.medidas[0];
  const cond = q.condicoes ?? [];
  // Só "valor da medida >= N" cabe no construtor (o "mínimo").
  if (cond.length > 1 || (cond.length === 1 && (cond[0].coluna !== m.id || cond[0].op !== ">="))) return null;
  if (q.ordenarPor && q.ordenarPor !== m.id && q.ordenarPor !== `${m.id}_var`) return null;
  if (q.crescente) return null;
  const e: EscolhaAnalise = {
    ...ESCOLHA_PADRAO,
    medida: m.medida,
    linhas: q.linhas,
    colunas: q.colunasPor ?? null,
    periodo: q.periodo,
    de: q.de ?? "",
    ate: q.ate ?? "",
    comparar: !!m.comparar,
    equipe: q.equipe ?? "todas",
    sexo: q.sexo ?? "todos",
    criterio: q.criterio && criterios.some((c) => c.id === q.criterio) ? q.criterio : "",
    tipo: q.tipo ?? "",
    somenteAtivos: q.somenteAtivos !== false,
    modo: m.modo ?? "total",
    minimo: cond[0]?.valor ?? null,
    top: q.top ?? null,
    ordem: q.ordenarPor === `${m.id}_var` ? "variacao" : "valor",
  };
  const escolha = lerEscolha(escreverEscolha(e));
  return combinacaoInvalida(escolha.medida, escolha.linhas) ?? combinacaoInvalida(escolha.medida, escolha.colunas) ? null : escolha;
}

export interface RespostaDoRelatorio {
  relatorio: PedidoDeRelatorio;
  /** Preenchida quando cabe no construtor (abre lá). */
  escolha: EscolhaAnalise | null;
}
