"use client";

import { createContext, useContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { formatPontos } from "@/lib/format";
import { textoDoSlide, type ChaveTexto, type Enquadramento } from "@/lib/reuniaoResultados";

/** Peças comuns aos dois estilos de slide (Clássico e Esportivo). */

/** Onde o slide está na apresentação: vai no rodapé do estilo Esportivo. */
export interface MolduraSlide {
  atual: number;
  total: number;
  /** "Reunião de resultados · 3º trimestre 2026". */
  rodape: string;
  /** Número da seção, nas aberturas de seção (1, 2, 3…). */
  secao?: number;
}

/** Fonte e estilo da apresentação, e se os elementos entram animados (só ao vivo). */
export const ContextoSlide = createContext<{ familia?: string; animar: boolean; textos?: Record<string, string>; esportivo?: boolean; moldura?: MolduraSlide; enquadramentos?: Record<string, Enquadramento> }>({ animar: false });

/** Texto fixo do slide, trocável pelo comitê no roteiro. */
export function T({ k }: { k: ChaveTexto }) {
  const { textos, esportivo } = useContext(ContextoSlide);
  return <>{textoDoSlide(textos, k, esportivo)}</>;
}

/**
 * Uma linha de título que nunca sai do espaço: mede o texto e, se passar da
 * largura disponível (fonte mais larga, nome comprido), diminui o tamanho até
 * caber. Ocupa a largura do container; o alinhamento vem do text-align.
 */
export function Linha({
  style,
  children,
  as: Tag = "div",
  className,
  minimo = 0.45,
}: {
  style: CSSProperties;
  children: ReactNode;
  as?: "div" | "h1" | "h2" | "span";
  className?: string;
  /** Até quanto pode diminuir (fração do tamanho). Abaixo disso, corta com reticências. */
  minimo?: number;
}) {
  const ref = useRef<HTMLElement>(null);
  const { familia } = useContext(ContextoSlide);
  const base = typeof style.fontSize === "number" ? style.fontSize : 0;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !base) return;
    let vivo = true;
    const ajustar = () => {
      if (!vivo) return;
      el.style.fontSize = `${base}px`;
      const disponivel = el.clientWidth;
      const natural = el.scrollWidth;
      if (disponivel > 0 && natural > disponivel + 1) el.style.fontSize = `${Math.max(12, Math.floor(base * Math.max(minimo, disponivel / natural)))}px`;
    };
    ajustar();
    // A fonte da apresentação pode chegar depois: mede de novo quando carregar.
    void document.fonts?.ready.then(ajustar);
    return () => {
      vivo = false;
    };
  }, [base, children, familia, minimo]);
  return (
    <Tag ref={ref as never} className={className} style={{ ...style, display: "block", width: style.width ?? "100%", maxWidth: "100%", whiteSpace: "nowrap", ...(minimo > 0.45 ? { overflow: "hidden", textOverflow: "ellipsis" } : {}) }}>
      {children}
    </Tag>
  );
}

/** Km inteiro com milhar ("1.370"): o mesmo formato em pódio, tabela e totais. */
export const kmInteiro = (km: number) => formatPontos(Math.round(km));

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);
/** "Amanda Cristina de Almeida Prado" → "Amanda Prado"; nomes curtos ficam inteiros. */
export function nomeCurto(nome: string, limite = 22) {
  const limpo = nome.trim().replace(/\s+/g, " ");
  if (limpo.length <= limite) return limpo;
  const partes = limpo.split(" ").filter((p) => !PARTICULAS.has(p.toLowerCase()));
  return partes.length >= 2 ? `${partes[0]} ${partes[partes.length - 1]}` : limpo;
}

