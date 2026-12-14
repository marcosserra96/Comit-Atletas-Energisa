/**
 * Trilha "Rock esportivo" do vídeo da retrospectiva: guitarras distorcidas em
 * power chords, baixo em colcheias, bateria pesada com viradas e pratos, a 150
 * batidas por minuto (sensação de movimento, de abertura de jogo). Feita aqui
 * no navegador, sem arquivo e sem direitos de terceiros.
 * A partitura é pura (testável); `renderizarRock` toca com a Web Audio API.
 */

import { frequencia, SEGUNDOS_ENTRADA_AUDIO, SEGUNDOS_SAIDA_AUDIO, type Secao } from "./trilha";

export type InstrumentoRock = "guitarra" | "baixo" | "bumbo" | "caixa" | "chimbal" | "chimbalAberto" | "prato" | "tom" | "solo";

export interface NotaRock {
  inst: InstrumentoRock;
  t: number;
  dur: number;
  midi?: number;
  vel: number;
  /** Guitarra com a mão abafando (palm mute): curta e grave. */
  abafada?: boolean;
}

export const BPM_ROCK = 150;

/** Mi menor: Mi5, Dó5, Sol5, Ré5 (o "hino de estádio"). Raiz da guitarra (MIDI). */
const VERSO = [40, 40, 48, 50];
const REFRAO = [48, 43, 50, 40];

/**
 * Seções: 4 de introdução (acorde e virada), depois verso (8, guitarra
 * abafada), refrão (8, acordes abertos e solo) e um respiro (4, meio tempo)
 * em ciclo; os 2 últimos compassos fecham no Mi.
 */
export function secaoRock(b: number, compassos: number): Secao {
  if (compassos > 4 && b >= compassos - 2) return "fim";
  if (b < 4) return "intro";
  const k = (b - 4) % 20;
  return k < 8 ? "verso" : k < 16 ? "refrao" : "respiro";
}

/**
 * O tema do solo no refrão, na escala pentatônica de Mi menor (cabe em todos
 * os acordes): [colcheia de início, nota MIDI, duração em colcheias].
 */
const SOLO: [number, number, number][][] = [
  [
    [0, 71, 2],
    [2, 69, 1],
    [3, 71, 2],
    [5, 74, 1],
    [6, 76, 2],
  ],
  [
    [0, 74, 3],
    [3, 71, 1],
    [4, 69, 2],
    [6, 67, 2],
  ],
];

