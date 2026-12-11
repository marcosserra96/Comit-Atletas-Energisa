/**
 * Trocar qualquer texto de um slide pronto (até os automáticos: ano, período,
 * nomes, números). O texto é achado pelo caminho de índices a partir da raiz
 * do slide (o mesmo de esconder e mudar o tamanho das partes) e trocado no
 * desenho depois que o React desenha: assim vale no editor, na apresentação,
 * nas miniaturas, no PDF e no PowerPoint (que leem o desenho).
 * Funções de navegador (DOM); as regras de dados ficam em reuniaoResultados.
 */

/** O elemento no caminho "0.2.1" a partir da raiz. */
export function noNoCaminho(raiz: Element | null, caminho: string): HTMLElement | null {
  let no: Element | null = raiz;
  for (const i of caminho.split(".")) no = no?.children[Number(i)] ?? null;
  return no as HTMLElement | null;
}

/** O caminho de um elemento a partir da raiz (ou null se estiver fora dela). */
export function caminhoDe(raiz: Element, el: Element): string | null {
  const indices: number[] = [];
  for (let n: Element | null = el; n && n !== raiz; n = n.parentElement) {
    if (!n.parentElement) return null;
    indices.unshift(Array.prototype.indexOf.call(n.parentElement.children, n));
  }
  return indices.length ? indices.join(".") : null;
}

/**
 * Um "texto" que dá para trocar: só letras dentro (sem outros elementos além
 * de quebra de linha), com algo escrito, fora dos elementos inseridos e dos
 * textos fixos que já têm edição própria.
 */
export function ehTextoTrocavel(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.closest("[data-camada-extras], [data-camada-edicao], .texto-no-slide, svg")) return false;
  const nos = [...el.childNodes];
  if (!nos.length || !nos.some((n) => n.nodeType === Node.TEXT_NODE && n.nodeValue?.trim())) return false;
  return nos.every((n) => n.nodeType === Node.TEXT_NODE || n.nodeType === Node.COMMENT_NODE || (n as Element).tagName === "BR");
}

/** O texto trocável num ponto da tela, dentro da raiz do slide. */
export function textoNoPonto(raiz: Element, x: number, y: number): HTMLElement | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (!raiz.contains(el) || el === raiz) continue;
    if (ehTextoTrocavel(el)) return el;
    // Clicou num pedaço de texto dentro de um bloco (ex.: um <span> do número): sobe um nível.
    if (el.parentElement && ehTextoTrocavel(el.parentElement)) return el.parentElement;
  }
  return null;
}

/** Os textos trocáveis dentro de um elemento (para o botão "Mudar o texto" da parte). */
export function textosDentro(el: Element | null): HTMLElement[] {
  if (!el) return [];
  if (ehTextoTrocavel(el)) return [el as HTMLElement];
  return [...el.querySelectorAll("*")].filter(ehTextoTrocavel);
}

/**
 * Põe o texto no elemento mexendo só no primeiro pedaço de texto (o React
 * continua dono dele). Os outros pedaços ficam vazios.
 */
export function definirTexto(el: HTMLElement, texto: string) {
  const textos = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE);
  if (!textos.length) {
    el.append(document.createTextNode(texto));
    return;
  }
  textos[0].nodeValue = texto;
  for (const t of textos.slice(1)) t.nodeValue = "";
  for (const n of [...el.childNodes]) if ((n as Element).tagName === "BR") n.remove();
}

/**
 * Aplica os textos trocados na raiz e fica de olho: se o slide redesenhar
 * (número que anima, dado novo), troca de novo. Devolve a função que desfaz
 * (volta os textos originais).
 */
export function aplicarTextosTrocados(raiz: HTMLElement, textos: Record<string, string>): () => void {
  const originais = new Map<HTMLElement, string>();
  let aplicando = false;
  const aplicar = () => {
    if (aplicando) return;
    aplicando = true;
    for (const [caminho, texto] of Object.entries(textos)) {
      const el = noNoCaminho(raiz, caminho);
      // Sendo escrito agora no editor: não briga com quem digita.
      if (!el || el.isContentEditable || !ehTextoTrocavel(el)) continue;
      const atual = el.textContent ?? "";
      if (!originais.has(el)) originais.set(el, atual);
      else if (atual !== texto) originais.set(el, atual); // o React mudou o automático
      if (atual !== texto) definirTexto(el, texto);
    }
    aplicando = false;
  };
  aplicar();
  const olho = new MutationObserver(aplicar);
  olho.observe(raiz, { subtree: true, childList: true, characterData: true });
  return () => {
    olho.disconnect();
    originais.forEach((t, el) => {
      if (el.isConnected && !el.isContentEditable) definirTexto(el, t);
    });
  };
}

/**
 * Escrever direto no texto do slide: vira editável, seleciona tudo, Enter ou
 * clicar fora salva, Esc desfaz. `aoTerminar` recebe o texto novo (vazio =
 * voltar ao automático) ou null se cancelou / não mudou.
 */
export function escreverNoTexto(el: HTMLElement, aoTerminar: (texto: string | null) => void) {
  const original = el.textContent ?? "";
  const camada = document.querySelector<HTMLElement>("[data-camada-edicao]");
  const eventosAntes = camada?.style.pointerEvents ?? "";
  if (camada) camada.style.pointerEvents = "none";
  const estilo = { outline: el.style.outline, outlineOffset: el.style.outlineOffset, cursor: el.style.cursor };
  try {
    el.contentEditable = "plaintext-only";
  } catch {
    el.contentEditable = "true";
  }
  if (el.contentEditable !== "plaintext-only") el.contentEditable = "true";
  el.spellcheck = true;
  el.style.outline = "4px solid var(--color-primary, #1d6fb8)";
  el.style.outlineOffset = "6px";
  el.style.cursor = "text";
  el.focus();
  const sel = window.getSelection();
  if (sel) {
    const r = document.createRange();
    r.selectNodeContents(el);
    sel.removeAllRanges();
    sel.addRange(r);
  }
  let terminou = false;
  const fim = (salvar: boolean) => {
    if (terminou) return;
    terminou = true;
    el.removeEventListener("keydown", tecla);
    el.removeEventListener("blur", sair);
    el.removeAttribute("contenteditable");
    Object.assign(el.style, estilo);
    if (camada) camada.style.pointerEvents = eventosAntes;
    const novo = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!salvar || novo === original.trim()) {
      definirTexto(el, original);
      aoTerminar(null);
      return;
    }
    definirTexto(el, novo || original);
    aoTerminar(novo);
  };
  const tecla = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      fim(true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      fim(false);
    }
  };
  const sair = () => fim(true);
  el.addEventListener("keydown", tecla);
  el.addEventListener("blur", sair);
}

/** Cursor no ponto clicado de um texto já editável (os textos fixos do slide). */
export function cursorNoPonto(el: HTMLElement, x: number, y: number) {
  el.focus();
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
  const sel = window.getSelection();
  if (!sel) return;
  const r = document.createRange();
  const pos = doc.caretPositionFromPoint?.(x, y);
  if (pos && el.contains(pos.offsetNode)) r.setStart(pos.offsetNode, pos.offset);
  else {
    const c = document.caretRangeFromPoint?.(x, y);
    if (c && el.contains(c.startContainer)) r.setStart(c.startContainer, c.startOffset);
    else {
      r.selectNodeContents(el);
      r.collapse(false);
    }
  }
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
}
