"use client";

import { Copy, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/format";
import { mesesDoPeriodo, temaDaReuniao, type ReuniaoResultadosDoc } from "@/lib/reuniaoResultados";
import { quandoFechou } from "@/lib/numerosFechados";
import { SlideEscalado } from "@/components/reuniao/Apresentador";
import { SlideReuniao } from "@/components/reuniao/SlidesReuniao";
import { MenuAcoes } from "@/components/ui/MenuAcoes";
import { Skeleton } from "@/components/ui/Skeleton";

/** A capa da apresentação, no estilo dela: é o que identifica o cartão. */
function Capa({ reuniao }: { reuniao: ReuniaoResultadosDoc }) {
  const tema = temaDaReuniao(reuniao.tema);
  return (
    <SlideEscalado className="pointer-events-none select-none">
      <SlideReuniao
        slide={{ chave: "capa", tipo: "capa", ano: reuniao.periodo.fim.slice(0, 4), meses: mesesDoPeriodo(reuniao.periodo.inicio, reuniao.periodo.fim) }}
        fotos={{}}
        imagens={{}}
        qrPresenca={null}
        qrApp={null}
        urlApp=""
        tema={tema}
        textos={reuniao.textos}
      />
    </SlideEscalado>
  );
}

/**
 * Entrada da aba Apresentações: o cartão de nova apresentação primeiro e,
 * depois, as já feitas (a mais recente primeiro). Sem nenhuma, só o de nova.
 */
export function GaleriaDeApresentacoes({
  salvas,
  eventos,
  onNova,
  onAbrir,
  onDuplicar,
  onApagar,
  podeCriar,
}: {
  salvas: ReuniaoResultadosDoc[] | null;
  eventos: { id: string; data: string }[] | null;
  onNova: () => void;
  onAbrir: (r: ReuniaoResultadosDoc) => void;
  onDuplicar: (r: ReuniaoResultadosDoc) => void;
  onApagar: (r: ReuniaoResultadosDoc) => void;
  podeCriar: boolean;
}) {
  const ordenadas = [...(salvas ?? [])].sort((a, b) => (b.atualizadoEm ?? "").localeCompare(a.atualizadoEm ?? ""));
  const dataDaReuniao = (r: ReuniaoResultadosDoc) => (r.eventoId ? eventos?.find((e) => e.id === r.eventoId)?.data : undefined);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-extrabold leading-tight text-text">Apresentações</h1>
        <p className="text-sm text-text-light">{salvas && salvas.length ? "Abra uma para continuar de onde parou, ou comece uma nova." : "Comece a primeira: o assistente monta o roteiro em três passos."}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        <li>
          <button
            type="button"
            onClick={onNova}
            disabled={!podeCriar}
            className="group flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-lg)] border-2 border-dashed border-border bg-bg-card text-left transition-colors hover:border-primary hover:bg-primary-subtle/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            <span className="flex h-24 w-full items-center justify-center sm:aspect-video sm:h-auto">
              <span className="flex size-14 items-center justify-center rounded-full bg-primary text-on-primary transition-transform group-hover:scale-105">
                <Plus className="size-7" aria-hidden="true" />
              </span>
            </span>
            <span className="flex flex-col gap-0.5 border-t border-dashed border-border px-4 py-3">
              <span className="font-bold text-text">Nova apresentação</span>
              <span className="text-xs text-text-light">Tipo, visual, período e o que entra</span>
            </span>
          </button>
        </li>
        {salvas === null
          ? [0, 1].map((k) => (
              <li key={k} className="overflow-hidden rounded-[var(--radius-lg)] border border-border bg-bg-card">
                <Skeleton className="aspect-video w-full rounded-none" />
                <div className="flex flex-col gap-2 px-4 py-3">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </li>
            ))
          : ordenadas.map((r) => {
              const data = dataDaReuniao(r);
              const esportivo = temaDaReuniao(r.tema).estilo === "esportivo";
              return (
                <li key={r.id} className="group relative flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-border bg-bg-card transition-shadow focus-within:ring-2 focus-within:ring-primary hover:shadow-[var(--shadow-md)]">
                  <button type="button" onClick={() => onAbrir(r)} className="flex flex-1 flex-col text-left focus-visible:outline-none" aria-label={`Abrir ${r.titulo}`}>
                    <span className="block border-b border-border">
                      <Capa reuniao={r} />
                    </span>
                    <span className="flex flex-col gap-0.5 px-4 py-3 pr-12">
                      <span className="line-clamp-2 font-bold leading-snug text-text">{r.titulo}</span>
                      <span className="text-xs text-text-light">
                        {r.periodo.nome}
                        {data ? ` · reunião em ${formatShortDate(data)}` : ""}
                      </span>
                      <span className={cn("mt-1 text-xs text-text-muted")}>
                        {esportivo ? "Esportivo" : "Clássico"}
                        {r.atualizadoEm ? ` · editada em ${quandoFechou(r.atualizadoEm)}${r.atualizadoPorNome ? ` por ${r.atualizadoPorNome.split(" ")[0]}` : ""}` : ""}
                      </span>
                    </span>
                  </button>
                  <div className="absolute bottom-2.5 right-2">
                    <MenuAcoes
                      rotulo={`Ações de ${r.titulo}`}
                      acoes={[
                        { rotulo: "Duplicar para a próxima reunião", icone: Copy, onSelect: () => onDuplicar(r), disabled: !podeCriar },
                        { rotulo: "Apagar", icone: Trash2, onSelect: () => onApagar(r), perigo: true },
                      ]}
                    />
                  </div>
                </li>
              );
            })}
      </ul>
    </div>
  );
}

