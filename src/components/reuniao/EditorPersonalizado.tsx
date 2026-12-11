"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  ArrowDown,
  ArrowUp,
  Bold,
  BringToFront,
  ChartColumnBig,
  Table2,
  Clapperboard,
  Link2,
  Circle,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Hash,
  Heading,
  ImagePlus,
  Italic,
  Layers,
  ListChecks,
  ListOrdered,
  Minus,
  MousePointerClick,
  Plus,
  Search,
  SendToBack,
  Sparkles,
  Square,
  Trash2,
  Type,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { Campo, SeletorCor, grupo, opcao } from "@/components/reuniao/FormatacaoLivre";
import { cn } from "@/lib/cn";
import { prepararImagemSlide } from "@/lib/fotos";
import { IMAGEM_SLIDE_LADO, IMAGEM_SLIDE_TAMANHO_MAXIMO } from "@/lib/fotoRegras";
import { modalidadeLabel } from "@/lib/labels";
import { buscaCombina } from "@/lib/semelhancaNome";
import { capaDoVideo, enviarImagemSlide, guardarImagemNoCache } from "@/lib/reuniaoCliente";
import { NOME_DA_FONTE, enderecoLocal, lerLinkDeVideo } from "@/lib/videoNoSlide";
import { guardarVideoLocal } from "@/lib/videosLocais";
import { matrizDoTexto, pareceTabela, tabelaDaMatriz, tabelaDeExemplo, type DadosDaTabela } from "@/lib/tabelaNoSlide";
import {
  TAMANHO_BASE,
  alinharElementos,
  caixaDoGrupo,
  distribuirElementos,
  type Alinhamento,
  noLaco,
  escalaDoConteudo,
  escalarFonte,
  ALTURA_SLIDE,
  EFEITOS,
  FUNDO_PADRAO,
  LARGURA_SLIDE,
  MAX_ELEMENTOS,
  MAX_FOTOS_GRUPO,
  MAX_ITENS_LISTA,
  QUANDO,
  calcularEntradas,
  duplicarElemento,
  encaixar,
  limitarCaixa,
  nomeDoElemento,
  novoElemento,
  gradeDeFotos,
  ordemDasEntradas,
  redimensionar,
  rotuloDoNumero,
  temEntrada,
  validarOrdem,
  type Alca,
  type ElementoSlide,
  type FundoPersonalizado,
  type Retangulo,
  type Guia,
  type TipoElemento,
} from "@/lib/slidePersonalizado";
import type { SlideLivre } from "@/lib/reuniaoResultados";
import { apiAutenticada } from "@/lib/apiCliente";
import { ESCOLHA_PADRAO, PRONTAS, escreverEscolha } from "@/lib/analises/config";
import type { AnaliseSalva } from "@/lib/analises/salvas";
import type { AtletaDoc } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Camada sobre o slide: selecionar, arrastar, mudar o tamanho          */
/* ------------------------------------------------------------------ */

type Modo = "mover" | Alca;

const ALCAS: { modo: Alca; x: number; y: number; cursor: string }[] = [
  { modo: "nw", x: 0, y: 0, cursor: "nwse-resize" },
  { modo: "n", x: 0.5, y: 0, cursor: "ns-resize" },
  { modo: "ne", x: 1, y: 0, cursor: "nesw-resize" },
  { modo: "e", x: 1, y: 0.5, cursor: "ew-resize" },
  { modo: "se", x: 1, y: 1, cursor: "nwse-resize" },
  { modo: "s", x: 0.5, y: 1, cursor: "ns-resize" },
  { modo: "sw", x: 0, y: 1, cursor: "nesw-resize" },
  { modo: "w", x: 0, y: 0.5, cursor: "ew-resize" },
];

