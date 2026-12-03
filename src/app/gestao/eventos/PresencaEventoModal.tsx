"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { ArrowRight, Check, Plus, QrCode, Search, Smartphone, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { AvatarPessoa } from "@/components/atletas/AvatarAtleta";
import { db } from "@/lib/firebase";
import { cn } from "@/lib/cn";
import { formatShortDate, plural } from "@/lib/format";
import { modalidadeFromEquipe, modalidadeLabel } from "@/lib/labels";
import { buscaCombina } from "@/lib/semelhancaNome";
import { useActiveSession } from "@/lib/session/SessionProvider";
import type { AtletaDoc, EventoDoc } from "@/lib/types";

/**
 * Quem realmente foi ao evento: os confirmados com "foi / faltou" e quem
 * apareceu sem confirmar. Salvar marca o evento como realizado; depois, os
 * pontos saem em "Lançar pontos" com quem foi já marcado.
 */
export function PresencaEventoModal({ evento, atletas, onClose }: { evento: EventoDoc | null; atletas: AtletaDoc[] | null; onClose: () => void }) {
  const { show } = useToast();
  const { atleta: autor } = useActiveSession();
  const confirmados = useMemo(() => evento?.inscritos ?? [], [evento]);
  const peloApp = useMemo(() => new Set(evento?.presenca?.peloApp ?? []), [evento]);
  // Primeira conferência: começa com quem confirmou (e quem registrou no QR) marcado.
  const [foram, setForam] = useState<Set<string>>(() =>
    new Set(evento?.presenca?.conferidoEm ? evento.presenca.foram : [...confirmados, ...(evento?.presenca?.foram ?? [])]),
  );
  const [busca, setBusca] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);

  const porId = useMemo(() => new Map((atletas ?? []).map((a) => [a.id, a])), [atletas]);
  const pessoa = (id: string) => {
    const a = porId.get(id);
    return { id, nome: a?.nome ?? "Atleta", modalidade: a ? modalidadeFromEquipe(a.equipe) : null };
  };
  const ordenar = (ids: string[]) => ids.map(pessoa).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const listaConfirmados = ordenar(confirmados);
  const semConfirmar = ordenar([...foram].filter((id) => !confirmados.includes(id)));
  const faltaram = confirmados.filter((id) => !foram.has(id)).length;

  // Quem pode ser incluído: ativo, da modalidade do evento, ainda não está na lista.
  const sugestoes = useMemo(() => {
    if (!evento || busca.trim().length < 2) return [];
    return (atletas ?? [])
      .filter((a) => a.ativo && (evento.modalidade === "ambas" || a.equipe === evento.modalidade))
      .filter((a) => !foram.has(a.id) && !confirmados.includes(a.id) && buscaCombina(busca, a.nome))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      .slice(0, 6);
  }, [atletas, busca, confirmados, evento, foram]);

  const alternar = (id: string) =>
    setForam((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });

  async function salvar() {
    if (!evento) return;
    setSalvando(true);
    try {
      const lista = [...foram];
      await updateDoc(doc(db, "agenda_eventos", evento.id), {
        presenca: {
          foram: lista,
          peloApp: [...peloApp].filter((id) => foram.has(id)),
          conferidoEm: new Date().toISOString(),
          conferidoPorNome: autor.nome,
        },
        realizado: true,
        atualizadoEm: serverTimestamp(),
      });
      setSalvo(true);
      show("success", `Presença salva: ${plural(lista.length, "pessoa foi", "pessoas foram")}.`);
    } catch {
      show("error", "Não foi possível salvar agora. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  const linhaPessoa = (p: ReturnType<typeof pessoa>, acao: React.ReactNode, apagada = false) => (
    <li key={p.id} className="flex min-h-14 items-center gap-3 px-3 py-2">
      <AvatarPessoa pessoa={{ id: p.id, porId: true }} nome={p.nome} className={cn("size-9 text-xs", apagada && "opacity-50")} />
      <span className={cn("min-w-0 flex-1", apagada && "opacity-60")}>
        <span className="block truncate text-sm font-semibold text-text">{p.nome}</span>
        <span className="flex items-center gap-1.5 text-xs text-text-light">
          {p.modalidade ? modalidadeLabel[p.modalidade] : "—"}
          {peloApp.has(p.id) ? (
            <span className="inline-flex items-center gap-0.5 font-medium text-primary">
              · <Smartphone className="size-3" aria-hidden="true" /> registrou pelo QR
            </span>
          ) : null}
        </span>
      </span>
      {acao}
    </li>
  );

  return (
    <Modal
      open={!!evento}
      onClose={onClose}
      size="lg"
      title="Quem foi"
      description={evento ? `${evento.titulo} · ${formatShortDate(evento.data)}` : undefined}
      mobileSheet
      footer={
        salvo ? (
          <>
            <Button variant="ghost" onClick={onClose}>
              Fechar
            </Button>
            <Link
              href={`/gestao/pontuacao?evento=${encodeURIComponent(evento?.id ?? "")}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius)] bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Lançar pontos de quem foi
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button loading={salvando} onClick={() => void salvar()}>
              Salvar presença
            </Button>
          </>
        )
      }
    >
      {evento ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-text-light">
              <strong className="font-semibold text-text">{plural(foram.size, "foi", "foram")}</strong>
              {faltaram ? ` · ${plural(faltaram, "faltou", "faltaram")}` : ""}
              {semConfirmar.length ? ` · ${semConfirmar.length} sem ter confirmado` : ""}
            </p>
            <Link href={`/gestao/eventos/${evento.id}/presenca`} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              <QrCode className="size-4" aria-hidden="true" />
              QR code para o local
            </Link>
          </div>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-text">Confirmaram · {confirmados.length}</h3>
            {listaConfirmados.length === 0 ? (
              <p className="rounded-[var(--radius)] bg-bg-inset/60 px-3 py-2.5 text-sm text-text-light">Ninguém tinha confirmado. Inclua abaixo quem foi.</p>
            ) : (
              <>
                {!evento.presenca?.conferidoEm ? <p className="-mt-1 text-xs text-text-light">Todos começam como “foi”: toque em quem faltou.</p> : null}
                <ul className="divide-y divide-border-subtle rounded-[var(--radius)] border border-border">
                  {listaConfirmados.map((p) => {
                    const foi = foram.has(p.id);
                    return linhaPessoa(
                      p,
                      <button
                        type="button"
                        onClick={() => alternar(p.id)}
                        aria-pressed={foi}
                        aria-label={`${p.nome}: ${foi ? "foi" : "faltou"}`}
                        className={cn(
                          "inline-flex min-h-9 w-24 shrink-0 items-center justify-center gap-1 rounded-full border text-xs font-semibold transition-colors",
                          foi ? "border-success/40 bg-success/10 text-success" : "border-border bg-bg-card text-text-light hover:text-text",
                        )}
                      >
                        {foi ? <Check className="size-3.5" aria-hidden="true" /> : <X className="size-3.5" aria-hidden="true" />}
                        {foi ? "Foi" : "Faltou"}
                      </button>,
                      !foi,
                    );
                  })}
                </ul>
              </>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-text">Foram sem ter confirmado · {semConfirmar.length}</h3>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar atleta para incluir"
                aria-label="Buscar atleta para incluir"
                className="min-h-11 w-full rounded-[var(--radius)] border border-border bg-bg-card pl-9 pr-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            {sugestoes.length > 0 ? (
              <ul className="divide-y divide-border-subtle rounded-[var(--radius)] border border-primary/30 bg-primary-subtle/30">
                {sugestoes.map((a) =>
                  linhaPessoa(
                    pessoa(a.id),
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        alternar(a.id);
                        setBusca("");
                      }}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      Incluir
                    </Button>,
                  ),
                )}
              </ul>
            ) : busca.trim().length >= 2 ? (
              <p className="text-xs text-text-light">Ninguém da modalidade do evento com esse nome (ou já está na lista).</p>
            ) : null}
            {semConfirmar.length > 0 ? (
              <ul className="divide-y divide-border-subtle rounded-[var(--radius)] border border-border">
                {semConfirmar.map((p) =>
                  linhaPessoa(
                    p,
                    <button
                      type="button"
                      onClick={() => alternar(p.id)}
                      aria-label={`Tirar ${p.nome}`}
                      className="flex size-9 shrink-0 items-center justify-center rounded text-text-muted hover:bg-danger/10 hover:text-danger"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>,
                  ),
                )}
              </ul>
            ) : null}
          </section>
        </div>
      ) : null}
    </Modal>
  );
}
