"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { iniciais } from "@/lib/fotoRegras";
import { carregarPasta, useRetrospectiva } from "@/lib/retrospectivaFotos";
import {
  contagem,
  montarCenas,
  SEGUNDOS_ABERTURA,
  SEGUNDOS_TRANSICAO,
  transicaoDa,
  type Cena,
  type ItemRetro,
  type NumeroDaRetro,
  type NumerosDaRetro,
  type OpcoesRetro,
  type OrganizacaoRetro,
  type Transicao,
} from "@/lib/retrospectiva";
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

/*
 * Dois slides de pessoas e momentos, no tamanho nativo (1920 × 1080):
 * - Com a palavra: foto, nome, cargo e uma linha de apoio, para chamar quem vai falar.
 * - Retrospectiva: fotos de uma pasta do computador, uma a uma, com efeitos.
 */

const L = 1920;
const A = 1080;
const COR = { navy: "#0b2c5f", navyEscuro: "#071d40", laranja: "#f37021", lima: "#b9d531", azul: "#1462c4", cinza: "#5b6b80" };
const F = "'Barlow', 'Helvetica Neue', Arial, sans-serif";

function Logo({ claro }: { claro?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={claro ? "/logos/logo-comite-branca-trim.png" : "/reuniao/logo-atletas.webp"}
      alt=""
      style={{ position: "absolute", right: 48, bottom: 36, width: claro ? 170 : 190, opacity: claro ? 0.85 : 1, filter: claro ? "none" : "drop-shadow(0 2px 6px rgba(0,0,0,.15))" }}
    />
  );
}

/* ---------- Fala ---------- */

export function SlideFala({ nome, cargo, frase, foto, familia }: { nome: string; cargo: string; frase: string; foto?: string; familia?: string }) {
  // Linha de apoio curta ("Participou do programa de 2021 a 2024"); a pessoa fala ao vivo.
  const apoio = frase.trim();
  return (
    <div
      style={{
        position: "relative",
        width: L,
        height: A,
        overflow: "hidden",
        fontFamily: familia ?? F,
        backgroundColor: "#eaf2fb",
        backgroundImage: "url(/reuniao/fundo-claro.webp)",
        backgroundSize: "cover",
      }}
    >
      {/* Arcos atrás da foto: as curvas do programa. */}
      <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
        <circle cx={560} cy={540} r={372} fill="none" stroke={COR.lima} strokeWidth={14} strokeDasharray="700 1700" strokeLinecap="round" transform="rotate(-120 560 540)" />
        <circle cx={560} cy={540} r={400} fill="none" stroke={COR.laranja} strokeWidth={6} strokeDasharray="420 2100" strokeLinecap="round" transform="rotate(20 560 540)" />
        <circle cx={560} cy={540} r={430} fill="none" stroke={COR.azul} strokeOpacity={0.25} strokeWidth={3} />
      </svg>
      <div
        style={{
          position: "absolute",
          left: 560 - 320,
          top: 540 - 320,
          width: 640,
          height: 640,
          borderRadius: "50%",
          overflow: "hidden",
          background: foto ? "#fff" : `linear-gradient(160deg, ${COR.azul}, ${COR.navy})`,
          boxShadow: `0 0 0 16px #fff, 0 30px 70px rgba(7,29,64,.35)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#fff",
          fontSize: 220,
          fontWeight: 900,
        }}
      >
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          iniciais(nome || "?")
        )}
      </div>

      <div style={{ position: "absolute", left: 1060, right: 110, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ fontSize: 46, fontWeight: 800, color: COR.laranja }}>Com a palavra</div>
        <div style={{ marginTop: 10, fontSize: nome.length > 22 ? 104 : 130, fontWeight: 900, lineHeight: 0.95, color: COR.navy, textTransform: "uppercase", textWrap: "balance" } as CSSProperties}>{nome}</div>
        {cargo ? <div style={{ marginTop: 18, fontSize: 44, fontWeight: 800, color: COR.navy }}>{cargo}</div> : null}
        <div style={{ width: 160, height: 10, borderRadius: 5, marginTop: 28, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.lima})` }} />
        {apoio ? <div style={{ marginTop: 24, fontSize: 36, fontWeight: 600, lineHeight: 1.3, color: COR.cinza }}>{apoio}</div> : null}
      </div>
      <Logo />
    </div>
  );
}

/* ---------- Retrospectiva ---------- */

