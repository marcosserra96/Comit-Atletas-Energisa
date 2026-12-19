"use client";

import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { CircleAlert, IdCard, Lock, Undo2 } from "lucide-react";
import { db } from "@/lib/firebase";
import { atletaPublicoRef } from "@/lib/publicAthletes";
import { addAuditToBatch } from "@/lib/audit";
import { dataIsoLocal } from "@/lib/date";
import { equipeLabel, isWaitlisted } from "@/lib/labels";
import { plural } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useActiveSession } from "@/lib/session/SessionProvider";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  COLUNAS_DA_PLANILHA,
  SEXO_TEXTO,
  blocoColado,
  colarBloco,
  estadoDaCelula,
  lerCelula,
  lerSexo,
  resumirAlteracoes,
  type Alteracoes,
  type CampoEditavel,
} from "@/lib/atletasPlanilha";
import type { AtletaDoc } from "@/lib/types";
import { useEmpresasDoGrupo } from "@/lib/useEmpresasDoGrupo";
import { encontrarEmpresa } from "@/lib/empresasDoGrupo";

/** Operações por lote do Firestore (cada atleta usa até 3: cadastro, público e auditoria). */
const ATLETAS_POR_LOTE = 150;

interface Props {
  /** Linhas visíveis (já filtradas). */
  linhas: AtletaDoc[];
  /** Todos os atletas: sugestões e alterações de quem saiu do filtro. */
  todos: AtletaDoc[];
  alteracoes: Alteracoes;
  setAlteracoes: (atualizar: (atual: Alteracoes) => Alteracoes) => void;
  onAbrirFicha: (atleta: AtletaDoc) => void;
}

function distintos(atletas: AtletaDoc[], campo: "empresa" | "localidade") {
  const vistos = new Map<string, string>();
  for (const a of atletas) {
    const v = a[campo]?.trim();
    if (v && !vistos.has(v.toLowerCase())) vistos.set(v.toLowerCase(), v);
  }
  return [...vistos.values()].sort((x, y) => x.localeCompare(y, "pt-BR"));
}

