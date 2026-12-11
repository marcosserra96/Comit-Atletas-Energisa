"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, MonitorUp, Smartphone, X, ZoomIn, ZoomOut } from "lucide-react";
import { useControleRemoto } from "@/components/reuniao/useControleRemoto";
import { PainelControleRemoto } from "@/components/reuniao/PainelControleRemoto";
import { cn } from "@/lib/cn";
import { SLIDE_A, SLIDE_L } from "@/components/reuniao/SlidesReuniao";
import type { TransicaoSlide } from "@/lib/reuniaoResultados";
import { useTelaAcesa } from "@/lib/useTelaAcesa";
import { abrirJanelaNaTela, aoMudarTelas, permissaoDasTelas, telaCheiaEm, telaDoProjetor, telaEstendida, type TelaDetalhada } from "@/lib/telaEstendida";
import { arrastarZoom, fatorDaRoda, PASSO_DO_ZOOM, semZoom, transformDoZoom, ZOOM_MAXIMO, zoomNoPonto, type Zoom } from "@/lib/zoomDoSlide";

/** Mostra um slide 1920×1080 escalado para a largura do contêiner. */
/**
 * Slide inteiro dentro da caixa, como no PowerPoint: cabe na largura e na
 * altura disponíveis (a caixa precisa ter altura; no celular, use aspect-video).
 */
export function SlideAjustado({ children, className }: { children: ReactNode; className?: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ l: 0, a: 0 });
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setTam({ l: el.clientWidth, a: el.clientHeight });
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const escala = Math.min(tam.l / SLIDE_L, tam.a / SLIDE_A);
  return (
    <div ref={caixa} className={cn("relative flex items-center justify-center overflow-hidden", className)}>
      {escala > 0 ? (
        <div className="relative overflow-hidden rounded-[var(--radius-lg)] border border-border shadow-[var(--shadow-elevated)]" style={{ width: SLIDE_L * escala, height: SLIDE_A * escala }}>
          <div style={{ width: SLIDE_L, height: SLIDE_A, transform: `scale(${escala})`, transformOrigin: "top left", position: "absolute", left: 0, top: 0 }}>{children}</div>
        </div>
      ) : null}
    </div>
  );
}

