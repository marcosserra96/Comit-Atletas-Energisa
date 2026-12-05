"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export type ItemDoMenu =
  | {
      rotulo: string;
      icone?: ReactNode;
      /** "Ctrl+C", mostrado à direita. */
      atalho?: string;
      onClick: () => void;
      disabled?: boolean;
      perigo?: boolean;
    }
  | "separador";

export interface MenuAberto {
  x: number;
  y: number;
  itens: ItemDoMenu[];
}

/**
 * Menu do botão direito, como no PowerPoint: abre onde o mouse está (sem sair
 * da tela), fecha com Esc, clique fora, rolagem ou ao escolher. Setas para
 * cima e para baixo andam pelas opções.
 */
export function MenuDeContexto({ menu, onFechar }: { menu: MenuAberto | null; onFechar: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  // Os itens podem vir novos a cada desenho; o menu só "abre de novo" quando muda de lugar.
  const aberto = !!menu;
  const mx = menu?.x ?? 0;
  const my = menu?.y ?? 0;

  useLayoutEffect(() => {
    if (!aberto || !caixa.current) return;
    const { offsetWidth: l, offsetHeight: a } = caixa.current;
    setPos({ x: Math.max(4, Math.min(mx, window.innerWidth - l - 4)), y: Math.max(4, Math.min(my, window.innerHeight - a - 4)) });
    caixa.current.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [aberto, mx, my]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) onFechar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onFechar();
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      e.stopPropagation();
      const botoes = [...(caixa.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
      const i = botoes.indexOf(document.activeElement as HTMLButtonElement);
      const j = e.key === "ArrowDown" ? (i + 1) % botoes.length : (i - 1 + botoes.length) % botoes.length;
      botoes[j]?.focus();
    };
    const fechar = () => onFechar();
    window.addEventListener("pointerdown", fora, true);
    window.addEventListener("keydown", tecla, true);
    window.addEventListener("resize", fechar);
    window.addEventListener("scroll", fechar, true);
    return () => {
      window.removeEventListener("pointerdown", fora, true);
      window.removeEventListener("keydown", tecla, true);
      window.removeEventListener("resize", fechar);
      window.removeEventListener("scroll", fechar, true);
    };
  }, [aberto, onFechar]);

  if (!menu || typeof document === "undefined") return null;
  return createPortal(
    <div
      ref={caixa}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[90] min-w-56 rounded-[var(--radius)] border border-border bg-bg-card py-1 shadow-xl"
      style={{ left: pos?.x ?? menu.x, top: pos?.y ?? menu.y, visibility: pos ? "visible" : "hidden" }}
    >
      {menu.itens.map((item, i) =>
        item === "separador" ? (
          <div key={`s${i}`} role="separator" className="my-1 h-px bg-border" />
        ) : (
          <button
            key={item.rotulo}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              onFechar();
              item.onClick();
            }}
            className={cn(
              "flex min-h-8 w-full items-center gap-2.5 px-3 text-left text-sm outline-none disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4",
              item.perigo ? "text-text hover:bg-danger/10 hover:text-danger focus:bg-danger/10 focus:text-danger" : "text-text hover:bg-bg-inset focus:bg-bg-inset",
            )}
          >
            <span className={cn("flex w-4 shrink-0 justify-center", item.perigo ? "" : "text-text-light")}>{item.icone}</span>
            <span className="min-w-0 flex-1 truncate">{item.rotulo}</span>
            {item.atalho ? <span className="shrink-0 text-xs text-text-muted">{item.atalho}</span> : null}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}
