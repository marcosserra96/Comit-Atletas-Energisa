"use client";

import "@fontsource/barlow-condensed/latin-500.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-800.css";
import { useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { iniciais } from "@/lib/fotoRegras";
import { idDoAtleta } from "@/lib/modalidade";
import { formatNumero, formatPontos } from "@/lib/format";
import { modalidadeLabel } from "@/lib/labels";
import { ENQUADRAMENTO_PADRAO, chaveLogoEvento, type ChaveTexto, type EstiloLivre, type FundoDivisoria, type LinhaResultado, type SlideDef } from "@/lib/reuniaoResultados";
import { ContextoSlide, Editavel, Linha, T, cliquePptx, marcaPptx, type EfeitoPptx, kmInteiro, nomeCurto, type MolduraSlide } from "@/components/reuniao/slideComum";
import { ElementosDoSlide, FundoDeImagem, type PaletaLivre } from "@/components/reuniao/SlidePersonalizado";
import { fundoEscuro } from "@/lib/reuniaoResultados";
import { Medalha as MedalhaDeDesafio } from "@/components/conquistas/Medalha";

/**
 * Estilo "Esportivo" da apresentação: layout editorial (título condensado à
 * esquerda, números grandes, fotos reais dos atletas sem filtro), fundos
 * desenhados em CSS e movimento controlado pelo apresentador.
 *
 * Slides que este estilo ainda não desenha voltam para o Clássico
 * (`slideEsportivo` devolve null).
 */

const L = 1920;
const A = 1080;
/** Margem lateral de todo o conteúdo. */
const M = 128;

const DISPLAY = "'Barlow Condensed', 'Arial Narrow', sans-serif";
const TEXTO = "'Inter', 'Helvetica Neue', Arial, sans-serif";

const E = {
  navy: "#071b36",
  navy2: "#0e2a50",
  azul: "#0b4f9c",
  azulClaro: "#1580b0",
  lime: "#9cc31f",
  laranja: "#f37021",
  papel: "#f2f5f9",
  cinza: "#55667d",
  linha: "#d8e1ec",
  ouro: "#e3a812",
  prata: "#b9c4d1",
  bronze: "#c97a3f",
};

const MEDALHA: Record<number, { cor: string; escura: string; nome: string }> = {
  1: { cor: E.ouro, escura: "#7a5600", nome: "ouro" },
  2: { cor: E.prata, escura: "#4f5b6b", nome: "prata" },
  3: { cor: E.bronze, escura: "#6a3510", nome: "bronze" },
};

/**
 * Artes geradas fora (imagem de capa, aberturas de seção, medalhas). Enquanto
 * um arquivo não existe, o slide usa o desenho em CSS no lugar, então nada
 * quebra: basta colocar o arquivo em /public/reuniao/esportivo e o caminho aqui.
 */
const ARTE: { capa: string | null; secao: Partial<Record<FundoDivisoria, string>>; medalha: Partial<Record<1 | 2 | 3, string>> } = {
  capa: "/reuniao/esportivo/capa.webp",
  secao: {
    resultados: "/reuniao/esportivo/secao-resultados.webp",
    premiacao: "/reuniao/esportivo/secao-premiacao.webp",
    agenda: "/reuniao/esportivo/secao-agenda.webp",
    divisoria: "/reuniao/esportivo/secao-divisoria.webp",
  },
  medalha: { 1: "/reuniao/esportivo/medalha-ouro.webp", 2: "/reuniao/esportivo/medalha-prata.webp", 3: "/reuniao/esportivo/medalha-bronze.webp" },
};

type Tom = "escuro" | "azul" | "claro" | "lime";

const TOM: Record<Tom, { fundo: string; texto: string; suave: string; acento: string; logo: string; energisa: string }> = {
  escuro: { fundo: E.navy, texto: "#ffffff", suave: "rgba(255,255,255,.72)", acento: E.lime, logo: "/reuniao/logo-atletas.webp", energisa: "/reuniao/logo-energisa.webp" },
  azul: { fundo: E.azul, texto: "#ffffff", suave: "rgba(255,255,255,.78)", acento: E.lime, logo: "/reuniao/logo-atletas.webp", energisa: "/reuniao/logo-energisa.webp" },
  claro: { fundo: E.papel, texto: E.navy, suave: E.cinza, acento: E.azul, logo: "/reuniao/esportivo/logo-atletas-escuro.webp", energisa: "/reuniao/esportivo/logo-energisa-escuro.webp" },
  lime: { fundo: E.lime, texto: E.navy, suave: "rgba(7,27,54,.74)", acento: E.navy, logo: "/reuniao/esportivo/logo-atletas-escuro.webp", energisa: "/reuniao/esportivo/logo-energisa-escuro.webp" },
};

export type { MolduraSlide };

/** Família dos títulos do Esportivo (também usada pela retrospectiva, que segue o desenho Clássico). */
export const TITULOS_ESPORTIVOS = DISPLAY;

type Entrada = "esquerda" | "direita" | "subir" | "cresce" | "impacto" | "linha" | "painel" | "barra" | "aparece" | "revela";

/**
 * Entrada animada de um elemento (só ao vivo). Cada slide escolhe a sua
 * combinação: o título vem da esquerda, números crescem, linhas de tabela
 * descem em cascata, painéis de foto deslizam. `ordem` atrasa em passos.
 */
/** Efeito equivalente no PowerPoint exportado. */
const EFEITO_PPTX: Record<Entrada, EfeitoPptx> = { esquerda: "esquerda", direita: "direita", subir: "subir", linha: "subir", revela: "subir", cresce: "zoom", impacto: "zoom", painel: "esquerda", barra: "barra", aparece: "aparece" };

function useEntrada() {
  const { animar } = useContext(ContextoSlide);
  return (tipo: Entrada, ordem = 0, style?: CSSProperties, passo = 1): { className?: string; style?: CSSProperties } => {
    const marca = marcaPptx(EFEITO_PPTX[tipo], 120 * ordem * passo);
    return animar ? { ...marca, className: `esp-anim esp-${tipo}`, style: { ...style, animationDelay: `calc(var(--atraso-entrada, 0ms) + var(--t-d2, 120ms) * ${Math.round(ordem * passo * 100) / 100})` } } : { ...marca, style };
  };
}

/** Pódio comum com o critério à vista: quem decide é a soma de pontos do período. */
function CriterioDoPodio() {
  return (
    <div style={{ position: "absolute", right: 64, top: 76, width: 520, padding: "24px 30px", borderRadius: 20, background: "rgba(255,255,255,.07)", border: "2px solid rgba(255,255,255,.12)" }}>
      <div style={{ fontSize: 24, fontWeight: 700, color: "rgba(255,255,255,.75)" }}>Como se chega ao pódio</div>
      <div style={{ marginTop: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, fontSize: 26, fontWeight: 600 }}>
          <span>Pontos no período</span>
          <span style={{ fontFamily: DISPLAY, fontSize: 32, fontWeight: 800, color: E.lime }}>100%</span>
        </div>
        <div style={{ marginTop: 6, height: 8, borderRadius: 4, background: E.lime }} />
      </div>
    </div>
  );
}

/** Paletas do slide personalizado neste estilo. */
const SEM_FOTO = `linear-gradient(160deg, ${E.azulClaro}, ${E.azul})`;
const PALETA_CLARA: PaletaLivre = { escuro: false, texto: E.navy, suave: E.cinza, acento: E.azul, destaque: E.lime, cartao: "#ffffff", sombra: "0 18px 40px rgba(7,27,54,.12)", titulo: DISPLAY, pesoTitulo: 800, corpo: TEXTO, semFoto: SEM_FOTO };
/** Paleta dos elementos acrescentados por cima de um slide pronto. */
export const paletaEsportiva = (escuro: boolean) => (escuro ? PALETA_ESCURA : PALETA_CLARA);
const PALETA_ESCURA: PaletaLivre = { escuro: true, texto: "#ffffff", suave: "rgba(255,255,255,.75)", acento: E.lime, destaque: E.lime, cartao: "rgba(255,255,255,.09)", sombra: "none", titulo: DISPLAY, pesoTitulo: 800, corpo: TEXTO, semFoto: SEM_FOTO };

// ---------------- peças ----------------

/** Faixas curvas finas (azul, lime e laranja), desenhadas no SVG; ao vivo, elas "correm" para dentro. */
function Faixas({ tom, grandes = false }: { tom: Tom; grandes?: boolean }) {
  const { animar } = useContext(ContextoSlide);
  const claro = tom === "claro" || tom === "lime";
  const azul = tom === "lime" ? E.navy : tom === "azul" ? "#5fb4e6" : E.azulClaro;
  const lime = tom === "lime" ? "#ffffff" : E.lime;
  const traco = animar ? "esp-traco" : undefined;
  const faixas = grandes
    ? [
        { d: "M -80 1130 C 520 1050, 1050 1070, 2000 600", cor: azul, w: 34, o: claro ? 0.35 : 0.55 },
        { d: "M 200 1140 C 760 1060, 1250 1090, 2000 720", cor: lime, w: 16, o: 0.95 },
        { d: "M 560 1130 C 1060 1040, 1500 1030, 2000 850", cor: E.laranja, w: 10, o: 0.95 },
      ]
    : [
        { d: "M 980 1120 C 1300 1000, 1620 1040, 2000 880", cor: azul, w: 18, o: claro ? 0.28 : 0.45 },
        { d: "M 1120 1120 C 1420 1030, 1700 1050, 2000 950", cor: lime, w: 8, o: 0.9 },
        { d: "M 1300 1120 C 1560 1060, 1800 1070, 2000 1010", cor: E.laranja, w: 5, o: 0.9 },
      ];
  return (
    <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} aria-hidden="true">
      {faixas.map((f, i) => (
        <path key={i} d={f.d} fill="none" stroke={f.cor} strokeWidth={f.w} strokeLinecap="round" opacity={f.o} className={traco} style={traco ? { animationDelay: `${i * 140}ms` } : undefined} />
      ))}
    </svg>
  );
}

/** Grade de pontos no canto: textura discreta, sem imagem. */
function Pontos({ tom, style }: { tom: Tom; style?: CSSProperties }) {
  const cor = tom === "claro" ? "rgba(11,79,156,.16)" : tom === "lime" ? "rgba(7,27,54,.16)" : "rgba(255,255,255,.12)";
  return <div aria-hidden="true" style={{ position: "absolute", right: 64, top: 56, width: 360, height: 220, backgroundImage: `radial-gradient(${cor} 2.4px, transparent 2.6px)`, backgroundSize: "26px 26px", ...style }} />;
}

function Rodape({ tom, moldura, semLogo = false, esquerda = M }: { tom: Tom; moldura?: MolduraSlide; semLogo?: boolean; esquerda?: number }) {
  const t = TOM[tom];
  return (
    <div style={{ position: "absolute", left: esquerda, right: 64, bottom: 34, height: 60, display: "flex", alignItems: "center", gap: 28, fontFamily: TEXTO }}>
      <span style={{ fontSize: 24, fontWeight: 600, color: t.suave, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{moldura?.rodape}</span>
      <span style={{ marginLeft: "auto", fontFamily: DISPLAY, fontSize: 30, fontWeight: 700, color: t.suave, fontVariantNumeric: "tabular-nums", letterSpacing: "0.04em" }}>
        {moldura ? `${moldura.atual}/${moldura.total}` : null}
      </span>
      {semLogo ? null : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.logo} alt="" style={{ width: 168, display: "block" }} />
      )}
    </div>
  );
}

/**
 * Moldura de todo slide esportivo. O conteúdo (children) entra em sequência
 * ao vivo; fundo, faixas e rodapé ficam parados.
 */
