/**
 * "Fechar os números" da reunião: os slides passam a usar só o que estava
 * lançado até um instante. O que entra depois fica de fora, e um estorno
 * feito depois é desconsiderado (o lançamento volta a contar), até o comitê
 * atualizar. Edições de valor feitas depois não têm como voltar (o valor
 * antigo não fica guardado); elas só são avisadas.
 */
import type { HistoricoMensalDoc, HistoricoPontoDoc } from "@/lib/types";

/** Milissegundos de um carimbo do Firestore (Timestamp, {seconds}, Date, ISO ou número). Sem carimbo, null. */
export function msDoCarimbo(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const ms = Date.parse(v);
    return Number.isNaN(ms) ? null : ms;
  }
  if (v instanceof Date) return v.getTime();
  if (typeof v === "object") {
    const o = v as { toMillis?: () => number; seconds?: number; _seconds?: number; nanoseconds?: number };
    if (typeof o.toMillis === "function") return o.toMillis();
    const s = o.seconds ?? o._seconds;
    if (typeof s === "number") return s * 1000 + Math.floor((o.nanoseconds ?? 0) / 1e6);
  }
  return null;
}

type Lanc = Pick<HistoricoPontoDoc, "criadoEm" | "estornado" | "estornadoEm" | "editadoEm" | "dataTreino">;
type Mensal = Pick<HistoricoMensalDoc, "criadoEm" | "atualizadoEm">;

/** Os lançamentos como estavam em `ate` (ISO). Sem carimbo de criação, conta (registros antigos). */
export function lancamentosAte<T extends Lanc>(lista: readonly T[], ate: string): T[] {
  const limite = Date.parse(ate);
  return lista.flatMap((l) => {
    const criado = msDoCarimbo(l.criadoEm);
    if (criado !== null && criado > limite) return [];
    if (l.estornado) {
      const estorno = msDoCarimbo(l.estornadoEm);
      if (estorno !== null && estorno > limite) return [{ ...l, estornado: false }];
    }
    return [l];
  });
}

export function mensaisAte<T extends Mensal>(lista: readonly T[], ate: string): T[] {
  const limite = Date.parse(ate);
  return lista.filter((m) => {
    const criado = msDoCarimbo(m.criadoEm);
    return criado === null || criado <= limite;
  });
}

export interface MudancasDesde {
  novos: number;
  estornos: number;
  edicoes: number;
  total: number;
}

/**
 * O que mudou depois do fechamento, até `fimDoPeriodo` (lançamentos de
 * treinos posteriores ao período da reunião não mexem nos slides).
 */
export function mudancasDesde(lancamentos: readonly Lanc[], mensais: readonly Mensal[], ate: string, fimDoPeriodo: string): MudancasDesde {
  const limite = Date.parse(ate);
  const depois = (v: unknown) => {
    const ms = msDoCarimbo(v);
    return ms !== null && ms > limite;
  };
  let novos = 0;
  let estornos = 0;
  let edicoes = 0;
  for (const l of lancamentos) {
    if (l.dataTreino > fimDoPeriodo) continue;
    if (depois(l.criadoEm)) {
      // Lançado e estornado depois do fechamento: não muda nada.
      if (!l.estornado) novos += 1;
    } else if (l.estornado && depois(l.estornadoEm)) estornos += 1;
    else if (!l.estornado && depois(l.editadoEm)) edicoes += 1;
  }
  for (const m of mensais) {
    if (depois(m.criadoEm)) novos += 1;
    else if (depois(m.atualizadoEm)) edicoes += 1;
  }
  return { novos, estornos, edicoes, total: novos + estornos + edicoes };
}

/** "29/11 às 22:10" no horário de Brasília. */
export function quandoFechou(iso: string) {
  const d = new Date(iso);
  const partes = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(d);
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? "";
  return `${p("day")}/${p("month")} às ${p("hour")}:${p("minute")}`;
}

/** Dia (YYYY-MM-DD, Brasília) do fechamento: os períodos que ainda corriam param nele. */
export function diaDoFechamento(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** Frase do aviso: "3 lançamentos novos e 1 estorno". */
export function textoDasMudancas(m: MudancasDesde) {
  const partes = [
    m.novos ? `${m.novos} ${m.novos === 1 ? "lançamento novo" : "lançamentos novos"}` : "",
    m.estornos ? `${m.estornos} ${m.estornos === 1 ? "estorno" : "estornos"}` : "",
    m.edicoes ? `${m.edicoes} ${m.edicoes === 1 ? "edição" : "edições"}` : "",
  ].filter(Boolean);
  if (partes.length <= 1) return partes[0] ?? "";
  return `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}`;
}