export function AtletasPlanilha({ linhas, todos, alteracoes, setAlteracoes, onAbrirFicha }: Props) {
  const { uid, atleta: autor } = useActiveSession();
  const { show } = useToast();
  const tabela = useRef<HTMLTableElement>(null);
  const [salvando, setSalvando] = useState(false);
  const hoje = dataIsoLocal();

  const resumo = useMemo(() => resumirAlteracoes(todos, alteracoes, hoje), [todos, alteracoes, hoje]);
  const pendentes = resumo.celulasAlteradas;
  const empresasDoGrupo = useEmpresasDoGrupo();
  // A lista do administrador vem primeiro; depois o que já foi digitado nos cadastros.
  const sugestoes = useMemo(
    () => ({
      empresa: [...new Set([...empresasDoGrupo, ...distintos(todos, "empresa").filter((e) => !encontrarEmpresa(e, empresasDoGrupo))])],
      localidade: distintos(todos, "localidade"),
    }),
    [todos, empresasDoGrupo],
  );
  const ids = useMemo(() => linhas.map((a) => a.id), [linhas]);

  // Sair da página com alterações por salvar: o navegador pergunta antes.
  useEffect(() => {
    if (!pendentes) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [pendentes]);

  function escrever(id: string, campo: CampoEditavel, texto: string) {
    setAlteracoes((atual) => ({ ...atual, [id]: { ...atual[id], [campo]: texto } }));
  }

  function desfazerCelula(id: string, campo: CampoEditavel) {
    setAlteracoes((atual) => {
      if (!atual[id] || !(campo in atual[id])) return atual;
      const { [campo]: _removido, ...resto } = atual[id];
      void _removido;
      const novo = { ...atual };
      if (Object.keys(resto).length) novo[id] = resto;
      else delete novo[id];
      return novo;
    });
  }

  /** Ao sair da célula: arruma o texto (data por extenso) e esquece o que voltou ao original. */
  function aoSair(atleta: AtletaDoc, campo: CampoEditavel) {
    const estado = estadoDaCelula(atleta, campo, alteracoes, hoje);
    if (alteracoes[atleta.id]?.[campo] === undefined) return;
    if (!estado.mudou) return desfazerCelula(atleta.id, campo);
    if (campo === "dataNascimento" && !estado.erro) {
      const lido = lerCelula(campo, estado.texto, hoje);
      if (lido.ok && typeof lido.valor === "string") escrever(atleta.id, campo, lido.valor.split("-").reverse().join("/"));
    }
  }

  function focar(linha: number, coluna: number) {
    const alvo = tabela.current?.querySelector<HTMLElement>(`[data-celula="${linha}:${coluna}"]`);
    if (!alvo) return;
    alvo.focus();
    if (alvo instanceof HTMLInputElement) alvo.select();
  }

  function teclas(e: KeyboardEvent<HTMLElement>, atleta: AtletaDoc, campo: CampoEditavel, linha: number, coluna: number) {
    const ehLista = e.currentTarget instanceof HTMLSelectElement;
    if (e.key === "Enter" || (!ehLista && (e.key === "ArrowDown" || e.key === "ArrowUp"))) {
      e.preventDefault();
      focar(e.key === "ArrowUp" || (e.key === "Enter" && e.shiftKey) ? linha - 1 : linha + 1, coluna);
    } else if (e.key === "Escape") {
      e.preventDefault();
      desfazerCelula(atleta.id, campo);
    }
  }

  function colar(e: ClipboardEvent<HTMLInputElement>, linha: number, coluna: number) {
    const texto = e.clipboardData.getData("text/plain");
    if (!/[\t\n]/.test(texto.replace(/\r?\n$/, ""))) return; // uma célula só: colagem normal
    e.preventDefault();
    const { alteracoes: novas, celulas } = colarBloco(alteracoes, blocoColado(texto), { linha, coluna }, ids);
    setAlteracoes(() => novas);
    show("info", `${plural(celulas, "célula preenchida", "células preenchidas")}. Confira e salve.`);
  }

  async function salvar() {
    if (resumo.erros || !resumo.mudancas.length) return;
    setSalvando(true);
    try {
      for (let i = 0; i < resumo.mudancas.length; i += ATLETAS_POR_LOTE) {
        const lote = writeBatch(db);
        for (const { atleta, patch } of resumo.mudancas.slice(i, i + ATLETAS_POR_LOTE)) {
          lote.update(doc(db, "atletas", atleta.id), { ...patch, atualizadoEm: serverTimestamp() });
          if (patch.nome) lote.set(atletaPublicoRef(atleta.id), { nome: patch.nome }, { merge: true });
          addAuditToBatch(lote, {
            acao: "editar_atleta",
            entidade: "atletas",
            entidadeId: atleta.id,
            dados: { nome: patch.nome ?? atleta.nome, via: "tabela", campos: Object.keys(patch).join(", ") },
            criadoPor: uid,
            criadoPorNome: autor.nome,
          });
        }
        await lote.commit();
      }
      const salvos = resumo.mudancas.length;
      setAlteracoes(() => ({}));
      show("success", `${plural(salvos, "cadastro atualizado", "cadastros atualizados")}.`);
    } catch {
      show("error", "Não foi possível salvar agora. Nada foi perdido: tente de novo.");
    } finally {
      setSalvando(false);
    }
  }

  const atletasAlterados = Object.keys(alteracoes).length;
  const foraDoFiltro = Object.keys(alteracoes).filter((id) => !ids.includes(id)).length;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Card padding="none" className="overflow-hidden">
        <div className="max-h-[70vh] overflow-auto">
          <table ref={tabela} className="w-full border-separate border-spacing-0 text-sm">
            <thead className="sticky top-0 z-20">
              <tr className="text-left text-xs text-text-light">
                {COLUNAS_DA_PLANILHA.map((c, i) => (
                  <th
                    key={c.campo}
                    scope="col"
                    style={{ minWidth: `${c.largura}rem` }}
                    className={cn("border-b border-border bg-bg-subtle px-3 py-2.5 font-bold", i === 0 && "sticky left-0 z-10 border-r")}
                  >
                    <span title={c.dica ? `Formato: ${c.dica}` : undefined}>{c.rotulo}</span>
                  </th>
                ))}
                <th scope="col" className="border-b border-border bg-bg-subtle px-3 py-2.5 font-bold" title="Equipe e situação mudam na ficha, porque mexem no ranking.">
                  <span className="inline-flex items-center gap-1">
                    <Lock className="size-3" aria-hidden="true" />
                    Equipe
                  </span>
                </th>
                <th scope="col" className="w-px border-b border-border bg-bg-subtle px-2 py-2.5">
                  <span className="sr-only">Ficha</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((a, linha) => (
                <tr key={a.id} className="group">
                  {COLUNAS_DA_PLANILHA.map((c, coluna) => {
                    const estado = estadoDaCelula(a, c.campo, alteracoes, hoje);
                    const comum = {
                      "data-celula": `${linha}:${coluna}`,
                      "aria-label": `${c.rotulo} de ${a.nome}`,
                      "aria-invalid": estado.erro ? true : undefined,
                      title: estado.erro ?? undefined,
                      onKeyDown: (e: KeyboardEvent<HTMLElement>) => teclas(e, a, c.campo, linha, coluna),
                      onBlur: () => aoSair(a, c.campo),
                      className: "h-10 w-full bg-transparent px-3 text-sm text-text outline-none placeholder:text-text-muted",
                    };
                    return (
                      <td
                        key={c.campo}
                        className={cn(
                          "relative border-b border-border-subtle p-0 focus-within:z-[5] focus-within:shadow-[inset_0_0_0_2px_var(--color-primary)]",
                          // A 1ª coluna fica fixa por cima das outras, até da célula em edição.
                          coluna === 0 ? "sticky left-0 z-[6] border-r border-r-border bg-bg-card font-semibold" : "bg-bg-card",
                          // Fundo opaco por baixo (a 1ª coluna é fixa e passa por cima das outras ao rolar).
                          estado.mudou && !estado.erro && "[background-image:linear-gradient(var(--color-warning-subtle),var(--color-warning-subtle))]",
                          estado.erro && "[background-image:linear-gradient(var(--color-danger-subtle),var(--color-danger-subtle))] shadow-[inset_0_0_0_1px_var(--color-danger)]",
                        )}
                      >
                        {c.tipo === "sexo" ? (
                          <select {...comum} value={lerSexoOuTexto(estado.texto)} onChange={(e) => escrever(a.id, c.campo, e.target.value)}>
                            {(Object.keys(SEXO_TEXTO) as (keyof typeof SEXO_TEXTO)[]).map((s) => (
                              <option key={s} value={s}>
                                {SEXO_TEXTO[s]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            {...comum}
                            value={estado.texto}
                            onChange={(e) => escrever(a.id, c.campo, e.target.value)}
                            onPaste={(e) => colar(e, linha, coluna)}
                            onFocus={(e) => e.currentTarget.select()}
                            type="text"
                            inputMode={c.tipo === "ano" || c.tipo === "data" ? "numeric" : c.tipo === "email" ? "email" : undefined}
                            list={c.campo === "empresa" ? "sugestoes-empresa" : c.campo === "localidade" ? "sugestoes-localidade" : undefined}
                            placeholder={c.campo === "nome" ? "Nome obrigatório" : (c.dica ?? "—")}
                            size={1}
                            autoComplete="off"
                            spellCheck={c.tipo === "texto"}
                            className={cn(comum.className, (c.tipo === "ano" || c.tipo === "data") && "tabular-nums", coluna === 0 && "font-semibold", estado.erro && "pr-7")}
                          />
                        )}
                        {estado.erro ? <CircleAlert className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-danger" aria-hidden="true" /> : null}
                      </td>
                    );
                  })}
                  <td className="whitespace-nowrap border-b border-border-subtle bg-bg-card px-3 text-xs text-text-light">
                    {equipeLabel[a.equipe]}
                    {isWaitlisted(a.equipe) ? null : !a.ativo ? <span className="text-text-muted"> · inativo</span> : null}
                  </td>
                  <td className="border-b border-border-subtle bg-bg-card px-1">
                    <Button size="sm" variant="ghost" onClick={() => onAbrirFicha(a)} aria-label={`Abrir a ficha de ${a.nome}`} title="Abrir a ficha">
                      <IdCard className="size-3.5" aria-hidden="true" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <datalist id="sugestoes-empresa">
          {sugestoes.empresa.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
        <datalist id="sugestoes-localidade">
          {sugestoes.localidade.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      </Card>

      <div
        className={cn(
          "sticky bottom-3 z-30 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-lg)] border px-4 py-3",
          pendentes ? "border-primary/30 bg-bg-card shadow-[var(--shadow-card)]" : "border-transparent bg-transparent",
        )}
        role="status"
      >
        {pendentes ? (
          <>
            <p className="text-sm text-text">
              <span className="font-semibold">{plural(pendentes, "alteração", "alterações")}</span>
              <span className="text-text-light"> em {plural(atletasAlterados, "atleta", "atletas")}</span>
              {foraDoFiltro ? <span className="text-text-light"> ({foraDoFiltro} fora do filtro atual)</span> : null}
              {resumo.erros ? (
                <span className="ml-2 font-semibold text-danger">
                  · {plural(resumo.erros, "célula para corrigir", "células para corrigir")}
                </span>
              ) : null}
            </p>
            <div className="ml-auto flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setAlteracoes(() => ({}))} disabled={salvando}>
                <Undo2 className="size-3.5" aria-hidden="true" />
                Desfazer tudo
              </Button>
              <Button size="sm" onClick={salvar} loading={salvando} disabled={!!resumo.erros || !resumo.mudancas.length}>
                Salvar alterações
              </Button>
            </div>
          </>
        ) : (
          <p className="text-xs text-text-light [text-wrap:pretty]">
            Clique numa célula e digite. <kbd className="font-sans font-semibold">Enter</kbd> desce, <kbd className="font-sans font-semibold">Tab</kbd> vai para o lado e <kbd className="font-sans font-semibold">Esc</kbd> desfaz a célula. Dá para colar várias células do Excel de uma vez.
          </p>
        )}
      </div>
    </div>
  );
}

/** O select precisa de M, F ou Outro; "Feminino" colado do Excel vira F. */
function lerSexoOuTexto(texto: string) {
  return lerSexo(texto) ?? "Outro";
}
