/**
 * Sorteio da reunião: quem concorre (presentes ou todos os ativos, equipe,
 * sexo, mínimo de treinos no período), quantas pessoas saem e, se o comitê
 * quiser, separado por sexo ou por equipe (a mesma quantidade em cada grupo,
 * sorteando um de cada vez, alternando). Tudo aqui é puro.
 */

export type PublicoDoSorteio = "presentes" | "ativos";
export type SepararSorteio = "nao" | "sexo" | "equipe";

export interface ConfigSorteio {
  /** Quantas pessoas saem (por grupo, se separado). null = sem limite. */
  quantidade: number | null;
  publico: PublicoDoSorteio;
  equipe: "todas" | "corrida" | "bicicleta";
  sexo: "todos" | "F" | "M";
  separar: SepararSorteio;
  /** Só concorre quem tem ao menos isto de treinos no período da reunião (0 = sem mínimo). */
  minimoTreinos: number;
  /** O que está sendo sorteado (aparece no slide). */
  premio: string;
}

export const SORTEIO_PADRAO: ConfigSorteio = { quantidade: null, publico: "presentes", equipe: "todas", sexo: "todos", separar: "nao", minimoTreinos: 0, premio: "" };
export const MAX_SORTEADOS = 30;

export interface ParticipanteDoSorteio {
  id: string;
  nome: string;
  equipe: string;
  sexo?: string | null;
}

const um = <T extends string>(v: unknown, ok: readonly T[], padrao: T): T => (ok.includes(v as T) ? (v as T) : padrao);

/** Configuração vinda de fora, limpa e dentro dos limites. */
export function validarConfigSorteio(v: unknown): ConfigSorteio {
  const c = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const q = typeof c.quantidade === "number" && Number.isFinite(c.quantidade) && c.quantidade >= 1 ? Math.min(MAX_SORTEADOS, Math.round(c.quantidade)) : null;
  const min = typeof c.minimoTreinos === "number" && Number.isFinite(c.minimoTreinos) ? Math.max(0, Math.min(300, Math.round(c.minimoTreinos))) : 0;
  return {
    quantidade: q,
    publico: um(c.publico, ["presentes", "ativos"] as const, "presentes"),
    equipe: um(c.equipe, ["todas", "corrida", "bicicleta"] as const, "todas"),
    sexo: um(c.sexo, ["todos", "F", "M"] as const, "todos"),
    separar: um(c.separar, ["nao", "sexo", "equipe"] as const, "nao"),
    minimoTreinos: min,
    premio: typeof c.premio === "string" ? c.premio.trim().slice(0, 60) : "",
  };
}

/** A configuração é a padrão? (então não precisa guardar) */
export const ehPadrao = (c: ConfigSorteio) => (Object.keys(SORTEIO_PADRAO) as (keyof ConfigSorteio)[]).every((k) => c[k] === SORTEIO_PADRAO[k]);

/** Quem concorre, pelos filtros (sem tirar quem já ganhou). */
export function participantesDoSorteio(config: ConfigSorteio, base: readonly ParticipanteDoSorteio[], treinosNoPeriodo: ReadonlyMap<string, number>): ParticipanteDoSorteio[] {
  const vistos = new Set<string>();
  return base.filter((p) => {
    if (vistos.has(p.id)) return false;
    vistos.add(p.id);
    if (config.equipe !== "todas" && p.equipe !== config.equipe) return false;
    if (config.sexo !== "todos" && p.sexo !== config.sexo) return false;
    if (config.minimoTreinos > 0 && (treinosNoPeriodo.get(p.id) ?? 0) < config.minimoTreinos) return false;
    return true;
  });
}

export interface GrupoDoSorteio {
  id: string;
  rotulo: string;
  aceita: (p: ParticipanteDoSorteio) => boolean;
}

