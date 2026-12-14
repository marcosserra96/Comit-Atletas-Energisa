/**
 * Trilha do portal para o vídeo da retrospectiva: música instrumental feita
 * aqui mesmo, no navegador, sem arquivo e sem direitos autorais de terceiros.
 * A partitura (pura, testável) diz quais notas tocam e quando; o
 * `renderizarTrilha` transforma em áudio com a Web Audio API, já do tamanho
 * exato do vídeo, entrando suave e abaixando sozinha no fim.
 */

import { renderizarRock } from "./trilhaRock";

export type EstiloTrilha = "rock" | "animada" | "emocionante";

export const ESTILOS_TRILHA: Record<EstiloTrilha, { nome: string; dica: string }> = {
  rock: { nome: "Rock esportivo", dica: "Guitarras distorcidas e bateria forte, com cara de entrada em campo." },
  animada: { nome: "Pop", dica: "Batida pop leve, com palmas e sininhos no refrão." },
  emocionante: { nome: "Emocionante", dica: "Mais calma, de piano e cordas. Boa para homenagens." },
};

export type Instrumento = "pad" | "arpejo" | "baixo" | "bumbo" | "chimbal" | "palma" | "sino";
export type Secao = "intro" | "verso" | "refrao" | "respiro" | "fim";

export interface Nota {
  inst: Instrumento;
  /** Início, em segundos. */
  t: number;
  dur: number;
  /** Altura (MIDI); a percussão não tem. */
  midi?: number;
  /** Intensidade, de 0 a 1. */
  vel: number;
}

export interface Partitura {
  notas: Nota[];
  bpm: number;
  segundosPorCompasso: number;
  compassos: number;
  secoes: Secao[];
}

/** Segundos de entrada suave e de saída no fim da música. */
export const SEGUNDOS_ENTRADA_AUDIO = 0.4;
export const SEGUNDOS_SAIDA_AUDIO = 3;

interface Acorde {
  /** Nota mais grave (MIDI). */
  raiz: number;
  menor: boolean;
}

const ESTILO: Record<Exclude<EstiloTrilha, "rock">, { bpm: number; acordes: Acorde[]; tonica: Acorde }> = {
  // Si menor, Sol, Ré, Lá: a progressão "hino" do pop, em Ré maior.
  animada: {
    bpm: 118,
    acordes: [
      { raiz: 47, menor: true },
      { raiz: 43, menor: false },
      { raiz: 50, menor: false },
      { raiz: 45, menor: false },
    ],
    tonica: { raiz: 50, menor: false },
  },
  // Dó, Sol, Lá menor, Fá: calma e luminosa.
  emocionante: {
    bpm: 84,
    acordes: [
      { raiz: 48, menor: false },
      { raiz: 43, menor: false },
      { raiz: 45, menor: true },
      { raiz: 41, menor: false },
    ],
    tonica: { raiz: 48, menor: false },
  },
};

/** Fundamental, terça e quinta do acorde (em semitons acima da raiz). */
const triade = (a: Acorde) => [0, a.menor ? 3 : 4, 7];

/**
 * Seção de cada compasso: 4 de introdução, depois verso (8), refrão (8) e um
 * respiro (4) em ciclo, e os 2 últimos de fechamento no acorde da tônica.
 */
export function secaoDoCompasso(b: number, compassos: number): Secao {
  if (compassos > 4 && b >= compassos - 2) return "fim";
  if (b < 4) return "intro";
  const k = (b - 4) % 20;
  return k < 8 ? "verso" : k < 16 ? "refrao" : "respiro";
}

