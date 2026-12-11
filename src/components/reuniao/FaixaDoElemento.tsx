"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  Bold,
  Highlighter,
  Link2,
  VolumeX,
  Table2,
  Play,
  Square,
  BringToFront,
  ChevronDown,
  Copy,
  EyeOff,
  ImagePlus,
  Italic,
  ListOrdered,
  Minus,
  MoreHorizontal,
  Pencil,
  ZoomIn,
  ZoomOut,
  PaintBucket,
  PanelRight,
  Plus,
  RotateCcw,
  SendToBack,
  Sparkles,
  Loader2,
  Trash2,
  Type,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { EFEITOS, ESTILOS_DE_TEXTO, QUANDO, estiloDoTexto, temEntrada, type ElementoSlide, type ElementoTexto } from "@/lib/slidePersonalizado";
import { SeletorCor } from "@/components/reuniao/FormatacaoLivre";
import { BotaoDaFaixa, GrupoDaFaixa, SeparadorDaFaixa } from "@/components/reuniao/FaixaDeOpcoes";
import { INSERIR, noDaParte, type AcoesDosElementos } from "@/components/reuniao/EditorPersonalizado";
import { textosDentro } from "@/lib/textoNoSlide";
import { useTextoEmEdicao } from "@/components/reuniao/marcasDoTexto";
import { TextoComMarcas } from "@/components/reuniao/SlidePersonalizado";
import { letrasQueCabem } from "@/lib/ideiasDeDesign";
import { reescreverTexto } from "@/lib/reuniaoCliente";
import { textoSemMarcas } from "@/lib/textoRico";

/* ------------------------------------------------------------------ */
/* Peças pequenas da faixa                                              */
/* ------------------------------------------------------------------ */

/** Botão só de ícone (negrito, alinhar…), com estado ligado/desligado. */
function BotaoPequeno({ rotulo, ativo, onClick, children, disabled, perigo, segurarFoco }: { rotulo: string; ativo?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; perigo?: boolean; segurarFoco?: boolean }) {
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      aria-pressed={ativo}
      onClick={onClick}
      // Com um texto sendo escrito no slide, o clique não pode tirar o foco dele.
      onPointerDown={segurarFoco ? (e) => e.preventDefault() : undefined}
      disabled={disabled}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-40 [&>svg]:size-4",
        ativo ? "bg-primary-subtle text-primary" : perigo ? "text-text hover:bg-danger/10 hover:text-danger" : "text-text hover:bg-bg-inset",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Negrito e Destaque. Escrevendo no slide, valem para as palavras
 * selecionadas (ou a do cursor); senão, Negrito vale para a caixa inteira.
 */
function BotoesDeMarca({ texto, mudar }: { texto: ElementoTexto | null; mudar: (c: Record<string, unknown>) => void }) {
  const escrevendo = useTextoEmEdicao();
  const emTexto = !!texto && !!escrevendo;
  return (
    <>
      <BotaoPequeno
        rotulo={emTexto ? "Negrito nas palavras selecionadas (Ctrl+B)" : "Negrito"}
        ativo={emTexto ? escrevendo.ativo("negrito") : !!texto?.negrito}
        disabled={!texto}
        segurarFoco
        onClick={() => (emTexto ? escrevendo.alternar("negrito") : mudar({ negrito: !texto?.negrito }))}
      >
        <Bold />
      </BotaoPequeno>
      {texto ? (
        <BotaoPequeno
          rotulo={emTexto ? "Destacar as palavras selecionadas com a cor do tema (Ctrl+Shift+H)" : "Destaque: clique duas vezes no texto e selecione as palavras"}
          ativo={emTexto && escrevendo.ativo("destaque")}
          disabled={!emTexto}
          segurarFoco
          onClick={() => escrevendo?.alternar("destaque")}
        >
          <Highlighter />
        </BotaoPequeno>
      ) : null}
    </>
  );
}

/** Balão preso a um botão da faixa, fora dela (a faixa corta o que passa da altura). */
function Balao({ ancora, aberto, onFechar, children, larga }: { ancora: HTMLElement | null; aberto: boolean; onFechar: () => void; children: ReactNode; larga?: boolean }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    if (!aberto || !ancora) return;
    const r = ancora.getBoundingClientRect();
    const largura = caixa.current?.offsetWidth ?? 280;
    setPos({ x: Math.max(8, Math.min(r.left, window.innerWidth - largura - 8)), y: r.bottom + 6 });
  }, [aberto, ancora]);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (caixa.current?.contains(e.target as Node) || ancora?.contains(e.target as Node)) return;
      onFechar();
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("pointerdown", fora, true);
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("pointerdown", fora, true);
      window.removeEventListener("keydown", tecla);
    };
  }, [aberto, ancora, onFechar]);
  if (!aberto || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={caixa}
      role="dialog"
      className={cn("fixed z-[80] rounded-[var(--radius-lg)] border border-border bg-bg-card p-3 shadow-xl", larga ? "w-96 max-w-[calc(100vw-16px)]" : "w-72")}
      style={{ left: pos?.x ?? -9999, top: pos?.y ?? -9999 }}
    >
      {children}
    </div>,
    document.body,
  );
}

/** Cor na faixa: ícone com a barrinha da cor atual; abre a paleta. */
function CorNaFaixa({ rotulo, valor, onChange, icone, permitePadrao = true }: { rotulo: string; valor: string | null; onChange: (c: string | null) => void; icone: ReactNode; permitePadrao?: boolean }) {
  const [ancora, setAncora] = useState<HTMLButtonElement | null>(null);
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        ref={setAncora}
        type="button"
        title={rotulo}
        aria-label={rotulo}
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        className="flex h-8 shrink-0 items-center gap-0.5 rounded-[var(--radius-sm)] px-1.5 text-text hover:bg-bg-inset focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="flex flex-col items-center [&>svg]:size-4">
          {icone}
          <span className="mt-0.5 h-1 w-4 rounded-full border border-border" style={{ background: valor ?? "transparent" }} aria-hidden="true" />
        </span>
        <ChevronDown className="size-3 text-text-muted" aria-hidden="true" />
      </button>
      <Balao ancora={ancora} aberto={aberto} onFechar={() => setAberto(false)}>
        <SeletorCor
          rotulo={rotulo}
          valor={valor}
          permitePadrao={permitePadrao}
          onChange={(c) => {
            onChange(c);
            setAberto(false);
          }}
        />
      </Balao>
    </>
  );
}