export function SlideEscalado({ children, className }: { children: ReactNode; className?: string }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setEscala(el.clientWidth / SLIDE_L);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={caixa} className={cn("relative w-full overflow-hidden", className)} style={{ aspectRatio: `${SLIDE_L} / ${SLIDE_A}` }}>
      {escala > 0 ? (
        <div style={{ width: SLIDE_L, height: SLIDE_A, transform: `scale(${escala})`, transformOrigin: "top left", position: "absolute", left: 0, top: 0 }}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

const SEM_ZOOM = semZoom(SLIDE_L, SLIDE_A);

/**
 * Gestos de zoom num elemento: Ctrl + roda (ou a pinça do trackpad), pinça
 * com dois dedos e, com zoom, arrastar para mover. As posições são medidas
 * na caixa do slide (`palco`). `arrastou` diz se o último toque foi gesto
 * (para o clique não passar o slide).
 */
function useGestosDeZoom(alvo: React.RefObject<HTMLElement | null>, palco: React.RefObject<HTMLElement | null>, zoom: Zoom, setZoom: (z: Zoom | ((z: Zoom) => Zoom)) => void, chave: unknown) {
  const arrastouRef = useRef(false);
  const [arrastando, setArrastando] = useState(false);
  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  });
  useEffect(() => {
    const el = alvo.current;
    if (!el) return;
    const fracao = (cx: number, cy: number) => {
      const r = palco.current?.getBoundingClientRect();
      if (!r || !r.width) return { fx: 0.5, fy: 0.5, r: null };
      return { fx: Math.min(1, Math.max(0, (cx - r.left) / r.width)), fy: Math.min(1, Math.max(0, (cy - r.top) / r.height)), r };
    };
    const roda = (e: WheelEvent) => {
      // Sem Ctrl, a roda fica para o navegador (e para a retrospectiva).
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const { fx, fy } = fracao(e.clientX, e.clientY);
      setZoom((z) => zoomNoPonto(z, z.escala * fatorDaRoda(e.deltaY, e.deltaMode), fx, fy, SLIDE_L, SLIDE_A));
    };
    // Arrastar com o mouse (só com zoom).
    let inicio: { x: number; y: number; z: Zoom } | null = null;
    const desce = (e: PointerEvent) => {
      if (e.pointerType === "touch" || e.button !== 0 || zoomRef.current.escala === 1) return;
      if ((e.target as HTMLElement).closest("button, a, input, textarea")) return;
      inicio = { x: e.clientX, y: e.clientY, z: zoomRef.current };
      arrastouRef.current = false;
    };
    const move = (e: PointerEvent) => {
      if (!inicio) return;
      const r = palco.current?.getBoundingClientRect();
      if (!r?.width) return;
      const dx = e.clientX - inicio.x;
      const dy = e.clientY - inicio.y;
      if (!arrastouRef.current && Math.hypot(dx, dy) < 4) return;
      if (!arrastouRef.current) setArrastando(true);
      arrastouRef.current = true;
      setZoom(arrastarZoom(inicio.z, dx / r.width, dy / r.height, SLIDE_L, SLIDE_A));
    };
    const sobe = () => {
      inicio = null;
      setArrastando(false);
    };
    // Dedos: um arrasta (com zoom), dois fazem pinça.
    let toques: { d: number; z: Zoom; fx: number; fy: number; x: number; y: number } | null = null;
    const toqueComeca = (e: TouchEvent) => {
      arrastouRef.current = false;
      const [a, b] = [e.touches[0], e.touches[1]];
      if (b) {
        const { fx, fy } = fracao((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        toques = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: zoomRef.current, fx, fy, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
      } else if (zoomRef.current.escala > 1) toques = { d: 0, z: zoomRef.current, fx: 0, fy: 0, x: a.clientX, y: a.clientY };
      else toques = null;
    };
    const toqueMove = (e: TouchEvent) => {
      if (!toques) return;
      const r = palco.current?.getBoundingClientRect();
      if (!r?.width) return;
      e.preventDefault();
      arrastouRef.current = true;
      const [a, b] = [e.touches[0], e.touches[1]];
      if (b && toques.d > 0) {
        const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const mx = (a.clientX + b.clientX) / 2;
        const my = (a.clientY + b.clientY) / 2;
        const z = zoomNoPonto(toques.z, toques.z.escala * (d / toques.d), toques.fx, toques.fy, SLIDE_L, SLIDE_A);
        setZoom(arrastarZoom(z, (mx - toques.x) / r.width, (my - toques.y) / r.height, SLIDE_L, SLIDE_A));
      } else if (!b && toques.d === 0) {
        setZoom(arrastarZoom(toques.z, (a.clientX - toques.x) / r.width, (a.clientY - toques.y) / r.height, SLIDE_L, SLIDE_A));
      }
    };
    const toqueAcaba = (e: TouchEvent) => {
      if (e.touches.length === 0) toques = null;
      else toqueComeca(e);
    };
    el.addEventListener("wheel", roda, { passive: false });
    el.addEventListener("pointerdown", desce);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", sobe);
    el.addEventListener("touchstart", toqueComeca, { passive: true });
    el.addEventListener("touchmove", toqueMove, { passive: false });
    el.addEventListener("touchend", toqueAcaba);
    return () => {
      el.removeEventListener("wheel", roda);
      el.removeEventListener("pointerdown", desce);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", sobe);
      el.removeEventListener("touchstart", toqueComeca);
      el.removeEventListener("touchmove", toqueMove);
      el.removeEventListener("touchend", toqueAcaba);
    };
  }, [alvo, palco, setZoom, chave]);
  return { arrastouRef, arrastando };
}

/** O slide com o zoom aplicado (a troca de zoom anima; arrastando, acompanha a mão). */
function ComZoom({ zoom, arrastando, children }: { zoom: Zoom; arrastando: boolean; children: ReactNode }) {
  return (
    <div style={{ position: "absolute", inset: 0, transform: transformDoZoom(zoom, SLIDE_L, SLIDE_A), transformOrigin: "0 0", transition: arrastando ? "none" : "transform 220ms ease-out", willChange: zoom.escala > 1 ? "transform" : undefined }}>
      {children}
    </div>
  );
}

export interface AcaoDoSlide {
  rotulo: string;
  executar: () => void;
  desabilitado?: boolean;
}

/** Slide 1920×1080 encaixado numa área (mantém a proporção). */
function SlideNaArea({ largura, altura, children }: { largura: number; altura: number; children: ReactNode }) {
  const escala = Math.min(largura / SLIDE_L, altura / SLIDE_A);
  return (
    <div style={{ width: SLIDE_L * escala, height: SLIDE_A * escala, position: "relative", overflow: "hidden" }}>
      <div style={{ width: SLIDE_L, height: SLIDE_A, transform: `scale(${escala})`, transformOrigin: "top left" }}>{children}</div>
    </div>
  );
}

/** Copia estilos e fontes da página para a janela do telão (o React desenha lá por portal). */
function prepararJanelaDoTelao(janela: Window) {
  const d = janela.document;
  d.title = "Telão · Reunião de resultados";
  d.head.innerHTML = "";
  document.querySelectorAll('link[rel="stylesheet"], style').forEach((n) => d.head.appendChild(n.cloneNode(true)));
  d.body.innerHTML = "";
  d.body.style.cssText = "margin:0;background:#000;overflow:hidden;";
  const alvo = d.createElement("div");
  d.body.appendChild(alvo);
  return alvo;
}

function formatarTempo(ms: number) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}

/** O que a plateia vê na janela do telão. */
function Telao({ janela, children }: { janela: Window; children: ReactNode }) {
  const [tamanho, setTamanho] = useState({ l: janela.innerWidth, a: janela.innerHeight });
  const [cheia, setCheia] = useState(false);
  useEffect(() => {
    const medir = () => setTamanho({ l: janela.innerWidth, a: janela.innerHeight });
    const fs = () => setCheia(!!janela.document.fullscreenElement);
    janela.addEventListener("resize", medir);
    janela.document.addEventListener("fullscreenchange", fs);
    return () => {
      janela.removeEventListener("resize", medir);
      janela.document.removeEventListener("fullscreenchange", fs);
    };
  }, [janela]);
  return (
    <div
      style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#000", cursor: cheia ? "none" : "default" }}
      onDoubleClick={() => void janela.document.documentElement.requestFullscreen?.().catch(() => undefined)}
    >
      <SlideNaArea largura={tamanho.l} altura={tamanho.a}>
        {children}
      </SlideNaArea>
      {cheia ? null : (
        <button
          type="button"
          onClick={() => void janela.document.documentElement.requestFullscreen?.().catch(() => undefined)}
          style={{ position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", padding: "12px 22px", borderRadius: 999, border: "none", background: "rgba(255,255,255,.92)", color: "#0b2c5f", font: "700 15px system-ui, sans-serif", cursor: "pointer", boxShadow: "0 8px 24px rgba(0,0,0,.35)" }}
        >
          Arraste esta janela para o projetor e clique aqui para tela cheia
        </button>
      )}
    </div>
  );
}

/** Duração da troca de slide (velocidade normal). O slide que sai fica embaixo durante ela. */
const TRANSICAO_MS = 620;

/** Durações das animações (globals.css) para a velocidade escolhida: 1 = normal. */
function duracoes(fator: number): CSSProperties {
  const ms = (n: number) => `${Math.round(n * fator)}ms`;
  return {
    "--t-entra": ms(650),
    "--t-d2": ms(120),
    "--t-d3": ms(240),
    "--t-d4": ms(360),
    "--t-d5": ms(480),
    "--t-d6": ms(600),
    "--t-podio": ms(750),
    "--t-podio-texto": ms(500),
    "--t-podio-atraso": ms(250),
    "--t-transicao": ms(TRANSICAO_MS),
    "--t-traco": ms(1200),
    "--t-vira": ms(900),
  } as CSSProperties;
}

/**
 * Apresentação. Sozinha: tela cheia no próprio navegador. Com "Tela do
 * apresentador": os slides vão para uma segunda janela (o telão) e esta tela
 * mostra o slide atual, o próximo, o tempo e as anotações.
 */
export function Apresentador({
  total,
  inicial,
  renderSlide,
  onFechar,
  rotulo,
  nota,
  onNota,
  acao,
  passos,
  transicao = "esmaecer",
  velocidade = 1,
  secao,
  minutosPlanejados = 0,
}: {
  total: number;
  inicial: number;
  /**
   * `passo`: cliques já dados no slide (pódio revelado aos poucos); `aoVivo`: anima a entrada;
   * `saindo`: o slide que está saindo na transição (parado, sem animar de novo).
   */
  renderSlide: (indice: number, opcoes?: { passo?: number; aoVivo?: boolean; saindo?: boolean }) => ReactNode;
  onFechar: () => void;
  rotulo?: (indice: number) => string;
  nota?: (indice: number) => string;
  onNota?: (indice: number, texto: string) => void;
  /** Botão extra para o slide atual (ex.: "Sortear"). */
  acao?: (indice: number) => AcaoDoSlide | null;
  /** Cliques que o slide tem antes de passar ao próximo. */
  passos?: (indice: number) => number;
  transicao?: TransicaoSlide;
  /** Multiplica a duração das animações (1 = normal). */
  velocidade?: number;
  /** Seção do roteiro do slide e os minutos planejados para ela. */
  secao?: (indice: number) => { id: string; nome: string; minutos?: number } | null;
  /** Soma dos minutos planejados de todo o roteiro (0 = sem plano). */
  minutosPlanejados?: number;
}) {
  const raiz = useRef<HTMLDivElement>(null);
  // Zoom no slide (Ctrl + roda, pinça, + e −): a plateia vê o mesmo; trocar de slide volta ao normal.
  const [zoom, setZoom] = useState<Zoom>(SEM_ZOOM);
  const alvoZoom = useRef<HTMLDivElement>(null);
  const palcoZoom = useRef<HTMLDivElement>(null);
  const [pos, setPosEstado] = useState({ indice: Math.min(inicial, Math.max(0, total - 1)), passo: 0 });
  const { indice, passo } = pos;
  const posRef = useRef(pos);
  const secaoRef = useRef(secao);
  useEffect(() => {
    secaoRef.current = secao;
  });
  // Quando a seção muda, o relógio "nesta parte" recomeça.
  const [parte, setParte] = useState(() => ({ id: secao?.(pos.indice)?.id ?? "", em: Date.now() }));
  // O slide que sai fica embaixo do novo enquanto a transição acontece (empurrar, faixa, aproximar).
  const [saindo, setSaindo] = useState<{ indice: number; passo: number; vez: number } | null>(null);
  // O conteúdo do slide novo espera ele chegar (fica com o slide até a próxima troca, para não pular).
  const [atrasoEntrada, setAtrasoEntrada] = useState<{ indice: number; ms: number } | null>(null);
  const fimDaSaida = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transicaoRef = useRef({ transicao, velocidade });
  useEffect(() => {
    transicaoRef.current = { transicao, velocidade };
  });
  const setPos = useCallback((prox: { indice: number; passo: number }) => {
    const antes = posRef.current;
    const idAntes = secaoRef.current?.(antes.indice)?.id ?? "";
    const idDepois = secaoRef.current?.(prox.indice)?.id ?? "";
    posRef.current = prox;
    const { transicao: t, velocidade: v } = transicaoRef.current;
    if (prox.indice !== antes.indice && t !== "nenhuma" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setSaindo({ indice: antes.indice, passo: antes.passo, vez: Date.now() });
      // Esmaecer e Aproximar mostram o novo na segunda metade; Deslizar e Faixa, quando ele assenta.
      setAtrasoEntrada({ indice: prox.indice, ms: Math.round(TRANSICAO_MS * v * (t === "esmaecer" || t === "zoom" ? 0.5 : 0.6)) });
      if (fimDaSaida.current) clearTimeout(fimDaSaida.current);
      fimDaSaida.current = setTimeout(() => setSaindo(null), TRANSICAO_MS * v + 80);
    }
    setPosEstado(prox);
    if (prox.indice !== antes.indice) setZoom(SEM_ZOOM);
    if (idAntes !== idDepois) setParte({ id: idDepois, em: Date.now() });
  }, []);
  useEffect(() => () => {
    if (fimDaSaida.current) clearTimeout(fimDaSaida.current);
  }, []);
  const passosRef = useRef(passos);
  useEffect(() => {
    passosRef.current = passos;
  });
  const totalPassos = passos?.(indice) ?? 0;
  const noInicio = indice === 0 && passo === 0;
  const noFim = indice >= total - 1 && passo >= totalPassos;
  const [escala, setEscala] = useState(1);
  const [controles, setControles] = useState(true);
  const [cheia, setCheia] = useState(false);
  const [telao, setTelao] = useState<{ janela: Window; alvo: HTMLElement } | null>(null);
  // Apresentando: o computador não pode suspender nem apagar a tela (nem a do telão).
  useTelaAcesa(true, telao?.janela);
  const { arrastouRef, arrastando } = useGestosDeZoom(telao ? alvoZoom : raiz, palcoZoom, zoom, setZoom, !!telao);
  const aproximar = useCallback((fator: number) => setZoom((z) => zoomNoPonto(z, z.escala * fator, 0.5, 0.5, SLIDE_L, SLIDE_A)), []);
  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  });
  const [inicio, setInicio] = useState(() => Date.now());
  const [agora, setAgora] = useState(() => Date.now());
  const toque = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const acaoAtual = acao?.(indice) ?? null;
  const acaoRef = useRef(acaoAtual);
  useEffect(() => {
    acaoRef.current = acaoAtual;
  });

  // Avançar revela o próximo passo do slide (se houver) antes de trocar; voltar desfaz.
  const ir = useCallback(
    (delta: number) => {
      const { indice: i, passo: p } = posRef.current;
      const de = (n: number) => passosRef.current?.(n) ?? 0;
      let prox = { indice: i, passo: p };
      if (delta > 0) prox = p < de(i) ? { indice: i, passo: p + 1 } : i < total - 1 ? { indice: i + 1, passo: 0 } : prox;
      else prox = p > 0 ? { indice: i, passo: p - 1 } : i > 0 ? { indice: i - 1, passo: de(i - 1) } : prox;
      if (prox.indice !== i || prox.passo !== p) setPos(prox);
    },
    [total, setPos],
  );

  const mostrarControles = useCallback(() => {
    setControles(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setControles(false), 2500);
  }, []);

  useEffect(() => {
    const medir = () => setEscala(Math.min(window.innerWidth / SLIDE_L, window.innerHeight / SLIDE_A));
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);

  // Relógio da tela do apresentador.
  useEffect(() => {
    if (!telao) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [telao]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.tagName === "TEXTAREA" || alvo.tagName === "INPUT")) return;
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) {
        e.preventDefault();
        ir(1);
      } else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) {
        e.preventDefault();
        ir(-1);
      } else if (e.key === "Home") setPos({ indice: 0, passo: 0 });
      else if (e.key === "End") setPos({ indice: total - 1, passo: passosRef.current?.(total - 1) ?? 0 });
      else if ((e.key === "s" || e.key === "S") && acaoRef.current && !acaoRef.current.desabilitado) acaoRef.current.executar();
      else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        aproximar(PASSO_DO_ZOOM);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        aproximar(1 / PASSO_DO_ZOOM);
      } else if (e.key === "0" && zoomRef.current.escala > 1) setZoom(SEM_ZOOM);
      // Com zoom, o Esc primeiro volta ao slide inteiro.
      else if (e.key === "Escape" && zoomRef.current.escala > 1) setZoom(SEM_ZOOM);
      else if (e.key === "Escape" && !document.fullscreenElement) onFechar();
    };
    const fs = () => setCheia(!!document.fullscreenElement);
    window.addEventListener("keydown", tecla);
    telao?.janela.addEventListener("keydown", tecla);
    document.addEventListener("fullscreenchange", fs);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      telao?.janela.removeEventListener("keydown", tecla);
      document.removeEventListener("fullscreenchange", fs);
      document.body.style.overflow = "";
      if (timer.current) clearTimeout(timer.current);
    };
  }, [ir, onFechar, total, telao, setPos, aproximar]);

  const abrirTelaoRef = useRef<(destino?: { projetor: TelaDetalhada; atual: TelaDetalhada } | null) => Promise<boolean>>(async () => false);
  // Abre já em tela cheia quando o navegador permite. Com um segundo monitor (modo estender)
  // e a permissão já dada, faz como o PowerPoint: slides no projetor, apresentador aqui.
  useEffect(() => {
    let vivo = true;
    void (async () => {
      if (telaEstendida() && (await permissaoDasTelas()) === "granted") {
        const destino = await telaDoProjetor();
        if (!vivo) return;
        if (destino && (await abrirTelaoRef.current(destino))) return;
      }
      if (vivo) raiz.current?.requestFullscreen?.().catch(() => undefined);
    })();
    timer.current = setTimeout(() => setControles(false), 2500);
    return () => {
      vivo = false;
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  // Monitor ligado/desligado durante a apresentação: o botão muda de nome.
  const [doisMonitores, setDoisMonitores] = useState(false);
  const [avisoTelao, setAvisoTelao] = useState("");
  useEffect(() => {
    const ver = () => setDoisMonitores(telaEstendida());
    ver();
    return aoMudarTelas(ver);
  }, []);
  useEffect(() => {
    if (!avisoTelao) return;
    const t = setTimeout(() => setAvisoTelao(""), 6000);
    return () => clearTimeout(t);
  }, [avisoTelao]);

  // Fechou a apresentação: fecha o telão junto. Fecharam o telão: volta ao modo simples.
  useEffect(() => {
    if (!telao) return;
    const fechou = () => setTelao(null);
    telao.janela.addEventListener("pagehide", fechou);
    const vigia = setInterval(() => telao.janela.closed && setTelao(null), 1000);
    return () => {
      telao.janela.removeEventListener("pagehide", fechou);
      clearInterval(vigia);
    };
  }, [telao]);
  useEffect(() => () => telao?.janela.close(), [telao]);

  /**
   * Abre o telão. Com `destino` (dois monitores): esta janela fica em tela cheia
   * no notebook com a tela do apresentador e o telão abre ocupando o projetor
   * (no mesmo clique: o Chrome deixa abrir a janela "companheira").
   */
  async function abrirTelao(destino?: { projetor: TelaDetalhada; atual: TelaDetalhada } | null) {
    if (destino && raiz.current) await telaCheiaEm(raiz.current, destino.atual);
    const janela = abrirJanelaNaTela("telao-reuniao", destino?.projetor ?? null);
    if (!janela) return false;
    const alvo = prepararJanelaDoTelao(janela);
    // Sem o segundo monitor, a tela cheia daqui sai para dar lugar à janela do telão.
    if (!destino && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    setInicio(Date.now());
    setAgora(Date.now());
    setTelao({ janela, alvo });
    return true;
  }
  useEffect(() => {
    abrirTelaoRef.current = abrirTelao;
  });

  /** Botão: com dois monitores, pede a permissão (na 1ª vez) e projeta; senão, a janela de sempre. */
  async function projetar() {
    if (!telaEstendida()) {
      await abrirTelao();
      return;
    }
    const jaPodia = (await permissaoDasTelas()) === "granted";
    const destino = await telaDoProjetor();
    if (!destino) {
      if ((await permissaoDasTelas()) === "denied") setAvisoTelao("O navegador não deixou usar o outro monitor. Arraste a janela do telão para o projetor e clique duas vezes nela.");
      await abrirTelao();
      return;
    }
    const abriu = await abrirTelao(destino);
    // Logo depois de aceitar a permissão, o navegador às vezes barra a janela: o 2º clique já vai.
    if (!abriu) setAvisoTelao(jaPodia ? "O navegador bloqueou a janela do telão. Libere as janelas pop-up deste site." : "Permissão dada. Clique de novo para projetar no outro monitor.");
  }

  /**
   * Troca de slide com a transição escolhida: o novo entra por cima do que sai (a chave
   * remonta o slide e repete a animação). Na "Faixa", uma faixa diagonal lime e laranja
   * atravessa a tela na borda do novo slide.
   */
  const classe = transicao === "nenhuma" ? undefined : `transicao-${transicao}`;
  const slideAoVivo = () => (
    // Fundo azul-escuro: é por onde Esmaecer e Aproximar passam entre um slide e outro.
    <div style={{ position: "relative", width: SLIDE_L, height: SLIDE_A, overflow: "hidden", background: "#071b36", ...duracoes(velocidade) }}>
      <ComZoom zoom={zoom} arrastando={arrastando}>
      {saindo && saindo.indice !== indice ? (
        <div key={`sai-${saindo.vez}`} className={`saida-${transicao}`} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
          {renderSlide(saindo.indice, { passo: saindo.passo, aoVivo: true, saindo: true })}
        </div>
      ) : null}
      <div key={indice} className={saindo ? classe : undefined} style={{ position: "absolute", inset: 0, ...(atrasoEntrada?.indice === indice ? ({ "--atraso-entrada": `${atrasoEntrada.ms}ms` } as CSSProperties) : {}) }}>
        {renderSlide(indice, { passo, aoVivo: true })}
      </div>
      {saindo && transicao === "varrer" ? (
        <div key={`faixa-${saindo.vez}`} className="faixa-varre" aria-hidden="true">
          <span />
          <span />
        </div>
      ) : null}
      </ComZoom>
    </div>
  );

  const zoomPorcento = `${Math.round(zoom.escala * 100)}%`;
  const controlesDeZoom = (classeBotao: string) => (
    <div className="flex items-center gap-1" role="group" aria-label="Zoom no slide">
      <button type="button" className={classeBotao} onClick={() => aproximar(1 / PASSO_DO_ZOOM)} disabled={zoom.escala <= 1} aria-label="Diminuir o zoom" title="Diminuir o zoom (−)">
        <ZoomOut className="size-5" />
      </button>
      <button
        type="button"
        onClick={() => setZoom(SEM_ZOOM)}
        disabled={zoom.escala <= 1}
        className="min-w-14 rounded-full px-2 py-1 text-center text-sm font-semibold tabular-nums text-white disabled:text-white/50"
        title="Voltar ao slide inteiro (0)"
        aria-label={zoom.escala > 1 ? `Zoom em ${zoomPorcento}. Voltar ao slide inteiro` : "Slide inteiro"}
      >
        {zoomPorcento}
      </button>
      <button type="button" className={classeBotao} onClick={() => aproximar(PASSO_DO_ZOOM)} disabled={zoom.escala >= ZOOM_MAXIMO} aria-label="Aumentar o zoom" title="Aumentar o zoom (+). Também dá com Ctrl + roda do mouse ou pinçando a tela">
        <ZoomIn className="size-5" />
      </button>
    </div>
  );

  const alternarTelaCheia = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void raiz.current?.requestFullscreen?.().catch(() => undefined);
  };

  // ---------- controle pelo celular ----------
  const estadoRemoto = {
    indice,
    total,
    rotulo: rotulo?.(indice) || `Slide ${indice + 1}`,
    proximo: passo < totalPassos ? `Revela o ${totalPassos - passo}º lugar` : indice + 1 < total ? rotulo?.(indice + 1) || `Slide ${indice + 2}` : "Último slide",
    nota: nota?.(indice) ?? "",
    acao: acaoAtual ? { rotulo: acaoAtual.rotulo, desabilitado: !!acaoAtual.desabilitado } : null,
  };
  const remoto = useControleRemoto(estadoRemoto, (c) => {
    if (c === "proximo") ir(1);
    else if (c === "anterior") ir(-1);
    else if (c === "acao" && acaoRef.current && !acaoRef.current.desabilitado) acaoRef.current.executar();
  });
  const [painelRemoto, setPainelRemoto] = useState(false);
  const alternarRemoto = () => {
    if (!remoto.sessao) void remoto.abrir();
    setPainelRemoto((v) => !v || !remoto.sessao);
  };
  const painel =
    painelRemoto && remoto.sessao ? (
      <PainelControleRemoto
        sessao={remoto.sessao}
        conectado={remoto.conectado}
        erro={remoto.erro}
        onFechar={() => {
          remoto.fechar();
          setPainelRemoto(false);
        }}
      />
    ) : painelRemoto && remoto.erro ? (
      <div role="alert" className="absolute bottom-24 right-6 z-10 max-w-xs rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#c2410c] shadow-2xl">
        {remoto.erro}
      </div>
    ) : null;

  const botao =
    "flex size-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 disabled:opacity-30";
  const botaoAcao = "flex h-12 items-center gap-2 rounded-full bg-[#f37021] px-5 text-sm font-bold text-white shadow-lg transition-transform active:scale-[0.97] disabled:opacity-40";

  // ---------- modo apresentador (dois monitores) ----------
  if (telao) {
    const proximo = indice + 1 < total ? indice + 1 : null;
    const secaoAtual = secao?.(indice) ?? null;
    const decorridoParte = agora - parte.em;
    const planejadoParte = (secaoAtual?.minutos ?? 0) * 60_000;
    const estourou = planejadoParte > 0 && decorridoParte > planejadoParte;
    const quaseLa = planejadoParte > 0 && !estourou && decorridoParte > planejadoParte * 0.8;
    // Ainda há o que revelar neste slide: o "próximo" é o próximo clique.
    const revelaAqui = passo < totalPassos;
    return (
      <div ref={raiz} role="dialog" aria-modal="true" aria-label="Tela do apresentador" className="fixed inset-0 z-[100] flex flex-col bg-[#0b1220] text-white">
        {createPortal(<Telao janela={telao.janela}>{slideAoVivo()}</Telao>, telao.alvo)}
        <div className="flex items-center gap-4 border-b border-white/10 px-6 py-3">
          <p className="text-sm font-semibold text-white/70">Tela do apresentador</p>
          <p className="ml-auto text-sm tabular-nums text-white/70">
            {new Date(agora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
          </p>
          <button type="button" onClick={alternarRemoto} aria-pressed={!!remoto.sessao} className={cn("flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold hover:bg-white/10", remoto.sessao ? "text-[#7ee2a8]" : "text-white/80")}>
            <Smartphone className="size-4" aria-hidden="true" />
            {remoto.sessao ? (remoto.conectado ? "Celular conectado" : "Controle ligado") : "Controle pelo celular"}
          </button>
          <button type="button" onClick={() => telao.janela.close()} className="rounded-full px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10">
            Voltar a uma tela
          </button>
          <button type="button" onClick={onFechar} className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
            <X className="size-4" aria-hidden="true" />
            Encerrar
          </button>
        </div>
        {painel}
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-6 p-6">
          <div className="flex min-h-0 flex-col gap-3">
            <p className="text-sm font-semibold text-white/70">
              Agora · <span className="tabular-nums">{indice + 1} / {total}</span>
              {rotulo ? ` · ${rotulo(indice)}` : ""}
            </p>
            <div
              ref={alvoZoom}
              className={cn("flex min-h-0 flex-1 touch-none items-start justify-center overflow-hidden rounded-xl ring-2 ring-[#f37021]", zoom.escala > 1 && (arrastando ? "cursor-grabbing" : "cursor-grab"))}
            >
              <AreaMedida>
                {(l, a) => (
                  <div ref={palcoZoom}>
                    <SlideNaArea largura={l} altura={a}>
                      <div style={{ position: "relative", width: SLIDE_L, height: SLIDE_A, overflow: "hidden" }}>
                        <ComZoom zoom={zoom} arrastando={arrastando}>
                          {renderSlide(indice, { passo })}
                        </ComZoom>
                      </div>
                    </SlideNaArea>
                  </div>
                )}
              </AreaMedida>
            </div>
            <div className="flex items-center justify-center gap-3">
              <button type="button" className={botao} onClick={() => ir(-1)} disabled={noInicio} aria-label="Slide anterior">
                <ChevronLeft className="size-6" />
              </button>
              <button type="button" className={botao} onClick={() => ir(1)} disabled={noFim} aria-label="Próximo slide">
                <ChevronRight className="size-6" />
              </button>
              {acaoAtual ? (
                <button type="button" className={botaoAcao} onClick={acaoAtual.executar} disabled={acaoAtual.desabilitado}>
                  {acaoAtual.rotulo}
                </button>
              ) : null}
              <span className="mx-1 h-6 w-px bg-white/20" aria-hidden="true" />
              {controlesDeZoom(botao)}
            </div>
          </div>
          <div className="flex min-h-0 flex-col gap-4">
            <div>
              <p className="mb-2 text-sm font-semibold text-white/70">
                {revelaAqui ? `Próximo clique · revela o ${totalPassos - passo}º lugar` : proximo !== null ? `Próximo${rotulo ? ` · ${rotulo(proximo)}` : ""}` : "Último slide"}
              </p>
              {revelaAqui || proximo !== null ? (
                <div className="overflow-hidden rounded-lg opacity-90">
                  <SlideEscalado>{revelaAqui ? renderSlide(indice, { passo: passo + 1 }) : renderSlide(proximo!)}</SlideEscalado>
                </div>
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg bg-white/5 px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-white/60">Tempo de reunião</p>
                <p className="text-3xl font-black tabular-nums">
                  {formatarTempo(agora - inicio)}
                  {minutosPlanejados > 0 ? <span className="text-base font-semibold text-white/50"> de {formatarTempo(minutosPlanejados * 60_000)}</span> : null}
                </p>
              </div>
              {secaoAtual ? (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white/60">Nesta parte · {secaoAtual.nome}</p>
                  <p className={cn("text-2xl font-black tabular-nums", estourou ? "text-[#ff7a6b]" : quaseLa ? "text-[#ffc15c]" : "text-white")}>
                    {formatarTempo(agora - parte.em)}
                    {secaoAtual.minutos ? <span className="text-sm font-semibold text-white/50"> de {formatarTempo(secaoAtual.minutos * 60_000)}</span> : null}
                  </p>
                  {estourou ? <p className="text-xs font-semibold text-[#ff7a6b]">Passou do tempo planejado</p> : null}
                </div>
              ) : null}
              <button type="button" onClick={() => setInicio(Date.now())} className="rounded-full px-3 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/10">
                Zerar
              </button>
            </div>
            <label className="flex min-h-0 flex-1 flex-col gap-2">
              <span className="text-xs font-semibold text-white/60">Anotações deste slide (só você vê)</span>
              <textarea
                value={nota?.(indice) ?? ""}
                onChange={(e) => onNota?.(indice, e.target.value)}
                disabled={!onNota}
                placeholder="O que falar aqui, números para lembrar, quem chamar…"
                className="min-h-24 flex-1 resize-none rounded-lg border border-white/10 bg-white/5 p-3 text-base leading-relaxed text-white outline-none placeholder:text-white/40 focus:border-[#f37021]"
              />
            </label>
          </div>
        </div>
      </div>
    );
  }

  // ---------- modo simples (uma tela) ----------
  return (
    <div
      ref={raiz}
      role="dialog"
      aria-modal="true"
      aria-label="Apresentação"
      className={cn("fixed inset-0 z-[100] flex touch-none items-center justify-center bg-black", zoom.escala > 1 ? (arrastando ? "cursor-grabbing" : "cursor-grab") : !controles && "cursor-none")}
      onMouseMove={mostrarControles}
      onClick={(e) => {
        // Clique na metade direita avança; na esquerda volta. Com zoom, o clique é para arrastar.
        if ((e.target as HTMLElement).closest("button")) return;
        if (arrastouRef.current || zoom.escala > 1) {
          arrastouRef.current = false;
          return;
        }
        ir(e.clientX > window.innerWidth / 2 ? 1 : -1);
        mostrarControles();
      }}
      onTouchStart={(e) => (toque.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (toque.current === null) return;
        // Pinça ou arrasto com zoom não passam o slide.
        if (arrastouRef.current || zoom.escala > 1 || e.touches.length > 0) {
          toque.current = null;
          return;
        }
        const dx = e.changedTouches[0].clientX - toque.current;
        if (Math.abs(dx) > 40) ir(dx < 0 ? 1 : -1);
        toque.current = null;
      }}
    >
      <div ref={palcoZoom} style={{ width: SLIDE_L * escala, height: SLIDE_A * escala, position: "relative", overflow: "hidden" }}>
        <div style={{ width: SLIDE_L, height: SLIDE_A, transform: `scale(${escala})`, transformOrigin: "top left" }}>{slideAoVivo()}</div>
      </div>
      {painel}
      {avisoTelao ? (
        <div role="status" className="absolute left-1/2 top-6 z-10 max-w-md -translate-x-1/2 rounded-xl bg-white px-4 py-3 text-center text-sm font-semibold text-[#0b2c5f] shadow-2xl">
          {avisoTelao}
        </div>
      ) : null}

      <div
        className={cn(
          "absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 bg-gradient-to-t from-black/70 to-transparent p-5 transition-opacity duration-300",
          controles || acaoAtual || zoom.escala > 1 ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <button type="button" className={botao} onClick={() => ir(-1)} disabled={noInicio} aria-label="Slide anterior">
          <ChevronLeft className="size-6" />
        </button>
        <span className="min-w-20 text-center text-sm font-semibold tabular-nums text-white">
          {indice + 1} / {total}
        </span>
        <button type="button" className={botao} onClick={() => ir(1)} disabled={noFim} aria-label="Próximo slide">
          <ChevronRight className="size-6" />
        </button>
        {acaoAtual ? (
          <button type="button" className={botaoAcao} onClick={acaoAtual.executar} disabled={acaoAtual.desabilitado}>
            {acaoAtual.rotulo}
          </button>
        ) : null}
        <span className="mx-2 h-6 w-px bg-white/20" aria-hidden="true" />
        {controlesDeZoom(botao)}
        <span className="mx-2 h-6 w-px bg-white/20" aria-hidden="true" />
        <button
          type="button"
          className={cn(botao, "w-auto gap-2 px-4 text-sm font-semibold", doisMonitores && "bg-[#f37021]/90 hover:bg-[#f37021]")}
          onClick={() => void projetar()}
          title={
            doisMonitores
              ? "Os slides vão para o outro monitor em tela cheia e aqui fica a tela do apresentador, como no PowerPoint"
              : "Os slides vão para uma segunda janela (o projetor); aqui ficam o próximo slide, o tempo e as anotações"
          }
        >
          <MonitorUp className="size-5" />
          <span className="hidden sm:inline">{doisMonitores ? "Projetar no outro monitor" : "Tela do apresentador"}</span>
        </button>
        <button
          type="button"
          className={cn(botao, remoto.sessao && "bg-[#15803d]/80 hover:bg-[#15803d]")}
          onClick={alternarRemoto}
          aria-pressed={!!remoto.sessao}
          aria-label="Controle pelo celular"
          title="Passe os slides pelo celular"
        >
          <Smartphone className="size-5" />
        </button>
        <button type="button" className={botao} onClick={alternarTelaCheia} aria-label={cheia ? "Sair da tela cheia" : "Tela cheia"}>
          {cheia ? <Minimize2 className="size-5" /> : <Maximize2 className="size-5" />}
        </button>
        <button type="button" className={botao} onClick={onFechar} aria-label="Fechar apresentação">
          <X className="size-5" />
        </button>
      </div>
    </div>
  );
}

/** Mede a área disponível e entrega largura e altura para o conteúdo. */
function AreaMedida({ children }: { children: (largura: number, altura: number) => ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [t, setT] = useState<{ l: number; a: number } | null>(null);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setT({ l: el.clientWidth, a: el.clientHeight });
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={caixa} className="flex size-full items-center justify-center">
      {t ? children(t.l, t.a) : null}
    </div>
  );
}

/**
 * PDF com um slide por página (1920×1080). Os slides são desenhados fora da
 * tela pela página e capturados aqui, um a um.
 */
export async function gerarPdfDosSlides(nos: HTMLElement[], nomeArquivo: string, onProgresso?: (feitos: number) => void) {
  const [{ toJpeg }, { pdf, Document, Page, Image }, { createElement }] = await Promise.all([
    import("html-to-image"),
    import("@react-pdf/renderer"),
    import("react"),
  ]);
  await document.fonts.ready;
  const imagens: string[] = [];
  for (const [i, no] of nos.entries()) {
    imagens.push(await toJpeg(no, { width: SLIDE_L, height: SLIDE_A, pixelRatio: 1, quality: 0.9, cacheBust: true }));
    onProgresso?.(i + 1);
  }
  // Página em pontos (proporção 16:9): 960×540.
  const documento = createElement(
    Document,
    { title: nomeArquivo.replace(/\.pdf$/, ""), author: "Comitê Atletas Energisa" },
    ...imagens.map((src, i) =>
      createElement(Page, { key: i, size: [960, 540], style: { padding: 0 } }, createElement(Image, { src, style: { width: 960, height: 540 } })),
    ),
  );
  const blob = await pdf(documento).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
