/**
 * Retrospectiva em vídeo: desenha cada quadro num canvas de 1920 × 1080,
 * reproduzindo as cenas do slide (polaroides, colagem, grade em onda, tira de
 * filme, capítulos, legendas e frases) com as mesmas curvas de animação.
 * Só desenha: imagens e quadros de vídeo chegam prontos em `Recursos`.
 */

import { contagem, SEGUNDOS_TRANSICAO, type ItemRetro, type NumeroDaRetro } from "@/lib/retrospectiva";
import { CURVA, entre, progresso, SEGUNDOS_ESCURECER, transicaoDoTrecho, trechoNoTempo, type LinhaDoTempo, type Trecho } from "@/lib/retroVideo/linhaDoTempo";
import {
  DIAGONAL,
  ENTRADA_NUMERO,
  MESES_CURTOS,
  MESES_LONGOS,
  PILHA,
  REGUA,
  SEGUNDOS_CONTANDO,
  TIRAS,
  lugaresDosNumeros,
  saidaDaPilha,
  tamanhoNaPilha,
  tamanhoDoNumero,
  textoDoNumero,
  xDoMes,
} from "@/lib/retrospectivaCenas";

export const L = 1920;
export const A = 1080;
const COR = { navyEscuro: "#071d40", laranja: "#f37021", lima: "#b9d531" };
const FONTE = "Barlow, 'Helvetica Neue', Arial, sans-serif";

type Ctx = CanvasRenderingContext2D;
type Fonte = CanvasImageSource & { width: number; height: number };

export interface Recursos {
  /** A foto (já reduzida), se estiver carregada. */
  imagem: (url: string) => Fonte | null;
  /** A mesma foto bem pequena e desfocada (fundo). */
  desfocada: (url: string) => Fonte | null;
  /** O quadro do vídeo da cena no momento, se houver. */
  quadroDoVideo: (item: ItemRetro) => Fonte | null;
  logo: Fonte | null;
}

export interface Textos {
  titulo: string;
  subtitulo: string;
  /** Fotos para os mosaicos da abertura e do encerramento. */
  fotos: ItemRetro[];
}

// ---------- utilidades ----------

const fonte = (peso: number, px: number) => `${peso} ${px}px ${FONTE}`;

