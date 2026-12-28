"use client";

import { Medalha as MedalhaDeDesafio } from "@/components/conquistas/Medalha";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow/800.css";
import "@fontsource/barlow/900.css";
// Fontes que o comitê pode escolher nos slides escritos (só latin, para pesar pouco).
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/montserrat/latin-600.css";
import "@fontsource/montserrat/latin-700.css";
import "@fontsource/montserrat/latin-800.css";
import "@fontsource/montserrat/latin-900.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/dm-sans/latin-800.css";
import "@fontsource/dm-sans/latin-900.css";
import "@fontsource/merriweather/latin-400.css";
import "@fontsource/merriweather/latin-700.css";
import "@fontsource/merriweather/latin-900.css";
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { aplicarTextosTrocados } from "@/lib/textoNoSlide";
import { iniciais } from "@/lib/fotoRegras";
import { formatDistancia, formatNumero, formatPontos } from "@/lib/format";
import { modalidadeLabel } from "@/lib/labels";
import { percentuais } from "@/lib/enquete";
import { useQrDataUrl } from "@/lib/useQrDataUrl";
import { SlideFala, SlideRetrospectiva } from "@/components/reuniao/SlidesFalaRetrospectiva";
import { ContextoSlide, Editavel, Linha, T, cliquePptx, kmInteiro, nomeCurto } from "@/components/reuniao/slideComum";
import { ContagemEsportiva, EnqueteEsportiva, SorteioEsportivo, TITULOS_ESPORTIVOS, paletaEsportiva, slideEsportivo } from "@/components/reuniao/SlidesEsportivos";
import type { MolduraSlide } from "@/components/reuniao/slideComum";
import { ElementosDoSlide, FundoDeImagem, type PaletaLivre } from "@/components/reuniao/SlidePersonalizado";
import { ESCALA_TAMANHO, FONTES_SLIDE, chaveLogoEvento, fundoEscuro, type EstiloLivre, type TemaReuniao, type ChaveTexto, type FundoDivisoria, type LinhaResultado, type SlideDef, type Enquadramento, type ExtrasDoSlide } from "@/lib/reuniaoResultados";

/** Tamanho nativo de cada slide; a tela escala para caber. */
export const SLIDE_L = 1920;
export const SLIDE_A = 1080;

const F = "'Barlow', 'Helvetica Neue', Arial, sans-serif";
const COR = {
  navy: "#0b2c5f",
  navyEscuro: "#071d40",
  azul: "#1462c4",
  azulClaro: "#e8f1fc",
  laranja: "#f37021",
  laranjaEscuro: "#d9530a",
  verde: "#2fa84f",
  cinza: "#5b6b80",
  ouro: "#e7a913",
  prata: "#9aa9bc",
  bronze: "#c56a2b",
  branco: "#ffffff",
};

const FUNDO: Record<FundoDivisoria | "capa" | "conteudo" | "claro" | "app", string> = {
  capa: "/reuniao/fundo-capa.webp",
  divisoria: "/reuniao/fundo-divisoria.webp",
  resultados: "/reuniao/fundo-resultados.webp",
  premiacao: "/reuniao/fundo-premiacao.webp",
  agenda: "/reuniao/fundo-agenda.webp",
  conteudo: "/reuniao/fundo-conteudo.webp",
  claro: "/reuniao/fundo-claro.webp",
  app: "/reuniao/fundo-app.webp",
};

/** Texto laranja em degradê, como "Registre sua" e "Premiação". */
const laranja: CSSProperties = {
  background: `linear-gradient(180deg, #ff9a3c 0%, ${COR.laranja} 55%, ${COR.laranjaEscuro} 100%)`,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
};
/** Título azul-marinho com contorno claro (legível sobre o céu do fundo). */
const marinho: CSSProperties = { color: COR.navy, textShadow: "0 3px 0 rgba(255,255,255,.75), 0 10px 30px rgba(7,29,64,.18)" };