const ESTILO_ANIMACOES = `
@keyframes retro-kb-a { from { transform: scale(1.02) translate(0, 0); } to { transform: scale(1.14) translate(-2.5%, -1.5%); } }
@keyframes retro-kb-b { from { transform: scale(1.14) translate(2%, 1.5%); } to { transform: scale(1.03) translate(0, 0); } }
@keyframes retro-kb-c { from { transform: scale(1.1) translate(3%, 0); } to { transform: scale(1.1) translate(-3%, 0); } }
@keyframes retro-entra { from { opacity: 0; } to { opacity: 1; } }
@keyframes retro-polaroid { from { opacity: 0; transform: translateY(60px) rotate(var(--giro)) scale(.94); } to { opacity: 1; transform: translateY(0) rotate(var(--giro)) scale(1); } }
@keyframes retro-sobe { from { opacity: 0; transform: translateY(40px); } to { opacity: 1; transform: none; } }
@keyframes retro-zoom { from { transform: scale(1.08); } to { transform: scale(1); } }
@keyframes retro-cai { 0% { opacity: 0; transform: translate(-50%, -50%) translateY(-140px) rotate(calc(var(--giro) + 14deg)) scale(1.35); } 60% { opacity: 1; } 100% { opacity: 1; transform: translate(-50%, -50%) rotate(var(--giro)) scale(1); } }
@keyframes retro-mesa { from { transform: scale(1.06); } to { transform: scale(1); } }
@keyframes retro-surge { from { opacity: 0; transform: scale(.82); filter: brightness(1.8); } to { opacity: 1; transform: none; filter: none; } }
@keyframes retro-afasta { from { transform: scale(1); } to { transform: scale(1.06); } }
@keyframes retro-filme { from { transform: translateX(var(--de)); } to { transform: translateX(var(--ate)); } }
@keyframes retro-kb-d { from { transform: scale(1.16) translate(-2.5%, -2%); } to { transform: scale(1.03) translate(0, 0); } }
@keyframes retro-kb-e { from { transform: scale(1.12) translate(-3%, 2%); } to { transform: scale(1.12) translate(3%, -2%); } }
@keyframes retro-de-lado { from { transform: translateX(var(--de)); opacity: .2; } to { transform: none; opacity: 1; } }
@keyframes retro-traco { from { stroke-dashoffset: 1200; } to { stroke-dashoffset: 0; } }
@keyframes retro-voa { from { transform: rotate(var(--giro)); opacity: 1; } to { transform: translate(var(--vx), -240px) rotate(calc(var(--giro) + var(--vr))); opacity: 0; } }
@keyframes retro-tira { from { transform: translateY(var(--de)); } to { transform: translateY(var(--ate)); } }
@keyframes retro-tira-entra { from { transform: translateY(var(--entra)); } to { transform: none; } }
@keyframes retro-regua { from { width: var(--de); } to { width: var(--ate); } }
@keyframes retro-marca { from { left: var(--de); } to { left: var(--ate); } }
@keyframes retro-flutua { from { transform: scale(1.04) translateY(0); } to { transform: scale(1.1) translateY(-2%); } }
/* Transições: a cena nova entra por cima da anterior. */
.retro-camada { position: absolute; inset: 0; overflow: hidden; }
.retro-camada > .retro-cena { animation: none !important; }
@keyframes retro-cortina { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
@keyframes retro-circulo { from { clip-path: circle(0% at 50% 50%); } to { clip-path: circle(80% at 50% 50%); } }
@keyframes retro-desliza-entra { from { transform: translateX(100%); } to { transform: none; } }
@keyframes retro-desliza-sai { from { transform: none; filter: none; } to { transform: translateX(-35%); filter: brightness(.55); } }
@keyframes retro-zoom-entra { from { opacity: 0; transform: scale(1.18); } to { opacity: 1; transform: none; } }
@keyframes retro-zoom-sai { from { transform: none; opacity: 1; } to { transform: scale(.9); opacity: .3; } }
@keyframes retro-clarao { 0% { opacity: 0; } 25% { opacity: .9; } 100% { opacity: 0; } }
.retro-entra-esmaecer { animation: retro-entra ${SEGUNDOS_TRANSICAO.esmaecer}s ease both; }
.retro-entra-cortina { animation: retro-cortina ${SEGUNDOS_TRANSICAO.cortina}s cubic-bezier(.7,0,.2,1) both; }
.retro-entra-circulo { animation: retro-circulo ${SEGUNDOS_TRANSICAO.circulo}s cubic-bezier(.6,0,.2,1) both; }
.retro-entra-deslizar { animation: retro-desliza-entra ${SEGUNDOS_TRANSICAO.deslizar}s cubic-bezier(.65,0,.25,1) both; }
.retro-sai-deslizar { animation: retro-desliza-sai ${SEGUNDOS_TRANSICAO.deslizar}s cubic-bezier(.65,0,.25,1) both; }
.retro-entra-zoom { animation: retro-zoom-entra ${SEGUNDOS_TRANSICAO.zoom}s cubic-bezier(.2,.7,.2,1) both; }
.retro-sai-zoom { animation: retro-zoom-sai ${SEGUNDOS_TRANSICAO.zoom}s ease-in both; }
.retro-entra-clarao { animation: retro-entra .3s ease both; }
.retro-clarao { position: absolute; inset: 0; background: #fff; pointer-events: none; animation: retro-clarao ${SEGUNDOS_TRANSICAO.clarao}s ease-out both; }
.retro-pausado .retro-mov, .retro-pausado .retro-camada { animation-play-state: paused !important; }
@media (prefers-reduced-motion: reduce) { .retro-mov, .retro-camada { animation: none !important; } }
`;

const EFEITOS = ["retro-kb-a", "retro-kb-b", "retro-kb-c", "retro-kb-d", "retro-kb-e"];

/** A mesma foto, desfocada e escurecida, atrás de tudo. */
function FundoDesfocado({ url }: { url: string }) {
  return <div style={{ position: "absolute", inset: -60, backgroundImage: `url("${url}")`, backgroundSize: "cover", backgroundPosition: "center", filter: "blur(38px) brightness(.5) saturate(1.2)" }} />;
}

/** Foto impressa (polaroide), levemente inclinada. */
function Impressa({ url, giro, largura, altura, atraso = 0, estilo }: { url: string; giro: number; largura: number; altura: number; atraso?: number; estilo?: CSSProperties }) {
  return (
    <div
      className="retro-mov"
      style={
        {
          width: largura,
          height: altura,
          padding: "24px 24px 84px",
          background: "#fbfaf7",
          borderRadius: 6,
          boxShadow: "0 40px 80px rgba(0,0,0,.5)",
          "--giro": `${giro}deg`,
          transform: `rotate(${giro}deg)`,
          animation: `retro-polaroid 900ms cubic-bezier(.2,.7,.2,1) ${atraso}ms both`,
          ...estilo,
        } as CSSProperties
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    </div>
  );
}

function CenaFoto({ item, indice, duracao }: { item: ItemRetro; indice: number; duracao: number }) {
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, animation: "retro-entra 900ms ease both" }}>
      <FundoDesfocado url={item.url} />
      {item.retrato ? (
        <div style={{ position: "absolute", left: "50%", top: 70, marginLeft: -340 }}>
          <Impressa url={item.url} giro={indice % 2 ? 2.5 : -2} largura={680} altura={900} />
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.url}
          alt=""
          className="retro-mov"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", animation: `${EFEITOS[indice % EFEITOS.length]} ${duracao + 1}s ease-out both` }}
        />
      )}
    </div>
  );
}

function CenaDupla({ itens }: { itens: [ItemRetro, ItemRetro] }) {
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, animation: "retro-entra 900ms ease both" }}>
      <FundoDesfocado url={itens[0].url} />
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 70 }}>
        <Impressa url={itens[0].url} giro={-3} largura={620} altura={850} />
        <Impressa url={itens[1].url} giro={2.5} largura={620} altura={850} atraso={350} estilo={{ marginTop: 50 }} />
      </div>
    </div>
  );
}