function Quadro({
  tom,
  moldura,
  children,
  faixas = "cantos",
  pontos = true,
  rodape = true,
  rodapeEsquerda,
  fundo,
}: {
  tom: Tom;
  moldura?: MolduraSlide;
  children: ReactNode;
  faixas?: "cantos" | "grandes" | "nenhuma";
  pontos?: boolean;
  rodape?: boolean;
  /** Onde o rodapé começa (quando uma foto ocupa a esquerda). */
  rodapeEsquerda?: number;
  fundo?: string;
}) {
  return (
    <div style={{ position: "relative", width: L, height: A, overflow: "hidden", background: fundo ?? TOM[tom].fundo, color: TOM[tom].texto, fontFamily: TEXTO }}>
      {pontos ? <Pontos tom={tom} /> : null}
      {faixas !== "nenhuma" ? <Faixas tom={tom} grandes={faixas === "grandes"} /> : null}
      <div style={{ position: "absolute", inset: 0 }}>{children}</div>
      {rodape ? <Rodape tom={tom} moldura={moldura} esquerda={rodapeEsquerda} /> : null}
    </div>
  );
}

/** Rótulo curto colorido + título condensado, sempre na margem esquerda. */
function Cabecalho({ tom, rotulo, titulo, extra, largura = L - 2 * M, tamanho = 104 }: { tom: Tom; rotulo?: ReactNode; titulo: ReactNode; extra?: ReactNode; largura?: number; tamanho?: number }) {
  const t = TOM[tom];
  const e = useEntrada();
  // Rótulo e título entram cada um na sua vez.
  return (
    <div style={{ position: "absolute", left: M, top: 76, width: largura, display: "flex", alignItems: "flex-end", gap: 32 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {rotulo ? (
          <div {...e("esquerda", 0, { display: "flex", alignItems: "center", gap: 16, fontSize: 26, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: t.acento })}>
            <span style={{ width: 44, height: 6, borderRadius: 3, background: tom === "claro" ? E.lime : t.acento, flexShrink: 0 }} />
            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{rotulo}</span>
          </div>
        ) : null}
        <div {...e("revela", 1)}>
          <Linha as="h2" style={{ margin: rotulo ? "14px 0 0" : 0, fontFamily: DISPLAY, fontSize: tamanho, fontWeight: 800, lineHeight: 0.95, textTransform: "uppercase", letterSpacing: "0.005em", color: t.texto }}>
            {titulo}
          </Linha>
        </div>
      </div>
      {extra ? <div {...e("aparece", 3, { flexShrink: 0, paddingBottom: 10, fontSize: 28, fontWeight: 600, color: t.suave, whiteSpace: "nowrap" })}>{extra}</div> : null}
    </div>
  );
}

function prefereMenosMovimento() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Número que conta do zero até o valor quando aparece (só ao vivo). Mantém o
 * que vem antes e depois dos dígitos ("+12", "1.370", "8,5").
 */
function Numero({ texto, duracao = 900 }: { texto: string; duracao?: number }) {
  const { animar } = useContext(ContextoSlide);
  const m = /^(\D*?)(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d+))?(.*)$/.exec(texto);
  const alvo = m ? Number(m[2].replace(/\./g, "")) + (m[3] ? Number(`0.${m[3]}`) : 0) : NaN;
  const casas = m?.[3]?.length ?? 0;
  const [valor, setValor] = useState<number | null>(null);
  useEffect(() => {
    if (!animar || !Number.isFinite(alvo) || alvo === 0 || prefereMenosMovimento()) return;
    let quadro = 0;
    const inicio = performance.now();
    const passo = (agora: number) => {
      const p = Math.min(1, (agora - inicio) / duracao);
      const suave = 1 - Math.pow(1 - p, 3);
      setValor(p >= 1 ? null : alvo * suave);
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [animar, alvo, duracao]);
  if (!m || valor === null) return <>{texto}</>;
  const meio = casas ? formatNumero(valor, casas) : formatPontos(Math.round(valor));
  return (
    <>
      {m[1]}
      {meio}
      {m[4]}
    </>
  );
}

/** Foto do atleta como ela é (sem filtro); sem foto, as iniciais. Corte centrado no rosto. */
function Foto({ nome, foto, style, raio = 0, fonte, respira = false, atletaId }: { nome: string; foto?: string; style?: CSSProperties; raio?: number | string; fonte?: number; respira?: boolean; atletaId?: string }) {
  const { animar, enquadramentos } = useContext(ContextoSlide);
  // Enquadramento escolhido no editor (o mesmo para a pessoa em qualquer slide).
  const q = (atletaId ? enquadramentos?.[idDoAtleta(atletaId)] : undefined) ?? ENQUADRAMENTO_PADRAO;
  return (
    <div style={{ position: "relative", overflow: "hidden", borderRadius: raio, background: `linear-gradient(160deg, ${E.azulClaro}, ${E.azul})`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: DISPLAY, fontWeight: 800, fontSize: fonte ?? 96, flexShrink: 0, ...style }}>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt="" className={respira && animar ? "esp-respira" : undefined} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `${q.x}% ${q.y}%`, transform: q.zoom !== 1 ? `scale(${q.zoom})` : undefined, transformOrigin: `${q.x}% ${q.y}%` }} />
      ) : (
        iniciais(nome)
      )}
    </div>
  );
}

/** Medalha: a arte gerada quando existir; senão, um disco metálico com a posição. */
function Medalha({ posicao, tamanho, className, style }: { posicao: number; tamanho: number; className?: string; style?: CSSProperties }) {
  const m = MEDALHA[posicao] ?? MEDALHA[3];
  const arte = ARTE.medalha[posicao as 1 | 2 | 3];
  if (arte) {
    // A arte tem o centro liso: a posição vai gravada ali.
    return (
      <span className={className} style={{ position: "relative", width: tamanho, height: tamanho, display: "flex", alignItems: "center", justifyContent: "center", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.4))", ...style }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={arte} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />
        <span style={{ position: "relative", marginTop: -tamanho * 0.05, fontFamily: DISPLAY, fontSize: tamanho * 0.52, fontWeight: 900, lineHeight: 1, color: m.escura, textShadow: "0 1px 0 rgba(255,255,255,.6), 0 -1px 0 rgba(0,0,0,.25)" }}>{posicao}</span>
      </span>
    );
  }
  return (
    <span
      className={className}
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: "50%",
        background: `radial-gradient(circle at 32% 28%, #ffffffcc 0, ${m.cor} 38%, ${m.escura} 100%)`,
        border: `${Math.round(tamanho * 0.07)}px solid #fff`,
        boxShadow: "0 10px 22px rgba(0,0,0,.35)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: DISPLAY,
        fontSize: tamanho * 0.52,
        fontWeight: 900,
        color: "#fff",
        textShadow: "0 2px 4px rgba(0,0,0,.35)",
        ...style,
      }}
    >
      {posicao}
    </span>
  );
}

/** "**assim**" fica em destaque (azul no claro, lime no escuro). */
function TextoRico({ texto, cor }: { texto: string; cor: string }) {
  const partes = texto.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {partes.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
          <strong key={i} style={{ fontWeight: 800, color: cor }}>
            {p.slice(2, -2)}
          </strong>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

// ---------------- slides ----------------

function Capa({ ano, meses }: { ano: string; meses: string }) {
  const e = useEntrada();
  const { animar } = useContext(ContextoSlide);
  // Com foto, o corte diagonal é mais aberto (a foto pede espaço) e as faixas viram um traço na borda.
  const corte = ARTE.capa ? 0.36 : 0.16;
  const x0 = 1000;
  return (
    <Quadro tom="escuro" rodape={false} faixas="nenhuma" pontos={false}>
      <div {...e("painel", 0, { position: "absolute", left: x0, top: 0, width: L - x0, height: A, clipPath: `polygon(${corte * 100}% 0, 100% 0, 100% 100%, 0 100%)`, background: `linear-gradient(150deg, ${E.azulClaro}, ${E.azul} 55%, ${E.navy2})` })}>
        {ARTE.capa ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ARTE.capa} alt="" className={animar ? "esp-respira" : undefined} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "60% 40%" }} />
        ) : (
          <>
            <div aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,255,255,.14) 2.4px, transparent 2.6px)", backgroundSize: "30px 30px" }} />
            <div aria-hidden="true" style={{ position: "absolute", right: -40, bottom: 60, fontFamily: DISPLAY, fontSize: 520, fontWeight: 900, fontStyle: "italic", lineHeight: 0.8, color: "transparent", WebkitTextStroke: "4px rgba(255,255,255,.22)" }}>
              {ano}
            </div>
          </>
        )}
      </div>
      {ARTE.capa ? (
        <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} aria-hidden="true">
          <line x1={x0 + (L - x0) * corte - 4} y1={-10} x2={x0 - 4} y2={A + 10} stroke={E.lime} strokeWidth={14} className={animar ? "esp-traco" : undefined} />
          <line x1={x0 + (L - x0) * corte - 30} y1={-10} x2={x0 - 30} y2={A + 10} stroke={E.laranja} strokeWidth={6} className={animar ? "esp-traco" : undefined} style={{ animationDelay: "160ms" }} />
        </svg>
      ) : (
        <Faixas tom="escuro" grandes />
      )}
      <div {...e("aparece", 1, { position: "absolute", left: M, top: 96 })}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/reuniao/logo-atletas.webp" alt="" style={{ width: 300, display: "block" }} />
      </div>
      <div style={{ position: "absolute", left: M, top: 330, width: 800 }}>
        <div {...e("esquerda", 2, { fontSize: 30, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: E.lime })}><T k="capa.sobretitulo" /></div>
        <div {...e("revela", 3)}>
          <Linha as="h1" style={{ margin: "18px 0 0", fontFamily: DISPLAY, fontSize: 210, fontWeight: 900, lineHeight: 0.86, textTransform: "uppercase", color: "#fff" }}>
            <T k="capa.titulo" />
          </Linha>
        </div>
        <div {...e("revela", 4)}>
          <Linha style={{ fontFamily: DISPLAY, fontSize: 210, fontWeight: 900, lineHeight: 0.9, color: E.lime }}>{ano}</Linha>
        </div>
        <div {...e("cresce", 6, { marginTop: 34, display: "inline-flex", alignItems: "center", padding: "14px 30px", borderRadius: 999, background: E.lime, color: E.navy, fontSize: 34, fontWeight: 700 })}>{meses}</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/reuniao/logo-energisa.webp" alt="" {...e("aparece", 7, { position: "absolute", left: M, bottom: 64, width: 210 })} />
    </Quadro>
  );
}

function Divisoria({ sobretitulo, titulo, subtitulo, fundo, moldura, chaves }: { sobretitulo: string; titulo: string; subtitulo: string; fundo: FundoDivisoria; moldura?: MolduraSlide; chaves?: { sobretitulo?: ChaveTexto; titulo?: ChaveTexto } }) {
  const e = useEntrada();
  const { animar } = useContext(ContextoSlide);
  const arte = ARTE.secao[fundo];
  const numero = moldura?.secao ? String(moldura.secao).padStart(2, "0") : null;
  return (
    <Quadro tom="escuro" moldura={moldura} faixas="nenhuma" pontos={false}>
      <div {...e("painel", 0, { position: "absolute", left: 1040, top: 0, width: L - 1040, height: A, clipPath: "polygon(18% 0, 100% 0, 100% 100%, 0 100%)", background: `linear-gradient(160deg, ${E.azul}, ${E.navy2})` })}>
        {arte ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={arte} alt="" className={animar ? "esp-respira" : undefined} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,255,255,.12) 2.4px, transparent 2.6px)", backgroundSize: "30px 30px" }} />
        )}
      </div>
      {arte ? (
        // Com foto, as faixas não passam por cima das pessoas: viram o traço da borda, como na capa.
        <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} aria-hidden="true">
          <line x1={1040 + (L - 1040) * 0.18 - 4} y1={-10} x2={1036} y2={A + 10} stroke={E.lime} strokeWidth={14} className={animar ? "esp-traco" : undefined} />
          <line x1={1040 + (L - 1040) * 0.18 - 30} y1={-10} x2={1010} y2={A + 10} stroke={E.laranja} strokeWidth={6} className={animar ? "esp-traco" : undefined} style={{ animationDelay: "160ms" }} />
        </svg>
      ) : (
        <Faixas tom="escuro" grandes />
      )}
      {/* Largura até antes da borda diagonal da foto (que entra mais à esquerda embaixo). */}
      <div style={{ position: "absolute", left: M, top: 0, bottom: 0, width: 860, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        {numero ? <div {...e("impacto", 1, { fontFamily: DISPLAY, fontSize: 230, fontWeight: 900, lineHeight: 0.8, color: E.lime, fontVariantNumeric: "tabular-nums", transformOrigin: "left bottom" })}>{numero}</div> : null}
        {sobretitulo ? <div {...e("esquerda", 3, { marginTop: numero ? 36 : 0, fontSize: 30, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: E.lime })}><Editavel chave={chaves?.sobretitulo}>{sobretitulo}</Editavel></div> : null}
        <div {...e("revela", 4)}>
          <Linha as="h2" style={{ margin: "12px 0 0", fontFamily: DISPLAY, fontSize: titulo.length > 16 ? 132 : 164, fontWeight: 900, lineHeight: 0.92, textTransform: "uppercase", color: "#fff" }}>
            <Editavel chave={chaves?.titulo}>{titulo}</Editavel>
          </Linha>
        </div>
        {subtitulo ? (
          <div {...e("subir", 6, { marginTop: 26, maxWidth: 860, fontSize: 40, fontWeight: 500, lineHeight: 1.3, color: "rgba(255,255,255,.8)", whiteSpace: "pre-line" })}>
            <TextoRico texto={subtitulo} cor={E.lime} />
          </div>
        ) : null}
      </div>
    </Quadro>
  );
}