/** Tamanho com − e +, como a caixa de tamanho da fonte. */
function TamanhoNaFaixa({ valor, min, max, onChange, rotulo, passo: passoFixo, sufixo }: { valor: number; min: number; max: number; onChange: (v: number) => void; rotulo: string; passo?: number; sufixo?: string }) {
  const [texto, setTexto] = useState(String(valor));
  const [valorAntes, setValorAntes] = useState(valor);
  if (valor !== valorAntes) {
    setValorAntes(valor);
    setTexto(String(valor));
  }
  const passo = passoFixo ?? (valor >= 100 ? 8 : valor >= 40 ? 4 : 2);
  const aplicar = (v: number) => onChange(Math.max(min, Math.min(max, Math.round(v))));
  return (
    <div className="flex h-8 shrink-0 items-center rounded-[var(--radius-sm)] border border-border bg-bg-card" title={rotulo}>
      <button type="button" onClick={() => aplicar(valor - passo)} aria-label="Diminuir" className="flex size-7 items-center justify-center text-text-light hover:text-text">
        <Minus className="size-3.5" aria-hidden="true" />
      </button>
      <input
        value={texto}
        inputMode="numeric"
        aria-label={rotulo}
        onChange={(e) => setTexto(e.target.value.replace(/\D/g, ""))}
        onBlur={() => (texto ? aplicar(Number(texto)) : setTexto(String(valor)))}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="w-9 bg-transparent text-center text-sm font-semibold tabular-nums text-text outline-none"
      />
      {sufixo ? <span className="-ml-1 pr-0.5 text-xs text-text-light">{sufixo}</span> : null}
      <button type="button" onClick={() => aplicar(valor + passo)} aria-label="Aumentar" className="flex size-7 items-center justify-center text-text-light hover:text-text">
        <Plus className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Grupo da faixa com várias linhas de ferramentas pequenas (Fonte, Parágrafo). */
function Linhas({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1 [@media(max-height:1000px)]:flex-row [@media(max-height:1000px)]:items-center">{children}</div>;
}
function Linha({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-0.5">{children}</div>;
}

/* ------------------------------------------------------------------ */
/* Abas                                                                 */
/* ------------------------------------------------------------------ */

const DICA_SEM_SLIDE = "Escolha um slide para inserir";

/** Aba Inserir: textos, ilustrações e os blocos com números do portal. */
export function AbaInserir({ acoes, disponivel, onNovoSlide }: { acoes: AcoesDosElementos | null; disponivel: boolean; onNovoSlide: () => void }) {
  const botao = (nome: string) => {
    const item = INSERIR.find((x) => x.nome === nome)!;
    const Icone = item.Icone;
    const enviandoImagem = item.tipo === "imagem" && !!acoes?.enviando;
    return (
      <BotaoDaFaixa
        key={nome}
        icone={<Icone />}
        rotulo={enviandoImagem ? "Enviando…" : nome}
        onClick={() => acoes?.adicionar(item.tipo, item.titulo)}
        disabled={!disponivel || !acoes || enviandoImagem}
        title={!disponivel ? DICA_SEM_SLIDE : item.grupo === "portal" ? `${nome}: números do portal, atualizados na hora` : nome}
      />
    );
  };
  return (
    <div className="flex items-stretch gap-x-4 gap-y-3 overflow-x-auto pb-1 [@media(max-height:1000px)]:gap-x-2.5">
      <GrupoDaFaixa nome="Slides">
        <BotaoDaFaixa icone={<Plus />} rotulo="Novo slide" onClick={onNovoSlide} destaque />
      </GrupoDaFaixa>
      <SeparadorDaFaixa />
      <GrupoDaFaixa nome="Texto">{["Título", "Texto", "Lista"].map(botao)}</GrupoDaFaixa>
      <SeparadorDaFaixa />
      <GrupoDaFaixa nome="Ilustrações">{["Imagem", "Forma", "Tabela"].map(botao)}</GrupoDaFaixa>
      <SeparadorDaFaixa />
      <GrupoDaFaixa nome="Mídia">{["Vídeo"].map(botao)}</GrupoDaFaixa>
      <SeparadorDaFaixa />
      <GrupoDaFaixa nome="Números do portal (se atualizam sozinhos)">{["Atleta", "Número", "Ranking", "Fotos", "Análise"].map(botao)}</GrupoDaFaixa>
    </div>
  );
}

type Mudar = (campos: Record<string, unknown>) => void;

/** Estilos do tema (como os de Word e PowerPoint): cada um aparece com a cara dele. */
type AcaoDoTexto = "encurtar" | "corrigir" | "direto";
const ACOES_DO_TEXTO: { id: AcaoDoTexto; nome: string; dica: string }[] = [
  { id: "encurtar", nome: "Encurtar", dica: "Menos palavras, a mesma ideia" },
  { id: "corrigir", nome: "Corrigir o português", dica: "Acentos, pontuação e concordância" },
  { id: "direto", nome: "Deixar mais direto", dica: "Fácil de ler de longe, no telão" },
];

/**
 * Reescrever com IA: encurtar (até caber, quando o texto passa da caixa),
 * corrigir ou deixar mais direto. Mostra até três versões; só muda ao clicar.
 */
function GrupoReescrever({ el, mudar }: { el: ElementoTexto; mudar: Mudar }) {
  const [ancora, setAncora] = useState<HTMLButtonElement | null>(null);
  const [aberto, setAberto] = useState(false);
  const [estado, setEstado] = useState<{ fase: "menu" } | { fase: "carregando"; acao: AcaoDoTexto } | { fase: "versoes"; acao: AcaoDoTexto; versoes: string[] } | { fase: "erro"; acao: AcaoDoTexto; mensagem: string }>({ fase: "menu" });
  const cabe = letrasQueCabem(el);
  const marcas = { pesoNegrito: 800, corDestaque: "var(--color-primary)" };
  async function pedir(acao: AcaoDoTexto) {
    setEstado({ fase: "carregando", acao });
    try {
      const versoes = await reescreverTexto(el.texto, acao, acao === "encurtar" ? (cabe ?? Math.max(8, Math.round(textoSemMarcas(el.texto).length * 0.7))) : null);
      setEstado({ fase: "versoes", acao, versoes });
    } catch (e) {
      setEstado({ fase: "erro", acao, mensagem: e instanceof Error ? e.message : "Não foi possível reescrever agora." });
    }
  }
  const fechar = () => {
    setAberto(false);
    setEstado({ fase: "menu" });
  };
  const nomeDa = (a: AcaoDoTexto) => ACOES_DO_TEXTO.find((x) => x.id === a)?.nome ?? "";
  return (
    <GrupoDaFaixa nome="IA">
      <button
        ref={setAncora}
        type="button"
        onClick={() => (aberto ? fechar() : setAberto(true))}
        aria-expanded={aberto}
        title="Encurtar, corrigir ou deixar o texto mais direto"
        className="relative flex h-full min-h-9 shrink-0 flex-col items-center justify-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs font-medium text-text hover:bg-bg-inset [@media(max-height:1000px)]:flex-row [@media(max-height:1000px)]:gap-1.5 [@media(max-height:1000px)]:text-sm"
      >
        <Sparkles className="size-5 text-primary [@media(max-height:1000px)]:size-4" aria-hidden="true" />
        Reescrever
        {cabe != null ? <span className="absolute right-1 top-1 size-2 rounded-full bg-warning" aria-label="O texto não cabe na caixa" /> : null}
      </button>
      <Balao ancora={ancora} aberto={aberto} onFechar={fechar} larga>
        {estado.fase === "menu" ? (
          <div className="flex flex-col gap-1">
            {ACOES_DO_TEXTO.map((a) => (
              <button key={a.id} type="button" onClick={() => void pedir(a.id)} className="flex flex-col items-start gap-0.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-left hover:bg-bg-inset">
                <span className="flex items-center gap-2 text-sm font-semibold text-text">
                  {a.nome}
                  {a.id === "encurtar" && cabe != null ? <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold text-warning">O texto não cabe</span> : null}
                </span>
                <span className="text-xs text-text-light">{a.id === "encurtar" && cabe != null ? `Até ${cabe} letras, para caber na caixa` : a.dica}</span>
              </button>
            ))}
            <p className="mt-1 border-t border-border-subtle px-2.5 pt-2 text-[11px] text-text-muted">O texto vai para a IA só para esta revisão. Nada muda antes de você escolher.</p>
          </div>
        ) : estado.fase === "carregando" ? (
          <p role="status" className="flex items-center gap-2 px-1 py-3 text-sm text-text-light">
            <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
            {nomeDa(estado.acao)}…
          </p>
        ) : estado.fase === "erro" ? (
          <div className="flex flex-col gap-2">
            <p role="alert" className="text-sm text-text">
              {estado.mensagem}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => void pedir(estado.acao)} className="min-h-8 rounded-[var(--radius-sm)] bg-primary px-3 text-sm font-semibold text-on-primary hover:bg-primary-hover">
                Tentar de novo
              </button>
              <button type="button" onClick={() => setEstado({ fase: "menu" })} className="min-h-8 rounded-[var(--radius-sm)] px-3 text-sm font-medium text-text-light hover:bg-bg-inset">
                Voltar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <p className="px-1 text-xs font-semibold text-text-light">{nomeDa(estado.acao)}: escolha uma versão</p>
            <ul className="flex flex-col gap-1.5">
              {estado.versoes.map((v, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => {
                      mudar({ texto: v });
                      fechar();
                    }}
                    className="w-full whitespace-pre-wrap rounded-[var(--radius)] border border-border bg-bg px-3 py-2 text-left text-sm text-text hover:border-primary hover:bg-primary-subtle/40"
                  >
                    <TextoComMarcas texto={v} marcas={marcas} />
                    <span className="mt-1 block text-[11px] tabular-nums text-text-muted">{textoSemMarcas(v).length} letras</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => void pedir(estado.acao)} className="min-h-8 rounded-[var(--radius-sm)] px-2.5 text-sm font-medium text-primary hover:bg-primary-subtle">
                Outras versões
              </button>
              <button type="button" onClick={() => setEstado({ fase: "menu" })} className="min-h-8 rounded-[var(--radius-sm)] px-2.5 text-sm font-medium text-text-light hover:bg-bg-inset">
                Voltar
              </button>
            </div>
          </div>
        )}
      </Balao>
    </GrupoDaFaixa>
  );
}

function GrupoEstilos({ el, mudar }: { el: ElementoTexto; mudar: Mudar }) {
  const [ancora, setAncora] = useState<HTMLButtonElement | null>(null);
  const [aberto, setAberto] = useState(false);
  const atual = estiloDoTexto(el);
  return (
    <GrupoDaFaixa nome="Estilos">
      <button
        ref={setAncora}
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
        title="Estilos de texto da apresentação"
        className="flex h-full min-h-9 min-w-24 shrink-0 flex-col items-start justify-center gap-0.5 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2.5 text-left hover:border-primary [@media(max-height:1000px)]:flex-row [@media(max-height:1000px)]:items-center [@media(max-height:1000px)]:gap-1.5"
      >
        <span className="text-[11px] text-text-light">Estilo</span>
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-text">
          {ESTILOS_DE_TEXTO.find((e) => e.id === atual)?.nome ?? "Personalizado"}
          <ChevronDown className="size-3 text-text-muted" aria-hidden="true" />
        </span>
      </button>
      <Balao ancora={ancora} aberto={aberto} onFechar={() => setAberto(false)}>
        <ul className="flex flex-col gap-0.5" role="listbox" aria-label="Estilos de texto">
          {ESTILOS_DE_TEXTO.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                role="option"
                aria-selected={atual === e.id}
                onClick={() => {
                  mudar(e.campos);
                  setAberto(false);
                }}
                className={cn("flex w-full items-baseline justify-between gap-3 rounded-[var(--radius-sm)] px-2.5 py-2 text-left hover:bg-bg-inset", atual === e.id && "bg-primary-subtle")}
              >
                <span
                  className={cn("min-w-0 truncate text-text", e.campos.negrito ? "font-extrabold" : "font-normal", e.campos.caixaAlta && "uppercase tracking-tight")}
                  style={{ fontSize: Math.round(12 + e.campos.tamanho / 9) }}
                >
                  {e.nome}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-text-muted">{e.campos.tamanho}</span>
              </button>
            </li>
          ))}
        </ul>
      </Balao>
    </GrupoDaFaixa>
  );
}

/** Fonte e parágrafo de um texto ou lista: o que fica no Início e no Formatar. */
export function GrupoFonte({ el, mudar, disponivel = true }: { el: ElementoSlide | null; mudar: Mudar; disponivel?: boolean }) {
  const texto = el?.tipo === "texto" ? el : null;
  const lista = el?.tipo === "lista" ? el : null;
  const ativo = disponivel && (!!texto || !!lista);
  return (
    <>
      <GrupoDaFaixa nome="Fonte" className={cn(!ativo && "pointer-events-none opacity-40")}>
        <Linhas>
          <Linha>
            <select
              aria-label="Fonte"
              value={texto?.fonte ?? "texto"}
              disabled={!texto}
              onChange={(e) => mudar({ fonte: e.target.value })}
              className="h-8 w-[9.5rem] rounded-[var(--radius-sm)] border border-border bg-bg-card px-2 text-sm text-text outline-none focus:border-primary disabled:opacity-60 [@media(max-height:1000px)]:w-32"
            >
              <option value="titulo">Fonte de título</option>
              <option value="texto">Fonte de texto</option>
            </select>
            <TamanhoNaFaixa rotulo="Tamanho da fonte" valor={texto?.tamanho ?? lista?.tamanho ?? 48} min={texto ? 12 : 16} max={texto ? 320 : 120} onChange={(v) => mudar({ tamanho: v })} />
          </Linha>
          <Linha>
            <BotoesDeMarca texto={texto} mudar={mudar} />
            <BotaoPequeno rotulo="Itálico" ativo={!!texto?.italico} disabled={!texto} onClick={() => mudar({ italico: !texto?.italico })}>
              <Italic />
            </BotaoPequeno>
            <BotaoPequeno rotulo="Tudo maiúsculo" ativo={!!texto?.caixaAlta} disabled={!texto} onClick={() => mudar({ caixaAlta: !texto?.caixaAlta })}>
              <Type />
            </BotaoPequeno>
            <CorNaFaixa rotulo="Cor do texto" valor={texto?.cor ?? lista?.cor ?? null} onChange={(c) => mudar({ cor: c })} icone={<Type />} />
            {texto ? <CorNaFaixa rotulo="Preenchimento da caixa" valor={texto.fundo} onChange={(c) => mudar({ fundo: c })} icone={<PaintBucket />} /> : null}
          </Linha>
        </Linhas>
      </GrupoDaFaixa>
      <SeparadorDaFaixa />
      <GrupoDaFaixa nome="Parágrafo" className={cn(!ativo && "pointer-events-none opacity-40")}>
        <Linhas>
          <Linha>
            {(
              [
                ["esquerda", "Alinhar à esquerda", AlignLeft],
                ["centro", "Centralizar", AlignCenter],
                ["direita", "Alinhar à direita", AlignRight],
              ] as const
            ).map(([v, nome, I]) => (
              <BotaoPequeno key={v} rotulo={nome} ativo={texto?.alinhar === v} disabled={!texto} onClick={() => mudar({ alinhar: v })}>
                <I />
              </BotaoPequeno>
            ))}
          </Linha>
          <Linha>
            {lista ? (
              <select
                aria-label="Marcador"
                value={lista.marcador}
                onChange={(e) => mudar({ marcador: e.target.value })}
                className="h-8 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2 text-sm text-text outline-none focus:border-primary"
              >
                <option value="numero">Marcador 1 2 3</option>
                <option value="bolinha">Marcador ●</option>
                <option value="check">Marcador ✓</option>
                <option value="seta">Marcador →</option>
                <option value="nenhum">Sem marcador</option>
              </select>
            ) : (
              <select
                aria-label="Posição do texto na caixa"
                value={texto?.vertical ?? "topo"}
                disabled={!texto}
                onChange={(e) => mudar({ vertical: e.target.value })}
                className="h-8 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2 text-sm text-text outline-none focus:border-primary disabled:opacity-60"
              >
                <option value="topo">Em cima</option>
                <option value="meio">No meio</option>
                <option value="base">Embaixo</option>
              </select>
            )}
          </Linha>
        </Linhas>
      </GrupoDaFaixa>
    </>
  );
}

/** Organizar: frente, trás, centralizar. */
export function GrupoOrganizar({ acoes, extra, semCentralizar }: { acoes: AcoesDosElementos | null; extra?: ReactNode; semCentralizar?: boolean }) {
  const ok = !!acoes?.sel;
  return (
    <GrupoDaFaixa nome="Organizar" className={cn(!ok && "pointer-events-none opacity-40")}>
      <Linhas>
        <Linha>
          <BotaoPequeno rotulo="Trazer para a frente" onClick={() => acoes?.organizar("frente")}>
            <BringToFront />
          </BotaoPequeno>
          <BotaoPequeno rotulo="Enviar para trás" onClick={() => acoes?.organizar("tras")}>
            <SendToBack />
          </BotaoPequeno>
          {extra}
        </Linha>
        {semCentralizar ? null : (
          <Linha>
            <BotaoPequeno rotulo="Centralizar na horizontal" onClick={() => acoes?.organizar("centroH")}>
              <AlignHorizontalJustifyCenter />
            </BotaoPequeno>
            <BotaoPequeno rotulo="Centralizar na vertical" onClick={() => acoes?.organizar("centroV")}>
              <AlignVerticalJustifyCenter />
            </BotaoPequeno>
          </Linha>
        )}
      </Linhas>
    </GrupoDaFaixa>
  );
}

const NOME_DO_TIPO: Record<ElementoSlide["tipo"], string> = {
  texto: "Texto",
  lista: "Lista",
  imagem: "Imagem",
  forma: "Forma",
  atleta: "Atleta",
  numero: "Número",
  ranking: "Ranking",
  fotos: "Fotos",
  analise: "Análise",
  tabela: "Tabela",
  video: "Vídeo",
};

/**
 * Aba de contexto "Formatar" (só com um elemento selecionado), como a
 * "Formatar Forma" do PowerPoint: o mais usado aqui; o resto em Mais opções.
 */
/** Alinhar: entre os escolhidos (vários) ou no slide (um só); distribuir com três ou mais. */
function GrupoAlinhar({ acoes }: { acoes: AcoesDosElementos }) {
  const doSlide = !acoes.varios;
  const [ancora, setAncora] = useState<HTMLButtonElement | null>(null);
  const [aberto, setAberto] = useState(false);
  const b = (como: Parameters<AcoesDosElementos["alinhar"]>[0], nome: string, I: typeof AlignLeft) => (
    <BotaoPequeno key={como} rotulo={doSlide ? `${nome} no slide` : nome} onClick={() => acoes.alinhar(como)}>
      <I />
    </BotaoPequeno>
  );
  const grade = (
    <div className="flex flex-col gap-1">
      <Linha>
        {b("esquerda", "Alinhar à esquerda", AlignStartVertical)}
        {b("centro", "Centralizar", AlignCenterVertical)}
        {b("direita", "Alinhar à direita", AlignEndVertical)}
      </Linha>
      <Linha>
        {b("topo", "Alinhar em cima", AlignStartHorizontal)}
        {b("meio", "Alinhar no meio", AlignCenterHorizontal)}
        {b("base", "Alinhar embaixo", AlignEndHorizontal)}
      </Linha>
    </div>
  );
  // Um só: um botão que abre as opções (a faixa já está cheia com a fonte).
  if (doSlide)
    return (
      <GrupoDaFaixa nome="Organizar">
        <button
          ref={setAncora}
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          title="Alinhar no slide"
          className="flex h-full min-h-9 shrink-0 flex-col items-center justify-center gap-1 rounded-[var(--radius-sm)] px-2 text-xs font-medium text-text hover:bg-bg-inset [@media(max-height:1000px)]:flex-row [@media(max-height:1000px)]:gap-1.5 [&_svg]:size-5 [@media(max-height:1000px)]:[&_svg]:size-4"
        >
          <AlignCenterVertical />
          <span className="inline-flex items-center gap-0.5">
            Alinhar <ChevronDown className="!size-3" aria-hidden="true" />
          </span>
        </button>
        <Balao ancora={ancora} aberto={aberto} onFechar={() => setAberto(false)}>
          <p className="mb-2 text-xs font-semibold text-text-light">Alinhar no slide</p>
          {grade}
        </Balao>
      </GrupoDaFaixa>
    );
  return (
    <GrupoDaFaixa nome={`Alinhar · ${acoes.escolhidos.length}`}>
      <Linhas>
        <Linha>
          {b("esquerda", "Alinhar à esquerda", AlignStartVertical)}
          {b("centro", "Centralizar", AlignCenterVertical)}
          {b("direita", "Alinhar à direita", AlignEndVertical)}
          <BotaoPequeno rotulo="Distribuir na horizontal (espaços iguais)" onClick={() => acoes.distribuir("h")} disabled={acoes.escolhidos.length < 3}>
            <AlignHorizontalSpaceAround />
          </BotaoPequeno>
        </Linha>
        <Linha>
          {b("topo", "Alinhar em cima", AlignStartHorizontal)}
          {b("meio", "Alinhar no meio", AlignCenterHorizontal)}
          {b("base", "Alinhar embaixo", AlignEndHorizontal)}
          <BotaoPequeno rotulo="Distribuir na vertical (espaços iguais)" onClick={() => acoes.distribuir("v")} disabled={acoes.escolhidos.length < 3}>
            <AlignVerticalSpaceAround />
          </BotaoPequeno>
        </Linha>
      </Linhas>
    </GrupoDaFaixa>
  );
}

export function AbaFormatar({
  acoes,
  onMaisOpcoes,
  onVirarTabela,
  ia,
}: {
  acoes: AcoesDosElementos;
  onMaisOpcoes: () => void;
  /** IA ligada e uma imagem escolhida: ler a tabela dela. */
  onVirarTabela?: () => void;
  /** IA ligada: reescrever textos. */
  ia?: boolean;
}) {
  const el = acoes.sel;
  if (!el) return null;
  // Vários escolhidos: o que vale para todos juntos.
  if (acoes.varios)
    return (
      <div className="flex items-stretch gap-x-4 gap-y-3 overflow-x-auto pb-1 [@media(max-height:1000px)]:gap-x-2.5">
        <GrupoAlinhar acoes={acoes} />
        <SeparadorDaFaixa />
        <GrupoDaFaixa nome="Seleção">
          <BotaoDaFaixa icone={<Copy />} rotulo="Duplicar" onClick={acoes.duplicar} title="Duplicar todos (Ctrl+D)" />
          <BotaoDaFaixa icone={<Trash2 />} rotulo="Excluir" onClick={acoes.excluir} title="Excluir todos (Delete)" />
        </GrupoDaFaixa>
        <p className="hidden max-w-80 self-center text-xs text-text-light [text-wrap:pretty] lg:block">Arraste um deles para mover todos. Shift + clique põe ou tira da seleção.</p>
      </div>
    );
  const mudar: Mudar = (c) => acoes.mudar(el.id, c as Partial<ElementoSlide>);
  return (
    <div className="flex items-stretch gap-x-4 gap-y-3 overflow-x-auto pb-1 [@media(max-height:1000px)]:gap-x-2.5">
      {el.tipo === "texto" ? <GrupoEstilos el={el} mudar={mudar} /> : null}
      {el.tipo === "texto" && ia ? <GrupoReescrever el={el} mudar={mudar} /> : null}
      {el.tipo === "texto" || el.tipo === "lista" ? (
        <>
          <GrupoFonte el={el} mudar={mudar} />
          <SeparadorDaFaixa />
        </>
      ) : null}
      {el.tipo === "forma" ? (
        <>
          <GrupoDaFaixa nome="Forma">
            <Linhas>
              <Linha>
                <select
                  aria-label="Forma"
                  value={el.forma}
                  onChange={(e) => mudar({ forma: e.target.value, ...(e.target.value === "linha" && el.a > 40 ? { a: 12 } : {}) })}
                  className="h-8 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2 text-sm text-text outline-none focus:border-primary"
                >
                  <option value="retangulo">Retângulo</option>
                  <option value="circulo">Círculo</option>
                  <option value="linha">Linha</option>
                </select>
                <CorNaFaixa rotulo="Cor da forma" valor={el.cor} onChange={(c) => c && mudar({ cor: c })} icone={<PaintBucket />} permitePadrao={false} />
              </Linha>
            </Linhas>
          </GrupoDaFaixa>
          <SeparadorDaFaixa />
        </>
      ) : null}
      {el.tipo === "imagem" ? (
        <>
          <GrupoDaFaixa nome="Imagem">
            <BotaoDaFaixa icone={<ImagePlus />} rotulo={acoes.enviando ? "Enviando…" : "Trocar"} onClick={() => acoes.pedirImagem("trocar")} disabled={acoes.enviando} />
            <BotaoDaFaixa icone={<PanelRight />} rotulo={el.ajuste === "cobrir" ? "Imagem inteira" : "Preencher"} onClick={() => mudar({ ajuste: el.ajuste === "cobrir" ? "conter" : "cobrir" })} title="Encaixe da imagem na caixa" />
            {onVirarTabela ? <BotaoDaFaixa icone={<Table2 />} rotulo="Virar tabela" onClick={onVirarTabela} title="A IA lê a tabela do print e você confere antes de trocar" /> : null}
          </GrupoDaFaixa>
          <SeparadorDaFaixa />
        </>
      ) : null}
      {el.tipo === "video" ? (
        <>
          <GrupoDaFaixa nome="Vídeo">
            <BotaoDaFaixa icone={<Link2 />} rotulo="Trocar vídeo" onClick={() => acoes.setPedindoVideo({ id: el.id, url: el.url })} title={el.url} />
            <Linhas>
              <Linha>
                <BotaoPequeno rotulo="Começar a tocar quando o slide aparecer" ativo={el.autoplay} onClick={() => mudar({ autoplay: !el.autoplay })}>
                  <Play />
                </BotaoPequeno>
                <BotaoPequeno rotulo="Começar sem som" ativo={el.mudo} onClick={() => mudar({ mudo: !el.mudo })}>
                  <VolumeX />
                </BotaoPequeno>
              </Linha>
            </Linhas>
          </GrupoDaFaixa>
          <SeparadorDaFaixa />
        </>
      ) : null}
      {el.tipo === "tabela" ? (
        <>
          <GrupoDaFaixa nome="Tabela">
            <BotaoDaFaixa icone={<Table2 />} rotulo="Editar dados" onClick={() => acoes.editarTabela(el.id)} title="Linhas, colunas, logos e situação (duplo clique na tabela)" />
            <Linhas>
              <Linha>
                <select
                  aria-label="Visual da tabela"
                  value={el.visual}
                  onChange={(e) => mudar({ visual: e.target.value })}
                  className="h-8 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2 text-sm text-text outline-none focus:border-primary"
                >
                  <option value="cartoes">Cartões</option>
                  <option value="linhas">Linhas finas</option>
                </select>
                <TamanhoNaFaixa rotulo="Tamanho da letra" valor={el.tamanho} min={10} max={80} onChange={(v) => mudar({ tamanho: v })} />
              </Linha>
              <Linha>
                {el.grupos.length > 1 ? (
                  <select
                    aria-label="Grupos"
                    value={el.disposicao}
                    onChange={(e) => mudar({ disposicao: e.target.value })}
                    className="h-8 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2 text-sm text-text outline-none focus:border-primary"
                  >
                    <option value="lado">Grupos lado a lado</option>
                    <option value="abaixo">Um embaixo do outro</option>
                  </select>
                ) : null}
                <CorNaFaixa rotulo="Cor das datas e dos títulos" valor={el.cor} onChange={(c) => mudar({ cor: c })} icone={<PaintBucket />} />
              </Linha>
            </Linhas>
          </GrupoDaFaixa>
          <SeparadorDaFaixa />
        </>
      ) : null}
      {el.tipo === "numero" || el.tipo === "analise" ? (
        <>
          <GrupoDaFaixa nome="Cor">
            <CorNaFaixa rotulo={el.tipo === "numero" ? "Cor do número" : "Cor das barras"} valor={el.cor} onChange={(c) => mudar({ cor: c })} icone={el.tipo === "numero" ? <Type /> : <ListOrdered />} />
          </GrupoDaFaixa>
          <SeparadorDaFaixa />
        </>
      ) : null}
      <GrupoAlinhar acoes={acoes} />
      <SeparadorDaFaixa />
      <GrupoOrganizar acoes={acoes} semCentralizar extra={
        <>
          <BotaoPequeno rotulo="Duplicar (Ctrl+D)" onClick={acoes.duplicar}>
            <Copy />
          </BotaoPequeno>
          <BotaoPequeno rotulo="Excluir (Delete)" onClick={acoes.excluir} perigo>
            <Trash2 />
          </BotaoPequeno>
        </>
      } />
      <SeparadorDaFaixa />
      <GrupoDaFaixa nome={NOME_DO_TIPO[el.tipo]}>
        <BotaoDaFaixa icone={<PanelRight />} rotulo="Mais opções" onClick={onMaisOpcoes} title="Todas as opções deste elemento no painel" />
      </GrupoDaFaixa>
    </div>
  );
}

/** Aba Animações: efeito e momento do elemento selecionado, e o painel com a ordem. */
export type Visualizar = { disponivel: true; tocando: boolean; onClick: () => void } | { disponivel: false; motivo: string };

export function AbaAnimacoes({ acoes, onPainel, visualizar }: { acoes: AcoesDosElementos | null; onPainel: () => void; visualizar: Visualizar }) {
  const el = acoes?.sel ?? null;
  const entrada = el?.entrada ?? { efeito: "nenhum" as const, quando: "abrir" as const };
  const passo = el ? (acoes?.entradas.porId.get(el.id)?.passo ?? 0) : 0;
  return (
    <div className="flex items-stretch gap-x-4 gap-y-3 overflow-x-auto pb-1 [@media(max-height:1000px)]:gap-x-2.5">
      <GrupoDaFaixa nome="Visualizar">
        <BotaoDaFaixa
          icone={visualizar.disponivel && visualizar.tocando ? <Square /> : <Play />}
          rotulo={visualizar.disponivel && visualizar.tocando ? "Parar" : "Visualizar"}
          onClick={visualizar.disponivel ? visualizar.onClick : () => undefined}
          disabled={!visualizar.disponivel}
          title={visualizar.disponivel ? "Ver as animações deste slide aqui, clique a clique, como na apresentação" : visualizar.motivo}
        />
      </GrupoDaFaixa>
      <SeparadorDaFaixa />
      <GrupoDaFaixa nome="Animação" className={cn(!el && "opacity-60")}>
        <Linhas>
          <Linha>
            <select
              aria-label="Efeito de entrada"
              value={entrada.efeito}
              disabled={!el}
              onChange={(e) => acoes?.mudarEntrada({ efeito: e.target.value as typeof entrada.efeito })}
              className="h-8 w-40 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2 text-sm text-text outline-none focus:border-primary disabled:opacity-60"
            >
              {EFEITOS.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </select>
          </Linha>
          <Linha>
            <select
              aria-label="Quando entra"
              value={entrada.quando}
              disabled={!el}
              onChange={(e) => acoes?.mudarEntrada({ quando: e.target.value as typeof entrada.quando })}
              className="h-8 w-40 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2 text-sm text-text outline-none focus:border-primary disabled:opacity-60"
            >
              {QUANDO.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </select>
          </Linha>
        </Linhas>
      </GrupoDaFaixa>
      <SeparadorDaFaixa />
      <GrupoDaFaixa nome="Ordem">
        <BotaoDaFaixa icone={<Sparkles />} rotulo="Painel de animação" onClick={onPainel} disabled={!acoes} title="A ordem em que os elementos entram" />
      </GrupoDaFaixa>
      <p className="hidden max-w-72 self-center text-xs text-text-light [text-wrap:pretty] sm:block">
        {!acoes
          ? "Escolha um slide."
          : !el
            ? "Selecione um elemento no slide para escolher como ele entra."
            : temEntrada(el)
              ? passo > 0
                ? `Entra no clique ${passo} da apresentação.`
                : "Entra quando o slide abre."
              : "Sem animação: já aparece com o slide."}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Parte de um slide pronto                                             */
/* ------------------------------------------------------------------ */

/** Passo do − e + do tamanho das partes, em pontos percentuais. */
const PASSO_ESCALA = 10;

/** Tamanho de uma parte do slide pronto, em %, com − e + (como aumentar/diminuir fonte). */
export function GrupoTamanhoDaParte({ escala, onEscala }: { escala: number; onEscala: (v: number) => void }) {
  const pct = Math.round(escala * 100);
  const mudar = (v: number) => onEscala(Math.round(Math.min(3, Math.max(0.5, v)) * 100) / 100);
  return (
    <GrupoDaFaixa nome="Tamanho">
      <Linhas>
        <Linha>
          <TamanhoNaFaixa rotulo="Tamanho da parte" valor={pct} min={50} max={300} passo={PASSO_ESCALA} sufixo="%" onChange={(v) => mudar(v / 100)} />
        </Linha>
        <Linha>
          {[0.8, 1, 1.25, 1.5].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => mudar(v)}
              aria-pressed={escala === v}
              className={cn("h-7 rounded-[var(--radius-sm)] px-2 text-xs font-semibold tabular-nums", escala === v ? "bg-primary-subtle text-primary" : "text-text-light hover:bg-bg-inset hover:text-text")}
            >
              {v === 1 ? "Original" : `${Math.round(v * 100)}%`}
            </button>
          ))}
        </Linha>
      </Linhas>
    </GrupoDaFaixa>
  );
}

/** Aba Formatar de uma parte do slide pronto (título, bloco de números, lista…). */
export function AbaDaParte({ escala, onEscala, onEsconder }: { escala: number; onEscala: (v: number) => void; onEsconder: () => void }) {
  return (
    <div className="flex items-stretch gap-x-4 gap-y-3 overflow-x-auto pb-1 [@media(max-height:1000px)]:gap-x-2.5">
      <GrupoTamanhoDaParte escala={escala} onEscala={onEscala} />
      <SeparadorDaFaixa />
      <GrupoDaFaixa nome="Parte do slide">
        <BotaoDaFaixa icone={<RotateCcw />} rotulo="Restaurar" onClick={() => onEscala(1)} disabled={escala === 1} title="Volta ao tamanho original" />
        <BotaoDaFaixa icone={<EyeOff />} rotulo="Esconder" onClick={onEsconder} title="Some só deste slide (Design › Mostrar tudo traz de volta)" />
      </GrupoDaFaixa>
      <p className="hidden max-w-96 self-center text-xs text-text-light [text-wrap:pretty] lg:block">Clique de novo dentro da parte para escolher um pedaço menor.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Barrinha flutuante                                                   */
/* ------------------------------------------------------------------ */

/**
 * Onde a barrinha fica: logo acima do que foi escolhido (ou embaixo, sem
 * espaço em cima), acompanhando quando ele muda de lugar. Some enquanto arrasta.
 */
function usePosicaoJuntoDe(caixa: React.RefObject<HTMLDivElement | null>, chave: string | null, caixas: () => DOMRect[]) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const achar = useRef(caixas);
  useEffect(() => {
    achar.current = caixas;
  });
  useEffect(() => {
    if (!chave) return;
    let quadro = 0;
    let apertado = false;
    const baixo = (e: PointerEvent) => {
      // Arrastando no slide: a barra sai da frente.
      if ((e.target as HTMLElement).closest?.("[data-camada-edicao]")) apertado = true;
    };
    const cima = () => {
      apertado = false;
    };
    const medir = () => {
      quadro = requestAnimationFrame(medir);
      const lista = achar.current();
      if (apertado || !lista.length) return setPos((p) => (p ? null : p));
      const topo = Math.min(...lista.map((r) => r.top));
      const fundo = Math.max(...lista.map((r) => r.bottom));
      const meio = (Math.min(...lista.map((r) => r.left)) + Math.max(...lista.map((r) => r.right))) / 2;
      const l = caixa.current?.offsetWidth ?? 320;
      const a = caixa.current?.offsetHeight ?? 44;
      const acima = topo - a - 14;
      const x = Math.round(Math.max(8, Math.min(window.innerWidth - l - 8, meio - l / 2)));
      const y = Math.round(acima > 64 ? acima : Math.min(window.innerHeight - a - 8, fundo + 14));
      setPos((p) => (p && p.x === x && p.y === y ? p : { x, y }));
    };
    medir();
    window.addEventListener("pointerdown", baixo, true);
    window.addEventListener("pointerup", cima, true);
    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("pointerdown", baixo, true);
      window.removeEventListener("pointerup", cima, true);
    };
  }, [chave, caixa]);
  return chave ? pos : null;
}

/** Botão com ícone e nome (para quem está editando pela primeira vez entender sem passar o mouse). */
function BotaoComNome({ rotulo, dica, icone, onClick, disabled, perigo }: { rotulo: string; dica?: string; icone: ReactNode; onClick: () => void; disabled?: boolean; perigo?: boolean }) {
  return (
    <button
      type="button"
      title={dica ?? rotulo}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-40 [&>svg]:size-4",
        perigo ? "text-text hover:bg-danger/10 hover:text-danger" : "text-text hover:bg-bg-inset",
      )}
    >
      {icone}
      {rotulo}
    </button>
  );
}

/** Põe o cursor no fim do texto (para já sair escrevendo). */
function escreverEm(alvo: HTMLElement) {
  alvo.focus();
  const sel = window.getSelection();
  if (!sel) return;
  const r = document.createRange();
  r.selectNodeContents(alvo);
  r.collapse(false);
  sel.removeAllRanges();
  sel.addRange(r);
}

/**
 * Barrinha junto da parte escolhida de um slide pronto (título, bloco de
 * números, lista…): aumentar, diminuir, escrever no texto e esconder, sem
 * ir até a faixa lá em cima.
 */
export function BarraDaParte({
  caminho,
  escala,
  onEscala,
  onEsconder,
  onEscrever,
  textoClicado,
  trocados,
  onTextoOriginal,
  mudada,
  onOriginal,
}: {
  caminho: string;
  escala: number;
  onEscala: (v: number) => void;
  onEsconder: () => void;
  /** Começa a escrever num texto do slide (qualquer um, até os automáticos). */
  onEscrever: (el: HTMLElement) => void;
  /** O texto exato onde a pessoa clicou (vai direto nele). */
  textoClicado: HTMLElement | null;
  /** Mudou de tamanho ou de lugar (mostra "Original"). */
  mudada: boolean;
  onOriginal: () => void;
  /** Quantos textos desta parte foram trocados (para "Texto original"). */
  trocados: number;
  onTextoOriginal: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const pos = usePosicaoJuntoDe(caixa, caminho, () => {
    const r = document.querySelector("[data-parte-selecionada]")?.getBoundingClientRect();
    return r && r.width > 0 ? [r] : [];
  });
  // Que texto dá para mudar aqui dentro? (Lido depois de desenhar.)
  const [textos, setTextos] = useState<{ fixo: boolean; quantos: number }>({ fixo: false, quantos: 0 });
  const [dica, setDica] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const no = noDaParte(caminho);
      setTextos({ fixo: !!no?.querySelector(".texto-no-slide") || !!no?.classList.contains("texto-no-slide"), quantos: textosDentro(no).length });
    });
    return () => cancelAnimationFrame(id);
  }, [caminho]);
  if (typeof document === "undefined") return null;
  const mudarTexto = () => {
    const no = noDaParte(caminho);
    if (textoClicado?.isConnected && no?.contains(textoClicado)) return textoClicado.classList.contains("texto-no-slide") ? escreverEm(textoClicado) : onEscrever(textoClicado);
    const fixos = no?.classList.contains("texto-no-slide") ? [no] : [...(no?.querySelectorAll<HTMLElement>(".texto-no-slide") ?? [])];
    const lista = textosDentro(no);
    if (fixos.length + lista.length === 1) return fixos.length ? escreverEm(fixos[0]) : onEscrever(lista[0]);
    // Vários textos juntos: mostra como escolher um.
    setDica(true);
  };
  const temTexto = textos.fixo || textos.quantos > 0;
  const mudar = (v: number) => onEscala(Math.round(Math.min(3, Math.max(0.5, v)) * 100) / 100);
  const sep = <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />;
  return createPortal(
    <div
      ref={caixa}
      role="toolbar"
      aria-label="Ações rápidas da parte do slide"
      onPointerDown={(e) => e.preventDefault()}
      className="fixed z-[70] flex items-center gap-0.5 rounded-[var(--radius-lg)] border border-border bg-bg-card p-1 shadow-xl"
      style={{ left: pos?.x ?? -9999, top: pos?.y ?? -9999, visibility: pos ? "visible" : "hidden" }}
    >
      {dica ? (
        <span className="px-2 text-xs font-semibold text-primary" role="status">
          Dê dois cliques no texto que quer mudar
        </span>
      ) : temTexto ? (
        <BotaoComNome rotulo="Mudar o texto" dica="Escreva direto no slide. Enter salva; Esc desfaz; apagar tudo volta ao automático." icone={<Pencil />} onClick={mudarTexto} />
      ) : null}
      {trocados > 0 && !dica ? <BotaoComNome rotulo="Texto original" dica="Volta o que foi escrito aqui ao texto automático" icone={<RotateCcw />} onClick={onTextoOriginal} /> : null}
      {temTexto || dica || trocados > 0 ? sep : null}
      <BotaoComNome rotulo="Menor" icone={<ZoomOut />} onClick={() => mudar(escala - PASSO_ESCALA / 100)} disabled={escala <= 0.5} />
      <span className="min-w-10 text-center text-xs font-semibold tabular-nums text-text-light" aria-live="polite">
        {Math.round(escala * 100)}%
      </span>
      <BotaoComNome rotulo="Maior" icone={<ZoomIn />} onClick={() => mudar(escala + PASSO_ESCALA / 100)} disabled={escala >= 3} />
      {mudada ? <BotaoComNome rotulo="Original" dica="Volta ao tamanho e ao lugar originais" icone={<RotateCcw />} onClick={onOriginal} /> : null}
      {sep}
      <BotaoComNome rotulo="Esconder" dica="Some só deste slide (Design › Mostrar tudo traz de volta)" icone={<EyeOff />} onClick={onEsconder} perigo />
    </div>,
    document.body,
  );
}

