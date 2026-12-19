"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { Building2, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { logAudit } from "@/lib/audit";
import { plural } from "@/lib/format";
import { useActiveSession } from "@/lib/session/SessionProvider";
import { useToast } from "@/components/ui/Toast";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  DOC_EMPRESAS_DO_GRUPO,
  LIMITE_NOME_EMPRESA,
  empresasForaDaLista,
  encontrarEmpresa,
  limparNomeEmpresa,
  normalizarEmpresas,
} from "@/lib/empresasDoGrupo";
import type { AtletaDoc } from "@/lib/types";

/** Configurações › Empresas do grupo: a lista de escolha do pedido da fila de espera. */
export function EmpresasTab() {
  const { uid, atleta: autor } = useActiveSession();
  const { show } = useToast();
  const [lista, setLista] = useState<string[] | null>(null);
  const [atletas, setAtletas] = useState<AtletaDoc[]>([]);
  const [nova, setNova] = useState("");
  const [erroNova, setErroNova] = useState("");
  const [editando, setEditando] = useState<{ original: string; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const parar = onSnapshot(
      doc(db, "configuracoes", DOC_EMPRESAS_DO_GRUPO),
      (snap) => setLista(normalizarEmpresas(snap.data()?.lista)),
      () => setLista([]),
    );
    const pararAtletas = onSnapshot(
      collection(db, "atletas"),
      (snap) => setAtletas(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AtletaDoc)),
      () => setAtletas([]),
    );
    return () => {
      parar();
      pararAtletas();
    };
  }, []);

  const empresas = useMemo(() => lista ?? [], [lista]);
  const usoPorEmpresa = useMemo(() => {
    const uso = new Map<string, number>();
    for (const a of atletas) {
      const daLista = a.empresa ? encontrarEmpresa(a.empresa, empresas) : null;
      if (daLista) uso.set(daLista, (uso.get(daLista) ?? 0) + 1);
    }
    return uso;
  }, [atletas, empresas]);
  const doCadastro = useMemo(() => empresasForaDaLista(atletas.map((a) => a.empresa), empresas), [atletas, empresas]);

  async function salvar(novaLista: string[], resumo: string) {
    setSalvando(true);
    try {
      const limpa = normalizarEmpresas(novaLista);
      await setDoc(doc(db, "configuracoes", DOC_EMPRESAS_DO_GRUPO), { lista: limpa, atualizadoEm: serverTimestamp(), atualizadoPor: uid }, { merge: true });
      void logAudit({
        acao: "configurar_empresas",
        entidade: "configuracoes",
        entidadeId: DOC_EMPRESAS_DO_GRUPO,
        dados: { resumo, total: limpa.length },
        criadoPor: uid,
        criadoPorNome: autor.nome,
      });
      return true;
    } catch {
      show("error", "Não foi possível salvar a lista agora. Tente de novo.");
      return false;
    } finally {
      setSalvando(false);
    }
  }

  async function adicionar(e?: FormEvent) {
    e?.preventDefault();
    const nome = limparNomeEmpresa(nova);
    if (!nome) return setErroNova("Digite o nome da empresa.");
    const repetida = encontrarEmpresa(nome, empresas);
    if (repetida) return setErroNova(`"${repetida}" já está na lista.`);
    if (await salvar([...empresas, nome], `Adicionou ${nome}`)) {
      setNova("");
      show("success", `${nome} adicionada.`);
    }
  }

  async function renomear() {
    if (!editando) return;
    const nome = limparNomeEmpresa(editando.texto);
    if (!nome || nome === editando.original) return setEditando(null);
    const repetida = encontrarEmpresa(nome, empresas.filter((e) => e !== editando.original));
    if (repetida) return show("error", `"${repetida}" já está na lista.`);
    if (await salvar([...empresas.filter((e) => e !== editando.original), nome], `Renomeou ${editando.original} para ${nome}`)) {
      setEditando(null);
      const usam = usoPorEmpresa.get(editando.original) ?? 0;
      show("success", usam ? `Renomeada. O cadastro dos ${plural(usam, "atleta", "atletas")} continua com o nome antigo; corrija em Atletas › Editar em tabela.` : "Renomeada.");
    }
  }

  async function remover(nome: string) {
    if (await salvar(empresas.filter((e) => e !== nome), `Removeu ${nome}`)) show("success", `${nome} saiu da lista. O cadastro dos atletas não muda.`);
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="text-base font-bold text-text">Empresas do grupo</h2>
          <p className="mt-0.5 text-sm text-text-light [text-wrap:pretty]">
            Quem pede vaga na fila de espera escolhe a empresa nesta lista. Enquanto ela estiver vazia, a pessoa digita o nome.
          </p>
        </div>

        <form onSubmit={adicionar} className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="flex-1">
            <TextField
              label="Nova empresa"
              placeholder="Ex: Energisa MG"
              icon={<Building2 className="size-[18px]" aria-hidden="true" />}
              value={nova}
              maxLength={LIMITE_NOME_EMPRESA}
              onChange={(e) => {
                setNova(e.target.value);
                if (erroNova) setErroNova("");
              }}
              error={erroNova || undefined}
            />
          </div>
          <Button type="submit" loading={salvando && !editando} className="sm:mt-[26px]">
            <Plus className="size-4" aria-hidden="true" />
            Adicionar
          </Button>
        </form>

        {lista === null ? (
          <p className="text-sm text-text-light">Carregando…</p>
        ) : empresas.length === 0 ? (
          <EmptyState icon={Building2} title="Nenhuma empresa ainda" description="Adicione as empresas acima ou traga as que já estão no cadastro dos atletas." />
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-[var(--radius)] border border-border">
            {empresas.map((empresa) => {
              const emEdicao = editando?.original === empresa;
              const uso = usoPorEmpresa.get(empresa) ?? 0;
              return (
                <li key={empresa} className="flex min-h-12 items-center gap-2 px-3 py-1.5">
                  {emEdicao ? (
                    <form
                      className="flex flex-1 items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void renomear();
                      }}
                    >
                      <input
                        autoFocus
                        aria-label={`Novo nome para ${empresa}`}
                        value={editando.texto}
                        maxLength={LIMITE_NOME_EMPRESA}
                        onChange={(e) => setEditando({ original: empresa, texto: e.target.value })}
                        onKeyDown={(e) => e.key === "Escape" && setEditando(null)}
                        className="h-9 flex-1 rounded-[var(--radius-sm)] border border-primary bg-bg px-2.5 text-sm text-text outline-none"
                      />
                      <Button type="submit" size="sm" loading={salvando} aria-label="Salvar o nome">
                        <Check className="size-4" aria-hidden="true" />
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditando(null)} aria-label="Cancelar">
                        <X className="size-4" aria-hidden="true" />
                      </Button>
                    </form>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-text">{empresa}</span>
                      <span className="shrink-0 text-xs tabular-nums text-text-light">{uso ? plural(uso, "atleta", "atletas") : "sem atletas"}</span>
                      <Button size="sm" variant="ghost" onClick={() => setEditando({ original: empresa, texto: empresa })} aria-label={`Renomear ${empresa}`} title="Renomear">
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => remover(empresa)} disabled={salvando} aria-label={`Remover ${empresa}`} title="Remover da lista">
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </Button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {doCadastro.length ? (
        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-text">Encontradas no cadastro dos atletas</h3>
              <p className="mt-0.5 text-xs text-text-light">Empresas já digitadas nos cadastros que ainda não estão na lista.</p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              loading={salvando}
              onClick={async () => {
                if (await salvar([...empresas, ...doCadastro.map((e) => e.nome)], `Trouxe ${doCadastro.length} do cadastro`))
                  show("success", `${plural(doCadastro.length, "empresa adicionada", "empresas adicionadas")}.`);
              }}
            >
              Adicionar todas
            </Button>
          </div>
          <ul className="flex flex-wrap gap-2">
            {doCadastro.map((e) => (
              <li key={e.nome}>
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => salvar([...empresas, e.nome], `Trouxe ${e.nome} do cadastro`)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-bg px-3 text-sm text-text transition-colors hover:border-primary/50 hover:bg-primary-subtle disabled:opacity-60"
                >
                  <Plus className="size-3.5 text-primary" aria-hidden="true" />
                  {e.nome}
                  <span className="text-xs text-text-light">· {e.atletas}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