/** Uma grande à esquerda e duas empilhadas à direita, entrando uma de cada vez. */
function CenaMosaico({ itens }: { itens: ItemRetro[] }) {
  const quadro = (url: string, atraso: number, estilo: CSSProperties) => (
    <div className="retro-mov" style={{ position: "absolute", overflow: "hidden", borderRadius: 14, boxShadow: "0 24px 50px rgba(0,0,0,.45)", animation: `retro-sobe 800ms cubic-bezier(.2,.7,.2,1) ${atraso}ms both`, ...estilo }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" className="retro-mov" style={{ width: "100%", height: "100%", objectFit: "cover", animation: `retro-zoom 6s ease-out ${atraso}ms both` }} />
    </div>
  );
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 30% 20%, #133e7a, ${COR.navyEscuro} 70%)`, animation: "retro-entra 700ms ease both" }}>
      {quadro(itens[0].url, 0, { left: 70, top: 70, width: 1080, height: 940 })}
      {itens[1] ? quadro(itens[1].url, 400, { left: 1180, top: 70, width: 670, height: 455 }) : null}
      {itens[2] ? quadro(itens[2].url, 800, { left: 1180, top: 555, width: 670, height: 455 }) : null}
    </div>
  );
}

/** Fotos impressas caindo sobre a mesa, uma por vez, cada uma mais inclinada para um lado. */
const MESA: Record<number, [number, number, number][]> = {
  4: [[520, 330, -6], [1390, 320, 5], [600, 760, 4], [1330, 770, -5]],
  5: [[430, 330, -7], [960, 300, 3], [1490, 340, -4], [690, 770, 5], [1240, 760, -3]],
};

