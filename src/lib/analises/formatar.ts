/** Números e textos das análises, iguais na tela de Análises e nos slides. */
import { formatNumero } from "@/lib/format";
import { equipeLabel, tipoLancamentoLabel } from "@/lib/labels";
import { DIMENSOES, MEDIDAS, variacao, type Medida } from "./motor";
import type { EscolhaAnalise } from "./config";

export function formatValor(medida: Medida, v: number | null | undefined) {
  if (v == null) return "—";
  const u = MEDIDAS[medida].unidade;
  if (u === "%") return `${formatNumero(v, 0)}%`;
  if (u === "km") return `${formatNumero(v, 1)} km`;
  return formatNumero(v, 1);
}

export function formatVariacao(medida: Medida, atual: number | null | undefined, anterior: number | null | undefined) {
  const v = variacao(atual, anterior);
  if (!v) return null;
  const sinal = v.abs > 0 ? "+" : v.abs < 0 ? "−" : "";
  const abs = MEDIDAS[medida].unidade === "%" ? `${formatNumero(Math.abs(v.abs), 0)} p.p.` : formatValor(medida, Math.abs(v.abs));
  return { texto: `${sinal}${abs}`, pct: v.pct == null ? null : `${v.pct > 0 ? "+" : v.pct < 0 ? "−" : ""}${Math.abs(v.pct)}%`, tom: (v.abs > 0 ? "sobe" : v.abs < 0 ? "desce" : "igual") as "sobe" | "desce" | "igual" };
}

/** "Treinos por atleta", "Treinos (média por atleta) por mês e equipe". */
export function tituloDaAnalise(e: Pick<EscolhaAnalise, "medida" | "modo" | "linhas" | "colunas">) {
  const medida = MEDIDAS[e.medida];
  if (e.linhas === "faixa") return `Atletas por faixa de ${medida.curto}${e.colunas ? ` e ${DIMENSOES[e.colunas].curto}` : ""}`;
  const modoMedia = e.modo === "media" && medida.agregacao === "soma" && e.linhas !== "atleta";
  return `${medida.rotulo}${modoMedia ? " (média por atleta)" : ""} por ${DIMENSOES[e.linhas].curto}${e.colunas ? ` e ${DIMENSOES[e.colunas].curto}` : ""}`;
}

/** Filtros em palavras ("Corrida", "só ativos", "top 10"). */
export function filtrosDaAnalise(e: EscolhaAnalise, criterioNome?: string) {
  return [
    e.equipe !== "todas" ? equipeLabel[e.equipe] : null,
    e.somenteAtivos ? "só ativos" : "ativos e inativos",
    e.sexo !== "todos" ? (e.sexo === "F" ? "feminino" : "masculino") : null,
    criterioNome ? `critério ${criterioNome}` : null,
    e.tipo ? `lançados como ${tipoLancamentoLabel[e.tipo]}` : null,
    e.minimo != null && e.linhas !== "faixa" ? `a partir de ${formatValor(e.medida, e.minimo)}` : null,
    e.top != null && e.linhas !== "faixa" ? `top ${e.top}` : null,
  ].filter((x): x is string => !!x);
}
