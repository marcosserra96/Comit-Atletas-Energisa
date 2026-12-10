"use client";

import { createContext, useContext, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { iniciais } from "@/lib/fotoRegras";
import { modalidadeLabel } from "@/lib/labels";
import { ENQUADRAMENTO_PADRAO, fundoEscuro } from "@/lib/reuniaoResultados";
import { TAMANHO_BASE, escalaDoConteudo, type EfeitoEntrada, type ElementoResolvido } from "@/lib/slidePersonalizado";
import type { AnaliseNoSlide } from "@/lib/analises/noSlide";
import { ContextoSlide, Linha, nomeCurto, type EfeitoPptx } from "@/components/reuniao/slideComum";
import { ALTURA_DA_LINHA, fonteDaTabela, gruposPorFileira, type CelulaTabela, type ColunaTabela, type Situacao } from "@/lib/tabelaNoSlide";
import { NOME_DA_FONTE, enderecoDoPlayer, type LinkDeVideo } from "@/lib/videoNoSlide";
import { useVideoLocal } from "@/lib/videosLocais";
import { alternarMarca, lerTrechos, escreverTrechos, temMarca, type Marca, type Trecho } from "@/lib/textoRico";
import { avisarSelecaoDoTexto, registrarTextoEmEdicao } from "@/components/reuniao/marcasDoTexto";

/**
 * Elementos do slide personalizado, desenhados no lugar e no tamanho que o
 * comitê escolheu. Os dois estilos (Clássico e Esportivo) usam este mesmo
 * desenho, só com a paleta e as fontes deles.
 */

export interface PaletaLivre {
  /** Fundo escuro: textos claros. */
  escuro: boolean;
  texto: string;
  suave: string;
  /** Números grandes, posição e valores. */
  acento: string;
  /** Detalhes (barra do ranking). */
  destaque: string;
  /** Fundo dos cartões e linhas do ranking. */
  cartao: string;
  sombra: string;
  /** Fonte dos títulos e números. */
  titulo: string;
  /** Peso dos títulos (o Esportivo usa a condensada bem pesada). */
  pesoTitulo: number;
  corpo: string;
  /** Degradê atrás das iniciais de quem não tem foto. */
  semFoto: string;
}

/** No editor: qual texto está sendo editado no próprio slide. */
export const ContextoEdicaoLivre = createContext<{ editandoTexto: string | null; aoEditarTexto: (id: string, texto: string | null) => void; editor: boolean } | null>(null);

const CLASSE: Record<Exclude<EfeitoEntrada, "nenhum">, string> = { aparece: "esp-aparece", subir: "esp-subir", esquerda: "esp-esquerda", direita: "esp-direita", zoom: "esp-cresce" };
const NO_PPTX: Record<EfeitoEntrada, EfeitoPptx> = { nenhum: "aparece", aparece: "aparece", subir: "subir", esquerda: "esquerda", direita: "direita", zoom: "zoom" };

/** Cor do texto sobre um preenchimento: clara no escuro, escura no claro. */
const sobre = (fundo: string, paleta: PaletaLivre) => (fundoEscuro(fundo) ? "#ffffff" : paleta.escuro ? "#071b36" : paleta.texto);

const ESCALADO: CSSProperties = {
  position: "absolute",
  left: 0,
  top: 0,
  width: "calc(100% / var(--escala-conteudo, 1))",
  height: "calc(100% / var(--escala-conteudo, 1))",
  transform: "scale(var(--escala-conteudo, 1))",
  transformOrigin: "0 0",
};

export function ElementosDoSlide({ elementos, fotos, imagens, passo, paleta }: { elementos: readonly ElementoResolvido[]; fotos: Record<string, string>; imagens: Record<string, string>; passo?: number; paleta: PaletaLivre }) {
  const { animar } = useContext(ContextoSlide);
  return (
    <>
      {elementos.map((el) => {
        const e = el.entrou;
        const visivel = !e || passo === undefined || e.passo <= passo;
        // Lista item a item: quem anima são os itens, não a caixa.
        const anima = animar && visivel && e && e.efeito !== "nenhum" && !e.itens;
        const estilo: CSSProperties = {
          position: "absolute",
          left: el.x,
          top: el.y,
          width: el.l,
          height: el.a,
          ...(visivel ? {} : { visibility: "hidden" }),
          ...(anima ? { animationDelay: e.passo === 0 ? `calc(var(--atraso-entrada, 0ms) + ${e.atraso}ms)` : `${e.atraso}ms` } : {}),
        };
        return (
          <div
            key={el.id}
            data-pptx-elemento={el.id}
            {...(e && !e.itens ? { "data-pptx-efeito": NO_PPTX[e.efeito], "data-pptx-atraso": e.atraso, ...(e.passo > 0 ? { "data-pptx-clique": e.passo } : {}) } : {})}
            className={anima ? `esp-anim ${CLASSE[e.efeito as Exclude<EfeitoEntrada, "nenhum">]}` : undefined}
            style={TAMANHO_BASE[el.tipo] ? ({ ...estilo, "--escala-conteudo": escalaDoConteudo(el) } as CSSProperties) : estilo}
          >
            {TAMANHO_BASE[el.tipo] || el.tipo === "texto" || el.tipo === "lista" || el.tipo === "tabela" ? (
              // O conteúdo acompanha a caixa: desenhado no tamanho de referência e aumentado junto.
              // A escala vem de uma variável do CSS, que o editor também muda enquanto a caixa é puxada.
              <div style={ESCALADO}>
                <Conteudo el={TAMANHO_BASE[el.tipo] ? { ...el, l: el.l / escalaDoConteudo(el), a: el.a / escalaDoConteudo(el) } : el} fotos={fotos} imagens={imagens} paleta={paleta} passo={passo} />
              </div>
            ) : (
              <Conteudo el={el} fotos={fotos} imagens={imagens} paleta={paleta} passo={passo} />
            )}
          </div>
        );
      })}
    </>
  );
}

function Conteudo({ el, fotos, imagens, paleta, passo }: { el: ElementoResolvido; fotos: Record<string, string>; imagens: Record<string, string>; paleta: PaletaLivre; passo?: number }) {
  const edicao = useContext(ContextoEdicaoLivre);
  const editor = !!edicao?.editor;
  switch (el.tipo) {
    case "texto":
      return <Texto el={el} paleta={paleta} />;
    case "lista":
      return <Lista el={el} paleta={paleta} passo={passo} />;
    case "tabela":
      return <Tabela el={el} paleta={paleta} imagens={imagens} />;
    case "video":
      return <Video el={el} imagens={imagens} />;
    case "imagem": {
      const src = el.imagemId ? imagens[el.imagemId] : undefined;
      const raio = Math.min(el.raio, Math.min(el.l, el.a) / 2);
      if (!src) return editor ? <Vazio texto={el.imagemId ? "Carregando a imagem…" : "Escolha a imagem no painel"} paleta={paleta} raio={raio} /> : null;
      // eslint-disable-next-line @next/next/no-img-element
      return <img src={src} alt="" style={{ display: "block", width: "100%", height: "100%", objectFit: el.ajuste === "conter" ? "contain" : "cover", borderRadius: el.ajuste === "conter" ? 0 : raio }} />;
    }
    case "forma": {
      const raio = el.forma === "circulo" ? "50%" : el.forma === "linha" ? Math.min(el.l, el.a) / 2 : Math.min(el.raio, Math.min(el.l, el.a) / 2);
      return <div data-pptx-forma={el.forma === "circulo" ? "elipse" : "retangulo"} style={{ width: "100%", height: "100%", background: el.cor, opacity: el.opacidade, borderRadius: raio }} />;
    }
    case "atleta":
      return el.dados?.tipo === "atleta" && el.dados.atleta ? <Atleta el={el} atleta={el.dados.atleta} fotos={fotos} paleta={paleta} /> : editor ? <Vazio texto="Escolha o atleta no painel" paleta={paleta} raio={24} /> : null;
    case "numero":
      return el.dados?.tipo === "numero" ? <Numero l={el.l} a={el.a} valor={el.dados.valor} rotulo={el.dados.rotulo} cor={el.cor ?? paleta.acento} corPropria={!!el.cor} paleta={paleta} /> : null;
    case "ranking":
      return el.dados?.tipo === "ranking" ? <Ranking el={el} titulo={el.dados.titulo} linhas={el.dados.linhas} fotos={fotos} paleta={paleta} editor={editor} /> : null;
    case "analise":
      return el.dados?.tipo === "analise" && el.dados.analise ? (
        <Analise el={el} a={el.dados.analise} paleta={paleta} editor={editor} />
      ) : editor ? (
        <Vazio texto="Calculando a análise…" paleta={paleta} raio={24} />
      ) : null;
    case "fotos":
      return el.dados?.tipo === "fotos" && el.dados.pessoas.length > 0 ? (
        <GrupoDeFotos l={el.l} a={el.a} pessoas={el.dados.pessoas} nomes={el.nomes} circulo={el.forma === "circulo"} fotos={fotos} paleta={paleta} />
      ) : editor ? (
        <Vazio texto="Escolha os atletas no painel" paleta={paleta} raio={24} />
      ) : null;
  }
}

/* Vídeo ------------------------------------------------------------------- */

/**
 * No telão: o player (YouTube, Vimeo, Drive ou o arquivo). No editor, nas
 * miniaturas, no PDF e no PowerPoint: a capa com o botão de play.
 */
function Video({ el, imagens }: { el: Extract<ElementoResolvido, { tipo: "video" }>; imagens: Record<string, string> }) {
  const { tocarVideos } = useContext(ContextoSlide);
  const quadro = useRef<HTMLIFrameElement>(null);
  const link: LinkDeVideo = { fonte: el.fonte, videoId: el.videoId, ...(el.hash ? { hash: el.hash } : {}), inicio: el.inicio };
  const local = el.fonte === "local";
  // Vídeo do computador: o arquivo guardado neste navegador (null = está em outro computador).
  const arquivoLocal = useVideoLocal(local ? el.videoId : null);
  const tocar = tocarVideos && !!el.videoId;

  // Clicar no player leva o foco para dentro dele, e as setas do teclado
  // (e o passador de slides) param de mudar de slide: o foco volta para a apresentação.
  useEffect(() => {
    if (!tocar) return;
    const janela = quadro.current?.ownerDocument.defaultView;
    if (!janela) return;
    const aoSair = () =>
      window.setTimeout(() => {
        const q = quadro.current;
        if (q && q.ownerDocument.activeElement === q) {
          q.blur();
          janela.focus();
        }
      }, 0);
    janela.addEventListener("blur", aoSair);
    return () => janela.removeEventListener("blur", aoSair);
  }, [tocar]);

  const caixa: CSSProperties = { width: "100%", height: "100%", borderRadius: el.raio, overflow: "hidden", position: "relative", background: "#000" };
  if (tocar && local && arquivoLocal === null) {
    return (
      <div style={{ ...caixa, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 40, textAlign: "center", color: "#fff", background: "linear-gradient(135deg, #0b2346, #14315f)" }}>
        <p style={{ margin: 0, fontSize: Math.max(22, Math.min(44, el.l * 0.035)), fontWeight: 800 }}>Este vídeo está em outro computador</p>
        <p style={{ margin: 0, fontSize: Math.max(16, Math.min(28, el.l * 0.022)), opacity: 0.8 }}>Ele foi escolhido no computador de quem montou a apresentação. Para tocar aqui, escolha o arquivo de novo no editor.</p>
      </div>
    );
  }
  if (tocar && (!local || arquivoLocal)) {
    const src = local ? (arquivoLocal ?? "") : enderecoDoPlayer(link, { autoplay: el.autoplay, mudo: el.mudo });
    return (
      <div style={caixa}>
        {el.fonte === "arquivo" || local ? (
          <video src={local && el.inicio ? `${src}#t=${el.inicio}` : src} controls autoPlay={el.autoplay} muted={el.mudo} playsInline poster={el.capaId ? imagens[el.capaId] : undefined} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
        ) : (
          <iframe
            ref={quadro}
            src={src}
            title={el.titulo || `Vídeo do ${NOME_DA_FONTE[el.fonte]}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            style={{ width: "100%", height: "100%", border: 0, display: "block" }}
          />
        )}
      </div>
    );
  }
  const capa = el.capaId ? imagens[el.capaId] : undefined;
  const lado = Math.min(el.l, el.a);
  const play = Math.max(48, Math.min(180, lado * 0.22));
  const legenda = Math.max(16, Math.min(34, lado * 0.045));
  return (
    <div style={{ ...caixa, background: capa ? "#000" : "linear-gradient(135deg, #0b2346 0%, #14315f 55%, #1d4b86 100%)" }}>
      {capa ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={capa} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      ) : null}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%)" }} />
      <svg width={play} height={play} viewBox="0 0 100 100" aria-hidden="true" style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", filter: "drop-shadow(0 6px 18px rgba(0,0,0,.35))" }}>
        <circle cx="50" cy="50" r="48" fill={el.fonte === "youtube" ? "#ff0033" : "#f37021"} />
        <path d="M40 30 L72 50 L40 70 Z" fill="#fff" />
      </svg>
      <p style={{ position: "absolute", left: legenda * 0.9, right: legenda * 0.9, bottom: legenda * 0.7, margin: 0, color: "#fff", fontSize: legenda, fontWeight: 700, lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textShadow: "0 2px 8px rgba(0,0,0,.5)" }}>
        {el.videoId ? `${NOME_DA_FONTE[el.fonte]}${el.titulo ? ` · ${el.titulo}` : ""}` : "Link de vídeo inválido"}
      </p>
      {local && arquivoLocal === null ? (
        <p style={{ position: "absolute", top: legenda * 0.7, left: legenda * 0.7, margin: 0, padding: `${legenda * 0.25}px ${legenda * 0.6}px`, borderRadius: 999, background: "#f37021", color: "#fff", fontSize: legenda * 0.8, fontWeight: 700 }}>Não está neste computador</p>
      ) : null}
    </div>
  );
}

/* Tabela ------------------------------------------------------------------ */

const COR_SITUACAO: Record<Exclude<Situacao, "">, string> = { feito: "#22a04b", cancelado: "#e0393e", pendente: "#e8a317" };

function IconeSituacao({ s, f }: { s: Situacao; f: number }) {
  if (!s) return <span style={{ color: "currentColor", opacity: 0.35, fontSize: f }}>—</span>;
  const d = f * 1.55;
  const traco = { fill: "none", stroke: "#fff", strokeWidth: 3.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg width={d} height={d} viewBox="0 0 24 24" aria-label={s === "feito" ? "realizado" : s === "cancelado" ? "cancelado" : "a confirmar"} style={{ display: "block", flexShrink: 0 }}>
      <circle cx="12" cy="12" r="12" fill={COR_SITUACAO[s]} />
      {s === "feito" ? <path d="M6.5 12.5l3.6 3.6 7.4-7.6" {...traco} /> : s === "cancelado" ? <path d="M8 8l8 8M16 8l-8 8" {...traco} /> : <path d="M12 7v5.2l3.2 2" {...traco} />}
    </svg>
  );
}

function Alfinete({ f, cor }: { f: number; cor: string }) {
  return (
    <svg width={f * 0.95} height={f * 1.2} viewBox="0 0 20 26" aria-hidden="true" style={{ display: "block", flexShrink: 0 }}>
      <path d="M10 0C4.5 0 0 4.4 0 9.9 0 17.3 10 26 10 26s10-8.7 10-16.1C20 4.4 15.5 0 10 0z" fill={cor} />
      <circle cx="10" cy="9.8" r="3.6" fill="#fff" />
    </svg>
  );
}

function CelulaDaTabela({ c, col, f, paleta, cor, imagens, cartoes }: { c: CelulaTabela; col: ColunaTabela; f: number; paleta: PaletaLivre; cor: string; imagens: Record<string, string>; cartoes: boolean }) {
  const corTexto = cartoes && !paleta.escuro ? "#0b2346" : paleta.texto;
  const linha: CSSProperties = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  const sub = c.sub ? <span style={{ ...linha, display: "block", fontSize: f * 0.62, fontWeight: 500, opacity: 0.75, marginTop: f * 0.08, textTransform: "none" }}>{c.sub}</span> : null;
  switch (col.tipo) {
    case "etiqueta":
      return (
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", width: "100%", background: cor, color: "#fff", borderRadius: f * 0.32, fontFamily: paleta.titulo, fontWeight: 800, fontSize: f * 1.02, letterSpacing: "0.01em", padding: `0 ${f * 0.3}px`, ...linha }}>
          {c.t}
        </span>
      );
    case "situacao":
      return (
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", color: corTexto }}>
          <IconeSituacao s={c.t as Situacao} f={f} />
        </span>
      );
    case "local":
      return (
        <span style={{ display: "flex", alignItems: "center", gap: f * 0.4, minWidth: 0, color: corTexto }}>
          {c.t ? <Alfinete f={f} cor={paleta.escuro && !cartoes ? paleta.texto : "#1f4d2e"} /> : null}
          <span style={{ minWidth: 0 }}>
            <span style={{ ...linha, display: "block", fontWeight: 800, fontSize: f * 0.82, textTransform: "uppercase", letterSpacing: "0.01em" }}>{c.t}</span>
            {sub}
          </span>
        </span>
      );
    case "numero":
      return <span style={{ ...linha, display: "block", width: "100%", textAlign: "right", fontFamily: paleta.titulo, fontWeight: 800, fontSize: f * 1.05, fontVariantNumeric: "tabular-nums", color: cartoes && !paleta.escuro ? cor : paleta.acento }}>{c.t}</span>;
    case "imagem": {
      const src = c.img ? imagens[c.img] : undefined;
      if (src)
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={c.t} style={{ display: "block", maxWidth: "100%", height: f * 1.75, objectFit: "contain", margin: "0 auto" }} />
        );
      return (
        <span style={{ minWidth: 0, width: "100%", textAlign: "center", color: corTexto }}>
          <span style={{ ...linha, display: "block", fontWeight: 800, fontSize: f * 0.86, textTransform: "uppercase" }}>{c.t}</span>
          {sub}
        </span>
      );
    }
    default:
      return (
        <span style={{ minWidth: 0, width: "100%", color: corTexto }}>
          <span style={{ ...linha, display: "block", fontWeight: 700, fontSize: f * 0.9 }}>
            <TextoComMarcas texto={c.t} marcas={{ pesoNegrito: 900, corDestaque: paleta.destaque }} />
          </span>
          {sub}
        </span>
      );
  }
}

/** Tabela do slide: grupos (lado a lado ou um embaixo do outro), cabeçalho e linhas em cartões ou finas. */
function Tabela({ el, paleta, imagens }: { el: Extract<ElementoResolvido, { tipo: "tabela" }>; paleta: PaletaLivre; imagens: Record<string, string> }) {
  const lado = el.disposicao === "lado" && el.grupos.length > 1;
  const f = fonteDaTabela(el, el.tamanho, el.a, lado);
  const cartoes = el.visual === "cartoes";
  const cor = el.cor ?? (paleta.escuro ? "#ffffff26" : "#14315f");
  // Data e situação não podem ficar estreitas demais (a etiqueta cortaria o texto).
  const grade = el.colunas.map((c) => `minmax(${c.tipo === "etiqueta" ? Math.round(f * 3.6) : c.tipo === "situacao" ? Math.round(f * 2.2) : 0}px, ${c.largura}fr)`).join(" ");
  const altura = f * ALTURA_DA_LINHA;
  const espaco = f * 0.32;
  const divisoria = paleta.escuro ? "rgba(255,255,255,.16)" : "rgba(7,27,54,.12)";
  return (
    <div style={{ width: "100%", height: "100%", display: lado ? "grid" : "flex", gridTemplateColumns: lado ? `repeat(${gruposPorFileira(el.grupos.length, true)}, minmax(0, 1fr))` : undefined, flexDirection: "column", gap: lado ? `${f * 1.1}px ${f * 0.8}px` : f * 1.1, alignItems: lado ? "start" : "stretch", fontFamily: paleta.corpo }}>
      {el.grupos.map((g, gi) => (
        <div key={gi} style={{ display: "flex", flexDirection: "column", gap: espaco, minWidth: 0 }}>
          {g.titulo ? (
            <div style={{ height: f * 1.95, marginBottom: espaco * 0.5, display: "flex", alignItems: "center", justifyContent: "center", background: el.cor ?? (paleta.escuro ? "rgba(255,255,255,.14)" : "#14315f"), color: "#fff", borderRadius: f * 0.32, fontFamily: paleta.titulo, fontWeight: 800, fontSize: f * 0.95, textTransform: "uppercase", letterSpacing: "0.02em", whiteSpace: "nowrap", overflow: "hidden" }}>
              {g.titulo}
            </div>
          ) : null}
          {el.cabecalho && el.colunas.some((c) => c.titulo.trim()) ? (
            <div style={{ display: "grid", gridTemplateColumns: grade, gap: f * 0.5, padding: `0 ${f * 0.45}px`, height: f * 1.45, alignItems: "end", fontSize: f * 0.6, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: paleta.suave }}>
              {el.colunas.map((c, i) => (
                <span key={i} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: c.tipo === "numero" ? "right" : c.tipo === "situacao" || c.tipo === "imagem" || c.tipo === "etiqueta" ? "center" : "left" }}>
                  {c.titulo}
                </span>
              ))}
            </div>
          ) : null}
          {g.linhas.map((l, li) => (
            <div
              key={li}
              style={{
                display: "grid",
                gridTemplateColumns: grade,
                alignItems: "center",
                height: altura,
                padding: cartoes ? `${f * 0.32}px ${f * 0.45}px` : `0 ${f * 0.45}px`,
                background: cartoes ? (paleta.escuro ? paleta.cartao : "#ffffff") : "transparent",
                borderRadius: cartoes ? f * 0.38 : 0,
                boxShadow: cartoes && !paleta.escuro ? "0 6px 18px rgba(7,29,64,.12)" : "none",
                borderBottom: cartoes ? "none" : `2px solid ${divisoria}`,
              }}
            >
              {el.colunas.map((col, ci) => (
                <div
                  key={ci}
                  style={{
                    height: "100%",
                    minWidth: 0,
                    display: "flex",
                    alignItems: "center",
                    padding: `0 ${f * 0.45}px`,
                    // Linha fina entre as colunas, como na tabela de eventos.
                    borderLeft: ci > 0 && cartoes ? `2px solid ${divisoria}` : "none",
                    ...(col.tipo === "etiqueta" ? { padding: `0 ${f * 0.45}px 0 0` } : {}),
                  }}
                >
                  <CelulaDaTabela c={l[ci] ?? { t: "" }} col={col} f={f} paleta={paleta} cor={cor} imagens={imagens} cartoes={cartoes} />
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Lugar reservado (só no editor) de um bloco ainda sem conteúdo. */
function Vazio({ texto, paleta, raio }: { texto: string; paleta: PaletaLivre; raio: number }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        borderRadius: raio,
        border: `4px dashed ${paleta.escuro ? "rgba(255,255,255,.45)" : "rgba(7,27,54,.3)"}`,
        background: paleta.escuro ? "rgba(255,255,255,.06)" : "rgba(7,27,54,.04)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        textAlign: "center",
        fontFamily: paleta.corpo,
        fontSize: 30,
        fontWeight: 600,
        color: paleta.suave,
      }}
    >
      {texto}
    </div>
  );
}

function Texto({ el, paleta }: { el: Extract<ElementoResolvido, { tipo: "texto" }>; paleta: PaletaLivre }) {
  const edicao = useContext(ContextoEdicaoLivre);
  const editando = edicao?.editandoTexto === el.id;
  const titulo = el.fonte === "titulo";
  const cor = el.cor ?? (el.fundo ? sobre(el.fundo, paleta) : paleta.texto);
  const estilo: CSSProperties = {
    margin: 0,
    fontFamily: titulo ? paleta.titulo : paleta.corpo,
    fontSize: el.tamanho,
    fontWeight: el.negrito ? (titulo ? Math.max(700, paleta.pesoTitulo) : 700) : titulo ? 500 : 400,
    fontStyle: el.italico ? "italic" : undefined,
    textTransform: el.caixaAlta ? "uppercase" : undefined,
    lineHeight: titulo ? 1 : 1.3,
    letterSpacing: titulo && el.caixaAlta ? "0.005em" : undefined,
    textAlign: el.alinhar === "centro" ? "center" : el.alinhar === "direita" ? "right" : "left",
    color: cor,
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
    outline: "none",
    minHeight: editando ? "1em" : undefined,
  };
  const pad = el.fundo ? Math.round(Math.min(48, el.tamanho * 0.45)) : 0;
  const marcas: EstiloDasMarcas = { pesoNegrito: el.negrito ? 900 : 700, corDestaque: paleta.destaque };
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {el.fundo ? <div data-pptx-forma="retangulo" style={{ position: "absolute", inset: 0, background: el.fundo, borderRadius: 18 }} /> : null}
      <div style={{ position: "absolute", inset: 0, padding: pad, display: "flex", flexDirection: "column", justifyContent: el.vertical === "meio" ? "center" : el.vertical === "base" ? "flex-end" : "flex-start" }}>
        {editando ? (
          <TextoEditavel texto={el.texto} estilo={estilo} marcas={marcas} onFim={(t) => edicao!.aoEditarTexto(el.id, t)} />
        ) : (
          <p style={estilo}>{el.texto ? <TextoComMarcas texto={el.texto} marcas={marcas} /> : edicao?.editor ? " " : ""}</p>
        )}
      </div>
    </div>
  );
}

const MARCA: Record<"bolinha" | "check" | "seta", string> = { bolinha: "●", check: "✓", seta: "→" };

/** Lista com marcador (número grande como nas regras, bolinha, check ou seta), que pode entrar item a item. */
function Lista({ el, paleta, passo }: { el: Extract<ElementoResolvido, { tipo: "lista" }>; paleta: PaletaLivre; passo?: number }) {
  const { animar } = useContext(ContextoSlide);
  const cor = el.cor ?? paleta.texto;
  const corMarca = el.corMarcador ?? paleta.acento;
  const numero = el.marcador === "numero";
  const larguraMarca = numero ? el.tamanho * (el.itens.length >= 10 ? 1.5 : 1.05) : el.tamanho * 1.1;
  const espaco = Math.round(el.tamanho * (el.separador ? 0.42 : 0.3));
  const itens = el.entrou?.itens;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", fontFamily: paleta.corpo }}>
      {el.itens.map((t, i) => {
        const it = itens?.[i];
        const visivel = !it || passo === undefined || it.passo <= passo;
        const anima = animar && visivel && it && el.entrou && el.entrou.efeito !== "nenhum";
        const efeito = el.entrou?.efeito ?? "nenhum";
        return (
          <div
            key={i}
            {...(it ? { "data-pptx-efeito": NO_PPTX[efeito], "data-pptx-atraso": it.atraso, ...(it.passo > 0 ? { "data-pptx-clique": it.passo } : {}) } : {})}
            className={anima ? `esp-anim ${CLASSE[efeito as Exclude<EfeitoEntrada, "nenhum">]}` : undefined}
            style={{
              display: "flex",
              alignItems: numero ? "center" : "flex-start",
              gap: Math.round(el.tamanho * 0.55),
              padding: `${espaco}px 0`,
              borderTop: el.separador && i > 0 ? `2px solid ${paleta.escuro ? "rgba(255,255,255,.18)" : "rgba(7,27,54,.12)"}` : "none",
              ...(visivel ? {} : { visibility: "hidden" }),
              ...(anima ? { animationDelay: it.passo === 0 ? `calc(var(--atraso-entrada, 0ms) + ${it.atraso}ms)` : `${it.atraso}ms` } : {}),
            }}
          >
            {el.marcador === "nenhum" ? null : (
              <span
                style={{
                  width: larguraMarca,
                  flexShrink: 0,
                  textAlign: numero ? "left" : "center",
                  fontFamily: numero ? paleta.titulo : paleta.corpo,
                  fontSize: numero ? el.tamanho * 1.7 : el.tamanho * (el.marcador === "bolinha" ? 0.6 : 0.95),
                  fontWeight: 900,
                  lineHeight: numero ? 1 : 1.3 / (el.marcador === "bolinha" ? 0.6 : 0.95),
                  color: corMarca,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {el.marcador === "numero" ? i + 1 : MARCA[el.marcador]}
              </span>
            )}
            <span style={{ flex: 1, minWidth: 0, fontSize: el.tamanho, fontWeight: 600, lineHeight: 1.3, color: cor, whiteSpace: "pre-wrap", overflowWrap: "break-word" }}>
              <TextoComMarcas texto={t} marcas={{ pesoNegrito: 800, corDestaque: corMarca }} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Texto do elemento editado no próprio slide: Esc desfaz; clicar fora salva. */
interface EstiloDasMarcas {
  /** Peso das palavras em negrito (num texto já negrito, mais forte ainda). */
  pesoNegrito: number;
  corDestaque: string;
}

function estiloDoTrecho(t: Trecho, m: EstiloDasMarcas): CSSProperties | undefined {
  if (!t.negrito && !t.destaque) return undefined;
  return { ...(t.negrito ? { fontWeight: m.pesoNegrito } : {}), ...(t.destaque ? { color: m.corDestaque } : {}) };
}

/** Texto com **negrito** e ==destaque== em parte das palavras. */
export function TextoComMarcas({ texto, marcas }: { texto: string; marcas: EstiloDasMarcas }) {
  return (
    <>
      {lerTrechos(texto).map((t, i) => {
        const estilo = estiloDoTrecho(t, marcas);
        return estilo ? (
          <span key={i} style={estilo}>
            {t.texto}
          </span>
        ) : (
          t.texto
        );
      })}
    </>
  );
}

/* Editor no próprio slide ------------------------------------------------ */

/** Lê o que está no editor como trechos (spans marcados, <b> do navegador, quebras). */
function lerDoEditor(raiz: Node): Trecho[] {
  const saida: Trecho[] = [];
  const andar = (no: Node, negrito: boolean, destaque: boolean) => {
    if (no.nodeType === Node.TEXT_NODE) {
      saida.push({ texto: (no as Text).data.replace(/\u00a0/g, " "), negrito, destaque });
      return;
    }
    if (!(no instanceof HTMLElement)) {
      no.childNodes.forEach((f) => andar(f, negrito, destaque));
      return;
    }
    if (no.tagName === "BR") {
      if (!no.dataset.fim) saida.push({ texto: "\n" });
      return;
    }
    const bloco = no.tagName === "DIV" || no.tagName === "P";
    if (bloco && saida.length && !saida[saida.length - 1].texto.endsWith("\n")) saida.push({ texto: "\n" });
    const n = negrito || no.dataset.negrito === "1" || no.tagName === "B" || no.tagName === "STRONG";
    const d = destaque || no.dataset.destaque === "1";
    no.childNodes.forEach((f) => andar(f, n, d));
  };
  raiz.childNodes.forEach((f) => andar(f, false, false));
  return saida;
}

const tamanhoDe = (t: Trecho[]) => t.reduce((n, x) => n + [...x.texto].length, 0);

/** Posição (em letras do texto) de um ponto do editor. */
function posicaoNoEditor(raiz: HTMLElement, no: Node, deslocamento: number): number {
  const r = document.createRange();
  r.setStart(raiz, 0);
  r.setEnd(no, deslocamento);
  return tamanhoDe(lerDoEditor(r.cloneContents()));
}

/** Desenha os trechos no editor (spans com a formatação, quebras como texto). */
function pintarEditor(raiz: HTMLElement, trechos: Trecho[], m: EstiloDasMarcas) {
  const nos: Node[] = trechos.map((t) => {
    if (!t.negrito && !t.destaque) return document.createTextNode(t.texto);
    const s = document.createElement("span");
    if (t.negrito) {
      s.dataset.negrito = "1";
      s.style.fontWeight = String(m.pesoNegrito);
    }
    if (t.destaque) {
      s.dataset.destaque = "1";
      s.style.color = m.corDestaque;
    }
    s.textContent = t.texto;
    return s;
  });
  // Quebra no fim: o navegador só mostra a linha nova com algo depois.
  if (!trechos.length || trechos[trechos.length - 1].texto.endsWith("\n")) {
    const br = document.createElement("br");
    br.dataset.fim = "1";
    nos.push(br);
  }
  raiz.replaceChildren(...nos);
}

/** Põe o cursor (ou a seleção) nas posições dadas, em letras do texto. */
function selecionarNoEditor(raiz: HTMLElement, ini: number, fim: number) {
  const textos: Text[] = [];
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) textos.push(n as Text);
  const ponto = (pos: number): [Node, number] => {
    let resta = pos;
    for (const t of textos) {
      const n = [...t.data].length;
      if (resta <= n) return [t, [...t.data].slice(0, resta).join("").length];
      resta -= n;
    }
    return [raiz, raiz.childNodes.length - (raiz.lastChild instanceof HTMLBRElement ? 1 : 0)];
  };
  const r = document.createRange();
  r.setStart(...ponto(ini));
  r.setEnd(...ponto(fim));
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(r);
}

/** A seleção atual no editor, em letras do texto (null se o cursor está fora). */
function selecaoNoEditor(raiz: HTMLElement): { ini: number; fim: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const r = sel.getRangeAt(0);
  if (!raiz.contains(r.startContainer) || !raiz.contains(r.endContainer)) return null;
  return { ini: posicaoNoEditor(raiz, r.startContainer, r.startOffset), fim: posicaoNoEditor(raiz, r.endContainer, r.endOffset) };
}

/** Sem seleção, a marca vale para a palavra do cursor (como no PowerPoint). */
function palavraEm(texto: string, pos: number): { ini: number; fim: number } {
  const letras = [...texto];
  const ehLetra = (c: string | undefined) => !!c && /[\p{L}\p{N}%,.\-]/u.test(c);
  let ini = pos;
  let fim = pos;
  while (ini > 0 && ehLetra(letras[ini - 1])) ini--;
  while (fim < letras.length && ehLetra(letras[fim])) fim++;
  return { ini, fim };
}

function TextoEditavel({ texto, estilo, marcas, onFim }: { texto: string; estilo: CSSProperties; marcas: EstiloDasMarcas; onFim: (t: string | null) => void }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const cancelado = useRef(false);
  const marcasRef = useRef(marcas);
  useEffect(() => {
    marcasRef.current = marcas;
  });

  // Trocar o texto inteiro (marca, colar, Enter) e devolver a seleção.
  const trocar = (fn: (t: Trecho[], ini: number, fim: number) => { trechos: Trecho[]; ini: number; fim: number }) => {
    const raiz = ref.current;
    if (!raiz) return;
    const atual = lerDoEditor(raiz);
    const sel = selecaoNoEditor(raiz) ?? { ini: tamanhoDe(atual), fim: tamanhoDe(atual) };
    const r = fn(atual, Math.min(sel.ini, sel.fim), Math.max(sel.ini, sel.fim));
    pintarEditor(raiz, r.trechos, marcasRef.current);
    selecionarNoEditor(raiz, r.ini, r.fim);
    avisarSelecaoDoTexto();
  };
  const inserir = (novo: string) =>
    trocar((t, ini, fim) => {
      const letras = t.flatMap((x) => [...x.texto].map((c) => ({ ...x, texto: c })));
      // O texto colado pega a formatação de onde entra.
      const base = letras[ini - 1] ?? letras[fim] ?? { texto: "" };
      const meio = [...novo].map((c) => ({ ...base, texto: c }));
      const p = ini + meio.length;
      return { trechos: [...letras.slice(0, ini), ...meio, ...letras.slice(fim)], ini: p, fim: p };
    });
  const alternar = (marca: Marca) =>
    trocar((t, ini, fim) => {
      const alvo = ini === fim ? palavraEm(t.map((x) => x.texto).join(""), ini) : { ini, fim };
      return { trechos: alternarMarca(t, alvo.ini, alvo.fim, marca), ini, fim };
    });
  const ativo = (marca: Marca) => {
    const raiz = ref.current;
    if (!raiz) return false;
    const t = lerDoEditor(raiz);
    const s = selecaoNoEditor(raiz);
    if (!s) return false;
    const alvo = s.ini === s.fim ? palavraEm(t.map((x) => x.texto).join(""), s.ini) : { ini: Math.min(s.ini, s.fim), fim: Math.max(s.ini, s.fim) };
    return temMarca(t, alvo.ini, alvo.fim, marca);
  };
  const controle = useRef({ alternar, ativo });
  useEffect(() => {
    controle.current = { alternar, ativo };
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    pintarEditor(el, lerTrechos(texto), marcasRef.current);
    el.focus();
    const sel = window.getSelection();
    const r = document.createRange();
    r.selectNodeContents(el);
    sel?.removeAllRanges();
    sel?.addRange(r);
    registrarTextoEmEdicao({ alternar: (m) => controle.current.alternar(m), ativo: (m) => controle.current.ativo(m) });
    const aoMudarSelecao = () => avisarSelecaoDoTexto();
    document.addEventListener("selectionchange", aoMudarSelecao);
    return () => {
      document.removeEventListener("selectionchange", aoMudarSelecao);
      registrarTextoEmEdicao(null);
    };
    // Só ao abrir: depois o texto é do navegador até sair.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <p
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label="Texto do slide. Ctrl+B põe em negrito a palavra ou a seleção."
      spellCheck
      style={{ ...estilo, cursor: "text", caretColor: "currentColor" }}
      onPointerDown={(e) => e.stopPropagation()}
      onPaste={(e) => {
        e.preventDefault();
        inserir(e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n"));
      }}
      onDrop={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        e.stopPropagation();
        const ctrl = e.ctrlKey || e.metaKey;
        if (e.key === "Escape") {
          cancelado.current = true;
          ref.current?.blur();
        } else if (e.key === "Enter") {
          e.preventDefault();
          inserir("\n");
        } else if (ctrl && !e.shiftKey && e.key.toLowerCase() === "b") {
          e.preventDefault();
          alternar("negrito");
        } else if (ctrl && e.shiftKey && e.key.toLowerCase() === "h") {
          e.preventDefault();
          alternar("destaque");
        } else if (ctrl && ["i", "u"].includes(e.key.toLowerCase())) {
          // Itálico e sublinhado do navegador não ficam guardados: melhor não aparecerem.
          e.preventDefault();
        }
      }}
      onBlur={() => onFim(cancelado.current || !ref.current ? null : escreverTrechos(lerDoEditor(ref.current)).replace(/\n$/, "").slice(0, 600))}
    />
  );
}

/** Foto do atleta com o enquadramento escolhido no editor; sem foto, as iniciais. */
function Foto({ id, nome, foto, tamanho, raio, paleta, style }: { id: string; nome: string; foto?: string; tamanho?: number; raio: number | string; paleta: PaletaLivre; style?: CSSProperties }) {
  const { enquadramentos } = useContext(ContextoSlide);
  const q = enquadramentos?.[id] ?? ENQUADRAMENTO_PADRAO;
  return (
    <div style={{ position: "relative", overflow: "hidden", borderRadius: raio, background: paleta.semFoto, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: paleta.titulo, fontWeight: 800, fontSize: (tamanho ?? 200) * 0.34, flexShrink: 0, ...(tamanho ? { width: tamanho, height: tamanho } : {}), ...style }}>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `${q.x}% ${q.y}%`, transform: q.zoom !== 1 ? `scale(${q.zoom})` : undefined, transformOrigin: `${q.x}% ${q.y}%` }} />
      ) : (
        iniciais(nome)
      )}
    </div>
  );
}

function Atleta({ el, atleta, fotos, paleta }: { el: Extract<ElementoResolvido, { tipo: "atleta" }>; atleta: { id: string; nome: string; equipe: "corrida" | "bicicleta" | null; valor: string | null }; fotos: Record<string, string>; paleta: PaletaLivre }) {
  const linhas = [atleta.valor, el.legenda.trim() || null].filter(Boolean).length;
  const nome = nomeCurto(atleta.nome, 22);
  const equipe = atleta.equipe ? modalidadeLabel[atleta.equipe] : null;
  if (el.visual === "circulo") {
    const fonteNome = Math.round(Math.max(22, Math.min(72, el.l * 0.1)));
    const fonteValor = Math.round(fonteNome * 0.72);
    const textos = fonteNome * 1.15 + (equipe ? fonteValor * 0.9 : 0) + linhas * fonteValor * 1.3 + 24;
    const d = Math.max(60, Math.min(el.l, el.a - textos));
    return (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: paleta.corpo }}>
        <Foto id={atleta.id} nome={atleta.nome} foto={fotos[atleta.id]} tamanho={d} raio="50%" paleta={paleta} style={{ boxShadow: `0 0 0 ${Math.round(d * 0.035)}px ${paleta.destaque}` }} />
        <Linha minimo={0.6} style={{ marginTop: 20, fontFamily: paleta.titulo, fontSize: fonteNome, fontWeight: paleta.pesoTitulo, lineHeight: 1.05, textTransform: "uppercase", color: paleta.texto }}>{nome}</Linha>
        {equipe ? <div style={{ marginTop: 4, fontSize: fonteValor * 0.72, fontWeight: 600, color: paleta.suave }}>{equipe}</div> : null}
        {atleta.valor ? <div style={{ marginTop: 6, fontFamily: paleta.titulo, fontSize: fonteValor, fontWeight: 800, color: paleta.acento }}>{atleta.valor}</div> : null}
        {el.legenda.trim() ? <div style={{ marginTop: 4, fontSize: fonteValor * 0.72, fontWeight: 600, color: paleta.suave }}>{el.legenda}</div> : null}
      </div>
    );
  }
  const fonteNome = Math.round(Math.max(20, Math.min(64, el.l * 0.095)));
  const fonteValor = Math.round(fonteNome * 0.68);
  const rodape = fonteNome * 1.1 + (equipe ? fonteValor * 0.95 : 0) + linhas * fonteValor * 1.25 + 44;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", borderRadius: 24, overflow: "hidden", background: paleta.cartao, boxShadow: paleta.sombra, fontFamily: paleta.corpo }}>
      <Foto id={atleta.id} nome={atleta.nome} foto={fotos[atleta.id]} raio={0} paleta={paleta} style={{ width: "100%", flex: 1, minHeight: Math.max(40, el.a - rodape), fontSize: el.l * 0.3 }} />
      <div style={{ padding: "18px 22px 22px", borderTop: `6px solid ${paleta.destaque}` }}>
        <Linha minimo={0.6} style={{ fontFamily: paleta.titulo, fontSize: fonteNome, fontWeight: paleta.pesoTitulo, lineHeight: 1.05, textTransform: "uppercase", color: paleta.texto }}>{nome}</Linha>
        {equipe ? <div style={{ marginTop: 4, fontSize: fonteValor * 0.8, fontWeight: 600, color: paleta.suave }}>{equipe}</div> : null}
        {atleta.valor ? <div style={{ marginTop: 6, fontFamily: paleta.titulo, fontSize: fonteValor, fontWeight: 800, color: paleta.acento }}>{atleta.valor}</div> : null}
        {el.legenda.trim() ? <div style={{ marginTop: 2, fontSize: fonteValor * 0.8, fontWeight: 600, color: paleta.suave }}>{el.legenda}</div> : null}
      </div>
    </div>
  );
}

function Numero({ l, a, valor, rotulo, cor, corPropria, paleta }: { l: number; a: number; valor: string; rotulo: string; cor: string; corPropria: boolean; paleta: PaletaLivre }) {
  // O número ocupa a caixa: limitado pela altura e pela largura (≈ 0,5 em por algarismo na condensada).
  const fonteRotulo = Math.round(Math.max(18, Math.min(44, a * 0.13)));
  const fonte = Math.round(Math.max(24, Math.min(a - fonteRotulo * 1.6, l / Math.max(1.5, valor.length * 0.52))));
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", fontFamily: paleta.corpo }}>
      <div style={{ fontFamily: paleta.titulo, fontSize: fonte, fontWeight: 900, lineHeight: 0.9, color: cor, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{valor}</div>
      <div style={{ marginTop: Math.round(fonteRotulo * 0.5), fontSize: fonteRotulo, fontWeight: 600, lineHeight: 1.2, color: corPropria ? cor : paleta.suave, opacity: corPropria ? 0.85 : 1 }}>{rotulo}</div>
    </div>
  );
}

function Ranking({
  el,
  titulo,
  linhas,
  fotos,
  paleta,
  editor,
}: {
  el: Extract<ElementoResolvido, { tipo: "ranking" }>;
  titulo: string;
  linhas: { id: string; nome: string; posicao: number; valor: string }[];
  fotos: Record<string, string>;
  paleta: PaletaLivre;
  editor: boolean;
}) {
  const cabecalho = Math.round(Math.max(20, Math.min(34, el.a * 0.05)));
  const espaco = 10;
  const n = Math.max(1, el.quantos);
  const linha = Math.max(32, (el.a - cabecalho * 1.8 - espaco * (n - 1)) / n);
  const fonte = Math.round(Math.max(16, Math.min(48, linha * 0.4)));
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: espaco, fontFamily: paleta.corpo }}>
      <div style={{ height: cabecalho * 1.8 - espaco, display: "flex", alignItems: "center", gap: 12, fontSize: cabecalho, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: paleta.acento }}>
        <span style={{ width: 36, height: 6, borderRadius: 3, background: paleta.destaque, flexShrink: 0 }} />
        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titulo}</span>
      </div>
      {linhas.length === 0 ? (
        <div style={{ fontSize: fonte, color: paleta.suave }}>{editor ? "Ninguém pontuou neste período ainda." : ""}</div>
      ) : (
        linhas.map((l) => (
          <div key={l.id} style={{ height: linha, display: "flex", alignItems: "center", gap: Math.round(linha * 0.16), padding: `0 ${Math.round(linha * 0.22)}px`, borderRadius: 16, background: paleta.cartao, boxShadow: paleta.sombra }}>
            <span style={{ width: fonte * 1.25, flexShrink: 0, fontFamily: paleta.titulo, fontSize: fonte * 1.1, fontWeight: 900, color: paleta.acento, fontVariantNumeric: "tabular-nums" }}>{l.posicao}º</span>
            {el.fotos ? <Foto id={l.id} nome={l.nome} foto={fotos[l.id]} tamanho={Math.round(linha * 0.7)} raio="50%" paleta={paleta} /> : null}
            <div style={{ flex: 1, minWidth: 0 }}>
              <Linha minimo={0.6} style={{ fontSize: fonte, fontWeight: 600, color: paleta.texto }}>{nomeCurto(l.nome, 20)}</Linha>
            </div>
            <ValorComUnidade valor={l.valor} fonte={fonte} paleta={paleta} />
          </div>
        ))
      )}
    </div>
  );
}

/** "51 treinos": o número em destaque e a unidade menor, para sobrar espaço ao nome. */
function ValorComUnidade({ valor, fonte, paleta }: { valor: string; fonte: number; paleta: PaletaLivre }) {
  const i = valor.indexOf(" ");
  const numero = i < 0 ? valor : valor.slice(0, i);
  const unidade = i < 0 ? "" : valor.slice(i + 1);
  return (
    <span style={{ flexShrink: 0, display: "flex", alignItems: "baseline", gap: Math.round(fonte * 0.2), whiteSpace: "nowrap" }}>
      <span style={{ fontFamily: paleta.titulo, fontSize: fonte * 1.05, fontWeight: 800, color: paleta.texto, fontVariantNumeric: "tabular-nums" }}>{numero}</span>
      {unidade ? <span style={{ fontSize: fonte * 0.55, fontWeight: 600, color: paleta.suave }}>{unidade}</span> : null}
    </span>
  );
}

/** Verde e vermelho da variação, legíveis no fundo claro e no escuro. */
const corDaVariacao = (tom: "sobe" | "desce" | "igual", paleta: PaletaLivre) =>
  tom === "sobe" ? (paleta.escuro ? "#8ee0a6" : "#1f8a4c") : tom === "desce" ? (paleta.escuro ? "#ff9b9b" : "#c93636") : paleta.suave;

/** Análise da tela de Análises: barras (ou colunas, para meses) ou tabela, com os números do dia. */
function Analise({ el, a, paleta, editor }: { el: Extract<ElementoResolvido, { tipo: "analise" }>; a: AnaliseNoSlide; paleta: PaletaLivre; editor: boolean }) {
  const fonteTitulo = Math.round(Math.max(26, Math.min(72, el.a * 0.075, el.l * 0.065)));
  const fonteSub = Math.round(Math.max(16, fonteTitulo * 0.46));
  const cabecalho = el.mostrarTitulo ? Math.round(fonteTitulo * 1.1 + fonteSub * 1.5 + 24) : 0;
  const rodape = a.restantes > 0 ? 34 : 0;
  const corpo = Math.max(60, el.a - cabecalho - rodape);
  const titulo = el.titulo.trim() || el.nome || a.titulo;
  const barra = el.cor ?? (paleta.escuro ? paleta.destaque : paleta.acento);
  const max = Math.max(0, ...a.linhas.map((l) => l.valor ?? 0)) || 1;
  const vazio = a.erro ? (editor ? a.erro : "") : a.linhas.length === 0 ? "Sem números neste período." : null;

  let conteudo: ReactNode;
  if (vazio !== null) {
    conteudo = <div style={{ height: corpo, display: "flex", alignItems: "center", justifyContent: "center", fontSize: Math.max(20, fonteSub), fontWeight: 600, color: paleta.suave, textAlign: "center" }}>{vazio}</div>;
  } else if (el.visual === "tabela") {
    const colunas = a.colunas ?? [a.rotuloValor, ...(a.comparando ? ["Variação"] : [])];
    const n = a.linhas.length + 1;
    // Poucas linhas não viram faixas enormes: altura limitada, a tabela fica no topo.
    const alturaLinha = Math.max(28, Math.min(96, corpo / n));
    const primeira = Math.max(180, Math.min(el.l * 0.36, 520));
    const larguraCol = (el.l - primeira) / Math.max(1, a.colunas ? colunas.length + 1 : colunas.length);
    const fonte = Math.round(Math.max(13, Math.min(34, alturaLinha * 0.42, larguraCol * 0.3)));
    const celula = (t: string, forte = false, cor?: string) => (
      <div style={{ flex: 1, minWidth: 0, textAlign: "right", paddingRight: Math.round(fonte * 0.5), fontSize: fonte, fontWeight: forte ? 800 : 500, color: cor ?? paleta.texto, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t}</div>
    );
    conteudo = (
      <div style={{ height: corpo, display: "flex", flexDirection: "column" }}>
        <div style={{ height: alturaLinha, display: "flex", alignItems: "center", borderBottom: `3px solid ${barra}` }}>
          <div style={{ width: primeira, flexShrink: 0 }} />
          {colunas.map((c) => (
            <div key={c} style={{ flex: 1, minWidth: 0, textAlign: "right", paddingRight: Math.round(fonte * 0.5), fontSize: fonte * 0.78, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: paleta.suave, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {c}
            </div>
          ))}
          {a.colunas ? <div style={{ flex: 1, minWidth: 0, textAlign: "right", paddingRight: Math.round(fonte * 0.5), fontSize: fonte * 0.78, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: paleta.suave }}>Total</div> : null}
        </div>
        {a.linhas.map((l, i) => (
          <div key={`${l.rotulo}-${i}`} style={{ height: alturaLinha, display: "flex", alignItems: "center", background: i % 2 === 0 ? paleta.cartao : "transparent", borderRadius: 10 }}>
            <div style={{ width: primeira, flexShrink: 0, paddingLeft: Math.round(fonte * 0.5), paddingRight: 12 }}>
              <Linha minimo={0.7} style={{ fontSize: fonte, fontWeight: 600, color: paleta.texto }}>{l.rotulo}</Linha>
            </div>
            {a.colunas ? l.celulas?.map((c, j) => <div key={j} style={{ flex: 1, minWidth: 0, display: "flex" }}>{celula(c)}</div>) : null}
            {celula(l.texto, true)}
            {a.comparando && !a.colunas ? celula(l.variacao ? `${l.variacao.texto}${l.variacao.pct ? ` (${l.variacao.pct})` : ""}` : "—", true, l.variacao ? corDaVariacao(l.variacao.tom, paleta) : paleta.suave) : null}
          </div>
        ))}
      </div>
    );
  } else if (a.temporal && a.linhas.length > 1) {
    // Meses e dias da semana: colunas verticais, na ordem do tempo.
    const n = a.linhas.length;
    const larguraCol = el.l / n;
    const fonte = Math.round(Math.max(13, Math.min(30, larguraCol * 0.3)));
    const alturaMax = corpo - fonte * 3.2;
    conteudo = (
      <div style={{ height: corpo, display: "flex", alignItems: "flex-end" }}>
        {a.linhas.map((l, i) => {
          const h = Math.max(4, ((l.valor ?? 0) / max) * alturaMax);
          return (
            <div key={`${l.rotulo}-${i}`} style={{ width: larguraCol, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
              <div style={{ fontSize: fonte, fontWeight: 800, color: paleta.texto, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", marginBottom: 6 }}>{l.valor == null ? "—" : l.texto.replace(/ km$/, "")}</div>
              <div style={{ width: "62%", height: h, background: barra, borderRadius: `${Math.min(10, larguraCol * 0.12)}px ${Math.min(10, larguraCol * 0.12)}px 0 0` }} />
              <div style={{ marginTop: 8, width: "100%", textAlign: "center", fontSize: fonte * 0.85, fontWeight: 600, color: paleta.suave, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l.rotulo}</div>
            </div>
          );
        })}
      </div>
    );
  } else {
    // Barras deitadas: rótulo, barra proporcional e o valor.
    const n = Math.max(1, a.linhas.length);
    const espaco = 8;
    const alturaLinha = Math.max(24, Math.min(110, (corpo - espaco * (n - 1)) / n));
    const fonte = Math.round(Math.max(14, Math.min(40, alturaLinha * 0.42)));
    const rotulo = Math.max(160, Math.min(el.l * 0.32, 480));
    // A coluna do valor cabe o texto mais longo ("19 atletas (29%)", "1.234,5 km +12%"); o número vai
    // em destaque e o resto (unidade, percentual) menor. Se ainda não couber, a linha encolhe.
    const partes = (t: string) => {
      const m = t.match(/^(\S+)(\s.*)$/);
      return m ? { numero: m[1], resto: m[2] } : { numero: t, resto: "" };
    };
    const largura = (l: (typeof a.linhas)[number]) => {
      const p = partes(l.texto);
      const variacao = a.comparando && l.variacao ? (l.variacao.pct ?? l.variacao.texto).length * 0.7 + 1 : 0;
      return (p.numero.length * 1.1 + p.resto.length * 0.75 + variacao) * fonte * 0.56;
    };
    const valor = Math.round(Math.min(el.l * 0.38, Math.max(110, ...a.linhas.map(largura)) + 12));
    conteudo = (
      <div style={{ height: corpo, display: "flex", flexDirection: "column", gap: espaco }}>
        {a.linhas.map((l, i) => (
          <div key={`${l.rotulo}-${i}`} style={{ height: alturaLinha, display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: rotulo, flexShrink: 0 }}>
              <Linha minimo={0.65} style={{ fontSize: fonte, fontWeight: 600, color: paleta.texto, textAlign: "right" }}>{l.rotulo}</Linha>
            </div>
            <div style={{ flex: 1, height: Math.round(alturaLinha * 0.62), display: "flex", alignItems: "center" }}>
              {/* Zero não tem barra (antes aparecia um tracinho, parecendo um valor pequeno). */}
              {(l.valor ?? 0) > 0 ? <div style={{ width: `${Math.max(1, ((l.valor ?? 0) / max) * 100)}%`, height: "100%", background: barra, borderRadius: Math.round(alturaLinha * 0.16) }} /> : null}
            </div>
            <div style={{ width: valor, flexShrink: 0, minWidth: 0 }}>
              {/* Tamanhos em em: a linha inteira encolhe junto se não couber. */}
              <Linha minimo={0.6} style={{ fontSize: Math.round(fonte * 1.1), whiteSpace: "nowrap" }}>
                <span style={{ fontFamily: paleta.titulo, fontWeight: 800, color: paleta.texto, fontVariantNumeric: "tabular-nums" }}>{partes(l.texto).numero}</span>
                {partes(l.texto).resto ? <span style={{ fontSize: "0.68em", fontWeight: 600, color: paleta.suave }}>{partes(l.texto).resto}</span> : null}
                {a.comparando && l.variacao ? <span style={{ marginLeft: "0.4em", fontSize: "0.64em", fontWeight: 700, color: corDaVariacao(l.variacao.tom, paleta) }}>{l.variacao.pct ?? l.variacao.texto}</span> : null}
              </Linha>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", fontFamily: paleta.corpo }}>
      {el.mostrarTitulo ? (
        <div style={{ height: cabecalho, flexShrink: 0 }}>
          <Linha minimo={0.6} style={{ fontFamily: paleta.titulo, fontSize: fonteTitulo, fontWeight: paleta.pesoTitulo, lineHeight: 1.05, color: paleta.texto }}>{titulo}</Linha>
          <Linha minimo={0.7} style={{ marginTop: 6, fontSize: fonteSub, fontWeight: 600, color: paleta.suave }}>{a.subtitulo}</Linha>
        </div>
      ) : null}
      {conteudo}
      {a.restantes > 0 ? <div style={{ height: rodape, display: "flex", alignItems: "flex-end", fontSize: 20, fontWeight: 600, color: paleta.suave }}>+ {a.restantes} {a.restantes === 1 ? "outro" : "outros"}</div> : null}
    </div>
  );
}

/** Quantas colunas deixam cada foto maior dentro da caixa. */
export function gradeDeFotos(n: number, l: number, a: number, alturaNome: number) {
  let melhor = { colunas: 1, lado: 0 };
  for (let c = 1; c <= n; c++) {
    const linhas = Math.ceil(n / c);
    const lado = Math.min(l / c, a / linhas - alturaNome) * 0.86;
    if (lado > melhor.lado) melhor = { colunas: c, lado };
  }
  return { colunas: melhor.colunas, lado: Math.max(24, Math.floor(melhor.lado)) };
}

function GrupoDeFotos({ l, a, pessoas, nomes, circulo, fotos, paleta }: { l: number; a: number; pessoas: { id: string; nome: string }[]; nomes: boolean; circulo: boolean; fotos: Record<string, string>; paleta: PaletaLivre }) {
  const prov = gradeDeFotos(pessoas.length, l, a, 0);
  const fonte = nomes ? Math.round(Math.max(16, Math.min(40, prov.lado * 0.14))) : 0;
  const { colunas, lado } = gradeDeFotos(pessoas.length, l, a, nomes ? fonte * 1.6 : 0);
  return (
    <div style={{ width: "100%", height: "100%", display: "grid", gridTemplateColumns: `repeat(${colunas}, 1fr)`, alignContent: "center", justifyItems: "center", rowGap: Math.round(lado * 0.1), fontFamily: paleta.corpo }}>
      {pessoas.map((p) => (
        <div key={p.id} style={{ width: lado, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <Foto id={p.id} nome={p.nome} foto={fotos[p.id]} tamanho={lado} raio={circulo ? "50%" : Math.round(lado * 0.1)} paleta={paleta} />
          {nomes ? <div style={{ marginTop: Math.round(fonte * 0.4), maxWidth: lado * 1.1, fontSize: fonte, fontWeight: 700, color: paleta.texto, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{nomeCurto(p.nome, 16)}</div> : null}
        </div>
      ))}
    </div>
  );
}

/** Camada escura sobre a imagem de fundo (quando pedida). */
export function FundoDeImagem({ src, escurecer }: { src?: string; escurecer: boolean }): ReactNode {
  return (
    <>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" data-pptx-fundo="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      ) : null}
      {escurecer ? <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(7,27,54,.35), rgba(7,27,54,.6))" }} /> : null}
    </>
  );
}
