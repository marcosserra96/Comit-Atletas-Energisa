"use client";

import { useSyncExternalStore } from "react";

/** Se a consulta de mídia vale agora (false no servidor). */
export function useMediaQuery(consulta: string) {
  return useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(consulta);
      m.addEventListener("change", avisar);
      return () => m.removeEventListener("change", avisar);
    },
    () => window.matchMedia(consulta).matches,
    () => false,
  );
}

/** Notebook (até ~1000 px de altura útil): o editor usa a versão compacta. */
export const TELA_BAIXA = "(max-height: 1000px)";