function CenaColagem({ itens, duracao }: { itens: ItemRetro[]; duracao: number }) {
  const lugares = MESA[itens.length] ?? MESA[5];
  // Cada foto cai num intervalo; a última termina de cair antes da metade da cena.
  const intervalo = Math.min(900, (duracao * 1000 * 0.45) / itens.length);
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, overflow: "hidden", animation: "retro-entra 700ms ease both" }}>
      <FundoDesfocado url={itens[0].url} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 50%, rgba(7,29,64,.15), rgba(7,29,64,.65) 80%)" }} />
      <div className="retro-mov" style={{ position: "absolute", inset: 0, animation: `retro-mesa ${duracao + 1}s ease-out both` }}>
        {itens.map((f, k) => {
          const [x, y, giro] = lugares[k] ?? [960, 540, 0];
          const larg = f.retrato ? 400 : 560;
          const alt = f.retrato ? 520 : 400;
          return (
            <div
              key={f.id}
              className="retro-mov"
              style={
                {
                  position: "absolute",
                  left: x,
                  top: y,
                  width: larg,
                  height: alt,
                  padding: "18px 18px 64px",
                  background: "#fbfaf7",
                  borderRadius: 4,
                  boxShadow: "0 30px 60px rgba(0,0,0,.55), 0 2px 4px rgba(0,0,0,.3)",
                  "--giro": `${giro}deg`,
                  transform: `translate(-50%, -50%) rotate(${giro}deg)`,
                  animation: `retro-cai 750ms cubic-bezier(.2,.75,.25,1.1) ${300 + k * intervalo}ms both`,
                  zIndex: k,
                } as CSSProperties
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Grade de 6 ou 9 que acende em onda, da ponta de cima para a de baixo, e se afasta devagar. */
function CenaGrade({ itens, duracao }: { itens: ItemRetro[]; duracao: number }) {
  const linhas = itens.length > 6 ? 3 : 2;
  return (
    <div style={{ position: "absolute", inset: 0, background: COR.navyEscuro, overflow: "hidden" }}>
      <div
        className="retro-mov"
        style={{ position: "absolute", inset: 0, padding: 12, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: `repeat(${linhas}, 1fr)`, gap: 12, animation: `retro-afasta ${duracao + 1}s linear both` }}
      >
        {itens.map((f, k) => {
          const onda = Math.floor(k / 3) + (k % 3);
          return (
            <div key={f.id} className="retro-mov" style={{ overflow: "hidden", borderRadius: 10, animation: `retro-surge 650ms cubic-bezier(.2,.7,.2,1) ${200 + onda * 170}ms both` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 160px rgba(7,29,64,.55)", pointerEvents: "none" }} />
    </div>
  );
}

/** Tira de filme passando de lado, levemente inclinada, com os furinhos e a numeração. */
function CenaFaixa({ itens, duracao }: { itens: ItemRetro[]; duracao: number }) {
  const quadro = 760;
  const vao = 36;
  const largura = itens.length * (quadro + vao) + vao;
  const furos = "repeating-linear-gradient(90deg, transparent 0 18px, rgba(255,255,255,.78) 18px 46px, transparent 46px 64px)";
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 40%, #1d2433, #07090f 75%)", overflow: "hidden", animation: "retro-entra 700ms ease both" }}>
      <div style={{ position: "absolute", left: -120, right: -120, top: 210, height: 660, transform: "rotate(-3deg)" }}>
        <div
          className="retro-mov"
          style={
            {
              position: "absolute",
              top: 0,
              left: 0,
              width: largura,
              height: 660,
              background: "#111",
              boxShadow: "0 40px 80px rgba(0,0,0,.6)",
              "--de": "260px",
              "--ate": `${-(largura - L - 120)}px`,
              animation: `retro-filme ${duracao + 0.5}s linear both`,
            } as CSSProperties
          }
        >
          <div style={{ position: "absolute", left: 0, right: 0, top: 22, height: 30, background: furos, borderRadius: 4, opacity: 0.9 }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 22, height: 30, background: furos, borderRadius: 4, opacity: 0.9 }} />
          {itens.map((f, k) => (
            <div key={f.id} style={{ position: "absolute", top: 80, left: vao + k * (quadro + vao), width: quadro, height: 500, overflow: "hidden", borderRadius: 6, background: "#000" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", filter: "saturate(1.08) contrast(1.04)" }} />
              <span style={{ position: "absolute", left: 12, bottom: 8, color: COR.laranja, fontSize: 20, fontWeight: 800, letterSpacing: "0.08em", textShadow: "0 1px 4px rgba(0,0,0,.6)" }}>{`${k + 1}A`}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CenaVideo({ item, pausado, comSom }: { item: ItemRetro; pausado: boolean; comSom: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (pausado) v.pause();
    else void v.play().catch(() => undefined);
  }, [pausado]);
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, background: item.retrato ? `radial-gradient(ellipse at 50% 40%, #164a8f, ${COR.navyEscuro} 70%)` : "#000", animation: "retro-entra 700ms ease both" }}>
      <video
        ref={ref}
        src={item.url}
        autoPlay
        playsInline
        muted={!comSom}
        className={item.retrato ? "retro-mov" : undefined}
        style={
          item.retrato
            ? // Vídeo em pé: como um celular no meio do telão, com sombra.
              { position: "absolute", left: "50%", top: 50, height: 980, aspectRatio: "9 / 16", transform: "translateX(-50%)", objectFit: "cover", borderRadius: 36, border: "10px solid #0b1220", boxShadow: "0 40px 90px rgba(0,0,0,.6)", animation: "retro-sobe 800ms cubic-bezier(.2,.7,.2,1) both" }
            : { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }
        }
      />
    </div>
  );
}


/** Régua do ano no pé do capítulo: a linha anda do mês do evento anterior até o deste. */
function ReguaDoAno({ mes, mesDe, ano }: { mes: number; mesDe: number | null; ano: number }) {
  const de = (mesDe === null ? REGUA.x : xDoMes(mesDe)) - REGUA.x;
  const ate = xDoMes(mes) - REGUA.x;
  const anda = "1.3s cubic-bezier(.45,0,.2,1) .5s both";
  return (
    <div className="retro-mov" style={{ position: "absolute", left: REGUA.x, top: REGUA.y - 70, width: REGUA.largura, height: 110, color: "#fff", animation: "retro-sobe 700ms cubic-bezier(.2,.7,.2,1) 200ms both" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 70, height: 4, borderRadius: 2, background: "rgba(255,255,255,.22)" }} />
      <div
        className="retro-mov"
        style={{ position: "absolute", left: 0, top: 69, height: 6, borderRadius: 3, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.lima})`, "--de": `${de}px`, "--ate": `${ate}px`, animation: `retro-regua ${anda}` } as CSSProperties}
      />
      {MESES_CURTOS.map((m, i) => (
        <span
          key={m}
          style={{ position: "absolute", top: 86, left: xDoMes(i) - REGUA.x, transform: "translateX(-50%)", fontSize: 22, fontWeight: i === mes ? 900 : 700, color: i === mes ? COR.lima : i < mes ? "rgba(255,255,255,.75)" : "rgba(255,255,255,.4)" }}
        >
          {m}
        </span>
      ))}
      <div className="retro-mov" style={{ position: "absolute", top: 0, "--de": `${de}px`, "--ate": `${ate}px`, animation: `retro-marca ${anda}` } as CSSProperties}>
        <div style={{ position: "absolute", top: 58, left: -15, width: 30, height: 30, borderRadius: "50%", background: "#fff", boxShadow: `0 0 0 6px ${COR.laranja}55, 0 4px 14px rgba(0,0,0,.4)` }} />
        <div style={{ position: "absolute", top: 4, left: 0, transform: "translateX(-50%)", whiteSpace: "nowrap", fontSize: 30, fontWeight: 900 }}>
          {MESES_LONGOS[mes]} <span style={{ fontWeight: 700, color: "rgba(255,255,255,.65)" }}>{ano}</span>
        </div>
      </div>
    </div>
  );
}

function CenaCapitulo({ titulo, texto, fotos, mes, mesDe, ano }: { titulo: string; texto: string | null; fotos: ItemRetro[]; mes: number | null; mesDe: number | null; ano: number | null }) {
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 75% 40%, #164a8f, ${COR.navyEscuro} 65%)`, animation: "retro-entra 700ms ease both" }}>
      <div style={{ position: "absolute", right: 120, top: 150, width: 760, height: 780 }}>
        {fotos.map((f, i) => (
          <div key={f.id} style={{ position: "absolute", left: 60 + i * 130, top: 40 + (i % 2) * 90 }}>
            <Impressa url={f.url} giro={[-7, 4, -2][i] ?? 0} largura={420} altura={540} atraso={200 + i * 220} />
          </div>
        ))}
      </div>
      <div className="retro-mov" style={{ position: "absolute", left: 140, top: 0, bottom: 0, width: 860, display: "flex", flexDirection: "column", justifyContent: "center", color: "#fff", animation: "retro-sobe 900ms cubic-bezier(.2,.7,.2,1) both" }}>
        <div style={{ width: 120, height: 10, borderRadius: 5, marginBottom: 34, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.lima})` }} />
        <div style={{ fontSize: titulo.length > 28 ? 92 : 124, fontWeight: 900, lineHeight: 0.95 }}>{titulo}</div>
        {texto ? <div style={{ marginTop: 30, fontSize: texto.length > 80 ? 40 : 48, fontWeight: 600, lineHeight: 1.25, color: "rgba(255,255,255,.85)", textWrap: "pretty" } as CSSProperties}>{texto}</div> : null}
      </div>
      {mes !== null && ano !== null ? <ReguaDoAno mes={mes} mesDe={mesDe} ano={ano} /> : null}
    </div>
  );
}

/** Duas fotos deitadas cortadas na diagonal, cada uma entrando do seu lado, com um traço branco no corte. */
function CenaDiagonal({ itens }: { itens: [ItemRetro, ItemRetro] }) {
  const lado = (url: string, esquerda: boolean, atraso: number) => (
    <div
      className="retro-mov"
      style={
        {
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          clipPath: esquerda
            ? `polygon(0 0, ${DIAGONAL.topo * 100}% 0, ${DIAGONAL.base * 100}% 100%, 0 100%)`
            : `polygon(${DIAGONAL.topo * 100}% 0, 100% 0, 100% 100%, ${DIAGONAL.base * 100}% 100%)`,
          "--de": esquerda ? "-40%" : "40%",
          animation: `retro-de-lado 900ms cubic-bezier(.2,.7,.2,1) ${atraso}ms both`,
        } as CSSProperties
      }
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt=""
        className="retro-mov"
        style={{ position: "absolute", top: 0, height: "100%", left: esquerda ? 0 : `${DIAGONAL.base * 100}%`, width: `${DIAGONAL.topo * 100}%`, objectFit: "cover", animation: `retro-zoom 7s ease-out ${atraso}ms both` }}
      />
    </div>
  );
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, background: COR.navyEscuro, overflow: "hidden" }}>
      {lado(itens[0].url, true, 0)}
      {lado(itens[1].url, false, 250)}
      <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
        <line
          x1={L * DIAGONAL.topo}
          y1={-20}
          x2={L * DIAGONAL.base}
          y2={A + 20}
          stroke="#fff"
          strokeWidth={12}
          strokeDasharray={1200}
          className="retro-mov"
          style={{ animation: "retro-traco 900ms cubic-bezier(.5,0,.2,1) 450ms both", filter: "drop-shadow(0 0 12px rgba(0,0,0,.45))" }}
        />
      </svg>
    </div>
  );
}


function CenaPilha({ itens, duracao }: { itens: ItemRetro[]; duracao: number }) {
  const n = itens.length;
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <FundoDesfocado url={itens[n - 1].url} />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 50%, rgba(7,29,64,.1), rgba(7,29,64,.6) 80%)" }} />
      {itens.map((f, k) => {
        const lugar = PILHA[k % PILHA.length];
        const { w, h } = tamanhoNaPilha(f.retrato);
        const voa = k < n - 1 ? `, retro-voa 700ms cubic-bezier(.5,0,.75,0) ${Math.round(saidaDaPilha(k, n, duracao) * 1000)}ms forwards` : "";
        return (
          <div
            key={f.id}
            className="retro-mov"
            style={
              {
                position: "absolute",
                left: L / 2 - w / 2 + lugar.dx,
                top: A / 2 - h / 2 + lugar.dy,
                width: w,
                height: h,
                padding: "22px 22px 76px",
                background: "#fbfaf7",
                borderRadius: 6,
                boxShadow: "0 40px 80px rgba(0,0,0,.5)",
                zIndex: n - k,
                "--giro": `${lugar.giro}deg`,
                "--vx": `${lugar.vx}px`,
                "--vr": `${lugar.vr}deg`,
                transform: `rotate(${lugar.giro}deg)`,
                animation: `retro-polaroid 800ms cubic-bezier(.2,.7,.2,1) ${(n - 1 - k) * 140}ms both${voa}`,
              } as CSSProperties
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          </div>
        );
      })}
    </div>
  );
}

/** Três faixas em pé, cada uma entrando por um lado e deslizando no sentido contrário da vizinha. */
function CenaTiras({ itens, duracao }: { itens: ItemRetro[]; duracao: number }) {
  const w = (L - TIRAS.vao * 4) / 3;
  const alto = A * (1 + TIRAS.sobra);
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, background: COR.navyEscuro, overflow: "hidden" }}>
      {itens.slice(0, 3).map((f, k) => {
        const sobe = k % 2 === 0;
        const sobra = A * TIRAS.sobra;
        return (
          <div
            key={f.id}
            className="retro-mov"
            style={{ position: "absolute", top: 0, bottom: 0, left: TIRAS.vao + k * (w + TIRAS.vao), width: w, overflow: "hidden", borderRadius: 8, "--entra": sobe ? "105%" : "-105%", animation: `retro-tira-entra 900ms cubic-bezier(.2,.7,.2,1) ${k * 160}ms both` } as CSSProperties}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={f.url}
              alt=""
              className="retro-mov"
              style={{ position: "absolute", left: 0, top: 0, width: "100%", height: alto, objectFit: "cover", "--de": sobe ? "0px" : `${-sobra}px`, "--ate": sobe ? `${-sobra}px` : "0px", animation: `retro-tira ${duracao + 1}s linear both` } as CSSProperties}
            />
          </div>
        );
      })}
      <div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 140px rgba(7,29,64,.5)", pointerEvents: "none" }} />
    </div>
  );
}

/** Segundos desde que a cena apareceu, parando junto com a pausa (para os contadores). */
function useSegundosDaCena(pausado: boolean) {
  const [segundos, setSegundos] = useState(0);
  const acumulado = useRef(0);
  useEffect(() => {
    if (pausado) return;
    let quadro = 0;
    const inicio = performance.now() - acumulado.current * 1000;
    const passo = (agora: number) => {
      acumulado.current = (agora - inicio) / 1000;
      setSegundos(acumulado.current);
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [pausado]);
  return segundos;
}


function CenaNumeros({ titulo, numeros, fotos, pausado, duracao }: { titulo: string; numeros: NumeroDaRetro[]; fotos: ItemRetro[]; pausado: boolean; duracao: number }) {
  const t = useSegundosDaCena(pausado);
  const lugares = lugaresDosNumeros(numeros.length);
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, overflow: "hidden", background: `radial-gradient(ellipse at 20% 10%, #164a8f, ${COR.navyEscuro} 70%)` }}>
      {fotos.length ? (
        <div className="retro-mov" style={{ position: "absolute", inset: -40, display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gridTemplateRows: "repeat(4, 1fr)", gap: 10, opacity: 0.13, animation: `retro-flutua ${duracao + 1}s linear both` }}>
          {fotos.slice(0, 24).map((f) => (
            <div key={f.id} style={{ backgroundImage: `url("${f.url}")`, backgroundSize: "cover", backgroundPosition: "center", borderRadius: 8 }} />
          ))}
        </div>
      ) : null}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(7,29,64,.35), rgba(7,29,64,.8))" }} />
      <div className="retro-mov" style={{ position: "absolute", left: 140, top: 110, color: "#fff", animation: "retro-sobe 800ms cubic-bezier(.2,.7,.2,1) 150ms both" }}>
        <div style={{ width: 120, height: 10, borderRadius: 5, marginBottom: 26, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.lima})` }} />
        <div style={{ fontSize: 84, fontWeight: 900, lineHeight: 1 }}>{titulo}</div>
      </div>
      {numeros.map((n, k) => {
        const { x, y, largura } = lugares[k];
        const entrada = ENTRADA_NUMERO(k);
        const p = Math.min(1, Math.max(0, (t - entrada) / SEGUNDOS_CONTANDO));
        return (
          <div key={n.rotulo} className="retro-mov" style={{ position: "absolute", left: x, top: y, width: largura, paddingRight: 40, color: "#fff", animation: `retro-sobe 700ms cubic-bezier(.2,.7,.2,1) ${Math.round(entrada * 1000)}ms both` }}>
            <div style={{ width: 54, height: 7, borderRadius: 4, marginBottom: 18, background: k % 2 ? COR.lima : COR.laranja }} />
            <div style={{ fontSize: tamanhoDoNumero(numeros.length), fontWeight: 900, lineHeight: 0.95, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>{textoDoNumero(n, contagem(n.valor, p))}</div>
            <div style={{ marginTop: 12, fontSize: 38, fontWeight: 700, color: "rgba(255,255,255,.78)" }}>{n.rotulo}</div>
          </div>
        );
      })}
      <Logo claro />
    </div>
  );
}

function Encerramento({ titulo, fotos }: { titulo: string; fotos: ItemRetro[] }) {
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, background: COR.navyEscuro, animation: "retro-entra 1200ms ease both" }}>
      <div style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gridTemplateRows: "repeat(3, 1fr)", gap: 8, padding: 8, opacity: 0.28 }}>
        {fotos.slice(0, 18).map((f) => (
          <div key={f.id} style={{ backgroundImage: `url("${f.url}")`, backgroundSize: "cover", backgroundPosition: "center", borderRadius: 6 }} />
        ))}
      </div>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 55%, rgba(7,29,64,.55), rgba(7,29,64,.92) 75%)" }} />
      <div className="retro-mov" style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", color: "#fff", animation: "retro-sobe 1200ms cubic-bezier(.2,.7,.2,1) 300ms both" }}>
        <div style={{ fontSize: 40, fontWeight: 800, color: "rgba(255,255,255,.75)" }}>{titulo || "Retrospectiva"}</div>
        <div style={{ marginTop: 18, fontSize: 112, fontWeight: 900, lineHeight: 0.95 }}>Obrigado por cada momento</div>
        <div style={{ marginTop: 36, width: 160, height: 10, borderRadius: 5, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.lima})` }} />
      </div>
      <Logo claro />
    </div>
  );
}

function Abertura({ titulo, subtitulo, mosaico, comBotoes = false }: { titulo: string; subtitulo: string; mosaico: ItemRetro[]; comBotoes?: boolean }) {
  return (
    <div className="retro-cena" style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 30% 20%, #133e7a, ${COR.navyEscuro} 70%)` }}>
      {mosaico.length ? (
        <div style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gridTemplateRows: "repeat(2, 1fr)", gap: 10, padding: 10, opacity: 0.35 }}>
          {mosaico.slice(0, 8).map((f) => (
            <div key={f.id} style={{ backgroundImage: `url("${f.url}")`, backgroundSize: "cover", backgroundPosition: "center", borderRadius: 8 }} />
          ))}
        </div>
      ) : (
        <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} style={{ position: "absolute", inset: 0 }} aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={140 + i * 290} y={180 + (i % 2) * 90} width={250} height={330} rx={10} fill="#fff" opacity={0.06} transform={`rotate(${i % 2 ? 4 : -4} ${265 + i * 290} ${345 + (i % 2) * 90})`} />
          ))}
        </svg>
      )}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(7,29,64,.25), rgba(7,29,64,.85))" }} />
      <div style={{ position: "absolute", left: 140, right: 140, bottom: comBotoes ? 290 : 190, color: "#fff" }}>
        <div style={{ width: 140, height: 10, borderRadius: 5, marginBottom: 34, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.lima})` }} />
        <div style={{ fontSize: 150, fontWeight: 900, lineHeight: 0.92, textTransform: "uppercase", letterSpacing: "0.01em" }}>{titulo || "Retrospectiva"}</div>
        {subtitulo ? <div style={{ marginTop: 22, fontSize: 52, fontWeight: 700, color: "rgba(255,255,255,.82)" }}>{subtitulo}</div> : null}
      </div>
    </div>
  );
}

const ACEITA = "image/*,video/mp4,video/webm,video/quicktime,audio/*,.heic,.heif,.mov";

/** Ao vivo, sem fotos ainda: escolher a pasta (ou arquivos) e, se quiser, a música. */
function EscolherFotos({ livreId, preparando }: { livreId: string; preparando: { feitos: number; total: number } | null }) {
  const pasta = useRef<HTMLInputElement>(null);
  const arquivos = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState("");
  const receber = async (lista: FileList | null) => {
    if (!lista?.length) return;
    setAviso("");
    const r = await carregarPasta(livreId, lista);
    if (r && !r.aceitas) setAviso("Nenhuma foto ou vídeo que o navegador abra nessa pasta.");
  };
  const botao: CSSProperties = { padding: "26px 44px", borderRadius: 999, border: "none", fontSize: 34, fontWeight: 800, cursor: "pointer", fontFamily: F };
  return (
    <div style={{ position: "absolute", left: 140, bottom: 70, display: "flex", flexDirection: "column", gap: 18 }}>
      {preparando ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, width: 760, color: "#fff" }}>
          <span style={{ fontSize: 34, fontWeight: 800 }}>
            Preparando as fotos… {preparando.feitos} de {preparando.total}
          </span>
          <div style={{ height: 12, borderRadius: 6, background: "rgba(255,255,255,.18)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${(preparando.feitos / Math.max(1, preparando.total)) * 100}%`, background: COR.laranja, transition: "width 300ms" }} />
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: 20 }}>
          <button type="button" style={{ ...botao, background: COR.laranja, color: "#fff" }} onClick={(e) => { e.stopPropagation(); pasta.current?.click(); }}>
            Escolher a pasta de fotos
          </button>
          <button type="button" style={{ ...botao, background: "rgba(255,255,255,.14)", color: "#fff" }} onClick={(e) => { e.stopPropagation(); arquivos.current?.click(); }}>
            Escolher arquivos
          </button>
        </div>
      )}
      <span style={{ fontSize: 26, color: "rgba(255,255,255,.7)" }}>{aviso || "Fotos, vídeos e uma música (se tiver na pasta) ficam só neste computador: nada é enviado ao portal."}</span>
      <input ref={pasta} type="file" multiple accept={ACEITA} style={{ display: "none" }} onChange={(e) => void receber(e.target.files)} {...({ webkitdirectory: "", directory: "" } as Record<string, string>)} />
      <input ref={arquivos} type="file" multiple accept={ACEITA} style={{ display: "none" }} onChange={(e) => void receber(e.target.files)} />
    </div>
  );
}

