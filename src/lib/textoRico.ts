/**
 * Negrito e destaque em parte de um texto do slide.
 *
 * O texto continua guardado como string (compatível com tudo que já existe),
 * com marcas simples: **negrito** e ==destaque== (cor de destaque do tema).
 * O editor no slide mostra as marcas já formatadas; o campo do painel mostra
 * as marcas como estão.
 */

export type Marca = "negrito" | "destaque";

export interface Trecho {
  texto: string;
  negrito?: boolean;
  destaque?: boolean;
}

const SIMBOLO: Record<Marca, string> = { negrito: "**", destaque: "==" };

/** Lê o texto com marcas em trechos. Marca sem par fica como texto. */
export function lerTrechos(texto: string): Trecho[] {
  const saida: Trecho[] = [];
  let atual = { negrito: false, destaque: false };
  let buffer = "";
  // Só abre uma marca que tenha onde fechar.
  const fechaDepois = (i: number, s: string) => texto.indexOf(s, i + 2) !== -1;
  const empurrar = () => {
    if (buffer) saida.push({ texto: buffer, ...(atual.negrito ? { negrito: true } : {}), ...(atual.destaque ? { destaque: true } : {}) });
    buffer = "";
  };
  for (let i = 0; i < texto.length; i++) {
    const dois = texto.slice(i, i + 2);
    const marca: Marca | null = dois === "**" ? "negrito" : dois === "==" ? "destaque" : null;
    if (marca && (atual[marca] || fechaDepois(i, dois))) {
      empurrar();
      atual = { ...atual, [marca]: !atual[marca] };
      i++;
      continue;
    }
    buffer += texto[i];
  }
  empurrar();
  return juntar(saida);
}

/** Junta trechos vizinhos com a mesma formatação e tira os vazios. */
export function juntar(trechos: Trecho[]): Trecho[] {
  const saida: Trecho[] = [];
  for (const t of trechos) {
    if (!t.texto) continue;
    const ant = saida[saida.length - 1];
    if (ant && !!ant.negrito === !!t.negrito && !!ant.destaque === !!t.destaque) ant.texto += t.texto;
    else saida.push({ texto: t.texto, ...(t.negrito ? { negrito: true } : {}), ...(t.destaque ? { destaque: true } : {}) });
  }
  return saida;
}

/** Escreve os trechos de volta como texto com marcas. Espaços nas pontas ficam fora da marca. */
export function escreverTrechos(trechos: Trecho[]): string {
  return juntar(trechos)
    .map((t) => {
      const abre = (t.destaque ? SIMBOLO.destaque : "") + (t.negrito ? SIMBOLO.negrito : "");
      if (!abre) return t.texto;
      const fecha = (t.negrito ? SIMBOLO.negrito : "") + (t.destaque ? SIMBOLO.destaque : "");
      // Marca em volta de quebras: fecha e reabre em cada linha.
      return t.texto
        .split("\n")
        .map((linha) => {
          const m = linha.match(/^(\s*)([^]*?)(\s*)$/)!;
          return m[2] ? `${m[1]}${abre}${m[2]}${fecha}${m[3]}` : linha;
        })
        .join("\n");
    })
    .join("");
}

/** O texto sem as marcas (para medir, contar letras e mostrar como nome). */
export function textoSemMarcas(texto: string): string {
  return lerTrechos(texto)
    .map((t) => t.texto)
    .join("");
}

/** Liga ou desliga uma marca nas letras de `ini` a `fim` (posições no texto sem marcas). */
export function alternarMarca(trechos: Trecho[], ini: number, fim: number, marca: Marca): Trecho[] {
  if (fim <= ini) return trechos;
  const letras: Trecho[] = trechos.flatMap((t) => [...t.texto].map((c) => ({ ...t, texto: c })));
  const faixa = letras.slice(ini, fim).filter((l) => l.texto.trim());
  // Tudo já marcado: tira. Senão, põe em tudo.
  const ligar = faixa.length === 0 || !faixa.every((l) => l[marca]);
  for (let i = ini; i < Math.min(fim, letras.length); i++) letras[i] = { ...letras[i], [marca]: ligar };
  return juntar(letras);
}

/** A marca está ligada em todas as letras (não brancas) do intervalo? */
export function temMarca(trechos: Trecho[], ini: number, fim: number, marca: Marca): boolean {
  const letras = trechos.flatMap((t) => [...t.texto].map((c) => ({ ...t, texto: c }))).slice(ini, fim).filter((l) => l.texto.trim());
  return letras.length > 0 && letras.every((l) => l[marca]);
}