/** Variação contra o período anterior, em texto ("↑ 12% vs 2º trimestre"). */
function variacao(atual: number, antes: number) {
  if (!(antes > 0)) return null;
  const v = Math.round(((atual - antes) / antes) * 100);
  return { v, texto: v === 0 ? "= igual" : `${v > 0 ? "↑" : "↓"} ${v > 0 ? "+" : "−"}${Math.abs(v)}%` };
}

function Totais({ corrida, bicicleta, titulo, periodo, anterior, moldura }: Extract<SlideDef, { tipo: "totais" }> & { moldura?: MolduraSlide }) {
  const km = corrida.km + bicicleta.km;
  const treinos = corrida.treinos + bicicleta.treinos;
  const pontos = corrida.pontos + bicicleta.pontos;
  const atletas = corrida.atletas + bicicleta.atletas;
  const vKm = anterior ? variacao(km, anterior.km) : null;
  const secundarias = [
    { valor: formatPontos(atletas), rotulo: atletas === 1 ? "atleta" : "atletas", var: null as ReturnType<typeof variacao> },
    { valor: formatPontos(treinos), rotulo: "treinos", var: anterior ? variacao(treinos, anterior.treinos) : null },
    { valor: formatPontos(pontos), rotulo: "pontos", var: anterior ? variacao(pontos, anterior.pontos) : null },
  ];
  const parteCorrida = km > 0 ? corrida.km / km : 0.5;
  const e = useEntrada();
  return (
    <Quadro tom="lime" moldura={moldura}>
      <Cabecalho tom="lime" rotulo={periodo} titulo={<Editavel chave="resultados.titulo">{titulo}</Editavel>} />
      <div {...e("impacto", 1, { position: "absolute", left: M, top: 300, display: "flex", alignItems: "baseline", gap: 28, color: E.navy, transformOrigin: "left bottom" })}>
        <span style={{ fontFamily: DISPLAY, fontSize: 330, fontWeight: 900, lineHeight: 0.8, letterSpacing: "-0.01em", fontVariantNumeric: "tabular-nums" }}>
          <Numero texto={kmInteiro(km)} duracao={1200} />
        </span>
        <span style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span style={{ fontFamily: DISPLAY, fontSize: 96, fontWeight: 800, lineHeight: 0.9 }}>km</span>
          {vKm && anterior ? (
            <span style={{ fontSize: 30, fontWeight: 700, whiteSpace: "nowrap" }}>
              {vKm.texto} <span style={{ fontWeight: 500, opacity: 0.8 }}>vs {anterior.nome}</span>
            </span>
          ) : null}
        </span>
      </div>
      {/* Quanto cada equipe somou: a barra divide o total. */}
      <div style={{ position: "absolute", left: M, right: M, top: 640 }}>
        <div {...e("barra", 3, { display: "flex", height: 22, borderRadius: 11, overflow: "hidden", gap: 4 })}>
          <div style={{ flex: `${Math.max(parteCorrida, 0.04)} 1 0`, background: E.navy }} />
          <div style={{ flex: `${Math.max(1 - parteCorrida, 0.04)} 1 0`, background: E.azul }} />
        </div>
        <div {...e("aparece", 6, { marginTop: 14, display: "flex", justifyContent: "space-between", fontSize: 28, fontWeight: 600, color: E.navy })}>
          <span>
            <span style={{ display: "inline-block", width: 16, height: 16, borderRadius: 4, background: E.navy, marginRight: 12 }} />
            Corrida <b style={{ fontWeight: 800 }}>{kmInteiro(corrida.km)} km</b> · {formatPontos(corrida.atletas)} atletas
          </span>
          <span>
            <span style={{ display: "inline-block", width: 16, height: 16, borderRadius: 4, background: E.azul, marginRight: 12 }} />
            Bike <b style={{ fontWeight: 800 }}>{kmInteiro(bicicleta.km)} km</b> · {formatPontos(bicicleta.atletas)} atletas
          </span>
        </div>
      </div>
      <div style={{ position: "absolute", left: M, right: M, top: 770, display: "flex" }}>
        {secundarias.map((s, i) => (
          <div key={s.rotulo} {...e("subir", 5 + i, { flex: 1, paddingLeft: i ? 48 : 0, borderLeft: i ? "3px solid rgba(7,27,54,.22)" : "none", color: E.navy })}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
              <span style={{ fontFamily: DISPLAY, fontSize: 112, fontWeight: 800, lineHeight: 0.9, fontVariantNumeric: "tabular-nums" }}>
                <Numero texto={s.valor} />
              </span>
              <span style={{ fontSize: 32, fontWeight: 700 }}>{s.rotulo}</span>
            </div>
            {s.var ? <div style={{ marginTop: 8, fontSize: 26, fontWeight: 600, opacity: 0.85 }}>{s.var.texto} vs anterior</div> : null}
          </div>
        ))}
      </div>
    </Quadro>
  );
}

/** Um lugar do pódio, já no formato comum ao pódio da equipe e ao prêmio por critérios. */
interface Lugar {
  posicao: number;
  pessoas: { id: string; nome: string }[];
  principal: string;
  apoio: string[];
  empatados: number;
}

function PodioEsportivo({ titulo, rotulo, lugares, fotos, revelados, lateral }: { titulo: ReactNode; rotulo: ReactNode; lugares: Lugar[]; fotos: Record<string, string>; revelados?: number; lateral?: ReactNode }) {
  const { animar } = useContext(ContextoSlide);
  const ordemDeRevelar = [...lugares].sort((a, b) => b.posicao - a.posicao).map((d) => d.posicao);
  const aparece = (p: number) => revelados === undefined || ordemDeRevelar.indexOf(p) < revelados;
  const ordem = (lugares.length === 1 ? [1] : lugares.length === 2 ? [2, 1] : [2, 1, 3]).map((p) => lugares.find((d) => d.posicao === p)).filter((d): d is Lugar => !!d);
  const altura: Record<number, number> = { 1: 330, 2: 250, 3: 190 };
  // Sem animar (slide saindo na transição, ou animações desligadas): nada entra de novo.
  const comMovimento = animar;
  return (
    <Quadro tom="escuro" rodape={false} faixas="nenhuma">
      <Cabecalho tom="escuro" rotulo={rotulo} titulo={titulo} largura={lateral ? 1000 : 900} tamanho={96} />
      {lateral}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: A - 250, display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 20 }}>
        {ordem.map((d) => {
          const m = MEDALHA[d.posicao] ?? MEDALHA[3];
          const primeiro = d.posicao === 1;
          const dupla = d.pessoas.length > 1;
          const largura = primeiro ? 520 : 460;
          const foto = dupla ? (primeiro ? 210 : 180) : primeiro ? 300 : 240;
          const visivel = aparece(d.posicao);
          const h = altura[d.posicao] ?? 190;
          // Sem revelar no clique, os três sobem em sequência sozinhos: 3º, 2º e o 1º por último.
          const atraso = revelados === undefined && animar ? (3 - d.posicao) * 260 : 0;
          const comAtraso = (extra = 0): CSSProperties | undefined => (atraso ? { animationDelay: `${atraso + extra}ms` } : undefined);
          const entra = (classe: string) => (comMovimento ? classe : undefined);
          return (
            <div key={d.posicao} {...cliquePptx(ordemDeRevelar.indexOf(d.posicao) + 1)} style={{ width: largura, display: "flex", flexDirection: "column", alignItems: "center" }}>
              {visivel ? (
                <>
                  {/* Brilho atrás do campeão. */}
                  {primeiro ? <div aria-hidden="true" className={entra("esp-brilho")} style={{ ...comAtraso(700), position: "absolute", width: 760, height: 760, marginTop: -140, borderRadius: "50%", background: "radial-gradient(circle, rgba(227,168,18,.30), rgba(227,168,18,0) 62%)", pointerEvents: "none" }} /> : null}
                  <div className={entra("podio-revela")} {...marcaPptx("zoom", (3 - d.posicao) * 260 + 320)} style={{ position: "relative", display: "flex", gap: 24, ...comAtraso(320) }}>
                    {d.pessoas.map((p) => (
                      <div key={p.id} style={{ position: "relative" }}>
                        <Foto nome={p.nome} foto={fotos[p.id]} atletaId={p.id} raio="50%" fonte={foto * 0.34} style={{ width: foto, height: foto, boxShadow: `0 0 0 ${primeiro ? 10 : 8}px ${m.cor}, 0 24px 50px rgba(0,0,0,.45)` }} />
                      </div>
                    ))}
                    <Medalha posicao={d.posicao} tamanho={primeiro ? 112 : 92} className={entra("esp-medalha")} style={{ position: "absolute", right: dupla ? -30 : -14, bottom: -14, ...comAtraso(620) }} />
                  </div>
                  <div className={entra("podio-revela-texto")} {...marcaPptx("subir", (3 - d.posicao) * 260 + 520)} style={{ width: "100%", marginTop: 30, marginBottom: 22, textAlign: "center", ...comAtraso(520) }}>
                    {d.pessoas.map((p) => (
                      <Linha key={p.id} minimo={0.6} style={{ fontFamily: DISPLAY, fontSize: dupla ? 40 : primeiro ? 58 : 48, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: "#fff" }}>
                        {nomeCurto(p.nome, dupla ? 18 : 22)}
                      </Linha>
                    ))}
                    <div style={{ marginTop: 10, fontFamily: DISPLAY, fontSize: primeiro ? 56 : 48, fontWeight: 800, lineHeight: 1, color: m.cor }}>
                      <Numero texto={d.principal} />
                    </div>
                    {d.apoio.map((a) => (
                      <Linha key={a} minimo={0.75} style={{ marginTop: 6, fontSize: 24, fontWeight: 500, color: "rgba(255,255,255,.72)" }}>
                        {a}
                      </Linha>
                    ))}
                  </div>
                </>
              ) : (
                // Ainda não é a vez: o lugar fica marcado, a pessoa é surpresa.
                <div style={{ marginBottom: 22, width: foto, height: foto, borderRadius: "50%", border: `6px dashed ${m.cor}`, opacity: 0.55, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: foto * 0.42, fontWeight: 900, color: m.cor }}>?</div>
              )}
              <div
                className={visivel && comMovimento ? "esp-degrau" : undefined}
                style={{
                  ...comAtraso(),
                  position: "relative",
                  width: "100%",
                  height: h,
                  borderRadius: "18px 18px 0 0",
                  background: visivel ? `linear-gradient(180deg, ${m.cor}, ${m.escura})` : "rgba(255,255,255,.06)",
                  border: visivel ? "none" : `3px dashed ${m.cor}66`,
                  borderBottom: "none",
                  display: "flex",
                  justifyContent: "center",
                  paddingTop: 10,
                  overflow: "hidden",
                }}
              >
                <span style={{ fontFamily: DISPLAY, fontSize: primeiro ? 190 : 150, fontWeight: 900, lineHeight: 1, color: visivel ? "rgba(7,27,54,.42)" : `${m.cor}66` }}>{d.posicao}º</span>
                {visivel && d.empatados > 0 ? <span style={{ position: "absolute", bottom: 20, left: 0, right: 0, textAlign: "center", fontSize: 24, fontWeight: 700, color: E.navy }}>e mais {d.empatados} empatados</span> : null}
              </div>
            </div>
          );
        })}
      </div>
    </Quadro>
  );
}