/** Tecla dentro da retrospectiva: espaço pausa, setas trocam a foto. Na última cena, as setas voltam a trocar de slide. */
function useTeclasDaRetrospectiva(raiz: React.RefObject<HTMLDivElement | null>, ativo: boolean, acoes: { pausar: () => void; ir: (d: number) => boolean }) {
  const ref = useRef(acoes);
  useEffect(() => {
    ref.current = acoes;
  });
  useEffect(() => {
    if (!ativo) return;
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.tagName === "TEXTAREA" || alvo.tagName === "INPUT")) return;
      let tratou = false;
      if (e.key === " ") {
        ref.current.pausar();
        tratou = true;
      } else if (e.key === "ArrowRight") tratou = ref.current.ir(1);
      else if (e.key === "ArrowLeft") tratou = ref.current.ir(-1);
      if (tratou) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    // O slide pode estar no telão (outra janela): escuta nas duas.
    const janelas = [...new Set([window, raiz.current?.ownerDocument.defaultView].filter((j): j is Window & typeof globalThis => !!j))];
    janelas.forEach((j) => j.addEventListener("keydown", tecla, true));
    return () => janelas.forEach((j) => j.removeEventListener("keydown", tecla, true));
  }, [ativo, raiz]);
}

/**
 * Ao vivo: abertura, capítulos (subpastas), fotos sozinhas, em dupla ou em
 * mosaico, vídeos, legenda do mês e, no fim, o encerramento (ou repete).
 * Com música, ela toca junto e abaixa sozinha no fim.
 * Nas miniaturas e no PDF, só a abertura (com um mosaico, se já houver fotos).
 */