/** Os grupos do sorteio (um só, se não separa). */
export function gruposDoSorteio(config: ConfigSorteio): GrupoDoSorteio[] {
  if (config.separar === "sexo") {
    return (
      [
        { id: "F", rotulo: "Feminino", aceita: (p: ParticipanteDoSorteio) => p.sexo === "F" },
        { id: "M", rotulo: "Masculino", aceita: (p: ParticipanteDoSorteio) => p.sexo === "M" },
      ] as GrupoDoSorteio[]
    ).filter((g) => config.sexo === "todos" || g.id === config.sexo);
  }
  if (config.separar === "equipe") {
    return (
      [
        { id: "corrida", rotulo: "Corrida", aceita: (p: ParticipanteDoSorteio) => p.equipe === "corrida" },
        { id: "bicicleta", rotulo: "Bike", aceita: (p: ParticipanteDoSorteio) => p.equipe === "bicicleta" },
      ] as GrupoDoSorteio[]
    ).filter((g) => config.equipe === "todas" || g.id === config.equipe);
  }
  return [{ id: "todos", rotulo: "", aceita: () => true }];
}

export interface RodadaDoSorteio {
  /** Grupo da próxima rodada (null quando acabou). */
  grupo: { id: string; rotulo: string } | null;
  /** Quem pode sair na próxima rodada. */
  elegiveis: ParticipanteDoSorteio[];
  /** Acabou: atingiu a quantidade em todos os grupos, ou não sobrou ninguém. */
  encerrado: boolean;
  /** Ganhadores até agora, com o grupo de cada um. */
  sorteados: { id: string; grupo: string }[];
  /** Total previsto (null = sem limite). */
  total: number | null;
}

/**
 * A próxima rodada: o grupo com menos sorteados que ainda tem gente e não
 * chegou na quantidade (empate: a ordem dos grupos — feminino, depois
 * masculino; corrida, depois bike).
 */
export function proximaRodada(config: ConfigSorteio, participantes: readonly ParticipanteDoSorteio[], ganhadores: readonly string[]): RodadaDoSorteio {
  const grupos = gruposDoSorteio(config);
  const porId = new Map(participantes.map((p) => [p.id, p]));
  const ja = new Set(ganhadores);
  const sorteados = ganhadores.map((id) => {
    const p = porId.get(id);
    return { id, grupo: (p && grupos.find((g) => g.aceita(p))?.id) ?? grupos[0].id };
  });
  const total = config.quantidade == null ? null : config.quantidade * grupos.length;
  let escolhido: { g: GrupoDoSorteio; feitos: number; elegiveis: ParticipanteDoSorteio[] } | null = null;
  for (const g of grupos) {
    const feitos = sorteados.filter((s) => s.grupo === g.id).length;
    if (config.quantidade != null && feitos >= config.quantidade) continue;
    const elegiveis = participantes.filter((p) => !ja.has(p.id) && g.aceita(p));
    if (!elegiveis.length) continue;
    if (!escolhido || feitos < escolhido.feitos) escolhido = { g, feitos, elegiveis };
  }
  return {
    grupo: escolhido ? { id: escolhido.g.id, rotulo: escolhido.g.rotulo } : null,
    elegiveis: escolhido?.elegiveis ?? [],
    encerrado: !escolhido,
    sorteados,
    total,
  };
}

/** Quem concorre, em palavras ("Entre os 18 presentes · mulheres do Time Bike · com 4+ treinos"). */
export function resumoDoSorteio(config: ConfigSorteio, quantos: number): string {
  const quem1 = config.publico === "ativos" ? "atleta" : "presente";
  const base = quantos === 1 ? `1 ${quem1} concorre` : `Entre os ${quantos} ${quem1}s`;
  const quem = config.sexo === "F" ? "mulheres" : config.sexo === "M" ? "homens" : "";
  const equipe = config.equipe === "corrida" ? "Time Corrida" : config.equipe === "bicicleta" ? "Time Bike" : "";
  const filtro = quem && equipe ? `${quem} do ${equipe}` : quem || equipe;
  const minimo = config.minimoTreinos > 0 ? `com ${config.minimoTreinos}+ ${config.minimoTreinos === 1 ? "treino" : "treinos"}` : "";
  return [base, filtro, minimo].filter(Boolean).join(" · ");
}
