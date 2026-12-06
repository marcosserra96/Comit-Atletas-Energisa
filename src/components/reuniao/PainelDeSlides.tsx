"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, CircleDashed, Eye, EyeOff, GripVertical, Minus, Plus } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type Modifier } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/cn";

export interface SecaoDoPainel {
  id: string;
  nome: string;
  ativo: boolean;
  /** Slides que a seção gera agora (índices na apresentação). */
  slides: { indice: number; chave: string; rotulo: string }[];
  /** Outras pessoas com este slide aberto agora (edição ao mesmo tempo). */
  quem?: { uid: string; nome: string; cor: string }[];
}

/** Bolinhas com as iniciais de quem está no slide. */
export function QuemEsta({ quem, tamanho = "sm" }: { quem: { uid: string; nome: string; cor: string }[]; tamanho?: "sm" | "md" }) {
  return (
    <span className="flex -space-x-1.5">
      {quem.slice(0, 4).map((p) => (
        <span
          key={p.uid}
          title={`${p.nome} está aqui`}
          className={cn("flex items-center justify-center rounded-full font-bold text-white ring-2 ring-bg-card", tamanho === "sm" ? "size-5 text-[9px]" : "size-7 text-[11px]")}
          style={{ background: p.cor }}
        >
          {p.nome
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((x) => x[0]?.toUpperCase())
            .join("")}
        </span>
      ))}
    </span>
  );
}

const soNaVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

function anuncios(nome: (id: string | number) => string, posicao: (id: string | number) => number) {
  return {
    onDragStart: ({ active }: { active: { id: string | number } }) => `${nome(active.id)} pego, na posição ${posicao(active.id)}. Use as setas para mover e espaço para soltar.`,
    onDragOver: ({ active, over }: { active: { id: string | number }; over: { id: string | number } | null }) => (over ? `${nome(active.id)} na posição ${posicao(over.id)}.` : undefined),
    onDragEnd: ({ active, over }: { active: { id: string | number }; over: { id: string | number } | null }) => (over ? `${nome(active.id)} solto na posição ${posicao(over.id)}.` : `${nome(active.id)} solto.`),
    onDragCancel: ({ active }: { active: { id: string | number } }) => `Cancelado: ${nome(active.id)} voltou ao lugar.`,
  };
}

