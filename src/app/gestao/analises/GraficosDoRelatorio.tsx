"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumero } from "@/lib/format";
import type { Cartao, ColunaDoQuadro, LinhaDoQuadro, QuadroCalculado } from "@/lib/analises/relatorio";

/*
 * Os gráficos do relatório das Análises (SVG feito à mão, sem biblioteca):
 * cartões, barras, colunas (lado a lado e empilhadas), linha, rosca, pódio,
 * mapa de calor e dispersão. Cor por série em ordem fixa; marcas finas;
 * grade discreta; legenda sempre que há mais de uma série; valor ao passar o
 * mouse (ou tocar).
 */

/** Cores das séries, sempre nesta ordem (a 1ª é a cor do portal). */
export const CORES = ["#0a7fa0", "#e0782a", "#6a55c2", "#3d9a4a", "#c23f78", "#1f3f73", "#a07d12", "#6b7a90"];

type Formatavel = Pick<ColunaDoQuadro, "unidade" | "casas" | "papel"> & { medida?: string };

export function formatar(c: Formatavel, valor: number | null | undefined) {
  if (valor == null) return "—";
  const sinal = valor < 0 ? "−" : c.papel === "variacao" && valor > 0 ? "+" : "";
  const v = Math.abs(valor);
  if (c.unidade === "%") return `${sinal}${formatNumero(v, c.papel === "variacao" ? 1 : c.casas)}${c.papel === "variacao" && c.medida === "aderencia" ? " p.p." : "%"}`;
  if (c.unidade === "km") return `${sinal}${formatNumero(v, c.casas)} km`;
  if (c.unidade === "pts") return `${sinal}${formatNumero(v, c.casas)} pts`;
  return `${sinal}${formatNumero(v, c.casas)}`;
}

/** Largura do espaço do gráfico (acompanha a tela). */
function useLargura() {
  const ref = useRef<HTMLDivElement>(null);
  const [l, setL] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setL(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, largura: l };
}

/** Escala "bonita" do eixo: 0 até um teto redondo, com 4 a 5 marcas. */
export function escalaDoEixo(maximo: number, minimo = 0) {
  const alcance = Math.max(maximo - Math.min(0, minimo), 1e-9);
  const bruto = alcance / 4;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto) ?? 10 * pot;
  const baixo = Math.min(0, Math.floor(minimo / passo) * passo);
  const alto = Math.max(passo, Math.ceil(maximo / passo) * passo);
  const marcas: number[] = [];
  for (let v = baixo; v <= alto + passo / 2; v += passo) marcas.push(Math.round(v * 1e6) / 1e6);
  return { baixo, alto, marcas };
}

const compacto = (v: number) => (Math.abs(v) >= 1000 ? `${formatNumero(v / 1000, Math.abs(v) >= 10000 ? 0 : 1)} mil` : formatNumero(v, Number.isInteger(v) ? 0 : 1));

function Legenda({ series }: { series: { rotulo: string; cor: string }[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-secondary">
      {series.map((s) => (
        <li key={s.rotulo} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: s.cor }} aria-hidden="true" />
          {s.rotulo}
        </li>
      ))}
    </ul>
  );
}

/** Caixinha do valor ao passar o mouse. */
function Dica({ x, y, largura, children }: { x: number; y: number; largura: number; children: ReactNode }) {
  const esquerda = Math.max(4, Math.min(largura - 180, x - 90));
  return (
    <div className="pointer-events-none absolute z-10 w-[180px] rounded-[var(--radius)] border border-border bg-bg-card px-2.5 py-1.5 text-xs shadow-lg" style={{ left: esquerda, top: Math.max(0, y - 8), transform: "translateY(-100%)" }}>
      {children}
    </div>
  );
}

const colunaDe = (q: QuadroCalculado, id: string) => q.colunas.find((c) => c.id === id);

// ---------- cartões ----------

