"use client";

import { createContext, useContext, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { iniciais } from "@/lib/fotoRegras";
import { modalidadeLabel } from "@/lib/labels";
import { ENQUADRAMENTO_PADRAO, fundoEscuro } from "@/lib/reuniaoResultados";
import { TAMANHO_BASE, escalaDoConteudo, type EfeitoEntrada, type ElementoResolvido } from "@/lib/slidePersonalizado";
import type { AnaliseNoSlide } from "@/lib/analises/noSlide";
import { ContextoSlide, Linha, nomeCurto, type EfeitoPptx } from "@/components/reuniao/slideComum";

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
            {TAMANHO_BASE[el.tipo] || el.tipo === "texto" || el.tipo === "lista" ? (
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
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {el.fundo ? <div data-pptx-forma="retangulo" style={{ position: "absolute", inset: 0, background: el.fundo, borderRadius: 18 }} /> : null}
      <div style={{ position: "absolute", inset: 0, padding: pad, display: "flex", flexDirection: "column", justifyContent: el.vertical === "meio" ? "center" : el.vertical === "base" ? "flex-end" : "flex-start" }}>
        {editando ? <TextoEditavel texto={el.texto} estilo={estilo} onFim={(t) => edicao!.aoEditarTexto(el.id, t)} /> : <p style={estilo}>{el.texto || (edicao?.editor ? " " : "")}</p>}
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
            <span style={{ flex: 1, minWidth: 0, fontSize: el.tamanho, fontWeight: 600, lineHeight: 1.3, color: cor, whiteSpace: "pre-wrap", overflowWrap: "break-word" }}>{t}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Texto do elemento editado no próprio slide: Esc desfaz; clicar fora salva. */
function TextoEditavel({ texto, estilo, onFim }: { texto: string; estilo: CSSProperties; onFim: (t: string | null) => void }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const cancelado = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    const r = document.createRange();
    r.selectNodeContents(el);
    sel?.removeAllRanges();
    sel?.addRange(r);
  }, []);
  return (
    <p
      ref={ref}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label="Texto do slide"
      spellCheck
      style={{ ...estilo, cursor: "text", caretColor: "currentColor" }}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          cancelado.current = true;
          ref.current?.blur();
        }
      }}
      onBlur={() => onFim(cancelado.current ? null : (ref.current?.innerText ?? "").replace(/\n$/, "").slice(0, 600))}
    >
      {texto}
    </p>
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
