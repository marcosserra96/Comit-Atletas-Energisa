"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronDown, Download, Sparkles, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { exportToExcel } from "@/lib/excel";
import type { TrimestreSimples } from "@/lib/analises/config";
import type { DadosAnalise } from "@/lib/analises/motor";
import { calcularQuadro, type PedidoDeRelatorio, type QuadroCalculado } from "@/lib/analises/relatorio";
import { BarrasDeitadas, Calor, Cartoes, ColunasOuLinha, Dispersao, formatar, Podio, Rosca } from "./GraficosDoRelatorio";
import { Card } from "@/components/ui/Card";

/** O gráfico do quadro, conforme o visual. */
function Visual({ q }: { q: QuadroCalculado }) {
  switch (q.visual) {
    case "cartoes":
      return <Cartoes cartoes={q.cartoes} />;
    case "barras":
      return <BarrasDeitadas q={q} />;
    case "colunas":
    case "empilhadas":
    case "linha":
      return <ColunasOuLinha q={q} tipo={q.visual} />;
    case "rosca":
      return <Rosca q={q} />;
    case "podio":
      return <Podio q={q} />;
    case "calor":
      return <Calor q={q} />;
    case "dispersao":
      return <Dispersao q={q} />;
    default:
      return null;
  }
}