function Base({ fundo, children, familia, corSolida }: { fundo: keyof typeof FUNDO; children: ReactNode; familia?: string; corSolida?: string }) {
  const ctx = useContext(ContextoSlide);
  return (
    <div
      className={ctx.animar ? "slide-animado" : undefined}
      data-pptx-sequencia=""
      style={{
        position: "relative",
        width: SLIDE_L,
        height: SLIDE_A,
        overflow: "hidden",
        fontFamily: familia ?? ctx.familia ?? F,
        backgroundColor: corSolida ?? "#dfeaf7",
        backgroundImage: corSolida ? undefined : `url(${FUNDO[fundo]})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {children}
    </div>
  );
}

function LogoCanto({ claro = false }: { claro?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/reuniao/logo-atletas.webp"
      alt=""
      style={{ position: "absolute", right: 48, bottom: 36, width: 190, filter: claro ? "none" : "drop-shadow(0 2px 6px rgba(0,0,0,.15))" }}
    />
  );
}

/** Título dos slides de conteúdo: barra no alto à esquerda, como na apresentação. */
/**
 * `barra`: linha colorida sob o título. O fundo "conteudo" já traz essa linha
 * desenhada, então só se passa a cor quando o slide usa outro fundo.
 */
function TituloConteudo({ children, extra, cor = COR.navy, barra, escala = 1, centro = false }: { children: ReactNode; extra?: ReactNode; cor?: string; barra?: string; escala?: number; centro?: boolean }) {
  return (
    <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: 128, display: "flex", alignItems: "flex-end", justifyContent: centro ? "center" : undefined, padding: "0 72px 18px" }}>
      <Linha as="h2" style={{ margin: 0, flex: "1 1 auto", minWidth: 0, fontSize: Math.round(56 * Math.min(escala, 1.15)), fontWeight: 900, letterSpacing: "0.02em", textTransform: "uppercase", color: cor, textAlign: centro ? "center" : undefined }}>{children}</Linha>
      {extra ? (
        <div style={{ marginLeft: "auto", marginBottom: 6, padding: "10px 22px", borderRadius: 999, background: "#fff", border: "2px solid #d6e3f3", fontSize: 24, fontWeight: 700, color: COR.navy, whiteSpace: "nowrap" }}>
          {extra}
        </div>
      ) : null}
      {barra ? <div style={{ position: "absolute", left: 72, right: 72, bottom: 0, height: 5, borderRadius: 3, background: centro ? `linear-gradient(90deg, transparent, ${barra} 20%, ${barra} 80%, transparent)` : `linear-gradient(90deg, ${barra}, ${barra} 70%, transparent)` }} /> : null}
    </div>
  );
}

function Avatar({ nome, foto, tamanho, anel }: { nome: string; foto?: string; tamanho: number; anel?: string }) {
  return (
    <div
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: "50%",
        overflow: "hidden",
        flexShrink: 0,
        background: foto ? "#fff" : `linear-gradient(160deg, ${COR.azul}, ${COR.navy})`,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 900,
        fontSize: tamanho * 0.36,
        boxShadow: anel ? `0 0 0 ${Math.round(tamanho * 0.06)}px ${anel}, 0 18px 40px rgba(7,29,64,.35)` : "0 10px 24px rgba(7,29,64,.25)",
      }}
    >
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        iniciais(nome)
      )}
    </div>
  );
}

const formatarDataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;



const juntarExtra = (...partes: (string | undefined)[]) => partes.filter(Boolean).join("  ·  ") || undefined;

// ---------------- slides ----------------

/** Relógio da contagem: até o horário da reunião, ou N minutos a partir de quando aparece. */
function useRestante(alvo: number | null) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (alvo === null) return;
    const t = window.setInterval(() => setAgora(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [alvo]);
  return alvo === null ? null : Math.max(0, alvo - agora);
}

function Contagem({ minutos, inicioEm, evento, qr, aoVivo }: Extract<SlideDef, { tipo: "contagem" }> & { qr: string | null; aoVivo: boolean }) {
  // Reunião da agenda começa nas próximas 3 h: conta até ela. Senão, conta os minutos escolhidos.
  const [alvo] = useState(() => {
    if (!aoVivo) return null;
    const inicio = inicioEm ? Date.parse(inicioEm) : NaN;
    const agora = Date.now();
    return Number.isFinite(inicio) && inicio > agora && inicio - agora < 3 * 3600_000 ? inicio : agora + minutos * 60_000;
  });
  const restante = useRestante(alvo);
  const ms = restante ?? minutos * 60_000;
  const mm = Math.floor(ms / 60_000);
  const ss = Math.floor((ms % 60_000) / 1000);
  const acabou = restante === 0;
  const ctx = useContext(ContextoSlide);
  if (ctx.esportivo) return <ContagemEsportiva relogio={`${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`} acabou={acabou} evento={evento} qr={qr} moldura={ctx.moldura} />;
  return (
    <Base fundo="divisoria">
      <div style={{ position: "absolute", left: 700, right: 60, top: 0, bottom: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <Linha style={{ fontSize: 96, fontWeight: 900, lineHeight: 1, ...laranja }}>{acabou ? <T k="contagem.fim" /> : <T k="contagem.linha1" />}</Linha>
        <div style={{ marginTop: 10, fontSize: 300, fontWeight: 900, lineHeight: 1, color: COR.navy, fontVariantNumeric: "tabular-nums", textShadow: "0 6px 0 rgba(255,255,255,.7)" }}>
          {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
        </div>
        {evento ? <Linha style={{ marginTop: 12, fontSize: 36, fontWeight: 700, color: COR.navy }}>{`${evento.titulo} · ${evento.horario}`}</Linha> : null}
        {qr ? (
          <div style={{ marginTop: 40, display: "flex", alignItems: "center", gap: 28, padding: "18px 30px 18px 18px", borderRadius: 28, background: "rgba(255,255,255,.95)", boxShadow: "0 18px 40px rgba(7,29,64,.2)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="" style={{ width: 200, height: 200 }} />
            <div style={{ textAlign: "left", fontSize: 34, fontWeight: 800, color: COR.navy, lineHeight: 1.2 }}>
              <T k="contagem.qr1" />
              <br />
              <span style={{ color: COR.laranja }}><T k="contagem.qr2" /></span>
            </div>
          </div>
        ) : null}
      </div>
      <LogoCanto />
    </Base>
  );
}

function Capa({ ano, meses }: { ano: string; meses: string }) {
  return (
    <Base fundo="capa">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/reuniao/logo-atletas.webp" alt="" style={{ position: "absolute", right: 56, top: 40, width: 230 }} />
      <div style={{ position: "absolute", left: 980, top: 250, width: 860, textAlign: "center" }}>
        <Linha style={{ fontSize: 176, fontWeight: 900, lineHeight: 0.95, color: "#fff", textShadow: "0 8px 30px rgba(0,0,0,.35)" }}><T k="capa.titulo" /></Linha>
        <Linha
          style={{
            fontSize: 196,
            fontWeight: 900,
            lineHeight: 0.95,
            background: "linear-gradient(180deg, #8fd0ff 0%, #2f8df0 60%, #1462c4 100%)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {ano}
        </Linha>
        <Linha style={{ marginTop: 18, fontSize: 52, fontWeight: 600, color: "rgba(255,255,255,.92)" }}>{meses}</Linha>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/reuniao/logo-energisa.webp" alt="" style={{ position: "absolute", right: 56, bottom: 44, width: 190, opacity: 0.95 }} />
    </Base>
  );
}

/** "**assim**" vira negrito no slide (o resto fica como foi escrito). */
function TextoRico({ texto }: { texto: string }) {
  const partes = texto.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return (
    <>
      {partes.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
          <strong key={i} style={{ fontWeight: 900 }}>{p.slice(2, -2)}</strong>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/** Fundo, fonte e cores efetivas de um slide escrito pelo comitê. */
function visualDoLivre(estilo: EstiloLivre) {
  const solido = estilo.fundo === "cor";
  const escuro = solido && fundoEscuro(estilo.corFundo);
  return {
    // "Padrão" segue a fonte escolhida para a apresentação.
    familia: estilo.fonte === "barlow" ? undefined : FONTES_SLIDE[estilo.fonte].familia,
    escala: ESCALA_TAMANHO[estilo.tamanho],
    fundo: (solido ? "conteudo" : estilo.fundo) as keyof typeof FUNDO,
    corSolida: solido ? estilo.corFundo : undefined,
    // Fundos com arte à esquerda deixam o texto do meio para a direita.
    comArte: !solido && estilo.fundo !== "conteudo",
    escuro,
    titulo: estilo.corTitulo ?? (escuro ? "#ffffff" : COR.navy),
    texto: estilo.corTexto ?? (escuro ? "#ffffff" : COR.navy),
    destaque: estilo.corDestaque,
    centro: estilo.alinhamento === "centro",
  };
}

function Divisoria({ sobretitulo, titulo, subtitulo, fundo, estilo, chaves }: { sobretitulo: string; titulo: string; subtitulo: string; fundo: FundoDivisoria; estilo?: EstiloLivre; chaves?: { sobretitulo?: ChaveTexto; titulo?: ChaveTexto } }) {
  const longo = titulo.length > 16;
  const v = estilo ? visualDoLivre(estilo) : null;
  const escala = v?.escala ?? 1;
  const comArte = v ? v.comArte : true;
  const centro = v ? v.centro : true;
  return (
    <Base fundo={v ? v.fundo : fundo} familia={v?.familia} corSolida={v?.corSolida}>
      <div
        style={{
          position: "absolute",
          left: comArte ? 760 : 160,
          right: comArte ? 70 : 160,
          top: 0,
          bottom: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: centro ? "center" : "flex-start",
          textAlign: centro ? "center" : "left",
        }}
      >
        {sobretitulo ? (
          <Linha style={{ fontSize: Math.round(120 * escala), fontWeight: 900, lineHeight: 1, ...(v?.destaque ? { color: v.destaque } : laranja) }}><Editavel chave={chaves?.sobretitulo}>{sobretitulo}</Editavel></Linha>
        ) : null}
        <Linha
          style={{
            fontSize: Math.round((longo ? 112 : 150) * escala),
            fontWeight: 900,
            lineHeight: 1.02,
            ...(v && (v.escuro || estilo?.corTitulo) ? { color: v.titulo } : marinho),
          }}
        >
          <Editavel chave={chaves?.titulo}>{titulo}</Editavel>
        </Linha>
        {subtitulo ? (
          <div style={{ marginTop: 18, fontSize: Math.round(46 * escala), fontWeight: 700, color: v?.texto ?? COR.navy, whiteSpace: "pre-line" }}>
            <TextoRico texto={subtitulo} />
          </div>
        ) : null}
      </div>
      <LogoCanto />
    </Base>
  );
}

function Presenca({ evento, pontos, qr, semPermissao, presentes }: { evento: { titulo: string; horario: string } | null; pontos: number | null; qr: string | null; semPermissao: boolean; presentes?: number | null }) {
  return (
    <Base fundo="divisoria">
      <div style={{ position: "absolute", left: 700, right: 60, top: 70, textAlign: "center" }}>
        <Linha style={{ fontSize: 104, fontWeight: 900, lineHeight: 1, ...laranja }}><T k="presenca.linha1" /></Linha>
        <Linha style={{ fontSize: 150, fontWeight: 900, lineHeight: 1, ...marinho }}><T k="presenca.linha2" /></Linha>
      </div>
      {/* Moldura de leitura em volta do QR, no estilo da arte. */}
      {(
        [
          { left: 878, top: 332, borderWidth: "10px 0 0 10px", borderRadius: "34px 0 0 0", cor: "#2f8df0" },
          { left: 1372, top: 332, borderWidth: "10px 10px 0 0", borderRadius: "0 34px 0 0", cor: COR.laranja },
          { left: 878, top: 818, borderWidth: "0 0 10px 10px", borderRadius: "0 0 0 34px", cor: COR.laranja },
          { left: 1372, top: 818, borderWidth: "0 10px 10px 0", borderRadius: "0 0 34px 0", cor: "#2fa84f" },
        ] as const
      ).map((c) => (
        <div key={`${c.left}-${c.top}`} style={{ position: "absolute", left: c.left, top: c.top, width: 90, height: 90, borderStyle: "solid", borderColor: c.cor, borderWidth: c.borderWidth, borderRadius: c.borderRadius, filter: "drop-shadow(0 0 10px rgba(255,255,255,.6))" }} />
      ))}
      <div style={{ position: "absolute", left: 900, top: 350, width: 540, height: 540, borderRadius: 40, background: "#fff", boxShadow: "0 30px 60px rgba(7,29,64,.28)", display: "flex", alignItems: "center", justifyContent: "center", border: `10px solid ${COR.azul}` }}>
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="" style={{ width: 480, height: 480 }} />
        ) : (
          <div style={{ padding: 40, textAlign: "center", fontSize: 34, fontWeight: 700, color: COR.cinza, lineHeight: 1.25 }}>
            {evento
              ? semPermissao
                ? "Para mostrar o QR ao vivo, apresente com um acesso que tenha a permissão Eventos."
                : "Preparando o QR code…"
              : "Escolha a reunião da agenda para mostrar o QR code."}
          </div>
        )}
      </div>
      {/* Só a mão com o celular (sem a moldura da arte), espelhada para apontar para o QR. */}
      <div style={{ position: "absolute", left: 1468, top: 400, width: 385, height: 525, overflow: "hidden", transform: "scaleX(-1)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/reuniao/mao-celular.webp" alt="" style={{ position: "absolute", left: 0, top: 0, width: 700, maxWidth: "none" }} />
      </div>
      {/* Ao vivo: sobe a cada presença registrada (só na apresentação, não no PDF). */}
      {typeof presentes === "number" ? (
        <div style={{ position: "absolute", left: 300, top: 640, width: 520, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 34px", borderRadius: 999, background: "rgba(255,255,255,.94)", boxShadow: "0 16px 40px rgba(7,29,64,.25)" }}>
            <span className="pulso-ao-vivo" style={{ width: 22, height: 22, borderRadius: "50%", background: COR.verde }} />
            <span key={presentes} className="numero-sobe" style={{ fontSize: 96, fontWeight: 900, color: COR.navy, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{presentes}</span>
            <span style={{ fontSize: 36, fontWeight: 800, color: COR.cinza }}>{presentes === 1 ? "presente" : "presentes"}</span>
          </div>
        </div>
      ) : null}
      {pontos ? (
        <div style={{ position: "absolute", left: 900, width: 540, top: 925, display: "flex", justifyContent: "center" }}>
          <span style={{ padding: "16px 48px", borderRadius: 999, background: `linear-gradient(180deg, #4cc46b, ${COR.verde})`, color: "#fff", fontSize: 46, fontWeight: 900, boxShadow: "0 12px 30px rgba(47,168,79,.45), inset 0 -4px 0 rgba(0,0,0,.15)" }}>
            Vale {formatPontos(pontos)} {pontos === 1 ? "ponto" : "pontos"} ★
          </span>
        </div>
      ) : null}
      {evento ? (
        <div style={{ position: "absolute", left: 60, bottom: 44, fontSize: 28, fontWeight: 700, color: "#fff", textShadow: "0 2px 8px rgba(0,0,0,.4)" }}>
          {evento.titulo} · {evento.horario}
        </div>
      ) : null}
      <LogoCanto />
    </Base>
  );
}

function Novos({ atletas, fotos, pagina, paginas }: { atletas: { id: string; nome: string; modalidade: "corrida" | "bicicleta" }[]; fotos: Record<string, string>; pagina: number; paginas: number }) {
  const colunas = atletas.length <= 4 ? atletas.length : atletas.length <= 8 ? 4 : 5;
  const card = colunas <= 4 ? 330 : 300;
  return (
    <Base fundo="conteudo">
      <TituloConteudo extra={juntarExtra(`${atletas.length} ${atletas.length === 1 ? "atleta" : "atletas"}`, paginas > 1 ? `${pagina}/${paginas}` : undefined)}><T k="novos.cabecalho" /></TituloConteudo>
      <div style={{ position: "absolute", left: 72, right: 72, top: 170, bottom: 130, display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", gap: 36 }}>
        {atletas.map((a) => (
          <div key={a.id} style={{ width: card, borderRadius: 22, overflow: "hidden", background: "#fff", boxShadow: "0 18px 40px rgba(7,29,64,.18)", border: `4px solid ${COR.navy}` }}>
            <div style={{ height: card * 0.92, background: `linear-gradient(160deg, ${COR.azul}, ${COR.navy})`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: card * 0.3, fontWeight: 900 }}>
              {fotos[a.id] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotos[a.id]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : (
                iniciais(a.nome)
              )}
            </div>
            <div style={{ background: COR.navy, color: "#fff", padding: "14px 18px 16px" }}>
              <Linha minimo={0.75} style={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1 }}>{nomeCurto(a.nome, 18)}</Linha>
              <div style={{ marginTop: 4, fontSize: 20, fontWeight: 800, letterSpacing: "0.12em", color: "#ffb37a" }}>{modalidadeLabel[a.modalidade].toUpperCase()}</div>
            </div>
          </div>
        ))}
      </div>
      <LogoCanto />
    </Base>
  );
}

function Conteudo({ titulo, texto, imagem, estilo }: { titulo: string; texto: string; imagem?: string; estilo: EstiloLivre }) {
  const v = visualDoLivre(estilo);
  const linhas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
  const soImagem = !!imagem && linhas.length === 0;
  // Texto para telão: grande quando há pouca coisa, menor só quando a lista é longa ou divide espaço com imagem.
  const auto = linhas.length > 7 ? 30 : linhas.length > 5 || imagem ? 34 : 40;
  const fonte = Math.round(auto * v.escala);
  const selo = Math.round((auto >= 40 ? 64 : 54) * Math.min(v.escala, 1.25));
  const espaco = auto >= 40 ? 26 : 18;
  const paragrafo = estilo.lista === "paragrafo";
  const destaque = v.destaque ?? COR.laranja;
  const marcador = (i: number) =>
    estilo.lista === "numerada" ? (
      <span style={{ flexShrink: 0, width: selo, height: selo, borderRadius: "50%", background: v.destaque ?? `linear-gradient(160deg, ${COR.azul}, ${COR.navy})`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: selo * 0.5, fontWeight: 900 }}>{i + 1}</span>
    ) : (
      <span style={{ flexShrink: 0, width: Math.round(selo * 0.34), height: Math.round(selo * 0.34), borderRadius: "50%", background: destaque }} />
    );
  return (
    <Base fundo={v.fundo} familia={v.familia} corSolida={v.corSolida}>
      {/* O fundo padrão já tem a linha sob o título; nos outros fundos ela é desenhada. */}
      <TituloConteudo cor={v.titulo} barra={v.fundo === "conteudo" && !v.corSolida ? undefined : (v.destaque ?? (v.escuro ? "#ffffff" : COR.azul))} escala={v.escala} centro={v.centro}>
        {titulo}
      </TituloConteudo>
      {soImagem ? (
        <div style={{ position: "absolute", left: 72, right: 72, top: 170, bottom: 120, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imagem} alt="" style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 24, boxShadow: "0 20px 50px rgba(7,29,64,.25)" }} />
        </div>
      ) : (
        <div style={{ position: "absolute", left: 72, right: 72, top: 170, bottom: 130, display: "flex", flexDirection: estilo.imagemLado === "esquerda" ? "row-reverse" : "row", gap: 56, alignItems: "center", justifyContent: "center" }}>
          {paragrafo ? (
            <div style={{ flex: 1, maxWidth: imagem ? undefined : 1480, display: "flex", flexDirection: "column", gap: espaco, textAlign: v.centro ? "center" : "left" }}>
              {linhas.map((l, i) => (
                <p key={i} style={{ margin: 0, fontSize: fonte, fontWeight: 600, lineHeight: 1.35, color: v.texto }}>
                  <TextoRico texto={l} />
                </p>
              ))}
            </div>
          ) : (
            <ol style={{ margin: 0, padding: 0, listStyle: "none", flex: 1, maxWidth: imagem ? undefined : 1480, display: "flex", flexDirection: "column", gap: espaco }}>
              {linhas.map((l, i) => (
                <li
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: v.centro ? "center" : undefined,
                    gap: 30,
                    background: "#fff",
                    borderRadius: 22,
                    padding: auto >= 40 ? "26px 40px 26px 28px" : "20px 32px 20px 24px",
                    boxShadow: "0 12px 30px rgba(7,29,64,.12)",
                    borderLeft: `8px solid ${destaque}`,
                    textAlign: v.centro ? "center" : "left",
                  }}
                >
                  {marcador(i)}
                  {/* Os cartões são brancos: o texto só herda a cor escolhida, nunca o branco automático. */}
                  <span style={{ fontSize: fonte, fontWeight: 700, color: estilo.corTexto ?? COR.navy, lineHeight: 1.2 }}>
                    <TextoRico texto={l} />
                  </span>
                </li>
              ))}
            </ol>
          )}
          {imagem ? (
            <div style={{ width: 720, height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagem} alt="" style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 24, boxShadow: "0 20px 50px rgba(7,29,64,.25)" }} />
            </div>
          ) : null}
        </div>
      )}
      <LogoCanto />
    </Base>
  );
}

