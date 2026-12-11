"use client";

/**
 * Dois monitores no modo "estender" (projetor ou TV como segunda tela): como
 * no PowerPoint, os slides vão sozinhos para a outra tela, em tela cheia, e a
 * tela do apresentador fica no notebook. Usa a "Window Management API" do
 * Chrome/Edge (o navegador pede permissão uma vez). Sem ela, segue o jeito
 * antigo: a janela do telão abre e a pessoa arrasta para o projetor.
 */

/** O pedaço da API que usamos (ainda não está nos tipos do TypeScript). */
export interface TelaDetalhada {
  availLeft: number;
  availTop: number;
  availWidth: number;
  availHeight: number;
  left: number;
  top: number;
  width: number;
  height: number;
  isPrimary: boolean;
  isInternal: boolean;
  label?: string;
}
interface DetalhesDasTelas {
  screens: TelaDetalhada[];
  currentScreen: TelaDetalhada;
}
type ComTelas = Window & { getScreenDetails?: () => Promise<DetalhesDasTelas> };
type TelaComExtensao = Screen & { isExtended?: boolean };

/** Há mais de uma tela no modo estender? (false quando espelhado ou sem suporte) */
export function telaEstendida() {
  if (typeof window === "undefined") return false;
  return (window.screen as TelaComExtensao).isExtended === true && typeof (window as ComTelas).getScreenDetails === "function";
}

/** A permissão de posicionar janelas nas telas já foi dada? */
export async function permissaoDasTelas(): Promise<"granted" | "prompt" | "denied"> {
  for (const name of ["window-management", "window-placement"]) {
    try {
      const r = await navigator.permissions.query({ name: name as PermissionName });
      return r.state;
    } catch {
      /* nome antigo ou navegador sem a permissão: tenta o outro */
    }
  }
  return "prompt";
}

/**
 * A tela onde os slides devem ir: a que não é a desta janela, de preferência
 * externa (projetor/TV, não a do notebook). Pode pedir permissão.
 */
export async function telaDoProjetor(): Promise<{ projetor: TelaDetalhada; atual: TelaDetalhada } | null> {
  const w = window as ComTelas;
  if (!w.getScreenDetails) return null;
  try {
    const d = await w.getScreenDetails();
    const outras = d.screens.filter((s) => s !== d.currentScreen && !(s.left === d.currentScreen.left && s.top === d.currentScreen.top));
    if (!outras.length) return null;
    const projetor = outras.find((s) => !s.isInternal) ?? outras[0];
    return { projetor, atual: d.currentScreen };
  } catch {
    return null;
  }
}

/** Escuta quando um monitor é ligado ou desligado. */
export function aoMudarTelas(fn: () => void) {
  const s = window.screen as TelaComExtensao & EventTarget;
  s.addEventListener?.("change", fn);
  return () => s.removeEventListener?.("change", fn);
}

/**
 * Abre a janela na tela escolhida, já ocupando ela inteira. Com a permissão,
 * o Chrome abre direto em tela cheia ("fullscreen" na lista de opções).
 */
export function abrirJanelaNaTela(nome: string, tela: TelaDetalhada | null) {
  const posicao = tela
    ? `left=${tela.availLeft},top=${tela.availTop},width=${tela.availWidth},height=${tela.availHeight},fullscreen`
    : "width=1280,height=720";
  return window.open("", nome, `popup,${posicao}`);
}

/** Põe esta janela em tela cheia na tela indicada (ex.: a do notebook). */
export async function telaCheiaEm(el: HTMLElement, tela: TelaDetalhada | null) {
  if (document.fullscreenElement) return;
  try {
    await el.requestFullscreen(tela ? ({ screen: tela } as FullscreenOptions) : undefined);
  } catch {
    /* sem gesto do usuário: fica em janela */
  }
}