/** Desenha cobrindo o retângulo (object-fit: cover). */
function cobrir(ctx: Ctx, img: Fonte, x: number, y: number, w: number, h: number) {
  const iw = img.width;
  const ih = img.height;
  if (!iw || !ih) return;
  const f = Math.max(w / iw, h / ih);
  const sw = w / f;
  const sh = h / f;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function retangulo(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function sombra(ctx: Ctx, cor: string, blur: number, dy: number) {
  ctx.shadowColor = cor;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = dy;
}
function semSombra(ctx: Ctx) {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

/** Foto num quadro com cantos arredondados. */
function fotoArredondada(ctx: Ctx, img: Fonte | null, x: number, y: number, w: number, h: number, r: number) {
  ctx.save();
  retangulo(ctx, x, y, w, h, r);
  ctx.clip();
  if (img) cobrir(ctx, img, x, y, w, h);
  else {
    ctx.fillStyle = "#1b2a44";
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

/** Gradiente radial "ellipse at X% Y%" aproximado. */
function radial(ctx: Ctx, px: number, py: number, de: string, ate: string, parada: number) {
  const cx = (L * px) / 100;
  const cy = (A * py) / 100;
  const raio = Math.hypot(Math.max(cx, L - cx), Math.max(cy, A - cy)) * 1.15;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, raio);
  g.addColorStop(0, de);
  g.addColorStop(parada, ate);
  g.addColorStop(1, ate);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L, A);
}

/** Barrinha laranja → lima das peças do programa. */
function barra(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, COR.laranja);
  g.addColorStop(1, COR.lima);
  ctx.fillStyle = g;
  retangulo(ctx, x, y, w, h, h / 2);
  ctx.fill();
}

/** Quebra o texto em linhas que cabem em `largura`. */
export function quebrarLinhas(medir: (s: string) => number, texto: string, largura: number): string[] {
  const palavras = texto.trim().split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = "";
  for (const p of palavras) {
    const tenta = atual ? `${atual} ${p}` : p;
    if (!atual || medir(tenta) <= largura) atual = tenta;
    else {
      linhas.push(atual);
      atual = p;
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

function linhas(ctx: Ctx, texto: string, largura: number) {
  return quebrarLinhas((s) => ctx.measureText(s).width, texto, largura);
}

/** Fundo: a foto desfocada e escurecida, um pouco maior que a tela. */
function fundoDesfocado(ctx: Ctx, rec: Recursos, url: string) {
  const d = rec.desfocada(url);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, L, A);
  if (d) {
    ctx.save();
    ctx.imageSmoothingQuality = "high";
    cobrir(ctx, d, -60, -60, L + 120, A + 120);
    ctx.restore();
  }
  ctx.fillStyle = "rgba(0,0,0,.5)";
  ctx.fillRect(0, 0, L, A);
}

/**
 * Polaroide: papel claro, foto com margem maior embaixo, inclinada, com sombra.
 * (cx, cy) é o centro. `p` (0 a 1) é a entrada: sobe 60 px e cresce de 94%.
 */
function polaroide(ctx: Ctx, img: Fonte | null, cx: number, cy: number, w: number, h: number, giro: number, p: number, margem = { lado: 24, baixo: 84 }, raio = 6) {
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, p);
  ctx.translate(cx, cy + entre(60, 0, p));
  ctx.rotate((giro * Math.PI) / 180);
  const s = entre(0.94, 1, p);
  ctx.scale(s, s);
  sombra(ctx, "rgba(0,0,0,.5)", 80, 40);
  ctx.fillStyle = "#fbfaf7";
  retangulo(ctx, -w / 2, -h / 2, w, h, raio);
  ctx.fill();
  semSombra(ctx);
  const x = -w / 2 + margem.lado;
  const y = -h / 2 + margem.lado;
  const iw = w - margem.lado * 2;
  const ih = h - margem.lado - margem.baixo;
  if (img) cobrir(ctx, img, x, y, iw, ih);
  ctx.restore();
}

// ---------- cenas ----------

const KEN_BURNS = [
  { de: { s: 1.02, x: 0, y: 0 }, ate: { s: 1.14, x: -0.025, y: -0.015 } },
  { de: { s: 1.14, x: 0.02, y: 0.015 }, ate: { s: 1.03, x: 0, y: 0 } },
  { de: { s: 1.1, x: 0.03, y: 0 }, ate: { s: 1.1, x: -0.03, y: 0 } },
  { de: { s: 1.16, x: -0.025, y: -0.02 }, ate: { s: 1.03, x: 0, y: 0 } },
  { de: { s: 1.12, x: -0.03, y: 0.02 }, ate: { s: 1.12, x: 0.03, y: -0.02 } },
];

function cenaFoto(ctx: Ctx, rec: Recursos, item: ItemRetro, indice: number, duracao: number, t: number) {
  fundoDesfocado(ctx, rec, item.url);
  const img = rec.imagem(item.url);
  if (item.retrato) {
    polaroide(ctx, img, L / 2, 70 + 450, 680, 900, indice % 2 ? 2.5 : -2, progresso(t, 0, 0.9, CURVA.macia));
    return;
  }
  if (!img) return;
  // Ken Burns: aproxima e anda devagar, de três jeitos diferentes.
  const kb = KEN_BURNS[indice % KEN_BURNS.length];
  const p = progresso(t, 0, duracao + 1, CURVA.easeOut);
  const s = entre(kb.de.s, kb.ate.s, p);
  ctx.save();
  ctx.translate(L / 2, A / 2);
  ctx.scale(s, s);
  ctx.translate(entre(kb.de.x, kb.ate.x, p) * L, entre(kb.de.y, kb.ate.y, p) * A);
  cobrir(ctx, img, -L / 2, -A / 2, L, A);
  ctx.restore();
}

function cenaDupla(ctx: Ctx, rec: Recursos, itens: [ItemRetro, ItemRetro], t: number) {
  fundoDesfocado(ctx, rec, itens[0].url);
  const w = 620;
  const h = 850;
  const vao = 70;
  const x0 = (L - (w * 2 + vao)) / 2;
  polaroide(ctx, rec.imagem(itens[0].url), x0 + w / 2, A / 2 - 25, w, h, -3, progresso(t, 0, 0.9, CURVA.macia));
  polaroide(ctx, rec.imagem(itens[1].url), x0 + w + vao + w / 2, A / 2 + 25, w, h, 2.5, progresso(t, 0.35, 0.9, CURVA.macia));
}

function cenaMosaico(ctx: Ctx, rec: Recursos, itens: ItemRetro[], t: number) {
  radial(ctx, 30, 20, "#133e7a", COR.navyEscuro, 0.7);
  const quadros = [
    [70, 70, 1080, 940],
    [1180, 70, 670, 455],
    [1180, 555, 670, 455],
  ];
  itens.slice(0, 3).forEach((item, k) => {
    const [x, y, w, h] = quadros[k];
    const atraso = k * 0.4;
    const p = progresso(t, atraso, 0.8, CURVA.macia);
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, entre(40, 0, p));
    sombra(ctx, "rgba(0,0,0,.45)", 50, 24);
    ctx.fillStyle = "#0b1730";
    retangulo(ctx, x, y, w, h, 14);
    ctx.fill();
    semSombra(ctx);
    retangulo(ctx, x, y, w, h, 14);
    ctx.clip();
    const img = rec.imagem(item.url);
    if (img) {
      const z = entre(1.08, 1, progresso(t, atraso, 6, CURVA.easeOut));
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(z, z);
      cobrir(ctx, img, -w / 2, -h / 2, w, h);
    }
    ctx.restore();
  });
}

const MESA: Record<number, [number, number, number][]> = {
  4: [[520, 330, -6], [1390, 320, 5], [600, 760, 4], [1330, 770, -5]],
  5: [[430, 330, -7], [960, 300, 3], [1490, 340, -4], [690, 770, 5], [1240, 760, -3]],
};

function cenaColagem(ctx: Ctx, rec: Recursos, itens: ItemRetro[], duracao: number, t: number) {
  fundoDesfocado(ctx, rec, itens[0].url);
  const v = ctx.createRadialGradient(L / 2, A / 2, 0, L / 2, A / 2, Math.hypot(L, A) / 2);
  v.addColorStop(0, "rgba(7,29,64,.15)");
  v.addColorStop(0.8, "rgba(7,29,64,.65)");
  v.addColorStop(1, "rgba(7,29,64,.65)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, L, A);
  const lugares = MESA[itens.length] ?? MESA[5];
  const intervalo = Math.min(0.9, (duracao * 0.45) / itens.length);
  const mesa = entre(1.06, 1, progresso(t, 0, duracao + 1, CURVA.easeOut));
  ctx.save();
  ctx.translate(L / 2, A / 2);
  ctx.scale(mesa, mesa);
  ctx.translate(-L / 2, -A / 2);
  itens.forEach((f, k) => {
    const [x, y, giro] = lugares[k] ?? [960, 540, 0];
    const atraso = 0.3 + k * intervalo;
    const linear = progresso(t, atraso, 0.75);
    if (linear <= 0) return;
    const p = progresso(t, atraso, 0.75, CURVA.queda);
    const larg = f.retrato ? 400 : 560;
    const alt = f.retrato ? 520 : 400;
    ctx.save();
    ctx.globalAlpha = Math.min(1, linear / 0.6);
    ctx.translate(x, y + entre(-140, 0, p));
    ctx.rotate(((giro + entre(14, 0, p)) * Math.PI) / 180);
    const s = entre(1.35, 1, p);
    ctx.scale(s, s);
    sombra(ctx, "rgba(0,0,0,.55)", 60, 30);
    ctx.fillStyle = "#fbfaf7";
    retangulo(ctx, -larg / 2, -alt / 2, larg, alt, 4);
    ctx.fill();
    semSombra(ctx);
    const img = rec.imagem(f.url);
    if (img) cobrir(ctx, img, -larg / 2 + 18, -alt / 2 + 18, larg - 36, alt - 18 - 64);
    ctx.restore();
  });
  ctx.restore();
}

function cenaGrade(ctx: Ctx, rec: Recursos, itens: ItemRetro[], duracao: number, t: number) {
  ctx.fillStyle = COR.navyEscuro;
  ctx.fillRect(0, 0, L, A);
  const linhasDaGrade = itens.length > 6 ? 3 : 2;
  const pad = 12;
  const vao = 12;
  const cw = (L - pad * 2 - vao * 2) / 3;
  const ch = (A - pad * 2 - vao * (linhasDaGrade - 1)) / linhasDaGrade;
  const afasta = entre(1, 1.06, progresso(t, 0, duracao + 1));
  ctx.save();
  ctx.translate(L / 2, A / 2);
  ctx.scale(afasta, afasta);
  ctx.translate(-L / 2, -A / 2);
  itens.forEach((f, k) => {
    const onda = Math.floor(k / 3) + (k % 3);
    const p = progresso(t, 0.2 + onda * 0.17, 0.65, CURVA.macia);
    if (p <= 0) return;
    const x = pad + (k % 3) * (cw + vao);
    const y = pad + Math.floor(k / 3) * (ch + vao);
    const s = entre(0.82, 1, p);
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(x + cw / 2, y + ch / 2);
    ctx.scale(s, s);
    fotoArredondada(ctx, rec.imagem(f.url), -cw / 2, -ch / 2, cw, ch, 10);
    // Clarão da entrada (brightness 1,8 → 1).
    if (p < 1) {
      ctx.globalAlpha = (1 - p) * 0.45;
      ctx.fillStyle = "#fff";
      retangulo(ctx, -cw / 2, -ch / 2, cw, ch, 10);
      ctx.fill();
    }
    ctx.restore();
  });
  ctx.restore();
  // Vinheta nas bordas.
  const v = ctx.createRadialGradient(L / 2, A / 2, A * 0.45, L / 2, A / 2, Math.hypot(L, A) / 2);
  v.addColorStop(0, "rgba(7,29,64,0)");
  v.addColorStop(1, "rgba(7,29,64,.55)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, L, A);
}

function cenaFaixa(ctx: Ctx, rec: Recursos, itens: ItemRetro[], duracao: number, t: number) {
  radial(ctx, 50, 40, "#1d2433", "#07090f", 0.75);
  const quadro = 760;
  const vao = 36;
  const largura = itens.length * (quadro + vao) + vao;
  const de = 260;
  const ate = -(largura - L - 120);
  const x0 = -120 + entre(de, ate, progresso(t, 0, duracao + 0.5));
  ctx.save();
  // A tira fica inclinada (-3°) em torno do centro da faixa de 2160 × 660.
  ctx.translate(L / 2, 210 + 330);
  ctx.rotate((-3 * Math.PI) / 180);
  ctx.translate(-L / 2, -(210 + 330));
  const y0 = 210;
  sombra(ctx, "rgba(0,0,0,.6)", 80, 40);
  ctx.fillStyle = "#111";
  ctx.fillRect(x0, y0, largura, 660);
  semSombra(ctx);
  // Furinhos do filme.
  ctx.fillStyle = "rgba(255,255,255,.7)";
  const primeiro = Math.max(0, Math.floor((-x0 - 200) / 64));
  for (let k = primeiro; k * 64 < largura; k++) {
    const x = x0 + k * 64 + 18;
    if (x > L + 200) break;
    ctx.fillRect(x, y0 + 22, 28, 30);
    ctx.fillRect(x, y0 + 660 - 52, 28, 30);
  }
  itens.forEach((f, k) => {
    const x = x0 + vao + k * (quadro + vao);
    if (x > L + 200 || x + quadro < -200) return;
    fotoArredondada(ctx, rec.imagem(f.url), x, y0 + 80, quadro, 500, 6);
    ctx.font = fonte(800, 20);
    ctx.fillStyle = COR.laranja;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillText(`${k + 1}A`, x + 12, y0 + 80 + 500 - 10);
  });
  ctx.restore();
}

function cenaVideo(ctx: Ctx, rec: Recursos, item: ItemRetro, t: number) {
  const q = rec.quadroDoVideo(item);
  if (!item.retrato) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, L, A);
    if (q) cobrir(ctx, q, 0, 0, L, A);
    return;
  }
  // Vídeo em pé: como um celular no meio da tela.
  radial(ctx, 50, 40, "#164a8f", COR.navyEscuro, 0.7);
  const h = 980;
  const w = (h * 9) / 16;
  const p = progresso(t, 0, 0.8, CURVA.macia);
  ctx.save();
  ctx.globalAlpha = p;
  ctx.translate(0, entre(40, 0, p));
  const x = (L - w) / 2;
  const y = 50;
  sombra(ctx, "rgba(0,0,0,.6)", 90, 40);
  ctx.fillStyle = "#0b1220";
  retangulo(ctx, x, y, w, h, 36);
  ctx.fill();
  semSombra(ctx);
  fotoArredondada(ctx, q, x + 10, y + 10, w - 20, h - 20, 26);
  ctx.restore();
}

/** Régua do ano no pé do capítulo (a mesma do telão). */
function reguaDoAno(ctx: Ctx, mes: number, mesDe: number | null, ano: number, t: number) {
  const entrada = progresso(t, 0.2, 0.7, CURVA.macia);
  if (entrada <= 0) return;
  const anda = progresso(t, 0.5, 1.3, CURVA.regua);
  const de = mesDe === null ? REGUA.x : xDoMes(mesDe);
  const x = entre(de, xDoMes(mes), anda);
  const topo = REGUA.y - 70;
  ctx.save();
  ctx.globalAlpha = entrada;
  ctx.translate(0, entre(40, 0, entrada));
  ctx.fillStyle = "rgba(255,255,255,.22)";
  retangulo(ctx, REGUA.x, topo + 70, REGUA.largura, 4, 2);
  ctx.fill();
  if (x > REGUA.x) barra(ctx, REGUA.x, topo + 69, x - REGUA.x, 6);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  MESES_CURTOS.forEach((m, i) => {
    ctx.font = fonte(i === mes ? 900 : 700, 22);
    ctx.fillStyle = i === mes ? COR.lima : i < mes ? "rgba(255,255,255,.75)" : "rgba(255,255,255,.4)";
    ctx.fillText(m, xDoMes(i), topo + 86);
  });
  // Marcador com o mês e o ano.
  ctx.save();
  sombra(ctx, "rgba(0,0,0,.4)", 14, 4);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(x, topo + 73, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "rgba(243,112,33,.33)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, topo + 73, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = fonte(900, 30);
  const nome = `${MESES_LONGOS[mes]} `;
  ctx.font = fonte(700, 30);
  const wAno = ctx.measureText(String(ano)).width;
  ctx.font = fonte(900, 30);
  const wNome = ctx.measureText(nome).width;
  const x0 = x - (wNome + wAno) / 2;
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff";
  ctx.fillText(nome, x0, topo + 4);
  ctx.font = fonte(700, 30);
  ctx.fillStyle = "rgba(255,255,255,.65)";
  ctx.fillText(String(ano), x0 + wNome, topo + 4);
  ctx.restore();
}

function cenaCapitulo(ctx: Ctx, rec: Recursos, titulo: string, texto: string | null, fotos: ItemRetro[], t: number, regua: { mes: number | null; mesDe: number | null; ano: number | null }) {
  radial(ctx, 75, 40, "#164a8f", COR.navyEscuro, 0.65);
  fotos.forEach((f, i) => {
    const left = 1040 + 60 + i * 130;
    const top = 150 + 40 + (i % 2) * 90;
    polaroide(ctx, rec.imagem(f.url), left + 210, top + 270, 420, 540, [-7, 4, -2][i] ?? 0, progresso(t, 0.2 + i * 0.22, 0.9, CURVA.macia));
  });
  const p = progresso(t, 0, 0.9, CURVA.macia);
  ctx.save();
  ctx.globalAlpha = p;
  ctx.translate(0, entre(40, 0, p));
  const tam = titulo.length > 28 ? 92 : 124;
  ctx.font = fonte(900, tam);
  const ls = linhas(ctx, titulo, 860);
  const altTitulo = ls.length * tam * 0.95;
  let ts: string[] = [];
  const tamTexto = texto && texto.length > 80 ? 40 : 48;
  if (texto) {
    ctx.font = fonte(600, tamTexto);
    ts = linhas(ctx, texto, 860);
  }
  const altTexto = ts.length ? 30 + ts.length * tamTexto * 1.25 : 0;
  const total = 10 + 34 + altTitulo + altTexto;
  let y = (A - total) / 2;
  barra(ctx, 140, y, 120, 10);
  y += 44;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = fonte(900, tam);
  ls.forEach((l, k) => ctx.fillText(l, 140, y + k * tam * 0.95));
  y += altTitulo + 30;
  ctx.font = fonte(600, tamTexto);
  ctx.fillStyle = "rgba(255,255,255,.85)";
  ts.forEach((l, k) => ctx.fillText(l, 140, y + k * tamTexto * 1.25));
  ctx.restore();
  if (regua.mes !== null && regua.ano !== null) reguaDoAno(ctx, regua.mes, regua.mesDe, regua.ano, t);
}

/** Duas fotos cortadas na diagonal (60% no alto, 40% embaixo), cada uma entrando do seu lado. */
function cenaDiagonal(ctx: Ctx, rec: Recursos, itens: [ItemRetro, ItemRetro], t: number) {
  ctx.fillStyle = COR.navyEscuro;
  ctx.fillRect(0, 0, L, A);
  const topo = L * DIAGONAL.topo;
  const base = L * DIAGONAL.base;
  const lados: [ItemRetro, boolean, number][] = [
    [itens[0], true, 0],
    [itens[1], false, 0.25],
  ];
  for (const [item, esquerda, atraso] of lados) {
    const p = progresso(t, atraso, 0.9, CURVA.macia);
    if (p <= 0) continue;
    ctx.save();
    ctx.globalAlpha = entre(0.2, 1, p);
    ctx.translate(entre(esquerda ? -0.4 * L : 0.4 * L, 0, p), 0);
    ctx.beginPath();
    if (esquerda) {
      ctx.moveTo(0, 0);
      ctx.lineTo(topo, 0);
      ctx.lineTo(base, A);
      ctx.lineTo(0, A);
    } else {
      ctx.moveTo(topo, 0);
      ctx.lineTo(L, 0);
      ctx.lineTo(L, A);
      ctx.lineTo(base, A);
    }
    ctx.closePath();
    ctx.clip();
    const img = rec.imagem(item.url);
    if (img) {
      const x = esquerda ? 0 : base;
      const w = L * DIAGONAL.topo;
      const z = entre(1.08, 1, progresso(t, atraso, 7, CURVA.easeOut));
      ctx.translate(x + w / 2, A / 2);
      ctx.scale(z, z);
      cobrir(ctx, img, -w / 2, -A / 2, w, A);
    }
    ctx.restore();
  }
  // Traço branco no corte, desenhando de cima para baixo.
  const traco = progresso(t, 0.45, 0.9, CURVA.traco);
  if (traco > 0) {
    ctx.save();
    sombra(ctx, "rgba(0,0,0,.45)", 12, 0);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 12;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo(topo + ((base - topo) * -20) / (A + 40), -20);
    ctx.lineTo(entre(topo, base, traco), entre(-20, A + 20, traco));
    ctx.stroke();
    ctx.restore();
  }
}

/** Pilha de fotos impressas: entram de baixo para cima e a de cima voa, mostrando a próxima. */
function cenaPilha(ctx: Ctx, rec: Recursos, itens: ItemRetro[], duracao: number, t: number) {
  const n = itens.length;
  fundoDesfocado(ctx, rec, itens[n - 1].url);
  const v = ctx.createRadialGradient(L / 2, A / 2, 0, L / 2, A / 2, Math.hypot(L, A) / 2);
  v.addColorStop(0, "rgba(7,29,64,.1)");
  v.addColorStop(0.8, "rgba(7,29,64,.6)");
  v.addColorStop(1, "rgba(7,29,64,.6)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, L, A);
  for (let k = n - 1; k >= 0; k--) {
    const f = itens[k];
    const lugar = PILHA[k % PILHA.length];
    const { w, h } = tamanhoNaPilha(f.retrato);
    const entrada = progresso(t, (n - 1 - k) * 0.14, 0.8, CURVA.macia);
    if (entrada <= 0) continue;
    const voo = k < n - 1 ? progresso(t, saidaDaPilha(k, n, duracao), 0.7, CURVA.voo) : 0;
    if (voo >= 1) continue;
    ctx.save();
    ctx.globalAlpha = Math.min(1, entrada) * (1 - voo);
    ctx.translate(L / 2 + lugar.dx + lugar.vx * voo, A / 2 + lugar.dy + entre(60, 0, entrada) - 240 * voo);
    ctx.rotate(((lugar.giro + lugar.vr * voo) * Math.PI) / 180);
    const s = entre(0.94, 1, entrada);
    ctx.scale(s, s);
    sombra(ctx, "rgba(0,0,0,.5)", 80, 40);
    ctx.fillStyle = "#fbfaf7";
    retangulo(ctx, -w / 2, -h / 2, w, h, 6);
    ctx.fill();
    semSombra(ctx);
    const img = rec.imagem(f.url);
    if (img) cobrir(ctx, img, -w / 2 + 22, -h / 2 + 22, w - 44, h - 22 - 76);
    ctx.restore();
  }
}

/** Três faixas em pé: entram alternando de baixo e de cima, e cada foto anda no sentido contrário da vizinha. */
function cenaTiras(ctx: Ctx, rec: Recursos, itens: ItemRetro[], duracao: number, t: number) {
  ctx.fillStyle = COR.navyEscuro;
  ctx.fillRect(0, 0, L, A);
  const w = (L - TIRAS.vao * 4) / 3;
  const sobra = A * TIRAS.sobra;
  const anda = progresso(t, 0, duracao + 1);
  itens.slice(0, 3).forEach((f, k) => {
    const sobe = k % 2 === 0;
    const p = progresso(t, k * 0.16, 0.9, CURVA.macia);
    if (p <= 0) return;
    const x = TIRAS.vao + k * (w + TIRAS.vao);
    ctx.save();
    ctx.translate(0, entre(sobe ? 1.05 * A : -1.05 * A, 0, p));
    retangulo(ctx, x, 0, w, A, 8);
    ctx.clip();
    const img = rec.imagem(f.url);
    if (img) cobrir(ctx, img, x, sobe ? entre(0, -sobra, anda) : entre(-sobra, 0, anda), w, A + sobra);
    ctx.restore();
  });
  const v = ctx.createRadialGradient(L / 2, A / 2, A * 0.45, L / 2, A / 2, Math.hypot(L, A) / 2);
  v.addColorStop(0, "rgba(7,29,64,0)");
  v.addColorStop(1, "rgba(7,29,64,.5)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, L, A);
}

/** "2026 em números": os totais contando de zero, um depois do outro. */
function cenaNumeros(ctx: Ctx, rec: Recursos, titulo: string, numeros: NumeroDaRetro[], fotos: ItemRetro[], duracao: number, t: number) {
  radial(ctx, 20, 10, "#164a8f", COR.navyEscuro, 0.7);
  if (fotos.length) {
    const p = progresso(t, 0, duracao + 1);
    ctx.save();
    ctx.translate(0, entre(0, -0.02 * (A + 80), p));
    ctx.translate(L / 2, A / 2);
    const z = entre(1.04, 1.1, p);
    ctx.scale(z, z);
    ctx.translate(-L / 2, -A / 2);
    // Grade 6 × 4 um pouco maior que a tela (inset -40), bem apagada.
    const gap = 10;
    const cw = (L + 80 - gap * 5) / 6;
    const ch = (A + 80 - gap * 3) / 4;
    ctx.globalAlpha = 0.13;
    fotos.slice(0, 24).forEach((f, k) => fotoArredondada(ctx, rec.imagem(f.url), -40 + (k % 6) * (cw + gap), -40 + Math.floor(k / 6) * (ch + gap), cw, ch, 8));
    ctx.restore();
  }
  const g = ctx.createLinearGradient(0, 0, 0, A);
  g.addColorStop(0, "rgba(7,29,64,.35)");
  g.addColorStop(1, "rgba(7,29,64,.8)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L, A);
  const pt = progresso(t, 0.15, 0.8, CURVA.macia);
  ctx.save();
  ctx.globalAlpha = pt;
  ctx.translate(0, entre(40, 0, pt));
  barra(ctx, 140, 110, 120, 10);
  ctx.font = fonte(900, 84);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(titulo, 140, 110 + 36);
  ctx.restore();
  const lugares = lugaresDosNumeros(numeros.length);
  const tam = tamanhoDoNumero(numeros.length);
  numeros.forEach((n, k) => {
    const { x, y } = lugares[k];
    const entrada = ENTRADA_NUMERO(k);
    const p = progresso(t, entrada, 0.7, CURVA.macia);
    if (p <= 0) return;
    const conta = Math.min(1, Math.max(0, (t - entrada) / SEGUNDOS_CONTANDO));
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, entre(40, 0, p));
    ctx.fillStyle = k % 2 ? COR.lima : COR.laranja;
    retangulo(ctx, x, y, 54, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = fonte(900, tam);
    ctx.fillText(textoDoNumero(n, contagem(n.valor, conta)), x - 3, y + 7 + 18);
    ctx.font = fonte(700, 38);
    ctx.fillStyle = "rgba(255,255,255,.78)";
    ctx.fillText(n.rotulo, x, y + 7 + 18 + tam * 0.95 + 12);
    ctx.restore();
  });
  logo(ctx, rec);
}

function mosaicoDeFundo(ctx: Ctx, rec: Recursos, fotos: ItemRetro[], colunas: number, linhasDaGrade: number, gap: number, raio: number, opacidade: number, zoom = 1) {
  const cw = (L - gap * 2 - gap * (colunas - 1)) / colunas;
  const ch = (A - gap * 2 - gap * (linhasDaGrade - 1)) / linhasDaGrade;
  ctx.save();
  ctx.globalAlpha = opacidade;
  ctx.translate(L / 2, A / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-L / 2, -A / 2);
  fotos.slice(0, colunas * linhasDaGrade).forEach((f, k) => {
    fotoArredondada(ctx, rec.imagem(f.url), gap + (k % colunas) * (cw + gap), gap + Math.floor(k / colunas) * (ch + gap), cw, ch, raio);
  });
  ctx.restore();
}

function logo(ctx: Ctx, rec: Recursos) {
  if (!rec.logo) return;
  const w = 170;
  const h = (w * rec.logo.height) / rec.logo.width;
  ctx.save();
  ctx.globalAlpha *= 0.85;
  ctx.drawImage(rec.logo, L - 48 - w, A - 36 - h, w, h);
  ctx.restore();
}

function abertura(ctx: Ctx, rec: Recursos, textos: Textos, duracao: number, t: number) {
  radial(ctx, 30, 20, "#133e7a", COR.navyEscuro, 0.7);
  if (textos.fotos.length) mosaicoDeFundo(ctx, rec, textos.fotos, 4, 2, 10, 8, 0.35, entre(1, 1.05, progresso(t, 0, duracao + 1)));
  const g = ctx.createLinearGradient(0, 0, 0, A);
  g.addColorStop(0, "rgba(7,29,64,.25)");
  g.addColorStop(1, "rgba(7,29,64,.85)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L, A);
  const p = progresso(t, 0.3, 0.9, CURVA.macia);
  ctx.save();
  ctx.globalAlpha = p;
  ctx.translate(0, entre(40, 0, p));
  const titulo = (textos.titulo || "Retrospectiva").toUpperCase();
  ctx.font = fonte(900, 150);
  const ls = linhas(ctx, titulo, L - 280);
  const sub = textos.subtitulo.trim();
  let y = A - 190;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (sub) {
    ctx.font = fonte(700, 52);
    ctx.fillStyle = "rgba(255,255,255,.82)";
    ctx.fillText(sub, 140, y - 10);
    y -= 52 + 22;
  }
  ctx.font = fonte(900, 150);
  ctx.fillStyle = "#fff";
  for (let k = ls.length - 1; k >= 0; k--) {
    ctx.fillText(ls[k], 140, y - 14);
    y -= 150 * 0.92;
  }
  barra(ctx, 140, y - 34 - 10 + 20, 140, 10);
  ctx.restore();
  logo(ctx, rec);
}

function encerramento(ctx: Ctx, rec: Recursos, textos: Textos, t: number) {
  ctx.fillStyle = COR.navyEscuro;
  ctx.fillRect(0, 0, L, A);
  mosaicoDeFundo(ctx, rec, textos.fotos, 6, 3, 8, 6, 0.28, entre(1.04, 1, progresso(t, 0, 6, CURVA.easeOut)));
  const v = ctx.createRadialGradient(L / 2, A * 0.55, 0, L / 2, A * 0.55, Math.hypot(L, A) / 2);
  v.addColorStop(0, "rgba(7,29,64,.55)");
  v.addColorStop(0.75, "rgba(7,29,64,.92)");
  v.addColorStop(1, "rgba(7,29,64,.92)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, L, A);
  const p = progresso(t, 0.3, 1.2, CURVA.macia);
  ctx.save();
  ctx.globalAlpha = p;
  ctx.translate(0, entre(40, 0, p));
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = fonte(900, 112);
  const ls = linhas(ctx, "Obrigado por cada momento", 1600);
  const total = 48 + 18 + ls.length * 112 * 0.95 + 36 + 10;
  let y = (A - total) / 2;
  ctx.font = fonte(800, 40);
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.fillText(textos.titulo || "Retrospectiva", L / 2, y);
  y += 48 + 18;
  ctx.font = fonte(900, 112);
  ctx.fillStyle = "#fff";
  ls.forEach((l, k) => ctx.fillText(l, L / 2, y + k * 112 * 0.95));
  y += ls.length * 112 * 0.95 + 36;
  barra(ctx, L / 2 - 80, y, 160, 10);
  ctx.restore();
  logo(ctx, rec);
}

/** Título no canto, legenda do mês ou a frase da foto (por cima da cena). */
function sobreposicoes(ctx: Ctx, trecho: Extract<Trecho, { tipo: "cena" }>, titulo: string, t: number) {
  const c = trecho.cena;
  if (c.tipo === "capitulo" || c.tipo === "numeros") return;
  if (titulo) {
    ctx.save();
    sombra(ctx, "rgba(0,0,0,.5)", 12, 2);
    barra(ctx, 60, 48 + 18 - 3.5, 54, 7);
    ctx.font = fonte(800, 30);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(titulo, 60 + 54 + 16, 48 + 19);
    ctx.restore();
  }
  const legenda = "legenda" in c ? c.legenda : null;
  const frase = "frase" in c ? c.frase : null;
  if (frase) {
    const tam = frase.length > 70 ? 52 : 68;
    ctx.font = fonte(900, tam);
    const ls = linhas(ctx, frase, 1400);
    const altFrase = ls.length * tam * 1.08;
    const altBloco = (legenda ? 28 * 1.2 + 12 : 0) + 8 + 20 + altFrase;
    const topo = A - 64 - altBloco;
    const g = ctx.createLinearGradient(0, topo - 160, 0, A);
    g.addColorStop(0, "rgba(4,16,36,0)");
    g.addColorStop(0.6, "rgba(4,16,36,.78)");
    g.addColorStop(1, "rgba(4,16,36,.78)");
    ctx.fillStyle = g;
    ctx.fillRect(0, topo - 160, L, A - topo + 160);
    const p = progresso(t, 0.35, 0.8, CURVA.macia);
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, entre(40, 0, p));
    let y = topo;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if (legenda) {
      ctx.font = fonte(800, 28);
      ctx.fillStyle = COR.lima;
      ctx.fillText(legenda, 60, y);
      y += 28 * 1.2 + 12;
    }
    barra(ctx, 60, y, 90, 8);
    y += 28;
    ctx.font = fonte(900, tam);
    ctx.fillStyle = "#fff";
    sombra(ctx, "rgba(0,0,0,.45)", 18, 2);
    ls.forEach((l, k) => ctx.fillText(l, 60, y + k * tam * 1.08));
    ctx.restore();
  } else if (legenda) {
    const p = progresso(t, 0.3, 0.7, CURVA.ease);
    ctx.save();
    ctx.globalAlpha = p;
    ctx.translate(0, entre(40, 0, p));
    ctx.font = fonte(800, 34);
    const w = ctx.measureText(legenda).width + 56;
    const h = 34 * 1.2 + 28;
    const y = A - 54 - h;
    ctx.fillStyle = "rgba(7,29,64,.72)";
    retangulo(ctx, 60, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(legenda, 60 + 28, y + h / 2 + 1);
    ctx.restore();
  }
}

/** Um trecho inteiro no seu segundo `t` (contado do início dele). */
export function desenharTrecho(ctx: Ctx, rec: Recursos, textos: Textos, trecho: Trecho, t: number) {
  ctx.save();
  if (trecho.tipo === "abertura") abertura(ctx, rec, textos, trecho.fim - trecho.inicio, t);
  else if (trecho.tipo === "encerramento") encerramento(ctx, rec, textos, t);
  else {
    const c = trecho.cena;
    const i = trecho.indice;
    if (c.tipo === "foto") cenaFoto(ctx, rec, c.item, i, c.duracao, t);
    else if (c.tipo === "dupla") cenaDupla(ctx, rec, c.itens, t);
    else if (c.tipo === "mosaico") cenaMosaico(ctx, rec, c.itens, t);
    else if (c.tipo === "colagem") cenaColagem(ctx, rec, c.itens, c.duracao, t);
    else if (c.tipo === "grade") cenaGrade(ctx, rec, c.itens, c.duracao, t);
    else if (c.tipo === "faixa") cenaFaixa(ctx, rec, c.itens, c.duracao, t);
    else if (c.tipo === "video") cenaVideo(ctx, rec, c.item, t);
    else if (c.tipo === "capitulo") cenaCapitulo(ctx, rec, c.titulo, c.texto, c.fotos, t, c);
    else if (c.tipo === "diagonal") cenaDiagonal(ctx, rec, c.itens, t);
    else if (c.tipo === "pilha") cenaPilha(ctx, rec, c.itens, c.duracao, t);
    else if (c.tipo === "tiras") cenaTiras(ctx, rec, c.itens, c.duracao, t);
    else if (c.tipo === "numeros") cenaNumeros(ctx, rec, c.titulo, c.numeros, c.fotos, c.duracao, t);
    sobreposicoes(ctx, trecho, textos.titulo, t);
  }
  ctx.restore();
}

/** A cena nova por cima da anterior, conforme a transição (as mesmas do telão). */
function entrarPorCima(ctx: Ctx, nova: CanvasImageSource, tipo: ReturnType<typeof transicaoDoTrecho>, m: number) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // A camada tem o tamanho do vídeo; o contexto principal pode estar em escala (720p).
  const largura = ctx.canvas.width;
  const altura = ctx.canvas.height;
  const desenhar = () => ctx.drawImage(nova, 0, 0, largura, altura);
  if (tipo === "cortina") {
    ctx.beginPath();
    ctx.rect(0, 0, largura * CURVA.cortina(m), altura);
    ctx.clip();
    desenhar();
  } else if (tipo === "circulo") {
    ctx.beginPath();
    ctx.arc(largura / 2, altura / 2, 0.8 * Math.sqrt((largura * largura + altura * altura) / 2) * CURVA.circulo(m), 0, Math.PI * 2);
    ctx.clip();
    desenhar();
  } else if (tipo === "deslizar") {
    ctx.translate(largura * (1 - CURVA.desliza(m)), 0);
    desenhar();
  } else if (tipo === "zoom") {
    const p = CURVA.macia(m);
    const z = entre(1.18, 1, p);
    ctx.globalAlpha = p;
    ctx.translate(largura / 2, altura / 2);
    ctx.scale(z, z);
    ctx.translate(-largura / 2, -altura / 2);
    desenhar();
  } else if (tipo === "clarao") {
    const segundos = m * SEGUNDOS_TRANSICAO.clarao;
    ctx.globalAlpha = CURVA.ease(Math.min(1, segundos / 0.3));
    desenhar();
    // Clarão branco: sobe até 90% no primeiro quarto e some.
    const pico = m < 0.25 ? m / 0.25 : 1 - CURVA.easeOut((m - 0.25) / 0.75);
    ctx.globalAlpha = 0.9 * pico;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, largura, altura);
  } else {
    ctx.globalAlpha = CURVA.ease(m);
    desenhar();
  }
  ctx.restore();
}

/**
 * O quadro do segundo `t` do vídeo. Na troca de cena, a nova aparece por cima
 * da anterior (desenhada numa camada à parte e misturada); no último segundo,
 * tudo escurece.
 */
export function desenharQuadro(ctx: Ctx, camada: Ctx, rec: Recursos, textos: Textos, linha: LinhaDoTempo, t: number) {
  const { atual, anterior, mistura } = trechoNoTempo(linha, t);
  ctx.globalAlpha = 1;
  if (anterior && mistura < 1) {
    const tipo = transicaoDoTrecho(atual);
    // A que sai: parada, ou empurrada (deslizar) ou se afastando (zoom).
    ctx.save();
    if (tipo === "deslizar") ctx.translate(-0.35 * L * CURVA.desliza(mistura), 0);
    if (tipo === "zoom") {
      // Fundo preto na tela toda antes de encolher (o quadro anterior não fica nas bordas).
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, L, A);
      const z = entre(1, 0.9, CURVA.easeIn(mistura));
      ctx.translate(L / 2, A / 2);
      ctx.scale(z, z);
      ctx.translate(-L / 2, -A / 2);
      ctx.globalAlpha = entre(1, 0.3, CURVA.easeIn(mistura));
    }
    desenharTrecho(ctx, rec, textos, anterior, t - anterior.inicio);
    ctx.restore();
    if (tipo === "deslizar") {
      ctx.save();
      ctx.globalAlpha = 0.45 * CURVA.desliza(mistura);
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, L, A);
      ctx.restore();
    }
    camada.clearRect(0, 0, L, A);
    desenharTrecho(camada, rec, textos, atual, t - atual.inicio);
    entrarPorCima(ctx, camada.canvas, tipo, mistura);
  } else {
    desenharTrecho(ctx, rec, textos, atual, t - atual.inicio);
  }
  // Escurece no começo (meio segundo) e no fim.
  const escuro = Math.max(t < 0.5 ? 1 - t / 0.5 : 0, t > linha.total - SEGUNDOS_ESCURECER ? (t - (linha.total - SEGUNDOS_ESCURECER)) / SEGUNDOS_ESCURECER : 0);
  if (escuro > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, escuro);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, L, A);
    ctx.restore();
  }
}