const SITUACAO = {
  fechado: { texto: "Fechado", cor: COR.verde },
  andamento: { texto: "Em andamento", cor: COR.laranja },
  proximo: { texto: "Próximo", cor: COR.azul },
} as const;

const cartao: CSSProperties = { background: "#fff", borderRadius: 28, border: `5px solid ${COR.azul}`, boxShadow: "0 18px 40px rgba(7,29,64,.14)" };

function Regras({ regras, periodos }: Extract<SlideDef, { tipo: "regras" }>) {
  const fonte = regras.length > 6 ? 30 : 36;
  return (
    <Base fundo="conteudo">
      <TituloConteudo><T k="regras.titulo" /></TituloConteudo>
      <div style={{ position: "absolute", left: 72, right: 72, top: 128, bottom: 120, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ display: "flex", gap: 40, alignItems: "stretch" }}>
          <div style={{ ...cartao, flex: 1, padding: "36px 44px" }}>
            <div style={{ fontSize: 40, fontWeight: 900, color: COR.navy, paddingBottom: 18, borderBottom: `3px solid ${COR.azulClaro}` }}><T k="regras.criterios" /></div>
            {regras.length === 0 ? <div style={{ marginTop: 24, fontSize: 30, color: COR.cinza }}>Nenhum critério cadastrado.</div> : null}
            {regras.map((r, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 24, minHeight: 100, borderTop: i > 0 ? "2px solid #e8eef6" : "none" }}>
                <span style={{ flex: 1, fontSize: fonte, fontWeight: 700, color: COR.navy, lineHeight: 1.2 }}>
                  {r.descricao}
                  {r.modalidade !== "ambas" ? <span style={{ color: COR.cinza, fontWeight: 600 }}> · {modalidadeLabel[r.modalidade]}</span> : null}
                </span>
                <span style={{ flexShrink: 0, width: 210, display: "flex", alignItems: "baseline", justifyContent: "center", gap: 10, padding: "12px 0", borderRadius: 16, background: `linear-gradient(180deg, #ff8a2b, ${COR.laranja})`, color: "#fff", boxShadow: "0 8px 18px rgba(243,112,33,.3)" }}>
                  <span style={{ fontSize: 44, fontWeight: 900, lineHeight: 1 }}>{formatPontos(r.pontos)}</span>
                  <span style={{ fontSize: 24, fontWeight: 800 }}>{r.pontos === 1 ? "ponto" : "pontos"}</span>
                </span>
              </div>
            ))}
          </div>
          {periodos.length > 0 ? (
            <div style={{ ...cartao, width: 600, padding: "36px 40px" }}>
              <div style={{ fontSize: 40, fontWeight: 900, color: COR.navy, paddingBottom: 18, borderBottom: `3px solid ${COR.azulClaro}` }}><T k="regras.periodos" /></div>
              {periodos.map((p, i) => (
                <div key={p.nome} style={{ display: "flex", alignItems: "center", gap: 18, minHeight: 100, borderTop: i > 0 ? "2px solid #e8eef6" : "none" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 32, fontWeight: 800, color: COR.navy, lineHeight: 1.15 }}>{p.nome}</div>
                    <div style={{ fontSize: 24, fontWeight: 600, color: COR.cinza }}>{p.intervalo}</div>
                  </div>
                  <span style={{ flexShrink: 0, width: 190, textAlign: "center", padding: "10px 0", borderRadius: 12, background: SITUACAO[p.situacao].cor, color: "#fff", fontSize: 22, fontWeight: 800, letterSpacing: "0.02em" }}>
                    {SITUACAO[p.situacao].texto}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <LogoCanto />
    </Base>
  );
}

/** Novidade: como funcionam os desafios (três passos) e os que vêm aí, com os pontos. */
function Desafios({ ano, desafios, restantes }: Extract<SlideDef, { tipo: "desafios" }>) {
  const passos: [ChaveTexto, ChaveTexto][] = [
    ["desafios.passo1", "desafios.passo1texto"],
    ["desafios.passo2", "desafios.passo2texto"],
    ["desafios.passo3", "desafios.passo3texto"],
  ];
  const n = Math.max(1, desafios.length);
  const alturaLinha = Math.min(150, Math.floor((640 - (restantes > 0 ? 50 : 0)) / n));
  return (
    <Base fundo="conteudo">
      <TituloConteudo extra={<T k="desafios.sobretitulo" />}>
        <T k="desafios.titulo" /> {ano}
      </TituloConteudo>
      <div style={{ position: "absolute", left: 72, right: 72, top: 150, fontSize: 32, fontWeight: 600, color: COR.cinza }}>
        <T k="desafios.chamada" />
      </div>
      <div style={{ position: "absolute", left: 72, right: 72, top: 220, bottom: 130, display: "flex", gap: 40 }}>
        <div style={{ ...cartao, width: 640, padding: "40px 44px", display: "flex", flexDirection: "column", justifyContent: "space-around" }}>
          {passos.map(([titulo, texto], i) => (
            <div key={titulo} style={{ display: "flex", gap: 26, alignItems: "flex-start" }}>
              <span style={{ width: 84, height: 84, flexShrink: 0, borderRadius: "50%", background: `linear-gradient(180deg, #ff8a2b, ${COR.laranja})`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 48, fontWeight: 900, boxShadow: "0 8px 18px rgba(243,112,33,.3)" }}>{i + 1}</span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 38, fontWeight: 900, color: COR.navy, lineHeight: 1.1, textTransform: "uppercase" }}>
                  <T k={titulo} />
                </div>
                <div style={{ marginTop: 8, fontSize: 27, fontWeight: 600, color: COR.cinza, lineHeight: 1.3 }}>
                  <T k={texto} />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ ...cartao, flex: 1, minWidth: 0, padding: "34px 44px", display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 38, fontWeight: 900, color: COR.navy, paddingBottom: 16, borderBottom: `3px solid ${COR.azulClaro}` }}>
            <T k="desafios.lista" />
          </div>
          {desafios.length === 0 ? (
            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 36 }}>
              <MedalhaDeDesafio icone="estrela" nivel={4} conquistada tamanho={140} />
              <div style={{ fontSize: 42, fontWeight: 900, color: COR.navy, lineHeight: 1.2 }}>
                <T k="desafios.vazio" />
              </div>
            </div>
          ) : (
            desafios.map((d, i) => (
              <div key={d.id} style={{ display: "flex", alignItems: "center", gap: 24, minHeight: alturaLinha, borderTop: i > 0 ? "2px solid #e8eef6" : "none" }}>
                <MedalhaDeDesafio icone={d.icone} nivel={d.nivel} conquistada tamanho={Math.min(100, alturaLinha - 30)} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Linha minimo={0.6} style={{ fontSize: Math.min(40, alturaLinha * 0.28), fontWeight: 900, color: COR.navy, lineHeight: 1.1 }}>{d.titulo}</Linha>
                  <Linha minimo={0.7} style={{ marginTop: 4, fontSize: Math.min(27, alturaLinha * 0.2), fontWeight: 700, color: COR.navy }}>{d.meta}</Linha>
                  <Linha minimo={0.7} style={{ marginTop: 2, fontSize: Math.min(23, alturaLinha * 0.17), fontWeight: 600, color: COR.cinza }}>{`${d.quando} · ${d.quem}`}</Linha>
                </div>
                {d.pontos > 0 ? (
                  <span style={{ flexShrink: 0, width: 190, display: "flex", alignItems: "baseline", justifyContent: "center", gap: 8, padding: "12px 0", borderRadius: 16, background: `linear-gradient(180deg, #ff8a2b, ${COR.laranja})`, color: "#fff", boxShadow: "0 8px 18px rgba(243,112,33,.3)" }}>
                    <span style={{ fontSize: 42, fontWeight: 900, lineHeight: 1 }}>+{formatPontos(d.pontos)}</span>
                    <span style={{ fontSize: 22, fontWeight: 800 }}>{d.pontos === 1 ? "ponto" : "pontos"}</span>
                  </span>
                ) : (
                  <span style={{ flexShrink: 0, fontSize: 24, fontWeight: 800, color: COR.cinza }}>Medalha</span>
                )}
              </div>
            ))
          )}
          {restantes > 0 ? <div style={{ marginTop: "auto", paddingTop: 12, fontSize: 26, fontWeight: 700, color: COR.cinza }}>{`+ ${restantes} ${restantes === 1 ? "desafio" : "desafios"} no app`}</div> : null}
        </div>
      </div>
      <LogoCanto />
    </Base>
  );
}

function Metrica({ valor, unidade, rotulo, destaque = false }: { valor: string; unidade?: string; rotulo: string; destaque?: boolean }) {
  return (
    <div style={{ height: "100%", padding: "0 40px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 12 }}>
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: COR.cinza }}>{rotulo}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, color: destaque ? COR.laranja : COR.navy }}>
        <span style={{ fontSize: 92, fontWeight: 900, lineHeight: 0.95, letterSpacing: "-0.01em" }}>{valor}</span>
        {unidade ? <span style={{ fontSize: 34, fontWeight: 800 }}>{unidade}</span> : null}
      </div>
    </div>
  );
}

/** "▲ 12% vs 1º Trimestre" sob o número (verde sobe, vermelho cai). */
function Variacao({ atual, antes, nome }: { atual: number; antes: number; nome: string }) {
  if (!(antes > 0)) return null;
  const v = Math.round(((atual - antes) / antes) * 100);
  const cor = v > 0 ? COR.verde : v < 0 ? "#d63b3b" : COR.cinza;
  return (
    <div style={{ marginTop: 6, fontSize: 22, fontWeight: 700, color: COR.cinza, whiteSpace: "nowrap" }}>
      <span style={{ color: cor, fontWeight: 900 }}>
        {v > 0 ? "▲" : v < 0 ? "▼" : "="} {v === 0 ? "igual" : `${Math.abs(v)}%`}
      </span>{" "}
      vs {nome}
    </div>
  );
}