function Destaques({ itens, desafios, periodo, pagina, paginas, fotos, titulo, revelar = "junto", revelados, moldura }: Extract<SlideDef, { tipo: "destaques" }> & { fotos: Record<string, string>; revelados?: number; moldura?: MolduraSlide }) {
  const aoVivo = revelados !== undefined && revelar !== "junto";
  // Só o slide ao vivo anima a revelação; a cópia que sai na transição fica parada.
  const { animar: animarRevelacao } = useContext(ContextoSlide);
  const visivel = (k: number) => !aoVivo || k < revelados!;
  const nomeTitulo = titulo ?? <T k="destaques.titulo" />;
  const extra = paginas > 1 ? `${pagina}/${paginas}` : undefined;
  const e = useEntrada();
  /** Ao vivo com revelação, quem manda é o clique; senão, a entrada do slide. */
  const junto = (tipo: Entrada, ordem: number, style: CSSProperties) => (aoVivo ? { style } : e(tipo, ordem, style));

  if (itens.length === 1) {
    const d = itens[0];
    const mostra = visivel(0);
    return (
      <Quadro tom="azul" moldura={moldura} pontos={false} rodapeEsquerda={860}>
        <div {...junto("esquerda", 0, { position: "absolute", left: 0, top: 0, width: 780, height: A, clipPath: "polygon(0 0, 100% 0, 84% 100%, 0 100%)", background: E.navy2 })}>
          {mostra ? (
            <Foto nome={d.atleta.nome} foto={fotos[d.atleta.id]} atletaId={d.atleta.id} fonte={260} respira style={{ width: "100%", height: "100%" }} />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 360, fontWeight: 900, color: "rgba(255,255,255,.18)" }}>?</div>
          )}
        </div>
        <div style={{ position: "absolute", left: 860, right: M, top: 0, bottom: 120, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <div {...e("aparece", 1, { fontSize: 26, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "rgba(255,255,255,.78)" })}>
            {nomeTitulo} · {periodo}
          </div>
          <div {...e("direita", 2)}>
            <Linha style={{ marginTop: 14, fontFamily: DISPLAY, fontSize: 72, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: E.lime }}>{d.titulo}</Linha>
          </div>
          {mostra ? (
            <>
              <div {...(aoVivo ? { className: animarRevelacao ? "podio-revela-texto" : undefined, style: { marginTop: 24, display: "flex", alignItems: "baseline", gap: 24 } } : e("impacto", 3, { marginTop: 24, display: "flex", alignItems: "baseline", gap: 24, transformOrigin: "left bottom" }))}>
                <span style={{ fontFamily: DISPLAY, fontSize: 300, fontWeight: 900, lineHeight: 0.82, color: E.lime, fontVariantNumeric: "tabular-nums" }}>
                  <Numero texto={d.valor} duracao={1100} />
                </span>
                <span style={{ maxWidth: 360, fontSize: 40, fontWeight: 700, lineHeight: 1.15 }}>{d.unidade}</span>
              </div>
              <div {...junto("direita", 5, {})}>
                <Linha style={{ marginTop: 40, fontFamily: DISPLAY, fontSize: 104, fontWeight: 800, lineHeight: 1, textTransform: "uppercase" }}>{nomeCurto(d.atleta.nome, 24)}</Linha>
              </div>
              <div {...junto("aparece", 6, { marginTop: 16, fontSize: 34, fontWeight: 500, lineHeight: 1.35, color: "rgba(255,255,255,.82)" })}>
                {modalidadeLabel[d.atleta.modalidade]} · {d.detalhe}
              </div>
            </>
          ) : (
            <div style={{ marginTop: 40, fontFamily: DISPLAY, fontSize: 120, fontWeight: 800, textTransform: "uppercase", color: "rgba(255,255,255,.35)" }}><T k="destaques.misterio" /></div>
          )}
        </div>
      </Quadro>
    );
  }

  const grade = itens.length >= 4;
  // Quatro cartões em 2×2 (no slide da equipe: a Corrida em cima, a Bike embaixo); cinco e seis em 3 colunas.
  const colunas = grade ? (itens.length === 4 ? 2 : 3) : itens.length;
  const comDesafios = desafios.length > 0;
  const topo = 280;
  const base = comDesafios ? 230 : 130;
  const linhas = Math.ceil(itens.length / colunas);
  // Categoria repetida no slide ("Treino mais longo" da Corrida e da Bike): diz de qual equipe é.
  const rotuloDe = (d: (typeof itens)[number]) => {
    const repetida = itens.filter((x) => x.titulo === d.titulo).length > 1;
    return repetida ? `${d.titulo} · ${modalidadeLabel[d.atleta.modalidade]}` : d.titulo;
  };
  /** Revelar com suspense: a carta fica virada até o clique, e então gira. */
  const virada = (k: number) => revelar === "suspense" && aoVivo && !visivel(k);
  const vira = (k: number) => (animarRevelacao && revelar === "suspense" && aoVivo && visivel(k) && k === revelados! - 1 ? "esp-vira" : undefined);
  const gap = grade ? 32 : 40;
  const alturaCartao = Math.floor((A - topo - base - gap * (linhas - 1)) / linhas);
  return (
    <Quadro tom="claro" moldura={moldura}>
      <Cabecalho tom="claro" rotulo={periodo} titulo={nomeTitulo} extra={extra} />
      <div style={{ position: "absolute", left: M, right: M, top: topo, height: A - topo - base, display: "grid", gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))`, gridAutoRows: alturaCartao, gap }}>
        {itens.map((d, k) => {
          const mostra = visivel(k);
          if (!mostra && revelar === "um") return <div key={d.id} aria-hidden="true" />;
          const anima = aoVivo && animarRevelacao ? "podio-revela" : undefined;
          // Um por clique: o cartão pula quando chega a vez. Senão, cartões entram em sequência.
          const entrada: { className?: string; style?: CSSProperties } = revelar === "um" && aoVivo ? { className: anima } : grade ? junto("subir", 1 + k * 0.8, {}) : junto("cresce", 1 + k * 1.5, {});
          // Carta virada: o cartão de verdade já está montado embaixo (foto carregada e decodificada),
          // coberto pela capa. No clique, a carta gira até a metade com a capa, e volta já mostrando o atleta.
          const saindo = !!vira(k);
          const capa =
            virada(k) || saindo ? (
              <div aria-hidden={!saindo} className={saindo ? "esp-capa-sai" : undefined} style={{ position: "absolute", inset: 0, zIndex: 3, borderRadius: "inherit", overflow: "hidden", background: `linear-gradient(150deg, ${E.navy2}, ${E.navy})`, display: "flex", flexDirection: grade ? "row" : "column", alignItems: "center", justifyContent: "center", gap: grade ? 36 : 28, padding: 28 }}>
                <div aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: "radial-gradient(rgba(255,255,255,.09) 2.2px, transparent 2.4px)", backgroundSize: "24px 24px" }} />
                <div aria-hidden="true" style={{ position: "absolute", inset: 14, borderRadius: grade ? 12 : 16, border: `2px solid ${E.lime}55` }} />
                <span aria-hidden="true" style={{ position: "relative", fontFamily: DISPLAY, fontSize: grade ? 170 : 260, fontWeight: 900, lineHeight: 0.8, color: "transparent", WebkitTextStroke: `4px ${E.lime}` }}>?</span>
                <span style={{ position: "relative", maxWidth: grade ? 360 : "100%", fontFamily: DISPLAY, fontSize: grade ? 44 : 52, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: "#fff", textAlign: grade ? "left" : "center", textWrap: "balance" } as CSSProperties}>{rotuloDe(d)}</span>
              </div>
            ) : null;
          // O número conta quando a carta vira (não escondido, embaixo da capa).
          const chaveNumero = virada(k) ? "virada" : "aberta";
          if (!grade) {
            // Cartão de atleta: a foto ocupa o cartão inteiro, o texto vem por cima, embaixo.
            // O enquadramento da foto se ajusta no editor ("Quem aparece" → Enquadrar).
            return (
              <div key={d.id} {...cliquePptx(k + 1)} className={vira(k) ?? entrada.className} style={{ position: "relative", minWidth: 0, borderRadius: 24, overflow: "hidden", background: E.navy2, boxShadow: "0 24px 50px rgba(7,27,54,.18)", ...(vira(k) ? {} : entrada.style) }}>
                <div style={{ position: "absolute", inset: 0 }}>
                  <Foto nome={d.atleta.nome} foto={fotos[d.atleta.id]} atletaId={d.atleta.id} fonte={180} style={{ width: "100%", height: "100%" }} />
                </div>
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "120px 32px 30px", background: "linear-gradient(180deg, rgba(7,27,54,0) 0%, rgba(7,27,54,.88) 42%, rgba(7,27,54,.96) 100%)", color: "#fff" }}>
                  <div style={{ display: "inline-block", padding: "6px 14px", borderRadius: 8, background: E.lime, color: E.navy, fontSize: 24, fontWeight: 700, maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{rotuloDe(d)}</div>
                  <div>
                    <div style={{ marginTop: 12, display: "flex", alignItems: "baseline", gap: 14 }}>
                      <span style={{ fontFamily: DISPLAY, fontSize: itens.length === 2 ? 150 : 128, fontWeight: 900, lineHeight: 0.9, color: E.lime, fontVariantNumeric: "tabular-nums" }}>
                        <Numero key={chaveNumero} texto={d.valor} />
                      </span>
                      <span style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{d.unidade}</span>
                    </div>
                    <Linha minimo={0.7} style={{ marginTop: 8, fontFamily: DISPLAY, fontSize: 56, fontWeight: 800, lineHeight: 1, textTransform: "uppercase" }}>
                      {nomeCurto(d.atleta.nome, 22)}
                    </Linha>
                    <div style={{ marginTop: 6, fontSize: 24, fontWeight: 500, lineHeight: 1.3, color: "rgba(255,255,255,.8)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{d.detalhe}</div>
                  </div>
                </div>
                {capa}
              </div>
            );
          }
          // Grade (4 a 6): foto encostada à esquerda, de cima a baixo do cartão.
          return (
            <div key={d.id} className={vira(k) ?? entrada.className} style={{ ...(vira(k) ? {} : entrada.style), position: "relative", minWidth: 0, display: "flex", borderRadius: 20, overflow: "hidden", background: "#fff", boxShadow: "0 1px 0 rgba(7,27,54,.06), 0 16px 36px rgba(7,27,54,.08)" }}>
              <div style={{ width: Math.round(alturaCartao * (colunas === 2 ? 0.9 : 0.78)), flexShrink: 0 }}>
                <Foto nome={d.atleta.nome} foto={fotos[d.atleta.id]} atletaId={d.atleta.id} fonte={72} style={{ width: "100%", height: "100%" }} />
              </div>
              <div style={{ flex: 1, minWidth: 0, padding: colunas === 2 ? "22px 36px" : "18px 24px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <div style={{ fontSize: colunas === 2 ? 28 : 24, fontWeight: 700, lineHeight: 1.15, color: E.azul }}>{rotuloDe(d)}</div>
                <div>
                  <div style={{ marginTop: 4, display: "flex", alignItems: "baseline", gap: 10, color: E.navy }}>
                    <span style={{ fontFamily: DISPLAY, fontSize: colunas === 2 ? 112 : 92, fontWeight: 900, lineHeight: 0.95, fontVariantNumeric: "tabular-nums" }}>
                      <Numero key={chaveNumero} texto={d.valor} />
                    </span>
                    <span style={{ fontSize: colunas === 2 ? 30 : 24, fontWeight: 700, lineHeight: 1.1 }}>{d.unidade}</span>
                  </div>
                  <Linha minimo={0.7} style={{ marginTop: 4, fontFamily: DISPLAY, fontSize: colunas === 2 ? 52 : 42, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: E.navy }}>
                    {nomeCurto(d.atleta.nome, 22)}
                  </Linha>
                  <div style={{ marginTop: 6, fontSize: colunas === 2 ? 26 : 24, fontWeight: 500, lineHeight: 1.25, color: E.cinza, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{d.detalhe}</div>
                </div>
              </div>
              {capa}
            </div>
          );
        })}
      </div>
      {comDesafios ? (
        <div style={{ position: "absolute", left: M, right: M, bottom: 128, height: 88, display: "flex", alignItems: "center", gap: 32, color: E.navy }}>
          <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: E.azul, whiteSpace: "nowrap" }}><T k="destaques.desafios" /></span>
          {desafios.slice(0, 3).map((d) => (
            <span key={d.titulo} style={{ display: "flex", alignItems: "baseline", gap: 12, paddingLeft: 32, borderLeft: `3px solid ${E.linha}`, minWidth: 0 }}>
              <span style={{ fontSize: 28, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 360 }}>{d.titulo}</span>
              <span style={{ fontFamily: DISPLAY, fontSize: 52, fontWeight: 800, lineHeight: 1 }}>{d.concluidos}</span>
              <span style={{ fontSize: 24, fontWeight: 500, color: E.cinza, whiteSpace: "nowrap" }}>de {d.participantes} concluíram</span>
            </span>
          ))}
        </div>
      ) : null}
    </Quadro>
  );
}

const SITUACAO = {
  fechado: { texto: "Fechado", cor: "#2f8f4e" },
  andamento: { texto: "Em andamento", cor: E.laranja },
  proximo: { texto: "Próximo", cor: E.azul },
} as const;

/**
 * Novidade: os desafios. À esquerda, como funciona em três passos (é uma
 * sequência de verdade); à direita, os desafios que vêm aí com a medalha, a
 * meta, as datas e os pontos de quem completar.
 */
function DesafiosEsportivo({ ano, desafios, restantes, moldura }: Extract<SlideDef, { tipo: "desafios" }> & { moldura?: MolduraSlide }) {
  const e = useEntrada();
  const passos: [ChaveTexto, ChaveTexto][] = [
    ["desafios.passo1", "desafios.passo1texto"],
    ["desafios.passo2", "desafios.passo2texto"],
    ["desafios.passo3", "desafios.passo3texto"],
  ];
  const n = Math.max(1, desafios.length);
  const topoLista = 352;
  const fimLista = A - 150 - (restantes > 0 ? 44 : 0);
  const gap = 20;
  const alturaCartao = Math.min(168, Math.floor((fimLista - topoLista - gap * (n - 1)) / n));
  const medalha = Math.min(112, alturaCartao - 36);
  return (
    <Quadro tom="escuro" moldura={moldura}>
      <Cabecalho
        tom="escuro"
        rotulo={<T k="desafios.sobretitulo" />}
        titulo={
          <>
            <T k="desafios.titulo" /> <span style={{ color: E.lime }}>{ano}</span>
          </>
        }
        largura={760}
      />
      <div {...e("aparece", 2, { position: "absolute", left: M, top: 262, width: 720, fontSize: 32, fontWeight: 500, lineHeight: 1.3, color: "rgba(255,255,255,.8)" })}>
        <T k="desafios.chamada" />
      </div>

      {/* Como funciona: três passos ligados por uma linha. */}
      <div style={{ position: "absolute", left: M, top: 400, width: 720 }}>
        <div aria-hidden="true" style={{ position: "absolute", left: 47, top: 60, bottom: 60, width: 4, borderRadius: 2, background: "linear-gradient(180deg, rgba(156,195,31,.7), rgba(156,195,31,.15))" }} />
        {passos.map(([titulo, texto], i) => (
          <div key={titulo} {...e("esquerda", 3 + i, { position: "relative", display: "flex", gap: 32, alignItems: "flex-start", marginTop: i ? 44 : 0 })}>
            <span style={{ width: 98, height: 98, flexShrink: 0, borderRadius: "50%", background: i === 2 ? E.lime : E.navy2, border: `4px solid ${E.lime}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: DISPLAY, fontSize: 60, fontWeight: 900, lineHeight: 1, color: i === 2 ? E.navy : E.lime }}>{i + 1}</span>
            <div style={{ minWidth: 0, paddingTop: 6 }}>
              <Linha style={{ fontFamily: DISPLAY, fontSize: 52, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: "#fff" }}>
                <T k={titulo} />
              </Linha>
              <div style={{ marginTop: 10, fontSize: 28, fontWeight: 500, lineHeight: 1.3, color: "rgba(255,255,255,.75)" }}>
                <T k={texto} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Os desafios que vêm aí. */}
      <div style={{ position: "absolute", left: 960, right: M, top: 284 }}>
        <div {...e("aparece", 3, { display: "flex", alignItems: "center", gap: 16, fontSize: 26, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: E.lime })}>
          <span style={{ width: 44, height: 6, borderRadius: 3, background: E.lime, flexShrink: 0 }} />
          <T k="desafios.lista" />
        </div>
      </div>
      <div style={{ position: "absolute", left: 960, right: M, top: topoLista, display: "flex", flexDirection: "column", gap }}>
        {desafios.length === 0 ? (
          <div {...e("cresce", 4, { height: 360, display: "flex", alignItems: "center", gap: 40, padding: "0 48px", borderRadius: 28, background: "rgba(255,255,255,.06)", border: "3px dashed rgba(156,195,31,.5)" })}>
            <MedalhaDeDesafio icone="estrela" nivel={4} conquistada tamanho={150} />
            <div style={{ fontFamily: DISPLAY, fontSize: 56, fontWeight: 800, lineHeight: 1.05, textTransform: "uppercase", color: "#fff" }}>
              <T k="desafios.vazio" />
            </div>
          </div>
        ) : (
          desafios.map((d, i) => (
            <div key={d.id} {...e("direita", 4 + i * 0.8, { height: alturaCartao, display: "flex", alignItems: "center", gap: 28, padding: "0 32px 0 24px", borderRadius: 22, background: "rgba(255,255,255,.07)", border: "2px solid rgba(255,255,255,.1)" })}>
              <MedalhaDeDesafio icone={d.icone} nivel={d.nivel} conquistada tamanho={medalha} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <Linha minimo={0.6} style={{ fontFamily: DISPLAY, fontSize: Math.min(50, alturaCartao * 0.32), fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: "#fff" }}>
                  {d.titulo}
                </Linha>
                <Linha minimo={0.7} style={{ marginTop: 8, fontSize: Math.min(28, alturaCartao * 0.19), fontWeight: 600, color: "rgba(255,255,255,.88)" }}>
                  {d.meta}
                </Linha>
                <Linha minimo={0.7} style={{ marginTop: 4, fontSize: Math.min(23, alturaCartao * 0.16), fontWeight: 500, color: "rgba(255,255,255,.62)" }}>
                  {`${d.quando} · ${d.quem}`}
                </Linha>
              </div>
              {d.pontos > 0 ? (
                <div style={{ flexShrink: 0, textAlign: "center", color: E.lime }}>
                  <div style={{ fontFamily: DISPLAY, fontSize: Math.min(76, alturaCartao * 0.5), fontWeight: 900, lineHeight: 0.9, fontVariantNumeric: "tabular-nums" }}>+{formatPontos(d.pontos)}</div>
                  <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>{d.pontos === 1 ? "ponto" : "pontos"}</div>
                </div>
              ) : (
                <div style={{ flexShrink: 0, fontSize: 22, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "rgba(255,255,255,.62)" }}>Medalha</div>
              )}
            </div>
          ))
        )}
        {restantes > 0 ? <div style={{ fontSize: 26, fontWeight: 600, color: "rgba(255,255,255,.7)" }}>{`+ ${restantes} ${restantes === 1 ? "desafio" : "desafios"} no app`}</div> : null}
      </div>
    </Quadro>
  );
}

