"use client";

import { Download } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { exportToExcel } from "@/lib/excel";
import { MEDIDAS, type LinhaResultado, type Medida, type MembroDaFaixa } from "@/lib/analises/motor";
import { formatValor } from "@/lib/analises/formatar";
import { textoDaFaixa } from "@/lib/analises/faixas";
import { cn } from "@/lib/cn";

/**
 * Quem está numa faixa: os atletas, com o valor de cada um (e o de antes,
 * comparando). O nome abre a ficha do atleta.
 */
export function AtletasDaFaixa({
  linha,
  membros,
  total,
  medida,
  periodoTitulo,
  comparando,
  onFechar,
  onAbrirAtleta,
}: {
  linha: LinhaResultado | null;
  membros: MembroDaFaixa[];
  total: number | null;
  medida: Medida;
  periodoTitulo: string;
  comparando: boolean;
  onFechar: () => void;
  onAbrirAtleta?: (id: string) => void;
}) {
  const rotuloMedida = MEDIDAS[medida].rotulo;

  function exportar() {
    if (!linha) return;
    void exportToExcel(`faixa-${linha.chave}.xlsx`, "Atletas", membros.map((m) => ({
      Atleta: m.nome,
      Equipe: m.equipe ?? "",
      [rotuloMedida]: m.valor,
      ...(comparando ? { [`${rotuloMedida} antes`]: m.anterior ?? null } : {}),
    })));
  }

  return (
    <Modal
      open={!!linha}
      onClose={onFechar}
      title={linha ? (linha.rotulo === "Sem dado" ? "Sem dado no período" : `${linha.rotulo} · ${rotuloMedida.toLowerCase()}`) : ""}
      description={linha ? `${textoDaFaixa(linha.valor, linha.rotulo === "Sem dado" ? null : total)} · ${periodoTitulo}` : undefined}
      size="md"
      mobileSheet
      footer={
        <>
          <Button variant="secondary" onClick={exportar} disabled={!membros.length}>
            <Download className="size-4" aria-hidden="true" />
            Excel
          </Button>
          <Button onClick={onFechar}>Fechar</Button>
        </>
      }
    >
      {membros.length === 0 ? (
        <p className="text-sm text-text-secondary">Ninguém nesta faixa no período.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {linha?.rotulo === "Sem dado" && medida === "aderencia" ? (
            <p className="text-sm text-text-secondary [text-wrap:pretty]">Sem treinos previstos na agenda para eles no período, então não há aderência para calcular.</p>
          ) : null}
          <div className="-mx-4 max-h-[min(28rem,56vh)] overflow-auto border-y border-border sm:mx-0 sm:rounded-[var(--radius)] sm:border">
            <table className="w-full border-collapse text-sm">
              <thead className="sticky top-0 z-10 bg-bg-card text-xs text-text-light shadow-[0_1px_0_var(--color-border)]">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-semibold">
                    Atleta
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">
                    {rotuloMedida}
                  </th>
                  {comparando ? (
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      Antes
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {membros.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2">
                      {onAbrirAtleta ? (
                        <button
                          type="button"
                          onClick={() => onAbrirAtleta(m.id)}
                          title="Abrir a ficha"
                          className="rounded-sm text-left font-medium text-text decoration-primary/40 underline-offset-2 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {m.nome}
                        </button>
                      ) : (
                        <span className="font-medium text-text">{m.nome}</span>
                      )}
                      {m.equipe ? <span className="ml-2 text-xs text-text-light">{m.equipe}</span> : null}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-text">{formatValor(medida, m.valor)}</td>
                    {comparando ? <td className={cn("whitespace-nowrap px-3 py-2 text-right tabular-nums", m.anterior == null ? "text-text-muted" : "text-text-secondary")}>{formatValor(medida, m.anterior)}</td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}