function Quadro({ q, indice }: { q: QuadroCalculado; indice: number }) {
  const [tabelaAberta, setTabelaAberta] = useState(q.mostrarTabela);
  const soTabela = q.visual === "tabela";
  const rotuloLinha = q.linhasPor === "atleta" ? "Atleta" : q.linhasPor === "mes" ? "Mês" : q.linhasPor === "equipe" ? "Equipe" : "";
  async function baixar() {
    const linhas = q.linhas.map((l) => ({
      ...(l.grupo ? { Grupo: l.grupo, Posição: l.posicao ?? "" } : {}),
      [rotuloLinha || "Linha"]: l.rotulo,
      ...(q.linhasPor === "atleta" && l.detalhe ? { Equipe: l.detalhe } : {}),
      ...Object.fromEntries(q.colunas.map((c) => [c.rotulo, l.valores[c.id] ?? ""])),
    }));
    await exportToExcel(`${q.titulo.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "quadro"}.xlsx`, q.titulo.slice(0, 30) || "Quadro", linhas);
  }
  return (
    <Card className={cn("flex min-w-0 flex-col gap-4 p-4 sm:p-5", q.largura === "inteira" && "lg:col-span-2")}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-text [text-wrap:balance]">
            <span className="mr-1.5 text-text-muted tabular-nums">{indice + 1}.</span>
            {q.titulo}
          </h3>
          <p className="mt-0.5 text-sm text-text-light">
            {q.periodoTitulo}
            {q.filtros.length ? ` · ${q.filtros.join(" · ")}` : ""}
          </p>
        </div>
        {q.linhas.length ? (
          <button type="button" onClick={() => void baixar()} className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius)] border border-border px-3 text-sm font-semibold text-text hover:bg-bg-inset">
            <Download className="size-4" aria-hidden="true" />
            Excel
          </button>
        ) : null}
      </header>
      {q.nota ? <p className="-mt-2 text-sm text-text-secondary [text-wrap:pretty]">{q.nota}</p> : null}
      {q.notas.length || q.trocaDeVisual ? (
        <ul className="flex flex-col gap-1">
          {[...q.notas, ...(q.trocaDeVisual ? [q.trocaDeVisual] : [])].map((n) => (
            <li key={n} className="flex items-start gap-1.5 text-sm text-warning">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {n}
            </li>
          ))}
        </ul>
      ) : null}
      {q.linhas.length === 0 && q.visual !== "cartoes" ? (
        <p className="rounded-[var(--radius)] bg-bg-inset/60 px-4 py-6 text-center text-sm text-text-light">Ninguém se encaixa no que foi pedido neste período.</p>
      ) : (
        <>
          <Visual q={q} />
          {!soTabela && q.linhas.length ? (
            <button type="button" onClick={() => setTabelaAberta((v) => !v)} aria-expanded={tabelaAberta} className="inline-flex items-center gap-1 self-start text-xs font-semibold text-primary hover:underline">
              <ChevronDown className={cn("size-3.5 transition-transform", tabelaAberta && "rotate-180")} aria-hidden="true" />
              {tabelaAberta ? "Esconder a tabela" : "Ver a tabela"}
            </button>
          ) : null}
          {soTabela || tabelaAberta ? (
          <div className="-mx-4 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-max border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-text-light">
                  <th className="px-4 py-2 font-semibold sm:pl-0">{rotuloLinha || "Linha"}</th>
                  {q.colunas.map((c) => (
                    <th key={c.id} className="px-3 py-2 text-right font-semibold">
                      {c.rotulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {q.linhas.map((l, i) => (
                  <Fragment key={l.chave}>
                    {l.grupo && l.grupo !== q.linhas[i - 1]?.grupo ? (
                      <tr className="bg-bg-inset/60">
                        <td colSpan={q.colunas.length + 1} className="px-4 py-1.5 text-xs font-bold uppercase tracking-wide text-text-light sm:pl-2">
                          {l.grupo}
                        </td>
                      </tr>
                    ) : null}
                    <tr className="border-b border-border/70 last:border-0">
                      <td className="px-4 py-2 sm:pl-0">
                        <span className="font-medium text-text">
                          {l.posicao ? <span className="mr-1 tabular-nums text-text-light">{l.posicao}º</span> : null}
                          {l.rotulo}
                        </span>
                        {q.linhasPor === "atleta" && l.detalhe && !l.grupo ? <span className="ml-1.5 text-xs text-text-muted">{l.detalhe}</span> : null}
                      </td>
                      {q.colunas.map((c) => {
                        const v = l.valores[c.id];
                        return (
                          <td key={c.id} className={cn("px-3 py-2 text-right tabular-nums", c.papel === "variacao" && v != null ? (v > 0 ? "text-success" : v < 0 ? "text-danger" : "text-text-light") : c.papel === "anterior" ? "text-text-light" : "text-text")}>
                            {formatar(c, v)}
                          </td>
                        );
                      })}
                    </tr>
                  </Fragment>
                ))}
              </tbody>
              {q.total ? (
                <tfoot>
                  <tr className="border-t-2 border-border font-semibold">
                    <td className="px-4 py-2 sm:pl-0">Total</td>
                    {q.colunas.map((c) => (
                      <td key={c.id} className="px-3 py-2 text-right tabular-nums">
                        {c.id in q.total! ? formatar(c, q.total![c.id]) : ""}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>
          ) : null}
          <p className="text-xs text-text-muted">
            {q.linhas.length} {q.linhas.length === 1 ? "linha" : "linhas"} · {q.atletasNoFiltro} atletas no filtro
          </p>
        </>
      )}
    </Card>
  );
}

/**
 * O relatório que a IA montou para uma pergunta com vários pedidos: um quadro
 * por pedido, calculado aqui no portal com os números exatos.
 */
export function RelatorioDaIA({
  relatorio,
  dados,
  hoje,
  trimestres,
  criterios,
  onFechar,
}: {
  relatorio: PedidoDeRelatorio;
  dados: DadosAnalise | null;
  hoje: string;
  trimestres: readonly TrimestreSimples[];
  criterios: { id: string; descricao: string }[];
  onFechar: () => void;
}) {
  const quadros = useMemo(() => (dados ? relatorio.quadros.map((q) => calcularQuadro(q, dados, { hoje, trimestres, criterios })) : null), [relatorio, dados, hoje, trimestres, criterios]);
  return (
    <section aria-labelledby="relatorio-titulo" className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="relatorio-titulo" className="flex items-center gap-1.5 text-lg font-bold text-text">
            <Sparkles className="size-4 shrink-0 text-primary" aria-hidden="true" />
            {relatorio.titulo}
          </h2>
          {relatorio.entendimento ? <p className="mt-0.5 text-sm text-text-light [text-wrap:pretty]">{relatorio.entendimento}</p> : null}
          {relatorio.aviso ? <p className="mt-1 text-sm text-warning">{relatorio.aviso}</p> : null}
        </div>
        <button type="button" onClick={onFechar} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius)] px-2.5 text-sm font-semibold text-text-light hover:bg-bg-inset hover:text-text">
          <X className="size-4" aria-hidden="true" />
          Fechar
        </button>
      </div>
      {quadros ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {quadros.map((q, i) => (
            <Quadro key={`${i}-${q.titulo}`} q={q} indice={i} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-text-light">Carregando os dados dos atletas…</p>
      )}
    </section>
  );
}