function Totais({ corrida, bicicleta, titulo, periodo, anterior }: Extract<SlideDef, { tipo: "totais" }>) {
  const geral = {
    atletas: corrida.atletas + bicicleta.atletas,
    treinos: corrida.treinos + bicicleta.treinos,
    pontos: corrida.pontos + bicicleta.pontos,
    km: corrida.km + bicicleta.km,
  };
  const linhaDivisoria = "2px solid #e8eef6";
  const equipe = (nome: string, t: typeof corrida) => (
    <div style={{ ...cartao, border: "none", flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "26px 40px", background: `linear-gradient(180deg, ${COR.navy}, ${COR.navyEscuro})`, color: "#fff" }}>
        <span style={{ fontSize: 44, fontWeight: 900 }}>Time {nome}</span>
        <span style={{ marginLeft: "auto", fontSize: 30, fontWeight: 700, opacity: 0.9 }}>
          <b style={{ fontSize: 40, fontWeight: 900 }}>{t.atletas}</b> {t.atletas === 1 ? "atleta" : "atletas"}
        </span>
      </div>
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr" }}>
        <div style={{ borderRight: linhaDivisoria, borderBottom: linhaDivisoria }}>
          <Metrica rotulo="Treinos" valor={formatPontos(t.treinos)} />
        </div>
        <div style={{ borderBottom: linhaDivisoria }}>
          <Metrica rotulo="Pontos" valor={formatPontos(t.pontos)} destaque />
        </div>
        <div style={{ borderRight: linhaDivisoria }}>
          <Metrica rotulo="Distância" valor={kmInteiro(t.km)} unidade="km" />
        </div>
        <div>
          <Metrica rotulo="Média por treino" valor={formatDistancia(Math.round(t.kmPorTreino * 10) / 10)} unidade="km" />
        </div>
      </div>
    </div>
  );
  const resumo = [
    { valor: formatPontos(geral.atletas), rotulo: "atletas", atual: 0, antes: 0 },
    { valor: formatPontos(geral.treinos), rotulo: "treinos", atual: geral.treinos, antes: anterior?.treinos ?? 0 },
    { valor: formatPontos(geral.pontos), rotulo: "pontos", destaque: true, atual: geral.pontos, antes: anterior?.pontos ?? 0 },
    { valor: kmInteiro(geral.km), rotulo: "km", atual: geral.km, antes: anterior?.km ?? 0 },
  ];
  return (
    <Base fundo="conteudo">
      <TituloConteudo extra={periodo}><Editavel chave="resultados.titulo">{titulo}</Editavel></TituloConteudo>
      <div style={{ position: "absolute", left: 72, right: 72, top: 168, bottom: 130, display: "flex", flexDirection: "column", gap: 32 }}>
        {/* Total do período: faixa neutra; o laranja fica reservado para pontos em todo o slide. */}
        <div style={{ display: "flex", alignItems: "stretch", borderRadius: 24, background: "#fff", border: "2px solid #dbe6f3", boxShadow: "0 14px 32px rgba(7,29,64,.12)" }}>
          <div style={{ display: "flex", alignItems: "center", padding: "0 36px", borderRadius: "22px 0 0 22px", background: COR.azulClaro, fontSize: 24, fontWeight: 900, letterSpacing: "0.1em", textTransform: "uppercase", color: COR.azul }}><T k="resultados.total" /></div>
          {resumo.map((r, i) => (
            <div key={r.rotulo} style={{ flex: 1, padding: "18px 0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", borderLeft: i > 0 ? "2px solid #e8eef6" : "none" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 12, color: r.destaque ? COR.laranja : COR.navy }}>
                <span style={{ fontSize: 66, fontWeight: 900, lineHeight: 1 }}>{r.valor}</span>
                <span style={{ fontSize: 26, fontWeight: 800, color: COR.cinza }}>{r.rotulo}</span>
              </div>
              {anterior ? <Variacao atual={r.atual} antes={r.antes} nome={anterior.nome} /> : null}
            </div>
          ))}
        </div>
        <div style={{ flex: 1, display: "flex", gap: 36 }}>
          {equipe("Corrida", corrida)}
          {equipe("Bike", bicicleta)}
        </div>
      </div>
      <LogoCanto />
    </Base>
  );
}

const MEDALHA: Record<number, string> = { 1: COR.ouro, 2: COR.prata, 3: COR.bronze };
/** Versões mais claras das medalhas para texto sobre o azul-marinho (contraste no telão). */
const MEDALHA_TEXTO: Record<number, string> = { 1: "#f5bd2e", 2: "#d4dde8", 3: "#ef9a5e" };

function Podio({ modalidade, podio, fotos, periodo, revelados, detalhes }: Extract<SlideDef, { tipo: "podio" }> & { fotos: Record<string, string>; revelados?: number }) {
  // Só o slide ao vivo anima a revelação (a cópia que sai na transição fica parada).
  const { animar: animarRevelacao } = useContext(ContextoSlide);
  // Revelação no clique: o 3º lugar primeiro, o 1º por último. Sem `revelados`, tudo à vista.
  const ordemDeRevelar = [...podio].sort((a, b) => b.posicao - a.posicao).map((d) => d.posicao);
  const aparece = (posicao: number) => revelados === undefined || ordemDeRevelar.indexOf(posicao) < revelados;
  const ordem = [2, 1, 3].map((p) => podio.find((d) => d.posicao === p)).filter((d): d is NonNullable<typeof d> => !!d);
  const nome = modalidade === "corrida" ? "Corrida" : "Bike";
  // Degraus baixos e cheios: o conteúdo ocupa o degrau, e a altura ainda mostra quem ganhou.
  // Cada dado escolhido além do primeiro é uma linha a mais no degrau.
  const linhasExtras = detalhes ? Math.max(0, Math.max(0, ...Object.values(detalhes.linhas).map((l) => l.filter(Boolean).length)) - 1) : 0;
  const extra = linhasExtras * 40;
  const altura: Record<number, number> = { 1: 300 + extra, 2: 255 + extra, 3: 225 + extra };
  const apoio = (a: { id: string; treinos: number; km: number }) =>
    detalhes ? (detalhes.linhas[a.id] ?? []).filter(Boolean) : [`${a.treinos} ${a.treinos === 1 ? "treino" : "treinos"} · ${kmInteiro(a.km)} km`];
  return (
    <Base fundo="claro">
      {detalhes?.criterio ? (
        <div style={{ position: "absolute", right: 72, top: 60, width: 520, padding: "26px 30px", borderRadius: 28, background: "rgba(255,255,255,.92)", border: "2px solid #d6e3f3", boxShadow: "0 12px 30px rgba(7,29,64,.10)", color: COR.navy }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: COR.cinza }}>Como se chega ao pódio</div>
          <div style={{ marginTop: 16, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
            <span style={{ fontSize: 30, fontWeight: 800 }}>Pontos no período</span>
            <span style={{ fontSize: 34, fontWeight: 900, color: COR.laranja }}>100%</span>
          </div>
          <div style={{ marginTop: 6, height: 10, borderRadius: 5, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.laranjaEscuro})` }} />
        </div>
      ) : null}
      <div style={{ position: "absolute", left: 72, top: 50 }}>
        <Linha style={{ fontSize: 84, fontWeight: 900, lineHeight: 1, ...laranja }}><T k="premiacao.podio" /></Linha>
        <Linha style={{ fontSize: 120, fontWeight: 900, lineHeight: 1, ...marinho }}>{nome}</Linha>
        <div style={{ marginTop: 18, display: "inline-block", padding: "10px 22px", borderRadius: 999, background: "rgba(255,255,255,.9)", border: "2px solid #d6e3f3", fontSize: 24, fontWeight: 700, color: COR.navy }}>{periodo}</div>
      </div>
      <div style={{ position: "absolute", left: 80, right: 80, bottom: 0, top: 120, display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 28 }}>
        {ordem.map((d) => {
          const cor = MEDALHA[d.posicao] ?? COR.bronze;
          const dupla = d.atletas.length > 1;
          const primeiro = d.posicao === 1;
          const foto = dupla ? (primeiro ? 250 : 220) : primeiro ? 340 : 270;
          const largura = dupla ? (primeiro ? 640 : 580) : primeiro ? 540 : 440;
          const fontePontos = dupla ? 52 : primeiro ? 76 : 62;
          const fonteNome = dupla ? 28 : primeiro ? 38 : 32;
          const visivel = aparece(d.posicao);
          if (!visivel) {
            // Ainda escondido: o degrau e a medalha ficam, a pessoa é surpresa.
            return (
              <div key={d.posicao} {...cliquePptx(ordemDeRevelar.indexOf(d.posicao) + 1)} style={{ position: "relative", flex: `0 1 ${largura}px`, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div style={{ position: "relative", marginBottom: 40 }}>
                  <div style={{ width: foto, height: foto, borderRadius: "50%", background: "rgba(255,255,255,.55)", border: `8px dashed ${cor}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: foto * 0.42, fontWeight: 900, color: cor }}>?</div>
                  <span style={{ position: "absolute", left: "50%", bottom: -30, transform: "translateX(-50%)", width: 76, height: 76, borderRadius: "50%", background: `radial-gradient(circle at 35% 30%, #ffffff99, ${cor} 62%)`, border: "5px solid #fff", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 42, fontWeight: 900, textShadow: "0 2px 3px rgba(0,0,0,.3)", boxShadow: "0 6px 14px rgba(0,0,0,.25)" }}>
                    {d.posicao}
                  </span>
                </div>
                <div style={{ width: "100%", height: altura[d.posicao] ?? 240, borderRadius: "26px 26px 0 0", background: `linear-gradient(180deg, ${COR.navy}, ${COR.navyEscuro})`, borderTop: `12px solid ${cor}`, boxShadow: "0 -10px 30px rgba(7,29,64,.25)", display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,.35)", fontSize: 120, fontWeight: 900 }}>
                  {d.posicao}º
                </div>
              </div>
            );
          }
          return (
            <div key={d.posicao} {...cliquePptx(ordemDeRevelar.indexOf(d.posicao) + 1)} style={{ position: "relative", flex: `0 1 ${largura}px`, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div className={revelados !== undefined && animarRevelacao ? "podio-revela" : undefined} style={{ display: "flex", gap: dupla ? 40 : 0, marginBottom: 40 }}>
                {d.atletas.map((a) => (
                  <div key={a.id} style={{ position: "relative" }}>
                    <Avatar nome={a.nome} foto={fotos[a.id]} tamanho={foto} anel={cor} />
                    <span style={{ position: "absolute", left: "50%", bottom: -30, transform: "translateX(-50%)", width: 76, height: 76, borderRadius: "50%", background: `radial-gradient(circle at 35% 30%, #ffffff99, ${cor} 62%)`, border: "5px solid #fff", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 42, fontWeight: 900, textShadow: "0 2px 3px rgba(0,0,0,.3)", boxShadow: "0 6px 14px rgba(0,0,0,.25)" }}>
                      {d.posicao}
                    </span>
                  </div>
                ))}
              </div>
              <div
                style={{
                  position: "relative",
                  overflow: "hidden",
                  width: "100%",
                  height: altura[d.posicao] ?? 240,
                  borderRadius: "26px 26px 0 0",
                  background: `linear-gradient(180deg, ${COR.navy}, ${COR.navyEscuro})`,
                  borderTop: `12px solid ${cor}`,
                  boxShadow: "0 -10px 30px rgba(7,29,64,.25)",
                  padding: "26px 24px 0",
                  display: "flex",
                  gap: 24,
                  color: "#fff",
                }}
                className={revelados !== undefined && animarRevelacao ? "podio-revela-texto" : undefined}
              >
                {d.atletas.map((a, i) => (
                  <div key={a.id} style={{ flex: 1, minWidth: 0, textAlign: "center", borderLeft: i > 0 ? "2px solid rgba(255,255,255,.14)" : "none", paddingLeft: i > 0 ? 24 : 0 }}>
                    <Linha minimo={0.7} style={{ fontSize: fonteNome, fontWeight: 900, lineHeight: 1.1 }}>{nomeCurto(a.nome, dupla ? 16 : 22)}</Linha>
                    {/* Pontos decidem a posição: são o número grande. Treinos e km vêm de apoio. */}
                    <div style={{ marginTop: 14, display: "flex", alignItems: "baseline", justifyContent: "center", gap: 10, color: MEDALHA_TEXTO[d.posicao] ?? cor }}>
                      <span style={{ fontSize: fontePontos, fontWeight: 900, lineHeight: 1 }}>{formatPontos(a.pontos)}</span>
                      <span style={{ fontSize: dupla ? 22 : 26, fontWeight: 800 }}>pontos</span>
                    </div>
                    {apoio(a).map((t, j) => (
                      <Linha key={j} minimo={0.75} style={{ marginTop: j === 0 ? 14 : 6, fontSize: dupla ? 23 : 27, fontWeight: 700, color: "rgba(255,255,255,.8)" }}>
                        {t}
                      </Linha>
                    ))}
                  </div>
                ))}
              </div>
              {d.total > d.atletas.length ? (
                <div style={{ position: "absolute", bottom: 20, left: 0, right: 0, textAlign: "center", fontSize: 22, fontWeight: 700, color: "#ffffffcc" }}>e mais {d.total - d.atletas.length} empatados</div>
              ) : null}
            </div>
          );
        })}
      </div>
    </Base>
  );
}