function Secao({
  secao,
  selecionada,
  indiceSelecionado,
  recolhida,
  onRecolher,
  onSelecionarSecao,
  onSelecionarSlide,
  onAbrir,
  onMostrar,
  miniatura,
}: {
  secao: SecaoDoPainel;
  selecionada: boolean;
  indiceSelecionado: number;
  recolhida: boolean;
  onRecolher: () => void;
  onSelecionarSecao: () => void;
  onSelecionarSlide: (indice: number) => void;
  onAbrir: (indice: number) => void;
  onMostrar: (ativo: boolean) => void;
  miniatura: (indice: number) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: secao.id });
  const varios = secao.slides.length > 1;
  // Alça e "ocultar" só aparecem ao passar o mouse (ou com o foco): a lista fica limpa, como no PowerPoint.
  const alca = (
    <button
      ref={setActivatorNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      aria-roledescription="item arrastável"
      aria-label={`Mudar ${secao.nome} de lugar`}
      title="Arraste para mudar de lugar"
      className="flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-[6px] bg-bg-card/90 text-text-light opacity-0 shadow-sm ring-1 ring-border transition-opacity hover:text-text focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing group-hover:opacity-100 pointer-coarse:opacity-100"
    >
      <GripVertical className="size-3.5" aria-hidden="true" />
    </button>
  );
  const ocultar = (
    <button
      type="button"
      onClick={() => onMostrar(false)}
      aria-label={`Ocultar ${secao.nome} na apresentação`}
      title="Ocultar na apresentação"
      className="flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-bg-card/90 text-text-light opacity-0 shadow-sm ring-1 ring-border transition-opacity hover:text-text focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100"
    >
      <EyeOff className="size-3.5" aria-hidden="true" />
    </button>
  );
  return (
    <li ref={setNodeRef} data-secao={secao.id} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn("group relative rounded-[var(--radius)]", isDragging && "z-10 bg-bg-card shadow-[var(--shadow-elevated)] ring-2 ring-primary/40")}>
      {!secao.ativo ? (
        // Oculta: uma linha discreta, sem miniatura.
        <div className={cn("flex items-center gap-1 rounded-[var(--radius-sm)] py-0.5 pl-6 pr-0.5", selecionada && "bg-primary-subtle/60")}>
          <button type="button" onClick={onSelecionarSecao} className="flex min-h-8 min-w-0 flex-1 items-center gap-1.5 text-left text-[11px] text-text-muted hover:text-text-light">
            <EyeOff className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{secao.nome}</span>
          </button>
          <button
            type="button"
            onClick={() => onMostrar(true)}
            aria-label={`Mostrar ${secao.nome} na apresentação`}
            title="Mostrar na apresentação"
            className="flex size-7 shrink-0 items-center justify-center rounded-[6px] text-text-muted hover:bg-bg-inset hover:text-text"
          >
            <Eye className="size-3.5" aria-hidden="true" />
          </button>
          <span className="absolute right-9 top-0.5">{alca}</span>
        </div>
      ) : (
        <>
          {varios ? (
            <div className="flex items-center gap-1 pl-5">
              <button type="button" onClick={onRecolher} aria-expanded={!recolhida} className="flex min-h-7 min-w-0 flex-1 items-center gap-1 text-left text-[11px] font-semibold text-text-light hover:text-text">
                <ChevronDown className={cn("size-3.5 shrink-0 transition-transform", recolhida && "-rotate-90")} aria-hidden="true" />
                <span className="truncate">{secao.nome}</span>
                <span className="shrink-0 font-normal tabular-nums text-text-muted">· {secao.slides.length}</span>
              </button>
            </div>
          ) : null}
          {!recolhida ? (
            <ol className="flex flex-col gap-2">
              {secao.slides.map((s, k) => {
                const ativo = s.indice === indiceSelecionado;
                return (
                  <li key={s.chave} id={`miniatura-${s.chave}`} data-indice={s.indice} className="relative flex items-start gap-1">
                    <span className={cn("w-5 shrink-0 pt-0.5 text-right text-[11px] tabular-nums", ativo ? "font-bold text-primary" : "text-text-muted")}>{s.indice + 1}</span>
                    <button
                      type="button"
                      onClick={() => onSelecionarSlide(s.indice)}
                      onDoubleClick={() => onAbrir(s.indice)}
                      aria-current={ativo ? "true" : undefined}
                      aria-label={`Slide ${s.indice + 1}: ${s.rotulo}`}
                      title={s.rotulo}
                      className={cn(
                        "block min-w-0 flex-1 overflow-hidden rounded-[6px] bg-bg-card outline-offset-2 transition-shadow focus-visible:outline-2 focus-visible:outline-primary",
                        ativo ? "ring-2 ring-primary" : "ring-1 ring-border hover:ring-border-strong",
                      )}
                    >
                      {miniatura(s.indice)}
                    </button>
                    {k === 0 ? (
                      <span className="absolute right-1 top-1 flex gap-1">
                        {ocultar}
                        {alca}
                      </span>
                    ) : null}
                    {k === 0 && secao.quem?.length ? (
                      <span className="pointer-events-none absolute bottom-1 left-7">
                        <QuemEsta quem={secao.quem} />
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          ) : null}
          {secao.slides.length === 0 ? (
            <button
              type="button"
              onClick={onSelecionarSecao}
              title={`${secao.nome}: sem slide agora (nada no período)`}
              className={cn("flex min-h-8 w-full items-center gap-1.5 rounded-[var(--radius-sm)] pl-6 pr-1 text-left text-[11px] text-text-muted hover:text-text-light", selecionada && "bg-primary-subtle/60")}
            >
              <CircleDashed className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{secao.nome}</span>
              <span className="shrink-0">· vazio</span>
            </button>
          ) : null}
        </>
      )}
    </li>
  );
}

/**
 * Painel de slides à esquerda, como no PowerPoint: seções do roteiro (que se
 * arrastam, recolhem e escondem) e, dentro delas, as miniaturas numeradas.
 */
export function PainelDeSlides({
  secoes,
  secaoSelecionada,
  indiceSelecionado,
  miniatura,
  onSelecionarSecao,
  onSelecionarSlide,
  onAbrir,
  onMostrar,
  onMover,
}: {
  secoes: SecaoDoPainel[];
  secaoSelecionada: string | null;
  indiceSelecionado: number;
  miniatura: (indice: number) => ReactNode;
  onSelecionarSecao: (id: string) => void;
  onSelecionarSlide: (indice: number) => void;
  /** Duplo clique: abre o slide para editar. */
  onAbrir: (indice: number) => void;
  onMostrar: (id: string, ativo: boolean) => void;
  onMover: (de: number, para: number) => void;
}) {
  const [recolhidas, setRecolhidas] = useState<Set<string>>(new Set());
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const ids = secoes.map((s) => s.id);
  const nomeDe = (id: string | number) => secoes.find((s) => s.id === id)?.nome ?? "Seção";
  const posicaoDe = (id: string | number) => ids.indexOf(String(id)) + 1;
  function soltar({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    onMover(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  }
  return (
    <DndContext
      sensors={sensores}
      collisionDetection={closestCenter}
      modifiers={[soNaVertical]}
      onDragEnd={soltar}
      accessibility={{
        announcements: anuncios(nomeDe, posicaoDe),
        screenReaderInstructions: { draggable: "Para mudar de lugar, aperte espaço, use as setas para cima e para baixo e aperte espaço de novo para soltar. Esc cancela." },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol className="flex flex-col gap-2.5" aria-label="Slides da apresentação">
          {secoes.map((s) => (
            <Secao
              key={s.id}
              secao={s}
              selecionada={s.id === secaoSelecionada}
              indiceSelecionado={indiceSelecionado}
              recolhida={recolhidas.has(s.id)}
              onRecolher={() =>
                setRecolhidas((r) => {
                  const n = new Set(r);
                  if (n.has(s.id)) n.delete(s.id);
                  else n.add(s.id);
                  return n;
                })
              }
              onSelecionarSecao={() => onSelecionarSecao(s.id)}
              onSelecionarSlide={onSelecionarSlide}
              onAbrir={onAbrir}
              onMostrar={(ativo) => onMostrar(s.id, ativo)}
              miniatura={miniatura}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

/* ------------------------------------------------------------------ */
/* Classificação de slides (grade)                                      */
/* ------------------------------------------------------------------ */

function CartaoDaGrade({
  secao,
  selecionada,
  miniatura,
  onSelecionar,
  onAbrir,
  onMostrar,
}: {
  secao: SecaoDoPainel;
  selecionada: boolean;
  miniatura: (indice: number) => ReactNode;
  onSelecionar: () => void;
  onAbrir: () => void;
  onMostrar: (ativo: boolean) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: secao.id });
  const primeiro = secao.slides[0];
  const varios = secao.slides.length > 1;
  const numero = primeiro ? (varios ? `${primeiro.indice + 1}–${secao.slides[secao.slides.length - 1].indice + 1}` : String(primeiro.indice + 1)) : "—";
  return (
    <li ref={setNodeRef} data-secao={secao.id} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn("group relative flex flex-col gap-1.5", isDragging && "z-10")}>
      <div className="relative">
        {/* Seção com vários slides: um "maço" atrás da miniatura. */}
        {varios && secao.ativo ? <span aria-hidden="true" className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-[8px] bg-bg-card ring-1 ring-border" /> : null}
        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={onSelecionar}
          onDoubleClick={onAbrir}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onAbrir();
            } else listeners?.onKeyDown?.(e);
          }}
          aria-roledescription="slide arrastável"
          aria-current={selecionada ? "true" : undefined}
          aria-label={`${numero === "—" ? "" : `Slide ${numero}: `}${secao.nome}${secao.ativo ? "" : " (oculto)"}. Enter abre; espaço pega para mudar de lugar.`}
          className={cn(
            "relative block w-full cursor-grab touch-none overflow-hidden rounded-[8px] bg-bg-card outline-offset-4 transition-shadow focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing",
            selecionada ? "ring-[3px] ring-primary" : "ring-1 ring-border hover:ring-border-strong",
            isDragging && "shadow-[var(--shadow-elevated)]",
          )}
        >
          {secao.ativo && primeiro ? (
            <span className="pointer-events-none block">{miniatura(primeiro.indice)}</span>
          ) : (
            <span className="flex aspect-video flex-col items-center justify-center gap-1.5 border-2 border-dashed border-border bg-bg-inset/50 text-xs text-text-muted">
              {secao.ativo ? <CircleDashed className="size-5" aria-hidden="true" /> : <EyeOff className="size-5" aria-hidden="true" />}
              {secao.ativo ? "Sem slide agora" : "Oculto na apresentação"}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onMostrar(!secao.ativo)}
          aria-label={secao.ativo ? `Ocultar ${secao.nome} na apresentação` : `Mostrar ${secao.nome} na apresentação`}
          title={secao.ativo ? "Ocultar na apresentação" : "Mostrar na apresentação"}
          className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-[6px] bg-bg-card/95 text-text-light opacity-0 shadow-sm ring-1 ring-border transition-opacity hover:text-text focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100 pointer-coarse:opacity-100"
        >
          {secao.ativo ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
        {secao.quem?.length ? (
          <span className="pointer-events-none absolute bottom-2 left-2">
            <QuemEsta quem={secao.quem} tamanho="md" />
          </span>
        ) : null}
      </div>
      <p className={cn("flex min-w-0 items-baseline gap-2 px-0.5 text-xs", secao.ativo ? "text-text" : "text-text-muted")}>
        <span className={cn("shrink-0 font-bold tabular-nums", selecionada ? "text-primary" : "text-text-light")}>{numero}</span>
        <span className="min-w-0 truncate font-medium" title={secao.nome}>
          {secao.nome}
        </span>
        {varios ? <span className="ml-auto shrink-0 tabular-nums text-text-muted">{secao.slides.length} slides</span> : null}
      </p>
    </li>
  );
}

const TAMANHOS_DA_GRADE = [160, 200, 240, 300, 380] as const;

/**
 * Classificação de slides, como no PowerPoint: todas as seções numa grade
 * grande, para ver a apresentação inteira e mudar a ordem arrastando.
 */
export function GradeDeSlides({
  secoes,
  secaoSelecionada,
  miniatura,
  onSelecionarSecao,
  onAbrir,
  onMostrar,
  onMover,
}: {
  secoes: SecaoDoPainel[];
  secaoSelecionada: string | null;
  miniatura: (indice: number) => ReactNode;
  onSelecionarSecao: (id: string) => void;
  /** Duplo clique ou Enter: volta ao modo normal neste slide. */
  onAbrir: (id: string) => void;
  onMostrar: (id: string, ativo: boolean) => void;
  onMover: (de: number, para: number) => void;
}) {
  const [tamanho, setTamanho] = useState(2);
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const ids = secoes.map((s) => s.id);
  const nomeDe = (id: string | number) => secoes.find((s) => s.id === id)?.nome ?? "Slide";
  const posicaoDe = (id: string | number) => ids.indexOf(String(id)) + 1;
  const totalDeSlides = secoes.reduce((n, s) => n + (s.ativo ? s.slides.length : 0), 0);
  function soltar({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    onMover(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  }
  return (
    <section aria-label="Classificação de slides" className="flex min-h-0 flex-1 flex-col rounded-[var(--radius-lg)] border border-border bg-bg-inset/40">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-2.5">
        <h2 className="text-sm font-semibold text-text">Classificação de slides</h2>
        <p className="min-w-0 flex-1 text-xs text-text-light">
          {totalDeSlides} {totalDeSlides === 1 ? "slide" : "slides"} · arraste para mudar a ordem; clique duas vezes para abrir.
        </p>
        <div className="flex items-center gap-1" role="group" aria-label="Tamanho das miniaturas">
          <button type="button" onClick={() => setTamanho((t) => Math.max(0, t - 1))} disabled={tamanho === 0} aria-label="Miniaturas menores" title="Menores" className="flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-text-light hover:bg-bg-inset hover:text-text disabled:opacity-40">
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <input
            type="range"
            min={0}
            max={TAMANHOS_DA_GRADE.length - 1}
            value={tamanho}
            onChange={(e) => setTamanho(Number(e.target.value))}
            aria-label="Tamanho das miniaturas"
            className="w-24 accent-[var(--color-primary)]"
          />
          <button type="button" onClick={() => setTamanho((t) => Math.min(TAMANHOS_DA_GRADE.length - 1, t + 1))} disabled={tamanho === TAMANHOS_DA_GRADE.length - 1} aria-label="Miniaturas maiores" title="Maiores" className="flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-text-light hover:bg-bg-inset hover:text-text disabled:opacity-40">
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <DndContext
          sensors={sensores}
          collisionDetection={closestCenter}
          onDragEnd={soltar}
          accessibility={{
            announcements: anuncios(nomeDe, posicaoDe),
            screenReaderInstructions: { draggable: "Para mudar de lugar, aperte espaço, use as setas e aperte espaço de novo para soltar. Esc cancela." },
          }}
        >
          <SortableContext items={ids} strategy={rectSortingStrategy}>
            <ol className="grid gap-x-5 gap-y-6" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${TAMANHOS_DA_GRADE[tamanho]}px, 1fr))` }}>
              {secoes.map((s) => (
                <CartaoDaGrade
                  key={s.id}
                  secao={s}
                  selecionada={s.id === secaoSelecionada}
                  miniatura={miniatura}
                  onSelecionar={() => onSelecionarSecao(s.id)}
                  onAbrir={() => onAbrir(s.id)}
                  onMostrar={(ativo) => onMostrar(s.id, ativo)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      </div>
    </section>
  );
}
