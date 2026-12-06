"use client";

import { useSyncExternalStore } from "react";
import type { Marca } from "@/lib/textoRico";

/**
 * Ponte entre o texto sendo escrito no slide e os botões da faixa e da barra
 * flutuante: enquanto alguém escreve, Negrito e Destaque valem para as
 * palavras selecionadas, não para a caixa inteira.
 */
export interface ControleDoTexto {
  alternar: (marca: Marca) => void;
  /** A seleção (ou a palavra do cursor) já tem a marca? */
  ativo: (marca: Marca) => boolean;
}

let atual: ControleDoTexto | null = null;
let versao = 0;
const ouvintes = new Set<() => void>();

function avisar() {
  versao++;
  for (const o of ouvintes) o();
}

export function registrarTextoEmEdicao(controle: ControleDoTexto | null) {
  atual = controle;
  avisar();
}

/** A seleção mudou: os botões conferem de novo se estão ligados. */
export function avisarSelecaoDoTexto() {
  avisar();
}

/** O controle do texto sendo escrito agora (null quando ninguém escreve). */
export function useTextoEmEdicao(): ControleDoTexto | null {
  useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => ouvintes.delete(o);
    },
    () => versao,
    () => 0,
  );
  return atual;
}
