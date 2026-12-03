"use client";

import { useMemo } from "react";
import { Download, IdCard } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { exportToExcel } from "@/lib/excel";
import { formatDataTreino, formatNumero, plural } from "@/lib/format";
import { tipoLancamentoLabel } from "@/lib/labels";
import { MEDIDAS, rotuloDoMes, type LinhaResultado, type Medida, type RegistrosDaLinha } from "@/lib/analises/motor";
import { formatValor } from "./Resultado";

const LIMITE = 400;

/** Uma frase sobre como o número da medida se forma a partir destes registros. */
const COMO_CONTA: Partial<Record<Medida, string>> = {
  treinos: "Uma atividade pode gerar vários lançamentos (um por critério), mas conta como um treino só. Eventos e reuniões não são treino.",
  km: "Quando uma atividade gera vários lançamentos, os km dela contam uma vez só.",
  aderencia: "Aderência compara os treinos feitos com os previstos na agenda; a lista mostra tudo o que foi lançado no período.",
  provas: "Só os lançamentos do tipo Evento.",
  maiorDistancia: "Do mais longo para o mais curto: o primeiro é o número da análise.",
  mesesComTreino: "Conta os meses distintos com pelo menos um treino.",
  mediaMensal: "Os treinos da lista divididos pelos meses considerados. O mês em andamento conta só os dias que já passaram.",
};

/**
 * De onde veio o número de uma linha da análise: os lançamentos (e meses do
 * histórico mensal) que entram nela, com os mesmos filtros.
 */
export function DetalheDaLinha({
  linha,
  registros,
  medida,
  porAtleta,
  periodoTitulo,
  onFechar,
  onAbrirFicha,
}: {
  linha: LinhaResultado | null;
  registros: RegistrosDaLinha | null;
  medida: Medida;
  /** A linha é um atleta (não precisa repetir o nome em cada registro). */
  porAtleta: boolean;
  periodoTitulo: string;
  onFechar: () => void;
  onAbrirFicha?: () => void;
}) {
  const visiveis = useMemo(() => registros?.lancamentos.slice(0, LIMITE) ?? [], [registros]);
  const comKm = registros?.lancamentos.some((l) => (Number(l.kmPercorrido) || 0) > 0) || registros?.resumos.some((r) => (Number(r.km) || 0) > 0);

  function exportar() {
    if (!linha || !registros) return;
    const nome = linha.rotulo
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    void exportToExcel(`detalhe-${nome || "linha"}.xlsx`, "Registros", [
      ...registros.lancamentos.map((l) => ({
        Data: l.dataTreino,
        Atleta: l.nomeDoAtleta,
        Critério: l.regraDesc,
        Tipo: tipoLancamentoLabel[l.tipoLancamento] ?? l.tipoLancamento,
        Km: Number(l.kmPercorrido) || null,
        Pontos: Number(l.pontos) || 0,
      })),
      ...registros.resumos.map((r) => ({
        Data: r.competencia,
        Atleta: r.nomeDoAtleta,
        Critério: "Histórico mensal",
        Tipo: "",
        Km: Number(r.km) || null,
        Pontos: Number(r.pontos) || 0,
        Treinos: Number(r.treinos) || 0,
      })),
    ]);
  }

  const total = (registros?.lancamentos.length ?? 0) + (registros?.resumos.length ?? 0);
  return (
    <Modal
      open={!!linha && !!registros}
      onClose={onFechar}
      title={linha?.rotulo ?? ""}
      description={linha ? `${MEDIDAS[medida].rotulo}: ${formatValor(medida, linha.valor)} · ${periodoTitulo}` : undefined}
      size="lg"
      mobileSheet
      footer={
        <>
          {onAbrirFicha ? (
            <Button variant="ghost" onClick={onAbrirFicha}>
              <IdCard className="size-4" aria-hidden="true" />
              Abrir ficha
            </Button>
          ) : null}
          <Button variant="secondary" onClick={exportar} disabled={total === 0}>
            <Download className="size-4" aria-hidden="true" />
            Excel
          </Button>
          <Button onClick={onFechar}>Fechar</Button>
        </>
      }
    >
      {registros ? (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-text-secondary [text-wrap:pretty]">
            {total === 0
              ? "Nenhum registro com esses filtros no período."
              : [
                  registros.lancamentos.length ? plural(registros.lancamentos.length, "lançamento") : "",
                  registros.resumos.length ? `${plural(registros.resumos.length, "mês", "meses")} do histórico mensal` : "",
                ]
                  .filter(Boolean)
                  .join(" e ")}
            {COMO_CONTA[medida] ? <span className="text-text-light"> · {COMO_CONTA[medida]}</span> : null}
          </p>
          {total > 0 ? (
            <div className="-mx-4 h-[min(26rem,52vh)] overflow-auto border-y border-border sm:mx-0 sm:rounded-[var(--radius)] sm:border">
              <table className="w-full min-w-[30rem] border-collapse text-sm">
                <thead className="sticky top-0 z-10 bg-bg-card text-xs text-text-light shadow-[0_1px_0_var(--color-border)]">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left font-semibold">
                      Data
                    </th>
                    {porAtleta ? null : (
                      <th scope="col" className="px-3 py-2 text-left font-semibold">
                        Atleta
                      </th>
                    )}
                    <th scope="col" className="px-3 py-2 text-left font-semibold">
                      Critério
                    </th>
                    {comKm ? (
                      <th scope="col" className="px-3 py-2 text-right font-semibold">
                        Km
                      </th>
                    ) : null}
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      Pontos
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {visiveis.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-text-secondary">{formatDataTreino(l.dataTreino)}</td>
                      {porAtleta ? null : <td className="max-w-[12rem] truncate px-3 py-2 text-text">{l.nomeDoAtleta}</td>}
                      <td className="px-3 py-2 text-text">
                        <span className="line-clamp-1">{l.regraDesc}</span>
                        {l.tipoLancamento !== "treino" ? <span className="text-xs text-text-light">{tipoLancamentoLabel[l.tipoLancamento] ?? l.tipoLancamento}</span> : null}
                      </td>
                      {comKm ? <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-text">{Number(l.kmPercorrido) ? formatNumero(Number(l.kmPercorrido), 1) : "·"}</td> : null}
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-text">{formatNumero(Number(l.pontos) || 0, 1)}</td>
                    </tr>
                  ))}
                  {registros.resumos.map((r) => (
                    <tr key={`resumo-${r.atletaId}-${r.competencia}`} className="bg-bg-inset/40">
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-text-secondary">{rotuloDoMes(r.competencia)}</td>
                      {porAtleta ? null : <td className="max-w-[12rem] truncate px-3 py-2 text-text">{r.nomeDoAtleta}</td>}
                      <td className="px-3 py-2 text-text">
                        Histórico mensal
                        <span className="block text-xs text-text-light">{plural(Number(r.treinos) || 0, "treino")} no mês</span>
                      </td>
                      {comKm ? <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-text">{Number(r.km) ? formatNumero(Number(r.km), 1) : "·"}</td> : null}
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-text">{formatNumero(Number(r.pontos) || 0, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          {registros.lancamentos.length > LIMITE ? <p className="text-xs text-text-light">Mostrando os {LIMITE} primeiros. O Excel traz todos.</p> : null}
        </div>
      ) : null}
    </Modal>
  );
}
