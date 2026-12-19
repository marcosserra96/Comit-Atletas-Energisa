"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { DOC_EMPRESAS_DO_GRUPO, normalizarEmpresas } from "@/lib/empresasDoGrupo";

/** As empresas do grupo configuradas pelo administrador (sugestões no cadastro). */
export function useEmpresasDoGrupo() {
  const [empresas, setEmpresas] = useState<string[]>([]);
  useEffect(
    () =>
      onSnapshot(
        doc(db, "configuracoes", DOC_EMPRESAS_DO_GRUPO),
        (snap) => setEmpresas(normalizarEmpresas(snap.data()?.lista)),
        () => setEmpresas([]),
      ),
    [],
  );
  return empresas;
}
