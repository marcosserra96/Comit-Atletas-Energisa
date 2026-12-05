/**
 * Slide "Desafios" da reunião: a novidade explicada para os atletas e os
 * desafios que vêm aí (os cadastrados em Desafios que ainda não acabaram
 * quando a reunião fecha os números), com meta, datas, medalha e pontos.
 */
import type { IconeMedalha, NivelMedalha } from "@/lib/conquistas";
import { modalidadesDoDesafio, textoMeta, textoMetaGestao, textoPeriodo, type DesafioDoc } from "@/lib/desafios";

export const DESAFIOS_POR_SLIDE = 4;

export interface DesafioNoSlide {
  id: string;
  titulo: string;
  /** "Faça 12 treinos", "40 km na Corrida, 150 km na Bike". */
  meta: string;
  /** "1 a 31 de março", "15/03 a 15/04". */
  quando: string;
  /** "Corrida e Bike", "Só Corrida". */
  quem: string;
  pontos: number;
  icone: IconeMedalha;
  nivel: NivelMedalha;
}

export function desafioNoSlide(d: DesafioDoc): DesafioNoSlide {
  const mods = modalidadesDoDesafio(d);
  const iguais = mods.length === 1 || (d.metas[mods[0]] ?? 0) === (d.metas[mods[1]] ?? 0);
  return {
    id: d.id,
    titulo: d.titulo,
    meta: iguais ? textoMeta(d, mods[0]) : textoMetaGestao(d),
    quando: textoPeriodo(d),
    quem: mods.length === 2 ? "Corrida e Bike" : mods[0] === "corrida" ? "Só Corrida" : "Só Bike",
    pontos: Math.max(0, Math.round(d.pontos ?? 0)),
    icone: d.icone,
    nivel: d.nivel,
  };
}

/**
 * Os desafios para o slide: os que terminam depois de `depoisDe` (o fim do
 * período da reunião), do primeiro a começar ao último. O ano do título é o do
 * primeiro deles; sem nenhum, o ano seguinte ao da reunião ("novidade para 2027").
 */
export function desafiosParaOSlide(desafios: readonly DesafioDoc[], depoisDe: string): { ano: string; desafios: DesafioNoSlide[]; restantes: number } {
  const proximos = desafios.filter((d) => d.fim > depoisDe).sort((a, b) => a.inicio.localeCompare(b.inicio) || a.titulo.localeCompare(b.titulo, "pt-BR"));
  const ano = proximos[0]?.inicio.slice(0, 4) ?? String(Number(depoisDe.slice(0, 4)) + 1);
  return {
    ano: ano > depoisDe.slice(0, 4) ? ano : String(Number(depoisDe.slice(0, 4)) + 1),
    desafios: proximos.slice(0, DESAFIOS_POR_SLIDE).map(desafioNoSlide),
    restantes: Math.max(0, proximos.length - DESAFIOS_POR_SLIDE),
  };
}
