"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, CircleDashed, Eye, EyeOff, GripVertical, Minus, Plus, RotateCcw } from "lucide-react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type Modifier } from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/lib/cn";

export interface SecaoDoPainel {
  /** Id do item na lista (a seção, ou "seção~2" para um trecho dela mais adiante). */
  id: string;
  /** Seção do roteiro, quando o item é um trecho dela (ordem própria dos slides). */
  secaoId?: string;
  nome: string;
  ativo: boolean;
  /** Slides que a seção gera agora (índices na apresentação). */
  slides: { indice: number; chave: string; rotulo: string; oculto?: boolean }[];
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
                      aria-label={`Slide ${s.indice + 1}: ${s.rotulo}${s.oculto ? " (oculto na apresentação)" : ""}`}
                      title={s.oculto ? `${s.rotulo} · oculto na apresentação` : s.rotulo}
                      className={cn(
                        "relative block min-w-0 flex-1 overflow-hidden rounded-[6px] bg-bg-card outline-offset-2 transition-shadow focus-visible:outline-2 focus-visible:outline-primary",
                        ativo ? "ring-2 ring-primary" : "ring-1 ring-border hover:ring-border-strong",
                      )}
                    >
                      <span className={cn("block", s.oculto && "opacity-35 grayscale")}>{miniatura(s.indice)}</span>
                      {s.oculto ? (
                        <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-navy/85 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          <EyeOff className="size-3" aria-hidden="true" />
                          Oculto
                        </span>
                      ) : null}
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
              selecionada={(s.secaoId ?? s.id) === secaoSelecionada}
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
              onSelecionarSecao={() => onSelecionarSecao(s.secaoId ?? s.id)}
              onSelecionarSlide={onSelecionarSlide}
              onAbrir={onAbrir}
              onMostrar={(ativo) => onMostrar(s.secaoId ?? s.id, ativo)}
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

export interface SlideDaGrade {
  chave: string;
  indice: number;
  rotulo: string;
  secaoId: string;
  oculto?: boolean;
}

function CartaoDaGrade({ slide, selecionado, miniatura, onSelecionar, onAbrir, onOcultar }: { slide: SlideDaGrade; selecionado: boolean; miniatura: (indice: number) => ReactNode; onSelecionar: () => void; onAbrir: () => void; onOcultar: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: slide.chave });
  return (
    <li ref={setNodeRef} data-chave={slide.chave} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn("group relative flex flex-col gap-1.5", isDragging && "z-10")}>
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
        aria-current={selecionado ? "true" : undefined}
        aria-label={`Slide ${slide.indice + 1}: ${slide.rotulo}. Enter abre; espaço pega para mudar de lugar.`}
        className={cn(
          "relative block w-full cursor-grab touch-none overflow-hidden rounded-[8px] bg-bg-card outline-offset-4 transition-shadow focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing",
          selecionado ? "ring-[3px] ring-primary" : "ring-1 ring-border hover:ring-border-strong",
          isDragging && "shadow-[var(--shadow-elevated)]",
        )}
      >
        <span className={cn("pointer-events-none block", slide.oculto && "opacity-35 grayscale")}>{miniatura(slide.indice)}</span>
        {slide.oculto ? (
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-navy/85 px-2 py-0.5 text-[11px] font-semibold text-white">
            <EyeOff className="size-3.5" aria-hidden="true" />
            Oculto
          </span>
        ) : null}
      </button>
      <button
        type="button"
        onClick={onOcultar}
        aria-label={slide.oculto ? `Mostrar o slide ${slide.indice + 1} na apresentação` : `Ocultar só o slide ${slide.indice + 1}`}
        title={slide.oculto ? "Mostrar na apresentação" : "Ocultar só este slide"}
        className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-[6px] bg-bg-card/95 text-text-light opacity-0 shadow-sm ring-1 ring-border transition-opacity hover:text-text focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100 pointer-coarse:opacity-100"
      >
        {slide.oculto ? <Eye className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}
      </button>
      <p className="flex min-w-0 items-baseline gap-2 px-0.5 text-xs text-text">
        <span className={cn("shrink-0 font-bold tabular-nums", selecionado ? "text-primary" : "text-text-light")}>{slide.indice + 1}</span>
        <span className="min-w-0 truncate font-medium" title={slide.rotulo}>
          {slide.rotulo}
        </span>
      </p>
    </li>
  );
}

const TAMANHOS_DA_GRADE = [160, 200, 240, 300, 380] as const;

/**
 * Classificação de slides, como no PowerPoint: todos os slides numa grade
 * grande, cada um arrastável sozinho (fora do bloco da seção). A ordem
 * própria fica guardada e dá para voltar à ordem das seções.
 */
