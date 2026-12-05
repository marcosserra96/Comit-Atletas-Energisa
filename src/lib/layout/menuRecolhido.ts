"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Telas que precisam de largura (o editor de apresentações) pedem o menu
 * lateral recolhido enquanto estão abertas. Quem usa ainda pode abrir o menu
 * pelo botão; ao sair da tela, o menu volta como estava.
 */
let pedidos = 0;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

export function useMenuRecolhidoPedido() {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => pedidos > 0,
    () => false,
  );
}

/** Enquanto `ativo`, o menu lateral fica recolhido. */
export function usePedirMenuRecolhido(ativo: boolean) {
  useEffect(() => {
    if (!ativo) return;
    pedidos += 1;
    avisar();
    return () => {
      pedidos -= 1;
      avisar();
    };
  }, [ativo]);
}