export function partitura(estilo: Exclude<EstiloTrilha, "rock">, segundos: number): Partitura {
  const { bpm, acordes, tonica } = ESTILO[estilo];
  const batida = 60 / bpm;
  const compasso = batida * 4;
  const compassos = Math.max(1, Math.ceil(segundos / compasso));
  const notas: Nota[] = [];
  const secoes: Secao[] = [];
  const animada = estilo === "animada";
  const add = (n: Nota) => {
    if (n.t < segundos) notas.push({ ...n, dur: Math.min(n.dur, segundos - n.t + 0.5) });
  };

  for (let b = 0; b < compassos; b++) {
    const secao = secaoDoCompasso(b, compassos);
    secoes.push(secao);
    const t0 = b * compasso;
    const acorde = secao === "fim" ? tonica : acordes[b % acordes.length];
    const tons = triade(acorde);
    const r = acorde.raiz;

    // Cama de acorde (pad): sempre; no fim, segura até acabar.
    const velPad = secao === "intro" ? 0.65 : secao === "respiro" ? 0.9 : 0.75;
    for (const s of [...tons, 12]) add({ inst: "pad", t: t0, dur: secao === "fim" ? compasso * 2 : compasso, midi: r + 12 + s, vel: velPad });
    if (secao === "fim") {
      if (b === compassos - 2) {
        add({ inst: "bumbo", t: t0, dur: 0.4, vel: 0.9 });
        add({ inst: "baixo", t: t0, dur: compasso * 2, midi: r - 12, vel: 0.8 });
        add({ inst: "sino", t: t0, dur: 2.5, midi: r + 36, vel: 0.7 });
        add({ inst: "sino", t: t0 + batida * 2, dur: 2.5, midi: r + 36 + tons[2], vel: 0.5 });
      }
      continue;
    }

    // Arpejo: colcheias; semicolcheias no refrão da animada.
    const desenho = [0, 7, 12, tons[1] + 12, 19, 12, tons[1] + 12, 7];
    const semi = animada && secao === "refrao";
    const passos = semi ? 16 : 8;
    const passo = compasso / passos;
    for (let k = 0; k < passos; k++) {
      const s = desenho[k % desenho.length];
      const naBatida = k % (passos / 4) === 0;
      const base = secao === "intro" ? 0.45 : secao === "respiro" ? 0.6 : 0.7;
      add({ inst: "arpejo", t: t0 + k * passo, dur: passo * 1.6, midi: r + 24 + s, vel: base * (naBatida ? 1 : 0.72) });
    }

    // Baixo.
    if (secao === "verso" || secao === "refrao") {
      if (animada && secao === "refrao") {
        for (let k = 0; k < 8; k++) add({ inst: "baixo", t: t0 + (k * batida) / 2, dur: batida / 2.2, midi: r - 12 + (k % 2 ? 12 : 0), vel: 0.75 });
      } else if (animada) {
        for (let k = 0; k < 4; k++) add({ inst: "baixo", t: t0 + k * batida, dur: batida * 0.9, midi: r - 12, vel: 0.75 });
      } else {
        for (let k = 0; k < 2; k++) add({ inst: "baixo", t: t0 + k * batida * 2, dur: batida * 1.9, midi: r - 12, vel: 0.7 });
      }
    } else if (secao === "respiro") {
      add({ inst: "baixo", t: t0, dur: compasso, midi: r - 12, vel: 0.55 });
    }

    // Bateria.
    if (secao === "verso" || secao === "refrao") {
      const bumbos = animada ? (secao === "refrao" ? [0, 1, 2, 3] : [0, 2]) : secao === "refrao" ? [0, 2] : [0];
      for (const k of bumbos) add({ inst: "bumbo", t: t0 + k * batida, dur: 0.4, vel: animada ? 0.95 : 0.7 });
      if (animada || secao === "refrao") {
        for (let k = 0; k < 4; k++) add({ inst: "chimbal", t: t0 + k * batida + batida / 2, dur: 0.06, vel: animada ? 0.55 : 0.35 });
        if (animada && secao === "refrao") for (let k = 0; k < 4; k++) add({ inst: "chimbal", t: t0 + k * batida + batida / 4, dur: 0.04, vel: 0.22 });
      }
      if (secao === "refrao") {
        const palmas = animada ? [1, 3] : [2];
        for (const k of palmas) add({ inst: "palma", t: t0 + k * batida, dur: 0.2, vel: animada ? 0.8 : 0.45 });
      }
    }
    // Virada para o refrão: chimbal mais cheio no último compasso do verso.
    if (secao === "verso" && secaoDoCompasso(b + 1, compassos) === "refrao" && animada) {
      for (let k = 0; k < 8; k++) add({ inst: "chimbal", t: t0 + batida * 2 + (k * batida) / 4, dur: 0.04, vel: 0.3 + k * 0.06 });
    }

    // Melodia de sininho no refrão (notas do acorde, um desenho por compasso par/ímpar).
    if (secao === "refrao") {
      const tempos = b % 2 ? [0, 1, 1.5, 2.5, 3] : [0, 0.5, 1, 2, 3];
      const graus = b % 2 ? [tons[2], tons[1], 0, tons[1], tons[2]] : [0, tons[1], tons[2], 12, tons[2]];
      tempos.forEach((tb, k) => add({ inst: "sino", t: t0 + tb * batida, dur: 1.2, midi: r + 36 + graus[k], vel: k === 0 ? 0.75 : 0.6 }));
    }
  }
  notas.sort((a, b) => a.t - b.t);
  return { notas, bpm, segundosPorCompasso: compasso, compassos, secoes };
}