export function GradeDeSlides({
  slides,
  foraDaApresentacao,
  chaveSelecionada,
  ordemPropria,
  miniatura,
  onSelecionarSlide,
  onAbrir,
  onMostrar,
  onMover,
  onVoltarOrdem,
  onMostrarSlide,
}: {
  slides: SlideDaGrade[];
  /** Esconde ou mostra só um slide (chave). */
  onMostrarSlide: (chave: string) => void;
  /** Seções ocultas ou sem slide agora. */
  foraDaApresentacao: { id: string; nome: string; ativo: boolean }[];
  chaveSelecionada: string | null;
  /** Os slides seguem uma ordem própria (não a das seções). */
  ordemPropria: boolean;
  miniatura: (indice: number) => ReactNode;
  onSelecionarSlide: (indice: number) => void;
  /** Duplo clique ou Enter: volta ao modo normal neste slide. */
  onAbrir: (indice: number) => void;
  onMostrar: (secaoId: string, ativo: boolean) => void;
  onMover: (de: number, para: number) => void;
  onVoltarOrdem: () => void;
}) {
  const [tamanho, setTamanho] = useState(2);
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const ids = slides.map((s) => s.chave);
  const nomeDe = (id: string | number) => slides.find((s) => s.chave === id)?.rotulo ?? "Slide";
  const posicaoDe = (id: string | number) => ids.indexOf(String(id)) + 1;
  function soltar({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    onMover(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  }
  return (
    <section aria-label="Classificação de slides" className="flex min-h-0 flex-1 flex-col rounded-[var(--radius-lg)] border border-border bg-bg-inset/40">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-2.5">
        <h2 className="text-sm font-semibold text-text">Classificação de slides</h2>
        <p className="min-w-0 flex-1 text-xs text-text-light">
          {slides.length} {slides.length === 1 ? "slide" : "slides"}
          {slides.some((s) => s.oculto) ? ` (${slides.filter((s) => s.oculto).length} ${slides.filter((s) => s.oculto).length === 1 ? "oculto" : "ocultos"})` : ""} · arraste um slide para mudar de lugar; clique duas vezes para abrir.
        </p>
        {ordemPropria ? (
          <button type="button" onClick={onVoltarOrdem} className="inline-flex min-h-8 items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 text-xs font-semibold text-primary hover:bg-primary-subtle" title="Os slides voltam a seguir a ordem das seções do roteiro">
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Voltar à ordem das seções
          </button>
        ) : null}
        <div className="flex items-center gap-1" role="group" aria-label="Tamanho das miniaturas">
          <button type="button" onClick={() => setTamanho((t) => Math.max(0, t - 1))} disabled={tamanho === 0} aria-label="Miniaturas menores" title="Menores" className="flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-text-light hover:bg-bg-inset hover:text-text disabled:opacity-40">
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <input type="range" min={0} max={TAMANHOS_DA_GRADE.length - 1} value={tamanho} onChange={(e) => setTamanho(Number(e.target.value))} aria-label="Tamanho das miniaturas" className="w-24 accent-[var(--color-primary)]" />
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
              {slides.map((s) => (
                <CartaoDaGrade key={s.chave} slide={s} selecionado={s.chave === chaveSelecionada} miniatura={miniatura} onSelecionar={() => onSelecionarSlide(s.indice)} onAbrir={() => onAbrir(s.indice)} onOcultar={() => onMostrarSlide(s.chave)} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        {foraDaApresentacao.length ? (
          <div className="mt-8 flex flex-col gap-2 border-t border-border pt-4">
            <h3 className="text-xs font-semibold text-text-light">Fora da apresentação agora</h3>
            <ul className="flex flex-wrap gap-2">
              {foraDaApresentacao.map((s) => (
                <li key={s.id} className="flex items-center gap-1.5 rounded-full border border-dashed border-border bg-bg-card py-0.5 pl-3 pr-0.5 text-xs text-text-light">
                  {s.ativo ? <CircleDashed className="size-3.5" aria-hidden="true" /> : <EyeOff className="size-3.5" aria-hidden="true" />}
                  <span className="max-w-56 truncate">{s.nome}</span>
                  <span className="text-text-muted">· {s.ativo ? "sem slide no período" : "oculto"}</span>
                  {!s.ativo ? (
                    <button type="button" onClick={() => onMostrar(s.id, true)} className="ml-1 min-h-7 rounded-full px-2.5 font-semibold text-primary hover:bg-primary-subtle">
                      Mostrar
                    </button>
                  ) : <span className="w-2" />}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
