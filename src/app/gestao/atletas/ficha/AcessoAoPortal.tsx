"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { KeyRound } from "lucide-react";
import { db } from "@/lib/firebase";
import { ACOES_DE_LIBERACAO, dataHora, montarHistoricoAcesso, textoDaEspera, type AuditoriaDeLiberacao, type LinhaHistoricoAcesso } from "@/lib/historicoAcesso";
import type { AtletaDoc, SolicitacaoAcessoDoc } from "@/lib/types";

/** Na ficha: quando a pessoa pediu acesso ao portal e quando foi liberada. */
export function AcessoAoPortal({ atleta }: { atleta: AtletaDoc }) {
  const [linha, setLinha] = useState<LinhaHistoricoAcesso | null | undefined>(undefined);

  useEffect(() => {
    if (!atleta.authUid) return;
    let ativo = true;
    Promise.all([
      getDoc(doc(db, "solicitacoes_acesso", atleta.authUid)).catch(() => null),
      getDocs(query(collection(db, "auditoria"), where("entidade", "==", "atletas"), where("entidadeId", "==", atleta.id))).catch(() => null),
    ]).then(([s, a]) => {
      if (!ativo) return;
      const pedido = s?.exists() ? (s.data() as SolicitacaoAcessoDoc) : null;
      const auditorias = (a?.docs ?? []).map((d) => d.data() as AuditoriaDeLiberacao).filter((x) => (ACOES_DE_LIBERACAO as readonly string[]).includes(x.acao));
      setLinha(pedido ? (montarHistoricoAcesso([pedido], auditorias)[0] ?? null) : null);
    });
    return () => {
      ativo = false;
    };
  }, [atleta.authUid, atleta.id]);

  if (!atleta.authUid || linha === undefined) return null;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-[var(--radius)] bg-bg-inset/60 px-3 py-2.5 text-xs text-text-secondary">
      <KeyRound className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden="true" />
      {linha ? (
        <p className="[text-wrap:pretty]">
          <span className="font-semibold text-text">Acesso ao portal: </span>
          {linha.solicitadoEm ? `pediu em ${dataHora(linha.solicitadoEm)}` : "pedido sem data"}
          {linha.liberadoEm ? `; liberado em ${dataHora(linha.liberadoEm)}` : ""}
          {linha.liberadoPorNome ? ` por ${linha.liberadoPorNome.split(" ").slice(0, 2).join(" ")}` : ""}
          {linha.espera !== null ? ` (esperou ${textoDaEspera(linha.espera)})` : ""}.
        </p>
      ) : (
        <p>
          <span className="font-semibold text-text">Acesso ao portal: </span>
          liberado sem pedido registrado (cadastro feito direto pelo comitê ou antes deste registro).
        </p>
      )}
    </div>
  );
}