/**
 * As ações mais usadas ao lado do elemento escolhido (como a minibarra do
 * PowerPoint), para não ir e voltar até a faixa. Some enquanto arrasta.
 */
export function BarraFlutuante({ acoes, onMaisOpcoes }: { acoes: AcoesDosElementos; onMaisOpcoes: () => void }) {
  const el = acoes.sel;
  const caixa = useRef<HTMLDivElement>(null);
  const id = el?.id ?? null;
  const ids = acoes.escolhidos.join(",");

  const pos = usePosicaoJuntoDe(
    caixa,
    id ? ids : null,
    () =>
      ids
        .split(",")
        .map((x) => document.querySelector(`[data-camada-edicao] [data-elemento="${CSS.escape(x)}"]`)?.getBoundingClientRect())
        .filter((r): r is DOMRect => !!r && r.width > 0),
  );

  if (!el || typeof document === "undefined") return null;
  const mudar: Mudar = (c) => acoes.mudar(el.id, c as Partial<ElementoSlide>);
  const texto = el.tipo === "texto" ? el : null;
  const lista = el.tipo === "lista" ? el : null;
  const sep = <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />;
  return createPortal(
    <div
      ref={caixa}
      role="toolbar"
      aria-label="Ações rápidas do elemento"
      // Clicar aqui não pode tirar o foco do texto sendo escrito.
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest("input, select")) e.preventDefault();
      }}
      className="fixed z-[70] flex items-center gap-0.5 rounded-[var(--radius-lg)] border border-border bg-bg-card p-1 shadow-xl"
      style={{ left: pos?.x ?? -9999, top: pos?.y ?? -9999, visibility: pos ? "visible" : "hidden" }}
    >
      {acoes.varios ? (
        <>
          <span className="px-2 text-xs font-semibold text-text-light">{acoes.escolhidos.length} escolhidos</span>
          {sep}
          <BotaoPequeno rotulo="Alinhar à esquerda" onClick={() => acoes.alinhar("esquerda")}>
            <AlignStartVertical />
          </BotaoPequeno>
          <BotaoPequeno rotulo="Alinhar em cima" onClick={() => acoes.alinhar("topo")}>
            <AlignStartHorizontal />
          </BotaoPequeno>
          <BotaoPequeno rotulo="Distribuir na horizontal" onClick={() => acoes.distribuir("h")} disabled={acoes.escolhidos.length < 3}>
            <AlignHorizontalSpaceAround />
          </BotaoPequeno>
        </>
      ) : texto || lista ? (
        <>
          <TamanhoNaFaixa rotulo="Tamanho da fonte" valor={texto?.tamanho ?? lista!.tamanho} min={texto ? 12 : 16} max={texto ? 320 : 120} onChange={(v) => mudar({ tamanho: v })} />
          {texto ? (
            <BotoesDeMarca texto={texto} mudar={mudar} />
          ) : null}
          <CorNaFaixa rotulo="Cor do texto" valor={texto?.cor ?? lista?.cor ?? null} onChange={(c) => mudar({ cor: c })} icone={<Type />} />
          {texto ? (
            <BotaoPequeno rotulo={texto.alinhar === "centro" ? "Alinhar à esquerda" : "Centralizar o texto"} ativo={texto.alinhar === "centro"} onClick={() => mudar({ alinhar: texto.alinhar === "centro" ? "esquerda" : "centro" })}>
              <AlignCenter />
            </BotaoPequeno>
          ) : null}
        </>
      ) : el.tipo === "forma" ? (
        <CorNaFaixa rotulo="Cor da forma" valor={el.cor} onChange={(c) => c && mudar({ cor: c })} icone={<PaintBucket />} permitePadrao={false} />
      ) : el.tipo === "imagem" ? (
        <BotaoPequeno rotulo="Trocar a imagem" onClick={() => acoes.pedirImagem("trocar")}>
          <ImagePlus />
        </BotaoPequeno>
      ) : el.tipo === "numero" || el.tipo === "analise" ? (
        <CorNaFaixa rotulo={el.tipo === "numero" ? "Cor do número" : "Cor das barras"} valor={el.cor} onChange={(c) => mudar({ cor: c })} icone={el.tipo === "numero" ? <Type /> : <ListOrdered />} />
      ) : null}
      {sep}
      <BotaoComNome rotulo="Duplicar" dica="Duplicar (Ctrl+D)" icone={<Copy />} onClick={acoes.duplicar} />
      <BotaoComNome rotulo="Excluir" dica="Excluir (Delete)" icone={<Trash2 />} onClick={acoes.excluir} perigo />
      {acoes.varios ? null : (
        <BotaoPequeno rotulo="Mais opções" onClick={onMaisOpcoes}>
          <MoreHorizontal />
        </BotaoPequeno>
      )}
    </div>,
    document.body,
  );
}
