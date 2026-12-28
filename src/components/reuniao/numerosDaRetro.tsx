"use client";

import { createContext, useContext } from "react";
import type { NumerosDaRetro } from "@/lib/retrospectiva";

/**
 * Os totais da cena "em números" de cada retrospectiva (id do slide livre →
 * números), calculados pela página da reunião, que tem os dados do portal.
 * O editor usa para a prévia e para o vídeo sair igual ao telão.
 */
export const NumerosDasRetrospectivas = createContext<Readonly<Record<string, NumerosDaRetro | null>>>({});

export function useNumerosDaRetro(livreId: string) {
  return useContext(NumerosDasRetrospectivas)[livreId] ?? null;
}