export const frequencia = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// ---------- áudio (navegador) ----------

function ruido(ctx: BaseAudioContext, segundos: number) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * segundos), ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < d.length; i++) {
    // Ruído com semente fixa: a mesma trilha toda vez.
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    d[i] = (s / 0x7fffffff) * 2 - 1;
  }
  return b;
}

/** Eco de sala (reverb): ruído que se apaga em ~2,4 s. */
function sala(ctx: BaseAudioContext) {
  const n = Math.ceil(ctx.sampleRate * 2.4);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  let s = 999;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      d[i] = ((s / 0x7fffffff) * 2 - 1) * (1 - i / n) ** 3;
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = b;
  return conv;
}

/** Volume geral: deixa folga para não estourar (pico abaixo de 0 dB). */
const VOLUME = 0.6;

/** Áudio da trilha com `segundos` de duração (com entrada e saída suaves). */
export async function renderizarTrilha(estilo: EstiloTrilha, segundos: number, taxa = 44100): Promise<AudioBuffer> {
  if (estilo === "rock") return renderizarRock(segundos, taxa);
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(segundos * taxa)), taxa);
  const { notas, bpm } = partitura(estilo, segundos);
  const batida = 60 / bpm;

  // Saída: compressor e volume geral, que entra e sai devagar.
  const geral = ctx.createGain();
  geral.gain.setValueAtTime(0, 0);
  geral.gain.linearRampToValueAtTime(VOLUME, SEGUNDOS_ENTRADA_AUDIO);
  const fimDaSaida = Math.max(SEGUNDOS_ENTRADA_AUDIO + 0.1, segundos - SEGUNDOS_SAIDA_AUDIO);
  geral.gain.setValueAtTime(VOLUME, fimDaSaida);
  geral.gain.linearRampToValueAtTime(0, segundos);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20;
  comp.ratio.value = 4;
  comp.attack.value = 0.01;
  comp.release.value = 0.2;
  comp.connect(geral).connect(ctx.destination);

  const reverb = sala(ctx);
  const volReverb = ctx.createGain();
  volReverb.gain.value = 0.5;
  reverb.connect(volReverb).connect(comp);
  // Eco ritmado (colcheia pontuada), só no arpejo e no sino.
  const eco = ctx.createDelay(2);
  eco.delayTime.value = batida * 0.75;
  const retorno = ctx.createGain();
  retorno.gain.value = 0.3;
  const filtroEco = ctx.createBiquadFilter();
  filtroEco.type = "lowpass";
  filtroEco.frequency.value = 2500;
  eco.connect(filtroEco).connect(retorno).connect(eco);
  const volEco = ctx.createGain();
  volEco.gain.value = 0.35;
  filtroEco.connect(volEco).connect(comp);

  const barramento = (filtro: BiquadFilterType | null, freq: number, vol: number, envReverb: number, envEco: number) => {
    const entrada = ctx.createGain();
    entrada.gain.value = vol;
    let saida: AudioNode = entrada;
    if (filtro) {
      const f = ctx.createBiquadFilter();
      f.type = filtro;
      f.frequency.value = freq;
      entrada.connect(f);
      saida = f;
    }
    saida.connect(comp);
    if (envReverb) {
      const g = ctx.createGain();
      g.gain.value = envReverb;
      saida.connect(g).connect(reverb);
    }
    if (envEco) {
      const g = ctx.createGain();
      g.gain.value = envEco;
      saida.connect(g).connect(eco);
    }
    return entrada;
  };
  const animada = estilo === "animada";
  const bus: Record<Instrumento, GainNode> = {
    pad: barramento("lowpass", animada ? 1500 : 1100, 0.22, 0.5, 0),
    arpejo: barramento("lowpass", animada ? 3400 : 2400, animada ? 0.2 : 0.26, 0.25, 0.35),
    baixo: barramento("lowpass", 420, 0.5, 0, 0),
    bumbo: barramento(null, 0, 0.9, 0.05, 0),
    chimbal: barramento("highpass", 7000, 0.18, 0.1, 0),
    palma: barramento("bandpass", 1500, 0.55, 0.45, 0),
    sino: barramento(null, 0, 0.16, 0.5, 0.4),
  };
  const som = ruido(ctx, 1);

  const envelope = (g: GainNode, t: number, pico: number, ataque: number, queda: number, sustenta = 0) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(pico, t + ataque);
    if (sustenta > 0) g.gain.setValueAtTime(pico, t + ataque + sustenta);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + sustenta + queda);
    return t + ataque + sustenta + queda + 0.05;
  };
  const osc = (tipo: OscillatorType, freq: number, t: number, fim: number, destino: AudioNode, detune = 0) => {
    const o = ctx.createOscillator();
    o.type = tipo;
    o.frequency.value = freq;
    o.detune.value = detune;
    o.connect(destino);
    o.start(t);
    o.stop(fim);
    return o;
  };

  for (const n of notas) {
    const f = n.midi != null ? frequencia(n.midi) : 0;
    const g = ctx.createGain();
    g.connect(bus[n.inst]);
    switch (n.inst) {
      case "pad": {
        const fim = envelope(g, n.t, n.vel * 0.3, 0.35, 0.6, Math.max(0, n.dur - 0.5));
        osc(animada ? "sawtooth" : "triangle", f, n.t, fim, g, -8);
        osc(animada ? "sawtooth" : "sine", f, n.t, fim, g, 8);
        break;
      }
      case "arpejo": {
        const fim = envelope(g, n.t, n.vel * 0.5, 0.004, Math.min(0.45, n.dur * 1.8));
        osc("triangle", f, n.t, fim, g);
        const h = ctx.createGain();
        h.gain.value = animada ? 0.18 : 0.3;
        h.connect(g);
        osc(animada ? "square" : "sine", f * 2, n.t, fim, h);
        break;
      }
      case "baixo": {
        const fim = envelope(g, n.t, n.vel * 0.6, 0.012, 0.08, Math.max(0, n.dur - 0.1));
        osc("sine", f, n.t, fim, g);
        const h = ctx.createGain();
        h.gain.value = 0.35;
        h.connect(g);
        osc("triangle", f * 2, n.t, fim, h);
        break;
      }
      case "bumbo": {
        const fim = envelope(g, n.t, n.vel, 0.002, 0.36);
        const o = osc("sine", 140, n.t, fim, g);
        o.frequency.setValueAtTime(140, n.t);
        o.frequency.exponentialRampToValueAtTime(42, n.t + 0.12);
        break;
      }
      case "chimbal":
      case "palma": {
        const batidas = n.inst === "palma" ? [0, 0.011, 0.023] : [0];
        for (const d of batidas) {
          const s = ctx.createBufferSource();
          s.buffer = som;
          const gg = ctx.createGain();
          s.connect(gg).connect(g);
          const fim = envelope(gg, n.t + d, n.vel, 0.001, n.inst === "palma" ? 0.13 : n.dur);
          s.start(n.t + d, (n.t * 7.3 + d) % 0.8);
          s.stop(fim);
        }
        g.gain.value = 1;
        break;
      }
      case "sino": {
        const fim = envelope(g, n.t, n.vel * 0.5, 0.004, n.dur);
        osc("sine", f, n.t, fim, g);
        const h = ctx.createGain();
        h.gain.value = 0.28;
        h.connect(g);
        osc("sine", f * 2, n.t, fim, h);
        const h3 = ctx.createGain();
        h3.gain.value = 0.08;
        h3.connect(g);
        osc("sine", f * 3.01, n.t, fim, h3);
        break;
      }
    }
  }
  return ctx.startRendering();
}

/**
 * Música escolhida pelo comitê no tamanho do vídeo: repete se for mais curta,
 * corta se for mais longa, e abaixa nos últimos segundos.
 */
export async function ajustarMusica(original: AudioBuffer, segundos: number): Promise<AudioBuffer> {
  const taxa = original.sampleRate;
  const ctx = new OfflineAudioContext(Math.min(2, Math.max(1, original.numberOfChannels)), Math.max(1, Math.ceil(segundos * taxa)), taxa);
  const fonte = ctx.createBufferSource();
  fonte.buffer = original;
  fonte.loop = original.duration < segundos;
  const vol = ctx.createGain();
  const inicioSaida = Math.max(0, segundos - SEGUNDOS_SAIDA_AUDIO);
  vol.gain.setValueAtTime(1, 0);
  vol.gain.setValueAtTime(1, inicioSaida);
  vol.gain.linearRampToValueAtTime(0, segundos);
  fonte.connect(vol).connect(ctx.destination);
  fonte.start(0);
  return ctx.startRendering();
}
