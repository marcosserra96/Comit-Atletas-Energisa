/*
 * Empresas do grupo: a lista que o administrador mantém em Configurações e que
 * aparece para escolha no pedido da fila de espera (e como sugestão no
 * cadastro dos atletas). Fica em configuracoes/empresas_do_grupo.
 */

export const DOC_EMPRESAS_DO_GRUPO = "empresas_do_grupo";
export const LIMITE_NOME_EMPRESA = 80;

const chave = (nome: string) =>
  nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR");

export function limparNomeEmpresa(nome: string) {
  return nome.trim().replace(/\s+/g, " ").slice(0, LIMITE_NOME_EMPRESA);
}

/** Lista limpa: sem vazios, sem repetidos (ignorando acento e maiúsculas), em ordem alfabética. */
export function normalizarEmpresas(lista: unknown): string[] {
  if (!Array.isArray(lista)) return [];
  const vistas = new Map<string, string>();
  for (const item of lista) {
    if (typeof item !== "string") continue;
    const nome = limparNomeEmpresa(item);
    if (nome && !vistas.has(chave(nome))) vistas.set(chave(nome), nome);
  }
  return [...vistas.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** A empresa da lista com o mesmo nome (ignorando acento e maiúsculas), na grafia da lista. */
export function encontrarEmpresa(nome: string, lista: string[]): string | null {
  const k = chave(nome);
  return lista.find((e) => chave(e) === k) ?? null;
}

/** Nomes do cadastro dos atletas que ainda não estão na lista (para o admin importar). */
export function empresasForaDaLista(doCadastro: (string | null | undefined)[], lista: string[]) {
  const contagem = new Map<string, { nome: string; atletas: number }>();
  for (const valor of doCadastro) {
    const nome = valor ? limparNomeEmpresa(valor) : "";
    if (!nome || encontrarEmpresa(nome, lista)) continue;
    const k = chave(nome);
    const atual = contagem.get(k);
    if (atual) atual.atletas += 1;
    else contagem.set(k, { nome, atletas: 1 });
  }
  return [...contagem.values()].sort((a, b) => b.atletas - a.atletas || a.nome.localeCompare(b.nome, "pt-BR"));
}