export function partituraRock(segundos: number) {
  const batida = 60 / BPM_ROCK;
  const colcheia = batida / 2;
  const compasso = batida * 4;
  const compassos = Math.max(1, Math.ceil(segundos / compasso));
  const notas: NotaRock[] = [];
  const secoes: Secao[] = [];
  const add = (n: NotaRock) => {
    if (n.t < segundos) notas.push({ ...n, dur: Math.min(n.dur, segundos - n.t + 0.5) });
  };
  /** Virada de bateria nos dois últimos tempos: tons descendo, em semicolcheias. */
  const virada = (t0: number, forte = 1) => {
    const tons = [52, 52, 48, 48, 45, 45, 41, 41];
    tons.forEach((m, k) => add({ inst: k < 2 ? "caixa" : "tom", t: t0 + batida * 2 + k * (batida / 4), dur: 0.3, midi: m, vel: (0.65 + k * 0.04) * forte }));
  };

  for (let b = 0; b < compassos; b++) {
    const secao = secaoRock(b, compassos);
    secoes.push(secao);
    const t0 = b * compasso;
    const proxima = secaoRock(b + 1, compassos);
    const ultimoDaSecao = proxima !== secao;

    if (secao === "fim") {
      if (b === compassos - 2) {
        // Acorde final soando, prato e bumbo juntos.
        add({ inst: "guitarra", t: t0, dur: compasso * 2, midi: 40, vel: 1 });
        add({ inst: "baixo", t: t0, dur: compasso * 2, midi: 28, vel: 0.9 });
        add({ inst: "prato", t: t0, dur: 3, vel: 1 });
        add({ inst: "bumbo", t: t0, dur: 0.4, vel: 1 });
        add({ inst: "caixa", t: t0, dur: 0.3, vel: 0.9 });
      }
      continue;
    }

    if (secao === "intro") {
      // Compassos 1–2: acorde aberto que soa, com prato. 3–4: guitarra em colcheias e a bateria crescendo.
      const raiz = VERSO[b % 4];
      if (b < 2) {
        add({ inst: "guitarra", t: t0, dur: compasso, midi: raiz, vel: 0.85 });
        add({ inst: "prato", t: t0, dur: 2.5, vel: 0.8 });
        add({ inst: "bumbo", t: t0, dur: 0.4, vel: 0.9 });
        for (let k = 0; k < 4; k++) add({ inst: "tom", t: t0 + k * batida, dur: 0.3, midi: 45, vel: 0.35 + b * 0.15 });
      } else {
        for (let k = 0; k < 8; k++) add({ inst: "guitarra", t: t0 + k * colcheia, dur: colcheia * 0.9, midi: raiz, vel: 0.7 + (k % 2 ? 0 : 0.15), abafada: true });
        for (let k = 0; k < (b === 3 ? 16 : 8); k++) {
          const passo = b === 3 ? batida / 4 : colcheia;
          add({ inst: "caixa", t: t0 + k * passo, dur: 0.2, vel: 0.35 + (k / 16) * 0.6 });
        }
        for (let k = 0; k < 4; k++) add({ inst: "bumbo", t: t0 + k * batida, dur: 0.4, vel: 0.85 });
      }
      continue;
    }

    const prog = secao === "refrao" ? REFRAO : VERSO;
    const raiz = prog[b % 4];

    // Baixo: colcheias na raiz (uma oitava e uma quinta abaixo da guitarra), mais solto no respiro.
    if (secao === "respiro") {
      add({ inst: "baixo", t: t0, dur: compasso * 0.95, midi: raiz - 12, vel: 0.7 });
    } else {
      for (let k = 0; k < 8; k++) add({ inst: "baixo", t: t0 + k * colcheia, dur: colcheia * 0.85, midi: raiz - 12, vel: k % 2 ? 0.72 : 0.85 });
    }

    if (secao === "verso") {
      // Guitarra abafada em colcheias, com o acorde aberto no 1 e no "e" do 2.
      for (let k = 0; k < 8; k++) {
        const aberto = k === 0 || k === 3;
        add({ inst: "guitarra", t: t0 + k * colcheia, dur: aberto ? colcheia * 1.6 : colcheia * 0.8, midi: raiz, vel: aberto ? 0.9 : 0.72, abafada: !aberto });
      }
      for (const k of [0, 3, 4]) add({ inst: "bumbo", t: t0 + k * colcheia, dur: 0.4, vel: 0.95 });
      for (const k of [1, 3]) add({ inst: "caixa", t: t0 + k * batida, dur: 0.25, vel: 0.9 });
      for (let k = 0; k < 8; k++) add({ inst: "chimbal", t: t0 + k * colcheia, dur: 0.05, vel: k % 2 ? 0.45 : 0.7 });
      if (b % 8 === 4) add({ inst: "prato", t: t0, dur: 1.8, vel: 0.6 });
    } else if (secao === "refrao") {
      // Acordes abertos em batida de estádio: 1 (longo), "e" do 2, 3 e colcheias no 4.
      const golpes: [number, number][] = [
        [0, 3],
        [3, 1],
        [4, 2],
        [6, 1],
        [7, 1],
      ];
      for (const [k, d] of golpes) add({ inst: "guitarra", t: t0 + k * colcheia, dur: colcheia * d * 0.95, midi: raiz, vel: k === 0 ? 1 : 0.88 });
      for (const k of [0, 2, 3, 4, 6]) add({ inst: "bumbo", t: t0 + k * colcheia, dur: 0.4, vel: 1 });
      for (const k of [1, 3]) add({ inst: "caixa", t: t0 + k * batida, dur: 0.28, vel: 1 });
      for (let k = 0; k < 8; k++) add({ inst: "chimbalAberto", t: t0 + k * colcheia, dur: 0.18, vel: k % 2 ? 0.4 : 0.6 });
      if (b % 2 === 0) add({ inst: "prato", t: t0, dur: 2.2, vel: 0.95 });
      // Solo: o tema de dois compassos, uma oitava acima.
      for (const [col, midi, dur] of SOLO[b % 2]) add({ inst: "solo", t: t0 + col * colcheia, dur: dur * colcheia, midi, vel: 0.85 });
    } else {
      // Respiro (meio tempo): acorde que soa, bumbo no 1, caixa no 3, chimbal em semínimas.
      add({ inst: "guitarra", t: t0, dur: compasso, midi: raiz, vel: 0.75 });
      add({ inst: "bumbo", t: t0, dur: 0.4, vel: 0.9 });
      add({ inst: "caixa", t: t0 + batida * 2, dur: 0.3, vel: 0.85 });
      for (let k = 0; k < 4; k++) add({ inst: "chimbal", t: t0 + k * batida, dur: 0.05, vel: 0.5 });
    }
    if (ultimoDaSecao) virada(t0, secao === "respiro" ? 1 : 0.9);
  }
  notas.sort((a, b) => a.t - b.t);
  return { notas, bpm: BPM_ROCK, segundosPorCompasso: compasso, compassos, secoes };
}

