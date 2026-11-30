"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { ChevronDown, History, Search } from "lucide-react";
import { db } from "@/lib/firebase";
import { cn } from "@/lib/cn";
import { buscaCombina } from "@/lib/semelhancaNome";
import { ACOES_DE_LIBERACAO, dataHora, montarHistoricoAcesso, textoDaEspera, type AuditoriaDeLiberacao, type LinhaHistoricoAcesso } from "@/lib/historicoAcesso";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import type { SolicitacaoAcessoDoc } from "@/lib/types";

const INICIAL = 10;

/** Quem pediu acesso, quando foi liberado, por quem e quanto esperou. Inclui os pedidos antigos. */
export function HistoricoAcessos() {
  const [linhas, setLinhas] = useState<LinhaHistoricoAcesso[] | null>(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    Promise.all([
      getDocs(query(collection(db, "solicitacoes_acesso"), where("status", "==", "vinculado"))),
      getDocs(query(collection(db, "auditoria"), where("acao", "in", [...ACOES_DE_LIBERACAO]))),
    ])
      .then(([s, a]) => {
        if (!ativo) return;
        setLinhas(montarHistoricoAcesso(s.docs.map((d) => d.data() as SolicitacaoAcessoDoc), a.docs.map((d) => d.data() as AuditoriaDeLiberacao)));
      })
      .catch(() => ativo && setErro(true));
    return () => {
      ativo = false;
    };
  }, []);

  if (erro) return null;
  return <ListaHistoricoAcessos linhas={linhas} />;
}

export function ListaHistoricoAcessos({ linhas }: { linhas: LinhaHistoricoAcesso[] | null }) {
  const [busca, setBusca] = useState("");
  const [todos, setTodos] = useState(false);
  const filtradas = useMemo(() => (linhas ?? []).filter((l) => !busca.trim() || buscaCombina(busca, l.nome) || l.email.toLowerCase().includes(busca.trim().toLowerCase())), [linhas, busca]);
  const visiveis = todos || busca.trim() ? filtradas : filtradas.slice(0, INICIAL);

  return (
    <section className="mt-4 flex flex-col gap-3" aria-labelledby="historico-acessos">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 id="historico-acessos" className="flex items-center gap-2 font-bold text-text">
            <History className="size-4 text-primary" aria-hidden="true" />
            Acessos liberados
          </h3>
          <p className="text-xs text-text-light">Quando cada pessoa pediu acesso, quando foi liberada e por quem. Os mais recentes primeiro.</p>
        </div>
        {linhas && linhas.length > INICIAL ? (
          <div className="flex h-10 w-full items-center gap-2 rounded-[var(--radius)] border border-border bg-bg-card px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 sm:w-64">
            <Search className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nome ou e-mail" aria-label="Buscar nos acessos liberados" className="w-full bg-transparent text-sm text-text outline-none placeholder:text-text-muted" />
          </div>
        ) : null}
      </div>

      {linhas === null ? (
        <Card className="flex flex-col gap-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      ) : linhas.length === 0 ? (
        <p className="rounded-[var(--radius)] bg-bg-inset/60 px-3 py-2.5 text-sm text-text-light">Nenhum acesso liberado pelo portal ainda.</p>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.7fr)] gap-3 border-b border-border bg-bg-inset/50 px-4 py-2 text-xs font-semibold text-text-light md:grid">
            <span>Pessoa</span>
            <span>Pediu em</span>
            <span>Liberado em</span>
            <span className="text-right">Esperou</span>
          </div>
          {visiveis.length === 0 ? (
            <p className="px-4 py-3 text-sm text-text-light">Ninguém com esse nome ou e-mail.</p>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {visiveis.map((l) => (
                <li key={l.uid} className="grid gap-x-3 gap-y-1 px-4 py-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.7fr)] md:items-center">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-text">{l.nome}</p>
                    <p className="truncate text-xs text-text-light">{l.email}</p>
                  </div>
                  <p className="text-xs text-text-secondary md:text-sm">
                    <span className="text-text-muted md:hidden">Pediu em </span>
                    {l.solicitadoEm ? dataHora(l.solicitadoEm) : "sem registro"}
                  </p>
                  <div className="text-xs text-text-secondary md:text-sm">
                    <p>
                      <span className="text-text-muted md:hidden">Liberado em </span>
                      {l.liberadoEm ? dataHora(l.liberadoEm) : "sem registro"}
                    </p>
                    {l.liberadoPorNome ? <p className="truncate text-xs text-text-light">por {l.liberadoPorNome.split(" ").slice(0, 2).join(" ")}</p> : null}
                  </div>
                  <p className={cn("text-xs tabular-nums text-text-secondary md:text-right md:text-sm", l.espera === null && "hidden md:block")}>
                    <span className="text-text-muted md:hidden">Esperou </span>
                    {l.espera !== null ? textoDaEspera(l.espera) : "—"}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {!todos && !busca.trim() && filtradas.length > INICIAL ? (
            <button type="button" onClick={() => setTodos(true)} className="flex min-h-11 w-full items-center justify-center gap-1.5 border-t border-border text-sm font-semibold text-primary hover:bg-bg-inset/60">
              Ver todos os {filtradas.length}
              <ChevronDown className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </Card>
      )}
    </section>
  );
}