/** Premiação com critérios do comitê: pódio pela nota, com a conta à vista (critérios e pesos). */
function Premio({ titulo, periodo, equipe, sexo, criterios, colocados, fotos, revelados }: Extract<SlideDef, { tipo: "premio" }> & { fotos: Record<string, string>; revelados?: number }) {
  // Só o slide ao vivo anima a revelação (a cópia que sai na transição fica parada).
  const { animar: animarRevelacao } = useContext(ContextoSlide);
  const ordemDeRevelar = [...colocados].sort((a, b) => b.posicao - a.posicao).map((c) => c.posicao);
  const aparece = (posicao: number) => revelados === undefined || ordemDeRevelar.indexOf(posicao) < revelados;
  const ordem = (colocados.length === 1 ? [1] : colocados.length === 2 ? [2, 1] : [2, 1, 3]).map((p) => colocados.find((c) => c.posicao === p)).filter((c): c is NonNullable<typeof c> => !!c);
  const nomeEquipe = equipe === "todas" ? "Corrida e bike" : equipe === "corrida" ? "Corrida" : "Bike";
  const grupo = sexo === "F" ? " · Feminino" : sexo === "M" ? " · Masculino" : "";
  const varios = criterios.length > 1;
  // Cada critério a mais é uma linha a mais no degrau.
  const extra = (criterios.length - 2) * 38;
  const altura: Record<number, number> = { 1: 330 + extra, 2: 285 + extra, 3: 255 + extra };
  const sozinho = colocados.length === 1;
  return (
    <Base fundo="claro">
      <div style={{ position: "absolute", left: 72, top: 50, right: varios ? 700 : 72 }}>
        <Linha style={{ fontSize: 84, fontWeight: 900, lineHeight: 1, ...laranja }}>{titulo}</Linha>
        <Linha style={{ fontSize: 120, fontWeight: 900, lineHeight: 1, ...marinho }}>{nomeEquipe}</Linha>
        <div style={{ marginTop: 18, display: "inline-block", padding: "10px 22px", borderRadius: 999, background: "rgba(255,255,255,.9)", border: "2px solid #d6e3f3", fontSize: 24, fontWeight: 700, color: COR.navy }}>
          {periodo}
          {grupo}
        </div>
      </div>
      {varios ? (
        // A conta do prêmio, para ninguém perguntar "como chegaram nisso?".
        <div style={{ position: "absolute", right: 72, top: 60, width: 580, padding: "26px 30px", borderRadius: 28, background: "rgba(255,255,255,.92)", border: "2px solid #d6e3f3", boxShadow: "0 12px 30px rgba(7,29,64,.10)", color: COR.navy }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: COR.cinza }}><T k="premio.criterios" /></div>
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 14 }}>
            {criterios.map((c) => (
              <div key={c.rotulo}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
                  <Linha minimo={0.7} style={{ fontSize: 30, fontWeight: 800, width: "auto", flex: 1, minWidth: 0 }}>{c.rotulo}</Linha>
                  <span style={{ fontSize: 34, fontWeight: 900, color: COR.laranja }}>{c.peso}%</span>
                </div>
                <div style={{ marginTop: 6, height: 10, borderRadius: 5, background: COR.azulClaro, overflow: "hidden" }}>
                  <div style={{ width: `${c.peso}%`, height: "100%", borderRadius: 5, background: `linear-gradient(90deg, ${COR.laranja}, ${COR.laranjaEscuro})` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {colocados.length === 0 ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 460, textAlign: "center", fontSize: 44, fontWeight: 800, color: COR.cinza }}>Ninguém pontuou nesses critérios no período.</div>
      ) : (
        <div style={{ position: "absolute", left: 80, right: 80, bottom: 0, top: 120, display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 28 }}>
          {ordem.map((c) => {
            const cor = MEDALHA[c.posicao] ?? COR.bronze;
            const primeiro = c.posicao === 1;
            // Degrau mais alto (muitos critérios): a foto diminui para não encostar no quadro da conta.
            const foto = (primeiro ? 330 : 260) - Math.max(0, extra) * 0.6;
            const largura = sozinho ? 720 : primeiro ? 560 : 460;
            const medalha = (
              <span style={{ position: "absolute", left: "50%", bottom: -30, transform: "translateX(-50%)", width: 76, height: 76, borderRadius: "50%", background: `radial-gradient(circle at 35% 30%, #ffffff99, ${cor} 62%)`, border: "5px solid #fff", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 42, fontWeight: 900, textShadow: "0 2px 3px rgba(0,0,0,.3)", boxShadow: "0 6px 14px rgba(0,0,0,.25)" }}>
                {c.posicao}
              </span>
            );
            const degrau: CSSProperties = {
              position: "relative",
              overflow: "hidden",
              width: "100%",
              height: altura[c.posicao] ?? 240,
              borderRadius: "26px 26px 0 0",
              background: `linear-gradient(180deg, ${COR.navy}, ${COR.navyEscuro})`,
              borderTop: `12px solid ${cor}`,
              boxShadow: "0 -10px 30px rgba(7,29,64,.25)",
            };
            if (!aparece(c.posicao)) {
              return (
                <div key={c.posicao} {...cliquePptx(ordemDeRevelar.indexOf(c.posicao) + 1)} style={{ flex: `0 1 ${largura}px`, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <div style={{ position: "relative", marginBottom: 40 }}>
                    <div style={{ width: foto, height: foto, borderRadius: "50%", background: "rgba(255,255,255,.55)", border: `8px dashed ${cor}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: foto * 0.42, fontWeight: 900, color: cor }}>?</div>
                    {medalha}
                  </div>
                  <div style={{ ...degrau, display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,.35)", fontSize: 120, fontWeight: 900 }}>{c.posicao}º</div>
                </div>
              );
            }
            const [principal, ...outros] = c.valores;
            return (
              <div key={c.posicao} {...cliquePptx(ordemDeRevelar.indexOf(c.posicao) + 1)} style={{ flex: `0 1 ${largura}px`, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
                <div className={revelados !== undefined && animarRevelacao ? "podio-revela" : undefined} style={{ position: "relative", marginBottom: 40 }}>
                  <Avatar nome={c.atleta.nome} foto={fotos[c.atleta.id]} tamanho={foto} anel={cor} />
                  {medalha}
                </div>
                <div className={revelados !== undefined && animarRevelacao ? "podio-revela-texto" : undefined} style={{ ...degrau, padding: "24px 26px 0", textAlign: "center", color: "#fff" }}>
                  <Linha minimo={0.7} style={{ fontSize: primeiro ? 40 : 34, fontWeight: 900, lineHeight: 1.1 }}>
                    {nomeCurto(c.atleta.nome, 22)}
                  </Linha>
                  <Linha minimo={0.6} style={{ marginTop: 12, fontSize: primeiro ? 50 : 42, fontWeight: 900, lineHeight: 1, color: MEDALHA_TEXTO[c.posicao] ?? cor }}>
                    {principal}
                  </Linha>
                  {outros.map((v) => (
                    <Linha key={v} minimo={0.7} style={{ marginTop: 8, fontSize: primeiro ? 28 : 25, fontWeight: 700, color: "rgba(255,255,255,.82)" }}>
                      {v}
                    </Linha>
                  ))}
                  {varios ? (
                    <div style={{ marginTop: 10, fontSize: 22, fontWeight: 700, color: "rgba(255,255,255,.55)" }}>
                      nota {formatNumero(c.nota, 1)} de 100
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Base>
  );
}

function Classificacao({ modalidade, colunas, pagina, paginas, temNovos, periodo }: Extract<SlideDef, { tipo: "classificacao" }>) {
  const nome = modalidade === "corrida" ? "Corrida" : "Bike";
  const linhasMax = Math.max(...colunas.map((c) => c.length));
  const alturaLinha = Math.min(68, Math.floor(790 / (linhasMax + 1)));
  const estreita = colunas.length >= 3;
  const fonte = Math.min(estreita ? 28 : 30, Math.round(alturaLinha * 0.5));
  const grade = "68px minmax(0,1fr) 68px 92px 84px";
  const corPos = (l: LinhaResultado) => (l.posicao === 1 ? COR.ouro : l.posicao === 2 ? COR.prata : l.posicao === 3 ? COR.bronze : undefined);
  // Zero vira "–": a linha de quem não treinou não compete visualmente com as outras.
  const numero = (n: number, texto: string) => (n > 0 ? texto : <span style={{ color: "#b3c0d1" }}>–</span>);
  return (
    <Base fundo="conteudo">
      <TituloConteudo extra={juntarExtra(periodo, paginas > 1 ? `${pagina}/${paginas}` : undefined)}>Resultados equipe de {nome}</TituloConteudo>
      <div style={{ position: "absolute", left: 60, right: 60, top: 165, display: "flex", gap: 26, alignItems: "flex-start" }}>
        {colunas.map((coluna, ci) => (
          <div key={ci} style={{ flex: 1, minWidth: 0, background: "#fff", borderRadius: 16, overflow: "hidden", boxShadow: "0 12px 30px rgba(7,29,64,.12)", border: "2px solid #dbe6f3" }}>
            <div style={{ display: "grid", gridTemplateColumns: grade, background: COR.navy, color: "#fff", fontSize: 16, fontWeight: 800, letterSpacing: "0.06em", height: alturaLinha, alignItems: "center", padding: "0 16px" }}>
              <span>POS</span>
              <span>ATLETA</span>
              <span style={{ textAlign: "right" }}>PTS</span>
              <span style={{ textAlign: "right" }}>TREINOS</span>
              <span style={{ textAlign: "right" }}>KM</span>
            </div>
            {coluna.map((l, i) => {
              const medalha = corPos(l);
              return (
                <div
                  key={l.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: grade,
                    height: alturaLinha,
                    alignItems: "center",
                    padding: "0 16px",
                    fontSize: fonte,
                    fontVariantNumeric: "tabular-nums",
                    color: COR.navy,
                    background: medalha ? "#fff6e2" : i % 2 ? "#f5f8fc" : "#fff",
                    borderTop: "1px solid #e6edf6",
                    boxShadow: medalha ? `inset 6px 0 0 ${medalha}` : undefined,
                  }}
                >
                  <span style={{ fontWeight: 900, color: medalha ?? COR.cinza }}>{l.posicao}º</span>
                  <Linha as="span" minimo={0.72} style={{ fontWeight: medalha ? 800 : 600, fontSize: fonte }}>
                    {l.novo ? <span style={{ color: COR.laranja }}>★ </span> : null}
                    {nomeCurto(l.nome)}
                  </Linha>
                  <span style={{ textAlign: "right", fontWeight: 900 }}>{numero(l.pontos, formatPontos(l.pontos))}</span>
                  <span style={{ textAlign: "right", fontWeight: 600 }}>{numero(l.treinos, String(l.treinos))}</span>
                  <span style={{ textAlign: "right", fontWeight: 600 }}>{numero(Math.round(l.km), kmInteiro(l.km))}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {temNovos ? (
        <div style={{ position: "absolute", left: 72, bottom: 44, fontSize: 24, fontWeight: 700, color: COR.navy }}>
          <span style={{ color: COR.laranja }}>★</span> Novo atleta da {nome.toLowerCase()}
        </div>
      ) : null}
      <LogoCanto />
    </Base>
  );
}

function Agenda({ colunas, imagens }: Extract<SlideDef, { tipo: "agenda" }> & { imagens: Record<string, string> }) {
  const max = Math.max(...colunas.map((c) => c.eventos.length));
  const alt = Math.min(110, Math.floor(760 / Math.max(max, 1)) - 12);
  return (
    <Base fundo="conteudo">
      <TituloConteudo><T k="agenda.titulo" /></TituloConteudo>
      <div style={{ position: "absolute", left: 72, right: 72, top: 170, display: "flex", gap: 36 }}>
        {colunas.map((c) => (
          <div key={c.titulo} style={{ flex: 1, minWidth: 0 }}>
            <div style={{ background: COR.navy, color: "#fff", borderRadius: 14, padding: "14px 20px", fontSize: 30, fontWeight: 900, textAlign: "center", letterSpacing: "0.06em", textTransform: "uppercase" }}>{c.titulo}</div>
            <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 12 }}>
              {c.eventos.map((e) => {
                const logo = e.logo ? imagens[chaveLogoEvento(e.id)] : undefined;
                return (
                  <div key={e.id} style={{ height: alt, display: "flex", alignItems: "center", gap: 18, background: "#fff", borderRadius: 14, padding: "0 18px", boxShadow: "0 8px 20px rgba(7,29,64,.10)", opacity: e.cancelado ? 0.6 : e.feito ? 0.75 : 1 }}>
                    <span style={{ flexShrink: 0, width: 108, textAlign: "center", padding: "8px 0", borderRadius: 10, background: e.cancelado ? COR.cinza : COR.navy, color: "#fff", fontSize: 32, fontWeight: 900, textDecoration: e.cancelado ? "line-through" : undefined }}>{formatarDataCurta(e.data)}</span>
                    <span style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                      {logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={logo} alt={e.titulo} style={{ display: "block", height: Math.max(30, Math.min(alt - (alt >= 90 ? 40 : 16), 70)), maxWidth: "100%", objectFit: "contain", objectPosition: "left center" }} />
                      ) : (
                        <Linha as="span" minimo={0.75} style={{ fontSize: 28, fontWeight: 800, color: COR.navy, textDecoration: e.cancelado ? "line-through" : undefined }}>{e.titulo}</Linha>
                      )}
                      {!logo || alt >= 90 ? (
                        <Linha as="span" minimo={0.8} style={{ fontSize: 22, fontWeight: 600, color: COR.cinza }}>{e.adiadoDe && !e.cancelado ? `Adiado · era ${formatarDataCurta(e.adiadoDe)} · ${e.local}` : e.local}</Linha>
                      ) : null}
                    </span>
                    {e.cancelado ? (
                      <span title="Cancelado" style={{ flexShrink: 0, width: 46, height: 46, borderRadius: "50%", background: "#d64545", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, fontWeight: 900 }}>✕</span>
                    ) : e.feito ? (
                      <span style={{ flexShrink: 0, width: 46, height: 46, borderRadius: "50%", background: COR.verde, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 900 }}>✓</span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {colunas.some((c) => c.eventos.some((e) => e.feito || e.cancelado)) ? (
        <div style={{ position: "absolute", left: 72, bottom: 44, display: "flex", alignItems: "center", gap: 28, fontSize: 24, fontWeight: 700, color: COR.navy }}>
          {colunas.some((c) => c.eventos.some((e) => e.feito)) ? (
            <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 32, height: 32, borderRadius: "50%", background: COR.verde, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 900 }}>✓</span>
              Já realizado
            </span>
          ) : null}
          {colunas.some((c) => c.eventos.some((e) => e.cancelado)) ? (
            <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 32, height: 32, borderRadius: "50%", background: "#d64545", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 900 }}>✕</span>
              Cancelado
            </span>
          ) : null}
        </div>
      ) : null}
      <LogoCanto />
    </Base>
  );
}

function App({ qr, url }: { qr: string | null; url: string }) {
  return (
    <Base fundo="app">
      <div style={{ position: "absolute", left: 760, right: 60, top: 70, textAlign: "center" }}>
        <Linha style={{ fontSize: 104, fontWeight: 900, lineHeight: 1, ...laranja }}><T k="app.linha1" /></Linha>
        <Linha style={{ fontSize: 120, fontWeight: 900, lineHeight: 1.02, ...marinho }}><T k="app.linha2" /></Linha>
      </div>
      <div style={{ position: "absolute", left: 1010, top: 360, width: 460, height: 460, borderRadius: 36, background: "#fff", border: `10px solid ${COR.azul}`, boxShadow: "0 30px 60px rgba(7,29,64,.28)", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qr ? <img src={qr} alt="" style={{ width: 410, height: 410 }} /> : null}
      </div>
      <div style={{ position: "absolute", left: 860, width: 770, top: 880, textAlign: "center", fontSize: 36, fontWeight: 800, color: COR.navy, textShadow: "0 2px 0 rgba(255,255,255,.7)" }}>{url}</div>
      <LogoCanto />
    </Base>
  );
}

function Obrigado() {
  return (
    <Base fundo="agenda">
      <div style={{ position: "absolute", left: 760, right: 60, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
        <Linha style={{ fontSize: 140, fontWeight: 900, lineHeight: 1, ...laranja }}><T k="obrigado.linha1" /></Linha>
        <Linha style={{ fontSize: 150, fontWeight: 900, lineHeight: 1.02, ...marinho }}><T k="obrigado.linha2" /></Linha>
      </div>
      <LogoCanto />
    </Base>
  );
}

function Destaques({ itens, desafios, periodo, pagina, paginas, fotos, titulo, revelar = "junto", revelados }: Extract<SlideDef, { tipo: "destaques" }> & { fotos: Record<string, string>; revelados?: number }) {
  // Só o slide ao vivo anima a revelação (a cópia que sai na transição fica parada).
  const { animar: animarRevelacao } = useContext(ContextoSlide);
  const largura = itens.length <= 2 ? 560 : itens.length === 3 ? 500 : 400;
  // Ao vivo (revelados definido) e com modo: cartões da esquerda para a direita, um por clique.
  const aoVivo = revelados !== undefined && revelar !== "junto";
  const visivel = (k: number) => !aoVivo || k < revelados!;
  return (
    <Base fundo="conteudo">
      <TituloConteudo extra={juntarExtra(periodo, paginas > 1 ? `${pagina}/${paginas}` : undefined)}>{titulo ?? <T k="destaques.titulo" />}</TituloConteudo>
      <div style={{ position: "absolute", left: 72, right: 72, top: 175, bottom: desafios.length ? 250 : 130, display: "flex", gap: 32, justifyContent: "center", alignItems: "center" }}>
        {itens.map((d, k) => {
          const mostra = visivel(k);
          const estiloCartao: CSSProperties = { ...cartao, width: largura, height: desafios.length ? 600 : 680, border: "none", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" };
          const cabecalho = <div style={{ alignSelf: "stretch", padding: "18px 24px", background: `linear-gradient(180deg, ${COR.navy}, ${COR.navyEscuro})`, color: "#ffb37a", fontSize: 28, fontWeight: 900, letterSpacing: "0.04em", textTransform: "uppercase" }}>{d.titulo}</div>;
          if (!mostra && revelar === "um") {
            // Ainda não chegou a vez: o lugar fica reservado (o layout não pula).
            return <div key={d.id} style={{ ...estiloCartao, visibility: "hidden" }} aria-hidden="true" />;
          }
          if (!mostra) {
            // Suspense: a categoria aparece; quem ganhou, só no clique.
            return (
              <div key={d.id} {...cliquePptx(k + 1)} style={estiloCartao}>
                {cabecalho}
                <div style={{ marginTop: 34, width: 190, height: 190, borderRadius: "50%", border: `8px dashed ${COR.laranja}`, background: "#eef4fb", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 96, fontWeight: 900, color: COR.laranja }}>?</div>
                <div style={{ marginTop: 26, padding: "0 24px", fontSize: 40, fontWeight: 900, color: "#c3d2e6", lineHeight: 1.05 }}><T k="destaques.misterio" /></div>
                <div style={{ marginTop: "auto", paddingBottom: 40, fontSize: 104, fontWeight: 900, lineHeight: 1, color: "#dbe6f3" }}>?</div>
              </div>
            );
          }
          const anima = aoVivo && animarRevelacao ? (revelar === "um" ? "podio-revela" : undefined) : undefined;
          return (
          <div key={d.id} className={anima} style={estiloCartao}>
            {cabecalho}
            <div className={aoVivo && animarRevelacao && revelar === "suspense" ? "podio-revela" : undefined} style={{ marginTop: 34 }}>
              <Avatar nome={d.atleta.nome} foto={fotos[d.atleta.id]} tamanho={190} anel={COR.laranja} />
            </div>
            <div className={aoVivo && animarRevelacao && revelar === "suspense" ? "podio-revela-texto" : undefined} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ marginTop: 26, padding: "0 24px", fontSize: 40, fontWeight: 900, color: COR.navy, lineHeight: 1.05 }}>{nomeCurto(d.atleta.nome, 20)}</div>
            <div style={{ marginTop: 6, fontSize: 22, fontWeight: 800, letterSpacing: "0.12em", color: COR.cinza }}>{modalidadeLabel[d.atleta.modalidade].toUpperCase()}</div>
            </div>
            <div className={aoVivo && animarRevelacao && revelar === "suspense" ? "podio-revela-texto" : undefined} style={{ marginTop: "auto", paddingBottom: 30, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10, color: COR.laranja }}>
                <span style={{ fontSize: 104, fontWeight: 900, lineHeight: 1 }}>{d.valor}</span>
                <span style={{ fontSize: 30, fontWeight: 800, color: COR.navy }}>{d.unidade}</span>
              </div>
              <div style={{ marginTop: 8, padding: "0 22px", fontSize: d.detalhe.length > 30 ? 24 : 26, lineHeight: 1.25, fontWeight: 700, color: COR.cinza, textWrap: "balance" }}>{d.detalhe}</div>
            </div>
          </div>
          );
        })}
      </div>
      {desafios.length ? (
        <div style={{ position: "absolute", left: 72, right: 72, bottom: 120, height: 104, display: "flex", alignItems: "center", gap: 28, padding: "0 36px", borderRadius: 24, background: "#fff", border: "2px solid #dbe6f3", boxShadow: "0 14px 32px rgba(7,29,64,.12)" }}>
          <span style={{ fontSize: 26, fontWeight: 900, letterSpacing: "0.08em", textTransform: "uppercase", color: COR.azul, whiteSpace: "nowrap" }}><T k="destaques.desafios" /></span>
          {desafios.slice(0, 3).map((d) => (
            <span key={d.titulo} style={{ display: "flex", alignItems: "baseline", gap: 10, paddingLeft: 28, borderLeft: "2px solid #e8eef6", minWidth: 0 }}>
              <span style={{ fontSize: 30, fontWeight: 800, color: COR.navy, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 380 }}>{d.titulo}</span>
              <span style={{ fontSize: 44, fontWeight: 900, color: COR.laranja }}>{d.concluidos}</span>
              <span style={{ fontSize: 24, fontWeight: 700, color: COR.cinza, whiteSpace: "nowrap" }}>de {d.participantes} concluíram</span>
            </span>
          ))}
        </div>
      ) : null}
      <LogoCanto />
    </Base>
  );
}

function Aniversariantes({ atletas, pagina, paginas, fotos }: Extract<SlideDef, { tipo: "aniversariantes" }> & { fotos: Record<string, string> }) {
  const colunas = atletas.length <= 4 ? atletas.length : 5;
  const tamanho = colunas <= 4 ? 220 : 180;
  return (
    <Base fundo="conteudo">
      <TituloConteudo extra={juntarExtra(`${atletas.length} ${atletas.length === 1 ? "aniversariante" : "aniversariantes"}`, paginas > 1 ? `${pagina}/${paginas}` : undefined)}>
        <T k="aniversariantes.titulo" />
      </TituloConteudo>
      <div style={{ position: "absolute", left: 72, right: 72, top: 180, bottom: 140, display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", columnGap: 56, rowGap: 44 }}>
        {atletas.map((a) => (
          <div key={a.id} style={{ width: tamanho + 60, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
            <div style={{ position: "relative" }}>
              <Avatar nome={a.nome} foto={fotos[a.id]} tamanho={tamanho} anel="#fff" />
              <span style={{ position: "absolute", right: -18, bottom: -6, padding: "8px 18px", borderRadius: 999, background: `linear-gradient(180deg, #ff9a3c, ${COR.laranja})`, color: "#fff", fontSize: 28, fontWeight: 900, boxShadow: "0 8px 20px rgba(243,112,33,.4)" }}>{a.dia}</span>
            </div>
            <div style={{ marginTop: 22, fontSize: 32, fontWeight: 900, color: COR.navy, lineHeight: 1.1 }}>{nomeCurto(a.nome, 18)}</div>
            <div style={{ marginTop: 4, fontSize: 20, fontWeight: 800, letterSpacing: "0.12em", color: COR.cinza }}>{modalidadeLabel[a.modalidade].toUpperCase()}</div>
          </div>
        ))}
      </div>
      <LogoCanto />
    </Base>
  );
}

export interface EstadoSorteio {
  presentes: readonly { id: string; nome: string; equipe: string }[];
  /** Ids sorteados, em ordem. */
  ganhadores: string[];
  /** Nome que está passando na tela durante o sorteio. */
  girando: string | null;
  /** Último sorteado, em destaque. */
  revelado: string | null;
  /** Quem concorre, em palavras ("Entre os 18 presentes · mulheres"). */
  resumo?: string;
  publico?: "presentes" | "ativos";
  /** Prêmio, quantos já saíram e o grupo da vez ("Prêmio: Kit · 1 de 4 sorteados · Agora: Masculino"). */
  detalhe?: string | null;
  /** Separado por sexo/equipe: o grupo de cada ganhador. */
  grupoDe?: Record<string, string>;
}

/** Cabeçalho do sorteio: quem concorre (ou como participar, se ninguém ainda). */
function cabecalhoDoSorteio(estado: EstadoSorteio | undefined) {
  const n = estado?.presentes.length ?? 0;
  if (n === 0) return estado?.publico === "ativos" ? "Nenhum atleta atende aos critérios do sorteio" : "Registre sua presença para participar";
  return estado?.resumo ?? `Entre os ${n} ${n === 1 ? "presente" : "presentes"}`;
}

function Sorteio({ estado, fotos }: { estado?: EstadoSorteio; fotos: Record<string, string> }) {
  const presentes = estado?.presentes ?? [];
  const porId = new Map(presentes.map((p) => [p.id, p]));
  const revelado = estado?.revelado ? porId.get(estado.revelado) : undefined;
  const anteriores = (estado?.ganhadores ?? [])
    .filter((id) => id !== estado?.revelado)
    .map((id) => porId.get(id))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .map((p) => ({ ...p, grupo: estado?.grupoDe?.[p.id] ?? "" }));
  const cabecalho = cabecalhoDoSorteio(estado);
  const detalhe = estado?.detalhe ?? null;
  const grupoRevelado = revelado ? (estado?.grupoDe?.[revelado.id] ?? "") : "";
  const modalidade = (e: string) => (e === "bicicleta" ? "Bike" : e === "corrida" ? "Corrida" : "");
  const ctx = useContext(ContextoSlide);
  if (ctx.esportivo)
    return (
      <SorteioEsportivo
        presentes={presentes.length}
        cabecalho={cabecalho}
        detalhe={detalhe}
        semNinguem={estado?.publico === "ativos" ? "Ajuste quem concorre nas opções do slide." : undefined}
        girando={estado?.girando ?? null}
        revelado={revelado ? { ...revelado, modalidade: [grupoRevelado, modalidade(revelado.equipe)].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ") } : undefined}
        anteriores={anteriores}
        fotos={fotos}
        moldura={ctx.moldura}
      />
    );
  return (
    <Base fundo="premiacao">
      <div style={{ position: "absolute", left: 700, right: 60, top: 70, textAlign: "center" }}>
        <Linha style={{ fontSize: 120, fontWeight: 900, lineHeight: 1, ...laranja }}><T k="sorteio.titulo" /></Linha>
        <div style={{ marginTop: 10, fontSize: cabecalho.length > 44 ? 32 : 40, fontWeight: 800, color: COR.navy }}>{cabecalho}</div>
        {detalhe ? <div style={{ marginTop: 8, fontSize: 30, fontWeight: 700, color: COR.laranja }}>{detalhe}</div> : null}
      </div>
      <div style={{ position: "absolute", left: 760, right: 120, top: 310, height: 520, borderRadius: 40, background: "rgba(255,255,255,.95)", boxShadow: "0 30px 70px rgba(7,29,64,.3)", border: `8px solid ${COR.ouro}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 40 }}>
        {estado?.girando ? (
          <Linha key={estado.girando} style={{ fontSize: 104, fontWeight: 900, color: COR.navy, lineHeight: 1.05 }}>{nomeCurto(estado.girando, 22)}</Linha>
        ) : revelado ? (
          <>
            <div className="numero-sobe">
              <Avatar nome={revelado.nome} foto={fotos[revelado.id]} tamanho={230} anel={COR.ouro} />
            </div>
            <Linha style={{ marginTop: 26, fontSize: 84, fontWeight: 900, color: COR.navy, lineHeight: 1 }}>{nomeCurto(revelado.nome, 24)}</Linha>
            <div style={{ marginTop: 10, fontSize: 34, fontWeight: 800, color: COR.laranja }}>
              <T k="sorteio.parabens" />
              {[grupoRevelado, modalidade(revelado.equipe)].filter((x, i, a) => x && a.indexOf(x) === i).map((x) => ` · ${x}`).join("")}
            </div>
          </>
        ) : (
          <>
            <Linha style={{ fontSize: 96, fontWeight: 900, color: COR.navy }}><T k="sorteio.misterio" /></Linha>
            <div style={{ marginTop: 14, fontSize: 32, fontWeight: 700, color: COR.cinza }}>
              {presentes.length === 0 ? (estado?.publico === "ativos" ? "Ajuste quem concorre nas opções do slide." : "Escaneie o QR code da reunião e confirme sua presença.") : estado?.publico === "ativos" ? "Concorrem os atletas ativos do programa." : <T k="sorteio.regra" />}
            </div>
          </>
        )}
      </div>
      {anteriores.length ? (
        <div style={{ position: "absolute", left: 760, right: 120, top: 860, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14 }}>
          {anteriores.map((p, i) => (
            <span key={p.id} style={{ padding: "10px 24px", borderRadius: 999, background: "#fff", boxShadow: "0 8px 20px rgba(7,29,64,.15)", fontSize: 28, fontWeight: 800, color: COR.navy }}>
              {i + 1}º · {p.grupo ? `${p.grupo}: ` : ""}{nomeCurto(p.nome, 20)}
            </span>
          ))}
        </div>
      ) : null}
      <LogoCanto />
    </Base>
  );
}

export interface EstadoEnquete {
  votos: number[];
  total: number;
  situacao: "nova" | "aberta" | "encerrada";
}

const CORES_ENQUETE = ["#1462c4", "#f37021", "#2fa84f", "#7c3aed", "#e7a913", "#0891b2"];

function Enquete({ pergunta, opcoes, pesquisaId, estado }: Extract<SlideDef, { tipo: "enquete" }> & { estado?: EstadoEnquete }) {
  const url = pesquisaId && typeof window !== "undefined" ? `${window.location.origin}/pesquisas/${pesquisaId}` : "";
  const qr = useQrDataUrl(url, 520);
  const votos = estado?.votos ?? opcoes.map(() => 0);
  const total = votos.reduce((a, b) => a + b, 0);
  const pct = percentuais(votos);
  const maior = Math.max(0, ...votos);
  const situacao = estado?.situacao ?? (pesquisaId ? "encerrada" : "nova");
  const altura = opcoes.length > 4 ? 92 : 112;
  const ctx = useContext(ContextoSlide);
  if (ctx.esportivo) return <EnqueteEsportiva pergunta={pergunta} opcoes={opcoes} votos={votos} pct={pct} total={total} maior={maior} situacao={situacao} qr={qr} moldura={ctx.moldura} />;
  return (
    <Base fundo="conteudo">
      <div style={{ position: "absolute", left: 72, top: 52, right: 640 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 12, padding: "8px 22px", borderRadius: 999, background: situacao === "aberta" ? COR.verde : situacao === "encerrada" ? COR.navy : COR.laranja, color: "#fff", fontSize: 26, fontWeight: 800 }}>
          {situacao === "aberta" ? <span className="pulso-ao-vivo" style={{ width: 14, height: 14, borderRadius: "50%", background: "#fff" }} /> : null}
          {situacao === "aberta" ? "Votação aberta" : situacao === "encerrada" ? "Resultado da enquete" : "Enquete"}
        </span>
        <div style={{ marginTop: 44, fontSize: pergunta.length > 70 ? 54 : 66, fontWeight: 900, lineHeight: 1.08, color: COR.navy, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{pergunta}</div>
      </div>
      <div style={{ position: "absolute", left: 72, right: 640, top: pergunta.length > 50 ? 400 : 330, bottom: 110, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 }}>
        {opcoes.map((o, i) => {
          const cor = CORES_ENQUETE[i % CORES_ENQUETE.length];
          const lider = total > 0 && votos[i] === maior;
          return (
            <div key={o} style={{ position: "relative", height: altura, borderRadius: 22, background: "#fff", boxShadow: "0 10px 26px rgba(7,29,64,.1)", overflow: "hidden", border: lider ? `4px solid ${cor}` : "4px solid transparent" }}>
              <div style={{ position: "absolute", inset: 0, width: `${total ? (votos[i] / total) * 100 : 0}%`, background: `${cor}2b`, transition: "width .6s cubic-bezier(.2,.7,.2,1)" }} />
              <div style={{ position: "relative", height: "100%", display: "flex", alignItems: "center", gap: 22, padding: "0 30px" }}>
                <span style={{ width: 22, height: 22, borderRadius: 6, background: cor, flexShrink: 0 }} />
                <Linha minimo={0.7} style={{ flex: "1 1 0", minWidth: 0, width: "auto", fontSize: opcoes.length > 4 ? 36 : 42, fontWeight: 800, color: COR.navy }}>{o}</Linha>
                <span style={{ fontSize: opcoes.length > 4 ? 40 : 48, fontWeight: 900, color: cor, fontVariantNumeric: "tabular-nums" }}>{pct[i]}%</span>
                <span style={{ width: 120, textAlign: "right", fontSize: 26, fontWeight: 700, color: COR.cinza, fontVariantNumeric: "tabular-nums" }}>{votos[i]} {votos[i] === 1 ? "voto" : "votos"}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", right: 72, top: 140, width: 500, bottom: 120, borderRadius: 36, background: "#fff", boxShadow: "0 24px 60px rgba(7,29,64,.2)", border: `8px solid ${COR.azul}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 30, textAlign: "center" }}>
        {situacao === "aberta" && qr ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="" style={{ width: 360, height: 360 }} />
            <div style={{ marginTop: 14, fontSize: 36, fontWeight: 900, color: COR.navy }}>Vote pelo app</div>
          </>
        ) : (
          <div style={{ fontSize: 34, fontWeight: 800, color: COR.cinza, lineHeight: 1.25, padding: "0 10px" }}>
            {situacao === "nova" ? "O QR code aparece quando a votação abrir." : "Votação encerrada."}
          </div>
        )}
        <div style={{ marginTop: 26, display: "flex", alignItems: "baseline", gap: 12, color: COR.navy }}>
          <span key={total} className="numero-sobe" style={{ fontSize: 88, fontWeight: 900, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{total}</span>
          <span style={{ fontSize: 34, fontWeight: 800 }}>{total === 1 ? "voto" : "votos"}</span>
        </div>
      </div>
      <LogoCanto />
    </Base>
  );
}

/** Slide montado pelo comitê: a moldura Clássica (fundo e logo) e os elementos onde ele pôs. */
/** Paleta dos elementos livres no estilo Clássico. */
function paletaClassica(escuro: boolean, fonte: string): PaletaLivre {
  return escuro
    ? { escuro: true, texto: "#ffffff", suave: "rgba(255,255,255,.78)", acento: "#ffb37a", destaque: COR.laranja, cartao: "rgba(255,255,255,.1)", sombra: "none", titulo: fonte, pesoTitulo: 900, corpo: fonte, semFoto: `linear-gradient(160deg, ${COR.azul}, ${COR.navy})` }
    : { escuro: false, texto: COR.navy, suave: COR.cinza, acento: COR.azul, destaque: COR.laranja, cartao: "#ffffff", sombra: "0 14px 34px rgba(7,29,64,.14)", titulo: fonte, pesoTitulo: 900, corpo: fonte, semFoto: `linear-gradient(160deg, ${COR.azul}, ${COR.navy})` };
}

/** Slides de fundo escuro em cada estilo (o texto automático dos elementos fica claro). */
const ESCUROS_ESPORTIVO = new Set<SlideDef["tipo"]>(["capa", "divisoria", "podio", "premio", "presenca", "app", "desafios", "obrigado", "fala", "contagem", "sorteio", "retrospectiva", "totais", "destaques"]);
const ESCUROS_CLASSICO = new Set<SlideDef["tipo"]>(["contagem", "sorteio", "retrospectiva"]);

/**
 * Slide pronto com o que o comitê acrescentou: partes escondidas e elementos
 * por cima. Os cliques dos elementos vêm depois dos do próprio slide.
 */
function ComExtras({ extras, children, paleta, passo, mostrarOcultos, fotos, imagens }: { extras: ExtrasDoSlide; children: ReactNode; paleta: PaletaLivre; passo?: number; mostrarOcultos?: boolean; fotos: Record<string, string>; imagens: Record<string, string> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const regra = mostrarOcultos ? "opacity:.22 !important;outline:4px dashed #e0457b;outline-offset:-4px;" : "visibility:hidden !important;";
  const seletor = (c: string) => `[data-camada="${id}"] > :first-child ${c.split(".").map((n) => `> :nth-child(${Number(n) + 1})`).join(" ")}`;
  // Tamanho das partes: `scale` aumenta a parte inteira (texto, números, ícones) a partir do centro,
  // sem mudar a posição dela (zoom empurrava as partes posicionadas para fora do slide).
  const css = [
    extras.ocultos.length ? `${extras.ocultos.map(seletor).join(",\n")} {${regra}}` : "",
    ...Object.entries(extras.ajustes ?? {}).map(([c, escala]) => `${seletor(c)} {scale:${escala} !important;}`),
    // Partes arrastadas: `translate` soma ao lugar original (sem mexer no resto do slide).
    ...Object.entries(extras.posicoes ?? {}).map(([c, p]) => `${seletor(c)} {translate:${p.dx}px ${p.dy}px !important;}`),
  ]
    .filter(Boolean)
    .join("\n");
  // Textos trocados clicando no slide (até os automáticos): aplicados no desenho, depois do React.
  const raiz = useRef<HTMLDivElement>(null);
  const textos = extras.textos;
  useLayoutEffect(() => {
    const slide = raiz.current?.firstElementChild as HTMLElement | null;
    if (!slide || !textos || !Object.keys(textos).length) return;
    return aplicarTextosTrocados(slide, textos);
  }, [textos]);
  return (
    <div ref={raiz} data-camada={id} style={{ position: "relative", width: SLIDE_L, height: SLIDE_A, overflow: "hidden" }}>
      {children}
      {css ? <style>{css}</style> : null}
      {extras.elementos.length ? (
        <div data-camada-extras="" style={{ position: "absolute", inset: 0 }}>
          <ElementosDoSlide elementos={extras.elementos} fotos={fotos} imagens={imagens} passo={passo} paleta={paleta} />
        </div>
      ) : null}
    </div>
  );
}

function Personalizado({ fundo, elementos, fotos, imagens, passo }: Extract<SlideDef, { tipo: "personalizado" }> & { fotos: Record<string, string>; imagens: Record<string, string>; passo?: number }) {
  const { familia } = useContext(ContextoSlide);
  const fonte = familia ?? F;
  const escuro = fundo.tipo === "escuro" || fundo.tipo === "imagem" || (fundo.tipo === "cor" && fundoEscuro(fundo.cor));
  const paleta = paletaClassica(escuro, fonte);
  const fundoCss: CSSProperties =
    fundo.tipo === "claro"
      ? { backgroundColor: "#dfeaf7", backgroundImage: `url(${FUNDO.claro})`, backgroundSize: "cover", backgroundPosition: "center" }
      : fundo.tipo === "escuro"
        ? { background: `linear-gradient(160deg, ${COR.navy}, ${COR.navyEscuro})` }
        : fundo.tipo === "cor"
          ? { background: fundo.cor }
          : { background: COR.navyEscuro };
  return (
    <div style={{ position: "relative", width: SLIDE_L, height: SLIDE_A, overflow: "hidden", fontFamily: fonte, ...fundoCss }}>
      {fundo.tipo === "imagem" ? <FundoDeImagem src={fundo.imagemId ? imagens[fundo.imagemId] : undefined} escurecer={fundo.escurecer} /> : null}
      <LogoCanto />
      <ElementosDoSlide elementos={elementos} fotos={fotos} imagens={imagens} passo={passo} paleta={paleta} />
    </div>
  );
}

/** Um slide do roteiro, no tamanho nativo (1920×1080). */
export function SlideReuniao({
  slide,
  fotos,
  imagens,
  qrPresenca,
  presencaSemPermissao = false,
  qrApp,
  urlApp,
  presentes,
  sorteio,
  tema,
  passo,
  animar = false,
  tocarVideos = false,
  textos,
  aoVivo = false,
  enquetes,
  moldura,
  enquadramentos,
  editarTexto,
  passoExtras,
  mostrarOcultos,
}: {
  slide: SlideDef;
  fotos: Record<string, string>;
  imagens: Record<string, string>;
  qrPresenca: string | null;
  presencaSemPermissao?: boolean;
  qrApp: string | null;
  urlApp: string;
  /** Presenças registradas até agora (apresentação ao vivo); sem isso, o contador não aparece. */
  presentes?: number | null;
  sorteio?: EstadoSorteio;
  /** Estilo e fonte da apresentação inteira. */
  tema?: Pick<TemaReuniao, "fonte" | "estilo">;
  /** Posição na apresentação (rodapé e número da seção no estilo Esportivo). */
  moldura?: MolduraSlide;
  /** Enquadramento das fotos dos atletas (Esportivo), por id do atleta. */
  enquadramentos?: Record<string, Enquadramento>;
  /** Só no editor: os textos fixos ficam editáveis clicando neles. */
  editarTexto?: (chave: string, valor: string) => void;
  /** Cliques já dados neste slide (pódio revelado aos poucos). Sem isso, tudo à vista. */
  passo?: number;
  /** Ao vivo: os elementos entram um a um. */
  animar?: boolean;
  /** Ao vivo no telão: vídeos tocam (senão, só a capa). */
  tocarVideos?: boolean;
  /** Textos fixos trocados pelo comitê. */
  textos?: Record<string, string>;
  /** Na apresentação (relógios andam); nas miniaturas e no PDF, fica parado. */
  aoVivo?: boolean;
  /** Votos ao vivo das enquetes, por id da pesquisa. */
  enquetes?: Record<string, EstadoEnquete>;
  /** Cliques já dados nos elementos acrescentados por cima (ao vivo). */
  passoExtras?: number;
  /** Editor: partes escondidas aparecem apagadas, para poder mostrá-las de novo. */
  mostrarOcultos?: boolean;
}) {
  const extras =
    slide.tipo !== "personalizado" && slide.extras && (slide.extras.elementos.length || slide.extras.ocultos.length || Object.keys(slide.extras.ajustes ?? {}).length || Object.keys(slide.extras.textos ?? {}).length || Object.keys(slide.extras.posicoes ?? {}).length) ? slide.extras : null;
  const comExtras = (conteudo: ReactNode, paleta: PaletaLivre) =>
    extras ? (
      <ComExtras extras={extras} paleta={paleta} passo={passoExtras} mostrarOcultos={mostrarOcultos} fotos={fotos} imagens={imagens}>
        {conteudo}
      </ComExtras>
    ) : (
      conteudo
    );
  if (tema?.estilo === "esportivo") {
    // Tipos ainda sem desenho próprio caem no Clássico logo abaixo.
    const esportivo = slideEsportivo({ slide, fotos, imagens, qrPresenca, presencaSemPermissao, qrApp, urlApp, presentes, passo, moldura });
    if (esportivo) return <ContextoSlide.Provider value={{ animar, tocarVideos, textos, esportivo: true, moldura, enquadramentos, editarTexto }}>{comExtras(esportivo, paletaEsportiva(ESCUROS_ESPORTIVO.has(slide.tipo)))}</ContextoSlide.Provider>;
  }
  // No Esportivo, o que fica com o desenho Clássico (retrospectiva) usa a tipografia dele.
  const familia = tema?.estilo === "esportivo" ? TITULOS_ESPORTIVOS : tema && tema.fonte !== "barlow" ? FONTES_SLIDE[tema.fonte].familia : undefined;
  return (
    <ContextoSlide.Provider value={{ familia, animar, tocarVideos, textos, esportivo: tema?.estilo === "esportivo", moldura, enquadramentos, editarTexto }}>
      {comExtras(
        <ConteudoDoSlide slide={slide} fotos={fotos} imagens={imagens} qrPresenca={qrPresenca} presencaSemPermissao={presencaSemPermissao} qrApp={qrApp} urlApp={urlApp} presentes={presentes} sorteio={sorteio} passo={passo} aoVivo={aoVivo} enquetes={enquetes} />,
        paletaClassica(ESCUROS_CLASSICO.has(slide.tipo), familia ?? F),
      )}
    </ContextoSlide.Provider>
  );
}

function ConteudoDoSlide({
  slide,
  fotos,
  imagens,
  qrPresenca,
  presencaSemPermissao,
  qrApp,
  urlApp,
  presentes,
  sorteio,
  passo,
  aoVivo,
  enquetes,
}: {
  slide: SlideDef;
  fotos: Record<string, string>;
  imagens: Record<string, string>;
  qrPresenca: string | null;
  presencaSemPermissao: boolean;
  qrApp: string | null;
  urlApp: string;
  presentes?: number | null;
  sorteio?: EstadoSorteio;
  passo?: number;
  aoVivo: boolean;
  enquetes?: Record<string, EstadoEnquete>;
}) {
  const { familia } = useContext(ContextoSlide);
  switch (slide.tipo) {
    case "enquete":
      return <Enquete {...slide} estado={slide.pesquisaId ? enquetes?.[slide.pesquisaId] : undefined} />;
    case "contagem":
      return <Contagem {...slide} qr={qrPresenca} aoVivo={aoVivo} />;
    case "capa":
      return <Capa ano={slide.ano} meses={slide.meses} />;
    case "presenca":
      return <Presenca evento={slide.evento} pontos={slide.pontos} qr={qrPresenca} semPermissao={presencaSemPermissao} presentes={presentes} />;
    case "divisoria":
      return <Divisoria sobretitulo={slide.sobretitulo} titulo={slide.titulo} subtitulo={slide.subtitulo} fundo={slide.fundo} estilo={slide.estilo} chaves={slide.chaves} />;
    case "novos":
      return <Novos atletas={slide.atletas} fotos={fotos} pagina={slide.pagina} paginas={slide.paginas} />;
    case "conteudo":
      return <Conteudo titulo={slide.titulo} texto={slide.texto} imagem={slide.imagemId ? imagens[slide.imagemId] : undefined} estilo={slide.estilo} />;
    case "regras":
      return <Regras {...slide} />;
    case "totais":
      return <Totais {...slide} />;
    case "podio":
      return <Podio {...slide} fotos={fotos} revelados={passo} />;
    case "classificacao":
      return <Classificacao {...slide} />;
    case "premio":
      return <Premio {...slide} fotos={fotos} revelados={passo} />;
    case "agenda":
      return <Agenda {...slide} imagens={imagens} />;
    case "desafios":
      return <Desafios {...slide} />;
    case "app":
      return <App qr={qrApp} url={urlApp} />;
    case "obrigado":
      return <Obrigado />;
    case "destaques":
      return <Destaques {...slide} fotos={fotos} revelados={passo} />;
    case "aniversariantes":
      return <Aniversariantes {...slide} fotos={fotos} />;
    case "sorteio":
      return <Sorteio estado={sorteio} fotos={fotos} />;
    case "fala":
      return <SlideFala nome={slide.nome} cargo={slide.cargo} frase={slide.frase} foto={slide.imagemId ? imagens[slide.imagemId] : undefined} familia={familia} />;
    case "personalizado":
      return <Personalizado {...slide} fotos={fotos} imagens={imagens} passo={passo} />;
    case "retrospectiva":
      return <SlideRetrospectiva livreId={slide.livreId} titulo={slide.titulo} subtitulo={slide.subtitulo} opcoes={slide.opcoes} organizacao={slide.organizacao} numeros={slide.numeros} aoVivo={aoVivo} familia={familia} />;
  }
}
