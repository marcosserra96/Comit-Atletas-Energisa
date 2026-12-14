/**
 * Música do vídeo da retrospectiva: a faixa escolhida (a trilha padrão do
 * comitê, a música da retrospectiva ou outra do computador) no tamanho exato
 * do vídeo: repete se for mais curta, corta se for mais longa e abaixa nos
 * últimos segundos.
 */

/** Segundos em que a música abaixa no fim do vídeo. */
export const SEGUNDOS_SAIDA_AUDIO = 3;

/**
 * Sugestões de trilhas instrumentais livres (Pixabay: uso gratuito em vídeos,
 * sem precisar dar crédito). O comitê baixa uma e escolhe o arquivo: o portal
 * guarda neste computador como trilha padrão.
 */
export const SUGESTOES_DE_TRILHA = [
  { nome: "Sport Rock", autor: "The_Mountain", url: "https://pixabay.com/music/rock-sport-rock-158055/" },
  { nome: "Energetic Sport Rock Music", autor: "MFCC", url: "https://pixabay.com/music/rock-energetic-sport-rock-music-323854/" },
  { nome: "Sport Rock Sports Music", autor: "lNPLUSMUSIC", url: "https://pixabay.com/music/hard-rock-sport-rock-sports-music-423140/" },
] as const;
export const MAIS_TRILHAS_URL = "https://pixabay.com/music/search/sport%20rock/";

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