export function SlideRetrospectiva({
  livreId,
  titulo,
  subtitulo,
  opcoes,
  organizacao,
  numeros,
  aoVivo,
  familia,
}: {
  livreId: string;
  titulo: string;
  subtitulo: string;
  opcoes: OpcoesRetro;
  organizacao?: OrganizacaoRetro;
  /** Totais do portal para a cena "em números". */
  numeros?: NumerosDaRetro | null;
  aoVivo: boolean;
  familia?: string;
}) {
  const { itens, musica, preparando } = useRetrospectiva(livreId);
  // Ainda preparando: começa com o que já está pronto, sem o encerramento (as próximas fotos chegam no fim da fila).
  const chegando = !!preparando;
  const { cenas } = useMemo(() => {
    const r = montarCenas(itens, opcoes, musica?.duracao, organizacao, numeros);
    return chegando ? { ...r, cenas: r.cenas.filter((c) => c.tipo !== "encerramento" && c.tipo !== "numeros") } : r;
  }, [itens, opcoes, musica?.duracao, chegando, organizacao, numeros]);
  const visiveis = useMemo(() => itens.filter((i) => !i.oculta && i.tipo === "foto"), [itens]);
  const [pos, setPos] = useState(-1);
  // Na troca, a cena que saiu fica por baixo enquanto a nova entra (a transição).
  const [anterior, setAnterior] = useState<number | null>(null);
  const [decorrido, setDecorrido] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [mouse, setMouse] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const temCenas = cenas.length > 0;
  const rodando = aoVivo && temCenas;
  const cena: Cena | null = rodando && pos >= 0 ? (cenas[pos] ?? null) : null;
  const duracaoAtual = pos < 0 ? SEGUNDOS_ABERTURA : (cena?.duracao ?? 0);
  const noFim = cena?.tipo === "encerramento";

  const irPara = (p: number) => {
    setAnterior(pos);
    setPos(p);
    setDecorrido(0);
  };
  const transicao: Transicao = cena ? transicaoDa(cena, pos) : "esmaecer";
  useEffect(() => {
    if (anterior === null) return;
    const id = window.setTimeout(() => setAnterior(null), SEGUNDOS_TRANSICAO[transicao] * 1000 + 150);
    return () => window.clearTimeout(id);
  }, [anterior, pos, transicao]);

  // Relógio: soma o tempo quando não está pausado e passa de cena no fim.
  useEffect(() => {
    if (!rodando || pausado || noFim) return;
    const id = window.setInterval(() => setDecorrido((d) => d + 0.1), 100);
    return () => window.clearInterval(id);
  }, [rodando, pausado, noFim]);
  useEffect(() => {
    if (!rodando || noFim || duracaoAtual <= 0 || decorrido < duracaoAtual) return;
    // Na última foto pronta, espera as próximas em vez de voltar ao começo.
    if (chegando && pos + 1 >= cenas.length) return;
    const proxima = pos + 1 < cenas.length ? pos + 1 : 0;
    const id = window.setTimeout(() => irPara(proxima), 0);
    return () => window.clearTimeout(id);
  }, [rodando, noFim, decorrido, duracaoAtual, pos, cenas.length, chegando]);

  // Música: começa com a abertura, pausa junto e abaixa sozinha no encerramento.
  useEffect(() => {
    const a = audio.current;
    if (!a || !rodando) return;
    a.loop = opcoes.repetir;
    if (pausado) a.pause();
    else if (!noFim) {
      a.volume = 1;
      void a.play().catch(() => undefined);
    }
  }, [rodando, pausado, noFim, opcoes.repetir, musica?.url]);
  useEffect(() => {
    const a = audio.current;
    if (!a || !noFim) return;
    const id = window.setInterval(() => {
      a.volume = Math.max(0, a.volume - 0.05);
      if (a.volume <= 0) {
        a.pause();
        window.clearInterval(id);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [noFim]);

  // Pré-carrega a próxima cena para a troca não piscar.
  useEffect(() => {
    if (!rodando) return;
    const prox = cenas[pos + 1];
    const urls = !prox ? [] : prox.tipo === "foto" ? [prox.item.url] : "itens" in prox ? prox.itens.map((i) => i.url) : [];
    urls.forEach((u) => (new Image().src = u));
  }, [rodando, pos, cenas]);

  useTeclasDaRetrospectiva(raiz, rodando, {
    pausar: () => {
      if (!noFim) setPausado((p) => !p);
      return !noFim;
    },
    ir: (d) => {
      if (d > 0 && (noFim || (opcoes.repetir ? false : pos >= cenas.length - 1))) return false;
      if (d < 0 && pos < 0) return false;
      irPara(d > 0 ? (pos + 1) % cenas.length : pos - 1);
      return true;
    },
  });

  useEffect(() => {
    if (!mouse) return;
    const id = window.setTimeout(() => setMouse(false), 2500);
    return () => window.clearTimeout(id);
  }, [mouse]);

  /** A cena da posição `p` (-1 = abertura). */
  const desenharCena = (p: number) => {
    const c = cenas[p];
    if (p < 0 || !c)
      return (
        <>
          <Abertura titulo={titulo} subtitulo={subtitulo} mosaico={visiveis} />
          <Logo claro />
        </>
      );
    switch (c.tipo) {
      case "foto":
        return <CenaFoto item={c.item} indice={p} duracao={c.duracao} />;
      case "dupla":
        return <CenaDupla itens={c.itens} />;
      case "mosaico":
        return <CenaMosaico itens={c.itens} />;
      case "colagem":
        return <CenaColagem itens={c.itens} duracao={c.duracao} />;
      case "grade":
        return <CenaGrade itens={c.itens} duracao={c.duracao} />;
      case "faixa":
        return <CenaFaixa itens={c.itens} duracao={c.duracao} />;
      case "diagonal":
        return <CenaDiagonal itens={c.itens} />;
      case "pilha":
        return <CenaPilha itens={c.itens} duracao={c.duracao} />;
      case "tiras":
        return <CenaTiras itens={c.itens} duracao={c.duracao} />;
      case "video":
        return <CenaVideo item={c.item} pausado={pausado || p !== pos} comSom={!musica} />;
      case "capitulo":
        return <CenaCapitulo titulo={c.titulo} texto={c.texto} fotos={c.fotos} mes={c.mes} mesDe={c.mesDe} ano={c.ano} />;
      case "numeros":
        return <CenaNumeros titulo={c.titulo} numeros={c.numeros} fotos={c.fotos} pausado={pausado} duracao={c.duracao} />;
      case "encerramento":
        return <Encerramento titulo={titulo} fotos={visiveis} />;
    }
  };
  const legenda = cena && "legenda" in cena ? cena.legenda : null;
  const frase = cena && "frase" in cena ? cena.frase : null;
  const botao: CSSProperties = { width: 76, height: 76, borderRadius: "50%", border: "none", background: "rgba(0,0,0,.45)", color: "#fff", fontSize: 30, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F };

  return (
    <div ref={raiz} className={pausado ? "retro-pausado" : undefined} onMouseMove={() => rodando && setMouse(true)} style={{ position: "relative", width: L, height: A, overflow: "hidden", background: "#000", fontFamily: familia ?? F }}>
      <style>{ESTILO_ANIMACOES}</style>
      {rodando && musica ? <audio ref={audio} src={musica.url} preload="auto" /> : null}
      {rodando ? (
        <>
          {anterior !== null && anterior !== pos ? (
            <div key={`c-${anterior}`} className={`retro-camada${transicao === "deslizar" ? " retro-sai-deslizar" : transicao === "zoom" ? " retro-sai-zoom" : ""}`}>
              {desenharCena(anterior)}
            </div>
          ) : null}
          <div key={`c-${pos}`} className={`retro-camada${anterior !== null ? ` retro-entra-${transicao}` : ""}`}>
            {desenharCena(pos)}
            {anterior !== null && transicao === "clarao" ? <div className="retro-clarao" /> : null}
          </div>
          {cena && cena.tipo !== "capitulo" && cena.tipo !== "encerramento" && cena.tipo !== "numeros" ? (
            <div style={{ position: "absolute", left: 60, top: 48, display: "flex", alignItems: "center", gap: 16, color: "#fff", fontSize: 30, fontWeight: 800, textShadow: "0 2px 12px rgba(0,0,0,.5)" }}>
              <span style={{ width: 54, height: 7, borderRadius: 4, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.lima})` }} />
              {titulo}
            </div>
          ) : null}
          {frase ? (
            // Frase da foto: em cima de uma sombra embaixo, grande, com o mês (se houver) pequeno acima.
            <div key={`f-${pos}`} style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "160px 60px 64px", background: "linear-gradient(180deg, rgba(4,16,36,0), rgba(4,16,36,.78) 60%)" }}>
              <div className="retro-mov" style={{ maxWidth: 1400, color: "#fff", animation: "retro-sobe 800ms cubic-bezier(.2,.7,.2,1) 350ms both" }}>
                {legenda ? <div style={{ marginBottom: 12, fontSize: 28, fontWeight: 800, color: COR.lima }}>{legenda}</div> : null}
                <div style={{ width: 90, height: 8, borderRadius: 4, marginBottom: 20, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.lima})` }} />
                <div style={{ fontSize: frase.length > 70 ? 52 : 68, fontWeight: 900, lineHeight: 1.08, textShadow: "0 2px 18px rgba(0,0,0,.45)", textWrap: "balance" } as CSSProperties}>{frase}</div>
              </div>
            </div>
          ) : legenda ? (
            <div key={`l-${pos}`} className="retro-mov" style={{ position: "absolute", left: 60, bottom: 54, padding: "14px 28px", borderRadius: 999, background: "rgba(7,29,64,.72)", color: "#fff", fontSize: 34, fontWeight: 800, animation: "retro-sobe 700ms ease 300ms both" }}>
              {legenda}
            </div>
          ) : null}
          {!noFim ? (
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 6, background: "rgba(255,255,255,.18)" }}>
              <div style={{ height: "100%", width: `${Math.min(100, (decorrido / Math.max(0.1, duracaoAtual)) * 100)}%`, background: COR.laranja, transition: "width 100ms linear" }} />
            </div>
          ) : null}
        </>
      ) : (
        <>
          <Abertura titulo={titulo} subtitulo={subtitulo} mosaico={visiveis} comBotoes={aoVivo && !temCenas} />
          {aoVivo && !temCenas ? <EscolherFotos livreId={livreId} preparando={preparando} /> : null}
          {!aoVivo && visiveis.length ? (
            <div style={{ position: "absolute", right: 60, top: 48, padding: "12px 22px", borderRadius: 999, background: "rgba(255,255,255,.15)", color: "#fff", fontSize: 24, fontWeight: 700 }}>{visiveis.length} fotos</div>
          ) : null}
          <Logo claro />
        </>
      )}
      {rodando && preparando ? (
        <div style={{ position: "absolute", right: 50, top: 44, padding: "10px 20px", borderRadius: 999, background: "rgba(0,0,0,.45)", color: "rgba(255,255,255,.85)", fontSize: 22, fontWeight: 700 }}>
          Preparando fotos · {preparando.feitos} de {preparando.total}
        </div>
      ) : null}
      {rodando && (pausado || mouse) ? (
        <div style={{ position: "absolute", right: 50, bottom: 40, display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ marginRight: 10, color: "rgba(255,255,255,.85)", fontSize: 24, fontWeight: 700, textShadow: "0 2px 10px rgba(0,0,0,.6)" }}>
            {pausado ? "Pausado · espaço continua" : "Espaço pausa · ← → trocam a foto"}
          </span>
          <button type="button" aria-label="Foto anterior" style={botao} onClick={(e) => { e.stopPropagation(); if (pos >= 0) irPara(pos - 1); }}>‹</button>
          <button type="button" aria-label={pausado ? "Continuar" : "Pausar"} style={botao} onClick={(e) => { e.stopPropagation(); if (!noFim) setPausado((p) => !p); }}>
            {pausado ? "▶" : "❚❚"}
          </button>
          <button type="button" aria-label="Próxima foto" style={botao} onClick={(e) => { e.stopPropagation(); if (!noFim) irPara(pos + 1 < cenas.length ? pos + 1 : 0); }}>›</button>
        </div>
      ) : null}
    </div>
  );
}