export function Cartoes({ cartoes }: { cartoes: Cartao[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
      {cartoes.map((c) => {
        const variacao = c.valor != null && c.anterior != null && c.anterior !== 0 ? ((c.valor - c.anterior) / Math.abs(c.anterior)) * 100 : null;
        return (
          <div key={c.id} className="rounded-[var(--radius)] border border-border bg-bg-inset/40 px-3.5 py-3">
            <p className="text-xs font-medium text-text-light">{c.rotulo}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-text">{formatar({ unidade: c.unidade, casas: c.casas, papel: "valor" }, c.valor)}</p>
            {variacao != null ? (
              <p className={cn("mt-0.5 text-xs font-semibold tabular-nums", variacao > 0 ? "text-success" : variacao < 0 ? "text-danger" : "text-text-light")}>
                {variacao > 0 ? "+" : variacao < 0 ? "−" : ""}
                {formatNumero(Math.abs(variacao), 0)}% <span className="font-normal text-text-light">vs. antes ({formatar({ unidade: c.unidade, casas: c.casas, papel: "valor" }, c.anterior)})</span>
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

// ---------- barras deitadas ----------

export function BarrasDeitadas({ q }: { q: QuadroCalculado }) {
  const col = q.colunaDoGrafico ? colunaDe(q, q.colunaDoGrafico) : null;
  if (!col) return null;
  const valores = q.linhas.map((l) => l.valores[col.id] ?? 0);
  const maior = Math.max(...valores.map(Math.abs), 0);
  if (!maior) return null;
  return (
    <figure className="flex flex-col gap-1.5" aria-label={`Barras de ${col.rotulo}`}>
      {q.linhas.map((l, i) => {
        const novoGrupo = l.grupo && l.grupo !== q.linhas[i - 1]?.grupo;
        const negativo = valores[i] < 0;
        return (
          <div key={l.chave}>
            {novoGrupo ? <p className={cn("text-xs font-bold uppercase tracking-wide text-text-light", i > 0 && "mt-2")}>{l.grupo}</p> : null}
            <div className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-2 text-sm">
              <span className="truncate text-text" title={l.rotulo}>
                {l.posicao ? <span className="mr-1 font-semibold tabular-nums text-text-light">{l.posicao}º</span> : null}
                {l.rotulo}
              </span>
              <span className="h-4 overflow-hidden rounded-[3px] bg-bg-inset">
                <span className="block h-full rounded-r-[4px]" style={{ width: `${(Math.abs(valores[i]) / maior) * 100}%`, background: negativo ? "var(--color-danger)" : CORES[0] }} />
              </span>
              <span className="min-w-14 text-right font-semibold tabular-nums text-text">{formatar(col, l.valores[col.id])}</span>
            </div>
          </div>
        );
      })}
    </figure>
  );
}

// ---------- colunas, empilhadas e linha (eixo de categorias) ----------

function rotuloCurto(s: string, max: number) {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

export function ColunasOuLinha({ q, tipo }: { q: QuadroCalculado; tipo: "colunas" | "empilhadas" | "linha" }) {
  const { ref, largura } = useLargura();
  const [foco, setFoco] = useState<number | null>(null);
  const series = q.series.length ? q.series : q.colunaDoGrafico ? [{ id: q.colunaDoGrafico, rotulo: colunaDe(q, q.colunaDoGrafico)?.rotulo ?? "" }] : [];
  const col0 = series[0] ? colunaDe(q, series[0].id) : null;
  if (!col0 || !series.length) return null;
  const cores = series.map((_, i) => CORES[i % CORES.length]);
  const linhas = q.linhas;
  const n = linhas.length;
  const v = (l: LinhaDoQuadro, id: string) => l.valores[id] ?? 0;
  const empilhado = tipo === "empilhadas";
  const topos = linhas.map((l) => (empilhado ? series.reduce((t, s) => t + Math.max(0, v(l, s.id)), 0) : Math.max(...series.map((s) => v(l, s.id)))));
  const fundos = linhas.map((l) => Math.min(0, ...series.map((s) => v(l, s.id))));
  const { baixo, alto, marcas } = escalaDoEixo(Math.max(...topos, 0), Math.min(...fundos, 0));
  const A = 240;
  const margem = { e: 44, d: 8, t: 12, b: 36 };
  const L = Math.max(largura, 200);
  const area = L - margem.e - margem.d;
  const passo = area / Math.max(n, 1);
  const y = (val: number) => margem.t + (A - margem.t - margem.b) * (1 - (val - baixo) / (alto - baixo || 1));
  const cabe = Math.max(3, Math.floor(passo / 7));
  const pularRotulo = passo < 34 ? Math.ceil(34 / passo) : 1;
  const xCentro = (i: number) => margem.e + passo * i + passo / 2;
  return (
    <div className="flex flex-col gap-2">
      <Legenda series={series.map((s, i) => ({ rotulo: s.rotulo, cor: cores[i] }))} />
      <div ref={ref} className="relative w-full" onMouseLeave={() => setFoco(null)}>
        {largura > 0 ? (
          <svg width={L} height={A} role="img" aria-label={`${tipo === "linha" ? "Linha" : "Colunas"}: ${series.map((s) => s.rotulo).join(", ")}`}>
            {marcas.map((m) => (
              <g key={m}>
                <line x1={margem.e} x2={L - margem.d} y1={y(m)} y2={y(m)} stroke="var(--color-border)" strokeWidth={m === 0 ? 1.2 : 0.6} />
                <text x={margem.e - 6} y={y(m) + 4} textAnchor="end" fontSize={11} fill="var(--color-text-light)">
                  {compacto(m)}
                </text>
              </g>
            ))}
            {linhas.map((l, i) => {
              const x0 = margem.e + passo * i;
              const rotulo = i % pularRotulo === 0 ? (
                <text key={`r${l.chave}`} x={xCentro(i)} y={A - margem.b + 16} textAnchor="middle" fontSize={11} fill="var(--color-text-light)">
                  {rotuloCurto(l.rotulo, cabe)}
                </text>
              ) : null;
              if (tipo === "linha") return rotulo;
              const larguraGrupo = Math.min(passo * 0.72, 64 * (empilhado ? 1 : series.length));
              const larguraBarra = empilhado ? larguraGrupo : larguraGrupo / series.length;
              let acumulado = 0;
              return (
                <g key={l.chave}>
                  {series.map((s, k) => {
                    const val = v(l, s.id);
                    const base = empilhado ? acumulado : 0;
                    const topo = base + val;
                    if (empilhado) acumulado = topo;
                    const xb = x0 + (passo - larguraGrupo) / 2 + (empilhado ? 0 : k * larguraBarra);
                    const yTopo = y(Math.max(base, topo));
                    const altura = Math.abs(y(base) - y(topo));
                    return (
                      <rect
                        key={s.id}
                        x={xb + (empilhado ? 0 : 0.5)}
                        y={yTopo + (empilhado && k > 0 ? 1 : 0)}
                        width={Math.max(1, larguraBarra - (empilhado ? 0 : 1))}
                        height={Math.max(0, altura - (empilhado && k > 0 ? 1 : 0))}
                        rx={empilhado && k < series.length - 1 ? 0 : 3}
                        fill={cores[k]}
                        opacity={foco == null || foco === i ? 1 : 0.45}
                      />
                    );
                  })}
                  {rotulo}
                </g>
              );
            })}
            {tipo === "linha"
              ? series.map((s, k) => (
                  <g key={s.id}>
                    <polyline fill="none" stroke={cores[k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" points={linhas.map((l, i) => `${xCentro(i)},${y(v(l, s.id))}`).join(" ")} />
                    {linhas.map((l, i) => (
                      <circle key={l.chave} cx={xCentro(i)} cy={y(v(l, s.id))} r={foco === i ? 5 : n > 24 ? 0 : 3} fill={cores[k]} stroke="var(--color-bg-card)" strokeWidth={2} />
                    ))}
                  </g>
                ))
              : null}
            {foco != null && tipo === "linha" ? <line x1={xCentro(foco)} x2={xCentro(foco)} y1={margem.t} y2={A - margem.b} stroke="var(--color-text-muted)" strokeDasharray="3 3" /> : null}
            {/* Áreas do mouse (maiores que as marcas). */}
            {linhas.map((l, i) => (
              <rect key={`h${l.chave}`} x={margem.e + passo * i} y={0} width={passo} height={A} fill="transparent" onMouseEnter={() => setFoco(i)} onClick={() => setFoco(i)} />
            ))}
          </svg>
        ) : (
          <div style={{ height: A }} />
        )}
        {foco != null && largura > 0 ? (
          <Dica x={xCentro(foco)} y={y(topos[foco])} largura={L}>
            <p className="font-semibold text-text">{linhas[foco].rotulo}</p>
            {series.map((s, k) => (
              <p key={s.id} className="flex items-center justify-between gap-2 text-text-secondary">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="size-2 shrink-0 rounded-[2px]" style={{ background: cores[k] }} />
                  <span className="truncate">{s.rotulo}</span>
                </span>
                <span className="font-semibold tabular-nums text-text">{formatar(colunaDe(q, s.id) ?? col0, linhas[foco].valores[s.id])}</span>
              </p>
            ))}
          </Dica>
        ) : null}
      </div>
    </div>
  );
}

// ---------- rosca ----------

export function Rosca({ q }: { q: QuadroCalculado }) {
  const col = q.colunaDoGrafico ? colunaDe(q, q.colunaDoGrafico) : null;
  const [foco, setFoco] = useState<number | null>(null);
  if (!col) return null;
  const itens = q.linhas.map((l) => ({ rotulo: l.rotulo, valor: Math.max(0, l.valores[col.id] ?? 0) })).filter((x) => x.valor > 0);
  const ordenados = [...itens].sort((a, b) => b.valor - a.valor);
  const fatias = ordenados.length > 7 ? [...ordenados.slice(0, 6), { rotulo: "Outros", valor: ordenados.slice(6).reduce((t, x) => t + x.valor, 0) }] : ordenados;
  const total = fatias.reduce((t, x) => t + x.valor, 0);
  if (!total) return null;
  const R = 90;
  const r = 56;
  // Ângulo de início de cada fatia (soma das anteriores), calculado antes de desenhar.
  const inicios = fatias.map((_, i) => -Math.PI / 2 + (fatias.slice(0, i).reduce((t, x) => t + x.valor, 0) / total) * Math.PI * 2);
  const arco = (a0: number, a1: number) => {
    const grande = a1 - a0 > Math.PI ? 1 : 0;
    const p = (rad: number, ang2: number) => `${100 + rad * Math.cos(ang2)} ${100 + rad * Math.sin(ang2)}`;
    return `M ${p(R, a0)} A ${R} ${R} 0 ${grande} 1 ${p(R, a1)} L ${p(r, a1)} A ${r} ${r} 0 ${grande} 0 ${p(r, a0)} Z`;
  };
  const sel = foco != null ? fatias[foco] : null;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-8">
      <svg width={200} height={200} viewBox="0 0 200 200" role="img" aria-label={`Rosca de ${col.rotulo}`} onMouseLeave={() => setFoco(null)}>
        {fatias.map((f, i) => {
          const a0 = inicios[i];
          const a1 = a0 + (f.valor / total) * Math.PI * 2 - (fatias.length > 1 ? 0.02 : 0);
          return <path key={f.rotulo} d={fatias.length === 1 ? arco(-Math.PI / 2, (3 * Math.PI) / 2 - 0.001) : arco(a0, a1)} fill={CORES[i % CORES.length]} opacity={foco == null || foco === i ? 1 : 0.4} onMouseEnter={() => setFoco(i)} onClick={() => setFoco(i)} />;
        })}
        <text x={100} y={96} textAnchor="middle" fontSize={20} fontWeight={700} fill="var(--color-text)">
          {sel ? `${formatNumero((sel.valor / total) * 100, 0)}%` : formatar(col, total)}
        </text>
        <text x={100} y={116} textAnchor="middle" fontSize={11} fill="var(--color-text-light)">
          {sel ? rotuloCurto(sel.rotulo, 18) : "total"}
        </text>
      </svg>
      <ul className="flex min-w-0 flex-col gap-1.5 text-sm">
        {fatias.map((f, i) => (
          <li key={f.rotulo} className="flex items-center gap-2" onMouseEnter={() => setFoco(i)} onMouseLeave={() => setFoco(null)}>
            <span className="size-3 shrink-0 rounded-[3px]" style={{ background: CORES[i % CORES.length] }} aria-hidden="true" />
            <span className="min-w-0 truncate text-text">{f.rotulo}</span>
            <span className="ml-auto pl-3 tabular-nums text-text-secondary">
              {formatar(col, f.valor)} · <span className="font-semibold text-text">{formatNumero((f.valor / total) * 100, 0)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- pódio ----------

export function Podio({ q }: { q: QuadroCalculado }) {
  const col = q.colunaDoGrafico ? colunaDe(q, q.colunaDoGrafico) : null;
  if (!col) return null;
  // Com destaque por grupo: um pódio por grupo.
  const grupos = q.linhas.some((l) => l.grupo) ? [...new Set(q.linhas.map((l) => l.grupo ?? ""))] : [""];
  const medalha = ["#d4a017", "#9aa3ad", "#b0703c"];
  return (
    <div className={cn("grid gap-6", grupos.length > 1 && "lg:grid-cols-2")}>
      {grupos.map((g) => {
        const lista = q.linhas.filter((l) => (l.grupo ?? "") === g);
        const tres = lista.slice(0, 3);
        const ordemVisual = tres.length === 3 ? [tres[1], tres[0], tres[2]] : tres;
        const alturas = { 0: 120, 1: 92, 2: 72 } as Record<number, number>;
        return (
          <div key={g || "todos"} className="flex flex-col gap-3">
            {g ? <p className="text-xs font-bold uppercase tracking-wide text-text-light">{g}</p> : null}
            <div className="flex items-end justify-center gap-2">
              {ordemVisual.map((l) => {
                const pos = lista.indexOf(l);
                return (
                  <div key={l.chave} className="flex w-1/3 max-w-[11rem] flex-col items-center gap-1.5 text-center">
                    <span className="line-clamp-2 text-sm font-semibold text-text">{l.rotulo}</span>
                    <span className="text-xs tabular-nums text-text-secondary">{formatar(col, l.valores[col.id])}</span>
                    <div className="flex w-full items-start justify-center rounded-t-[var(--radius)] pt-2 text-lg font-bold text-white" style={{ height: alturas[pos], background: medalha[pos] }}>
                      {pos + 1}º
                    </div>
                  </div>
                );
              })}
            </div>
            {lista.length > 3 ? (
              <ol start={4} className="flex flex-col divide-y divide-border/70 text-sm">
                {lista.slice(3).map((l, i) => (
                  <li key={l.chave} className="flex items-center gap-2 py-1.5">
                    <span className="w-6 tabular-nums text-text-light">{i + 4}º</span>
                    <span className="min-w-0 truncate text-text">{l.rotulo}</span>
                    <span className="ml-auto tabular-nums font-semibold text-text">{formatar(col, l.valores[col.id])}</span>
                  </li>
                ))}
              </ol>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

// ---------- mapa de calor ----------

export function Calor({ q }: { q: QuadroCalculado }) {
  const cols = q.series.map((s) => colunaDe(q, s.id)).filter((c): c is ColunaDoQuadro => !!c);
  const todos = q.linhas.flatMap((l) => cols.map((c) => l.valores[c.id] ?? 0));
  const maior = Math.max(...todos, 0);
  if (!cols.length || !maior) return null;
  return (
    <div className="-mx-4 overflow-x-auto sm:mx-0">
      <table className="w-full min-w-max border-separate border-spacing-[3px] text-xs">
        <thead>
          <tr>
            <th className="sticky left-0 bg-bg-card px-2 text-left font-semibold text-text-light" />
            {cols.map((c) => (
              <th key={c.id} className="px-1 py-1 text-center font-semibold text-text-light">
                {c.rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {q.linhas.map((l) => (
            <tr key={l.chave}>
              <td className="sticky left-0 max-w-[12rem] truncate bg-bg-card px-2 text-sm text-text">{l.rotulo}</td>
              {cols.map((c) => {
                const v = l.valores[c.id];
                const t = v ? Math.max(0.08, v / maior) : 0;
                return (
                  <td key={c.id} title={`${l.rotulo} · ${c.rotulo}: ${formatar(c, v)}`} className={cn("h-8 min-w-11 rounded-[4px] px-1.5 text-center tabular-nums", t > 0.55 ? "font-semibold text-white" : "text-text")} style={{ background: v ? `color-mix(in srgb, ${CORES[0]} ${Math.round(t * 100)}%, transparent)` : "var(--color-bg-inset)" }}>
                    {v ? formatar({ ...c, unidade: "", papel: "valor" }, v) : ""}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- dispersão ----------

export function Dispersao({ q }: { q: QuadroCalculado }) {
  const { ref, largura } = useLargura();
  const [foco, setFoco] = useState<number | null>(null);
  const valores = q.colunas.filter((c) => c.papel === "valor" && !c.id.includes(":"));
  const [cx, cy] = valores;
  if (!cx || !cy) return null;
  const pontos = q.linhas.map((l) => ({ l, x: l.valores[cx.id], y: l.valores[cy.id] })).filter((p): p is { l: LinhaDoQuadro; x: number; y: number } => p.x != null && p.y != null);
  const ex = escalaDoEixo(Math.max(...pontos.map((p) => p.x), 0), Math.min(...pontos.map((p) => p.x), 0));
  const ey = escalaDoEixo(Math.max(...pontos.map((p) => p.y), 0), Math.min(...pontos.map((p) => p.y), 0));
  const A = 280;
  const m = { e: 48, d: 12, t: 12, b: 40 };
  const L = Math.max(largura, 220);
  const px = (v: number) => m.e + ((L - m.e - m.d) * (v - ex.baixo)) / (ex.alto - ex.baixo || 1);
  const py = (v: number) => m.t + (A - m.t - m.b) * (1 - (v - ey.baixo) / (ey.alto - ey.baixo || 1));
  const p = foco != null ? pontos[foco] : null;
  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setFoco(null)}>
      {largura > 0 ? (
        <svg width={L} height={A} role="img" aria-label={`Dispersão: ${cx.rotulo} × ${cy.rotulo}`}>
          {ey.marcas.map((v) => (
            <g key={`y${v}`}>
              <line x1={m.e} x2={L - m.d} y1={py(v)} y2={py(v)} stroke="var(--color-border)" strokeWidth={0.6} />
              <text x={m.e - 6} y={py(v) + 4} textAnchor="end" fontSize={11} fill="var(--color-text-light)">
                {compacto(v)}
              </text>
            </g>
          ))}
          {ex.marcas.map((v) => (
            <text key={`x${v}`} x={px(v)} y={A - m.b + 16} textAnchor="middle" fontSize={11} fill="var(--color-text-light)">
              {compacto(v)}
            </text>
          ))}
          <text x={(m.e + L - m.d) / 2} y={A - 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--color-text-secondary)">
            {cx.rotulo} →
          </text>
          <text x={12} y={(m.t + A - m.b) / 2} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--color-text-secondary)" transform={`rotate(-90 12 ${(m.t + A - m.b) / 2})`}>
            {cy.rotulo} →
          </text>
          {pontos.map((pt, i) => (
            <circle key={pt.l.chave} cx={px(pt.x)} cy={py(pt.y)} r={foco === i ? 7 : 5} fill={CORES[0]} fillOpacity={foco == null || foco === i ? 0.75 : 0.3} stroke="var(--color-bg-card)" strokeWidth={1.5} onMouseEnter={() => setFoco(i)} onClick={() => setFoco(i)} />
          ))}
        </svg>
      ) : (
        <div style={{ height: A }} />
      )}
      {p ? (
        <Dica x={px(p.x)} y={py(p.y)} largura={L}>
          <p className="font-semibold text-text">{p.l.rotulo}</p>
          <p className="text-text-secondary">
            {cx.rotulo}: <span className="font-semibold text-text">{formatar(cx, p.x)}</span>
          </p>
          <p className="text-text-secondary">
            {cy.rotulo}: <span className="font-semibold text-text">{formatar(cy, p.y)}</span>
          </p>
        </Dica>
      ) : null}
    </div>
  );
}