function Regras({ regras, periodos, moldura }: Extract<SlideDef, { tipo: "regras" }> & { moldura?: MolduraSlide }) {
  const altura = Math.min(108, Math.floor(640 / Math.max(regras.length, 1)));
  const fonte = regras.length > 6 ? 30 : 34;
  const e = useEntrada();
  return (
    <Quadro tom="claro" moldura={moldura}>
      <Cabecalho tom="claro" rotulo={<T k="regras.criterios" />} titulo={<T k="regras.titulo" />} />
      <div style={{ position: "absolute", left: M, right: M, top: 300, display: "flex", gap: 80 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {regras.length === 0 ? <div style={{ fontSize: 34, color: E.cinza }}>Nenhum critério cadastrado.</div> : null}
          {regras.map((r, i) => (
            <div key={i} {...e("linha", 2 + i * 0.7, { height: altura, display: "flex", alignItems: "center", gap: 36, borderTop: i ? `2px solid ${E.linha}` : "none" })}>
              <span style={{ width: 200, flexShrink: 0, display: "flex", alignItems: "baseline", gap: 10, color: E.azul }}>
                <span style={{ fontFamily: DISPLAY, fontSize: 80, fontWeight: 900, lineHeight: 1 }}>+{formatPontos(r.pontos)}</span>
                <span style={{ fontSize: 24, fontWeight: 700 }}>{r.pontos === 1 ? "ponto" : "pontos"}</span>
              </span>
              <span style={{ flex: 1, minWidth: 0, fontSize: fonte, fontWeight: 600, lineHeight: 1.2, color: E.navy }}>
                {r.descricao}
                {r.modalidade !== "ambas" ? <span style={{ color: E.cinza, fontWeight: 500 }}> · {modalidadeLabel[r.modalidade]}</span> : null}
              </span>
            </div>
          ))}
        </div>
        {periodos.length > 0 ? (
          <div {...e("painel", 3, { width: 520, flexShrink: 0, padding: "34px 40px", borderRadius: 24, background: E.navy, color: "#fff", alignSelf: "flex-start" })}>
            <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: E.lime }}><T k="regras.periodos" /></div>
            {periodos.map((p, i) => (
              <div key={p.nome} style={{ marginTop: i ? 22 : 26, paddingTop: i ? 22 : 0, borderTop: i ? "2px solid rgba(255,255,255,.12)" : "none" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
                  <span style={{ fontFamily: DISPLAY, fontSize: 44, fontWeight: 800, lineHeight: 1, textTransform: "uppercase" }}>{p.nome}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 24, fontWeight: 700, whiteSpace: "nowrap" }}>
                    <span style={{ width: 14, height: 14, borderRadius: "50%", background: SITUACAO[p.situacao].cor }} />
                    {SITUACAO[p.situacao].texto}
                  </span>
                </div>
                <div style={{ marginTop: 6, fontSize: 24, fontWeight: 500, color: "rgba(255,255,255,.7)" }}>{p.intervalo}</div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </Quadro>
  );
}

function Agenda({ colunas, ano, moldura, imagens }: Extract<SlideDef, { tipo: "agenda" }> & { moldura?: MolduraSlide; imagens: Record<string, string> }) {
  const max = Math.max(1, ...colunas.map((c) => c.eventos.length));
  const linha = Math.min(150, Math.floor(620 / max) - 12);
  const compacta = linha < 90;
  const varias = colunas.length > 1;
  const e = useEntrada();
  return (
    <Quadro tom="claro" moldura={moldura}>
      <Cabecalho tom="claro" rotulo={`Agenda ${ano}`} titulo={<T k="agenda.titulo" />} />
      <div style={{ position: "absolute", left: M, right: M, top: 290, display: "flex", gap: 56 }}>
        {colunas.map((c, ci) => (
          <div key={c.titulo} style={{ flex: 1, minWidth: 0 }}>
            {varias ? <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: E.azul, marginBottom: 14 }}>{c.titulo}</div> : null}
            <div style={{ display: "flex", flexDirection: "column", gap: compacta ? 10 : 14 }}>
              {c.eventos.map((ev, i) => {
                const data = new Date(`${ev.data}T12:00:00`);
                const logo = ev.logo ? imagens[chaveLogoEvento(ev.id)] : undefined;
                const apagado = ev.feito || ev.cancelado;
                return (
                  <div key={ev.id} {...e("esquerda", 2 + ci + i * 0.6, { height: linha, display: "flex", alignItems: "center", gap: 24, padding: "0 28px 0 0", borderRadius: 14, background: "#fff", boxShadow: "0 10px 26px rgba(7,27,54,.07)", overflow: "hidden", opacity: ev.cancelado ? 0.55 : ev.feito ? 0.6 : 1 })}>
                    <span style={{ alignSelf: "stretch", width: 8, background: ev.cancelado ? "#c63d3d" : apagado ? E.linha : E.laranja, flexShrink: 0 }} />
                    <span style={{ width: compacta ? 96 : 132, flexShrink: 0, textAlign: "center", color: E.navy }}>
                      <span style={{ display: "block", fontFamily: DISPLAY, fontSize: compacta ? 52 : 72, fontWeight: 800, lineHeight: 0.9, textDecoration: ev.cancelado ? "line-through" : undefined }}>{ev.data.slice(8, 10)}</span>
                      <span style={{ display: "block", marginTop: 4, fontSize: 22, fontWeight: 700, textTransform: "uppercase", whiteSpace: "nowrap", color: E.cinza }}>
                        {MESES[data.getMonth()]}
                        {compacta ? "" : ` · ${SEMANA[data.getDay()]}`}
                      </span>
                    </span>
                    <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                      {logo ? (
                        // Logo própria do evento no lugar do nome.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={logo} alt={ev.titulo} style={{ display: "block", height: Math.min(linha - (compacta || !ev.local ? 20 : 46), 104), maxWidth: "100%", objectFit: "contain", objectPosition: "left center" }} />
                      ) : (
                        <Linha as="span" minimo={0.7} style={{ fontSize: compacta ? 26 : 32, fontWeight: 700, color: E.navy, textDecoration: ev.cancelado ? "line-through" : undefined }}>{ev.titulo}</Linha>
                      )}
                      {ev.local && !(logo && compacta) ? <Linha as="span" minimo={0.8} style={{ fontSize: 24, fontWeight: 500, color: E.cinza }}>{ev.adiadoDe && !ev.cancelado ? `Adiado · era ${ev.adiadoDe.slice(8, 10)}/${ev.adiadoDe.slice(5, 7)} · ${ev.local}` : ev.local}</Linha> : null}
                    </span>
                    {ev.cancelado ? (
                      <span style={{ flexShrink: 0, fontSize: 24, fontWeight: 700, color: "#c63d3d" }}>✕ Cancelado</span>
                    ) : ev.feito ? (
                      <span style={{ flexShrink: 0, fontSize: 24, fontWeight: 700, color: "#2f8f4e" }}>✓ Feito</span>
                    ) : ev.adiadoDe && !ev.local ? (
                      <span style={{ flexShrink: 0, fontSize: 22, fontWeight: 700, color: E.laranja }}>Adiado</span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Quadro>
  );
}

function Classificacao({ modalidade, colunas, pagina, paginas, temNovos, periodo, moldura }: Extract<SlideDef, { tipo: "classificacao" }> & { moldura?: MolduraSlide }) {
  const e = useEntrada();
  const nome = modalidade === "corrida" ? "Corrida" : "Bike";
  const linhasMax = Math.max(...colunas.map((c) => c.length));
  const topo = 268;
  const altura = Math.min(56, Math.floor((A - topo - 150) / (linhasMax + 1)));
  // Tabela inteira na fonte condensada: cabe o nome (sempre do mesmo tamanho) e os números alinham.
  const fonte = Math.min(34, Math.round(altura * 0.72));
  const margem = 72;
  const vao = 48;
  const grade = "58px minmax(0,1fr) 78px 82px 86px";
  const numero = (n: number, texto: string) => (n > 0 ? texto : <span style={{ color: "#b3c0d1" }}>–</span>);
  // Nome sempre no mesmo tamanho: nome e sobrenome; se ainda não couber, reticências.
  const nomeDaLinha = (n: string) => nomeCurto(n, 16);
  return (
    <Quadro tom="claro" moldura={moldura}>
      <Cabecalho tom="claro" rotulo={periodo} titulo={`Classificação · ${nome}`} extra={paginas > 1 ? `${pagina}/${paginas}` : undefined} tamanho={88} />
      <div style={{ position: "absolute", left: margem, right: margem, top: topo, display: "flex", gap: vao, alignItems: "flex-start" }}>
        {colunas.map((coluna, ci) => (
          <div key={ci} style={{ flex: 1, minWidth: 0 }}>
            <div {...e("aparece", 1, { display: "grid", gridTemplateColumns: grade, columnGap: 12, height: altura, alignItems: "center", fontFamily: DISPLAY, fontSize: 24, fontWeight: 700, letterSpacing: "0.06em", color: E.cinza, borderBottom: `3px solid ${E.navy}` })}>
              <span>POS</span>
              <span>ATLETA</span>
              <span style={{ textAlign: "right" }}>PONTOS</span>
              <span style={{ textAlign: "right" }}>TREINOS</span>
              <span style={{ textAlign: "right" }}>KM</span>
            </div>
            {coluna.map((l: LinhaResultado, i) => {
              const medalha = MEDALHA[l.posicao];
              return (
                <div
                  key={l.id}
                  {...e("linha", 1.5 + (ci * coluna.length + i) * 0.12, {
                    display: "grid",
                    gridTemplateColumns: grade,
                    columnGap: 12,
                    height: altura,
                    alignItems: "center",
                    fontFamily: DISPLAY,
                    fontSize: fonte,
                    fontVariantNumeric: "tabular-nums",
                    color: E.navy,
                    borderBottom: `1px solid ${E.linha}`,
                    background: medalha ? `linear-gradient(90deg, ${medalha.cor}22, transparent 70%)` : undefined,
                  })}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, color: medalha ? medalha.escura : E.navy }}>{l.posicao}º</span>
                  <span style={{ minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: medalha ? 700 : 600 }}>
                    {l.novo ? <span style={{ color: E.laranja }}>★ </span> : null}
                    {nomeDaLinha(l.nome)}
                  </span>
                  <span style={{ textAlign: "right", fontWeight: 800 }}>{numero(l.pontos, formatPontos(l.pontos))}</span>
                  <span style={{ textAlign: "right", fontWeight: 500 }}>{numero(l.treinos, String(l.treinos))}</span>
                  <span style={{ textAlign: "right", fontWeight: 500 }}>{numero(Math.round(l.km), kmInteiro(l.km))}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {temNovos ? (
        <div style={{ position: "absolute", left: margem, bottom: 104, fontSize: 24, fontWeight: 600, color: E.cinza }}>
          <span style={{ color: E.laranja }}>★</span> Novo atleta da {nome.toLowerCase()}
        </div>
      ) : null}
    </Quadro>
  );
}

function Pessoas({ titulo, rotulo, atletas, fotos, extra, moldura, selo }: { titulo: ReactNode; rotulo: ReactNode; atletas: { id: string; nome: string; modalidade: "corrida" | "bicicleta" }[]; fotos: Record<string, string>; extra?: string; moldura?: MolduraSlide; selo?: (id: string) => string | undefined }) {
  // Até 6: uma fileira de retratos. Mais que isso: duas fileiras equilibradas.
  const linhas = atletas.length <= 6 ? 1 : 2;
  const colunas = Math.max(1, Math.ceil(atletas.length / linhas));
  const larguraCartao = Math.min(340, Math.floor((L - 2 * M - (colunas - 1) * 36) / colunas));
  const alturaFoto = Math.min(Math.round(larguraCartao * 1.3), Math.floor((A - 290 - 150 - (linhas - 1) * 36) / linhas) - 100);
  const e = useEntrada();
  return (
    <Quadro tom="claro" moldura={moldura}>
      <Cabecalho tom="claro" rotulo={rotulo} titulo={titulo} extra={extra} />
      <div style={{ position: "absolute", left: M, right: M, top: 290, bottom: 150, display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", gap: 36 }}>
        {atletas.map((a, i) => (
          <div key={a.id} {...e("cresce", 1.5 + i * 0.5, { width: larguraCartao })}>
            <div style={{ position: "relative" }}>
              <Foto nome={a.nome} foto={fotos[a.id]} atletaId={a.id} raio={18} fonte={larguraCartao * 0.3} style={{ width: larguraCartao, height: alturaFoto }} />
              {selo?.(a.id) ? <span style={{ position: "absolute", left: 14, top: 14, padding: "8px 18px", borderRadius: 999, background: E.lime, color: E.navy, fontFamily: DISPLAY, fontSize: 32, fontWeight: 800, lineHeight: 1 }}>{selo(a.id)}</span> : null}
            </div>
            <Linha minimo={0.7} style={{ marginTop: 14, fontFamily: DISPLAY, fontSize: 40, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: E.navy }}>
              {nomeCurto(a.nome, 18)}
            </Linha>
            <div style={{ marginTop: 4, fontSize: 24, fontWeight: 600, color: E.azul }}>{modalidadeLabel[a.modalidade]}</div>
          </div>
        ))}
      </div>
    </Quadro>
  );
}

function Conteudo({ titulo, texto, imagem, estilo, moldura }: { titulo: string; texto: string; imagem?: string; estilo: EstiloLivre; moldura?: MolduraSlide }) {
  const linhas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
  const fonte = linhas.length > 7 ? 32 : linhas.length > 5 || imagem ? 36 : 42;
  const espaco = linhas.length > 6 ? 18 : 30;
  const paragrafo = estilo.lista === "paragrafo";
  const e = useEntrada();
  return (
    <Quadro tom="claro" moldura={moldura}>
      <Cabecalho tom="claro" titulo={titulo} />
      <div style={{ position: "absolute", left: M, right: M, top: 260, bottom: 140, display: "flex", flexDirection: estilo.imagemLado === "esquerda" ? "row-reverse" : "row", gap: 72, alignItems: "center" }}>
        {linhas.length ? (
          <ol style={{ margin: 0, padding: 0, listStyle: "none", flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: espaco }}>
            {linhas.map((l, i) => (
              <li key={i} {...e(paragrafo ? "subir" : "linha", 2 + i * 0.8, { display: "flex", alignItems: "baseline", gap: 32, paddingBottom: paragrafo ? 0 : espaco, borderBottom: paragrafo || i === linhas.length - 1 ? "none" : `2px solid ${E.linha}` })}>
                {paragrafo ? null : estilo.lista === "numerada" ? (
                  <span style={{ width: 84, flexShrink: 0, fontFamily: DISPLAY, fontSize: fonte * 1.6, fontWeight: 900, lineHeight: 0.8, color: E.lime }}>{String(i + 1).padStart(2, "0")}</span>
                ) : (
                  <span style={{ width: 18, height: 18, flexShrink: 0, borderRadius: 4, background: E.lime, transform: "translateY(-4px)" }} />
                )}
                <span style={{ fontSize: fonte, fontWeight: 500, lineHeight: 1.3, color: E.navy }}>
                  <TextoRico texto={l} cor={E.azul} />
                </span>
              </li>
            ))}
          </ol>
        ) : null}
        {imagem ? (
          <div {...e("painel", 2, { width: linhas.length ? 720 : "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imagem} alt="" style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 20, boxShadow: "0 24px 60px rgba(7,27,54,.18)" }} />
          </div>
        ) : null}
      </div>
    </Quadro>
  );
}

/** QR grande à direita, texto à esquerda: presença e aplicativo. */
function ComQr({ rotulo, linha1, linha2, qr, vazio, abaixo, lateral, moldura }: { rotulo: ReactNode; linha1: ReactNode; linha2: ReactNode; qr: string | null; vazio: string; abaixo?: ReactNode; lateral?: ReactNode; moldura?: MolduraSlide }) {
  const e = useEntrada();
  return (
    <Quadro tom="escuro" moldura={moldura} faixas="grandes">
      <div style={{ position: "absolute", left: M, top: 0, bottom: 0, width: 920, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div {...e("aparece", 0, { fontSize: 30, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: E.lime })}>{rotulo}</div>
        <div {...e("revela", 1)}>
          <Linha as="h2" style={{ margin: "16px 0 0", fontFamily: DISPLAY, fontSize: 150, fontWeight: 900, lineHeight: 0.9, textTransform: "uppercase", color: "#fff" }}>{linha1}</Linha>
        </div>
        <div {...e("revela", 2)}>
          <Linha style={{ fontFamily: DISPLAY, fontSize: 150, fontWeight: 900, lineHeight: 0.9, textTransform: "uppercase", color: E.lime }}>{linha2}</Linha>
        </div>
        {abaixo ? <div {...e("subir", 4, { marginTop: 40 })}>{abaixo}</div> : null}
      </div>
      <div {...e("impacto", 3, { position: "absolute", right: 200, top: 190, width: 600, height: 600, borderRadius: 32, background: "#fff", boxShadow: "0 30px 80px rgba(0,0,0,.4)", display: "flex", alignItems: "center", justifyContent: "center", outline: `10px solid ${E.lime}`, outlineOffset: 14 })}>
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="" style={{ width: 540, height: 540 }} />
        ) : (
          <div style={{ padding: 48, textAlign: "center", fontSize: 32, fontWeight: 600, color: E.cinza, lineHeight: 1.3 }}>{vazio}</div>
        )}
      </div>
      {lateral}
    </Quadro>
  );
}

function Obrigado({ moldura }: { moldura?: MolduraSlide }) {
  const e = useEntrada();
  return (
    <Quadro tom="escuro" moldura={moldura} faixas="grandes">
      <div style={{ position: "absolute", left: M, right: M, top: 150 }}>
        <div {...e("impacto", 0, { transformOrigin: "left center" })}>
          <Linha as="h2" style={{ margin: 0, fontFamily: DISPLAY, fontSize: 330, fontWeight: 900, lineHeight: 0.85, textTransform: "uppercase", color: "#fff" }}>
            <T k="obrigado.linha1" />
          </Linha>
        </div>
        <div {...e("revela", 4)}>
          <Linha style={{ marginTop: 10, fontFamily: DISPLAY, fontSize: 150, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: E.lime }}>
            <T k="obrigado.linha2" />
          </Linha>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/reuniao/logo-energisa.webp" alt="" {...e("aparece", 6, { position: "absolute", right: 64, top: 70, width: 200 })} />
    </Quadro>
  );
}

/** Com a palavra: chama quem vai falar ao vivo. Foto grande à esquerda; nome, cargo e uma linha de apoio. */
function Fala({ nome, cargo, apoio, foto, moldura }: { nome: string; cargo: string; apoio: string; foto?: string; moldura?: MolduraSlide }) {
  const e = useEntrada();
  const { animar } = useContext(ContextoSlide);
  const linha = apoio.trim();
  return (
    <Quadro tom="escuro" moldura={moldura} pontos={false} rodapeEsquerda={900}>
      <div {...e("esquerda", 0, { position: "absolute", left: 0, top: 0, width: 820, height: A, clipPath: "polygon(0 0, 100% 0, 84% 100%, 0 100%)", background: E.navy2 })}>
        <Foto nome={nome || "?"} foto={foto} fonte={260} respira style={{ width: "100%", height: "100%" }} />
      </div>
      <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} style={{ position: "absolute", inset: 0, pointerEvents: "none" }} aria-hidden="true">
        <line x1={820 + 14} y1={-10} x2={820 * 0.84 + 14} y2={A + 10} stroke={E.lime} strokeWidth={12} className={animar ? "esp-traco" : undefined} />
      </svg>
      <div style={{ position: "absolute", left: 900, right: M, top: 0, bottom: 120, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div {...e("aparece", 1, { display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: E.lime })}>
          <span style={{ width: 44, height: 6, borderRadius: 3, background: E.lime }} />
          Com a palavra
        </div>
        <div {...e("impacto", 2, { marginTop: 22, fontFamily: DISPLAY, fontSize: nome.length > 22 ? 140 : 180, fontWeight: 900, lineHeight: 0.88, textTransform: "uppercase", textWrap: "balance", transformOrigin: "left center" } as CSSProperties)}>{nome}</div>
        {cargo ? <div {...e("direita", 4, { marginTop: 28, fontSize: 44, fontWeight: 600, color: "#fff" })}>{cargo}</div> : null}
        {linha ? <div {...e("aparece", 5, { marginTop: 14, fontSize: 34, fontWeight: 500, lineHeight: 1.3, color: "rgba(255,255,255,.72)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" })}>{linha}</div> : null}
      </div>
    </Quadro>
  );
}

/** Contagem regressiva antes de começar (o relógio vem pronto do Clássico, que controla o tempo). */
export function ContagemEsportiva({ relogio, acabou, evento, qr, moldura }: { relogio: string; acabou: boolean; evento: { titulo: string; horario: string } | null; qr: string | null; moldura?: MolduraSlide }) {
  const e = useEntrada();
  return (
    <Quadro tom="escuro" moldura={moldura} faixas="grandes">
      <div style={{ position: "absolute", left: M, top: 0, bottom: 120, width: qr ? 1080 : L - 2 * M, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div {...e("esquerda", 0, { fontFamily: DISPLAY, fontSize: 96, fontWeight: 800, lineHeight: 1, textTransform: "uppercase", color: E.lime })}>{acabou ? <T k="contagem.fim" /> : <T k="contagem.linha1" />}</div>
        <div {...e("impacto", 1, { fontFamily: DISPLAY, fontSize: 380, fontWeight: 900, lineHeight: 0.9, color: "#fff", fontVariantNumeric: "tabular-nums", transformOrigin: "left center" })}>{relogio}</div>
        {evento ? <div {...e("aparece", 3, { marginTop: 18, fontSize: 36, fontWeight: 600, color: "rgba(255,255,255,.8)" })}>{`${evento.titulo} · ${evento.horario}`}</div> : null}
      </div>
      {qr ? (
        <div {...e("painel", 2, { position: "absolute", right: 150, top: 230, width: 480, padding: 34, borderRadius: 32, background: "#fff", color: E.navy, textAlign: "center", boxShadow: "0 30px 80px rgba(0,0,0,.4)" })}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="" style={{ width: 360, height: 360, display: "block", margin: "0 auto" }} />
          <div style={{ marginTop: 18, fontFamily: DISPLAY, fontSize: 48, fontWeight: 800, lineHeight: 1, textTransform: "uppercase" }}><T k="contagem.qr1" /></div>
          <div style={{ marginTop: 6, fontSize: 28, fontWeight: 600, color: E.azul }}><T k="contagem.qr2" /></div>
        </div>
      ) : null}
    </Quadro>
  );
}

/** Sorteio entre os presentes (estado e giro vêm do Clássico). */
export function SorteioEsportivo({
  presentes,
  cabecalho,
  detalhe,
  semNinguem,
  girando,
  revelado,
  anteriores,
  fotos,
  moldura,
}: {
  presentes: number;
  cabecalho?: string;
  detalhe?: string | null;
  /** Texto quando ninguém concorre (no lugar do "escaneie o QR"). */
  semNinguem?: string;
  girando: string | null;
  revelado?: { id: string; nome: string; modalidade: string };
  anteriores: { id: string; nome: string; grupo?: string }[];
  fotos: Record<string, string>;
  moldura?: MolduraSlide;
}) {
  const { animar } = useContext(ContextoSlide);
  return (
    <Quadro tom="escuro" moldura={moldura}>
      <Cabecalho tom="escuro" rotulo={cabecalho ?? (presentes === 0 ? "Registre sua presença para participar" : `Entre os ${presentes} ${presentes === 1 ? "presente" : "presentes"}`)} titulo={<T k="sorteio.titulo" />} />
      {detalhe ? <div style={{ position: "absolute", left: M, right: M, top: 250, textAlign: "center", fontSize: 32, fontWeight: 700, color: E.lime }}>{detalhe}</div> : null}
      <div style={{ position: "absolute", left: M, right: M, top: 290, bottom: anteriores.length ? 260 : 150, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        {girando ? (
          <div key={girando} className="numero-sobe" style={{ fontFamily: DISPLAY, fontSize: 170, fontWeight: 900, lineHeight: 1, textTransform: "uppercase", color: "rgba(255,255,255,.9)" }}>
            {nomeCurto(girando, 22)}
          </div>
        ) : revelado ? (
          <div style={{ display: "flex", alignItems: "center", gap: 72, textAlign: "left" }}>
            <div className={animar ? "podio-revela" : undefined} style={{ position: "relative" }}>
              <div aria-hidden="true" className={animar ? "esp-brilho" : undefined} style={{ position: "absolute", inset: -160, borderRadius: "50%", background: "radial-gradient(circle, rgba(156,195,31,.35), rgba(156,195,31,0) 65%)" }} />
              <Foto nome={revelado.nome} foto={fotos[revelado.id]} atletaId={revelado.id} raio="50%" fonte={120} style={{ width: 380, height: 380, boxShadow: `0 0 0 12px ${E.lime}, 0 30px 70px rgba(0,0,0,.5)` }} />
            </div>
            <div className={animar ? "podio-revela-texto" : undefined}>
              <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: E.lime }}><T k="sorteio.parabens" /></div>
              <div style={{ marginTop: 10, maxWidth: 900, fontFamily: DISPLAY, fontSize: 140, fontWeight: 900, lineHeight: 0.92, textTransform: "uppercase" }}>{nomeCurto(revelado.nome, 24)}</div>
              {revelado.modalidade ? <div style={{ marginTop: 14, fontSize: 34, fontWeight: 600, color: "rgba(255,255,255,.8)" }}>{revelado.modalidade}</div> : null}
            </div>
          </div>
        ) : (
          <div>
            <div style={{ fontFamily: DISPLAY, fontSize: 200, fontWeight: 900, lineHeight: 0.9, textTransform: "uppercase", color: E.lime }}><T k="sorteio.misterio" /></div>
            <div style={{ marginTop: 24, fontSize: 34, fontWeight: 500, color: "rgba(255,255,255,.8)" }}>{presentes === 0 ? (semNinguem ?? "Escaneie o QR code da reunião e confirme sua presença.") : semNinguem ? "Concorrem os atletas ativos do programa." : <T k="sorteio.regra" />}</div>
          </div>
        )}
      </div>
      {anteriores.length ? (
        <div style={{ position: "absolute", left: M, right: M, bottom: 130, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14 }}>
          {anteriores.map((p, i) => (
            <span key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 24px", borderRadius: 999, background: "rgba(255,255,255,.1)", fontSize: 28, fontWeight: 600 }}>
              <span style={{ fontFamily: DISPLAY, fontWeight: 800, color: E.lime }}>{i + 1}º</span>
              {p.grupo ? <span style={{ color: "rgba(255,255,255,.65)" }}>{p.grupo}</span> : null}
              {nomeCurto(p.nome, 20)}
            </span>
          ))}
        </div>
      ) : null}
    </Quadro>
  );
}

/** Enquete ao vivo: a opção que lidera em lime, as outras em azul. */
export function EnqueteEsportiva({
  pergunta,
  opcoes,
  votos,
  pct,
  total,
  maior,
  situacao,
  qr,
  moldura,
}: {
  pergunta: string;
  opcoes: string[];
  votos: number[];
  pct: number[];
  total: number;
  maior: number;
  situacao: "nova" | "aberta" | "encerrada";
  qr: string | null;
  moldura?: MolduraSlide;
}) {
  const e = useEntrada();
  const altura = opcoes.length > 4 ? 92 : 112;
  return (
    <Quadro tom="claro" moldura={moldura}>
      <div {...e("esquerda", 0, { position: "absolute", left: M, top: 76, right: 700 })}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: situacao === "aberta" ? "#2f8f4e" : E.azul }}>
          {situacao === "aberta" ? <span className="pulso-ao-vivo" style={{ width: 16, height: 16, borderRadius: "50%", background: "#2f8f4e" }} /> : <span style={{ width: 44, height: 6, borderRadius: 3, background: E.lime }} />}
          {situacao === "aberta" ? "Votação aberta" : situacao === "encerrada" ? "Resultado da enquete" : "Enquete"}
        </div>
        <div style={{ marginTop: 16, fontFamily: DISPLAY, fontSize: pergunta.length > 70 ? 64 : 80, fontWeight: 800, lineHeight: 0.98, textTransform: "uppercase", color: E.navy, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{pergunta}</div>
      </div>
      <div style={{ position: "absolute", left: M, right: 700, top: pergunta.length > 40 ? 420 : 340, bottom: 140, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
        {opcoes.map((o, i) => {
          const lider = total > 0 && votos[i] === maior;
          return (
            <div key={o} {...e("linha", 2 + i * 0.8, { position: "relative", height: altura, borderRadius: 16, background: "#fff", overflow: "hidden", boxShadow: "0 8px 22px rgba(7,27,54,.06)" })}>
              <div style={{ position: "absolute", inset: 0, width: `${total ? (votos[i] / total) * 100 : 0}%`, background: lider ? E.lime : "#cfe0f3", transition: "width .6s cubic-bezier(.2,.7,.2,1)" }} />
              <div style={{ position: "relative", height: "100%", display: "flex", alignItems: "center", gap: 24, padding: "0 30px" }}>
                <Linha minimo={0.7} style={{ flex: "1 1 0", minWidth: 0, width: "auto", fontSize: opcoes.length > 4 ? 34 : 40, fontWeight: 700, color: E.navy }}>{o}</Linha>
                <span style={{ fontFamily: DISPLAY, fontSize: opcoes.length > 4 ? 56 : 68, fontWeight: 800, color: E.navy, fontVariantNumeric: "tabular-nums" }}>{pct[i]}%</span>
                <span style={{ width: 120, textAlign: "right", fontSize: 24, fontWeight: 600, color: E.cinza, fontVariantNumeric: "tabular-nums" }}>{votos[i]} {votos[i] === 1 ? "voto" : "votos"}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div {...e("painel", 2, { position: "absolute", right: 96, top: 120, width: 520, bottom: 150, borderRadius: 28, background: E.navy, color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 34, textAlign: "center" })}>
        {situacao === "aberta" && qr ? (
          <>
            <div style={{ padding: 20, borderRadius: 20, background: "#fff" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="" style={{ width: 340, height: 340, display: "block" }} />
            </div>
            <div style={{ marginTop: 18, fontFamily: DISPLAY, fontSize: 48, fontWeight: 800, textTransform: "uppercase", color: E.lime }}>Vote pelo app</div>
          </>
        ) : (
          <div style={{ fontSize: 32, fontWeight: 600, lineHeight: 1.3, color: "rgba(255,255,255,.8)" }}>{situacao === "nova" ? "O QR code aparece quando a votação abrir." : "Votação encerrada."}</div>
        )}
        <div style={{ marginTop: 22, display: "flex", alignItems: "baseline", gap: 12 }}>
          <span key={total} className="numero-sobe" style={{ fontFamily: DISPLAY, fontSize: 110, fontWeight: 900, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{total}</span>
          <span style={{ fontSize: 32, fontWeight: 700 }}>{total === 1 ? "voto" : "votos"}</span>
        </div>
      </div>
    </Quadro>
  );
}

// ---------------- ponto de entrada ----------------

export interface DadosEsportivo {
  slide: SlideDef;
  fotos: Record<string, string>;
  imagens: Record<string, string>;
  qrPresenca: string | null;
  presencaSemPermissao: boolean;
  qrApp: string | null;
  urlApp: string;
  presentes?: number | null;
  passo?: number;
  moldura?: MolduraSlide;
}

/** O slide no estilo Esportivo, ou null quando o tipo ainda não tem desenho próprio (fica o Clássico). */
export function slideEsportivo({ slide, fotos, imagens, qrPresenca, presencaSemPermissao, qrApp, urlApp, presentes, passo, moldura }: DadosEsportivo): ReactNode | null {
  switch (slide.tipo) {
    case "capa":
      return <Capa ano={slide.ano} meses={slide.meses} />;
    case "divisoria":
      // Divisória escrita pelo comitê: o fundo escolhido no "Formatar" decide qual foto entra.
      return <Divisoria sobretitulo={slide.sobretitulo} titulo={slide.titulo} subtitulo={slide.subtitulo} fundo={slide.estilo && slide.estilo.fundo in ARTE.secao ? (slide.estilo.fundo as FundoDivisoria) : slide.fundo} moldura={moldura} chaves={slide.chaves} />;
    case "totais":
      return <Totais {...slide} moldura={moldura} />;
    case "podio": {
      const lugares: Lugar[] = slide.podio.map((d) => ({
        posicao: d.posicao,
        pessoas: d.atletas.map((a) => ({ id: a.id, nome: a.nome })),
        principal: `${formatPontos(d.atletas[0]?.pontos ?? 0)} pts`,
        // Dados escolhidos pelo comitê (ou, sem escolha, treinos e km).
        apoio:
          d.atletas.length !== 1
            ? []
            : slide.detalhes
              ? (slide.detalhes.linhas[d.atletas[0].id] ?? []).filter(Boolean)
              : [`${d.atletas[0].treinos} ${d.atletas[0].treinos === 1 ? "treino" : "treinos"} · ${kmInteiro(d.atletas[0].km)} km`],
        empatados: Math.max(0, d.total - d.atletas.length),
      }));
      return (
        <PodioEsportivo
          rotulo={`Pódio · ${slide.periodo}`}
          titulo={
            <>
              <T k="premiacao.podio" /> {slide.modalidade === "corrida" ? "Corrida" : "Bike"}
            </>
          }
          lugares={lugares}
          fotos={fotos}
          revelados={passo}
          lateral={slide.detalhes?.criterio ? <CriterioDoPodio /> : null}
        />
      );
    }
    case "premio": {
      const nomeEquipe = slide.equipe === "todas" ? "Corrida e bike" : slide.equipe === "corrida" ? "Corrida" : "Bike";
      const grupo = slide.sexo === "F" ? " · Feminino" : slide.sexo === "M" ? " · Masculino" : "";
      const lugares: Lugar[] = slide.colocados.map((c) => ({
        posicao: c.posicao,
        pessoas: [{ id: c.atleta.id, nome: c.atleta.nome }],
        principal: c.valores[0] ?? "",
        apoio: c.valores.slice(1, 3),
        empatados: 0,
      }));
      const varios = slide.criterios.length > 1;
      return (
        <PodioEsportivo
          rotulo={`${nomeEquipe}${grupo} · ${slide.periodo}`}
          titulo={slide.titulo}
          lugares={lugares}
          fotos={fotos}
          revelados={passo}
          lateral={
            varios ? (
              <div style={{ position: "absolute", right: 64, top: 76, width: 520, padding: "24px 30px", borderRadius: 20, background: "rgba(255,255,255,.07)", border: "2px solid rgba(255,255,255,.12)" }}>
                <div style={{ fontSize: 24, fontWeight: 700, color: "rgba(255,255,255,.75)" }}><T k="premio.criterios" /></div>
                {slide.criterios.map((c) => (
                  <div key={c.rotulo} style={{ marginTop: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, fontSize: 26, fontWeight: 600 }}>
                      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.rotulo}</span>
                      <span style={{ fontFamily: DISPLAY, fontSize: 32, fontWeight: 800, color: E.lime }}>{c.peso}%</span>
                    </div>
                    <div style={{ marginTop: 6, height: 8, borderRadius: 4, background: "rgba(255,255,255,.12)" }}>
                      <div style={{ width: `${c.peso}%`, height: "100%", borderRadius: 4, background: E.lime }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : null
          }
        />
      );
    }
    case "destaques":
      return <Destaques {...slide} fotos={fotos} revelados={passo} moldura={moldura} />;
    case "regras":
      return <Regras {...slide} moldura={moldura} />;
    case "agenda":
      return <Agenda {...slide} moldura={moldura} imagens={imagens} />;
    case "classificacao":
      return <Classificacao {...slide} moldura={moldura} />;
    case "novos":
      return (
        <Pessoas
          rotulo={<T k="novos.sobretitulo" />}
          titulo={<T k="novos.cabecalho" />}
          atletas={slide.atletas}
          fotos={fotos}
          extra={[`${slide.atletas.length} ${slide.atletas.length === 1 ? "atleta" : "atletas"}`, slide.paginas > 1 ? `${slide.pagina}/${slide.paginas}` : ""].filter(Boolean).join("  ·  ")}
          moldura={moldura}
        />
      );
    case "aniversariantes": {
      const dia = new Map(slide.atletas.map((a) => [a.id, a.dia]));
      return (
        <Pessoas
          rotulo={<T k="aniversariantes.sobretitulo" />}
          titulo={<T k="aniversariantes.titulo" />}
          atletas={slide.atletas}
          fotos={fotos}
          selo={(id) => dia.get(id)}
          extra={slide.paginas > 1 ? `${slide.pagina}/${slide.paginas}` : undefined}
          moldura={moldura}
        />
      );
    }
    case "conteudo":
      return <Conteudo titulo={slide.titulo} texto={slide.texto} imagem={slide.imagemId ? imagens[slide.imagemId] : undefined} estilo={slide.estilo} moldura={moldura} />;
    case "presenca":
      return (
        <ComQr
          rotulo={slide.evento ? `${slide.evento.titulo} · ${slide.evento.horario}` : "Reunião do comitê"}
          linha1={<T k="presenca.linha1" />}
          linha2={<T k="presenca.linha2" />}
          qr={qrPresenca}
          vazio={slide.evento ? (presencaSemPermissao ? "Para mostrar o QR ao vivo, apresente com um acesso que tenha a permissão Eventos." : "Preparando o QR code…") : "Escolha a reunião da agenda para mostrar o QR code."}
          abaixo={
            <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
              {slide.pontos ? (
                <span style={{ padding: "14px 30px", borderRadius: 999, background: E.lime, color: E.navy, fontSize: 34, fontWeight: 700 }}>
                  Vale {formatPontos(slide.pontos)} {slide.pontos === 1 ? "ponto" : "pontos"}
                </span>
              ) : null}
              {typeof presentes === "number" ? (
                <span style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
                  <span className="pulso-ao-vivo" style={{ width: 18, height: 18, borderRadius: "50%", background: "#3cc46b", alignSelf: "center" }} />
                  <span key={presentes} className="numero-sobe" style={{ fontFamily: DISPLAY, fontSize: 96, fontWeight: 900, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{presentes}</span>
                  <span style={{ fontSize: 32, fontWeight: 600, color: "rgba(255,255,255,.8)" }}>{presentes === 1 ? "presente" : "presentes"}</span>
                </span>
              ) : null}
            </div>
          }
          moldura={moldura}
        />
      );
    case "desafios":
      return <DesafiosEsportivo {...slide} moldura={moldura} />;
    case "app":
      return (
        <ComQr
          rotulo={<T k="app.sobretitulo" />}
          linha1={<T k="app.linha1" />}
          linha2={<T k="app.linha2" />}
          qr={qrApp}
          vazio=""
          abaixo={<div style={{ fontSize: 36, fontWeight: 600, color: "rgba(255,255,255,.85)" }}>{urlApp}</div>}
          moldura={moldura}
        />
      );
    case "obrigado":
      return <Obrigado moldura={moldura} />;
    case "fala":
      return <Fala nome={slide.nome} cargo={slide.cargo} apoio={slide.frase} foto={slide.imagemId ? imagens[slide.imagemId] : undefined} moldura={moldura} />;
    case "personalizado": {
      const f = slide.fundo;
      const tom: Tom = f.tipo === "claro" ? "claro" : f.tipo === "cor" ? (fundoEscuro(f.cor) ? "escuro" : "claro") : "escuro";
      const imagem = f.tipo === "imagem";
      return (
        <Quadro tom={tom} moldura={moldura} fundo={f.tipo === "cor" ? f.cor : undefined} pontos={!imagem} faixas={imagem ? "nenhuma" : "cantos"}>
          {imagem ? <FundoDeImagem src={f.imagemId ? imagens[f.imagemId] : undefined} escurecer={f.escurecer} /> : null}
          <ElementosDoSlide elementos={slide.elementos} fotos={fotos} imagens={imagens} passo={passo} paleta={tom === "claro" ? PALETA_CLARA : PALETA_ESCURA} />
        </Quadro>
      );
    }
    default:
      return null;
  }
}

