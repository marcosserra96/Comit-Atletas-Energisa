/**
 * Ordem própria dos slides. Cada seção do roteiro gera um ou mais slides
 * (a premiação gera divisória, pódios e classificações). Normalmente eles
 * seguem a ordem das seções; quando o comitê arrasta um slide sozinho, a
 * apresentação passa a seguir uma ordem por slide (as chaves, em ordem).
 *
 * Slides novos (uma seção ligada, uma página a mais na classificação) entram
 * logo depois do slide que vem antes deles na ordem das seções; slides que
 * deixaram de existir saem da ordem sem mexer no resto.
 */

/** A ordem final: a do comitê, completada pelos slides que ela ainda não conhece. */
export function aplicarOrdem(naturais: readonly string[], ordem: readonly string[] | undefined | null): string[] {
  if (!ordem?.length) return [...naturais];
  const existe = new Set(naturais);
  const final = ordem.filter((k, i) => existe.has(k) && ordem.indexOf(k) === i);
  const ja = new Set(final);
  naturais.forEach((k, i) => {
    if (ja.has(k)) return;
    // Entra depois do slide que vinha antes dele (na ordem das seções).
    let pos = 0;
    for (let j = i - 1; j >= 0; j--) {
      const p = final.indexOf(naturais[j]);
      if (p >= 0) {
        pos = p + 1;
        break;
      }
    }
    final.splice(pos, 0, k);
    ja.add(k);
  });
  return final;
}

/** Uma sequência de slides seguidos da mesma seção (no painel, um bloco). */
export interface Trecho {
  secaoId: string;
  chaves: string[];
  /** 0 no primeiro trecho da seção, 1 no segundo (continuação)… */
  parte: number;
}

/** Corta a ordem final em trechos: slides seguidos da mesma seção ficam juntos. */
export function trechosDaOrdem(slides: readonly { chave: string; secaoId?: string | null }[]): Trecho[] {
  const trechos: Trecho[] = [];
  const partes = new Map<string, number>();
  for (const s of slides) {
    const sec = s.secaoId ?? s.chave;
    const ult = trechos[trechos.length - 1];
    if (ult && ult.secaoId === sec) {
      ult.chaves.push(s.chave);
      continue;
    }
    const parte = partes.get(sec) ?? 0;
    partes.set(sec, parte + 1);
    trechos.push({ secaoId: sec, chaves: [s.chave], parte });
  }
  return trechos;
}

/** A ordem continua igual à das seções? (então não precisa guardar nada) */
export function ehOrdemNatural(final: readonly string[], naturais: readonly string[]): boolean {
  return final.length === naturais.length && final.every((k, i) => k === naturais[i]);
}

/** Move um item de `de` para `para` (como arrastar numa lista). */
export function moverNaLista<T>(lista: readonly T[], de: number, para: number): T[] {
  const n = [...lista];
  if (de < 0 || de >= n.length || para < 0 || para >= n.length || de === para) return n;
  const [x] = n.splice(de, 1);
  n.splice(para, 0, x);
  return n;
}

/**
 * Ordem das seções que acompanha a ordem dos slides: cada seção fica onde o
 * primeiro slide dela aparece; as que não têm slide agora (ocultas, vazias)
 * continuam logo depois da seção que vinha antes delas.
 */
export function secoesNaOrdem<T extends { id: string }>(secoes: readonly T[], final: readonly { secaoId?: string | null }[]): T[] {
  const primeira = new Map<string, number>();
  final.forEach((s, i) => s.secaoId && !primeira.has(s.secaoId) && primeira.set(s.secaoId, i));
  const comSlide = secoes.filter((s) => primeira.has(s.id)).sort((a, b) => primeira.get(a.id)! - primeira.get(b.id)!);
  const saida = [...comSlide];
  secoes.forEach((s, i) => {
    if (primeira.has(s.id)) return;
    // Depois da seção (com slide) que vinha antes dela no roteiro.
    let pos = 0;
    for (let j = i - 1; j >= 0; j--) {
      const p = saida.findIndex((x) => x.id === secoes[j].id);
      if (p >= 0) {
        pos = p + 1;
        break;
      }
    }
    saida.splice(pos, 0, s);
  });
  return saida;
}