export function CamadaDeEdicao({
  elementos,
  selecionado,
  onSelecionar,
  editandoTexto,
  onEditarTexto,
  onMudar,
  transparente = false,
  outros = [],
  onSelecionarVarios,
}: {
  elementos: readonly ElementoSlide[];
  selecionado: string | null;
  onSelecionar: (id: string | null) => void;
  /** Os outros escolhidos junto com o principal (Shift + clique ou laço). */
  outros?: readonly string[];
  /** Escolhe vários: o primeiro vira o principal. */
  onSelecionarVarios?: (ids: string[]) => void;
  editandoTexto: string | null;
  onEditarTexto: (id: string) => void;
  onMudar: (elementos: ElementoSlide[]) => void;
  /** Slide pronto: só os elementos pegam o mouse; o resto passa para o slide (textos editáveis). */
  transparente?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  const [vivo, setVivo] = useState<(Retangulo & { id: string; modo: Modo }) | null>(null);
  const [guias, setGuias] = useState<Guia[]>([]);
  const [sobre, setSobre] = useState<string | null>(null);
  const arraste = useRef<{ id: string; modo: Modo; x0: number; y0: number; orig: Retangulo; atual: Retangulo | null; dom: HTMLElement | null; mexeu: boolean; semProporcao?: boolean; grupo?: { id: string; orig: Retangulo; dom: HTMLElement | null }[] } | null>(null);
  // Laço: arrastar no vazio do slide escolhe quem ele tocar.
  const [laco, setLaco] = useState<Retangulo | null>(null);
  const inicioLaco = useRef<{ x: number; y: number } | null>(null);
  const escolhidos = selecionado ? [selecionado, ...outros.filter((x) => x !== selecionado)] : [];
  const varios = escolhidos.length > 1;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setK((el.getBoundingClientRect().width || LARGURA_SLIDE) / LARGURA_SLIDE);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const noSlide = (id: string) => ref.current?.parentElement?.querySelector<HTMLElement>(`[data-pptx-elemento="${CSS.escape(id)}"]`) ?? null;
  // Puxar pelo canto: o texto e a lista crescem junto (a fonte acompanha); pelas laterais, só a largura.
  const fonteAcompanha = (el: ElementoSlide | undefined, modo: Modo) => (el?.tipo === "texto" || el?.tipo === "lista") && modo !== "mover" && modo.length === 2;
  const pintar = (dom: HTMLElement | null, r: Retangulo, el?: ElementoSlide, orig?: Retangulo, modo?: Modo) => {
    if (!dom) return;
    dom.style.left = `${r.x}px`;
    dom.style.top = `${r.y}px`;
    dom.style.width = `${r.l}px`;
    dom.style.height = `${r.a}px`;
    // O conteúdo acompanha ao vivo (a escala é uma variável do CSS; ver ElementosDoSlide).
    if (el && TAMANHO_BASE[el.tipo]) dom.style.setProperty("--escala-conteudo", String(escalaDoConteudo({ tipo: el.tipo, l: r.l, a: r.a })));
    else if (el && orig && modo && fonteAcompanha(el, modo)) dom.style.setProperty("--escala-conteudo", String(r.a / orig.a));
  };

  function comecar(e: React.PointerEvent, el: ElementoSlide, modo: Modo) {
    if (e.button !== 0) return;
    e.stopPropagation();
    // Shift + clique: põe ou tira da seleção, sem arrastar.
    if (modo === "mover" && e.shiftKey && onSelecionarVarios) {
      e.preventDefault();
      const ja = escolhidos.includes(el.id);
      onSelecionarVarios(ja ? escolhidos.filter((x) => x !== el.id) : [...escolhidos, el.id]);
      return;
    }
    const noGrupo = varios && modo === "mover" && escolhidos.includes(el.id);
    if (!noGrupo) onSelecionar(el.id);
    if (editandoTexto === el.id) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    arraste.current = {
      id: el.id,
      modo,
      x0: e.clientX,
      y0: e.clientY,
      orig: { x: el.x, y: el.y, l: el.l, a: el.a },
      atual: null,
      dom: noSlide(el.id),
      mexeu: false,
      // Arrastar um dos escolhidos leva todos juntos.
      ...(noGrupo
        ? {
            grupo: elementos
              .filter((x) => escolhidos.includes(x.id))
              .map((x) => ({ id: x.id, orig: { x: x.x, y: x.y, l: x.l, a: x.a }, dom: noSlide(x.id) })),
          }
        : {}),
    };
  }

  function mover(e: React.PointerEvent) {
    const a = arraste.current;
    if (!a) return;
    const escala = (ref.current?.getBoundingClientRect().width || LARGURA_SLIDE) / LARGURA_SLIDE;
    const dx = (e.clientX - a.x0) / escala;
    const dy = (e.clientY - a.y0) / escala;
    if (!a.mexeu && Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 3) return;
    a.mexeu = true;
    const el = elementos.find((x) => x.id === a.id);
    let r: Retangulo;
    if (a.grupo) {
      // Grupo: o encaixe vale para a caixa do grupo inteiro.
      const caixaOrig = caixaDoGrupo(a.grupo.map((g) => g.orig));
      let g = { ...caixaOrig, x: Math.round(caixaOrig.x + dx), y: Math.round(caixaOrig.y + dy) };
      if (!e.altKey) {
        const s = encaixar(g, elementos.filter((x) => !escolhidos.includes(x.id)), 10 / Math.max(0.3, escala) * 0.6);
        g = { ...g, x: s.x, y: s.y };
        setGuias(s.guias);
      } else setGuias([]);
      const ddx = g.x - caixaOrig.x;
      const ddy = g.y - caixaOrig.y;
      for (const item of a.grupo) pintar(item.dom, { ...item.orig, x: item.orig.x + ddx, y: item.orig.y + ddy });
      a.atual = { ...a.orig, x: a.orig.x + ddx, y: a.orig.y + ddy };
      setVivo({ ...g, id: "grupo", modo: "mover" });
      setDeslocamento({ dx: ddx, dy: ddy });
      return;
    }
    if (a.modo === "mover") {
      r = { ...a.orig, x: Math.round(a.orig.x + dx), y: Math.round(a.orig.y + dy) };
      // Alt solta do encaixe.
      if (!e.altKey) {
        const s = encaixar(r, elementos.filter((x) => x.id !== a.id), 10 / Math.max(0.3, escala) * 0.6);
        r = { ...r, x: s.x, y: s.y };
        setGuias(s.guias);
      } else setGuias([]);
    } else {
      // Imagem, texto e lista mantêm a forma pelos cantos (no texto, a fonte cresce junto); Shift inverte.
      const manter = (el?.tipo === "imagem" || fonteAcompanha(el, a.modo)) !== e.shiftKey;
      r = redimensionar(a.orig, a.modo, dx, dy, manter, el?.tipo === "forma" ? 4 : 24);
      setGuias([]);
    }
    a.atual = r;
    // Shift pelo canto no texto: muda a caixa sem mexer na fonte.
    a.semProporcao = e.shiftKey;
    if (e.shiftKey && el && !TAMANHO_BASE[el.tipo]) a.dom?.style.removeProperty("--escala-conteudo");
    pintar(a.dom, r, el, a.orig, e.shiftKey ? undefined : a.modo);
    setVivo({ ...r, id: a.id, modo: a.modo });
  }

  function soltar(cancelou = false) {
    const a = arraste.current;
    arraste.current = null;
    setGuias([]);
    setVivo(null);
    setDeslocamento(null);
    if (!a || !a.mexeu || !a.atual) return;
    if (a.grupo) {
      if (cancelou) {
        for (const item of a.grupo) pintar(item.dom, item.orig);
        return;
      }
      const ddx = a.atual.x - a.orig.x;
      const ddy = a.atual.y - a.orig.y;
      onMudar(elementos.map((x) => (escolhidos.includes(x.id) ? limitarCaixa({ ...x, x: x.x + ddx, y: x.y + ddy }) : x)));
      return;
    }
    const el = elementos.find((x) => x.id === a.id);
    // Texto e lista: a escala ao vivo some; a fonte nova entra no lugar dela.
    if (el && !TAMANHO_BASE[el.tipo]) a.dom?.style.removeProperty("--escala-conteudo");
    if (cancelou) {
      pintar(a.dom, a.orig, el);
      return;
    }
    const final = a.atual;
    const fator = fonteAcompanha(el, a.modo) && !a.semProporcao ? final.a / a.orig.a : 1;
    onMudar(elementos.map((x) => (x.id === a.id ? limitarCaixa(escalarFonte({ ...x, ...final }, fator)) : x)));
  }

  const [deslocamento, setDeslocamento] = useState<{ dx: number; dy: number } | null>(null);
  const caixa = (el: ElementoSlide): Retangulo =>
    vivo && vivo.id === el.id ? vivo : deslocamento && escolhidos.includes(el.id) ? { x: el.x + deslocamento.dx, y: el.y + deslocamento.dy, l: el.l, a: el.a } : el;
  const sel = varios ? null : (elementos.find((e) => e.id === selecionado && !e.oculto) ?? null);
  const naSelecao = elementos.filter((e) => escolhidos.includes(e.id) && !e.oculto);
  const pontoNoSlide = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  };
  const linha = 2 / k;
  const rSel = sel ? caixa(sel) : null;
  const ladoAlca = 14 / k;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-camada-edicao=""
      onPointerDown={(e) => {
        if (e.button !== 0 || transparente) return;
        e.stopPropagation();
        if (!e.shiftKey) onSelecionar(null);
        // Começa o laço (vale também com Shift, para somar à seleção).
        if (onSelecionarVarios) {
          e.currentTarget.setPointerCapture(e.pointerId);
          inicioLaco.current = pontoNoSlide(e);
        }
      }}
      onPointerMove={(e) => {
        const ini = inicioLaco.current;
        if (!ini) return;
        const p = pontoNoSlide(e);
        if (Math.hypot(p.x - ini.x, p.y - ini.y) < 6 / k) return;
        setLaco({ x: Math.min(ini.x, p.x), y: Math.min(ini.y, p.y), l: Math.abs(p.x - ini.x), a: Math.abs(p.y - ini.y) });
      }}
      onPointerUp={(e) => {
        const l = laco;
        inicioLaco.current = null;
        setLaco(null);
        if (!l || !onSelecionarVarios) return;
        const tocados = noLaco(elementos, l);
        const juntos = e.shiftKey ? [...escolhidos, ...tocados.filter((x) => !escolhidos.includes(x))] : tocados;
        if (juntos.length) onSelecionarVarios(juntos);
      }}
      onClick={(e) => {
        if (!transparente) e.stopPropagation();
      }}
      style={{ position: "absolute", inset: 0, pointerEvents: editandoTexto || transparente ? "none" : "auto" }}
    >
      {elementos.filter((el) => !el.oculto).map((el) => {
        const r = caixa(el);
        const ativo = escolhidos.includes(el.id);
        return (
          <div
            key={el.id}
            data-elemento={el.id}
            onPointerDown={(e) => comecar(e, el, "mover")}
            onPointerMove={mover}
            onPointerUp={() => soltar()}
            onPointerCancel={() => soltar(true)}
            onPointerEnter={() => setSobre(el.id)}
            onPointerLeave={() => setSobre((s) => (s === el.id ? null : s))}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (el.tipo === "texto" || el.tipo === "tabela") onEditarTexto(el.id);
            }}
            style={{
              position: "absolute",
              left: r.x,
              top: r.y,
              width: r.l,
              height: r.a,
              cursor: "move",
              pointerEvents: editandoTexto === el.id ? "none" : "auto",
              outline: !ativo && sobre === el.id ? `${linha}px dashed rgba(0,117,145,.85)` : undefined,
              outlineOffset: linha,
              touchAction: "none",
            }}
          />
        );
      })}

      {/* Vários escolhidos: cada um com a moldura, e a caixa do grupo tracejada em volta. */}
      {varios
        ? (() => {
            const caixas = naSelecao.map(caixa);
            const g = caixas.length ? caixaDoGrupo(caixas) : null;
            return (
              <>
                {caixas.map((r, i) => (
                  <div key={naSelecao[i].id} style={{ position: "absolute", left: r.x, top: r.y, width: r.l, height: r.a, pointerEvents: "none", outline: `${linha}px solid var(--color-primary)`, outlineOffset: linha }} />
                ))}
                {g ? <div style={{ position: "absolute", left: g.x - 8 / k, top: g.y - 8 / k, width: g.l + 16 / k, height: g.a + 16 / k, pointerEvents: "none", border: `${linha}px dashed var(--color-primary)`, borderRadius: 6 / k }} /> : null}
              </>
            );
          })()
        : null}
      {laco ? <div style={{ position: "absolute", left: laco.x, top: laco.y, width: laco.l, height: laco.a, pointerEvents: "none", background: "rgba(0,117,145,.12)", border: `${linha}px solid rgba(0,117,145,.7)` }} /> : null}

      {sel && rSel ? (
        <div style={{ position: "absolute", left: rSel.x, top: rSel.y, width: rSel.l, height: rSel.a, pointerEvents: "none", outline: `${linha}px solid var(--color-primary)`, outlineOffset: linha, boxShadow: `0 0 0 ${linha * 2}px rgba(255,255,255,.55)` }}>
          {editandoTexto === sel.id
            ? null
            : ALCAS.map((h) => (
                <div
                  key={h.modo}
                  onPointerDown={(e) => comecar(e, sel, h.modo)}
                  onPointerMove={mover}
                  onPointerUp={() => soltar()}
                  onPointerCancel={() => soltar(true)}
                  style={{
                    position: "absolute",
                    left: h.x * rSel.l - ladoAlca / 2,
                    top: h.y * rSel.a - ladoAlca / 2,
                    width: ladoAlca,
                    height: ladoAlca,
                    borderRadius: 3 / k,
                    background: "#fff",
                    border: `${linha}px solid var(--color-primary)`,
                    cursor: h.cursor,
                    pointerEvents: "auto",
                    touchAction: "none",
                  }}
                />
              ))}
          {vivo && vivo.id === sel.id && vivo.modo !== "mover" ? (
            <div style={{ position: "absolute", left: "50%", top: rSel.a + 16 / k, transform: "translateX(-50%)", padding: `${4 / k}px ${8 / k}px`, borderRadius: 6 / k, background: "rgba(7,27,54,.88)", color: "#fff", fontSize: 13 / k, fontWeight: 600, whiteSpace: "nowrap", fontFamily: "system-ui, sans-serif" }}>
              {rSel.l} × {rSel.a}
            </div>
          ) : null}
        </div>
      ) : null}

      {guias.map((g, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            pointerEvents: "none",
            background: "#e0457b",
            ...(g.eixo === "x" ? { left: g.em - linha / 2, top: 0, width: linha, height: ALTURA_SLIDE } : { top: g.em - linha / 2, left: 0, height: linha, width: LARGURA_SLIDE }),
          }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Esconder partes de um slide pronto                                   */
/* ------------------------------------------------------------------ */

/** A raiz do desenho do slide (dentro da camada, quando ela existe). */
export function raizDoSlide(camada: HTMLElement | null): HTMLElement | null {
  const primeiro = camada?.parentElement?.firstElementChild as HTMLElement | null;
  if (!primeiro || primeiro === camada) return null;
  return primeiro.hasAttribute("data-camada") ? (primeiro.firstElementChild as HTMLElement | null) : primeiro;
}

/**
 * A "parte" sob o mouse: sobe do elemento apontado até o maior bloco que ainda
 * é uma parte (menos de 45% do slide). Devolve o caminho de índices a partir da
 * raiz, o mesmo que o slide usa para esconder.
 */
export function parteSobOMouse(raiz: HTMLElement, x: number, y: number): { caminho: string; caixa: DOMRect } | null {
  const area = raiz.getBoundingClientRect();
  const total = area.width * area.height;
  const alvo = document.elementsFromPoint(x, y).find((el) => el !== raiz && raiz.contains(el) && !el.closest("[data-camada-extras]")) as HTMLElement | undefined;
  if (!alvo) return null;
  const cadeia: HTMLElement[] = [];
  for (let n: HTMLElement | null = alvo; n && n !== raiz; n = n.parentElement) cadeia.push(n);
  const fracao = (n: HTMLElement) => {
    const r = n.getBoundingClientRect();
    return (r.width * r.height) / total;
  };
  let escolhido: HTMLElement | null = null;
  for (const n of cadeia) if (fracao(n) <= 0.45) escolhido = n;
  if (!escolhido) {
    // Tudo grande (fundo, moldura): só aceita o próprio alvo se não for o fundo inteiro.
    if (fracao(alvo) > 0.85) return null;
    escolhido = alvo;
  }
  const indices: number[] = [];
  for (let n: HTMLElement = escolhido; n !== raiz; n = n.parentElement!) indices.unshift(Array.prototype.indexOf.call(n.parentElement!.children, n));
  return { caminho: indices.join("."), caixa: escolhido.getBoundingClientRect() };
}

/**
 * A parte de um slide pronto num ponto da tela (para escolher e mudar o
 * tamanho). `dentro` é a área do slide no editor (onde está a camada de edição).
 */
export function parteNoPonto(dentro: HTMLElement, x: number, y: number, atual: string | null = null): string | null {
  const camada = dentro.querySelector<HTMLElement>("[data-camada-edicao]");
  const raiz = raizDoSlide(camada);
  if (!raiz) return null;
  // Clicou de novo dentro da parte escolhida: desce um nível (como entrar num grupo no PowerPoint).
  if (atual) {
    let no: Element | null = raiz;
    for (const i of atual.split(".")) no = no?.children[Number(i)] ?? null;
    const alvo = document.elementsFromPoint(x, y).find((el) => no?.contains(el) && el !== no && !el.closest("[data-camada-extras]"));
    if (no && alvo) {
      let filho: Element = alvo;
      while (filho.parentElement && filho.parentElement !== no) filho = filho.parentElement;
      // Texto em linha (span) não muda de tamanho com `scale`: a parte é sempre um bloco.
      const emLinha = (el: Element) => getComputedStyle(el).display === "inline";
      if (filho.parentElement === no && !emLinha(filho)) {
        // Filho único que ocupa a parte toda não muda nada: desce até onde há escolha.
        let caminho = `${atual}.${Array.prototype.indexOf.call(no.children, filho)}`;
        let atualNo: Element = filho;
        while (atualNo.children.length === 1 && atualNo.contains(alvo) && atualNo !== alvo && !emLinha(atualNo.children[0])) {
          atualNo = atualNo.children[0];
          caminho += ".0";
        }
        return caminho;
      }
      return atual;
    }
  }
  return parteSobOMouse(raiz, x, y)?.caminho ?? null;
}

/** A moldura da parte escolhida de um slide pronto, com o tamanho dela. */
/** O pedaço de verdade do slide no caminho escolhido (para achar um texto editável dentro dele). */
export function noDaParte(caminho: string): HTMLElement | null {
  const raiz = raizDoSlide(document.querySelector<HTMLElement>("[data-camada-edicao]"));
  let no: Element | null = raiz;
  for (const i of caminho.split(".")) no = no?.children[Number(i)] ?? null;
  return no as HTMLElement | null;
}

/**
 * A parte escolhida de um slide pronto, como um objeto do PowerPoint:
 * arrastar move, as alças dos cantos mudam o tamanho (a partir do centro),
 * clicar sem arrastar entra na parte (ou escreve, se for um texto) e dois
 * cliques escrevem no texto. Durante o gesto, mexe direto no desenho; ao
 * soltar, avisa (`onMover`, `onEscala`) e o slide salva.
 */
export function ParteSelecionada({
  caminho,
  escala,
  onMover,
  onEscala,
  onClique,
  onDuploClique,
  versao,
}: {
  caminho: string;
  escala: number;
  /** Muda quando o lugar salvo da parte muda (para remedir a moldura). */
  versao?: string;
  onMover?: (dx: number, dy: number) => void;
  onEscala?: (v: number) => void;
  onClique?: (x: number, y: number) => void;
  onDuploClique?: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [caixa, setCaixa] = useState<{ x: number; y: number; l: number; a: number } | null>(null);
  const gesto = useRef<{ tipo: "mover" | "tamanho"; x0: number; y0: number; k: number; no: HTMLElement; tx: number; ty: number; s0: number; cx: number; cy: number; d0: number; mexeu: boolean } | null>(null);
  const [arrastando, setArrastando] = useState(false);

  const achar = () => {
    const eu = ref.current;
    // Irmão de cima: a camada de edição está logo antes; a raiz do slide é o primeiro filho.
    const raiz = raizDoSlide(eu?.parentElement?.querySelector<HTMLElement>("[data-camada-edicao]") ?? null);
    if (!eu || !raiz) return null;
    let no: Element | null = raiz;
    for (const i of caminho.split(".")) no = no?.children[Number(i)] ?? null;
    return no ? { eu, no: no as HTMLElement } : null;
  };
  const medir = () => {
    const a = achar();
    if (!a) return setCaixa(null);
    const base = a.eu.getBoundingClientRect();
    const k = base.width / LARGURA_SLIDE || 1;
    const r = a.no.getBoundingClientRect();
    setCaixa({ x: (r.left - base.left) / k, y: (r.top - base.top) / k, l: r.width / k, a: r.height / k });
  };
  const medirRef = useRef(medir);
  useLayoutEffect(() => {
    medirRef.current = medir;
  });
  useLayoutEffect(() => {
    const a = requestAnimationFrame(() => medirRef.current());
    // O tamanho muda depois do desenho (fonte carregando, ajuste novo, posição salva).
    const id = window.setTimeout(() => medirRef.current(), 120);
    return () => {
      cancelAnimationFrame(a);
      window.clearTimeout(id);
    };
  }, [caminho, escala, versao]);

  /** Lê o deslocamento atual da parte (o que o slide já tinha salvo). */
  const deslocamento = (no: HTMLElement) => {
    const t = getComputedStyle(no).translate;
    if (!t || t === "none") return { tx: 0, ty: 0 };
    const [x, y] = t.split(" ").map((v) => parseFloat(v) || 0);
    return { tx: x, ty: y ?? 0 };
  };
  const comecar = (e: React.PointerEvent, tipo: "mover" | "tamanho") => {
    if (e.button !== 0) return;
    const a = achar();
    if (!a) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const base = a.eu.getBoundingClientRect();
    const k = base.width / LARGURA_SLIDE || 1;
    const r = a.no.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    gesto.current = { tipo, x0: e.clientX, y0: e.clientY, k, no: a.no, ...deslocamento(a.no), s0: escala, cx, cy, d0: Math.hypot(e.clientX - cx, e.clientY - cy) || 1, mexeu: false };
  };
  const mover = (e: React.PointerEvent) => {
    const g = gesto.current;
    if (!g) return;
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    if (!g.mexeu && Math.hypot(dx, dy) < 4) return;
    if (!g.mexeu) setArrastando(true);
    g.mexeu = true;
    if (g.tipo === "mover") g.no.style.setProperty("translate", `${g.tx + dx / g.k}px ${g.ty + dy / g.k}px`, "important");
    else {
      const s = Math.min(3, Math.max(0.5, g.s0 * (Math.hypot(e.clientX - g.cx, e.clientY - g.cy) / g.d0)));
      g.no.style.setProperty("scale", String(Math.round(s * 100) / 100), "important");
    }
    medir();
  };
  const soltar = (e: React.PointerEvent) => {
    const g = gesto.current;
    gesto.current = null;
    setArrastando(false);
    if (!g) return;
    if (!g.mexeu) {
      if (g.tipo === "mover") onClique?.(e.clientX, e.clientY);
      return;
    }
    // Deixa o desenho com o valor novo até o slide salvar e redesenhar (sem piscar).
    const limpar = (prop: string) => requestAnimationFrame(() => requestAnimationFrame(() => g.no.style.removeProperty(prop)));
    if (g.tipo === "mover") {
      onMover?.(Math.round((e.clientX - g.x0) / g.k), Math.round((e.clientY - g.y0) / g.k));
      limpar("translate");
    } else {
      onEscala?.(Math.round(parseFloat(g.no.style.getPropertyValue("scale") || String(g.s0)) * 100) / 100);
      limpar("scale");
    }
  };
  const interativa = !!(onMover || onEscala);
  const alca = (pos: "nw" | "ne" | "sw" | "se") => (
    <div
      key={pos}
      onPointerDown={(e) => comecar(e, "tamanho")}
      onPointerMove={mover}
      onPointerUp={soltar}
      style={{
        position: "absolute",
        width: 26,
        height: 26,
        borderRadius: 6,
        background: "#fff",
        border: "4px solid var(--color-primary)",
        left: pos.endsWith("w") ? -6 - 13 : undefined,
        right: pos.endsWith("e") ? -6 - 13 : undefined,
        top: pos.startsWith("n") ? -6 - 13 : undefined,
        bottom: pos.startsWith("s") ? -6 - 13 : undefined,
        cursor: pos === "nw" || pos === "se" ? "nwse-resize" : "nesw-resize",
        pointerEvents: "auto",
        touchAction: "none",
        opacity: arrastando ? 0 : 1,
      }}
    />
  );
  return (
    <div ref={ref} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {caixa ? (
        <div
          data-parte-selecionada=""
          onPointerDown={interativa ? (e) => comecar(e, "mover") : undefined}
          onPointerMove={interativa ? mover : undefined}
          onPointerUp={interativa ? soltar : undefined}
          onDoubleClick={onDuploClique ? (e) => onDuploClique(e.clientX, e.clientY) : undefined}
          style={{
            position: "absolute",
            left: caixa.x,
            top: caixa.y,
            width: caixa.l,
            height: caixa.a,
            outline: "4px solid var(--color-primary)",
            outlineOffset: 6,
            borderRadius: 6,
            boxShadow: arrastando ? "none" : "0 0 0 10px rgba(255,255,255,.35)",
            pointerEvents: interativa ? "auto" : "none",
            cursor: interativa ? (arrastando ? "grabbing" : "move") : undefined,
            touchAction: "none",
          }}
        >
          {/* O nome e o tamanho ficam na barrinha que aparece junto (BarraDaParte). */}
          {/* As alças ficam montadas durante o gesto (a captura do ponteiro está nelas); só somem da vista. */}
          {interativa ? (["nw", "ne", "sw", "se"] as const).map(alca) : null}
        </div>
      ) : null}
    </div>
  );
}

export function EscolherPartes({ ocultos, onAlternar }: { ocultos: readonly string[]; onAlternar: (caminho: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [realce, setRealce] = useState<{ caminho: string; x: number; y: number; l: number; a: number } | null>(null);
  const achar = (e: { clientX: number; clientY: number }) => {
    const camada = ref.current;
    const raiz = raizDoSlide(camada);
    if (!camada || !raiz) return null;
    // A camada fica por cima: some por um instante para achar o que está embaixo.
    camada.style.pointerEvents = "none";
    const p = parteSobOMouse(raiz, e.clientX, e.clientY);
    camada.style.pointerEvents = "auto";
    if (!p) return null;
    const base = camada.getBoundingClientRect();
    const k = base.width / LARGURA_SLIDE || 1;
    return { caminho: p.caminho, x: (p.caixa.left - base.left) / k, y: (p.caixa.top - base.top) / k, l: p.caixa.width / k, a: p.caixa.height / k };
  };
  const oculto = realce ? ocultos.includes(realce.caminho) : false;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      onPointerMove={(e) => setRealce(achar(e))}
      onPointerLeave={() => setRealce(null)}
      onClick={(e) => {
        e.stopPropagation();
        const p = achar(e);
        if (p) onAlternar(p.caminho);
      }}
      style={{ position: "absolute", inset: 0, cursor: realce ? "pointer" : "default" }}
    >
      {realce ? (
        <div style={{ position: "absolute", left: realce.x, top: realce.y, width: realce.l, height: realce.a, pointerEvents: "none", outline: "4px solid #e0457b", outlineOffset: 4, borderRadius: 6, background: "rgba(224,69,123,.08)" }}>
          <span style={{ position: "absolute", left: 0, top: -48, padding: "6px 12px", borderRadius: 8, background: "#e0457b", color: "#fff", fontSize: 22, fontWeight: 700, whiteSpace: "nowrap", fontFamily: "system-ui, sans-serif" }}>
            {oculto ? "Clique para mostrar" : "Clique para esconder"}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Teclado: apagar, mover com as setas, duplicar, copiar e colar        */
/* ------------------------------------------------------------------ */

let areaDeTransferencia: ElementoSlide | null = null;

const MAX_TEXTO_COLADO = 600;
/** Marca na área de transferência do sistema: "o que está copiado é um elemento daqui". */
const MARCA_ELEMENTO = "\u2063elemento-do-slide\u2063";

/** Copia um elemento: guarda aqui e marca a área do sistema (para o Ctrl+V saber que é ele). */
function guardarNaAreaDeTransferencia(el: ElementoSlide) {
  areaDeTransferencia = el;
  void navigator.clipboard?.writeText(MARCA_ELEMENTO).catch(() => undefined);
}

/**
 * Ctrl+V no slide: imagem (print, arquivo copiado) vira imagem; o elemento
 * copiado aqui é colado; texto de fora vira caixa de texto.
 */
/** Tabela do HTML colado (Excel, Sheets, páginas) ou do texto com tabulação. */
function tabelaColada(html: string, texto: string): DadosDaTabela | null {
  if (html && /<table[\s>]/i.test(html) && typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const linhas = [...doc.querySelectorAll("table tr")].map((tr) => [...tr.querySelectorAll("th, td")].map((c) => (c.textContent ?? "").replace(/\s+/g, " ").trim()));
    const util = linhas.filter((l) => l.some((c) => c));
    if (util.length >= 2 && util.some((l) => l.length >= 2)) return tabelaDaMatriz(util);
  }
  return texto && pareceTabela(texto) ? tabelaDaMatriz(matrizDoTexto(texto)) : null;
}

export function colarNoSlide(e: ClipboardEvent, acoes: AcoesDosElementos): boolean {
  const dados = e.clipboardData;
  if (!dados) return false;
  // Células do Excel ou do Sheets (que às vezes também mandam uma imagem): viram tabela.
  const tabela = tabelaColada(dados.getData("text/html"), dados.getData("text/plain"));
  if (tabela) {
    acoes.inserirTabela(tabela);
    return true;
  }
  const imagem = [...dados.files].find((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
  if (imagem) {
    acoes.inserirArquivo(imagem);
    return true;
  }
  const texto = dados.getData("text/plain");
  if ((texto === MARCA_ELEMENTO || !texto) && acoes.podeColar()) {
    acoes.colar();
    return true;
  }
  // Link de vídeo colado: vira o vídeo, com capa e título.
  if (texto && lerLinkDeVideo(texto.trim()) && !/\s/.test(texto.trim())) {
    void acoes.inserirVideo(texto.trim());
    return true;
  }
  if (texto && texto !== MARCA_ELEMENTO) {
    acoes.inserirTexto(texto);
    return true;
  }
  return false;
}

export function useAtalhosDoPersonalizado(params: {
  ativo: boolean;
  elementos: readonly ElementoSlide[];
  selecionado: string | null;
  onSelecionar: (id: string | null) => void;
  onEditarTexto: (id: string) => void;
  onMudar: (elementos: ElementoSlide[]) => void;
  /** Os outros escolhidos junto: Delete, setas e Ctrl+D valem para todos. */
  outros?: readonly string[];
  onSelecionarVarios?: (ids: string[]) => void;
}) {
  const atual = useRef(params);
  useEffect(() => {
    atual.current = params;
  });
  useEffect(() => {
    if (!params.ativo) return;
    const tecla = (e: KeyboardEvent) => {
      const p = atual.current;
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.closest("input, textarea, select, [role=dialog], [role=listbox], [role=menu]") || alvo.isContentEditable)) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const el = p.elementos.find((x) => x.id === p.selecionado);
      // Ctrl+V fica com o evento "paste" (colarNoSlide): imagem, texto ou o elemento copiado aqui.
      // Ctrl+A: todos os elementos do slide.
      if (ctrl && (e.key === "a" || e.key === "A") && p.onSelecionarVarios && p.elementos.length) {
        e.preventDefault();
        p.onSelecionarVarios(p.elementos.filter((x) => !x.oculto).map((x) => x.id));
        return;
      }
      if (!el) return;
      const todos = [el.id, ...(p.outros ?? []).filter((x) => x !== el.id)];
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        p.onMudar(p.elementos.filter((x) => !todos.includes(x.id)));
        p.onSelecionar(null);
      } else if (e.key.startsWith("Arrow") && !ctrl) {
        e.preventDefault();
        const passo = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -passo : e.key === "ArrowRight" ? passo : 0;
        const dy = e.key === "ArrowUp" ? -passo : e.key === "ArrowDown" ? passo : 0;
        p.onMudar(p.elementos.map((x) => (todos.includes(x.id) ? limitarCaixa({ ...x, x: x.x + dx, y: x.y + dy }) : x)));
      } else if (e.key === "Escape") {
        e.preventDefault();
        p.onSelecionar(null);
      } else if ((e.key === "Enter" || e.key === "F2") && (el.tipo === "texto" || el.tipo === "tabela")) {
        e.preventDefault();
        p.onEditarTexto(el.id);
      } else if (ctrl && (e.key === "d" || e.key === "D")) {
        if (p.elementos.length + todos.length > MAX_ELEMENTOS) return;
        e.preventDefault();
        const novos = p.elementos.filter((x) => todos.includes(x.id)).map(duplicarElemento);
        p.onMudar([...p.elementos, ...novos]);
        if (novos.length > 1 && p.onSelecionarVarios) p.onSelecionarVarios(novos.map((n) => n.id));
        else p.onSelecionar(novos[0].id);
      } else if (ctrl && (e.key === "c" || e.key === "C")) {
        if (window.getSelection()?.toString()) return;
        e.preventDefault();
        guardarNaAreaDeTransferencia(el);
      } else if (ctrl && (e.key === "x" || e.key === "X")) {
        e.preventDefault();
        guardarNaAreaDeTransferencia(el);
        p.onMudar(p.elementos.filter((x) => x.id !== el.id));
        p.onSelecionar(null);
      }
    };
    // Antes dos atalhos da tela (setas trocam de slide, Ctrl+D duplica o slide).
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, [params.ativo]);
}

/* ------------------------------------------------------------------ */
/* Painel: inserir, propriedades, fundo, camadas e ordem das animações  */
/* ------------------------------------------------------------------ */

export const INSERIR: { tipo: TipoElemento; titulo?: boolean; nome: string; Icone: typeof Type; grupo: "basico" | "portal" }[] = [
  { tipo: "texto", titulo: true, nome: "Título", Icone: Heading, grupo: "basico" },
  { tipo: "texto", nome: "Texto", Icone: Type, grupo: "basico" },
  { tipo: "lista", nome: "Lista", Icone: ListChecks, grupo: "basico" },
  { tipo: "imagem", nome: "Imagem", Icone: ImagePlus, grupo: "basico" },
  { tipo: "forma", nome: "Forma", Icone: Square, grupo: "basico" },
  { tipo: "atleta", nome: "Atleta", Icone: UserRound, grupo: "portal" },
  { tipo: "numero", nome: "Número", Icone: Hash, grupo: "portal" },
  { tipo: "ranking", nome: "Ranking", Icone: ListOrdered, grupo: "portal" },
  { tipo: "fotos", nome: "Fotos", Icone: Users, grupo: "portal" },
  { tipo: "analise", nome: "Análise", Icone: ChartColumnBig, grupo: "portal" },
  { tipo: "tabela", nome: "Tabela", Icone: Table2, grupo: "basico" },
  { tipo: "video", nome: "Vídeo", Icone: Clapperboard, grupo: "basico" },
];

const ICONE: Record<TipoElemento, typeof Type> = { texto: Type, lista: ListChecks, imagem: ImagePlus, forma: Square, atleta: UserRound, numero: Hash, ranking: ListOrdered, fotos: Users, analise: ChartColumnBig, tabela: Table2, video: Clapperboard };

/** Análises que dá para pôr no slide: as salvas pelo comitê e as prontas. */
export function EscolherAnalise({ onEscolher, onCancelar }: { onEscolher: (a: { consulta: string; nome: string }) => void; onCancelar: () => void }) {
  const [salvas, setSalvas] = useState<AnaliseSalva[] | null>(null);
  const [semAcesso, setSemAcesso] = useState(false);
  useEffect(() => {
    let ativo = true;
    apiAutenticada<{ analises: AnaliseSalva[] }>("/api/analises/salvas")
      .then((r) => ativo && setSalvas(r.analises))
      .catch(() => {
        if (!ativo) return;
        setSalvas([]);
        setSemAcesso(true);
      });
    return () => {
      ativo = false;
    };
  }, []);
  const item = (consulta: string, nome: string, descricao: string) => (
    <li key={`${nome}-${consulta}`}>
      <button
        type="button"
        onClick={() => onEscolher({ consulta, nome })}
        className="flex min-h-11 w-full flex-col justify-center rounded-[var(--radius-sm)] px-2.5 py-1.5 text-left hover:bg-bg-inset/70 focus-visible:bg-bg-inset focus-visible:outline-none"
      >
        <span className="text-sm font-semibold text-text">{nome}</span>
        <span className="text-xs text-text-light">{descricao}</span>
      </button>
    </li>
  );
  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius)] border border-primary/30 bg-primary-subtle/20 p-3" aria-label="Escolher a análise">
      <div className="flex items-center gap-2">
        <ChartColumnBig className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <h3 className="min-w-0 flex-1 text-sm font-bold text-text">Qual análise?</h3>
        <button type="button" onClick={onCancelar} className="flex size-8 items-center justify-center rounded text-text-light hover:bg-bg-inset hover:text-text" aria-label="Cancelar">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-xs font-bold uppercase tracking-wide text-text-muted">Salvas pelo comitê</p>
        {salvas === null ? (
          <p className="px-2.5 py-2 text-xs text-text-light">Carregando…</p>
        ) : salvas.length === 0 ? (
          <p className="px-2.5 py-2 text-xs text-text-light">{semAcesso ? "Sem acesso às análises salvas." : "Nenhuma ainda. Monte e salve em Análises; ela aparece aqui."}</p>
        ) : (
          <ul className="flex max-h-56 flex-col overflow-y-auto">{salvas.map((a) => item(a.consulta, a.nome, a.criadoPorNome ? `Salva por ${a.criadoPorNome}` : "Salva"))}</ul>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-xs font-bold uppercase tracking-wide text-text-muted">Prontas</p>
        <ul className="flex max-h-56 flex-col overflow-y-auto">{PRONTAS.map((p) => item(escreverEscolha({ ...ESCOLHA_PADRAO, ...p.escolha }) || "?", p.titulo, p.descricao))}</ul>
      </div>
    </section>
  );
}

function Secao({ titulo, children, acao, id }: { titulo: string; children: ReactNode; acao?: ReactNode; id?: string }) {
  return (
    // data-painel: a faixa de opções rola o painel até aqui ("Formatar fundo", "Painel de animação").
    <section className="flex scroll-mt-3 flex-col gap-2.5" data-painel={id}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-text-muted">{titulo}</h3>
        {acao}
      </div>
      {children}
    </section>
  );
}

function Opcoes<T extends string>({ rotulo, valor, opcoes, onChange }: { rotulo: string; valor: T; opcoes: { v: T; nome: string; Icone?: typeof Type }[]; onChange: (v: T) => void }) {
  return (
    <div className={grupo} role="radiogroup" aria-label={rotulo}>
      {opcoes.map(({ v, nome, Icone }) => (
        <button key={v} type="button" role="radio" aria-checked={valor === v} title={nome} onClick={() => onChange(v)} className={opcao(valor === v)}>
          {Icone ? <Icone className="size-4" aria-hidden="true" /> : null}
          <span className={Icone ? "sr-only" : undefined}>{nome}</span>
        </button>
      ))}
    </div>
  );
}

function Alternar({ ativo, rotulo, onChange, Icone }: { ativo: boolean; rotulo: string; onChange: (v: boolean) => void; Icone: typeof Type }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      title={rotulo}
      onClick={() => onChange(!ativo)}
      className={cn(
        "flex size-9 items-center justify-center rounded-[var(--radius-sm)] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        ativo ? "border-primary bg-primary-subtle text-primary" : "border-border text-text-light hover:border-border-strong hover:text-text",
      )}
    >
      <Icone className="size-4" aria-hidden="true" />
      <span className="sr-only">{rotulo}</span>
    </button>
  );
}

function Intervalo({ rotulo, valor, min, max, passo = 1, sufixo = "", onChange }: { rotulo: string; valor: number; min: number; max: number; passo?: number; sufixo?: string; onChange: (v: number) => void }) {
  return (
    <Campo rotulo={rotulo}>
      <div className="flex items-center gap-3">
        <input type="range" min={min} max={max} step={passo} value={valor} onChange={(e) => onChange(Number(e.target.value))} aria-label={rotulo} className="min-w-0 flex-1 accent-[var(--color-primary)]" />
        <span className="w-14 shrink-0 text-right text-xs font-semibold tabular-nums text-text">
          {valor}
          {sufixo}
        </span>
      </div>
    </Campo>
  );
}

const PERIODOS = [
  { v: "reuniao" as const, nome: "Desta reunião" },
  { v: "ano" as const, nome: "Do ano" },
];
const EQUIPES = [
  { v: "corrida" as const, nome: "Corrida" },
  { v: "bicicleta" as const, nome: "Bike" },
  { v: "todas" as const, nome: "As duas" },
];

/** Busca de atletas para escolher (ativos primeiro). */
function BuscaDeAtleta({ atletas, excluir, onEscolher, rotulo }: { atletas: AtletaDoc[] | null; excluir: ReadonlySet<string>; onEscolher: (a: AtletaDoc) => void; rotulo: string }) {
  const [busca, setBusca] = useState("");
  const achados = useMemo(() => {
    if (busca.trim().length < 2) return [];
    return (atletas ?? [])
      .filter((a) => !excluir.has(a.id) && buscaCombina(busca, a.nome))
      .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, "pt-BR"))
      .slice(0, 6);
  }, [atletas, busca, excluir]);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={rotulo}
          aria-label={rotulo}
          className="min-h-10 w-full rounded-[var(--radius)] border border-border bg-bg-card pl-9 pr-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>
      {achados.length > 0 ? (
        <ul className="divide-y divide-border-subtle overflow-hidden rounded-[var(--radius)] border border-border">
          {achados.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  onEscolher(a);
                  setBusca("");
                }}
                className="flex min-h-10 w-full items-center gap-2 px-3 text-left text-sm hover:bg-bg-inset/70 focus-visible:bg-bg-inset focus-visible:outline-none"
              >
                <Plus className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-medium text-text">{a.nome}</span>
                <span className="shrink-0 text-xs text-text-light">{a.ativo ? (a.equipe === "bicicleta" || a.equipe === "corrida" ? modalidadeLabel[a.equipe] : "") : "Inativo"}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : busca.trim().length >= 2 ? (
        <p className="text-xs text-text-light">Ninguém com esse nome.</p>
      ) : null}
    </div>
  );
}

type LivreEditavel = Pick<SlideLivre, "id" | "elementos" | "fundo" | "ordemEntrada">;

/**
 * As ações sobre os elementos de um slide (inserir, mudar, organizar, trocar
 * imagem, ordem das animações). Usado pela faixa de opções e pelo painel, que
 * mexem nos mesmos elementos. `campoDeImagem` precisa ser renderizado (é o
 * campo escondido de escolher arquivo).
 */
export function useAcoesDosElementos({
  livre,
  selecionado,
  onSelecionar,
  onChange,
  outros = [],
  onSelecionarVarios,
  aoColarImagem,
}: {
  livre: LivreEditavel;
  selecionado: string | null;
  onSelecionar: (id: string | null) => void;
  onChange: (l: LivreEditavel) => void;
  /** Os outros escolhidos junto (seleção múltipla). */
  outros?: readonly string[];
  onSelecionarVarios?: (ids: string[]) => void;
  /** Imagem colada ou solta no slide (pode ser um print de tabela). */
  aoColarImagem?: (id: string) => void;
}) {
  const { show } = useToast();
  const veioDeColar = useRef(false);
  const elementos = useMemo(() => livre.elementos ?? [], [livre.elementos]);
  const fundo: FundoPersonalizado = livre.fundo ?? FUNDO_PADRAO;
  const sel = elementos.find((e) => e.id === selecionado) ?? null;
  const entradaImagem = useRef<HTMLInputElement>(null);
  const destinoImagem = useRef<"novo" | "trocar" | "fundo">("novo");
  const [enviando, setEnviando] = useState(false);
  const [escolhendoAnalise, setEscolhendoAnalise] = useState<"novo" | "trocar" | null>(null);
  // Janela de colar o link de um vídeo novo.
  const [pedindoVideo, setPedindoVideo] = useState<{ id: string | null; url: string } | null>(null);
  // Dados da tabela abertos para editar (id null = tabela nova, entra ao aplicar).
  const [editandoTabela, setEditandoTabela] = useState<{ id: string | null; dados: DadosDaTabela } | null>(null);
  // Imagem arrastada ou colada: entra onde foi solta (no slide), não no meio.
  const posicaoNova = useRef<{ x: number; y: number } | null>(null);

  function mudarElementos(novos: ElementoSlide[]) {
    const ordem = validarOrdem(livre.ordemEntrada, novos);
    onChange({ ...livre, elementos: novos, ordemEntrada: ordem.length ? ordem : undefined });
  }
  function mudar(id: string, campos: Partial<ElementoSlide>) {
    mudarElementos(elementos.map((x) => (x.id === id ? ({ ...x, ...campos } as ElementoSlide) : x)));
  }
  function inserir(el: ElementoSlide) {
    if (elementos.length >= MAX_ELEMENTOS) {
      show("info", `Cabem até ${MAX_ELEMENTOS} elementos por slide.`);
      return;
    }
    // Solto num ponto do slide: centrado ali.
    const pos = posicaoNova.current;
    posicaoNova.current = null;
    let novo = pos ? { ...el, x: Math.round(pos.x - el.l / 2), y: Math.round(pos.y - el.a / 2) } : el;
    // Um em cima do outro no meio do slide: o novo desce um pouco.
    while (!pos && elementos.some((x) => x.x === novo.x && x.y === novo.y)) novo = { ...novo, x: novo.x + 40, y: novo.y + 40 };
    mudarElementos([...elementos, limitarCaixa(novo)]);
    onSelecionar(novo.id);
  }
  const pedirImagem = (destino: "novo" | "trocar" | "fundo") => {
    destinoImagem.current = destino;
    // Inserir: dá para escolher várias fotos de uma vez (viram uma grade).
    if (entradaImagem.current) entradaImagem.current.multiple = destinoImagem.current === "novo";
    entradaImagem.current?.click();
  };
  function adicionar(tipo: TipoElemento, titulo?: boolean) {
    if (tipo === "imagem") return pedirImagem("novo");
    if (tipo === "analise") return setEscolhendoAnalise("novo");
    if (tipo === "tabela") return setEditandoTabela({ id: null, dados: tabelaDeExemplo() });
    if (tipo === "video") return setPedindoVideo({ id: null, url: "" });
    inserir(novoElemento(tipo, { titulo }));
  }
  async function aoEscolherImagem(arquivo?: File) {
    if (!arquivo) return;
    setEnviando(true);
    try {
      const { dataUrl, proporcao } = await prepararImagemSlide(arquivo, { lado: IMAGEM_SLIDE_LADO, maximo: IMAGEM_SLIDE_TAMANHO_MAXIMO });
      const id = await enviarImagemSlide(dataUrl);
      guardarImagemNoCache(id, dataUrl);
      if (destinoImagem.current === "fundo") onChange({ ...livre, fundo: { ...fundo, tipo: "imagem", imagemId: id } });
      else if (destinoImagem.current === "trocar" && sel?.tipo === "imagem") {
        // A imagem nova mantém a largura e ganha a proporção dela.
        mudar(sel.id, { imagemId: id, a: Math.round(sel.l / proporcao) } as Partial<ElementoSlide>);
      } else {
        const novo = novoElemento("imagem", { imagemId: id, proporcao });
        inserir(novo);
        if (veioDeColar.current) aoColarImagem?.(novo.id);
      }
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível enviar a imagem.");
    } finally {
      setEnviando(false);
      veioDeColar.current = false;
      if (entradaImagem.current) entradaImagem.current.value = "";
    }
  }
  /** Várias fotos de uma vez: entram arrumadas numa grade, todas do mesmo tamanho. */
  async function aoEscolherVarias(arquivos: File[]) {
    const cabem = Math.max(0, Math.min(12, MAX_ELEMENTOS - elementos.length));
    const escolhidas = arquivos.filter((f) => f.type.startsWith("image/")).slice(0, cabem);
    if (!escolhidas.length) return;
    setEnviando(true);
    try {
      const ids: string[] = [];
      for (const f of escolhidas) {
        const { dataUrl } = await prepararImagemSlide(f, { lado: IMAGEM_SLIDE_LADO, maximo: IMAGEM_SLIDE_TAMANHO_MAXIMO });
        const id = await enviarImagemSlide(dataUrl);
        guardarImagemNoCache(id, dataUrl);
        ids.push(id);
      }
      const novos = gradeDeFotos(ids);
      mudarElementos([...elementos, ...novos]);
      onSelecionar(novos[0].id);
      onSelecionarVarios?.(novos.map((n) => n.id));
      if (arquivos.length > escolhidas.length) show("info", `Entraram ${escolhidas.length} fotos: o slide tem limite de elementos.`);
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível enviar as fotos.");
    } finally {
      setEnviando(false);
      if (entradaImagem.current) entradaImagem.current.value = "";
    }
  }
  function escolherAnalise({ consulta, nome }: { consulta: string; nome: string }) {
    if (escolhendoAnalise === "trocar" && sel?.tipo === "analise") mudar(sel.id, { consulta, nome, titulo: "" } as Partial<ElementoSlide>);
    else inserir(novoElemento("analise", { consulta, nome }));
    setEscolhendoAnalise(null);
  }
  function organizar(acao: "frente" | "tras" | "centroH" | "centroV") {
    if (!sel) return;
    if (acao === "frente") mudarElementos([...elementos.filter((x) => x.id !== sel.id), sel]);
    else if (acao === "tras") mudarElementos([sel, ...elementos.filter((x) => x.id !== sel.id)]);
    else if (acao === "centroH") mudar(sel.id, { x: Math.round((LARGURA_SLIDE - sel.l) / 2) });
    else mudar(sel.id, { y: Math.round((ALTURA_SLIDE - sel.a) / 2) });
  }
  // Seleção múltipla: o principal e os outros.
  const escolhidos = sel ? [sel.id, ...outros.filter((x) => x !== sel.id && elementos.some((e) => e.id === x))] : [];
  const varios = escolhidos.length > 1;
  function duplicar() {
    if (!sel || elementos.length + escolhidos.length > MAX_ELEMENTOS) return;
    const novos = elementos.filter((e) => escolhidos.includes(e.id)).map(duplicarElemento);
    mudarElementos([...elementos, ...novos]);
    if (novos.length > 1 && onSelecionarVarios) onSelecionarVarios(novos.map((n) => n.id));
    else onSelecionar(novos[0].id);
  }
  function excluir() {
    if (!sel) return;
    mudarElementos(elementos.filter((x) => !escolhidos.includes(x.id)));
    onSelecionar(null);
  }
  const alinhar = (como: Alinhamento) => sel && mudarElementos(alinharElementos(elementos, escolhidos, como));
  const distribuir = (eixo: "h" | "v") => varios && mudarElementos(distribuirElementos(elementos, escolhidos, eixo));
  const entradas = calcularEntradas(elementos, livre.ordemEntrada);
  const animados = ordemDasEntradas(elementos, livre.ordemEntrada);
  function moverEntrada(id: string, direcao: -1 | 1) {
    const ids = animados.map((e) => e.id);
    const i = ids.indexOf(id);
    const j = i + direcao;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    onChange({ ...livre, ordemEntrada: ids });
  }
  /** Animação de entrada do selecionado (sem efeito e ao abrir = sem animação). */
  function mudarEntrada(campos: Partial<NonNullable<ElementoSlide["entrada"]>>) {
    if (!sel) return;
    const atual = sel.entrada ?? { efeito: "nenhum" as const, quando: "abrir" as const };
    const nova = { ...atual, ...campos };
    mudar(sel.id, { entrada: nova.efeito === "nenhum" && nova.quando === "abrir" ? undefined : nova } as Partial<ElementoSlide>);
  }

  // Área de transferência dos elementos (a mesma do Ctrl+C / Ctrl+V).
  function copiar() {
    if (sel) guardarNaAreaDeTransferencia(sel);
  }
  function recortar() {
    if (!sel) return;
    guardarNaAreaDeTransferencia(sel);
    excluir();
  }
  /** Imagem arrastada do computador ou colada (print): vira um elemento onde foi solta. */
  function inserirArquivo(arquivo: File, pos?: { x: number; y: number }) {
    if (arquivo.type.startsWith("video/")) {
      posicaoNova.current = pos ?? null;
      void inserirVideoLocal(arquivo).then((erro) => erro && show("error", erro));
      return;
    }
    if (!arquivo.type.startsWith("image/")) {
      show("info", "Só imagens e vídeos podem ser soltos no slide.");
      return;
    }
    destinoImagem.current = "novo";
    posicaoNova.current = pos ?? null;
    veioDeColar.current = true;
    void aoEscolherImagem(arquivo);
  }
  /**
   * Link de vídeo → elemento de vídeo, com título e capa buscados no servidor
   * (a capa vira imagem da reunião). Com `id`, troca o vídeo de um elemento.
   * Devolve a mensagem de erro, se houver.
   */
  async function inserirVideo(url: string, id?: string): Promise<string | null> {
    const link = lerLinkDeVideo(url);
    if (!link) return "Esse link não é de um vídeo. Use um link do YouTube, do Vimeo, do Google Drive ou de um arquivo de vídeo (.mp4).";
    if (!id && elementos.length >= MAX_ELEMENTOS) return "O slide já tem elementos demais.";
    setEnviando(true);
    try {
      let titulo = "";
      let capaId: string | null = null;
      try {
        const r = await capaDoVideo(url);
        titulo = r.titulo;
        if (r.imagem) capaId = await enviarDataUrl(r.imagem);
      } catch (e) {
        // Privado ou apagado: o player não tocaria. Outros erros: segue sem capa.
        if (e instanceof Error && /privado|não existe/i.test(e.message)) return e.message;
      }
      const dados = { url, fonte: link.fonte, videoId: link.videoId, hash: link.hash ?? "", inicio: link.inicio, titulo, capaId };
      if (id) mudar(id, dados as Partial<ElementoSlide>);
      else inserir(novoElemento("video", { video: { ...link, url, titulo, capaId } }));
      return null;
    } finally {
      setEnviando(false);
    }
  }
  /**
   * Vídeo do computador: fica guardado só neste navegador (como a
   * retrospectiva) e a capa, um quadro do vídeo, vai para as imagens da
   * reunião. Com `id`, troca o vídeo de um elemento. Devolve o erro, se houver.
   */
  async function inserirVideoLocal(arquivo: File, id?: string): Promise<string | null> {
    if (!id && elementos.length >= MAX_ELEMENTOS) return "O slide já tem elementos demais.";
    setEnviando(true);
    try {
      const v = await guardarVideoLocal(arquivo);
      const capaId = v.capa ? await enviarDataUrl(v.capa).catch(() => null) : null;
      const url = enderecoLocal(v.id);
      const dados = { url, fonte: "local" as const, videoId: v.id, hash: "", inicio: 0, titulo: v.nome.slice(0, 140), capaId };
      if (id) mudar(id, dados as Partial<ElementoSlide>);
      else inserir(novoElemento("video", { video: { fonte: "local", videoId: v.id, inicio: 0, url, titulo: dados.titulo, capaId } }));
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : "Não foi possível usar esse vídeo.";
    } finally {
      setEnviando(false);
    }
  }
  /** Abre os dados de uma tabela do slide para editar. */
  function editarTabela(id: string) {
    const el = elementos.find((x) => x.id === id);
    if (el?.tipo === "tabela") setEditandoTabela({ id, dados: { colunas: el.colunas, grupos: el.grupos, cabecalho: el.cabecalho } });
  }
  function aplicarTabela(dados: DadosDaTabela) {
    const alvo = editandoTabela;
    setEditandoTabela(null);
    if (!alvo) return;
    if (alvo.id) mudar(alvo.id, dados as Partial<ElementoSlide>);
    else inserir(novoElemento("tabela", { tabela: dados }));
  }
  /** Células coladas do Excel ou do Sheets: viram uma tabela no slide. */
  function inserirTabela(dados: DadosDaTabela, pos?: { x: number; y: number }) {
    posicaoNova.current = pos ?? null;
    inserir(novoElemento("tabela", { tabela: dados }));
    show("success", "Virou uma tabela. Clique duas vezes nela para editar os dados.");
  }
  /** Imagem já pronta (data URL, ex.: logo recortada): vai para as imagens da reunião. */
  async function enviarDataUrl(dataUrl: string): Promise<string> {
    const id = await enviarImagemSlide(dataUrl);
    guardarImagemNoCache(id, dataUrl);
    return id;
  }
  /** Logo de uma célula da tabela: vai para as imagens da reunião. */
  async function enviarLogo(arquivo: File): Promise<string> {
    const { dataUrl } = await prepararImagemSlide(arquivo, { lado: 640, maximo: IMAGEM_SLIDE_TAMANHO_MAXIMO });
    const id = await enviarImagemSlide(dataUrl);
    guardarImagemNoCache(id, dataUrl);
    return id;
  }
  /** Texto colado de fora: vira uma caixa de texto. */
  function inserirTexto(texto: string, pos?: { x: number; y: number }) {
    const limpo = texto.replace(/\r/g, "").trim();
    if (!limpo) return;
    posicaoNova.current = pos ?? null;
    inserir({ ...novoElemento("texto"), texto: limpo.slice(0, MAX_TEXTO_COLADO) } as ElementoSlide);
  }
  function colar() {
    if (!areaDeTransferencia || elementos.length >= MAX_ELEMENTOS) return;
    const novo = duplicarElemento(areaDeTransferencia);
    // O próximo colar desce mais um pouco (cópias em cascata).
    areaDeTransferencia = novo;
    mudarElementos([...elementos, novo]);
    onSelecionar(novo.id);
  }
  /** Um passo para a frente (+1) ou para trás (-1) na pilha. */
  function moverNaPilha(id: string, direcao: -1 | 1) {
    const i = elementos.findIndex((x) => x.id === id);
    const j = i + direcao;
    if (i < 0 || j < 0 || j >= elementos.length) return;
    const novos = [...elementos];
    [novos[i], novos[j]] = [novos[j], novos[i]];
    mudarElementos(novos);
  }
  /** Esconder ou mostrar (painel de seleção). Escondido não fica selecionado. */
  function alternarOculto(id: string) {
    const el = elementos.find((x) => x.id === id);
    if (!el) return;
    const oculto = !el.oculto;
    mudarElementos(elementos.map((x) => (x.id === id ? ({ ...x, oculto: oculto || undefined } as ElementoSlide) : x)));
    if (oculto && selecionado === id) onSelecionar(null);
  }
  function mostrarTodos(oculto: boolean) {
    mudarElementos(elementos.map((x) => ({ ...x, oculto: oculto || undefined }) as ElementoSlide));
    if (oculto) onSelecionar(null);
  }

  const campoDeImagem = (
    <input
      ref={entradaImagem}
      type="file"
      accept="image/*"
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(e) => {
        const arquivos = [...(e.target.files ?? [])];
        if (arquivos.length > 1 && destinoImagem.current === "novo") void aoEscolherVarias(arquivos);
        else void aoEscolherImagem(arquivos[0]);
      }}
    />
  );
  return {
    elementos,
    fundo,
    sel,
    escolhidos,
    varios,
    alinhar,
    distribuir,
    selecionar: onSelecionar,
    enviando,
    escolhendoAnalise,
    setEscolhendoAnalise,
    escolherAnalise,
    editandoTabela,
    setEditandoTabela,
    pedindoVideo,
    setPedindoVideo,
    inserirVideo,
    inserirVideoLocal,
    editarTabela,
    aplicarTabela,
    inserirTabela,
    enviarLogo,
    enviarDataUrl,
    mudarElementos,
    mudar,
    adicionar,
    pedirImagem,
    organizar,
    duplicar,
    excluir,
    entradas,
    animados,
    moverEntrada,
    mudarEntrada,
    mudarFundo: (f: Partial<FundoPersonalizado>) => onChange({ ...livre, fundo: { ...fundo, ...f } }),
    copiar,
    recortar,
    colar,
    inserirArquivo,
    inserirTexto,
    podeColar: () => !!areaDeTransferencia && elementos.length < MAX_ELEMENTOS,
    moverNaPilha,
    alternarOculto,
    mostrarTodos,
    campoDeImagem,
  };
}

export type AcoesDosElementos = ReturnType<typeof useAcoesDosElementos>;

/**
 * Painel de seleção, como no PowerPoint: todos os elementos do slide (o de cima
 * da lista fica na frente), para escolher, mudar de camada e esconder.
 */
export function PainelDeSelecao({ acoes, nomeDoAtleta }: { acoes: AcoesDosElementos; nomeDoAtleta: (id: string) => string | undefined }) {
  const { elementos, entradas } = acoes;
  const pilha = [...elementos].reverse();
  const escondidos = elementos.filter((e) => e.oculto).length;
  const botao = "flex size-8 shrink-0 items-center justify-center rounded text-text-light hover:bg-bg-inset hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-30";
  return (
    <Secao
      titulo={`No slide · ${elementos.length}`}
      id="selecao"
      acao={
        elementos.length > 1 ? (
          <button type="button" onClick={() => acoes.mostrarTodos(escondidos === 0)} className="text-xs font-semibold text-primary hover:underline">
            {escondidos === 0 ? "Esconder todos" : "Mostrar todos"}
          </button>
        ) : undefined
      }
    >
      {elementos.length === 0 ? (
        <p className="rounded-[var(--radius)] bg-bg-inset/60 px-3 py-2.5 text-sm text-text-light">Nada inserido ainda. Use a aba Inserir.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {pilha.map((el, i) => {
            const Icone = ICONE[el.tipo];
            const e = entradas.porId.get(el.id);
            const ativo = acoes.sel?.id === el.id;
            const nome = nomeDoElemento(el, nomeDoAtleta);
            return (
              <li key={el.id} className={cn("flex min-h-10 items-center gap-1 rounded-[var(--radius-sm)] pl-2", ativo ? "bg-primary-subtle/60" : "hover:bg-bg-inset/60")}>
                <button
                  type="button"
                  onClick={() => (el.oculto ? acoes.alternarOculto(el.id) : acoes.selecionar(el.id))}
                  title={el.oculto ? "Escondido: clique para mostrar" : "Selecionar no slide"}
                  className={cn("flex min-h-10 min-w-0 flex-1 items-center gap-2.5 text-left text-sm focus-visible:outline-none", el.oculto ? "text-text-muted" : "text-text")}
                >
                  <Icone className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
                  <span className={cn("min-w-0 flex-1 truncate", el.oculto && "line-through decoration-text-muted/60")}>{nome}</span>
                  {e ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-subtle px-2 py-0.5 text-[11px] font-semibold text-primary">
                      {e.passo > 0 ? <MousePointerClick className="size-3" aria-hidden="true" /> : <Sparkles className="size-3" aria-hidden="true" />}
                      {e.passo > 0 ? `Clique ${e.passo}` : "Ao abrir"}
                    </span>
                  ) : null}
                </button>
                <button type="button" disabled={i === 0} onClick={() => acoes.moverNaPilha(el.id, 1)} aria-label={`Trazer ${nome} um passo para a frente`} title="Um passo para a frente" className={botao}>
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
                <button type="button" disabled={i === pilha.length - 1} onClick={() => acoes.moverNaPilha(el.id, -1)} aria-label={`Enviar ${nome} um passo para trás`} title="Um passo para trás" className={botao}>
                  <ArrowDown className="size-4" aria-hidden="true" />
                </button>
                <button type="button" onClick={() => acoes.alternarOculto(el.id)} aria-pressed={!!el.oculto} aria-label={el.oculto ? `Mostrar ${nome}` : `Esconder ${nome}`} title={el.oculto ? "Mostrar" : "Esconder"} className={botao}>
                  {el.oculto ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {elementos.length > 1 ? (
        <p className="flex items-center gap-1.5 text-xs text-text-light [text-wrap:pretty]">
          <Layers className="size-3.5 shrink-0" aria-hidden="true" />O de cima da lista fica na frente. Escondidos não aparecem na apresentação.
        </p>
      ) : null}
    </Secao>
  );
}

/** A ordem em que os elementos entram (o "Painel de animação"). */
export function OrdemDasAnimacoes({ acoes, nomeDoAtleta }: { acoes: AcoesDosElementos; nomeDoAtleta: (id: string) => string | undefined }) {
  const { animados, entradas, moverEntrada } = acoes;
  const onSelecionar = acoes.selecionar;
  return (
    <Secao titulo="Ordem das animações" id="animacoes">
      {animados.length === 0 ? (
        <p className="rounded-[var(--radius)] bg-bg-inset/60 px-3 py-2.5 text-sm text-text-light [text-wrap:pretty]">Nenhum elemento animado neste slide. Selecione um e escolha o efeito na aba Animações.</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {animados.map((el, i) => {
            const e = entradas.porId.get(el.id);
            return (
              <li key={el.id} className={cn("flex min-h-10 items-center gap-2 rounded-[var(--radius-sm)] border px-2", acoes.sel?.id === el.id ? "border-primary bg-primary-subtle/40" : "border-border-subtle")}>
                <span className="w-16 shrink-0 text-[11px] font-semibold text-primary">{e && e.passo > 0 ? `Clique ${e.passo}` : "Ao abrir"}</span>
                <button type="button" onClick={() => onSelecionar(el.id)} className="min-w-0 flex-1 truncate text-left text-sm text-text hover:underline">
                  {nomeDoElemento(el, nomeDoAtleta)}
                </button>
                <button type="button" disabled={i === 0} onClick={() => moverEntrada(el.id, -1)} aria-label="Entra antes" className="flex size-8 items-center justify-center rounded text-text-light hover:bg-bg-inset hover:text-text disabled:opacity-30">
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
                <button type="button" disabled={i === animados.length - 1} onClick={() => moverEntrada(el.id, 1)} aria-label="Entra depois" className="flex size-8 items-center justify-center rounded text-text-light hover:bg-bg-inset hover:text-text disabled:opacity-30">
                  <ArrowDown className="size-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </Secao>
  );
}

/** O painel com todas as opções do elemento selecionado (o "Mais opções" da faixa). */
export function PropriedadesDoElemento({ acoes, atletas }: { acoes: AcoesDosElementos; atletas: AtletaDoc[] | null }) {
  const porId = useMemo(() => new Map((atletas ?? []).map((a) => [a.id, a])), [atletas]);
  const sel = acoes.sel;
  if (!sel) return null;
  return (
    <Propriedades
      key={sel.id}
      el={sel}
      atletas={atletas}
      nomeDoAtleta={(id) => porId.get(id)?.nome}
      enviando={acoes.enviando}
      numeroDoClique={acoes.entradas.porId.get(sel.id)?.passo ?? 0}
      onMudar={(campos) => acoes.mudar(sel.id, campos)}
      onTrocarImagem={() => acoes.pedirImagem("trocar")}
      onTrocarAnalise={() => acoes.setEscolhendoAnalise("trocar")}
      onEditarTabela={() => acoes.sel && acoes.editarTabela(acoes.sel.id)}
      onTrocarVideo={() => acoes.sel?.tipo === "video" && acoes.setPedindoVideo({ id: acoes.sel.id, url: acoes.sel.url })}
      onOrganizar={acoes.organizar}
      onDuplicar={acoes.duplicar}
      onExcluir={acoes.excluir}
      onFechar={() => undefined}
      semFechar
    />
  );
}

export function PainelPersonalizado({
  livre,
  atletas,
  selecionado,
  onSelecionar,
  onChange,
  camada,
}: {
  livre: LivreEditavel;
  atletas: AtletaDoc[] | null;
  selecionado: string | null;
  onSelecionar: (id: string | null) => void;
  onChange: (l: LivreEditavel) => void;
  /** Slide pronto: sem fundo próprio; no lugar, as partes do slide que dá para esconder. */
  camada?: ReactNode;
}) {
  const acoes = useAcoesDosElementos({ livre, selecionado, onSelecionar, onChange });
  const { fundo, sel, enviando, entradas, animados, mudar, pedirImagem, organizar } = acoes;
  const porId = useMemo(() => new Map((atletas ?? []).map((a) => [a.id, a])), [atletas]);
  const nomeDoAtleta = (id: string) => porId.get(id)?.nome;

  return (
    <div className="flex flex-col gap-5">
      {acoes.campoDeImagem}
      <div data-painel="ajuda" className="flex items-start gap-2 rounded-[var(--radius)] bg-bg-inset/60 px-3 py-2.5 text-xs text-text-light [text-wrap:pretty]">
        <MousePointerClick className="mt-px size-4 shrink-0 text-text-muted" aria-hidden="true" />
        Insira textos, imagens e blocos do portal pela aba Inserir. No slide: arraste para mover, puxe as alças para o tamanho e dê dois cliques num texto para escrever.
      </div>

      {acoes.escolhendoAnalise ? (
        <EscolherAnalise onCancelar={() => acoes.setEscolhendoAnalise(null)} onEscolher={acoes.escolherAnalise} />
      ) : sel ? (
        <Propriedades
          key={sel.id}
          el={sel}
          atletas={atletas}
          nomeDoAtleta={nomeDoAtleta}
          enviando={enviando}
          numeroDoClique={entradas.porId.get(sel.id)?.passo ?? 0}
          onMudar={(campos) => mudar(sel.id, campos)}
          onTrocarImagem={() => pedirImagem("trocar")}
          onTrocarAnalise={() => acoes.setEscolhendoAnalise("trocar")}
      onEditarTabela={() => acoes.sel && acoes.editarTabela(acoes.sel.id)}
      onTrocarVideo={() => acoes.sel?.tipo === "video" && acoes.setPedindoVideo({ id: acoes.sel.id, url: acoes.sel.url })}
          onOrganizar={organizar}
          onDuplicar={acoes.duplicar}
          onExcluir={acoes.excluir}
          onFechar={() => onSelecionar(null)}
        />
      ) : (
        <>
          {camada ?? (
          <Secao titulo="Fundo" id="fundo">
            <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Fundo">
              {(
                [
                  { v: "claro", nome: "Tema claro", amostra: "linear-gradient(135deg, #f2f5f9 60%, #9cc31f 60%, #9cc31f 66%, #f2f5f9 66%)" },
                  { v: "escuro", nome: "Tema escuro", amostra: "linear-gradient(135deg, #071b36 60%, #9cc31f 60%, #9cc31f 66%, #071b36 66%)" },
                  { v: "cor", nome: "Cor sólida", amostra: fundo.cor },
                  { v: "imagem", nome: "Imagem", amostra: "repeating-linear-gradient(45deg, #dfe6ee 0 8px, #eef2f6 8px 16px)" },
                ] as const
              ).map((f) => (
                <button
                  key={f.v}
                  type="button"
                  role="radio"
                  aria-checked={fundo.tipo === f.v}
                  onClick={() => (f.v === "imagem" && !fundo.imagemId ? pedirImagem("fundo") : acoes.mudarFundo({ tipo: f.v }))}
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    fundo.tipo === f.v ? "border-primary bg-primary-subtle text-text" : "border-border text-text-light hover:border-border-strong hover:text-text",
                  )}
                >
                  <span className="size-5 shrink-0 rounded-[4px] border border-border" style={{ background: f.amostra }} aria-hidden="true" />
                  {f.nome}
                </button>
              ))}
            </div>
            {fundo.tipo === "cor" ? <SeletorCor rotulo="Cor do fundo" valor={fundo.cor} onChange={(c) => c && acoes.mudarFundo({ cor: c })} permitePadrao={false} /> : null}
            {fundo.tipo === "imagem" ? (
              <div className="flex flex-col gap-2">
                <Button type="button" size="sm" variant="secondary" loading={enviando} onClick={() => pedirImagem("fundo")} className="self-start">
                  <ImagePlus className="size-4" aria-hidden="true" />
                  Trocar a imagem de fundo
                </Button>
                <label className="flex items-center justify-between gap-3 text-sm text-text">
                  Escurecer a imagem
                  <Switch ativo={fundo.escurecer} onChange={(v) => acoes.mudarFundo({ escurecer: v })} rotulo="Escurecer a imagem" />
                </label>
                <p className="-mt-1 text-xs text-text-light">Deixa os textos claros legíveis sobre qualquer foto.</p>
              </div>
            ) : null}
          </Secao>
          )}

          <PainelDeSelecao acoes={acoes} nomeDoAtleta={nomeDoAtleta} />

          {animados.length > 1 ? <OrdemDasAnimacoes acoes={acoes} nomeDoAtleta={nomeDoAtleta} /> : null}
        </>
      )}
    </div>
  );
}

function Propriedades({
  el,
  atletas,
  nomeDoAtleta,
  enviando,
  numeroDoClique,
  onMudar,
  onTrocarImagem,
  onTrocarAnalise,
  onEditarTabela,
  onTrocarVideo,
  onOrganizar,
  onDuplicar,
  onExcluir,
  onFechar,
  semFechar,
}: {
  el: ElementoSlide;
  atletas: AtletaDoc[] | null;
  nomeDoAtleta: (id: string) => string | undefined;
  enviando: boolean;
  numeroDoClique: number;
  onMudar: (campos: Partial<ElementoSlide>) => void;
  onTrocarImagem: () => void;
  onTrocarAnalise: () => void;
  onEditarTabela: () => void;
  onTrocarVideo: () => void;
  onOrganizar: (acao: "frente" | "tras" | "centroH" | "centroV") => void;
  onDuplicar: () => void;
  onExcluir: () => void;
  onFechar: () => void;
  /** No painel do elemento, o X do painel já fecha. */
  semFechar?: boolean;
}) {
  const Icone = ICONE[el.tipo];
  const botao = "flex size-9 items-center justify-center rounded-[var(--radius-sm)] text-text-light hover:bg-bg-inset hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
  const m = onMudar as (c: Record<string, unknown>) => void;
  const entrada = el.entrada ?? { efeito: "nenhum" as const, quando: "abrir" as const };
  const mudarEntrada = (campos: Partial<typeof entrada>) => {
    const nova = { ...entrada, ...campos };
    m({ entrada: nova.efeito === "nenhum" && nova.quando === "abrir" ? undefined : nova });
  };

  return (
    <section className="flex flex-col gap-4 rounded-[var(--radius)] border border-primary/30 bg-primary-subtle/20 p-3" aria-label="Elemento selecionado">
      <div className="flex items-center gap-2">
        <Icone className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <h3 className="min-w-0 flex-1 truncate text-sm font-bold text-text">{nomeDoElemento(el, nomeDoAtleta)}</h3>
        <button type="button" onClick={onDuplicar} title="Duplicar (Ctrl+D)" className={botao}>
          <Copy className="size-4" aria-hidden="true" />
          <span className="sr-only">Duplicar</span>
        </button>
        <button type="button" onClick={onExcluir} title="Excluir (Delete)" className={cn(botao, "hover:bg-danger/10 hover:text-danger")}>
          <Trash2 className="size-4" aria-hidden="true" />
          <span className="sr-only">Excluir</span>
        </button>
        {semFechar ? null : (
          <button type="button" onClick={onFechar} title="Pronto (Esc)" className={botao}>
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">Fechar</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Organizar">
        {(
          [
            { a: "frente", nome: "Para a frente", dica: "Trazer para a frente", I: BringToFront },
            { a: "tras", nome: "Para trás", dica: "Enviar para trás", I: SendToBack },
            { a: "centroH", nome: "Centro ↔", dica: "Centralizar na horizontal", I: AlignHorizontalJustifyCenter },
            { a: "centroV", nome: "Centro ↕", dica: "Centralizar na vertical", I: AlignVerticalJustifyCenter },
          ] as const
        ).map(({ a, nome, dica, I }) => (
          <button key={a} type="button" onClick={() => onOrganizar(a)} title={dica} aria-label={dica} className="flex min-h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-border bg-bg-card px-2.5 text-xs font-semibold text-text-light hover:border-border-strong hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <I className="size-4 shrink-0" aria-hidden="true" />
            {nome}
          </button>
        ))}
      </div>

      {el.tipo === "texto" ? (
        <>
          <Campo rotulo="Texto">
            <textarea
              rows={3}
              maxLength={600}
              value={el.texto}
              onChange={(e) => m({ texto: e.target.value })}
              className="w-full resize-y rounded-[var(--radius)] border border-border bg-bg px-3 py-2 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            <p className="mt-1 text-xs text-text-muted">
              No slide, selecione palavras e use <kbd className="font-sans font-semibold">Ctrl+B</kbd> ou os botões Negrito e Destaque. Aqui aparecem como **negrito** e ==destaque==.
            </p>
          </Campo>
          <Opcoes rotulo="Fonte" valor={el.fonte} opcoes={[{ v: "titulo", nome: "Fonte de título" }, { v: "texto", nome: "Fonte de texto" }]} onChange={(v) => m({ fonte: v })} />
          <Intervalo rotulo="Tamanho" valor={el.tamanho} min={12} max={320} sufixo=" px" onChange={(v) => m({ tamanho: v })} />
          <div className="flex flex-wrap items-center gap-1.5">
            <Alternar ativo={el.negrito} rotulo="Negrito" Icone={Bold} onChange={(v) => m({ negrito: v })} />
            <Alternar ativo={el.italico} rotulo="Itálico" Icone={Italic} onChange={(v) => m({ italico: v })} />
            <Alternar ativo={el.caixaAlta} rotulo="Tudo maiúsculo" Icone={Type} onChange={(v) => m({ caixaAlta: v })} />
            <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
            <Opcoes
              rotulo="Alinhar"
              valor={el.alinhar}
              opcoes={[
                { v: "esquerda", nome: "À esquerda", Icone: AlignLeft },
                { v: "centro", nome: "Centralizado", Icone: AlignCenter },
                { v: "direita", nome: "À direita", Icone: AlignRight },
              ]}
              onChange={(v) => m({ alinhar: v })}
            />
          </div>
          <Campo rotulo="Posição do texto na caixa">
            <Opcoes rotulo="Posição do texto na caixa" valor={el.vertical} opcoes={[{ v: "topo", nome: "Em cima" }, { v: "meio", nome: "No meio" }, { v: "base", nome: "Embaixo" }]} onChange={(v) => m({ vertical: v })} />
          </Campo>
          <SeletorCor rotulo="Cor do texto" valor={el.cor} onChange={(c) => m({ cor: c })} />
          <SeletorCor rotulo="Preenchimento (sem cor = transparente)" valor={el.fundo} onChange={(c) => m({ fundo: c })} />
        </>
      ) : null}

      {el.tipo === "lista" ? (
        <>
          <Campo rotulo={`Itens · um por linha (até ${MAX_ITENS_LISTA})`}>
            <textarea
              rows={Math.min(8, Math.max(3, el.itens.length + 1))}
              value={el.itens.join("\n")}
              onChange={(e) => m({ itens: e.target.value.split("\n").slice(0, MAX_ITENS_LISTA).map((x) => x.slice(0, 200)) })}
              onBlur={(e) => m({ itens: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, MAX_ITENS_LISTA) })}
              className="w-full resize-y rounded-[var(--radius)] border border-border bg-bg px-3 py-2 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            <p className="mt-1 text-xs text-text-muted">Para destacar uma palavra: **negrito** ou ==cor de destaque==.</p>
          </Campo>
          <Campo rotulo="Aparecer">
            <Opcoes
              rotulo="Aparecer"
              valor={el.itemAItem}
              opcoes={[
                { v: "clique", nome: "Um por clique" },
                { v: "sequencia", nome: "Em sequência" },
                { v: "nao", nome: "Tudo junto" },
              ]}
              onChange={(v) => m({ itemAItem: v })}
            />
          </Campo>
          <Campo rotulo="Marcador">
            <Opcoes
              rotulo="Marcador"
              valor={el.marcador}
              opcoes={[
                { v: "numero", nome: "1 2 3" },
                { v: "bolinha", nome: "●" },
                { v: "check", nome: "✓" },
                { v: "seta", nome: "→" },
                { v: "nenhum", nome: "Nada" },
              ]}
              onChange={(v) => m({ marcador: v })}
            />
          </Campo>
          <Intervalo rotulo="Tamanho do texto" valor={el.tamanho} min={16} max={120} sufixo=" px" onChange={(v) => m({ tamanho: v })} />
          <label className="flex items-center justify-between gap-3 text-sm text-text">
            Linha entre os itens
            <Switch ativo={el.separador} onChange={(v) => m({ separador: v })} rotulo="Linha entre os itens" />
          </label>
          <SeletorCor rotulo="Cor do texto" valor={el.cor} onChange={(c) => m({ cor: c })} />
          {el.marcador !== "nenhum" ? <SeletorCor rotulo="Cor do marcador" valor={el.corMarcador} onChange={(c) => m({ corMarcador: c })} /> : null}
        </>
      ) : null}

      {el.tipo === "imagem" ? (
        <>
          <Button type="button" size="sm" variant="secondary" loading={enviando} onClick={onTrocarImagem} className="self-start">
            <ImagePlus className="size-4" aria-hidden="true" />
            {el.imagemId ? "Trocar a imagem" : "Escolher a imagem"}
          </Button>
          <Campo rotulo="Encaixe">
            <Opcoes rotulo="Encaixe" valor={el.ajuste} opcoes={[{ v: "cobrir", nome: "Preencher a caixa" }, { v: "conter", nome: "Imagem inteira" }]} onChange={(v) => m({ ajuste: v })} />
          </Campo>
          {el.ajuste === "cobrir" ? (
            <Campo rotulo="Cantos">
              <Opcoes
                rotulo="Cantos"
                valor={el.raio >= 9999 ? "circulo" : el.raio > 0 ? "arredondado" : "reto"}
                opcoes={[
                  { v: "reto", nome: "Retos" },
                  { v: "arredondado", nome: "Arredondados" },
                  { v: "circulo", nome: "Redondo" },
                ]}
                onChange={(v) => m({ raio: v === "reto" ? 0 : v === "circulo" ? 9999 : 24 })}
              />
            </Campo>
          ) : null}
          <p className="-mt-2 text-xs text-text-light">Pelos cantos, a imagem mantém a forma. Segure Shift para esticar.</p>
        </>
      ) : null}

      {el.tipo === "forma" ? (
        <>
          <Opcoes
            rotulo="Forma"
            valor={el.forma}
            opcoes={[
              { v: "retangulo", nome: "Retângulo", Icone: Square },
              { v: "circulo", nome: "Círculo", Icone: Circle },
              { v: "linha", nome: "Linha", Icone: Minus },
            ]}
            onChange={(v) => m({ forma: v, ...(v === "linha" && el.a > 40 ? { a: 12 } : {}) })}
          />
          <SeletorCor rotulo="Cor" valor={el.cor} onChange={(c) => c && m({ cor: c })} permitePadrao={false} />
          <Intervalo rotulo="Opacidade" valor={Math.round(el.opacidade * 100)} min={10} max={100} passo={5} sufixo="%" onChange={(v) => m({ opacidade: v / 100 })} />
          {el.forma === "retangulo" ? <Intervalo rotulo="Arredondar cantos" valor={Math.min(el.raio, 200)} min={0} max={200} sufixo=" px" onChange={(v) => m({ raio: v })} /> : null}
        </>
      ) : null}

      {el.tipo === "atleta" ? (
        <>
          <Campo rotulo="Atleta">
            {el.atletaId ? (
              <div className="flex min-h-10 items-center gap-2 rounded-[var(--radius)] border border-border bg-bg-card px-3">
                <UserRound className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text">{nomeDoAtleta(el.atletaId) ?? "Atleta"}</span>
                <button type="button" onClick={() => m({ atletaId: null })} className="text-xs font-semibold text-text-light hover:text-text">
                  Trocar
                </button>
              </div>
            ) : (
              <BuscaDeAtleta atletas={atletas} excluir={new Set()} rotulo="Buscar atleta pelo nome" onEscolher={(a) => m({ atletaId: a.id })} />
            )}
          </Campo>
          <Campo rotulo="Mostrar">
            <Select value={el.dado} onChange={(e) => m({ dado: e.target.value })} aria-label="Dado do atleta">
              <option value="pontos">Pontos</option>
              <option value="treinos">Treinos</option>
              <option value="km">Km</option>
              <option value="posicao">Posição no ranking</option>
              <option value="nenhum">Só nome e foto</option>
            </Select>
          </Campo>
          {el.dado !== "nenhum" ? <Opcoes rotulo="Período" valor={el.periodo} opcoes={PERIODOS} onChange={(v) => m({ periodo: v })} /> : null}
          <Campo rotulo="Visual">
            <Opcoes rotulo="Visual" valor={el.visual} opcoes={[{ v: "cartao", nome: "Cartão" }, { v: "circulo", nome: "Foto redonda" }]} onChange={(v) => m({ visual: v })} />
          </Campo>
          <TextField label="Linha extra (opcional)" value={el.legenda} maxLength={60} placeholder="Ex.: Atleta do mês" onChange={(e) => m({ legenda: e.target.value })} />
        </>
      ) : null}

      {el.tipo === "numero" ? (
        <>
          <Campo rotulo="Número">
            <Select value={el.dado} onChange={(e) => m({ dado: e.target.value })} aria-label="Número">
              <option value="km">Km rodados</option>
              <option value="treinos">Treinos</option>
              <option value="pontos">Pontos</option>
              <option value="atletas">Atletas treinando</option>
            </Select>
          </Campo>
          <Opcoes rotulo="Equipe" valor={el.equipe} opcoes={EQUIPES} onChange={(v) => m({ equipe: v })} />
          <Opcoes rotulo="Período" valor={el.periodo} opcoes={PERIODOS} onChange={(v) => m({ periodo: v })} />
          <TextField label="Texto embaixo" value={el.rotulo} maxLength={80} placeholder={rotuloDoNumero(el.dado, el.equipe)} onChange={(e) => m({ rotulo: e.target.value })} />
          <SeletorCor rotulo="Cor do número" valor={el.cor} onChange={(c) => m({ cor: c })} />
        </>
      ) : null}

      {el.tipo === "ranking" ? (
        <>
          <Opcoes rotulo="Equipe" valor={el.equipe} opcoes={EQUIPES} onChange={(v) => m({ equipe: v })} />
          <Campo rotulo="Ordenar por">
            <Opcoes rotulo="Ordenar por" valor={el.criterio} opcoes={[{ v: "pontos", nome: "Pontos" }, { v: "treinos", nome: "Treinos" }, { v: "km", nome: "Km" }]} onChange={(v) => m({ criterio: v })} />
          </Campo>
          <Opcoes rotulo="Período" valor={el.periodo} opcoes={PERIODOS} onChange={(v) => m({ periodo: v })} />
          <Intervalo rotulo="Quantos aparecem" valor={el.quantos} min={1} max={10} onChange={(v) => m({ quantos: v })} />
          <label className="flex items-center justify-between gap-3 text-sm text-text">
            Fotos
            <Switch ativo={el.fotos} onChange={(v) => m({ fotos: v })} rotulo="Mostrar fotos" />
          </label>
        </>
      ) : null}

      {el.tipo === "fotos" ? (
        <>
          <Campo rotulo={`Atletas · ${el.atletaIds.length} de ${MAX_FOTOS_GRUPO}`}>
            {el.atletaIds.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {el.atletaIds.map((id) => (
                  <li key={id} className="inline-flex min-h-8 items-center gap-1 rounded-full border border-border bg-bg-card pl-3 pr-1 text-xs font-semibold text-text">
                    {nomeDoAtleta(id) ?? "Atleta"}
                    <button type="button" onClick={() => m({ atletaIds: el.atletaIds.filter((x) => x !== id) })} aria-label={`Tirar ${nomeDoAtleta(id) ?? "atleta"}`} className="flex size-6 items-center justify-center rounded-full text-text-muted hover:bg-danger/10 hover:text-danger">
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {el.atletaIds.length < MAX_FOTOS_GRUPO ? <BuscaDeAtleta atletas={atletas} excluir={new Set(el.atletaIds)} rotulo="Buscar atleta para incluir" onEscolher={(a) => m({ atletaIds: [...el.atletaIds, a.id] })} /> : null}
          </Campo>
          <Opcoes rotulo="Formato das fotos" valor={el.forma} opcoes={[{ v: "circulo", nome: "Redondas" }, { v: "quadrado", nome: "Quadradas" }]} onChange={(v) => m({ forma: v })} />
          <label className="flex items-center justify-between gap-3 text-sm text-text">
            Nomes
            <Switch ativo={el.nomes} onChange={(v) => m({ nomes: v })} rotulo="Mostrar nomes" />
          </label>
        </>
      ) : null}

      {el.tipo === "analise" ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={onTrocarAnalise}>
              <ChartColumnBig className="size-4" aria-hidden="true" />
              Trocar a análise
            </Button>
            <a href={`/gestao/analises${el.consulta === "?" ? "" : el.consulta}`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 px-1 text-sm font-semibold text-primary hover:underline">
              <ExternalLink className="size-4" aria-hidden="true" />
              Abrir em Análises
            </a>
          </div>
          <TextField label="Título" value={el.titulo} maxLength={120} placeholder={el.nome || "Título automático da análise"} onChange={(e) => m({ titulo: e.target.value })} />
          <label className="flex items-center justify-between gap-3 text-sm text-text">
            Mostrar título e período
            <Switch ativo={el.mostrarTitulo} onChange={(v) => m({ mostrarTitulo: v })} rotulo="Mostrar título e período" />
          </label>
          <Campo rotulo="Visual">
            <Opcoes rotulo="Visual" valor={el.visual} opcoes={[{ v: "barras", nome: "Gráfico" }, { v: "tabela", nome: "Tabela" }]} onChange={(v) => m({ visual: v })} />
          </Campo>
          <Intervalo rotulo="Linhas mostradas" valor={el.linhas} min={1} max={20} onChange={(v) => m({ linhas: v })} />
          <p className="-mt-2 text-xs text-text-light">Análises por mês ou dia da semana aparecem inteiras. Para mudar a medida, o período ou os filtros, ajuste em Análises e troque aqui.</p>
          <SeletorCor rotulo="Cor das barras" valor={el.cor} onChange={(c) => m({ cor: c })} />
        </>
      ) : null}

      {el.tipo === "video" ? (
        <>
          <div className="flex flex-col gap-1.5 rounded-[var(--radius)] border border-border bg-bg px-3 py-2.5">
            <p className="text-xs font-semibold text-text-light">{NOME_DA_FONTE[el.fonte]}</p>
            <p className="truncate text-sm font-medium text-text" title={el.url}>
              {el.titulo || el.url || "Sem link"}
            </p>
            <Button type="button" size="sm" variant="secondary" onClick={onTrocarVideo} className="self-start">
              <Link2 className="size-4" aria-hidden="true" />
              Trocar o vídeo
            </Button>
          </div>
          <Switch ativo={el.autoplay} onChange={(v) => m({ autoplay: v })} rotulo="Começar a tocar quando o slide aparecer" />
          <Switch ativo={el.mudo} onChange={(v) => m({ mudo: v })} rotulo="Começar sem som" />
          {el.autoplay && !el.mudo ? <p className="-mt-2 text-xs text-text-light">Alguns navegadores só deixam tocar sozinho sem som; se não tocar, clique no play.</p> : null}
          {el.fonte !== "drive" ? <Intervalo rotulo="Começar em" valor={el.inicio} min={0} max={3600} sufixo=" s" onChange={(v) => m({ inicio: v })} /> : null}
          <Intervalo rotulo="Cantos arredondados" valor={el.raio} min={0} max={80} sufixo=" px" onChange={(v) => m({ raio: v })} />
        </>
      ) : null}

      {el.tipo === "tabela" ? (
        <>
          <Button type="button" size="sm" variant="secondary" onClick={onEditarTabela} className="self-start">
            <Table2 className="size-4" aria-hidden="true" />
            Editar os dados
          </Button>
          <Campo rotulo="Visual">
            <Opcoes rotulo="Visual" valor={el.visual} opcoes={[{ v: "cartoes", nome: "Cartões" }, { v: "linhas", nome: "Linhas finas" }]} onChange={(v) => m({ visual: v })} />
          </Campo>
          {el.grupos.length > 1 ? (
            <Campo rotulo="Grupos">
              <Opcoes rotulo="Grupos" valor={el.disposicao} opcoes={[{ v: "lado", nome: "Lado a lado" }, { v: "abaixo", nome: "Um embaixo do outro" }]} onChange={(v) => m({ disposicao: v })} />
            </Campo>
          ) : null}
          <Intervalo rotulo="Tamanho da letra" valor={el.tamanho} min={10} max={80} sufixo=" px" onChange={(v) => m({ tamanho: v })} />
          <p className="-mt-2 text-xs text-text-light">Se as linhas não couberem na caixa, a letra diminui sozinha.</p>
          <SeletorCor rotulo="Cor das datas e dos títulos" valor={el.cor} onChange={(c) => m({ cor: c })} />
        </>
      ) : null}

      <div className="flex flex-col gap-2 border-t border-border-subtle pt-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-text-light">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Animação{temEntrada(el) && numeroDoClique > 0 ? ` · clique ${numeroDoClique}` : ""}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Select value={entrada.efeito} onChange={(e) => mudarEntrada({ efeito: e.target.value as typeof entrada.efeito })} aria-label="Efeito de entrada">
            {EFEITOS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </Select>
          <Select value={entrada.quando} onChange={(e) => mudarEntrada({ quando: e.target.value as typeof entrada.quando })} aria-label="Quando entra">
            {QUANDO.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nome}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </section>
  );
}
