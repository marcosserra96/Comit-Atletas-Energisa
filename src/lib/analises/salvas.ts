/** Análises salvas pelo comitê: um nome e a consulta (o mesmo "?..." do link da análise). */

export interface AnaliseSalva {
  id: string;
  nome: string;
  /** Query string da análise ("?medida=km&linhas=atleta..."). */
  consulta: string;
  criadoPorNome: string | null;
  /** ISO. */
  criadoEm: string | null;
}

export const NOME_MAXIMO = 60;

/** Nome para comparar ("Km do ano" = "km do ano"). */
export const nomeParaBusca = (nome: string) =>
  nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export function validarAnaliseSalva(entrada: unknown): { erro: string } | { nome: string; nomeBusca: string; consulta: string } {
  const e = (entrada ?? {}) as { nome?: unknown; consulta?: unknown };
  const nome = typeof e.nome === "string" ? e.nome.replace(/\s+/g, " ").trim() : "";
  if (!nome) return { erro: "Dê um nome para a análise." };
  if (nome.length > NOME_MAXIMO) return { erro: `Nome com no máximo ${NOME_MAXIMO} caracteres.` };
  const consulta = typeof e.consulta === "string" ? e.consulta.trim() : "";
  if (!consulta.startsWith("?") || consulta.length > 1000 || !/^\?[\w%=&.,~+-]*$/.test(consulta)) return { erro: "Análise inválida." };
  return { nome, nomeBusca: nomeParaBusca(nome), consulta };
}
