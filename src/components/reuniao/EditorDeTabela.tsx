"use client";

import { useRef, useState, type ClipboardEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Rows3, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import {
  MAX_COLUNAS,
  MAX_GRUPOS,
  MAX_LINHAS_TABELA,
  SITUACOES,
  TIPOS_DE_COLUNA,
  lerSituacao,
  linhaVazia,
  matrizDoTexto,
  novaColuna,
  totalDeLinhas,
  type CelulaTabela,
  type DadosDaTabela,
  type GrupoTabela,
  type TipoColuna,
} from "@/lib/tabelaNoSlide";

const campo = "h-9 w-full min-w-0 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2 text-sm text-text outline-none placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/15";
const botaoIcone = "flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-text-light hover:bg-bg-inset hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-35";

/**
 * Os dados de uma tabela do slide, como numa planilha: colunas com tipo,
 * grupos e linhas. Colar várias células do Excel ou do Sheets numa célula
 * preenche a partir dela. Serve também para revisar o que a IA leu de um print.
 */
export function EditorDeTabela({
  inicial,
  imagens,
  enviarImagem,
  aviso,
  rotuloAplicar,
  onAplicar,
  onCancelar,
}: {
  inicial: DadosDaTabela;
  /** Imagens já carregadas da reunião (miniaturas das logos). */
  imagens: Record<string, string>;
  /** Envia uma logo escolhida e devolve o id dela. */
  enviarImagem?: (arquivo: File) => Promise<string>;
  /** Aviso no topo (ex.: "Confira os números que a IA leu"). */
  aviso?: ReactNode;
  rotuloAplicar: string;
  onAplicar: (d: DadosDaTabela) => void;
  onCancelar: () => void;
}) {
  const [d, setD] = useState<DadosDaTabela>(inicial);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Logos escolhidas agora (ainda não estão no mapa de imagens da reunião).
  const [novas, setNovas] = useState<Record<string, string>>({});
  const todas = { ...imagens, ...novas };
  const arquivo = useRef<HTMLInputElement>(null);
  const destinoDaLogo = useRef<{ g: number; l: number; c: number } | null>(null);
  const total = totalDeLinhas(d);
  const variosGrupos = d.grupos.length > 1 || d.grupos.some((g) => g.titulo);

  const mudarGrupo = (gi: number, f: (g: GrupoTabela) => GrupoTabela) => setD((x) => ({ ...x, grupos: x.grupos.map((g, i) => (i === gi ? f(g) : g)) }));
  const mudarCelula = (gi: number, li: number, ci: number, c: Partial<CelulaTabela>) =>
    mudarGrupo(gi, (g) => ({ ...g, linhas: g.linhas.map((l, i) => (i === li ? l.map((x, j) => (j === ci ? limpar({ ...x, ...c }) : x)) : l)) }));

  function mudarTipo(ci: number, tipo: TipoColuna) {
    setD((x) => ({
      ...x,
      colunas: x.colunas.map((c, i) => (i === ci ? { ...novaColuna(tipo, c.titulo) } : c)),
      // Virou "situação": o que já estava escrito vira o ícone quando dá.
      grupos: x.grupos.map((g) => ({ ...g, linhas: g.linhas.map((l) => l.map((cel, j) => (j === ci && tipo === "situacao" ? { t: lerSituacao(cel.t) ?? "" } : cel))) })),
    }));
  }
  function addColuna() {
    if (d.colunas.length >= MAX_COLUNAS) return;
    setD((x) => ({ ...x, colunas: [...x.colunas, novaColuna("texto")], grupos: x.grupos.map((g) => ({ ...g, linhas: g.linhas.map((l) => [...l, { t: "" }]) })) }));
  }
  function tirarColuna(ci: number) {
    if (d.colunas.length <= 1) return;
    setD((x) => ({ ...x, colunas: x.colunas.filter((_, i) => i !== ci), grupos: x.grupos.map((g) => ({ ...g, linhas: g.linhas.map((l) => l.filter((_, i) => i !== ci)) })) }));
  }
  function moverColuna(ci: number, dir: -1 | 1) {
    const cj = ci + dir;
    if (cj < 0 || cj >= d.colunas.length) return;
    const troca = <T,>(a: T[]) => {
      const n = [...a];
      [n[ci], n[cj]] = [n[cj], n[ci]];
      return n;
    };
    setD((x) => ({ ...x, colunas: troca(x.colunas), grupos: x.grupos.map((g) => ({ ...g, linhas: g.linhas.map(troca) })) }));
  }
  const addLinha = (gi: number) => total < MAX_LINHAS_TABELA && mudarGrupo(gi, (g) => ({ ...g, linhas: [...g.linhas, linhaVazia(d.colunas.length)] }));
  const tirarLinha = (gi: number, li: number) => mudarGrupo(gi, (g) => ({ ...g, linhas: g.linhas.filter((_, i) => i !== li) }));
  function moverLinha(gi: number, li: number, dir: -1 | 1) {
    mudarGrupo(gi, (g) => {
      const lj = li + dir;
      if (lj < 0 || lj >= g.linhas.length) return g;
      const n = [...g.linhas];
      [n[li], n[lj]] = [n[lj], n[li]];
      return { ...g, linhas: n };
    });
  }
  function addGrupo() {
    if (d.grupos.length >= MAX_GRUPOS || total >= MAX_LINHAS_TABELA) return;
    setD((x) => ({
      ...x,
      // O primeiro grupo ganha um nome para os dois ficarem separados.
      grupos: [...x.grupos.map((g, i) => (i === 0 && !g.titulo ? { ...g, titulo: "Grupo 1" } : g)), { titulo: `Grupo ${x.grupos.length + 1}`, linhas: [linhaVazia(x.colunas.length)] }],
    }));
  }
  const tirarGrupo = (gi: number) => d.grupos.length > 1 && setD((x) => ({ ...x, grupos: x.grupos.filter((_, i) => i !== gi) }));

  /** Várias células coladas (do Excel/Sheets) preenchem a partir desta, criando linhas se precisar. */
  function colar(e: ClipboardEvent<HTMLInputElement>, gi: number, li: number, ci: number) {
    const texto = e.clipboardData.getData("text/plain");
    if (!texto.includes("\t") && !texto.trim().includes("\n")) return;
    e.preventDefault();
    const m = matrizDoTexto(texto);
    mudarGrupo(gi, (g) => {
      const linhas = [...g.linhas];
      const cabe = Math.max(0, MAX_LINHAS_TABELA - (total - g.linhas.length));
      m.forEach((valores, k) => {
        const i = li + k;
        if (i >= cabe) return;
        while (linhas.length <= i) linhas.push(linhaVazia(d.colunas.length));
        linhas[i] = linhas[i].map((cel, j) => {
          const v = valores[j - ci];
          if (j < ci || v === undefined) return cel;
          return d.colunas[j].tipo === "situacao" ? { ...cel, t: lerSituacao(v) ?? "" } : { ...cel, t: v.slice(0, 120) };
        });
      });
      return { ...g, linhas };
    });
  }

  async function aoEscolherLogo(f?: File) {
    const alvo = destinoDaLogo.current;
    if (!f || !alvo || !enviarImagem) return;
    const chave = `${alvo.g}-${alvo.l}-${alvo.c}`;
    setEnviando(chave);
    setErro(null);
    try {
      const id = await enviarImagem(f);
      const url = await new Promise<string>((ok, falha) => {
        const leitor = new FileReader();
        leitor.onload = () => ok(String(leitor.result));
        leitor.onerror = () => falha(new Error("Não foi possível abrir a logo."));
        leitor.readAsDataURL(f);
      });
      setNovas((n) => ({ ...n, [id]: url }));
      mudarCelula(alvo.g, alvo.l, alvo.c, { img: id });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível enviar a logo.");
    } finally {
      setEnviando(null);
      if (arquivo.current) arquivo.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {aviso}
      <div className="flex flex-wrap items-center gap-2">
        <label className="mr-auto inline-flex min-h-9 items-center gap-2 text-sm text-text">
          <input type="checkbox" checked={d.cabecalho} onChange={(e) => setD({ ...d, cabecalho: e.target.checked })} className="size-4 accent-[var(--color-primary)]" />
          Mostrar os nomes das colunas
        </label>
        <Button size="sm" variant="secondary" onClick={addColuna} disabled={d.colunas.length >= MAX_COLUNAS}>
          <Plus className="size-4" aria-hidden="true" />
          Coluna
        </Button>
        <Button size="sm" variant="secondary" onClick={addGrupo} disabled={d.grupos.length >= MAX_GRUPOS || total >= MAX_LINHAS_TABELA} title="Separar as linhas em partes com título (ex.: Time Corrida e Time Bike)">
          <Rows3 className="size-4" aria-hidden="true" />
          Grupo
        </Button>
      </div>

      <div className="max-h-[min(60vh,560px)] overflow-auto rounded-[var(--radius)] border border-border">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-10 bg-bg-inset">
            <tr>
              {d.colunas.map((c, ci) => (
                <th key={ci} scope="col" className="min-w-48 border-b border-border p-2 text-left align-top font-normal">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-0.5">
                      <input value={c.titulo} onChange={(e) => setD({ ...d, colunas: d.colunas.map((x, i) => (i === ci ? { ...x, titulo: e.target.value.slice(0, 40) } : x)) })} placeholder={`Coluna ${ci + 1}`} aria-label={`Nome da coluna ${ci + 1}`} className={cn(campo, "flex-1 font-semibold")} />
                      <button type="button" onClick={() => tirarColuna(ci)} disabled={d.colunas.length <= 1} aria-label={`Tirar a coluna ${ci + 1}`} title="Tirar a coluna" className={cn(botaoIcone, "size-7 hover:bg-danger/10 hover:text-danger")}>
                        <X className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <select value={c.tipo} onChange={(e) => mudarTipo(ci, e.target.value as TipoColuna)} aria-label={`Tipo da coluna ${ci + 1}`} title={TIPOS_DE_COLUNA.find((t) => t.id === c.tipo)?.dica} className={cn(campo, "h-8 flex-1 text-xs")}>
                        {TIPOS_DE_COLUNA.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.nome}
                          </option>
                        ))}
                      </select>
                      <button type="button" onClick={() => moverColuna(ci, -1)} disabled={ci === 0} aria-label="Coluna para a esquerda" title="Para a esquerda" className={cn(botaoIcone, "size-7")}>
                        <ArrowUp className="size-3.5 -rotate-90" aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => moverColuna(ci, 1)} disabled={ci === d.colunas.length - 1} aria-label="Coluna para a direita" title="Para a direita" className={cn(botaoIcone, "size-7")}>
                        <ArrowUp className="size-3.5 rotate-90" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </th>
              ))}
              <th scope="col" className="w-24 border-b border-border p-2">
                <span className="sr-only">Ações da linha</span>
              </th>
            </tr>
          </thead>
          {d.grupos.map((g, gi) => (
            <tbody key={gi}>
              {variosGrupos ? (
                <tr>
                  <td colSpan={d.colunas.length + 1} className="border-b border-border bg-primary-subtle/40 p-2">
                    <div className="flex items-center gap-2">
                      <input value={g.titulo} onChange={(e) => mudarGrupo(gi, (x) => ({ ...x, titulo: e.target.value.slice(0, 120) }))} placeholder="Título do grupo (ex.: Time Corrida)" aria-label={`Título do grupo ${gi + 1}`} className={cn(campo, "max-w-sm font-semibold")} />
                      <button type="button" onClick={() => tirarGrupo(gi)} disabled={d.grupos.length <= 1} aria-label={`Tirar o grupo ${g.titulo || gi + 1}`} title="Tirar o grupo (e as linhas dele)" className={cn(botaoIcone, "hover:bg-danger/10 hover:text-danger")}>
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ) : null}
              {g.linhas.map((l, li) => (
                <tr key={li} className="group align-top">
                  {d.colunas.map((col, ci) => {
                    const cel = l[ci] ?? { t: "" };
                    const chave = `${gi}-${li}-${ci}`;
                    const rotulo = `${col.titulo || `Coluna ${ci + 1}`}, linha ${li + 1}${variosGrupos && g.titulo ? ` de ${g.titulo}` : ""}`;
                    return (
                      <td key={ci} className="border-b border-border p-1.5">
                        {col.tipo === "situacao" ? (
                          <select value={cel.t} onChange={(e) => mudarCelula(gi, li, ci, { t: e.target.value })} aria-label={rotulo} className={campo}>
                            {SITUACOES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.simbolo} {s.nome}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1">
                              {col.tipo === "imagem" ? (
                                cel.img && todas[cel.img] ? (
                                  <span className="relative flex h-9 w-14 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-border bg-white p-0.5">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={todas[cel.img]} alt="" className="max-h-full max-w-full object-contain" />
                                    <button type="button" onClick={() => mudarCelula(gi, li, ci, { img: undefined })} aria-label="Tirar a logo" title="Tirar a logo" className="absolute -right-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-navy text-white">
                                      <X className="size-2.5" aria-hidden="true" />
                                    </button>
                                  </span>
                                ) : enviarImagem ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      destinoDaLogo.current = { g: gi, l: li, c: ci };
                                      arquivo.current?.click();
                                    }}
                                    aria-label={`Escolher a logo: ${rotulo}`}
                                    title="Escolher a logo"
                                    className={cn(botaoIcone, "h-9 border border-dashed border-border")}
                                  >
                                    {enviando === chave ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-4" aria-hidden="true" />}
                                  </button>
                                ) : null
                              ) : null}
                              <input
                                value={cel.t}
                                onChange={(e) => mudarCelula(gi, li, ci, { t: e.target.value.slice(0, 120) })}
                                onPaste={(e) => colar(e, gi, li, ci)}
                                aria-label={rotulo}
                                placeholder={col.tipo === "imagem" ? "Nome (aparece sem logo)" : undefined}
                                inputMode={col.tipo === "numero" ? "decimal" : undefined}
                                className={cn(campo, col.tipo === "numero" && "text-right tabular-nums")}
                              />
                            </div>
                            {col.tipo === "texto" || col.tipo === "imagem" || col.tipo === "local" ? (
                              // Linha de baixo: só aparece com algo escrito ou com a linha em foco, para a grade ficar limpa.
                              <input value={cel.sub ?? ""} onChange={(e) => mudarCelula(gi, li, ci, { sub: e.target.value.slice(0, 80) })} placeholder="Linha de baixo (opcional)" aria-label={`Linha de baixo: ${rotulo}`} className={cn(campo, "h-7 text-xs", !cel.sub && "hidden group-focus-within:block")} />
                            ) : null}
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="border-b border-border p-1.5">
                    <div className="flex items-center">
                      <button type="button" onClick={() => moverLinha(gi, li, -1)} disabled={li === 0} aria-label="Subir a linha" title="Subir" className={botaoIcone}>
                        <ArrowUp className="size-3.5" aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => moverLinha(gi, li, 1)} disabled={li === g.linhas.length - 1} aria-label="Descer a linha" title="Descer" className={botaoIcone}>
                        <ArrowDown className="size-3.5" aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => tirarLinha(gi, li)} disabled={total <= 1} aria-label="Tirar a linha" title="Tirar a linha" className={cn(botaoIcone, "hover:bg-danger/10 hover:text-danger")}>
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan={d.colunas.length + 1} className="border-b border-border p-1.5">
                  <button type="button" onClick={() => addLinha(gi)} disabled={total >= MAX_LINHAS_TABELA} className="inline-flex min-h-8 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 text-xs font-semibold text-primary hover:bg-primary-subtle disabled:opacity-40">
                    <Plus className="size-3.5" aria-hidden="true" />
                    Linha{variosGrupos && g.titulo ? ` em ${g.titulo}` : ""}
                  </button>
                </td>
              </tr>
            </tbody>
          ))}
        </table>
      </div>

      <p className="text-xs text-text-light">
        Dica: copie células do Excel ou do Google Sheets e cole numa célula daqui para preencher várias de uma vez. {total} de {MAX_LINHAS_TABELA} linhas.
      </p>
      {erro ? (
        <p role="alert" className="text-sm text-danger">
          {erro}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button onClick={() => onAplicar(d)}>{rotuloAplicar}</Button>
      </div>
      <input ref={arquivo} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void aoEscolherLogo(e.target.files?.[0])} />
    </div>
  );
}

function limpar(c: CelulaTabela): CelulaTabela {
  return { t: c.t, ...(c.sub?.trim() ? { sub: c.sub } : {}), ...(c.img ? { img: c.img } : {}) };
}