// ---------- áudio (navegador) ----------

/** Curva de distorção (saturação suave, bem forte): o "drive" da guitarra. */
function curvaDeDistorcao(ganho: number) {
  const n = 2048;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * ganho) / Math.tanh(ganho);
  }
  return c;
}

function ruido(ctx: BaseAudioContext) {
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 4242;
  for (let i = 0; i < d.length; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    d[i] = (s / 0x7fffffff) * 2 - 1;
  }
  return b;
}

function sala(ctx: BaseAudioContext, segundos: number) {
  const n = Math.ceil(ctx.sampleRate * segundos);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  let s = 77;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      d[i] = ((s / 0x7fffffff) * 2 - 1) * (1 - i / n) ** 4;
    }
  }
  const conv = ctx.createConvolver();
  conv.buffer = b;
  return conv;
}

export async function renderizarRock(segundos: number, taxa = 44100): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(segundos * taxa)), taxa);
  const { notas } = partituraRock(segundos);

  // Saída: compressor de "mix" (cola tudo) e volume que entra e sai devagar.
  const VOLUME = 0.82;
  const geral = ctx.createGain();
  geral.gain.setValueAtTime(0, 0);
  geral.gain.linearRampToValueAtTime(VOLUME, SEGUNDOS_ENTRADA_AUDIO * 0.5);
  const fimDaSaida = Math.max(1, segundos - SEGUNDOS_SAIDA_AUDIO);
  geral.gain.setValueAtTime(VOLUME, fimDaSaida);
  geral.gain.linearRampToValueAtTime(0, segundos);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 4;
  comp.attack.value = 0.005;
  comp.release.value = 0.15;
  comp.knee.value = 6;
  comp.connect(geral).connect(ctx.destination);

  const reverb = sala(ctx, 1.4);
  const volReverb = ctx.createGain();
  volReverb.gain.value = 0.35;
  reverb.connect(volReverb).connect(comp);
  const envio = (no: AudioNode, quanto: number) => {
    const g = ctx.createGain();
    g.gain.value = quanto;
    no.connect(g).connect(reverb);
  };
  const panorama = (no: AudioNode, lado: number) => {
    const p = ctx.createStereoPanner();
    p.pan.value = lado;
    no.connect(p).connect(comp);
    return p;
  };

  // Guitarras dobradas (esquerda e direita), cada uma com distorção e "caixa" de amplificador.
  const guitarra = (lado: number) => {
    const entrada = ctx.createGain();
    entrada.gain.value = 1;
    // A segunda guitarra entra 14 ms depois (efeito de duas gravações).
    const atraso = ctx.createDelay(0.05);
    atraso.delayTime.value = lado > 0 ? 0.014 : 0;
    const tira = ctx.createBiquadFilter();
    tira.type = "highpass";
    tira.frequency.value = 90;
    const drive = ctx.createWaveShaper();
    drive.curve = curvaDeDistorcao(lado > 0 ? 16 : 13);
    drive.oversample = "4x";
    const corpo = ctx.createBiquadFilter();
    corpo.type = "peaking";
    corpo.frequency.value = 1500;
    corpo.gain.value = 4;
    corpo.Q.value = 0.8;
    const caixa = ctx.createBiquadFilter();
    caixa.type = "lowpass";
    caixa.frequency.value = 4800;
    caixa.Q.value = 0.7;
    const graves = ctx.createBiquadFilter();
    graves.type = "lowshelf";
    graves.frequency.value = 200;
    graves.gain.value = -3;
    const vol = ctx.createGain();
    vol.gain.value = 0.17;
    entrada.connect(atraso).connect(tira).connect(drive).connect(corpo).connect(caixa).connect(graves).connect(vol);
    panorama(vol, lado);
    envio(vol, 0.12);
    return entrada;
  };
  const guitarras = [guitarra(-0.7), guitarra(0.7)];

  const solo = (() => {
    const entrada = ctx.createGain();
    const drive = ctx.createWaveShaper();
    drive.curve = curvaDeDistorcao(8);
    drive.oversample = "4x";
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 3800;
    const vol = ctx.createGain();
    vol.gain.value = 0.11;
    entrada.connect(drive).connect(f).connect(vol);
    panorama(vol, 0.1);
    envio(vol, 0.3);
    // Eco curto do solo.
    const eco = ctx.createDelay(1);
    eco.delayTime.value = (60 / BPM_ROCK) * 0.75;
    const ret = ctx.createGain();
    ret.gain.value = 0.25;
    vol.connect(eco).connect(ret).connect(eco);
    panorama(ret, -0.2);
    return entrada;
  })();

  const baixo = (() => {
    const entrada = ctx.createGain();
    const drive = ctx.createWaveShaper();
    drive.curve = curvaDeDistorcao(2.5);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    const vol = ctx.createGain();
    vol.gain.value = 0.42;
    entrada.connect(drive).connect(f).connect(vol);
    panorama(vol, 0);
    return entrada;
  })();

  const bateria = ctx.createGain();
  bateria.gain.value = 0.9;
  panorama(bateria, 0);
  envio(bateria, 0.1);
  const som = ruido(ctx);

  const env = (g: AudioParam, t: number, pico: number, ataque: number, queda: number, sustenta = 0) => {
    g.setValueAtTime(0.0001, t);
    g.linearRampToValueAtTime(pico, t + ataque);
    if (sustenta > 0) g.setValueAtTime(pico, t + ataque + sustenta);
    g.exponentialRampToValueAtTime(0.0001, t + ataque + sustenta + queda);
    return t + ataque + sustenta + queda + 0.03;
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
  const chiado = (t: number, fim: number, destino: AudioNode, filtro: BiquadFilterType, freq: number, q = 0.7) => {
    const s = ctx.createBufferSource();
    s.buffer = som;
    const f = ctx.createBiquadFilter();
    f.type = filtro;
    f.frequency.value = freq;
    f.Q.value = q;
    s.connect(f).connect(destino);
    s.start(t, (t * 13.7) % 0.7);
    s.stop(fim);
  };

  for (const n of notas) {
    const g = ctx.createGain();
    switch (n.inst) {
      case "guitarra": {
        // Power chord: fundamental, quinta e oitava (serra + quadrada levemente desafinadas),
        // tocado uma vez e mandado para as duas guitarras (a da direita atrasa um pouco: fica larga).
        const f = frequencia(n.midi!);
        const fim = n.abafada ? env(g.gain, n.t, n.vel * 0.55, 0.003, 0.11) : env(g.gain, n.t, n.vel * 0.6, 0.004, 0.25, Math.max(0, n.dur - 0.25));
        const filtro = ctx.createBiquadFilter();
        filtro.type = "lowpass";
        filtro.frequency.value = n.abafada ? 900 : 3200;
        filtro.connect(g);
        for (const destino of guitarras) g.connect(destino);
        for (const intervalo of [0, 7, 12]) {
          const fi = f * 2 ** (intervalo / 12);
          osc("sawtooth", fi, n.t, fim, filtro, -5);
          osc("square", fi, n.t, fim, filtro, 5);
        }
        break;
      }
      case "solo": {
        g.connect(solo);
        const fim = env(g.gain, n.t, n.vel * 0.5, 0.01, 0.2, Math.max(0, n.dur - 0.15));
        const o = osc("sawtooth", frequencia(n.midi!), n.t, fim, g);
        // Vibrato depois do ataque.
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 5.5;
        const prof = ctx.createGain();
        prof.gain.setValueAtTime(0, n.t);
        prof.gain.linearRampToValueAtTime(14, n.t + 0.25);
        lfo.connect(prof).connect(o.detune);
        lfo.start(n.t);
        lfo.stop(fim);
        break;
      }
      case "baixo": {
        g.connect(baixo);
        const fim = env(g.gain, n.t, n.vel * 0.7, 0.006, 0.06, Math.max(0, n.dur - 0.07));
        osc("sawtooth", frequencia(n.midi!), n.t, fim, g);
        osc("sine", frequencia(n.midi!) / 2, n.t, fim, g);
        break;
      }
      case "bumbo": {
        g.connect(bateria);
        const fim = env(g.gain, n.t, n.vel * 1.1, 0.001, 0.32);
        const o = osc("sine", 160, n.t, fim, g);
        o.frequency.setValueAtTime(160, n.t);
        o.frequency.exponentialRampToValueAtTime(48, n.t + 0.09);
        // Batida do pedal (o "clique" que corta a mixagem).
        const c = ctx.createGain();
        c.connect(bateria);
        chiado(n.t, env(c.gain, n.t, n.vel * 0.35, 0.0005, 0.012), c, "highpass", 2500);
        break;
      }
      case "caixa": {
        g.connect(bateria);
        const fimRuido = env(g.gain, n.t, n.vel * 0.75, 0.001, 0.17);
        chiado(n.t, fimRuido, g, "bandpass", 1900, 0.6);
        const corpo = ctx.createGain();
        corpo.connect(bateria);
        const o = osc("triangle", 200, n.t, env(corpo.gain, n.t, n.vel * 0.5, 0.001, 0.09), corpo);
        o.frequency.exponentialRampToValueAtTime(150, n.t + 0.08);
        envio(g, 0.35);
        break;
      }
      case "chimbal":
        g.connect(bateria);
        chiado(n.t, env(g.gain, n.t, n.vel * 0.28, 0.0008, 0.035), g, "highpass", 8000);
        break;
      case "chimbalAberto":
        g.connect(bateria);
        chiado(n.t, env(g.gain, n.t, n.vel * 0.25, 0.001, 0.16), g, "highpass", 7000);
        break;
      case "prato":
        g.connect(bateria);
        chiado(n.t, env(g.gain, n.t, n.vel * 0.32, 0.002, n.dur), g, "highpass", 5200, 0.5);
        envio(g, 0.4);
        break;
      case "tom": {
        g.connect(bateria);
        const f0 = frequencia(n.midi ?? 45);
        const fim = env(g.gain, n.t, n.vel * 0.8, 0.001, 0.26);
        const o = osc("sine", f0 * 1.6, n.t, fim, g);
        o.frequency.exponentialRampToValueAtTime(f0, n.t + 0.12);
        envio(g, 0.3);
        break;
      }
    }
  }
  return ctx.startRendering();
}
