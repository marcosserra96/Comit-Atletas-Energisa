"use client";

import { useState } from "react";
import { Download, Loader2, Lock, LockOpen, RefreshCw, UserMinus, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { buscaCombina } from "@/lib/semelhancaNome";
import { modalidadeLabel } from "@/lib/labels";
import { quandoFechou, textoDasMudancas, type MudancasDesde } from "@/lib/numerosFechados";
import type { PessoaNoSlide } from "@/lib/reuniaoResultados";
import type { AtletaDoc } from "@/lib/types";
import { Button } from "@/components/ui/Button";

/**
 * Quem aparece no slide escolhido, com "Tirar" em cada nome. Fica no painel
 * de edição: o ajuste pontual sem mexer nos lançamentos.
 */
export function PessoasDaSecao({ pessoas, quantosFora, onTirar, onVerFora }: { pessoas: PessoaNoSlide[]; quantosFora: number; onTirar: (p: PessoaNoSlide) => void; onVerFora: () => void }) {
  if (pessoas.length === 0 && quantosFora === 0) return null;
  return (
    <section className="flex flex-col gap-2 border-t border-border pt-4" aria-labelledby="pessoas-secao">
      <div>
        <h3 id="pessoas-secao" className="text-sm font-bold text-text">
          Quem aparece
        </h3>
        <p className="text-xs text-text-light [text-wrap:pretty]">Tire alguém só desta apresentação: o próximo da lista sobe. Os totais da equipe continuam iguais.</p>
      </div>
      {pessoas.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border-subtle rounded-[var(--radius)] border border-border">
          {pessoas.map((p) => (
            <li key={p.id} className="flex items-center gap-2 py-1 pl-3 pr-1">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-text">{p.nome}</p>
                <p className="truncate text-xs text-text-light">{p.onde}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onTirar(p)} aria-label={`Tirar ${p.nome} desta apresentação`}>
                <UserMinus className="size-4" aria-hidden="true" />
                Tirar
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {quantosFora > 0 ? (
        <button type="button" onClick={onVerFora} className="min-h-9 self-start text-xs font-semibold text-primary hover:underline">
          {quantosFora === 1 ? "1 pessoa fora desta apresentação" : `${quantosFora} pessoas fora desta apresentação`}
        </button>
      ) : null}
    </section>
  );
}

/** Janela "Fora da apresentação": quem foi tirado (com "Pôr de volta") e a busca para tirar mais alguém. */
export function ForaDaApresentacao({ atletas, excluidos, onChange }: { atletas: readonly AtletaDoc[]; excluidos: readonly string[]; onChange: (excluidos: string[]) => void }) {
  const [busca, setBusca] = useState("");
  const porId = new Map(atletas.map((a) => [a.id, a]));
  const fora = excluidos.map((id) => ({ id, nome: porId.get(id)?.nome ?? "Atleta removido" }));
  const candidatos = busca.trim()
    ? atletas
        .filter((a) => (a.equipe === "corrida" || a.equipe === "bicicleta") && a.visivelNasListas !== false && !excluidos.includes(a.id) && buscaCombina(busca, a.nome))
        .slice(0, 6)
    : [];
  return (
    <div className="flex flex-col gap-3">
      {fora.length === 0 ? (
        <p className="rounded-[var(--radius)] bg-bg-inset p-3 text-sm text-text-light">Ninguém foi tirado. Todos aparecem onde os números os colocam.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border-subtle rounded-[var(--radius)] border border-border">
          {fora.map((p) => (
            <li key={p.id} className="flex min-h-11 items-center gap-2 pl-3 pr-1">
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-text">{p.nome}</span>
              <Button size="sm" variant="ghost" onClick={() => onChange(excluidos.filter((x) => x !== p.id))}>
                <Undo2 className="size-4" aria-hidden="true" />
                Pôr de volta
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <div className="flex items-center gap-2 rounded-[var(--radius)] border border-border bg-bg px-3 focus-within:border-primary focus-within:bg-bg-card focus-within:ring-2 focus-within:ring-primary/15">
          <UserMinus className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Tirar outra pessoa (busque pelo nome)"
            aria-label="Tirar outra pessoa pelo nome"
            className="h-10 w-full bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
          />
        </div>
        {candidatos.length > 0 ? (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-[var(--radius)] border border-border bg-bg-card shadow-lg">
            {candidatos.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => {
                    onChange([...excluidos, a.id]);
                    setBusca("");
                  }}
                  className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm hover:bg-bg-inset"
                >
                  <UserMinus className="size-4 text-danger" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{a.nome}</span>
                  <span className="text-xs text-text-light">{a.equipe === "bicicleta" ? modalidadeLabel.bicicleta : modalidadeLabel.corrida}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <p className="text-xs text-text-muted [text-wrap:pretty]">
        Quem sai não aparece no pódio, na classificação, nos destaques, nas premiações, nos novos atletas nem nos aniversariantes desta apresentação. Os lançamentos e o ranking do portal não mudam.
      </p>
    </div>
  );
}

/**
 * Números fechados ou ao vivo, com o que mudou desde o fechamento. Aparece na
 * janela "Números" e no "Antes de apresentar".
 */
export function NumerosDaReuniao({
  fechadoEm,
  porNome,
  mudancas,
  periodoTerminou,
  onFechar,
  onReabrir,
  ocupado,
  compacto,
}: {
  fechadoEm: string | null;
  porNome: string | null;
  mudancas: MudancasDesde | null;
  periodoTerminou: boolean;
  onFechar: () => void;
  onReabrir: () => void;
  ocupado?: boolean;
  compacto?: boolean;
}) {
  if (!fechadoEm) {
    return (
      <div className={cn("flex flex-col gap-2 rounded-[var(--radius-lg)] border border-border p-3", compacto && "border-0 p-0")}>
        <div className="flex items-start gap-2.5">
          <LockOpen className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text">Números ao vivo</p>
            <p className="text-xs text-text-light [text-wrap:pretty]">
              Cada lançamento novo muda os slides na hora, inclusive o pódio.{" "}
              {periodoTerminou ? "Quando terminar de conferir, feche os números: eles ficam como estão até a reunião." : "Feche quando o período terminar e os lançamentos estiverem em dia."}
            </p>
          </div>
        </div>
        <Button size="sm" variant={periodoTerminou ? "primary" : "secondary"} className="self-start" onClick={onFechar} loading={ocupado}>
          <Lock className="size-4" aria-hidden="true" />
          Fechar os números agora
        </Button>
      </div>
    );
  }
  const mudou = mudancas && mudancas.total > 0;
  return (
    <div className={cn("flex flex-col gap-2 rounded-[var(--radius-lg)] border p-3", mudou ? "border-warning/40 bg-[var(--color-warning-subtle)]" : "border-border", compacto && !mudou && "border-0 p-0")}>
      <div className="flex items-start gap-2.5">
        <Lock className={cn("mt-0.5 size-4 shrink-0", mudou ? "text-warning" : "text-success")} aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-text">Números fechados em {quandoFechou(fechadoEm)}</p>
          <p className="text-xs text-text-light [text-wrap:pretty]">
            {mudou
              ? `Depois disso entraram ${textoDasMudancas(mudancas)}. Os slides ainda não mostram${mudancas.edicoes ? " (as edições de valor já aparecem: o valor antigo não fica guardado)" : ""}.`
              : `${porNome ? `Fechados por ${porNome.split(" ")[0]}. ` : ""}Nada mudou desde então: os slides mostram o mesmo que na conferência.`}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={mudou ? "primary" : "secondary"} onClick={onFechar} loading={ocupado}>
          <RefreshCw className="size-4" aria-hidden="true" />
          Atualizar até agora
        </Button>
        <Button size="sm" variant="ghost" onClick={onReabrir}>
          <LockOpen className="size-4" aria-hidden="true" />
          Voltar a números ao vivo
        </Button>
      </div>
    </div>
  );
}

/** Plano B: uma cópia em PDF para o caso de a internet da sala cair. */
export function CopiaDeSeguranca({ gerando, total, onBaixar }: { gerando: number | null; total: number; onBaixar: () => void }) {
  return (
    <div className="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-border p-3">
      <div className="flex items-start gap-2.5">
        <Download className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-text">Cópia de segurança</p>
          <p className="text-xs text-text-light [text-wrap:pretty]">Se a internet da sala cair, o PDF abre em qualquer computador e mostra os mesmos slides (sem vídeo, enquete ao vivo e sorteio).</p>
        </div>
      </div>
      <Button size="sm" variant="secondary" className="self-start" onClick={onBaixar} disabled={gerando !== null}>
        {gerando !== null ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
        {gerando !== null ? `Gerando ${gerando} de ${total}` : "Baixar o PDF"}
      </Button>
    </div>
  );
}
