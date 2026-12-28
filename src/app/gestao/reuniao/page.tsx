"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { collection, doc, getDoc, getDocs, onSnapshot, serverTimestamp, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import { ArrowDown, ArrowUp, RotateCcw, LayoutGrid, Square, Table2, Wand2, ImagePlus, BringToFront, ClipboardPaste, CopyPlus, Layers, Scissors, SendToBack, Sparkles, AlertTriangle, CalendarRange, FilePlus2, Redo2, Undo2, Check, CheckCircle2, ChevronLeft, ChevronRight, CloudOff, Download, Eye, EyeOff, Info, Loader2, Lock, LockOpen, MonitorPlay, NotebookPen, PaintBucket, PanelRight, Play, Plus, Presentation, Save, Copy, Send, Star, Trash2, Type, UserMinus, UserPlus, X } from "lucide-react";
import { useMediaQuery, TELA_BAIXA } from "@/lib/layout/useMediaQuery";
import { usePedirMenuRecolhido } from "@/lib/layout/menuRecolhido";
import { db } from "@/lib/firebase";
import { useActiveSession } from "@/lib/session/SessionProvider";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { Modal } from "@/components/ui/Modal";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { TextField } from "@/components/ui/TextField";
import { NotAuthorized } from "@/components/ui/NotAuthorized";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { ConfirmActionModal } from "@/components/ui/ConfirmActionModal";
import { SlideReuniao } from "@/components/reuniao/SlidesReuniao";
import { Apresentador, SlideAjustado, SlideEscalado, gerarPdfDosSlides, type AcaoDoSlide } from "@/components/reuniao/Apresentador";
import { EditorDoSlide, GaleriaDeSlides, useAcoesDoRoteiro } from "@/components/reuniao/EditorRoteiro";
import { NumerosDasRetrospectivas } from "@/components/reuniao/numerosDaRetro";
import { BotaoDaFaixa, FaixaDeOpcoes, GrupoDaFaixa, SeparadorDaFaixa } from "@/components/reuniao/FaixaDeOpcoes";
import { GradeDeSlides, PainelDeSlides, QuemEsta, type SecaoDoPainel } from "@/components/reuniao/PainelDeSlides";
import { ehOrdemNatural, moverNaLista, secoesNaOrdem, trechosDaOrdem } from "@/lib/ordemDosSlides";
import { useSorteio } from "@/components/reuniao/useSorteio";
import { gruposDoSorteio, participantesDoSorteio, proximaRodada, resumoDoSorteio, validarConfigSorteio } from "@/lib/sorteio";
import { useEnquetes } from "@/components/reuniao/useEnquetes";
import { DURACAO_ENQUETE_MS, pesquisaDaEnquete } from "@/lib/enquete";
import { TemaNaFaixa } from "@/components/reuniao/TemaApresentacao";
import { NoticiaModal } from "@/app/gestao/noticias/NoticiaModal";
import { AvatarAtleta } from "@/components/atletas/AvatarAtleta";
import { idDoAtleta, separarPorModalidade } from "@/lib/modalidade";
import { diaDoFechamento, lancamentosAte, mensaisAte, mudancasDesde, quandoFechou, textoDasMudancas } from "@/lib/numerosFechados";
import { temPermissao } from "@/lib/permissoes";
import { carregarTodosLancamentos, invalidarLancamentos } from "@/lib/lancamentosCache";
import { useRegrasDeTreino } from "@/lib/useRegrasDeTreino";
import { useDiasTreino } from "@/lib/useDiasTreino";
import { calcularPremio, detalhesDosAtletas, type ResultadoPremio } from "@/lib/premiacaoPersonalizada";
import { useFotosAtletas } from "@/lib/fotos";
import { useQrDataUrl } from "@/lib/useQrDataUrl";
import { itensCarregados, useRetrospectivasGuardadas } from "@/lib/retrospectivaFotos";
import { useVideosLocaisQueFaltam } from "@/lib/videosLocais";
import { buscaCombina } from "@/lib/semelhancaNome";
import { horarioDoEvento } from "@/lib/eventos";
import { formatShortDate, plural } from "@/lib/format";
import { modalidadeLabel } from "@/lib/labels";
import { hojeBrasil, normalizarCalendario, ordenarTrimestres, trimestreVigente, type CalendarioPremiacaoDoc } from "@/lib/calendarioPremiacao";
import { apagarReuniao, buscarReuniao, iaDasIdeiasLigada, pedirIdeiasDaIA, listarReunioes, ReuniaoAlteradaError, salvarReuniao, sincronizarReuniao, type ConflitoDeEdicao, type PresencaNaReuniao, useImagensReuniao, usePresentesNaReuniao, useQrPresenca } from "@/lib/reuniaoCliente";
import { mesclarReuniao } from "@/lib/mesclarReuniao";
import { useLogosEventos } from "@/lib/logosEventos";
import { listarDesafios } from "@/lib/desafiosCliente";
import { agruparPorAtleta, participacaoNoDesafio, type DesafioDoc } from "@/lib/desafios";
import { calcularSequencia } from "@/lib/conquistas";
import { consolidarAtividades } from "@/lib/activityConsolidation";
import {
  agendaDoAno,
  aniversariantesDoPeriodo,
  completarSecoes,
  destaquesDoPeriodo,
  periodoDoAnoAte,
  membroAtivoDaEquipe,
  montarRoteiro,
  periodoAnterior,
  periodoDoAno,
  trechoEquivalente,
  novosAtletas,
  periodosDeApuracao,
  regrasParaSlide,
  resultadosDaEquipe,
  verificarAntesDeApresentar,
  resumoParaAtletas,
  temaDaReuniao,
  nomeDaSecao,
  duplicarReuniao,
  FATOR_VELOCIDADE,
  passosDoSlide,
  pessoasNosSlides,
  ENQUADRAMENTO_PADRAO,
  chaveLogoEvento,
  TEXTOS_PADRAO,
  textoPadrao,
  type ChaveTexto,
  type PessoaNoSlide,
  type ReuniaoResultadosDoc,
  imagensDoLivre,
  imagensDasCamadas,
  passosProprios,
  MAX_OCULTOS,
  textosTrocadosValidos,
  posicoesValidas,
  type CamadaDoSlide,
  type SlideLivre,
  type SlideDef,
  opcoesDaRetrospectiva,
} from "@/lib/reuniaoResultados";
import { AssistenteNovaReuniao } from "@/components/reuniao/AssistenteNovaReuniao";
import { MenuDeContexto, type ItemDoMenu, type MenuAberto } from "@/components/reuniao/MenuDeContexto";
import { caminhoDe, cursorNoPonto, escreverNoTexto, textoNoPonto, textosDentro } from "@/lib/textoNoSlide";
import { CamadaDeEdicao, colarNoSlide, EscolherAnalise, EscolherPartes, OrdemDasAnimacoes, PainelDeSelecao, ParteSelecionada, PropriedadesDoElemento, noDaParte, parteNoPonto, raizDoSlide, useAcoesDosElementos, useAtalhosDoPersonalizado } from "@/components/reuniao/EditorPersonalizado";
import { PainelDeIdeias } from "@/components/reuniao/IdeiasDeDesign";
import { EditorDeTabela } from "@/components/reuniao/EditorDeTabela";
import { InserirVideo } from "@/components/reuniao/InserirVideo";
import { ideiaDaProposta, ideiasDeDesign, problemasDeDesign, type Ideia } from "@/lib/ideiasDeDesign";
import { AbaAnimacoes, AbaDaParte, BarraDaParte, BarraFlutuante, AbaFormatar, AbaInserir, GrupoFonte, GrupoOrganizar, GrupoTamanhoDaParte } from "@/components/reuniao/FaixaDoElemento";
import { ContextoEdicaoLivre } from "@/components/reuniao/SlidePersonalizado";
import { atletasDosElementos, limitarCaixa, novoElemento, usaNumerosDoAno, validarOrdem, type ElementoSlide } from "@/lib/slidePersonalizado";
import type { DadosDaTabela } from "@/lib/tabelaNoSlide";
import { TabelaDoPrint } from "@/components/reuniao/TabelaDoPrint";
import { analiseParaSlide, type AnaliseNoSlide } from "@/lib/analises/noSlide";
import { GaleriaDeApresentacoes } from "@/components/reuniao/GaleriaDeApresentacoes";
import { CopiaDeSeguranca, EnquadrarFoto, ForaDaApresentacao, NumerosDaReuniao, PessoasDaSecao } from "@/components/reuniao/AjustesDaReuniao";
import type { AtletaDoc, EventoDoc, HistoricoMensalDoc, HistoricoPontoDoc, RegraPontuacaoDoc } from "@/lib/types";

type Rascunho = Omit<ReuniaoResultadosDoc, "id"> & { id?: string };

/** Tudo que os slides usam, carregado uma vez. */
/** Cor fixa de cada pessoa na edição ao mesmo tempo (pelo uid). */
const CORES_PESSOAS = ["#0b72b9", "#d9480f", "#2b8a3e", "#9c36b5", "#c2255c", "#087f8c"];
function corDaPessoa(uid: string) {
  let h = 0;
  for (const c of uid) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES_PESSOAS[h % CORES_PESSOAS.length];
}

function useDadosReuniao() {
  const [atletas, setAtletas] = useState<AtletaDoc[] | null>(null);
  const [lancamentos, setLancamentos] = useState<HistoricoPontoDoc[] | null>(null);
  const [mensais, setMensais] = useState<HistoricoMensalDoc[] | null>(null);
  const [regras, setRegras] = useState<RegraPontuacaoDoc[] | null>(null);
  const [eventos, setEventos] = useState<EventoDoc[] | null>(null);
  const [calendario, setCalendario] = useState<CalendarioPremiacaoDoc | null>(null);
  const [erro, setErro] = useState(false);
  const regrasTreino = useRegrasDeTreino();

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "atletas"),
      (snap) => setAtletas(snap.docs.map((d) => ({ ...(d.data() as AtletaDoc), id: d.id }))),
      () => setErro(true),
    );
    carregarTodosLancamentos().then(setLancamentos, () => setErro(true));
    getDocs(collection(db, "historico_mensal")).then((s) => setMensais(s.docs.map((d) => ({ ...(d.data() as HistoricoMensalDoc), id: d.id }))), () => setMensais([]));
    getDocs(collection(db, "regras_pontuacao")).then((s) => setRegras(s.docs.map((d) => ({ ...(d.data() as RegraPontuacaoDoc), id: d.id }))), () => setRegras([]));
    getDocs(collection(db, "agenda_eventos")).then((s) => setEventos(s.docs.map((d) => ({ ...(d.data() as EventoDoc), id: d.id }))), () => setEventos([]));
    getDoc(doc(db, "configuracoes", "calendario_premiacao")).then(
      (s) => setCalendario(normalizarCalendario(s.data() as Partial<CalendarioPremiacaoDoc> | undefined)),
      () => setCalendario(normalizarCalendario(undefined)),
    );
    return unsub;
  }, []);

  /** Relê lançamentos e resumos mensais do servidor (para fechar os números com tudo em dia). */
  const recarregar = useCallback(async () => {
    invalidarLancamentos();
    const [l, m] = await Promise.all([carregarTodosLancamentos(), getDocs(collection(db, "historico_mensal"))]);
    setLancamentos(l);
    setMensais(m.docs.map((d) => ({ ...(d.data() as HistoricoMensalDoc), id: d.id })));
  }, []);

  const pronto = !!(atletas && lancamentos && mensais && regras && eventos && calendario && regrasTreino);
  return { atletas, lancamentos, mensais, regras, eventos, calendario, regrasTreino, pronto, erro, recarregar };
}

/**
 * Período padrão: o último trimestre encerrado (é o que a reunião de resultados
 * apresenta); sem nenhum encerrado, o que está valendo; sem calendário, os 3 meses anteriores.
 */
function periodoPadrao(cal: CalendarioPremiacaoDoc, hoje: string) {
  const ordenados = ordenarTrimestres(cal.trimestres);
  const t = ordenados.filter((x) => x.fim < hoje).at(-1) ?? trimestreVigente(cal, hoje) ?? ordenados.filter((x) => x.inicio <= hoje).at(-1);
  if (t) return { nome: t.nome, inicio: t.inicio, fim: t.fim };
  const d = new Date(`${hoje}T12:00:00`);
  const ini = new Date(d.getFullYear(), d.getMonth() - 3, 1);
  const fim = new Date(d.getFullYear(), d.getMonth(), 0);
  const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  return { nome: "Últimos 3 meses", inicio: iso(ini), fim: iso(fim) };
}

/** Reunião da agenda mais adequada: a de hoje ou a próxima; senão, a última. */
function reuniaoDaAgenda(eventos: EventoDoc[], hoje: string) {
  const reunioes = eventos.filter((e) => e.tipo === "reuniao").sort((a, b) => a.data.localeCompare(b.data));
  return reunioes.find((e) => e.data >= hoje) ?? reunioes.at(-1) ?? null;
}

function slug(texto: string) {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Revisão de "Novos atletas": quem entrou no período e ajustes manuais. */
function EditorNovos({
  atletas,
  novos,
  rascunho,
  onChange,
}: {
  atletas: AtletaDoc[];
  novos: AtletaDoc[];
  rascunho: Rascunho;
  onChange: (campos: Partial<Rascunho>) => void;
}) {
  const [busca, setBusca] = useState("");
  const fotos = useFotosAtletas(novos);
  const ids = new Set(novos.map((a) => a.id));
  const candidatos = busca.trim()
    ? atletas
        .filter((a) => (a.equipe === "corrida" || a.equipe === "bicicleta") && a.visivelNasListas !== false && !ids.has(a.id) && buscaCombina(busca, a.nome))
        .slice(0, 6)
    : [];

  function tirar(id: string) {
    onChange({ novosIncluir: rascunho.novosIncluir.filter((x) => x !== id), novosExcluir: [...new Set([...rascunho.novosExcluir, id])] });
  }
  function incluir(id: string) {
    onChange({ novosExcluir: rascunho.novosExcluir.filter((x) => x !== id), novosIncluir: [...new Set([...rascunho.novosIncluir, id])] });
    setBusca("");
  }

  return (
    <div className="flex flex-col gap-3">
      {novos.length === 0 ? (
        <p className="rounded-[var(--radius)] bg-bg-inset p-3 text-sm text-text-light">
          Ninguém entrou nas equipes no período. Se houver, adicione abaixo; sem ninguém, a seção não aparece.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {novos.map((a) => (
            <li key={a.id} className="flex min-h-11 items-center gap-3 rounded-[var(--radius)] px-2 hover:bg-bg-inset">
              <AvatarAtleta nome={a.nome} foto={fotos[a.id]} className="size-8 text-xs" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-text">{a.nome}</span>
              {!a.fotoVersao ? <span className="hidden text-xs text-warning sm:inline">sem foto</span> : null}
              <span className="text-xs text-text-light">{a.equipe === "bicicleta" ? modalidadeLabel.bicicleta : modalidadeLabel.corrida}</span>
              <button type="button" onClick={() => tirar(a.id)} aria-label={`Tirar ${a.nome}`} className="flex size-8 items-center justify-center rounded text-text-muted hover:bg-danger/10 hover:text-danger">
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <div className="flex items-center gap-2 rounded-[var(--radius)] border border-border bg-bg px-3 focus-within:border-primary focus-within:bg-bg-card focus-within:ring-2 focus-within:ring-primary/15">
          <UserPlus className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Adicionar atleta pelo nome"
            aria-label="Adicionar atleta pelo nome"
            className="h-10 w-full bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
          />
        </div>
        {candidatos.length > 0 ? (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-[var(--radius)] border border-border bg-bg-card shadow-lg">
            {candidatos.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => incluir(a.id)} className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm hover:bg-bg-inset">
                  <Plus className="size-4 text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{a.nome}</span>
                  <span className="text-xs text-text-light">{a.equipe === "bicicleta" ? modalidadeLabel.bicicleta : modalidadeLabel.corrida}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <p className="text-xs text-text-muted">
        Entra sozinho quem foi colocado numa equipe dentro do período (pela ficha ou no cadastro). A foto vem da ficha do atleta.
      </p>
    </div>
  );
}

/** Pré-voo: o que vai sair errado no telão, com o atalho para resolver. */
function AntesDeApresentar({ itens, onIrAoSlide }: { itens: ReturnType<typeof verificarAntesDeApresentar>; onIrAoSlide?: (secao: string) => void }) {
  if (itens.length === 0) {
    return (
      <div className="flex items-center gap-2.5 rounded-[var(--radius-lg)] border border-success/30 bg-success-subtle px-4 py-3" role="status">
        <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden="true" />
        <p className="text-sm font-semibold text-text">Pronto para apresentar</p>
      </div>
    );
  }
  const atencao = itens.filter((i) => i.nivel === "atencao").length;
  return (
    <Card className="flex flex-col gap-3">
      <p className="text-sm font-bold text-text">
        Antes de apresentar{" "}
        {atencao > 0 ? <span className="font-semibold text-accent">· {atencao === 1 ? "1 ponto para ver" : `${atencao} pontos para ver`}</span> : null}
      </p>
      <ListaDeVerificacoes itens={itens} onIrAoSlide={onIrAoSlide} />
    </Card>
  );
}

function ListaDeVerificacoes({ itens, onIrAoSlide }: { itens: ReturnType<typeof verificarAntesDeApresentar>; onIrAoSlide?: (secao: string) => void }) {
  return (
      <ul className="flex flex-col gap-3">
        {itens.map((v) => (
          <li key={v.id} className="flex gap-2.5">
            {v.nivel === "atencao" ? (
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            ) : (
              <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-text">{v.texto}</p>
              {v.detalhe ? <p className="mt-0.5 text-xs text-text-light">{v.detalhe}</p> : null}
              {v.acao ? (
                <Link href={v.acao.href} className="mt-1 inline-flex min-h-9 items-center text-xs font-bold text-primary hover:underline pointer-coarse:min-h-11">
                  {v.acao.rotulo}
                </Link>
              ) : v.slide && onIrAoSlide ? (
                <button type="button" onClick={() => onIrAoSlide(v.slide!)} className="mt-1 inline-flex min-h-9 items-center text-xs font-bold text-primary hover:underline pointer-coarse:min-h-11">
                  Ver o slide
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
  );
}

type AbaDoEditor = "arquivo" | "inicio" | "inserir" | "design" | "animacoes" | "apresentacao" | "reuniao" | "formatar";

/** Botão da barra de status (Anotações, Opções do slide, setas). */
function BotaoDeStatus({ rotulo, ativo, onClick, disabled, children, marca, soIcone }: { rotulo: string; ativo?: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode; marca?: boolean; soIcone?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={ativo}
      title={rotulo}
      aria-label={soIcone ? rotulo : undefined}
      className={cn(
        "relative inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] px-2 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-40 [&>svg]:size-3.5",
        ativo ? "bg-primary-subtle text-primary" : "text-text-light hover:bg-bg-inset hover:text-text",
      )}
    >
      {children}
      {soIcone ? null : <span className="hidden sm:inline">{rotulo}</span>}
      {marca ? <span className="absolute right-1 top-1 size-1.5 rounded-full bg-accent" aria-label="tem anotação" /> : null}
    </button>
  );
}

export default function ReuniaoResultadosPage() {
  const { usuario, uid, atleta: eu } = useActiveSession();
  const podeEnquete = temPermissao(usuario, "pesquisas");
  const { show } = useToast();
  const pode = temPermissao(usuario, "informativo");
  const dados = useDadosReuniao();
  // Agenda de treinos: só a aderência das premiações com critérios usa.
  const diasTreino = useDiasTreino();
  const hoje = hojeBrasil();
  const hojeReal = hoje;

  const [salvas, setSalvas] = useState<ReuniaoResultadosDoc[] | null>(null);
  const [desafios, setDesafios] = useState<DesafioDoc[]>([]);
  const [rascunhoEditado, setRascunho] = useState<Rascunho | null>(null);
  const [alterado, setAlterado] = useState(false);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  // Como no PowerPoint: a aba da faixa de opções, se ela está recolhida e o slide escolhido.
  const [aba, setAba] = useState<AbaDoEditor>("inicio");
  // Aba de contexto "Formatar": aparece ao selecionar um elemento e some ao tirar a seleção.
  const [formatarAberto, setFormatarAberto] = useState(false);
  const [recolhida, setRecolhida] = useState(false);
  const [selecao, setSelecao] = useState<{ secao: string | null; chave: string | null }>({ secao: null, chave: null });
  const [galeria, setGaleria] = useState(false);
  // Janelas da aba Reunião e o painel de edição do slide (à direita, como o "Formatar" do PowerPoint).
  const [janela, setJanela] = useState<null | "periodo" | "novos" | "revisar" | "numeros" | "fora">(null);
  const [enquadrando, setEnquadrando] = useState<PessoaNoSlide | null>(null);
  const [fechandoNumeros, setFechandoNumeros] = useState(false);
  // O aviso "entraram lançamentos depois do fechamento" pode ser dispensado nesta visita.
  const [avisoMudancasVisto, setAvisoMudancasVisto] = useState<string | null>(null);
  // Painel de opções à direita, como o painel "Formatar" do PowerPoint: fechado até ser pedido.
  const [editando, setEditando] = useState(false);
  const [alvoDoPainel, setAlvoDoPainel] = useState<string | null>(null);
  // O que o painel mostra: o normal (opções do slide ou do elemento), a ordem das animações ou a seleção.
  const [modoDoPainel, setModoDoPainel] = useState<"auto" | "animacoes" | "selecao" | "ideias">("auto");
  // Ideias de design: as da IA (por slide) e se ela está ligada.
  const [ideiasDaIA, setIdeiasDaIA] = useState<{ secao: string | null; lista: Ideia[]; carregando: boolean; erro: string | null }>({ secao: null, lista: [], carregando: false, erro: null });
  const [iaLigada, setIaLigada] = useState<boolean | null>(null);
  // Imagem colada que pode ser uma tabela (sugestão discreta) e a leitura dela pela IA.
  const [sugestaoDeTabela, setSugestaoDeTabela] = useState<string | null>(null);
  const [printParaTabela, setPrintParaTabela] = useState<{ id: string; imagem: string } | null>(null);
  // Menu do botão direito (slide, elemento ou miniatura).
  // "doSlide": as ações saem do slide escolhido na hora de desenhar (a miniatura clicada acabou de ser escolhida).
  const [menu, setMenu] = useState<(Omit<MenuAberto, "itens"> & { itens?: ItemDoMenu[]; doSlide?: boolean }) | null>(null);
  // Slide novo: escritos e prêmios abrem as opções (precisam ser preenchidos); os outros, não.
  const abrirOpcoesNoNovo = useRef(false);
  // Slide personalizado: elemento escolhido e texto sendo escrito no slide (valem para a seção onde foram feitos).
  const [elementoEscolhido, setElementoEscolhido] = useState<{ secao: string | null; id: string | null }>({ secao: null, id: null });
  // Seleção múltipla: os outros escolhidos junto com o principal (pela seção, como o principal).
  const [outrosEscolhidos, setOutrosEscolhidos] = useState<{ secao: string | null; ids: string[] }>({ secao: null, ids: [] });
  const [textoNoSlide, setTextoNoSlide] = useState<{ secao: string | null; id: string | null }>({ secao: null, id: null });
  // Slide pronto: a parte escolhida com um clique (para mudar o tamanho), pela chave do slide.
  // Modo de exibição, como no PowerPoint: Normal ou Classificação de slides (grade).
  const [vista, setVista] = useState<"normal" | "grade">("normal");
  // Animação tocando no próprio editor (Animações › Visualizar): o clique em que está.
  const [visualizacao, setVisualizando] = useState<{ passo: number; vez: number; indice: number } | null>(null);
  const [parteEscolhida, setParteEscolhida] = useState<{ chave: string | null; caminho: string | null }>({ chave: null, caminho: null });
  // Escolhendo partes para esconder (chave do slide), num slide pronto.
  const [escondendo, setEscondendo] = useState<string | null>(null);
  // Notebook: menu do portal recolhido no editor e anotações numa linha (abrem no clique).
  const telaBaixa = useMediaQuery(TELA_BAIXA);
  // Anotações: abertas por padrão em tela alta; a barra de status mostra e esconde (como no PowerPoint).
  const [notasEscolha, setNotasAbertas] = useState<boolean | null>(null);
  const notasAbertas = notasEscolha ?? !telaBaixa;
  const [assistente, setAssistente] = useState({ aberto: false, versao: 0 });
  // Antes de apresentar com pontos de atenção: pergunta uma vez por reunião aberta.
  const [revisao, setRevisao] = useState<number | null>(null);
  const jaRevisou = useRef(new Set<string>());
  // Desfazer/Refazer: fotos do roteiro antes de cada mudança (digitação seguida conta como uma).
  const historico = useRef<{ passado: Rascunho[]; futuro: Rascunho[]; ultimo: number }>({ passado: [], futuro: [], ultimo: 0 });
  const [pilhas, setPilhas] = useState({ desfazer: 0, refazer: 0 });
  // Cada edição sobe a versão: um salvamento só limpa o "alterado" se nada mudou enquanto salvava.
  const versao = useRef(0);
  const [salvando, setSalvando] = useState(false);
  const [apresentando, setApresentando] = useState<number | null>(null);
  const apresentandoRef = useRef(apresentando);
  useEffect(() => {
    apresentandoRef.current = apresentando;
  });
  const [exportando, setExportando] = useState<number | null>(null);
  const [formato, setFormato] = useState<"pdf" | "pptx">("pdf");
  // Apresentação a apagar (a aberta ou uma da galeria).
  const [apagando, setApagando] = useState<{ id: string; titulo: string } | null>(null);
  const [envio, setEnvio] = useState<{ versao: number; aberto: boolean }>({ versao: 0, aberto: false });
  const podeEnviar = temPermissao(usuario, "noticias");
  const nosPdf = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!pode) return;
    listarReunioes().then((l) => setSalvas(l.map(completarSecoes)), () => setSalvas([]));
    listarDesafios().then(setDesafios, () => setDesafios([]));
  }, [pode]);

  function limparHistorico() {
    historico.current = { passado: [], futuro: [], ultimo: 0 };
    setPilhas({ desfazer: 0, refazer: 0 });
  }

  // "Nova" abre o assistente (tipo, período e reunião da agenda).
  const criarNova = useCallback(() => setAssistente((a) => ({ aberto: true, versao: a.versao + 1 })), []);

  /**
   * Abre uma apresentação no editor. Entra no histórico do navegador: o
   * "voltar" do navegador (ou o botão Apresentações) volta para a galeria.
   */
  function abrirNoEditor(r: Rascunho, nova: boolean) {
    if (r.id) {
      baseDoServidor.current.set(r.id, r.atualizadoEm ?? null);
      ultimoDoServidor.current.set(r.id, r);
    }
    setConflito(null);
    setErroSalvar(null);
    setRascunho(r);
    setAlterado(nova);
    if (nova) versao.current += 1;
    limparHistorico();
    setSelecao({ secao: null, chave: null });
    setAba("inicio");
    if (window.history.state?.reuniao) window.history.replaceState({ reuniao: true }, "", r.id ? `?id=${r.id}` : "?nova=1");
    else window.history.pushState({ reuniao: true }, "", r.id ? `?id=${r.id}` : "?nova=1");
  }

  function criarPeloAssistente(r: Rascunho) {
    setAssistente((a) => ({ ...a, aberto: false }));
    abrirNoEditor(r, true);
    show("success", "Apresentação criada. Ela salva sozinha; clique num slide para ajustar.");
  }

  // Próxima reunião a partir de uma: roteiro, slides escritos, textos e aparência iguais.
  function duplicar(origem?: Rascunho | null) {
    const base = origem ?? rascunho;
    if (!base || !dados.calendario || !dados.eventos) return;
    abrirNoEditor(duplicarReuniao(base, periodoPadrao(dados.calendario, hoje), reuniaoDaAgenda(dados.eventos, hoje)?.id ?? null), true);
    show("success", "Cópia criada com o período e a reunião da agenda atuais. Ela salva sozinha.");
  }

  const abrirNoEditorRef = useRef((r: Rascunho, slide?: string) => {
    abrirNoEditor(r, false);
    if (slide) setSelecao({ secao: slide, chave: null });
  });
  useEffect(() => {
    abrirNoEditorRef.current = (r: Rascunho, slide?: string) => {
      abrirNoEditor(r, false);
      if (slide) setSelecao({ secao: slide, chave: null });
    };
  });

  // Nada aberto: a galeria de apresentações.
  const rascunho = rascunhoEditado;
  const pendente = alterado;

  function atualizar(campos: Partial<Rascunho>) {
    // Guarda como estava para o Desfazer (mudanças em menos de 0,8 s se juntam numa só).
    if (rascunho) {
      const h = historico.current;
      const agora = Date.now();
      if (agora - h.ultimo > 800) {
        h.passado.push(rascunho);
        if (h.passado.length > 60) h.passado.shift();
      }
      h.ultimo = agora;
      h.futuro = [];
      setPilhas({ desfazer: h.passado.length, refazer: 0 });
    }
    setRascunho((r) => {
      return r ? { ...r, ...campos } : r;
    });
    versao.current += 1;
    setAlterado(true);
  }

  /** Volta (ou refaz) uma mudança. Mantém o id: a reunião continua a mesma, só o conteúdo volta. */
  function desfazer(refazer = false) {
    const h = historico.current;
    const de = refazer ? h.futuro : h.passado;
    const para = refazer ? h.passado : h.futuro;
    const alvo = de.pop();
    if (!alvo || !rascunho) return;
    para.push(rascunho);
    h.ultimo = 0;
    setRascunho({ ...alvo, id: rascunho.id });
    setPilhas({ desfazer: h.passado.length, refazer: h.futuro.length });
    versao.current += 1;
    setAlterado(true);
  }

  /** Apresentar: se há pontos de atenção, mostra antes (uma vez por reunião aberta). */
  function pedirApresentacao(i: number) {
    const chave = rascunho?.id ?? "nova";
    const atencao = verificacoes?.some((v) => v.nivel === "atencao");
    if (atencao && !jaRevisou.current.has(chave)) {
      jaRevisou.current.add(chave);
      setRevisao(i);
      return;
    }
    setApresentando(i);
  }

  const eventoId = rascunho?.eventoId;
  const evento = useMemo(() => dados.eventos?.find((e) => e.id === eventoId) ?? null, [dados.eventos, eventoId]);

  // Bloco "Análise" dos slides personalizados: a mesma conta da tela de Análises,
  // com os dados que esta tela já carregou. Guardada por consulta enquanto os dados não mudam.
  const analiseNoSlide = useMemo(() => {
    if (!dados.pronto) return undefined;
    const cache = new Map<string, AnaliseNoSlide>();
    const trimestres = ordenarTrimestres(dados.calendario!.trimestres).map((t) => ({ nome: t.nome, inicio: t.inicio, fim: t.fim }));
    const criterios = new Map(dados.regras!.map((r) => [r.id, r.descricao]));
    const entrada = { atletas: dados.atletas!, lancamentos: dados.lancamentos!, resumos: dados.mensais!, regrasTreino: dados.regrasTreino!, diasTreino, hoje: hojeReal };
    return (consulta: string, linhas: number) => {
      const chave = `${linhas}|${consulta}`;
      let r = cache.get(chave);
      if (!r) {
        r = analiseParaSlide(consulta, { dados: entrada, trimestres, criterios }, linhas);
        cache.set(chave, r);
      }
      return r;
    };
  }, [dados.pronto, dados.calendario, dados.regras, dados.atletas, dados.lancamentos, dados.mensais, dados.regrasTreino, diasTreino, hojeReal]);

  const calculo = useMemo(() => {
    if (!dados.pronto || !rascunho) return null;
    const { periodo } = rascunho;
    const atletas = dados.atletas!;
    // Números fechados: só o que estava lançado até o fechamento, e o "hoje" para nele.
    const fechado = rascunho.numerosAte ?? null;
    const hoje = fechado ? [hojeReal, diaDoFechamento(fechado)].sort()[0] : hojeReal;
    const lancamentos = fechado ? lancamentosAte(dados.lancamentos!, fechado) : dados.lancamentos!;
    const mensais = fechado ? mensaisAte(dados.mensais!, fechado) : dados.mensais!;
    // Tirados pelo comitê: saem de pódio, destaques, prêmios, novos e aniversariantes (o próximo sobe).
    const excluir = new Set(rascunho.excluidos ?? []);
    const fora = (id: string) => excluir.has(idDoAtleta(id));
    const novos = novosAtletas({ atletas, inicio: periodo.inicio, ate: hoje, incluir: rascunho.novosIncluir, excluir: [...rascunho.novosExcluir, ...excluir] });
    const idsNovos = new Set(novos.map((a) => a.id));
    // Números por equipe: quem trocou de modalidade conta cada ponto onde estava no dia.
    const sep = separarPorModalidade({ atletas, lancamentos, resumos: mensais });
    /**
     * Números de um período: resultados das equipes, o anterior para comparar,
     * destaques e desafios. Vale para o período da reunião e para o "ano até agora".
     */
    const calcularBloco = (p: { nome: string; inicio: string; fim: string }, antFixo?: { nome: string; inicio: string; fim: string }) => {
      const comum = { atletas: sep.atletas, lancamentos: sep.lancamentos, resumosMensais: sep.resumos, inicio: p.inicio, fim: p.fim, regrasTreino: dados.regrasTreino!, novos: idsNovos, excluir };
      const corrida = resultadosDaEquipe({ modalidade: "corrida", ...comum });
      const bicicleta = resultadosDaEquipe({ modalidade: "bicicleta", ...comum });
      // Período anterior (trimestre de antes ou a mesma duração), para a variação e "quem mais evoluiu".
      const antInteiro = antFixo ?? periodoAnterior(p, dados.calendario!.trimestres);
      // Período ainda correndo: compara com o mesmo trecho do anterior (senão a queda é falsa).
      const ant = hoje < p.fim ? trechoEquivalente(antInteiro, p.inicio, hoje) : antInteiro;
      const comumAnt = { ...comum, inicio: ant.inicio, fim: ant.fim, novos: undefined };
      const anterior = { nome: ant.nome, corrida: resultadosDaEquipe({ modalidade: "corrida", ...comumAnt }), bicicleta: resultadosDaEquipe({ modalidade: "bicicleta", ...comumAnt }) };
      const temAnterior = anterior.corrida.totais.treinos + anterior.bicicleta.totais.treinos > 0;
      // Semanas seguidas treinando até o fim do período.
      const ate = p.fim < hoje ? p.fim : hoje;
      const porAtleta = agruparPorAtleta(lancamentos.filter((l) => !l.estornado && l.dataTreino <= ate));
      const porFatia = agruparPorAtleta(sep.lancamentos.filter((l) => !l.estornado && l.dataTreino <= ate));
      const sequencias = new Map<string, number>();
      for (const a of sep.atletas) {
        if ((!membroAtivoDaEquipe(a, "corrida") && !membroAtivoDaEquipe(a, "bicicleta")) || fora(a.id)) continue;
        sequencias.set(a.id, calcularSequencia(porFatia.get(a.id) ?? [], dados.regrasTreino!, ate).atual);
      }
      const atividades = consolidarAtividades(
        sep.lancamentos.filter((l) => !l.estornado && l.dataTreino >= p.inicio && l.dataTreino <= ate && !fora(l.atletaId)),
        dados.regrasTreino!,
      );
      const itensDestaque = destaquesDoPeriodo({ atletas: sep.atletas.filter((a) => !fora(a.id)), atual: { corrida, bicicleta }, anterior: temAnterior ? anterior : null, sequencias, sequenciaAte: ate, atividades });
      const desafiosDoPeriodo = desafios
        .filter((d) => d.inicio <= p.fim && d.fim >= p.inicio && d.inicio <= hoje)
        .map((d) => {
          const part = participacaoNoDesafio({ desafio: d, atletas, porAtleta, regrasTreino: dados.regrasTreino!, hoje: ate });
          return { titulo: d.titulo, concluidos: part.concluidos, participantes: part.participantes.length };
        })
        .filter((d) => d.participantes > 0);
      return { corrida, bicicleta, anterior, temAnterior, ant, itensDestaque, desafiosDoPeriodo };
    };
    const { corrida, bicicleta, anterior, temAnterior, ant, itensDestaque, desafiosDoPeriodo } = calcularBloco(periodo);
    // "Ano até agora": só calcula se alguma seção ligada pedir.
    const ligados = new Set(rascunho.secoes.filter((x) => x.ativo).map((x) => x.id));
    const pedeAno =
      rascunho.secoes.some((x) => x.ativo && x.periodo === "ano") ||
      rascunho.livres.some((l) => l.layout === "personalizado" && ligados.has(l.id) && usaNumerosDoAno(l.elementos ?? [])) ||
      // Retrospectiva com "o ano em números".
      rascunho.livres.some((l) => l.layout === "retrospectiva" && ligados.has(l.id) && opcoesDaRetrospectiva(l).numeros === "ano");
    const blocoAno = (() => {
      if (!pedeAno) return null;
      const pAno = periodoDoAnoAte(dados.calendario!.trimestres, periodo.fim);
      const menosUmAno = (iso: string) => `${Number(iso.slice(0, 4)) - 1}${iso.slice(4)}`.replace(/-02-29$/, "-02-28");
      const b = calcularBloco(pAno, { nome: String(Number(pAno.inicio.slice(0, 4)) - 1), inicio: menosUmAno(pAno.inicio), fim: menosUmAno(pAno.fim) });
      return {
        periodo: pAno,
        corrida: b.corrida,
        bicicleta: b.bicicleta,
        anterior: b.temAnterior ? { nome: b.ant.nome, corrida: b.anterior.corrida.totais, bicicleta: b.anterior.bicicleta.totais } : null,
        destaques: { itens: b.itensDestaque, desafios: b.desafiosDoPeriodo },
      };
    })();
    // Premiações com critérios: mesmo motor das Análises, no período da reunião ou no ano até o fim dele.
    const dadosAnalise = { atletas, lancamentos, resumos: mensais, regrasTreino: dados.regrasTreino!, diasTreino, hoje };
    const premios: Record<string, ResultadoPremio> = {};
    for (const p of rascunho.premios ?? []) {
      if (!rascunho.secoes.some((x) => x.tipo === "premio" && x.id === p.id)) continue;
      premios[p.id] = calcularPremio(p, dadosAnalise, p.periodo === "ano" ? periodoDoAnoAte(dados.calendario!.trimestres, periodo.fim) : periodo, { excluir });
    }
    const aniversariantes = aniversariantesDoPeriodo(atletas, periodo.inicio, periodo.fim).filter((a) => !fora(a.id));
    const pontosReuniao = Math.max(0, ...dados.regras!.filter((r) => r.tiposLancamento?.includes("reuniao")).map((r) => r.pontos)) || null;
    const slides = montarRoteiro({
      reuniao: rascunho,
      corrida,
      bicicleta,
      novos: novos.map((a) => ({ id: a.id, nome: a.nome, modalidade: a.equipe === "bicicleta" ? "bicicleta" : "corrida", fotoVersao: a.fotoVersao })),
      regras: regrasParaSlide(dados.regras!),
      periodos: periodosDeApuracao(dados.calendario!.trimestres, periodo.fim.slice(0, 4), hoje),
      agenda: agendaDoAno(dados.eventos!, periodo.fim.slice(0, 4), hoje),
      evento: evento
        ? {
            id: evento.id,
            titulo: evento.titulo,
            horario: `${formatShortDate(evento.data)} · ${horarioDoEvento(evento)}`,
            // Horário de Brasília (o portal inteiro trabalha nele).
            inicioEm: evento.horaInicio ? `${evento.data}T${evento.horaInicio}:00-03:00` : null,
          }
        : null,
      pontosReuniao,
      hoje,
      anterior: temAnterior ? { nome: ant.nome, corrida: anterior.corrida.totais, bicicleta: anterior.bicicleta.totais } : null,
      destaques: { itens: itensDestaque, desafios: desafiosDoPeriodo },
      aniversariantes,
      ano: blocoAno,
      premios,
      pessoas: new Map(atletas.map((a) => [a.id, { nome: a.nome, equipe: a.equipe === "corrida" || a.equipe === "bicicleta" ? a.equipe : null, fotoVersao: a.fotoVersao }])),
      analise: analiseNoSlide,
      camadas: rascunho.camadas,
      desafios,
      detalhesDoPodio: (detalhes, equipe, datas) => detalhesDosAtletas(detalhes, dadosAnalise, equipe, datas),
    });
    const comFoto = [
      ...novos,
      ...[corrida, bicicleta].flatMap((e) => e.podio.flatMap((d) => d.atletas)),
      ...itensDestaque.map((d) => d.atleta),
      ...(blocoAno ? [...[blocoAno.corrida, blocoAno.bicicleta].flatMap((e) => e.podio.flatMap((d) => d.atletas)), ...blocoAno.destaques.itens.map((d) => d.atleta)] : []),
      ...aniversariantes,
      ...slides.flatMap((sl) => (sl.tipo === "premio" ? sl.colocados.map((c) => c.atleta) : [])),
      ...slides.flatMap((sl) => (sl.tipo === "personalizado" ? atletasDosElementos(sl.elementos) : [])),
      ...slides.flatMap((sl) => (sl.extras ? atletasDosElementos(sl.extras.elementos) : [])),
    ];
    return { slides, novos, corrida, bicicleta, comFoto, itensDestaque, desafiosDoPeriodo, premios };
  }, [dados, rascunho, evento, hojeReal, desafios, diasTreino, analiseNoSlide]);

  // Totais da cena "em números" de cada retrospectiva (o editor usa na prévia e no vídeo).
  const numerosDasRetros = useMemo(
    () => Object.fromEntries((calculo?.slides ?? []).flatMap((sl) => (sl.tipo === "retrospectiva" ? [[sl.livreId, sl.numeros ?? null]] : []))),
    [calculo?.slides],
  );
  const presentes = usePresentesNaReuniao(evento?.id ?? null);
  // Sorteio: quem concorre e como (configurado nas opções do slide de sorteio).
  const configSorteio = useMemo(() => validarConfigSorteio(rascunho?.secoes.find((s) => s.tipo === "sorteio")?.sorteio), [rascunho?.secoes]);
  const presentesSorteio = useMemo(() => {
    const atletas = dados.atletas ?? [];
    const porId = new Map(atletas.map((a) => [a.id, a]));
    const base =
      configSorteio.publico === "ativos"
        ? atletas.filter((a) => a.ativo && a.visivelNasListas !== false).map((a) => ({ id: a.id, nome: a.nome, equipe: a.equipe, sexo: a.sexo }))
        : presentes
          ? presentes.map((p) => ({ id: p.atletaId, nome: p.nome, equipe: p.equipe, sexo: porId.get(p.atletaId)?.sexo }))
          : null;
    if (!base) return null;
    const treinos = new Map([...(calculo?.corrida.ranking ?? []), ...(calculo?.bicicleta.ranking ?? [])].map((l) => [l.id, l.treinos]));
    return participantesDoSorteio(configSorteio, base, treinos);
  }, [configSorteio, presentes, dados.atletas, calculo]);
  const sorteio = useSorteio(presentesSorteio, evento?.id ?? null);
  const rodadaDoSorteio = useMemo(() => proximaRodada(configSorteio, presentesSorteio ?? [], sorteio.estado.ganhadores), [configSorteio, presentesSorteio, sorteio.estado.ganhadores]);
  // O que o slide mostra: quem concorre, prêmio, quantos já saíram, o grupo da vez e o grupo de cada ganhador.
  const estadoDoSorteio = useMemo(() => {
    const r = rodadaDoSorteio;
    const separado = configSorteio.separar !== "nao";
    const detalhe = [
      configSorteio.premio ? `Prêmio: ${configSorteio.premio}` : "",
      r.total != null ? `${r.sorteados.length} de ${r.total} ${r.total === 1 ? "sorteado" : "sorteados"}` : "",
      separado && !r.encerrado && r.grupo ? `Agora: ${r.grupo.rotulo}` : "",
      r.encerrado && r.sorteados.length ? "Sorteio encerrado" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const rotulos = Object.fromEntries(gruposDoSorteio(configSorteio).map((g) => [g.id, g.rotulo]));
    return {
      ...sorteio.estado,
      resumo: resumoDoSorteio(configSorteio, presentesSorteio?.length ?? 0),
      publico: configSorteio.publico,
      detalhe: detalhe || null,
      grupoDe: separado ? Object.fromEntries(r.sorteados.map((s) => [s.id, rotulos[s.grupo] ?? ""])) : {},
    };
  }, [sorteio.estado, rodadaDoSorteio, configSorteio, presentesSorteio]);
  const listaEnquetes = useMemo(
    () => (calculo?.slides ?? []).flatMap((sl) => (sl.tipo === "enquete" && sl.pesquisaId ? [{ pesquisaId: sl.pesquisaId, opcoes: sl.opcoes }] : [])),
    [calculo],
  );
  const enquetes = useEnquetes(listaEnquetes);
  // Fotos de quem aparece nos slides, mais os sorteados (aparecem na hora).
  const comFoto = useMemo(() => {
    const ganhadores = new Set(sorteio.estado.ganhadores);
    return [...(calculo?.comFoto ?? []), ...(dados.atletas ?? []).filter((a) => ganhadores.has(a.id))];
  }, [calculo, dados.atletas, sorteio.estado.ganhadores]);
  const fotos = useFotosAtletas(comFoto);
  const imagensDosSlides = useImagensReuniao([...(rascunho?.livres ?? []).flatMap(imagensDoLivre), ...imagensDasCamadas(rascunho?.camadas)]);
  // Logos dos eventos (slide de agenda) entram no mesmo mapa de imagens.
  const logosEventos = useLogosEventos(dados.eventos);
  const imagens = useMemo(() => {
    const comLogos = { ...imagensDosSlides };
    for (const [id, url] of Object.entries(logosEventos)) comLogos[chaveLogoEvento(id)] = url;
    return comLogos;
    // logosEventos é um objeto novo a cada render: a chave resume o conteúdo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagensDosSlides, Object.entries(logosEventos).map(([k, v]) => `${k}:${v.length}`).join(",")]);
  const { qr: qrPresenca, semPermissao } = useQrPresenca(evento);
  const urlApp = typeof window !== "undefined" ? `${window.location.host}/instalar` : "/instalar";
  const qrApp = useQrDataUrl(typeof window !== "undefined" ? `${window.location.origin}/instalar` : "", 800) || null;

  const tema = useMemo(() => temaDaReuniao(rascunho?.tema), [rascunho?.tema]);
  // As fotos vêm pelo id do slide (que pode ter a modalidade junto); o enquadramento é por atleta.
  const fotoDe = useCallback(
    (id: string) => {
      const chave = Object.keys(fotos).find((k) => idDoAtleta(k) === id);
      return chave ? fotos[chave] : undefined;
    },
    [fotos],
  );
  const ajustadas = useMemo(() => new Set(Object.keys(rascunho?.enquadramentos ?? {})), [rascunho?.enquadramentos]);
  const textos = rascunho?.textos;
  // Rodapé e número da seção (estilo Esportivo): "Reunião de resultados · 3º Trimestre 2026", "02".
  const molduras = useMemo(() => {
    const slides = calculo?.slides ?? [];
    const nome = rascunho?.periodo.nome ?? "";
    const ano = rascunho?.periodo.inicio.slice(0, 4) ?? "";
    const rodape = `Reunião de resultados · ${nome}${ano && !nome.includes(ano) ? ` ${ano}` : ""}`;
    let secao = 0;
    return slides.map((sl, i) => ({ atual: i + 1, total: slides.length, rodape, secao: tema.numerarDivisorias && sl.tipo === "divisoria" ? ++secao : undefined }));
  }, [calculo, rascunho?.periodo.nome, rascunho?.periodo.inicio, tema.numerarDivisorias]);
  const renderSlide = useCallback(
    (
      i: number,
      paraPdf = false,
      aoVivo?: { passo?: number; aoVivo?: boolean; saindo?: boolean },
      editarTexto?: (chave: string, valor: string) => void,
      mostrarOcultos = false,
      /** Prévia: o mesmo slide com alguma troca (ex.: os elementos de uma ideia de design). */
      trocar?: (s: SlideDef) => SlideDef,
    ) =>
      calculo?.slides[i] ? (
        <SlideReuniao
          slide={trocar ? trocar(calculo.slides[i]) : calculo.slides[i]}
          fotos={fotos}
          imagens={imagens}
          qrPresenca={qrPresenca}
          presencaSemPermissao={semPermissao}
          qrApp={qrApp}
          urlApp={urlApp}
          presentes={paraPdf ? null : (presentes?.length ?? null)}
          sorteio={paraPdf ? undefined : estadoDoSorteio}
          tema={tema}
          moldura={molduras[i]}
          enquadramentos={rascunho?.enquadramentos}
          passo={aoVivo && (tema.revelarPodio || calculo.slides[i].tipo === "destaques" || calculo.slides[i].tipo === "personalizado") ? aoVivo.passo : undefined}
          animar={!!aoVivo?.aoVivo && !aoVivo.saindo && tema.animacoes}
          tocarVideos={!!aoVivo?.aoVivo && !aoVivo.saindo}
          aoVivo={!!aoVivo?.aoVivo}
          textos={textos}
          enquetes={enquetes}
          editarTexto={editarTexto}
          // Elementos acrescentados por cima: os cliques deles vêm depois dos do slide.
          passoExtras={aoVivo?.passo === undefined ? undefined : Math.max(0, aoVivo.passo - passosProprios(calculo.slides[i], tema))}
          mostrarOcultos={mostrarOcultos}
        />
      ) : null,
    [calculo, fotos, imagens, qrPresenca, semPermissao, qrApp, urlApp, presentes, estadoDoSorteio, tema, textos, enquetes, molduras, rascunho?.enquadramentos],
  );
  const renderNaApresentacao = useCallback((i: number, opcoes?: { passo?: number; aoVivo?: boolean; saindo?: boolean }) => renderSlide(i, false, opcoes ?? {}), [renderSlide]);
  // Slides que vão ao telão, ao PDF e ao PowerPoint (os ocultos um a um ficam de fora).
  const aVista = useMemo(() => calculo?.slides.flatMap((s, i) => (s.oculto ? [] : [i])) ?? [], [calculo]);
  const passosNaApresentacao = useCallback((i: number) => passosDoSlide(calculo?.slides[i], tema), [calculo, tema]);

  const rascunhoAtual = useRef(rascunho);
  const alteradoRef = useRef(alterado);
  const salvandoRef = useRef(salvando);
  useEffect(() => {
    rascunhoAtual.current = rascunho;
    alteradoRef.current = alterado;
    salvandoRef.current = salvando;
  }, [rascunho, alterado, salvando]);

  /**
   * Versão do servidor que esta tela tem por base (id → atualizadoEm). Ao
   * salvar, se alguém salvou depois dela, o servidor recusa e a tela pergunta
   * o que fazer, em vez de apagar o trabalho da outra pessoa.
   */
  const baseDoServidor = useRef(new Map<string, string | null>());
  /** A reunião como estava no servidor na versão-base (para juntar com as mudanças de outra pessoa). */
  const ultimoDoServidor = useRef(new Map<string, Rascunho>());
  /** Outras pessoas com esta apresentação aberta agora. */
  const [editandoJunto, setPresentesEditando] = useState<{ id: string | null; lista: PresencaNaReuniao[] }>({ id: null, lista: [] });
  const [conflito, setConflito] = useState<ConflitoDeEdicao | null>(null);
  const baseDe = (r: Rascunho) => (r.id ? (baseDoServidor.current.has(r.id) ? baseDoServidor.current.get(r.id)! : (r.atualizadoEm ?? null)) : null);

  const salvar = useCallback(
    async (silencioso: boolean, forcar = false) => {
      let atual = rascunhoAtual.current;
      if (!atual) return;
      let v = versao.current;
      setSalvando(true);
      try {
        let salvo: { id: string; atualizadoEm: string } | null = null;
        // Outra pessoa salvou antes: junta as mudanças dela com as daqui e tenta de novo.
        for (let tentativa = 0; !salvo; tentativa++) {
          try {
            salvo = await salvarReuniao(atual, { base: baseDe(atual), forcar });
          } catch (e) {
            if (!(e instanceof ReuniaoAlteradaError) || !atual.id || tentativa >= 2) throw e;
            const juntou = await juntarComServidor(atual.id);
            if (!juntou) throw e;
            atual = juntou;
            v = versao.current;
          }
        }
        const { id, atualizadoEm } = salvo;
        const enviado: Rascunho = atual;
        baseDoServidor.current.set(id, atualizadoEm);
        ultimoDoServidor.current.set(id, { ...enviado, id, atualizadoEm });
        setRascunho((r) => (r ? { ...r, id, atualizadoEm } : { ...enviado, id, atualizadoEm }));
        if (versao.current === v) setAlterado(false);
        setErroSalvar(null);
        setConflito(null);
        // A lista da galeria só é relida ao salvar à mão (e ao fechar): o salvamento automático é frequente.
        if (!silencioso || !enviado.id) setSalvas((await listarReunioes()).map(completarSecoes));
        if (!silencioso) show("success", "Reunião salva.");
      } catch (e) {
        if (e instanceof ReuniaoAlteradaError) {
          // Para o salvamento automático até a pessoa escolher.
          setConflito(e.conflito);
          setErroSalvar(e.message);
          return;
        }
        const msg = e instanceof Error ? e.message : "Não foi possível salvar.";
        setErroSalvar(msg);
        if (!silencioso) show("error", msg);
      } finally {
        setSalvando(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [show],
  );

  /**
   * Traz a versão salva por outra pessoa. Sem nada por salvar aqui, a tela passa
   * a mostrar a versão dela; com mudanças aqui, junta as duas (slides e
   * elementos diferentes nunca se perdem). Devolve o que ficou na tela.
   */
  async function juntarComServidor(id: string): Promise<Rascunho | null> {
    const remoto = completarSecoes(await buscarReuniao(id).catch(() => null as never));
    if (!remoto || rascunhoAtual.current?.id !== id) return null;
    const local = rascunhoAtual.current;
    const base = ultimoDoServidor.current.get(id);
    const resultado = alteradoRef.current && base ? mesclarReuniao(base, local, remoto) : remoto;
    baseDoServidor.current.set(id, remoto.atualizadoEm ?? null);
    ultimoDoServidor.current.set(id, remoto);
    rascunhoAtual.current = resultado;
    setRascunho(resultado);
    // O Desfazer voltaria a um estado sem as mudanças da outra pessoa: recomeça daqui.
    limparHistorico();
    if (alteradoRef.current) versao.current += 1;
    return resultado;
  }
  const juntarRef = useRef(juntarComServidor);
  useEffect(() => {
    juntarRef.current = juntarComServidor;
  });

  /** Troca o que está na tela pela versão do servidor (a da outra pessoa). */
  const abrirVersaoDoServidor = useCallback(
    async (id: string, aviso?: string) => {
      try {
        const r = completarSecoes(await buscarReuniao(id));
        baseDoServidor.current.set(id, r.atualizadoEm ?? null);
        ultimoDoServidor.current.set(id, r);
        setRascunho(r);
        setAlterado(false);
        setErroSalvar(null);
        setConflito(null);
        limparHistorico();
        if (aviso) show("info", aviso);
      } catch {
        show("error", "Não foi possível abrir a versão salva agora. Tente novamente.");
      }
    },
    [show],
  );

  // Voltando para esta aba: se alguém salvou a reunião nesse meio-tempo, traz a versão nova
  // (sem nada por salvar aqui) ou avisa do conflito (com mudanças aqui).
  useEffect(() => {
    const conferir = async () => {
      const atual = rascunhoAtual.current;
      if (document.visibilityState !== "visible" || !atual?.id || salvandoRef.current) return;
      const base = baseDe(atual);
      const doServidor = await buscarReuniao(atual.id).catch(() => null);
      if (!doServidor?.atualizadoEm || !base || doServidor.atualizadoEm === base || rascunhoAtual.current?.id !== atual.id) return;
      void juntarRef.current(atual.id);
    };
    document.addEventListener("visibilitychange", conferir);
    return () => document.removeEventListener("visibilitychange", conferir);
  }, [abrirVersaoDoServidor]);

  // Salva sozinho logo depois da última mudança (sem toast; o estado aparece no topo).
  // Curto, para quem está editando junto ver a mudança em poucos segundos.
  useEffect(() => {
    if (!alterado || salvando || erroSalvar) return;
    const t = setTimeout(() => void salvar(true), 1200);
    return () => clearTimeout(t);
  }, [rascunho, alterado, salvando, erroSalvar, salvar]);

  /** Volta para a galeria (salvando antes o que faltar). */
  const fecharEditor = useCallback(async () => {
    if (alteradoRef.current && rascunhoAtual.current) await salvar(true);
    listarReunioes().then((l) => setSalvas(l.map(completarSecoes)), () => undefined);
    setRascunho(null);
    setAlterado(false);
    setConflito(null);
    setErroSalvar(null);
    setEditando(false);
    limparHistorico();
    setSelecao({ secao: null, chave: null });
  }, [salvar]);
  const fecharRef = useRef(fecharEditor);
  useEffect(() => {
    fecharRef.current = fecharEditor;
  });
  // "Voltar" do navegador no editor: volta para a galeria.
  useEffect(() => {
    const aoVoltar = () => {
      if (!window.history.state?.reuniao) void fecharRef.current();
    };
    window.addEventListener("popstate", aoVoltar);
    return () => window.removeEventListener("popstate", aoVoltar);
  }, []);
  function voltarParaGaleria() {
    if (window.history.state?.reuniao) window.history.back();
    else void fecharEditor();
  }
  // Apresentação nova que acabou de ganhar id: o endereço passa a apontar para ela.
  const idAberto = rascunho?.id;
  useEffect(() => {
    if (idAberto && window.history.state?.reuniao && !window.location.search.includes(idAberto)) window.history.replaceState({ reuniao: true }, "", `?id=${idAberto}`);
  }, [idAberto]);
  // Link direto (?id=…): abre essa apresentação; o voltar leva à galeria.
  const abriuDoEndereco = useRef(false);
  useEffect(() => {
    if (abriuDoEndereco.current || salvas === null) return;
    abriuDoEndereco.current = true;
    const id = new URLSearchParams(window.location.search).get("id");
    const r = id ? salvas.find((x) => x.id === id) : undefined;
    if (!r) {
      if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
      return;
    }
    // ?slide=…: já abre nesse slide (vindo de Análises).
    const slide = new URLSearchParams(window.location.search).get("slide");
    window.history.replaceState(null, "", window.location.pathname);
    abrirNoEditorRef.current(r, slide && r.secoes.some((x) => x.id === slide) ? slide : undefined);
  }, [salvas]);

  // Saindo com algo por salvar: o navegador pergunta antes.
  useEffect(() => {
    if (!alterado && !salvando) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [alterado, salvando]);

  // A faixa recolhida fica lembrada neste aparelho.
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        if (window.localStorage.getItem("reuniao:faixa") === "recolhida") setRecolhida(true);
      } catch {
        /* sem armazenamento */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  function mudarRecolhida(r: boolean) {
    setRecolhida(r);
    try {
      window.localStorage.setItem("reuniao:faixa", r ? "recolhida" : "aberta");
    } catch {
      /* sem armazenamento */
    }
  }

  const acoes = useAcoesDoRoteiro(rascunho ?? { secoes: [], livres: [] }, (r) => atualizar(r), (secaoId) => {
    // Slide novo (ou cópia): fica escolhido; as opções abrem só quando ele precisa ser preenchido.
    setSelecao({ secao: secaoId, chave: null });
    setEditando(abrirOpcoesNoNovo.current);
    abrirOpcoesNoNovo.current = false;
  });

  // Slide escolhido: pela chave; se ela sumiu (números mudaram), o primeiro da seção; senão, o primeiro.
  const slides = calculo?.slides;
  const indiceAtual = useMemo(() => {
    if (!slides?.length) return 0;
    const porChave = selecao.chave ? slides.findIndex((x) => x.chave === selecao.chave) : -1;
    if (porChave >= 0) return porChave;
    const daSecao = selecao.secao ? slides.findIndex((x) => x.secaoId === selecao.secao) : -1;
    return daSecao >= 0 ? daSecao : 0;
  }, [slides, selecao]);
  const secaoSelecionada = selecao.secao ?? slides?.[indiceAtual]?.secaoId ?? null;

  // Edição ao mesmo tempo: a cada 3 s, avisa onde está, vê quem mais está aqui
  // e, se alguém salvou, traz (juntando com o que houver por salvar aqui).
  const idEditando = rascunho?.id ?? null;
  const secaoParaPresenca = apresentando === null ? secaoSelecionada : null;
  useEffect(() => {
    if (!idEditando) return;
    let ativo = true;
    let ocupado = false;
    const sincronizar = async () => {
      if (ocupado || document.visibilityState !== "visible" || salvandoRef.current) return;
      const atual = rascunhoAtual.current;
      if (!atual?.id || atual.id !== idEditando) return;
      ocupado = true;
      try {
        const r = await sincronizarReuniao(atual.id, baseDe(atual), secaoParaPresenca);
        if (!ativo) return;
        setPresentesEditando({ id: atual.id, lista: r.presentes });
        // Ao vivo (apresentando), não mexe nos slides: só junta depois.
        if (r.mudou && !salvandoRef.current && apresentandoRef.current === null) await juntarRef.current(atual.id);
      } catch {
        /* sem conexão: tenta de novo na próxima */
      } finally {
        ocupado = false;
      }
    };
    void sincronizar();
    const t = setInterval(() => void sincronizar(), 3000);
    return () => {
      ativo = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idEditando, secaoParaPresenca]);
  usePedirMenuRecolhido(!!rascunho);
  const quemMaisEsta = useMemo(
    () => (idEditando && editandoJunto.id === idEditando ? editandoJunto.lista.map((p) => ({ ...p, cor: corDaPessoa(p.uid) })) : []),
    [idEditando, editandoJunto],
  );


  // Os slides seguem uma ordem própria (algum slide mudou de lugar sozinho, fora do bloco da seção)?
  const ordemPropria = !!rascunho?.ordemDosSlides?.length;
  const secoesDoPainel = useMemo(() => {
    const nomeDe = (sec: Rascunho["secoes"][number]) => nomeDaSecao(sec, rascunho?.livres.find((l) => l.id === sec.id), rascunho?.premios?.find((p) => p.id === sec.id));
    const secoes = rascunho?.secoes ?? [];
    const porSecao: SecaoDoPainel[] = secoes.map((sec) => ({
      id: sec.id,
      nome: nomeDe(sec),
      ativo: sec.ativo,
      slides: (slides ?? []).flatMap((sl, i) => (sl.secaoId === sec.id ? [{ indice: i, chave: sl.chave, rotulo: sl.rotulo ?? "", oculto: sl.oculto }] : [])),
      quem: quemMaisEsta.filter((p) => p.secao === sec.id),
    }));
    if (!ordemPropria || !slides) return porSecao;
    // Ordem própria: a lista segue os slides; uma seção que volta mais adiante aparece de novo ("continuação").
    const itens: SecaoDoPainel[] = trechosDaOrdem(slides).map((t) => {
      const sec = porSecao.find((x) => x.id === t.secaoId);
      return {
        id: t.parte ? `${t.secaoId}~${t.parte}` : t.secaoId,
        secaoId: t.secaoId,
        nome: `${sec?.nome ?? "Seção"}${t.parte ? " (continuação)" : ""}`,
        ativo: true,
        slides: t.chaves.map((k) => {
          const i = slides.findIndex((x) => x.chave === k);
          return { indice: i, chave: k, rotulo: slides[i]?.rotulo ?? "", oculto: slides[i]?.oculto };
        }),
        quem: t.parte ? [] : (sec?.quem ?? []),
      };
    });
    // Seções sem slide agora (ocultas, vazias): logo depois da seção que vinha antes delas no roteiro.
    porSecao.forEach((sec, i) => {
      if (sec.slides.length) return;
      let pos = 0;
      for (let j = i - 1; j >= 0; j--) {
        const k = itens.map((x) => x.secaoId ?? x.id).lastIndexOf(porSecao[j].id);
        if (k >= 0) {
          pos = k + 1;
          break;
        }
      }
      itens.splice(pos, 0, sec);
    });
    return itens;
  }, [rascunho, slides, quemMaisEsta, ordemPropria]);

  /** Arrastar no painel: sem ordem própria, muda a seção inteira; com ela, o trecho (e a ordem dos slides). */
  function moverNoPainel(de: number, para: number) {
    if (!rascunho) return;
    if (!ordemPropria) return acoes.mover(de, para);
    const itens = moverNaLista(secoesDoPainel, de, para);
    const ordem = itens.flatMap((x) => x.slides.map((s) => s.chave));
    const ids = [...new Set(itens.map((x) => x.secaoId ?? x.id))];
    atualizar({ secoes: ids.flatMap((id) => rascunho.secoes.filter((s) => s.id === id)), ordemDosSlides: ordem });
  }
  /** Classificação de slides: um slide muda de lugar sozinho. */
  function moverSlide(de: number, para: number) {
    if (!rascunho || !slides) return;
    const nova = moverNaLista(
      slides.map((s) => s.chave),
      de,
      para,
    );
    const naturais = [...slides].sort((a, b) => (a.natural ?? 0) - (b.natural ?? 0)).map((s) => s.chave);
    atualizar({ ordemDosSlides: ehOrdemNatural(nova, naturais) ? [] : nova });
  }
  /** Esconde (ou mostra) só um slide: continua no editor, sai do telão, do PDF e do PowerPoint. */
  function alternarSlideOculto(chave: string) {
    if (!rascunho) return;
    const atual = rascunho.slidesOcultos ?? [];
    const oculto = atual.includes(chave);
    atualizar({ slidesOcultos: oculto ? atual.filter((k) => k !== chave) : [...atual, chave] });
    show("success", oculto ? "O slide voltou para a apresentação." : "Slide oculto: ele fica aqui no editor, mas não aparece no telão, no PDF nem no PowerPoint.");
  }
  /** Sobe ou desce o slide aberto uma posição (só ele). */
  function moverSlideAtual(d: -1 | 1) {
    if (!slides?.[indiceAtual]) return;
    const para = indiceAtual + d;
    if (para < 0 || para >= slides.length) return;
    moverSlide(indiceAtual, para);
  }
  /** Volta a seguir a ordem das seções (do jeito que estão no roteiro). */
  function voltarOrdemDasSecoes() {
    if (!rascunho || !slides) return;
    // As seções ficam na ordem em que aparecem agora, para nada pular de lugar sem necessidade.
    atualizar({ secoes: secoesNaOrdem(rascunho.secoes, slides), ordemDosSlides: [] });
    show("success", "Os slides voltaram a seguir as seções. Cada seção fica junta, onde ela aparecia primeiro.");
  }

  function selecionarSlide(i: number) {
    const sl = slides?.[i];
    if (!sl) return;
    setSelecao({ secao: sl.secaoId ?? null, chave: sl.chave });
    document.getElementById(`miniatura-${sl.chave}`)?.scrollIntoView({ block: "nearest" });
  }
  function selecionarSecao(id: string) {
    const primeiro = slides?.find((x) => x.secaoId === id);
    setSelecao({ secao: id, chave: primeiro?.chave ?? null });
  }
  function irPorSeta(d: number) {
    if (!slides?.length) return;
    selecionarSlide(Math.min(slides.length - 1, Math.max(0, indiceAtual + d)));
  }
  /** Texto trocado clicando nele no slide. Vazio ou igual ao padrão: volta ao padrão. */
  function editarTextoNoSlide(chave: string, valor: string) {
    if (!rascunho) return;
    const novo = { ...(rascunho.textos ?? {}) };
    const padrao = chave in TEXTOS_PADRAO ? textoPadrao(chave as ChaveTexto, tema.estilo === "esportivo") : "";
    if (!valor || valor === padrao) delete novo[chave];
    else novo[chave] = valor;
    atualizar({ textos: novo });
  }
  /** Abre o painel de opções, rolando até uma parte dele ("fundo", "animacoes"…). */
  function abrirPainel(alvo: string | null = null) {
    setEditando(true);
    const modo = alvo === "animacoes" || alvo === "selecao" || alvo === "ideias" ? alvo : "auto";
    setModoDoPainel(modo);
    setAlvoDoPainel(modo === "auto" ? alvo : null);
    if (modo === "ideias" && iaLigada === null) iaDasIdeiasLigada().then(setIaLigada, () => setIaLigada(false));
  }
  function excluirSecao(id: string) {
    const i = rascunho?.secoes.findIndex((x) => x.id === id) ?? -1;
    const vizinha = rascunho?.secoes[i + 1] ?? rascunho?.secoes[i - 1];
    acoes.remover(id);
    setSelecao({ secao: vizinha?.id ?? null, chave: null });
    show("info", "Slide excluído. Para voltar, use Desfazer (Ctrl+Z).");
  }

  // Atalhos do PowerPoint: F5 apresenta do início, Shift+F5 deste slide, setas trocam o slide, Ctrl+D duplica.
  const atalhos = useRef({ irPorSeta, indiceAtual, secaoSelecionada, duplicar: acoes.duplicar, podeDuplicar: acoes.podeDuplicar, total: slides?.length ?? 0, desfazer, apresentar: (i: number) => setApresentando(i), moverSlide: moverSlideAtual });
  useEffect(() => {
    atalhos.current = { irPorSeta, indiceAtual, secaoSelecionada, duplicar: acoes.duplicar, podeDuplicar: acoes.podeDuplicar, total: slides?.length ?? 0, desfazer, apresentar: pedirApresentacao, moverSlide: moverSlideAtual };
  });
  useEffect(() => {
    if (apresentando !== null) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.closest("input, textarea, select, [contenteditable=true], [role=dialog], [role=listbox], [role=menu]") || alvo.isContentEditable)) return;
      const a = atalhos.current;
      if (e.key === "Escape") {
        setParteEscolhida({ chave: null, caminho: null });
        setEditando(false);
      } else if (e.key === "F5" && a.total > 0) {
        e.preventDefault();
        a.apresentar(e.shiftKey ? a.indiceAtual : 0);
      } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && e.altKey && !e.ctrlKey && !e.metaKey) {
        // Alt+setas: o slide aberto muda de lugar sozinho.
        e.preventDefault();
        a.moverSlide(e.key === "ArrowDown" ? 1 : -1);
      } else if ((e.key === "ArrowDown" || e.key === "PageDown") && !e.altKey) {
        e.preventDefault();
        a.irPorSeta(1);
      } else if ((e.key === "ArrowUp" || e.key === "PageUp") && !e.altKey) {
        e.preventDefault();
        a.irPorSeta(-1);
      } else if ((e.key === "z" || e.key === "Z") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        a.desfazer(e.shiftKey);
      } else if ((e.key === "y" || e.key === "Y") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        a.desfazer(true);
      } else if ((e.key === "d" || e.key === "D") && (e.ctrlKey || e.metaKey) && a.secaoSelecionada && a.podeDuplicar(a.secaoSelecionada)) {
        e.preventDefault();
        a.duplicar(a.secaoSelecionada);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [apresentando]);

  // Retrospectivas ligadas no roteiro: as fotos ficam guardadas neste computador (nunca vão ao portal).
  const retrospectivas = useMemo(
    () => (rascunho?.livres ?? []).filter((l) => l.layout === "retrospectiva" && rascunho?.secoes.some((x) => x.id === l.id && x.ativo)).map((l) => ({ id: l.id, titulo: l.titulo })),
    [rascunho?.livres, rascunho?.secoes],
  );
  const versaoRetro = useRetrospectivasGuardadas(useMemo(() => retrospectivas.map((x) => x.id), [retrospectivas]));
  // Vídeos escolhidos no computador: só tocam no computador onde estão guardados.
  const videosLocais = useMemo(() => {
    const ativos = new Set((rascunho?.secoes ?? []).filter((x) => x.ativo).map((x) => x.id));
    const todos = [
      ...(rascunho?.livres ?? []).filter((l) => ativos.has(l.id)).flatMap((l) => l.elementos ?? []),
      ...Object.values(rascunho?.camadas ?? {}).flatMap((c) => c.elementos ?? []),
    ];
    return todos.flatMap((e) => (e.tipo === "video" && e.fonte === "local" && e.videoId ? [{ id: e.videoId, nome: e.titulo }] : []));
  }, [rascunho?.livres, rascunho?.secoes, rascunho?.camadas]);
  const videosQueFaltam = useVideosLocaisQueFaltam(useMemo(() => videosLocais.map((v) => v.id), [videosLocais]));

  const verificacoes = useMemo(() => {
    if (!calculo || !rascunho || !dados.eventos || !dados.lancamentos) return null;
    // Quem aparece com foto nos slides que vão ao telão (pódio, novos, destaques, aniversariantes).
    type Pessoa = { id: string; nome: string; fotoVersao?: number };
    const naTela = calculo.slides.flatMap((sl): Pessoa[] =>
      sl.tipo === "podio"
        ? sl.podio.flatMap((d) => d.atletas)
        : sl.tipo === "novos" || sl.tipo === "aniversariantes"
          ? sl.atletas
          : sl.tipo === "destaques"
            ? sl.itens.map((d) => d.atleta)
            : sl.tipo === "premio"
              ? sl.colocados.map((c) => c.atleta)
              : [],
    );
    const vistos = new Set<string>();
    const semFoto = naTela.filter((a) => !a.fotoVersao && !vistos.has(a.id) && vistos.add(a.id)).map((a) => ({ id: a.id, nome: a.nome }));
    const lista = verificarAntesDeApresentar({ reuniao: rascunho, eventos: dados.eventos, lancamentos: dados.lancamentos, semFoto, hoje, podeEnquete });
    // Retrospectiva sem fotos neste computador: o slide abre vazio no telão.
    for (const x of retrospectivas) {
      if (itensCarregados(x.id) > 0) continue;
      lista.push({
        id: `retro-${x.id}`,
        nivel: "atencao",
        texto: `A retrospectiva${x.titulo ? ` “${x.titulo}”` : ""} está sem fotos neste computador`,
        detalhe: "As fotos não vão para o portal: escolha a pasta no slide, neste computador, antes de apresentar. Depois disso elas ficam guardadas aqui, mesmo recarregando a página.",
      });
    }
    if (videosQueFaltam.length) {
      const nomes = videosLocais.filter((v) => videosQueFaltam.includes(v.id)).map((v) => `“${v.nome || "sem nome"}”`);
      lista.push({
        id: "videos-locais",
        nivel: "atencao",
        texto: videosQueFaltam.length === 1 ? `O vídeo ${nomes[0]} não está neste computador` : `${videosQueFaltam.length} vídeos não estão neste computador`,
        detalhe: `Vídeos escolhidos no computador ficam só no navegador onde foram escolhidos. Para tocar aqui, selecione o vídeo no slide e use Trocar vídeo › Escolher arquivo.${videosQueFaltam.length > 1 ? ` Faltam: ${nomes.join(", ")}.` : ""}`,
      });
    }
    // Números fechados não mudam até o comitê atualizar: o aviso de "período correndo" não vale.
    return rascunho.numerosAte ? lista.filter((v) => v.id !== "periodo") : lista;
    // versaoRetro: recalcula quando as fotos da retrospectiva chegam ou saem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calculo, rascunho, dados.eventos, dados.lancamentos, hoje, podeEnquete, retrospectivas, versaoRetro, videosQueFaltam, videosLocais]);

  /** O que entrou depois do fechamento dos números (null = números ao vivo). */
  const mudancas = useMemo(
    () => (rascunho?.numerosAte && dados.lancamentos && dados.mensais ? mudancasDesde(dados.lancamentos, dados.mensais, rascunho.numerosAte, rascunho.periodo.fim) : null),
    [rascunho?.numerosAte, rascunho?.periodo.fim, dados.lancamentos, dados.mensais],
  );

  /** Fecha (ou atualiza) os números: relê tudo do servidor e guarda o instante. */
  async function fecharNumeros() {
    setFechandoNumeros(true);
    const instante = new Date().toISOString();
    try {
      await dados.recarregar();
      atualizar({ numerosAte: instante, numerosFechadosPorNome: eu.nome });
      setAvisoMudancasVisto(null);
      show("success", rascunho?.numerosAte ? "Números atualizados até agora e fechados de novo." : "Números fechados. Os slides ficam assim até você atualizar.");
    } catch {
      show("error", "Não foi possível reler os lançamentos agora. Tente novamente.");
    } finally {
      setFechandoNumeros(false);
    }
  }
  function reabrirNumeros() {
    atualizar({ numerosAte: null, numerosFechadosPorNome: null });
    show("info", "Números ao vivo de novo: cada lançamento muda os slides.");
  }

  /** Tira alguém desta apresentação (o próximo sobe). Ctrl+Z desfaz. */
  function tirarDaApresentacao(p: { id: string; nome: string }) {
    if (!rascunho) return;
    atualizar({ excluidos: [...new Set([...(rascunho.excluidos ?? []), p.id])] });
    show("success", `${p.nome.split(" ")[0]} saiu desta apresentação. Para desfazer, Ctrl+Z ou "Fora da apresentação".`);
  }

  async function baixarPptx() {
    if (!calculo || !rascunho) return;
    setFormato("pptx");
    setExportando(0);
    try {
      await new Promise((r) => setTimeout(r, 400));
      // Um nó por slide que vai à apresentação (os ocultos ficam de fora), na mesma ordem.
      const nos = aVista.map((i) => nosPdf.current[i]);
      const { gerarPptxDosSlides } = await import("@/lib/pptxReuniao");
      await gerarPptxDosSlides({
        slides: aVista.map((i) => calculo.slides[i]),
        nos,
        notas: (k) => notaDoSlide(aVista[k] ?? 0),
        animacoes: tema.animacoes,
        transicao: tema.transicao,
        revelaNoClique: (k) => passosDoSlide(calculo.slides[aVista[k] ?? 0], tema) > 0,
        titulo: rascunho.titulo,
        nomeArquivo: `reuniao-resultados-${slug(rascunho.periodo.nome)}-${rascunho.periodo.inicio.slice(0, 4)}.pptx`,
        onProgresso: setExportando,
      });
      show("success", "PowerPoint gerado, com os textos editáveis. Se as letras aparecerem diferentes, instale as fontes do botão Fontes.");
    } catch {
      show("error", "Não foi possível gerar o PowerPoint agora. Tente novamente.");
    } finally {
      setExportando(null);
    }
  }

  async function baixarPdf() {
    if (!calculo || !rascunho) return;
    setFormato("pdf");
    setExportando(0);
    try {
      // Espera os slides fora da tela renderizarem (fotos e QR já em cache).
      await new Promise((r) => setTimeout(r, 400));
      // Os slides ocultos ficam de fora do PDF.
      const nos = aVista.map((i) => nosPdf.current[i]).filter((n): n is HTMLDivElement => !!n);
      await gerarPdfDosSlides(nos, `reuniao-resultados-${slug(rascunho.periodo.nome)}-${rascunho.periodo.inicio.slice(0, 4)}.pdf`, setExportando);
      show("success", "PDF gerado.");
    } catch {
      show("error", "Não foi possível gerar o PDF agora. Tente novamente.");
    } finally {
      setExportando(null);
    }
  }

  // Notas do apresentador: uma por seção do roteiro (vale para todas as páginas dela).
  function notaDoSlide(i: number) {
    const secaoId = calculo?.slides[i]?.secaoId;
    return secaoId ? (rascunho?.notas?.[secaoId] ?? "") : "";
  }
  function mudarNota(i: number, texto: string) {
    const secaoId = calculo?.slides[i]?.secaoId;
    if (!secaoId) return;
    atualizar({ notas: { ...(rascunhoAtual.current?.notas ?? {}), [secaoId]: texto } });
  }
  /** Seção do roteiro do slide, para o relógio "nesta parte" da tela do apresentador. */
  function secaoDoSlide(i: number) {
    const secaoId = calculo?.slides[i]?.secaoId;
    const sec = secaoId ? rascunho?.secoes.find((x) => x.id === secaoId) : undefined;
    if (!sec || !rascunho) return null;
    return { id: sec.id, nome: nomeDaSecao(sec, rascunho.livres.find((l) => l.id === sec.id), rascunho.premios?.find((p) => p.id === sec.id)), minutos: rascunho.tempos?.[sec.id] };
  }
  const minutosPlanejados = rascunho
    ? rascunho.secoes.filter((x) => x.ativo).reduce((soma, x) => soma + (rascunho.tempos?.[x.id] ?? 0), 0)
    : 0;

  /** Enquete: publica a pergunta como pesquisa (sem aviso no celular) e guarda o id no slide. */
  async function abrirEnquete(livreId: string, pergunta: string, opcoes: string[]) {
    if (opcoes.length < 2) {
      show("error", "A enquete precisa de pelo menos 2 opções.");
      return;
    }
    try {
      const ref = doc(collection(db, "pesquisas"));
      const agora = new Date();
      const dados = pesquisaDaEnquete({ id: ref.id, pergunta, opcoes, agora, uid, nome: eu.nome });
      await setDoc(ref, {
        ...dados,
        abreEmTs: Timestamp.fromDate(new Date(dados.abreEm)),
        fechaEmTs: Timestamp.fromDate(new Date(dados.fechaEm)),
        criadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp(),
      });
      const atual = rascunhoAtual.current;
      if (atual) atualizar({ livres: atual.livres.map((l) => (l.id === livreId ? { ...l, pesquisaId: ref.id } : l)) });
    } catch {
      show("error", "Não foi possível abrir a votação. Confira se você tem a permissão Pesquisas.");
    }
  }
  async function mudarFimDaEnquete(pesquisaId: string, fim: Date) {
    try {
      await updateDoc(doc(db, "pesquisas", pesquisaId), { fechaEm: fim.toISOString(), fechaEmTs: Timestamp.fromDate(fim), atualizadoEm: serverTimestamp() });
    } catch {
      show("error", "Não foi possível mudar a votação agora.");
    }
  }

  function acaoDoSlide(i: number): AcaoDoSlide | null {
    const sl = calculo?.slides[i];
    if (sl?.tipo === "enquete") {
      if (!podeEnquete) return { rotulo: "Precisa da permissão Pesquisas", executar: () => undefined, desabilitado: true };
      const e = sl.pesquisaId ? enquetes[sl.pesquisaId] : undefined;
      if (!sl.pesquisaId || (e && !e.pesquisa)) return { rotulo: "Abrir votação", executar: () => void abrirEnquete(sl.livreId, sl.pergunta, sl.opcoes) };
      if (!e) return { rotulo: "Carregando…", executar: () => undefined, desabilitado: true };
      if (e.situacao === "aberta") return { rotulo: "Encerrar votação", executar: () => void mudarFimDaEnquete(sl.pesquisaId!, new Date()) };
      return { rotulo: "Reabrir votação", executar: () => void mudarFimDaEnquete(sl.pesquisaId!, new Date(Date.now() + DURACAO_ENQUETE_MS)) };
    }
    if (sl?.tipo !== "sorteio") return null;
    const r = rodadaDoSorteio;
    if (r.encerrado) return { rotulo: r.sorteados.length ? "Sorteio encerrado" : "Ninguém para sortear", executar: () => undefined, desabilitado: true };
    return {
      rotulo: configSorteio.separar !== "nao" && r.grupo ? `Sortear · ${r.grupo.rotulo}` : sorteio.estado.ganhadores.length ? "Sortear de novo" : "Sortear",
      executar: () => sorteio.sortear(r.elegiveis),
      desabilitado: sorteio.girando || r.elegiveis.length === 0,
    };
  }

  const resumoAtletas =
    calculo && rascunho
      ? resumoParaAtletas({
          periodo: rascunho.periodo,
          corrida: calculo.corrida,
          bicicleta: calculo.bicicleta,
          destaques: calculo.itensDestaque,
          desafios: calculo.desafiosDoPeriodo,
          novos: calculo.novos.length,
          parcial: hoje <= rascunho.periodo.fim,
        })
      : null;

  // Slide personalizado aberto no editor: o que está selecionado e como mudar os elementos.
  const livreDaSecao = secaoSelecionada ? rascunho?.livres.find((l) => l.id === secaoSelecionada) : undefined;
  const livrePersonalizado = livreDaSecao?.layout === "personalizado" && calculo?.slides[indiceAtual]?.tipo === "personalizado" ? livreDaSecao : undefined;
  // Slide pronto: a camada livre dele (elementos por cima e partes escondidas), pela chave do slide.
  const slideNoEditor = calculo?.slides[indiceAtual];
  const chaveCamada = !livrePersonalizado && slideNoEditor && slideNoEditor.tipo !== "personalizado" ? slideNoEditor.chave : null;
  const camadaAtual: CamadaDoSlide = (chaveCamada && rascunho?.camadas?.[chaveCamada]) || { elementos: [] };
  const elementosNoEditor = livrePersonalizado ? (livrePersonalizado.elementos ?? []) : camadaAtual.elementos;
  const editavel = !!livrePersonalizado || !!chaveCamada;
  const escondendoAqui = !!chaveCamada && escondendo === chaveCamada;
  const parteSel = chaveCamada && !escondendoAqui && parteEscolhida.chave === chaveCamada ? parteEscolhida.caminho : null;
  const escalaDaParte = parteSel ? (camadaAtual.ajustes?.[parteSel] ?? 1) : 1;
  const elementoSel = editavel && elementoEscolhido.secao === secaoSelecionada ? elementoEscolhido.id : null;
  const outrosSel = elementoSel && outrosEscolhidos.secao === secaoSelecionada ? outrosEscolhidos.ids : [];
  const textoEmEdicao = editavel && textoNoSlide.secao === secaoSelecionada ? textoNoSlide.id : null;
  const escolherElemento = (id: string | null) => {
    setElementoEscolhido({ secao: secaoSelecionada, id });
    setOutrosEscolhidos({ secao: null, ids: [] });
    if (id) setParteEscolhida({ chave: null, caminho: null });
    // Selecionar mostra a aba "Formatar" (menos em Animações, onde se escolhe o efeito do selecionado).
    if (id && aba !== "animacoes") setFormatarAberto(true);
  };
  const escreverNoSlide = (id: string | null) => setTextoNoSlide({ secao: secaoSelecionada, id });

  // Animações › Visualizar: toca o slide no próprio editor, clique a clique.
  // Trocar de slide para a animação.
  const visualizando = visualizacao?.indice === indiceAtual ? visualizacao : null;
  const passosDoVisualizar = visualizando && calculo ? passosDoSlide(calculo.slides[indiceAtual], tema) : 0;
  function visualizarAnimacao() {
    escolherElemento(null);
    escreverNoSlide(null);
    setParteEscolhida({ chave: null, caminho: null });
    setVisualizando({ passo: 0, vez: Date.now(), indice: indiceAtual });
  }
  function abrirGrade() {
    escolherElemento(null);
    escreverNoSlide(null);
    setParteEscolhida({ chave: null, caminho: null });
    setVisualizando(null);
    setVista("grade");
  }
  useEffect(() => {
    if (!visualizando) return;
    // Cada clique espera a entrada anterior terminar; no fim, volta a editar.
    const fim = visualizando.passo >= passosDoVisualizar;
    const t = window.setTimeout(() => setVisualizando(fim ? null : { ...visualizando, passo: visualizando.passo + 1 }), fim ? 2200 : visualizando.passo === 0 ? 1800 : 1400);
    return () => window.clearTimeout(t);
  }, [visualizando, passosDoVisualizar]);
  useEffect(() => {
    if (!visualizando && vista === "normal") return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (visualizando) setVisualizando(null);
      else if (!(e.target as HTMLElement | null)?.closest?.("[role=dialog], [role=menu], [role=listbox]")) setVista("normal");
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [visualizando, vista]);
  // Parte escolhida do slide pronto, como objeto do PowerPoint: setas movem, Delete esconde, Esc solta.
  const atalhosDaParte = useRef<{ mover: (dx: number, dy: number) => void; esconder: () => void; soltar: () => void } | null>(null);
  useEffect(() => {
    atalhosDaParte.current = parteSel && !elementoSel ? { mover: (dx, dy) => moverParte(parteSel, dx, dy), esconder: esconderParteEscolhida, soltar: () => setParteEscolhida({ chave: null, caminho: null }) } : null;
  });
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const a = atalhosDaParte.current;
      if (!a || e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest("input, textarea, select, [contenteditable='true'], [contenteditable='plaintext-only']")) return;
      const passo = e.shiftKey ? 50 : 10;
      const setas: Record<string, [number, number]> = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] };
      if (setas[e.key]) {
        e.preventDefault();
        e.stopPropagation();
        a.mover(...setas[e.key]);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        a.esconder();
      } else if (e.key === "Escape") a.soltar();
    };
    // Na captura: as setas sozinhas também trocam de slide; com uma parte escolhida, movem a parte.
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, []);
  function mudarLivre(l: SlideLivre) {
    if (!rascunho) return;
    atualizar({ livres: rascunho.livres.map((x) => (x.id === l.id ? l : x)) });
  }
  function mudarCamada(c: CamadaDoSlide) {
    if (!rascunho || !chaveCamada) return;
    const ordem = validarOrdem(c.ordemEntrada, c.elementos);
    const ajustes = Object.fromEntries(Object.entries(c.ajustes ?? {}).filter(([, v]) => v !== 1));
    const temAjustes = Object.keys(ajustes).length > 0;
    const textos = textosTrocadosValidos(c.textos);
    const temTextos = Object.keys(textos).length > 0;
    const posicoes = posicoesValidas(c.posicoes);
    const temPosicoes = Object.keys(posicoes).length > 0;
    const limpa: CamadaDoSlide = {
      elementos: c.elementos,
      ...(ordem.length ? { ordemEntrada: ordem } : {}),
      ...(c.ocultos?.length ? { ocultos: c.ocultos } : {}),
      ...(temAjustes ? { ajustes } : {}),
      ...(temTextos ? { textos } : {}),
      ...(temPosicoes ? { posicoes } : {}),
    };
    const resto = Object.fromEntries(Object.entries(rascunho.camadas ?? {}).filter(([k]) => k !== chaveCamada));
    atualizar({ camadas: limpa.elementos.length || limpa.ocultos?.length || temAjustes || temTextos || temPosicoes ? { ...resto, [chaveCamada]: limpa } : resto });
  }
  const [textoClicado, setTextoClicado] = useState<HTMLElement | null>(null);
  /** Texto do slide pronto trocado clicando nele (vazio = volta ao automático). */
  function mudarTextoDoSlide(caminho: string, texto: string) {
    const textos = { ...(camadaAtual.textos ?? {}) };
    if (texto.trim()) textos[caminho] = texto.trim();
    else delete textos[caminho];
    mudarCamada({ ...camadaAtual, textos });
  }
  /** Começa a escrever num texto do slide pronto (dois cliques ou "Mudar o texto"). */
  function escreverNoTextoPronto(el: HTMLElement) {
    const raiz = raizDoSlide(document.querySelector<HTMLElement>("[data-camada-edicao]"));
    const caminho = raiz ? caminhoDe(raiz, el) : null;
    if (!caminho) return;
    escreverNoTexto(el, (t) => {
      if (t !== null) mudarTextoDoSlide(caminho, t);
    });
  }
  const areaDoSlide = useRef<HTMLDivElement>(null);
  /** O texto num ponto da tela: o fixo (com edição própria) ou qualquer outro do slide pronto. */
  function textoEm(x: number, y: number): { el: HTMLElement; fixo: boolean } | null {
    const fixo = document.elementsFromPoint(x, y).find((n) => n.closest(".texto-no-slide"))?.closest<HTMLElement>(".texto-no-slide");
    if (fixo) return { el: fixo, fixo: true };
    const raiz = raizDoSlide(areaDoSlide.current?.querySelector<HTMLElement>("[data-camada-edicao]") ?? null);
    const el = raiz ? textoNoPonto(raiz, x, y) : null;
    return el ? { el, fixo: false } : null;
  }
  /** Escreve no texto do ponto (dois cliques). Devolve se achou um texto. */
  function escreverNoPonto(x: number, y: number) {
    const t = textoEm(x, y);
    if (!t) return false;
    if (t.fixo) cursorNoPonto(t.el, x, y);
    else escreverNoTextoPronto(t.el);
    return true;
  }
  /**
   * Clique (sem arrastar) na parte já escolhida, como no PowerPoint: se ela é
   * um texto, começa a escrever; senão, escolhe o pedaço de dentro.
   */
  function cliqueNaParte(x: number, y: number) {
    if (!parteSel || !chaveCamada || !areaDoSlide.current) return;
    const t = textoEm(x, y);
    const no = noDaParte(parteSel);
    if (t && no && (no === t.el || t.el.contains(no) || (no.contains(t.el) && textosDentro(no).length + no.querySelectorAll(".texto-no-slide").length <= 1))) {
      if (t.fixo) cursorNoPonto(t.el, x, y);
      else escreverNoTextoPronto(t.el);
      return;
    }
    const caminho = parteNoPonto(areaDoSlide.current, x, y, parteSel);
    setParteEscolhida({ chave: chaveCamada, caminho });
    setTextoClicado(t?.el ?? null);
  }
  /** Volta os textos trocados dentro da parte ao automático. */
  function textosOriginaisDaParte(caminho: string) {
    const textos = Object.fromEntries(Object.entries(camadaAtual.textos ?? {}).filter(([c]) => c !== caminho && !c.startsWith(`${caminho}.`)));
    mudarCamada({ ...camadaAtual, textos });
  }
  /** Tamanho da parte escolhida de um slide pronto (1 = original). */
  function mudarEscalaDaParte(escala: number) {
    if (!parteSel) return;
    mudarCamada({ ...camadaAtual, ajustes: { ...(camadaAtual.ajustes ?? {}), [parteSel]: escala } });
  }
  /** Arrastou a parte (ou andou com as setas): soma ao deslocamento que ela já tinha. */
  function moverParte(caminho: string, dx: number, dy: number) {
    const atual = camadaAtual.posicoes?.[caminho] ?? { dx: 0, dy: 0 };
    mudarCamada({ ...camadaAtual, posicoes: { ...(camadaAtual.posicoes ?? {}), [caminho]: { dx: atual.dx + dx, dy: atual.dy + dy } } });
  }
  /** Tamanho e lugar originais da parte (e os textos automáticos dela). */
  function parteOriginal(caminho: string) {
    const semEla = <T,>(r: Record<string, T> | undefined) => Object.fromEntries(Object.entries(r ?? {}).filter(([c]) => c !== caminho));
    mudarCamada({ ...camadaAtual, ajustes: semEla(camadaAtual.ajustes), posicoes: semEla(camadaAtual.posicoes) });
  }
  function esconderParteEscolhida() {
    if (!parteSel) return;
    const ocultos = camadaAtual.ocultos ?? [];
    if (!ocultos.includes(parteSel) && ocultos.length < MAX_OCULTOS) mudarCamada({ ...camadaAtual, ocultos: [...ocultos, parteSel] });
    setParteEscolhida({ chave: null, caminho: null });
  }
  function mudarElementos(novos: ElementoSlide[]) {
    if (livrePersonalizado) {
      const ordem = validarOrdem(livrePersonalizado.ordemEntrada, novos);
      mudarLivre({ ...livrePersonalizado, elementos: novos, ordemEntrada: ordem.length ? ordem : undefined });
    } else if (chaveCamada) mudarCamada({ ...camadaAtual, elementos: novos });
  }
  function alternarParte(caminho: string) {
    const ocultos = camadaAtual.ocultos ?? [];
    if (!ocultos.includes(caminho) && ocultos.length >= MAX_OCULTOS) return;
    mudarCamada({ ...camadaAtual, ocultos: ocultos.includes(caminho) ? ocultos.filter((x) => x !== caminho) : [...ocultos, caminho] });
  }
  /** Vários escolhidos (Shift + clique, laço, Ctrl+A): o primeiro é o principal. */
  const selecionarVarios = (ids: string[]) => {
    setElementoEscolhido({ secao: secaoSelecionada, id: ids[0] ?? null });
    setOutrosEscolhidos({ secao: secaoSelecionada, ids: ids.slice(1) });
    if (ids.length) {
      setParteEscolhida({ chave: null, caminho: null });
      if (aba !== "animacoes") setFormatarAberto(true);
    }
  };
  // As mesmas ações para a faixa de opções (Inserir, Formatar, Animações) e para o painel.
  const ferramentas = useAcoesDosElementos({
    outros: outrosSel,
    onSelecionarVarios: selecionarVarios,
    livre: livrePersonalizado ?? { id: chaveCamada ?? "-", elementos: elementosNoEditor, ordemEntrada: camadaAtual.ordemEntrada },
    selecionado: elementoSel,
    onSelecionar: escolherElemento,
    onChange: (l) => {
      if (livrePersonalizado) mudarLivre({ ...livrePersonalizado, ...l });
      else if (chaveCamada) mudarCamada({ ...camadaAtual, elementos: l.elementos ?? [], ordemEntrada: l.ordemEntrada });
    },
    aoColarImagem: (id) => {
      if (iaLigada) setSugestaoDeTabela(id);
    },
  });
  // A IA está ligada? (para sugerir transformar prints em tabela)
  useEffect(() => {
    if (!pode) return;
    let vivo = true;
    iaDasIdeiasLigada().then(
      (v) => vivo && setIaLigada(v),
      () => vivo && setIaLigada(false),
    );
    return () => {
      vivo = false;
    };
  }, [pode]);
  // A sugestão some sozinha depois de um tempo.
  useEffect(() => {
    if (!sugestaoDeTabela) return;
    const t = window.setTimeout(() => setSugestaoDeTabela(null), 20_000);
    return () => window.clearTimeout(t);
  }, [sugestaoDeTabela]);
  /** Imagem do slide → tabela editável (lida pela IA, com revisão). */
  function virarTabela(id: string) {
    const el = elementosNoEditor.find((x) => x.id === id);
    if (el?.tipo !== "imagem" || !el.imagemId) return;
    const src = imagens[el.imagemId];
    if (!src) {
      show("info", "A imagem ainda está carregando. Tente de novo em instantes.");
      return;
    }
    setSugestaoDeTabela(null);
    setPrintParaTabela({ id, imagem: src });
  }
  function aplicarTabelaDoPrint(dados: DadosDaTabela, ladoALado: boolean) {
    const alvo = printParaTabela;
    setPrintParaTabela(null);
    const img = alvo && elementosNoEditor.find((x) => x.id === alvo.id);
    const base = novoElemento("tabela", { tabela: dados });
    if (base.tipo !== "tabela") return;
    const tabela = { ...base, disposicao: ladoALado ? ("lado" as const) : base.disposicao };
    // No lugar da imagem: centrada onde ela estava.
    const novo = img ? limitarCaixa({ ...tabela, x: Math.round(img.x + img.l / 2 - tabela.l / 2), y: Math.round(img.y + img.a / 2 - tabela.a / 2) }) : tabela;
    mudarElementos(img ? elementosNoEditor.map((x) => (x.id === img.id ? novo : x)) : [...elementosNoEditor, novo]);
    escolherElemento(novo.id);
    show("success", "Pronto: a imagem virou uma tabela editável.");
  }
  // Ctrl+V no slide: imagem (print), o elemento copiado aqui ou texto de fora.
  const ferramentasAtuais = useRef(ferramentas);
  useEffect(() => {
    ferramentasAtuais.current = ferramentas;
  });
  const podeColarNoSlide = editavel && !escondendoAqui && apresentando === null;
  useEffect(() => {
    if (!podeColarNoSlide) return;
    const aoColar = (e: ClipboardEvent) => {
      const alvo = e.target instanceof HTMLElement ? e.target : null;
      if (alvo && (alvo.closest("input, textarea, select, [role=dialog]") || alvo.isContentEditable)) return;
      if (colarNoSlide(e, ferramentasAtuais.current)) e.preventDefault();
    };
    window.addEventListener("paste", aoColar);
    return () => window.removeEventListener("paste", aoColar);
  }, [podeColarNoSlide]);
  // Arrastando um arquivo por cima do slide (mostra onde vai cair).
  const [soltando, setSoltando] = useState(false);
  /** Ponto do slide (1920 × 1080) sob o mouse. */
  const pontoNoSlide = (dentro: HTMLElement, x: number, y: number) => {
    const r = dentro.querySelector("[data-camada-edicao]")?.getBoundingClientRect();
    if (!r || !r.width) return undefined;
    const k = r.width / 1920;
    return { x: (x - r.left) / k, y: (y - r.top) / k };
  };
  // Ideias de design do slide personalizado aberto (só calcula com o painel delas aberto).
  const vendoIdeias = editando && modoDoPainel === "ideias" && !!livrePersonalizado;
  const elementosDoLivre = livrePersonalizado?.elementos;
  const ideias = useMemo(() => (vendoIdeias && elementosDoLivre ? ideiasDeDesign(elementosDoLivre) : []), [vendoIdeias, elementosDoLivre]);

  // Aviso discreto: o slide tem um problema de arrumação → sugere as ideias de design.
  // Só depois de o problema ficar parado um pouco (não pisca enquanto se arrasta),
  // uma vez por slide, e dá para desligar de vez.
  const [avisoDeIdeias, setAvisoDeIdeias] = useState<{ chave: string | null; dispensados: string[]; desligado: boolean }>(() => ({
    chave: null,
    dispensados: [],
    desligado: typeof window !== "undefined" && window.localStorage.getItem("reuniao.avisoDeIdeias") === "desligado",
  }));
  const problemaDoSlide = useMemo(() => {
    if (!elementosDoLivre || elementosDoLivre.length < 2) return null;
    const p = problemasDeDesign(elementosDoLivre).filter((x) => x !== "pequeno");
    return p.includes("sobreposto") ? "sobreposto" : (p[0] ?? null);
  }, [elementosDoLivre]);
  const chaveDoAviso = problemaDoSlide && livrePersonalizado ? `${livrePersonalizado.id}:${problemaDoSlide}` : null;
  const podeAvisar = !!chaveDoAviso && editavel && !avisoDeIdeias.desligado && !avisoDeIdeias.dispensados.includes(livrePersonalizado?.id ?? "") && !vendoIdeias && !elementoSel && !textoEmEdicao;
  useEffect(() => {
    if (!podeAvisar) return;
    const t = window.setTimeout(() => setAvisoDeIdeias((a) => ({ ...a, chave: chaveDoAviso })), 1500);
    return () => window.clearTimeout(t);
  }, [podeAvisar, chaveDoAviso]);
  const mostrarAvisoDeIdeias = podeAvisar && avisoDeIdeias.chave === chaveDoAviso;
  const dispensarAvisoDeIdeias = (deVez: boolean) => {
    const id = livrePersonalizado?.id ?? "";
    if (deVez) window.localStorage.setItem("reuniao.avisoDeIdeias", "desligado");
    setAvisoDeIdeias((a) => ({ chave: null, dispensados: [...a.dispensados, id], desligado: a.desligado || deVez }));
  };
  const TEXTO_DO_AVISO: Record<string, string> = {
    sobreposto: "Há blocos um em cima do outro.",
    cortado: "Um texto não cabe na caixa.",
    fora: "Um elemento está saindo do slide.",
  };
  const ideiasDaIAAqui = ideiasDaIA.secao === secaoSelecionada ? ideiasDaIA : { lista: [], carregando: false, erro: null };
  async function pedirIdeiasAIA() {
    if (!livrePersonalizado?.elementos?.length) return;
    const secao = secaoSelecionada;
    const els = livrePersonalizado.elementos;
    setIdeiasDaIA({ secao, lista: [], carregando: true, erro: null });
    try {
      const propostas = await pedirIdeiasDaIA(els);
      const lista = propostas.map((p, i) => ideiaDaProposta(els, p, i)).filter((x): x is Ideia => !!x);
      setIdeiasDaIA({ secao, lista, carregando: false, erro: lista.length ? null : "A IA não trouxe ideias que caibam no slide. Tente de novo." });
    } catch (e) {
      setIdeiasDaIA({ secao, lista: [], carregando: false, erro: e instanceof Error ? e.message : "Não foi possível pedir ideias à IA." });
    }
  }
  const abaVisivel: AbaDoEditor = formatarAberto && (ferramentas.sel || parteSel) ? "formatar" : aba;
  // Rola o painel até a parte pedida ("Formatar fundo", "Painel de animação").
  useEffect(() => {
    if (!editando || !alvoDoPainel) return;
    const id = window.requestAnimationFrame(() => {
      document.querySelector(`[data-painel-do-editor] [data-painel="${alvoDoPainel}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
      setAlvoDoPainel(null);
    });
    return () => window.cancelAnimationFrame(id);
  }, [editando, alvoDoPainel]);
  // Duplo clique, Enter ou F2: o texto vira editável no slide; a tabela abre os dados.
  const editarNoSlide = (id: string) => (elementosNoEditor.find((x) => x.id === id)?.tipo === "tabela" ? ferramentas.editarTabela(id) : escreverNoSlide(id));
  useAtalhosDoPersonalizado({
    ativo: editavel && !escondendoAqui && apresentando === null,
    elementos: elementosNoEditor,
    selecionado: elementoSel,
    onSelecionar: escolherElemento,
    onEditarTexto: editarNoSlide,
    onMudar: mudarElementos,
    outros: outrosSel,
    onSelecionarVarios: selecionarVarios,
  });

  const fecharMenu = useCallback(() => setMenu(null), []);

  /** Ações do slide escolhido (menu do slide e das miniaturas). */
  function itensDoSlide(): ItemDoMenu[] {
    const s = secaoAtual;
    return [
      { rotulo: "Novo slide", icone: <Plus />, onClick: () => setGaleria(true) },
      { rotulo: "Duplicar slide", icone: <Copy />, onClick: () => s && acoes.duplicar(s.id), disabled: !s || !acoes.podeDuplicar(s.id) },
      // Seção com vários slides: dá para esconder só este (os outros continuam).
      ...(s?.ativo !== false && slideAtual && (slides ?? []).filter((x) => x.secaoId === slideAtual.secaoId).length > 1
        ? [
            { rotulo: slideAtual.oculto ? "Mostrar este slide" : "Ocultar só este slide", icone: slideAtual.oculto ? <Eye /> : <EyeOff />, onClick: () => alternarSlideOculto(slideAtual.chave) },
            { rotulo: "Ocultar a seção inteira", icone: <EyeOff />, onClick: () => s && acoes.mostrar(s.id, false), disabled: !s },
          ]
        : [{ rotulo: s?.ativo === false ? "Mostrar slide" : slideAtual?.oculto ? "Mostrar este slide" : "Ocultar slide", icone: s?.ativo === false || slideAtual?.oculto ? <Eye /> : <EyeOff />, onClick: () => (slideAtual?.oculto ? alternarSlideOculto(slideAtual.chave) : s && acoes.mostrar(s.id, !s.ativo)), disabled: !s }]),
      { rotulo: "Excluir slide", icone: <Trash2 />, onClick: () => s && excluirSecao(s.id), disabled: !s || !acoes.podeRemover(s.id), perigo: true },
      "separador",
      // Só este slide (fora do bloco da seção): a apresentação passa a ter ordem própria.
      { rotulo: "Subir só este slide", icone: <ArrowUp />, atalho: "Alt+↑", onClick: () => moverSlideAtual(-1), disabled: !slideAtual || indiceAtual <= 0 },
      { rotulo: "Descer só este slide", icone: <ArrowDown />, atalho: "Alt+↓", onClick: () => moverSlideAtual(1), disabled: !slideAtual || indiceAtual >= total - 1 },
      ...(ordemPropria ? [{ rotulo: "Voltar à ordem das seções", icone: <RotateCcw />, onClick: voltarOrdemDasSecoes }] : []),
      "separador",
      { rotulo: "Opções do slide", icone: <PanelRight />, onClick: () => abrirPainel(), disabled: !s },
      { rotulo: "Apresentar deste slide", icone: <Play />, atalho: "Shift+F5", onClick: () => pedirApresentacao(indiceAtual), disabled: !calculo || total === 0 || !slideAtual },
    ];
  }

  /** Botão direito no slide: num elemento, as ações dele; fora, colar e as do slide. */
  function menuDoSlide(e: React.MouseEvent) {
    const alvo = e.target as HTMLElement;
    // Escrevendo num texto: fica o menu do navegador (corretor, copiar o trecho).
    if (alvo.isContentEditable || alvo.closest("input, textarea")) return;
    e.preventDefault();
    const idElemento = editavel && !escondendoAqui ? alvo.closest<HTMLElement>("[data-elemento]")?.dataset.elemento : undefined;
    const el = idElemento ? elementosNoEditor.find((x) => x.id === idElemento) : undefined;
    if (el) {
      escolherElemento(el.id);
      setMenu({
        x: e.clientX,
        y: e.clientY,
        itens: [
          { rotulo: "Recortar", icone: <Scissors />, atalho: "Ctrl+X", onClick: ferramentas.recortar },
          { rotulo: "Copiar", icone: <Copy />, atalho: "Ctrl+C", onClick: ferramentas.copiar },
          { rotulo: "Colar", icone: <ClipboardPaste />, atalho: "Ctrl+V", onClick: ferramentas.colar, disabled: !ferramentas.podeColar() },
          { rotulo: "Duplicar", icone: <CopyPlus />, atalho: "Ctrl+D", onClick: ferramentas.duplicar },
          "separador",
          ...(el.tipo === "texto" ? [{ rotulo: "Editar o texto", icone: <Type />, atalho: "F2", onClick: () => escreverNoSlide(el.id) }, "separador" as const] : []),
          ...(el.tipo === "tabela" ? [{ rotulo: "Editar os dados", icone: <Table2 />, atalho: "F2", onClick: () => ferramentas.editarTabela(el.id) }, "separador" as const] : []),
          ...(el.tipo === "imagem" && iaLigada ? [{ rotulo: "Transformar em tabela (IA)", icone: <Table2 />, onClick: () => virarTabela(el.id) }, "separador" as const] : []),
          { rotulo: "Trazer para a frente", icone: <BringToFront />, onClick: () => ferramentas.organizar("frente") },
          { rotulo: "Enviar para trás", icone: <SendToBack />, onClick: () => ferramentas.organizar("tras") },
          { rotulo: "Esconder", icone: <EyeOff />, onClick: () => ferramentas.alternarOculto(el.id) },
          "separador",
          {
            rotulo: "Animação",
            icone: <Sparkles />,
            onClick: () => {
              setFormatarAberto(false);
              setAba("animacoes");
              mudarRecolhida(false);
            },
          },
          { rotulo: "Formatar…", icone: <PanelRight />, onClick: () => abrirPainel("elemento") },
          "separador",
          { rotulo: "Excluir", icone: <Trash2 />, atalho: "Delete", onClick: ferramentas.excluir, perigo: true },
        ],
      });
      return;
    }
    if (editavel && elementoSel) escolherElemento(null);
    setMenu({
      x: e.clientX,
      y: e.clientY,
      itens: [
        ...(editavel && !escondendoAqui ? [{ rotulo: "Colar", icone: <ClipboardPaste />, atalho: "Ctrl+V", onClick: ferramentas.colar, disabled: !ferramentas.podeColar() }, "separador" as const] : []),
        ...itensDoSlide(),
        ...(editavel ? ["separador" as const, { rotulo: "Painel de seleção", icone: <Layers />, onClick: () => abrirPainel("selecao") }] : []),
        ...(livrePersonalizado ? [{ rotulo: "Formatar fundo…", icone: <PaintBucket />, onClick: () => abrirPainel("fundo") }] : []),
        ...(chaveCamada ? [{ rotulo: "Esconder partes do slide", icone: <EyeOff />, onClick: () => setEscondendo(chaveCamada) }] : []),
      ],
    });
  }

  /** Botão direito numa miniatura (ou numa seção oculta/vazia): escolhe e mostra as ações do slide. */
  function menuDaMiniatura(e: React.MouseEvent) {
    const alvo = e.target as HTMLElement;
    const mini = alvo.closest<HTMLElement>("[data-indice]");
    const secao = alvo.closest<HTMLElement>("[data-secao]");
    if (!mini && !secao) return;
    e.preventDefault();
    if (mini) selecionarSlide(Number(mini.dataset.indice));
    else if (secao?.dataset.secao) selecionarSecao(secao.dataset.secao);
    setMenu({ x: e.clientX, y: e.clientY, doSlide: true });
  }

  if (!pode) return <NotAuthorized />;

  const trimestres = dados.calendario ? ordenarTrimestres(dados.calendario.trimestres) : [];
  const reunioesAgenda = (dados.eventos ?? []).filter((e) => e.tipo === "reuniao").sort((a, b) => b.data.localeCompare(a.data));
  // Fechamento do ano: os anos do calendário e o ano corrente.
  const anos = [...new Set([...trimestres.map((t) => t.inicio.slice(0, 4)), hoje.slice(0, 4)])].sort().reverse();
  const periodosAnuais = anos.map((ano) => ({ ano, ...periodoDoAno(trimestres, ano) }));
  const anoEscolhido = rascunho ? periodosAnuais.find((p) => p.inicio === rascunho.periodo.inicio && p.fim === rascunho.periodo.fim) : undefined;
  const valorPeriodo = rascunho
    ? trimestres.find((t) => t.inicio === rascunho.periodo.inicio && t.fim === rascunho.periodo.fim)?.id ?? (anoEscolhido ? `ano:${anoEscolhido.ano}` : "personalizado")
    : "";
  const total = calculo?.slides.length ?? 0;
  // Sugestão do assistente: o último trimestre fechado (ou o ano, sem calendário).
  const inicioSugerido = dados.calendario ? periodoPadrao(dados.calendario, hoje).inicio : "";
  const trimestreSugerido = trimestres.find((t) => t.inicio === inicioSugerido)?.id ?? `ano:${hoje.slice(0, 4)}`;

  const secaoAtual = rascunho?.secoes.find((x) => x.id === secaoSelecionada) ?? null;
  const nomeSecaoAtual = secaoAtual && rascunho ? nomeDaSecao(secaoAtual, acoes.livres.get(secaoAtual.id), acoes.premios.get(secaoAtual.id)) : "";
  const slideAtual = calculo?.slides[indiceAtual];
  const avisos = verificacoes?.filter((v) => v.nivel === "atencao").length ?? 0;
  const numerosDaReuniao = rascunho ? (
    <NumerosDaReuniao
      fechadoEm={rascunho.numerosAte ?? null}
      porNome={rascunho.numerosFechadosPorNome ?? null}
      mudancas={mudancas}
      periodoTerminou={hoje > rascunho.periodo.fim}
      onFechar={() => void fecharNumeros()}
      onReabrir={reabrirNumeros}
      ocupado={fechandoNumeros}
    />
  ) : null;

  const modalAssistente = dados.calendario ? (
        <AssistenteNovaReuniao
          key={assistente.versao}
          aberto={assistente.aberto}
          onFechar={() => setAssistente((a) => ({ ...a, aberto: false }))}
          periodos={[
            ...trimestres.map((t) => ({ id: t.id, nome: t.nome, inicio: t.inicio, fim: t.fim, anual: false })),
            ...periodosAnuais.map((p) => ({ id: `ano:${p.ano}`, nome: hoje <= p.fim && hoje >= p.inicio ? `${p.ano} até agora` : `Fechamento de ${p.ano}`, inicio: p.inicio, fim: p.fim, anual: true })),
          ]}
          periodoTrimestre={trimestreSugerido}
          periodoAno={`ano:${hoje.slice(0, 4)}`}
          reunioes={reunioesAgenda.map((e) => ({ id: e.id, titulo: e.titulo, data: e.data }))}
          reuniaoPadrao={dados.eventos ? (reuniaoDaAgenda(dados.eventos, hoje)?.id ?? null) : null}
          onCriar={criarPeloAssistente}
        />
      ) : null;

  const modalApagar = (
    <ConfirmActionModal
      open={!!apagando}
      title="Apagar esta apresentação?"
      description={`"${apagando?.titulo ?? ""}": o roteiro e as imagens dos slides escritos serão apagados. Os resultados do portal não mudam.`}
      confirmLabel="Apagar"
      onClose={() => setApagando(null)}
      onConfirm={async () => {
        if (!apagando) return;
        await apagarReuniao(apagando.id);
        setSalvas((await listarReunioes()).map(completarSecoes));
        // Apagou a que estava aberta: volta para a galeria.
        if (rascunho?.id === apagando.id) {
          setAlterado(false);
          voltarParaGaleria();
        }
        setApagando(null);
        show("success", "Apresentação apagada.");
      }}
    />
  );

  if (!rascunho) {
    return (
      <>
        <GaleriaDeApresentacoes
          salvas={salvas}
          eventos={dados.eventos}
          podeCriar={!!dados.calendario}
          onNova={criarNova}
          onAbrir={(r) => abrirNoEditor(r, false)}
          onDuplicar={(r) => duplicar(r)}
          onApagar={(r) => setApagando({ id: r.id, titulo: r.titulo })}
        />
        {modalAssistente}
        {modalApagar}
      </>
    );
  }

  return (
    // No computador, a tela inteira cabe na janela (como o PowerPoint): o slide se ajusta ao espaço que sobra.
    // A margem da página encolhe aqui (cada pixel vai para o slide).
    <div className="flex flex-col gap-2 lg:-m-3 lg:h-[calc(100dvh-84px)]">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* Uma linha só: voltar, nome, período e o estado do salvamento. */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            type="button"
            onClick={voltarParaGaleria}
            title="Voltar para as apresentações"
            className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-text-light hover:bg-bg-inset hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
            <span className="sr-only">Voltar para as apresentações</span>
          </button>
          <div className="min-w-0">
          <h1 className="truncate text-base font-extrabold leading-tight text-text" title={rascunho?.titulo}>{rascunho?.titulo ?? "Reunião de resultados"}</h1>
          <p className="flex min-w-0 items-center gap-x-1.5 overflow-hidden whitespace-nowrap text-xs text-text-light">
            <span className="truncate">{rascunho ? `${rascunho.periodo.nome} · ${formatShortDate(rascunho.periodo.inicio)} a ${formatShortDate(rascunho.periodo.fim)}` : "Carregando…"}</span>
            {calculo ? <span className="shrink-0">· {plural(total, "slide")}</span> : null}
            {rascunho?.numerosAte ? (
              <button type="button" onClick={() => setJanela("numeros")} className="inline-flex items-center gap-1 font-medium text-text-secondary hover:text-text hover:underline" title="Os slides usam os lançamentos até este momento">
                · <Lock className="size-3.5" aria-hidden="true" /> Números de {quandoFechou(rascunho.numerosAte)}
              </button>
            ) : null}
            {/* Salva sozinho: aqui só aparece o estado (e o botão quando precisa). */}
            {conflito ? (
              <span className="inline-flex items-center gap-1 font-semibold text-warning">
                · <CloudOff className="size-3.5" aria-hidden="true" /> Não salvo
              </span>
            ) : erroSalvar ? (
              <button type="button" onClick={() => void salvar(false)} className="inline-flex items-center gap-1 font-semibold text-danger hover:underline">
                <CloudOff className="size-3.5" aria-hidden="true" />
                Não salvou. Tentar de novo
              </button>
            ) : salvando || alterado ? (
              <span className="inline-flex items-center gap-1" role="status">
                · <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> Salvando…
              </span>
            ) : pendente ? (
              <button type="button" onClick={() => void salvar(false)} disabled={!rascunho} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                · <Save className="size-3.5" aria-hidden="true" /> Salvar
              </button>
            ) : rascunho?.id ? (
              <span className="inline-flex items-center gap-1" role="status">
                · <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" /> Salvo
              </span>
            ) : null}
            {quemMaisEsta.length ? (
              <span className="inline-flex items-center gap-1.5" title={quemMaisEsta.map((p) => `${p.nome}${p.secao ? ` · ${secoesDoPainel.find((x) => x.id === p.secao)?.nome ?? ""}` : ""}`).join("\n")}>
                · <QuemEsta quem={quemMaisEsta} />
                <span className="font-medium text-text-secondary">
                  {quemMaisEsta.length === 1 ? `${quemMaisEsta[0].nome.split(" ")[0]} está editando junto` : `${quemMaisEsta.length} pessoas editando junto`}
                </span>
              </span>
            ) : null}
          </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-[var(--radius)] border border-border">
            <Button size="sm" variant="ghost" onClick={() => desfazer()} disabled={pilhas.desfazer === 0} aria-label="Desfazer" title="Desfazer (Ctrl+Z)" className="rounded-r-none">
              <Undo2 className="size-4" aria-hidden="true" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => desfazer(true)} disabled={pilhas.refazer === 0} aria-label="Refazer" title="Refazer (Ctrl+Y)" className="rounded-l-none">
              <Redo2 className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <Button size="sm" variant="secondary" className="hidden sm:inline-flex" onClick={() => pedirApresentacao(indiceAtual)} disabled={!calculo || total === 0} title="Apresentar a partir deste slide (Shift+F5)">
            Deste slide
          </Button>
          <Button size="sm" onClick={() => pedirApresentacao(0)} disabled={!calculo || total === 0} title="Apresentar do início (F5)">
            <MonitorPlay className="size-4" aria-hidden="true" />
            Apresentar
          </Button>
        </div>
      </div>

      {dados.erro ? <InlineAlert tone="danger">Não foi possível carregar todos os dados. Atualize a página.</InlineAlert> : null}
      {conflito && rascunho?.id ? (
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius)] border border-warning/40 bg-[var(--color-warning-subtle)] px-3 py-2 text-sm" role="alert">
          <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-text [text-wrap:pretty]">
            {conflito.porUid === uid ? "Você mesmo salvou esta reunião em outra aba ou aparelho" : `${conflito.porNome?.split(" ")[0] ?? "Outra pessoa"} salvou esta reunião`} às {quandoFechou(conflito.em).split(" às ")[1]}, enquanto você editava aqui. Para não apagar o trabalho de ninguém, suas mudanças ainda não foram salvas.
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => void abrirVersaoDoServidor(rascunho.id!, "Aberta a versão salva. Suas mudanças daqui foram descartadas.")}>
              Abrir a versão salva
            </Button>
            <Button size="sm" onClick={() => void salvar(false, true)} loading={salvando}>
              Salvar a minha por cima
            </Button>
          </div>
        </div>
      ) : null}
      {rascunho?.numerosAte && mudancas && mudancas.total > 0 && avisoMudancasVisto !== rascunho.numerosAte ? (
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-[var(--radius)] border border-warning/40 bg-[var(--color-warning-subtle)] px-3 py-2 text-sm" role="status">
          <Lock className="size-4 shrink-0 text-warning" aria-hidden="true" />
          <p className="min-w-0 flex-1 text-text [text-wrap:pretty]">
            Depois que os números foram fechados ({quandoFechou(rascunho.numerosAte)}) entraram {textoDasMudancas(mudancas)}. Os slides ainda não mostram.
          </p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => void fecharNumeros()} loading={fechandoNumeros}>
              Atualizar os números
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAvisoMudancasVisto(rascunho.numerosAte ?? null)}>
              Manter como está
            </Button>
          </div>
        </div>
      ) : null}

      <FaixaDeOpcoes
        abas={[
          { id: "arquivo", rotulo: "Arquivo" },
          { id: "inicio", rotulo: "Início" },
          { id: "inserir", rotulo: "Inserir" },
          { id: "design", rotulo: "Design" },
          { id: "animacoes", rotulo: "Animações" },
          { id: "apresentacao", rotulo: "Apresentação" },
          { id: "reuniao", rotulo: "Reunião", aviso: avisos },
          ...(ferramentas.sel || parteSel ? [{ id: "formatar" as const, rotulo: "Formatar", contexto: true }] : []),
        ]}
        aba={abaVisivel}
        onAba={(a) => {
          setFormatarAberto(a === "formatar");
          if (a !== "formatar") setAba(a);
        }}
        recolhida={recolhida}
        onRecolher={mudarRecolhida}
      >
        {!rascunho ? (
          <div className="h-20 animate-pulse rounded-[var(--radius)] bg-bg-inset" />
        ) : abaVisivel === "formatar" ? (
          ferramentas.sel ? (
            <AbaFormatar acoes={ferramentas} ia={!!iaLigada} onMaisOpcoes={() => abrirPainel("elemento")} onVirarTabela={iaLigada && ferramentas.sel?.tipo === "imagem" ? () => ferramentas.sel && virarTabela(ferramentas.sel.id) : undefined} />
          ) : (
            <AbaDaParte escala={escalaDaParte} onEscala={mudarEscalaDaParte} onEsconder={esconderParteEscolhida} />
          )
        ) : abaVisivel === "inserir" ? (
          <AbaInserir acoes={editavel && !escondendoAqui ? ferramentas : null} disponivel={editavel && !escondendoAqui} onNovoSlide={() => setGaleria(true)} />
        ) : abaVisivel === "animacoes" ? (
          <AbaAnimacoes
            acoes={editavel ? ferramentas : null}
            onPainel={() => abrirPainel("animacoes")}
            visualizar={
              !slideAtual || vista === "grade" || (secaoAtual && !secaoAtual.ativo)
                ? { disponivel: false, motivo: "Escolha um slide que entra na apresentação." }
                : !tema.animacoes
                  ? { disponivel: false, motivo: "As animações estão desligadas (Design › Animar a entrada)." }
                  : { disponivel: true, tocando: !!visualizando, onClick: () => (visualizando ? setVisualizando(null) : visualizarAnimacao()) }
            }
          />
        ) : abaVisivel === "apresentacao" ? (
          <div className="flex items-stretch gap-x-4 gap-y-3 overflow-x-auto pb-1">
            <GrupoDaFaixa nome="Iniciar">
              <BotaoDaFaixa icone={<MonitorPlay />} rotulo="Do início" onClick={() => pedirApresentacao(0)} disabled={!calculo || total === 0} title="F5" />
              <BotaoDaFaixa icone={<Play />} rotulo="Deste slide" onClick={() => pedirApresentacao(indiceAtual)} disabled={!calculo || total === 0} title="Shift+F5" />
            </GrupoDaFaixa>
            <SeparadorDaFaixa />
            <GrupoDaFaixa nome="Configurar">
              <BotaoDaFaixa
                icone={secaoAtual?.ativo === false ? <Eye /> : <EyeOff />}
                rotulo={secaoAtual?.ativo === false ? "Mostrar slide" : "Ocultar slide"}
                onClick={() => secaoAtual && acoes.mostrar(secaoAtual.id, !secaoAtual.ativo)}
                disabled={!secaoAtual}
                title="Ocultar na apresentação sem apagar"
              />
            </GrupoDaFaixa>
            {minutosPlanejados ? <p className="hidden self-center text-xs text-text-light sm:block">{String(minutosPlanejados).replace(".", ",")} min planejados no roteiro.</p> : null}
          </div>
        ) : abaVisivel === "inicio" ? (
          <div className="flex items-stretch gap-x-4 gap-y-3 overflow-x-auto pb-1">
            <GrupoDaFaixa nome="Slides">
              <BotaoDaFaixa icone={<Plus />} rotulo="Novo slide" onClick={() => setGaleria(true)} destaque />
              <BotaoDaFaixa icone={<Copy />} rotulo="Duplicar" onClick={() => secaoAtual && acoes.duplicar(secaoAtual.id)} disabled={!secaoAtual || !acoes.podeDuplicar(secaoAtual.id)} title="Duplicar (Ctrl+D). Vale para slides escritos e prêmios." />
              <BotaoDaFaixa
                icone={secaoAtual?.ativo === false ? <Eye /> : <EyeOff />}
                rotulo={secaoAtual?.ativo === false ? "Mostrar" : "Ocultar"}
                onClick={() => secaoAtual && acoes.mostrar(secaoAtual.id, !secaoAtual.ativo)}
                disabled={!secaoAtual}
                title="Ocultar na apresentação sem apagar"
              />
              <BotaoDaFaixa icone={<Trash2 />} rotulo="Excluir" onClick={() => secaoAtual && excluirSecao(secaoAtual.id)} disabled={!secaoAtual || !acoes.podeRemover(secaoAtual.id)} title="Excluir. Os slides automáticos únicos só se ocultam." />
            </GrupoDaFaixa>
            <SeparadorDaFaixa />
            {parteSel ? (
              <GrupoTamanhoDaParte escala={escalaDaParte} onEscala={mudarEscalaDaParte} />
            ) : (
              <GrupoFonte el={ferramentas.sel} mudar={(c) => ferramentas.sel && ferramentas.mudar(ferramentas.sel.id, c as Partial<ElementoSlide>)} />
            )}
            <SeparadorDaFaixa />
            <GrupoOrganizar acoes={ferramentas.sel ? ferramentas : null} />
            <SeparadorDaFaixa />
            <GrupoDaFaixa nome="Slide">
              <BotaoDaFaixa icone={<PanelRight />} rotulo="Opções do slide" onClick={() => (editando && modoDoPainel === "auto" ? setEditando(false) : abrirPainel())} disabled={!secaoAtual} title="Textos, tempo e configurações deste slide" />
              <BotaoDaFaixa icone={<Layers />} rotulo="Painel de seleção" onClick={() => (editando && modoDoPainel === "selecao" ? setEditando(false) : abrirPainel("selecao"))} disabled={!editavel} title="Todos os elementos do slide: escolher, mudar de camada e esconder" />
            </GrupoDaFaixa>
          </div>
        ) : abaVisivel === "design" ? (
          <div className="flex items-stretch gap-x-5 gap-y-3 overflow-x-auto">
            <div className="min-w-0 shrink-0">
              <TemaNaFaixa tema={rascunho.tema} onChange={(t) => atualizar({ tema: t })} />
            </div>
            {livrePersonalizado || chaveCamada ? (
              <>
                <SeparadorDaFaixa />
                <GrupoDaFaixa nome="Este slide">
                  {livrePersonalizado ? (
                    <>
                      <BotaoDaFaixa icone={<Wand2 />} rotulo="Ideias de design" onClick={() => abrirPainel("ideias")} destaque title="Versões do slide com outra organização" />
                      <BotaoDaFaixa icone={<PaintBucket />} rotulo="Formatar fundo" onClick={() => abrirPainel("fundo")} />
                    </>
                  ) : (
                    <>
                      <BotaoDaFaixa
                        icone={escondendoAqui ? <Check /> : <EyeOff />}
                        rotulo={escondendoAqui ? "Pronto" : "Esconder partes"}
                        onClick={() => setEscondendo(escondendoAqui ? null : chaveCamada)}
                        title="Clique no slide no título, rodapé ou num bloco para esconder só deste slide"
                      />
                      {(camadaAtual.ocultos?.length ?? 0) > 0 && !escondendoAqui ? (
                        <BotaoDaFaixa icone={<Eye />} rotulo={`Mostrar tudo · ${camadaAtual.ocultos!.length}`} onClick={() => mudarCamada({ ...camadaAtual, ocultos: [] })} />
                      ) : null}
                    </>
                  )}
                </GrupoDaFaixa>
              </>
            ) : null}
          </div>
        ) : abaVisivel === "reuniao" ? (
          <div className="flex items-stretch gap-x-4 gap-y-3 overflow-x-auto pb-1">
            <GrupoDaFaixa nome="Apresentação">
              <BotaoDaFaixa icone={<FilePlus2 />} rotulo="Nova" onClick={criarNova} disabled={!dados.calendario} title="Assistente: tipo, período e reunião da agenda" />
              <BotaoDaFaixa icone={<Copy />} rotulo="Duplicar" onClick={() => duplicar()} disabled={!dados.calendario || !rascunho.id} title="Nova reunião com o mesmo roteiro, slides escritos, textos e aparência" />
              <BotaoDaFaixa icone={<Trash2 />} rotulo="Apagar" onClick={() => rascunho.id && setApagando({ id: rascunho.id, titulo: rascunho.titulo })} disabled={!rascunho.id} />
            </GrupoDaFaixa>
            <SeparadorDaFaixa />
            <GrupoDaFaixa nome="Dados da reunião">
              <BotaoDaFaixa icone={<CalendarRange />} rotulo="Período e agenda" onClick={() => setJanela("periodo")} title={`${rascunho.periodo.nome} · ${formatShortDate(rascunho.periodo.inicio)} a ${formatShortDate(rascunho.periodo.fim)}`} />
              <BotaoDaFaixa icone={<Star />} rotulo={calculo ? `Novos atletas · ${calculo.novos.length}` : "Novos atletas"} onClick={() => setJanela("novos")} disabled={!calculo || !dados.atletas} />
              <BotaoDaFaixa
                icone={rascunho.numerosAte ? <Lock /> : <LockOpen />}
                rotulo={rascunho.numerosAte ? "Números fechados" : "Fechar números"}
                onClick={() => setJanela("numeros")}
                disabled={!calculo}
                title={rascunho.numerosAte ? `Os slides usam os lançamentos até ${quandoFechou(rascunho.numerosAte)}` : "Os números estão ao vivo: cada lançamento muda os slides"}
              />
              <BotaoDaFaixa
                icone={<UserMinus />}
                rotulo={(rascunho.excluidos?.length ?? 0) > 0 ? `Fora da apresentação · ${rascunho.excluidos!.length}` : "Tirar alguém"}
                onClick={() => setJanela("fora")}
                disabled={!dados.atletas}
                title="Tirar alguém do pódio, dos destaques e das premiações só desta apresentação"
              />
            </GrupoDaFaixa>
            <SeparadorDaFaixa />
            <GrupoDaFaixa nome="Conferir">
              <BotaoDaFaixa icone={avisos > 0 ? <AlertTriangle /> : <CheckCircle2 />} rotulo={avisos > 0 ? `Revisar · ${avisos}` : "Tudo certo"} onClick={() => setJanela("revisar")} disabled={!verificacoes} />
            </GrupoDaFaixa>
            {salvas && salvas.length > 1 ? (
              <>
                <SeparadorDaFaixa />
                <GrupoDaFaixa nome="Abrir outra reunião">
                  <div className="w-64 pt-1.5">
                    <Select
                      aria-label="Abrir outra reunião"
                      value={rascunho.id ?? ""}
                      onChange={(e) => {
                        const r = salvas.find((x) => x.id === e.target.value);
                        if (r) abrirNoEditor(r, false);
                      }}
                    >
                      {!rascunho.id ? <option value="">Nova (não salva)</option> : null}
                      {salvas.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.titulo}
                        </option>
                      ))}
                    </Select>
                  </div>
                </GrupoDaFaixa>
              </>
            ) : null}
          </div>
        ) : (
          <div className="flex items-stretch gap-x-4 gap-y-3 overflow-x-auto pb-1">
            <GrupoDaFaixa nome="Baixar">
              <BotaoDaFaixa
                icone={exportando !== null && formato === "pdf" ? <Loader2 className="animate-spin" /> : <Download />}
                rotulo={exportando !== null && formato === "pdf" ? `PDF ${exportando}/${total}` : "PDF"}
                onClick={() => void baixarPdf()}
                disabled={!calculo || exportando !== null}
              />
              <BotaoDaFaixa
                icone={exportando !== null && formato === "pptx" ? <Loader2 className="animate-spin" /> : <Presentation />}
                rotulo={exportando !== null && formato === "pptx" ? `PowerPoint ${exportando}/${total}` : "PowerPoint"}
                onClick={() => void baixarPptx()}
                disabled={!calculo || exportando !== null}
                title="Todos os textos editáveis, nas mesmas posições; fotos e artes no fundo; anotações incluídas"
              />
              <BotaoDaFaixa
                icone={<Type />}
                rotulo="Fontes"
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = "/reuniao/fontes-da-apresentacao.zip";
                  a.download = "fontes-da-apresentacao.zip";
                  a.click();
                }}
                title="Instale estas fontes no computador para o PowerPoint ficar igual ao portal"
              />
            </GrupoDaFaixa>
            {podeEnviar ? (
              <>
                <SeparadorDaFaixa />
                <GrupoDaFaixa nome="Compartilhar">
                  <BotaoDaFaixa icone={<Send />} rotulo="Enviar aos atletas" onClick={() => setEnvio((e) => ({ versao: e.versao + 1, aberto: true }))} disabled={!resumoAtletas} title="Publica um resumo dos resultados como notícia" />
                </GrupoDaFaixa>
              </>
            ) : null}
            {calculo ? (
              <p className="ml-auto hidden max-w-60 self-center text-xs text-text-light sm:block">
                {calculo.corrida.ranking.length + calculo.bicicleta.ranking.length} atletas nos resultados
                {minutosPlanejados ? ` · ${String(minutosPlanejados).replace(".", ",")} min planejados` : ""}.
              </p>
            ) : null}
          </div>
        )}
      </FaixaDeOpcoes>

      {vista === "grade" && calculo && rascunho ? (
        <GradeDeSlides
          slides={calculo.slides.map((sl, i) => ({ chave: sl.chave, indice: i, rotulo: sl.rotulo ?? "", secaoId: sl.secaoId ?? sl.chave, oculto: sl.oculto }))}
          onMostrarSlide={alternarSlideOculto}
          foraDaApresentacao={secoesDoPainel.filter((x) => x.slides.length === 0).map((x) => ({ id: x.secaoId ?? x.id, nome: x.nome, ativo: x.ativo }))}
          chaveSelecionada={slideAtual?.chave ?? null}
          ordemPropria={ordemPropria}
          miniatura={(i) => <SlideEscalado>{renderSlide(i)}</SlideEscalado>}
          onSelecionarSlide={selecionarSlide}
          onAbrir={(i) => {
            selecionarSlide(i);
            setVista("normal");
          }}
          onMostrar={acoes.mostrar}
          onMover={moverSlide}
          onVoltarOrdem={voltarOrdemDasSecoes}
        />
      ) : (
      <div
        className={cn(
          "grid grid-cols-1 gap-3 lg:min-h-0 lg:flex-1",
          // Notebook: miniaturas e painel mais estreitos, para sobrar mais slide.
          editando && secaoAtual
            ? "lg:grid-cols-[196px_minmax(0,1fr)_minmax(320px,380px)] lg:max-[1439px]:grid-cols-[150px_minmax(0,1fr)_300px]"
            : "lg:grid-cols-[196px_minmax(0,1fr)] lg:max-[1439px]:grid-cols-[150px_minmax(0,1fr)]",
        )}
      >
        <aside aria-label="Slides" onContextMenu={menuDaMiniatura} className="relative order-last -mx-1 px-1 py-1 lg:order-none lg:min-h-0 lg:overflow-y-auto">
          {calculo && rascunho ? (
            <PainelDeSlides
              secoes={secoesDoPainel}
              secaoSelecionada={secaoSelecionada}
              indiceSelecionado={indiceAtual}
              miniatura={(i) => <SlideEscalado>{renderSlide(i)}</SlideEscalado>}
              onSelecionarSecao={selecionarSecao}
              onSelecionarSlide={selecionarSlide}
              onAbrir={(i) => {
                selecionarSlide(i);
                abrirPainel();
              }}
              onMostrar={acoes.mostrar}
              onMover={moverNoPainel}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="aspect-video animate-pulse rounded-[6px] bg-bg-inset" />
              ))}
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-col gap-2 lg:min-h-0">
          {!calculo ? (
            <div className="aspect-video animate-pulse rounded-[var(--radius-lg)] bg-bg-inset lg:aspect-auto lg:min-h-0 lg:flex-1" />
          ) : secaoAtual && !secaoAtual.ativo ? (
            <div className="flex aspect-video flex-col lg:aspect-auto lg:min-h-0 lg:flex-1 items-center justify-center gap-3 rounded-[var(--radius-lg)] border-2 border-dashed border-border bg-bg-inset/40 p-6 text-center">
              <EyeOff className="size-8 text-text-muted" aria-hidden="true" />
              <p className="text-sm text-text-light">Esta seção está oculta e não entra na apresentação.</p>
              <Button size="sm" variant="secondary" onClick={() => acoes.mostrar(secaoAtual.id, true)}>
                <Eye className="size-4" aria-hidden="true" />
                Mostrar na apresentação
              </Button>
            </div>
          ) : slideAtual ? (
            // O slide está sempre editável, como no PowerPoint: clicar fora dos elementos tira a seleção.
            <div
              ref={areaDoSlide}
              aria-label={`Slide ${indiceAtual + 1}`}
              onClick={(e) => {
                // O clique que termina um arraste de alça não é "clicar fora".
                if ((e.target as HTMLElement).closest("[data-camada-edicao], [data-parte-selecionada]")) return;
                if (editavel && elementoSel) escolherElemento(null);
              }}
              // Slide pronto: o clique escolhe a parte (título, bloco de números…) para mudar o tamanho.
              // Na captura, para valer também ao clicar num texto (que começa a edição dele).
              onPointerDownCapture={(e) => {
                if (!chaveCamada || escondendoAqui || e.button !== 0) return;
                // Caixas e alças dos elementos inseridos ficam na camada de edição: lá é com eles.
                if ((e.target as HTMLElement).closest("[data-elemento], [data-camada-edicao], [data-parte-selecionada]")) return;
                const caminho = parteNoPonto(e.currentTarget, e.clientX, e.clientY, parteSel);
                setParteEscolhida({ chave: chaveCamada, caminho });
                // O texto exato do clique: "Mudar o texto" da barrinha vai direto nele.
                const raizDoPronto = raizDoSlide(e.currentTarget.querySelector<HTMLElement>("[data-camada-edicao]"));
                const fixo = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.closest(".texto-no-slide"))?.closest<HTMLElement>(".texto-no-slide") ?? null;
                setTextoClicado(fixo ?? (raizDoPronto ? textoNoPonto(raizDoPronto, e.clientX, e.clientY) : null));
                if (caminho) {
                  if (elementoSel) escolherElemento(null);
                  if (aba !== "animacoes") setFormatarAberto(true);
                }
              }}
              // Dois cliques num texto do slide pronto: escreve ali mesmo (até ano, período, nomes).
              onDoubleClick={(e) => {
                if (!chaveCamada || escondendoAqui) return;
                if ((e.target as HTMLElement).closest("[data-elemento], .texto-no-slide, [data-parte-selecionada]")) return;
                if (escreverNoPonto(e.clientX, e.clientY)) e.preventDefault();
              }}
              onContextMenu={menuDoSlide}
              onDragOver={(e) => {
                if (!podeColarNoSlide || !e.dataTransfer.types.includes("Files")) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
                if (!soltando) setSoltando(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSoltando(false);
              }}
              onDrop={(e) => {
                setSoltando(false);
                if (!podeColarNoSlide) return;
                const arquivo = [...e.dataTransfer.files][0];
                if (!arquivo) return;
                e.preventDefault();
                ferramentas.inserirArquivo(arquivo, pontoNoSlide(e.currentTarget, e.clientX, e.clientY));
              }}
              className="group relative flex flex-col rounded-[var(--radius-lg)] lg:min-h-0 lg:flex-1"
            >
              <SlideAjustado className="aspect-video lg:aspect-auto lg:min-h-0 lg:flex-1">
                {visualizando ? (
                  // A chave recomeça as animações a cada "Visualizar".
                  <Fragment key={visualizando.vez}>{renderSlide(indiceAtual, false, { passo: visualizando.passo, aoVivo: true })}</Fragment>
                ) : editavel ? (
                  <ContextoEdicaoLivre.Provider
                    value={{
                      editor: true,
                      editandoTexto: textoEmEdicao,
                      aoEditarTexto: (id, texto) => {
                        escreverNoSlide(null);
                        const el = elementosNoEditor.find((x) => x.id === id);
                        if (texto !== null && el?.tipo === "texto" && texto !== el.texto) mudarElementos(elementosNoEditor.map((x) => (x.id === id ? { ...el, texto } : x)));
                      },
                    }}
                  >
                    {/* Num slide pronto, os textos dele continuam editáveis clicando (menos enquanto escolhe partes). */}
                    {renderSlide(indiceAtual, false, undefined, chaveCamada && !escondendoAqui ? editarTextoNoSlide : undefined, escondendoAqui)}
                    {parteSel ? (
                      <ParteSelecionada
                        caminho={parteSel}
                        escala={escalaDaParte}
                        versao={JSON.stringify(camadaAtual.posicoes?.[parteSel] ?? null)}
                        onMover={(dx, dy) => moverParte(parteSel, dx, dy)}
                        onEscala={mudarEscalaDaParte}
                        onClique={cliqueNaParte}
                        onDuploClique={(x, y) => void escreverNoPonto(x, y)}
                      />
                    ) : null}
                    {escondendoAqui ? (
                      <EscolherPartes ocultos={camadaAtual.ocultos ?? []} onAlternar={alternarParte} />
                    ) : (
                      <CamadaDeEdicao
                        elementos={elementosNoEditor}
                        selecionado={elementoSel}
                        onSelecionar={escolherElemento}
                        editandoTexto={textoEmEdicao}
                        onEditarTexto={editarNoSlide}
                        onMudar={mudarElementos}
                        transparente={!!chaveCamada}
                        outros={outrosSel}
                        onSelecionarVarios={selecionarVarios}
                      />
                    )}
                  </ContextoEdicaoLivre.Provider>
                ) : (
                  renderSlide(indiceAtual, false, undefined, editarTextoNoSlide)
                )}
              </SlideAjustado>
              {visualizando ? (
                <button
                  type="button"
                  onClick={() => setVisualizando(null)}
                  aria-label="Parar a animação"
                  className="absolute inset-0 z-20 flex cursor-default items-end justify-center rounded-[var(--radius-lg)] pb-4 focus-visible:outline-none"
                >
                  <span className="inline-flex items-center gap-2 rounded-full bg-navy/90 px-4 py-2 text-sm font-semibold text-white shadow-lg">
                    <Play className="size-4" aria-hidden="true" />
                    {passosDoVisualizar > 0 ? `Visualizando · clique ${visualizando.passo} de ${passosDoVisualizar}` : "Visualizando a animação"}
                    <span className="font-normal text-white/70">· clique ou Esc para parar</span>
                  </span>
                </button>
              ) : null}
              {slideAtual?.oculto && !visualizando ? (
                <div role="status" className="absolute bottom-3 left-3 z-20 flex items-center gap-1 rounded-full border border-border bg-bg-card py-1 pl-3 pr-1 text-sm shadow-[var(--shadow-elevated)]">
                  <EyeOff className="size-4 shrink-0 text-text-light" aria-hidden="true" />
                  <span className="whitespace-nowrap text-text-light">Oculto na apresentação</span>
                  <button type="button" onClick={() => alternarSlideOculto(slideAtual.chave)} className="ml-1 min-h-8 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-primary hover:bg-primary-subtle">
                    Mostrar
                  </button>
                </div>
              ) : null}
              {mostrarAvisoDeIdeias && !sugestaoDeTabela && !visualizando && problemaDoSlide ? (
                <div role="status" className="absolute bottom-3 left-1/2 z-20 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-bg-card py-1 pl-3.5 pr-1 text-sm shadow-[var(--shadow-elevated)]">
                  <Wand2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate text-text-light">{TEXTO_DO_AVISO[problemaDoSlide]}</span>
                  <button
                    type="button"
                    onClick={() => {
                      dispensarAvisoDeIdeias(false);
                      abrirPainel("ideias");
                    }}
                    className="ml-1 min-h-8 shrink-0 whitespace-nowrap rounded-full bg-primary px-3 text-sm font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    Ver ideias de design
                  </button>
                  <button type="button" onClick={() => dispensarAvisoDeIdeias(true)} className="min-h-8 shrink-0 whitespace-nowrap rounded-full px-2.5 text-xs font-medium text-text-light hover:bg-bg-inset hover:text-text">
                    Não mostrar mais
                  </button>
                  <button type="button" onClick={() => dispensarAvisoDeIdeias(false)} aria-label="Fechar o aviso" title="Fechar" className="flex size-8 shrink-0 items-center justify-center rounded-full text-text-light hover:bg-bg-inset hover:text-text">
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ) : null}
              {sugestaoDeTabela && elementosNoEditor.some((x) => x.id === sugestaoDeTabela) && !visualizando ? (
                <div role="status" className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-bg-card py-1 pl-3.5 pr-1 text-sm shadow-[var(--shadow-elevated)]">
                  <Table2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="whitespace-nowrap text-text-light">Essa imagem é uma tabela?</span>
                  <button type="button" onClick={() => virarTabela(sugestaoDeTabela)} className="ml-1 min-h-8 whitespace-nowrap rounded-full bg-primary px-3 text-sm font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                    Transformar em tabela editável
                  </button>
                  <button type="button" onClick={() => setSugestaoDeTabela(null)} aria-label="Não, manter a imagem" title="Manter a imagem" className="flex size-8 items-center justify-center rounded-full text-text-light hover:bg-bg-inset hover:text-text">
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ) : null}
              {soltando ? (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-[var(--radius-lg)] border-4 border-dashed border-primary bg-primary/10">
                  <span className="inline-flex items-center gap-2 rounded-full bg-navy/90 px-4 py-2 text-sm font-semibold text-white shadow-lg">
                    <ImagePlus className="size-4" aria-hidden="true" />
                    Solte para colocar a imagem aqui
                  </span>
                </div>
              ) : null}
              {escondendoAqui ? (
                <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-navy/85 px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
                  <EyeOff className="size-3.5" aria-hidden="true" />
                  Clique numa parte para esconder ou mostrar
                </span>
              ) : null}
            </div>
          ) : (
            <div className="flex aspect-video items-center justify-center lg:aspect-auto lg:min-h-0 lg:flex-1 rounded-[var(--radius-lg)] border-2 border-dashed border-border p-6 text-center text-sm text-text-light">
              Esta seção não tem slide agora (por exemplo, ninguém fez aniversário no período).
            </div>
          )}
          {slideAtual && notasAbertas ? (
            <div className="flex shrink-0 flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="notas-slide" className="text-xs font-semibold text-text-light">
                  Anotações do apresentador <span className="font-normal text-text-muted">· só aparecem na sua tela, valem para toda a seção</span>
                </label>
                <button type="button" onClick={() => setNotasAbertas(false)} className="flex size-7 items-center justify-center rounded text-text-light hover:bg-bg-inset hover:text-text" title="Esconder as anotações">
                  <X className="size-4" aria-hidden="true" />
                  <span className="sr-only">Esconder as anotações</span>
                </button>
              </div>
              <textarea
                id="notas-slide"
                rows={2}
                value={notaDoSlide(indiceAtual)}
                onChange={(e) => mudarNota(indiceAtual, e.target.value.slice(0, 2000))}
                placeholder="Clique para adicionar anotações"
                className="w-full resize-none rounded-[var(--radius)] border border-border bg-bg-card px-3 py-2 text-sm text-text outline-none placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>
          ) : null}
        </div>

        {editando && secaoAtual && rascunho ? (
          // Painel de edição do slide escolhido, à direita (no celular, embaixo do slide).
          <section aria-label={`Opções de ${nomeSecaoAtual}`} data-painel-do-editor="" className="flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-border bg-bg-card lg:min-h-0">
            <header className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
              <PanelRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <h2 className="min-w-0 flex-1 truncate text-sm font-bold text-text">
                {modoDoPainel === "ideias" && livrePersonalizado ? "Ideias de design" : modoDoPainel === "animacoes" && editavel ? "Painel de animação" : modoDoPainel === "selecao" && editavel ? "Painel de seleção" : ferramentas.sel ? "Formatar elemento" : "Opções do slide"}
                <span className="font-normal text-text-light"> · {nomeSecaoAtual}</span>
              </h2>
              <button type="button" onClick={() => setEditando(false)} aria-label="Fechar o painel" title="Fechar o painel" className="flex size-8 items-center justify-center rounded-[var(--radius-sm)] text-text-light hover:bg-bg-inset hover:text-text">
                <X className="size-4" aria-hidden="true" />
              </button>
            </header>
            {/* relative: campos escondidos (sr-only, como os de escolher arquivo) se posicionam aqui dentro.
                Sem isso, eles se posicionam pela página e, no fim do painel, faziam a página inteira rolar. */}
            <div className="relative min-h-0 flex-1 overflow-y-auto p-3">
              {!secaoAtual.ativo ? <p className="mb-3 rounded-[var(--radius-sm)] bg-bg-inset px-2.5 py-2 text-xs text-text-light">Oculto na apresentação. Use Início › Mostrar para incluir.</p> : null}
              {quemMaisEsta.some((p) => p.secao === secaoAtual.id) ? (
                <p className="mb-3 flex items-center gap-2 rounded-[var(--radius-sm)] bg-primary-subtle/60 px-2.5 py-2 text-xs text-text">
                  <QuemEsta quem={quemMaisEsta.filter((p) => p.secao === secaoAtual.id)} />
                  <span>
                    {quemMaisEsta
                      .filter((p) => p.secao === secaoAtual.id)
                      .map((p) => p.nome.split(" ")[0])
                      .join(" e ")}{" "}
                    também está neste slide. Mudanças em elementos diferentes se juntam; no mesmo, vale a última.
                  </span>
                </p>
              ) : null}
              {modoDoPainel === "ideias" && livrePersonalizado ? (
                <PainelDeIdeias
                  atuais={livrePersonalizado.elementos ?? []}
                  ideias={[...ideias, ...ideiasDaIAAqui.lista]}
                  renderPrevia={(els) => {
                    const porId = new Map(els.map((e) => [e.id, e]));
                    return renderSlide(indiceAtual, true, undefined, undefined, false, (s) =>
                      s.tipo === "personalizado" ? { ...s, elementos: s.elementos.map((r) => (porId.has(r.id) ? { ...r, ...porId.get(r.id)! } : r)) } : s,
                    );
                  }}
                  onAplicar={(ideia) => {
                    escolherElemento(null);
                    mudarLivre({ ...livrePersonalizado, elementos: ideia.elementos });
                  }}
                  ia={{ ligada: iaLigada, carregando: ideiasDaIAAqui.carregando, erro: ideiasDaIAAqui.erro, onPedir: () => void pedirIdeiasAIA() }}
                />
              ) : modoDoPainel === "animacoes" && editavel ? (
                <OrdemDasAnimacoes acoes={ferramentas} nomeDoAtleta={(id) => dados.atletas?.find((a) => a.id === id)?.nome} />
              ) : modoDoPainel === "selecao" && editavel ? (
                <PainelDeSelecao acoes={ferramentas} nomeDoAtleta={(id) => dados.atletas?.find((a) => a.id === id)?.nome} />
              ) : ferramentas.sel ? (
                // Com um elemento selecionado, o painel é dele (como o "Formatar" do PowerPoint).
                <PropriedadesDoElemento acoes={ferramentas} atletas={dados.atletas ?? null} />
              ) : (
              <NumerosDasRetrospectivas.Provider value={numerosDasRetros}>
              <EditorDoSlide
                key={secaoAtual.id}
                secao={secaoAtual}
                roteiro={rascunho}
                imagens={imagens}
                resultados={calculo?.premios}
                onChange={(r) => atualizar(r)}
                personalizado={{ atletas: dados.atletas ?? null, selecionado: elementoSel, onSelecionar: escolherElemento }}
                camada={
                  chaveCamada
                    ? { chave: chaveCamada, valor: camadaAtual, onChange: mudarCamada, escondendo: escondendoAqui, onEscondendo: (v) => setEscondendo(v ? chaveCamada : null) }
                    : undefined
                }
              />
              </NumerosDasRetrospectivas.Provider>
              )}
              {!ferramentas.sel && !(modoDoPainel !== "auto" && editavel) && !(modoDoPainel === "ideias" && livrePersonalizado) && calculo && ["novos", "aniversariantes", "destaques", "premiacao", "premio"].includes(secaoAtual.tipo) ? (
                <div className="mt-4">
                  <PessoasDaSecao
                    pessoas={pessoasNosSlides(calculo.slides.filter((sl) => sl.secaoId === secaoAtual.id))}
                    quantosFora={rascunho.excluidos?.length ?? 0}
                    onTirar={tirarDaApresentacao}
                    onVerFora={() => setJanela("fora")}
                    {...(tema.estilo === "esportivo" ? { fotoDe, ajustadas, onEnquadrar: setEnquadrando } : {})}
                  />
                </div>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>
      )}

      {/* Barra de status, como a do PowerPoint: onde estou, anotações, opções e navegação. */}
      {rascunho ? (
        <footer className="flex shrink-0 items-center gap-2 border-t border-border pt-1.5 text-xs text-text-light">
          <p className="min-w-0 flex-1 truncate">
            {slideAtual ? (
              <>
                <span className="font-semibold text-text">Slide {indiceAtual + 1}</span> de {total} · {slideAtual.rotulo}
                {/* Para quem edita pela primeira vez: o que dá para fazer, sem procurar nas abas. */}
                {editavel && !escondendoAqui && !ferramentas.sel && !parteSel && vista !== "grade" ? (
                  <span className="hidden text-text-muted md:inline"> · Dica: clique em qualquer coisa do slide para escolher, arraste para mover, dois cliques num texto para escrever</span>
                ) : null}
              </>
            ) : secaoAtual && !secaoAtual.ativo ? (
              <span className="font-semibold text-text">{nomeSecaoAtual} · oculto</span>
            ) : calculo ? (
              nomeSecaoAtual
            ) : (
              "Calculando os resultados…"
            )}
          </p>
          {livrePersonalizado && (livrePersonalizado.elementos?.length ?? 0) >= 2 ? (
            <BotaoDeStatus ativo={editando && modoDoPainel === "ideias"} onClick={() => (editando && modoDoPainel === "ideias" ? setEditando(false) : abrirPainel("ideias"))} rotulo="Ideias de design">
              <Wand2 />
            </BotaoDeStatus>
          ) : null}
          <BotaoDeStatus ativo={notasAbertas} onClick={() => setNotasAbertas(!notasAbertas)} disabled={!slideAtual} rotulo="Anotações" marca={!!slideAtual && !!notaDoSlide(indiceAtual).trim() && !notasAbertas}>
            <NotebookPen />
          </BotaoDeStatus>
          <BotaoDeStatus ativo={editando} onClick={() => (editando ? setEditando(false) : abrirPainel())} disabled={!secaoAtual} rotulo="Opções do slide">
            <PanelRight />
          </BotaoDeStatus>
          <span className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />
          <BotaoDeStatus ativo={vista === "normal"} onClick={() => setVista("normal")} rotulo="Normal" soIcone>
            <Square />
          </BotaoDeStatus>
          <BotaoDeStatus ativo={vista === "grade"} onClick={() => abrirGrade()} disabled={!calculo} rotulo="Classificação de slides: todos numa grade, para reordenar" soIcone>
            <LayoutGrid />
          </BotaoDeStatus>
          <span className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />
          <BotaoDeStatus onClick={() => irPorSeta(-1)} disabled={!calculo || indiceAtual <= 0} rotulo="Slide anterior" soIcone>
            <ChevronLeft />
          </BotaoDeStatus>
          <BotaoDeStatus onClick={() => irPorSeta(1)} disabled={!calculo || indiceAtual >= total - 1} rotulo="Próximo slide" soIcone>
            <ChevronRight />
          </BotaoDeStatus>
        </footer>
      ) : null}
      {ferramentas.campoDeImagem}
      {editavel && !escondendoAqui && apresentando === null && ferramentas.sel ? <BarraFlutuante acoes={ferramentas} onMaisOpcoes={() => abrirPainel("elemento")} /> : null}
      {apresentando === null && parteSel && !ferramentas.sel && vista !== "grade" ? <BarraDaParte
          key={parteSel}
          caminho={parteSel}
          escala={escalaDaParte}
          onEscala={mudarEscalaDaParte}
          onEsconder={esconderParteEscolhida}
          onEscrever={escreverNoTextoPronto}
          textoClicado={textoClicado}
          mudada={escalaDaParte !== 1 || !!camadaAtual.posicoes?.[parteSel]}
          onOriginal={() => parteOriginal(parteSel)}
          trocados={Object.keys(camadaAtual.textos ?? {}).filter((c) => c === parteSel || c.startsWith(`${parteSel}.`) || parteSel.startsWith(`${c}.`)).length}
          onTextoOriginal={() => textosOriginaisDaParte(parteSel)}
        /> : null}
      <MenuDeContexto menu={menu ? { x: menu.x, y: menu.y, itens: menu.doSlide ? itensDoSlide() : (menu.itens ?? []) } : null} onFechar={fecharMenu} />
      <Modal open={!!ferramentas.editandoTabela} onClose={() => ferramentas.setEditandoTabela(null)} title={ferramentas.editandoTabela?.id ? "Dados da tabela" : "Nova tabela"} size="xl" mobileSheet>
        {ferramentas.editandoTabela ? (
          <EditorDeTabela
            key={ferramentas.editandoTabela.id ?? "nova"}
            inicial={ferramentas.editandoTabela.dados}
            imagens={imagens}
            enviarImagem={ferramentas.enviarLogo}
            rotuloAplicar={ferramentas.editandoTabela.id ? "Aplicar" : "Inserir no slide"}
            onAplicar={ferramentas.aplicarTabela}
            onCancelar={() => ferramentas.setEditandoTabela(null)}
          />
        ) : null}
      </Modal>
      <Modal open={!!ferramentas.pedindoVideo} onClose={() => ferramentas.setPedindoVideo(null)} title={ferramentas.pedindoVideo?.id ? "Trocar o vídeo" : "Inserir vídeo"} size="md" mobileSheet>
        {ferramentas.pedindoVideo ? (
          <InserirVideo
            key={ferramentas.pedindoVideo.id ?? "novo"}
            inicial={ferramentas.pedindoVideo.url}
            rotulo={ferramentas.pedindoVideo.id ? "Trocar o vídeo" : "Inserir vídeo"}
            onInserir={async (url) => {
              const problema = await ferramentas.inserirVideo(url, ferramentas.pedindoVideo?.id ?? undefined);
              if (!problema) ferramentas.setPedindoVideo(null);
              return problema;
            }}
            onArquivo={async (arquivo) => {
              const problema = await ferramentas.inserirVideoLocal(arquivo, ferramentas.pedindoVideo?.id ?? undefined);
              if (!problema) ferramentas.setPedindoVideo(null);
              return problema;
            }}
            onCancelar={() => ferramentas.setPedindoVideo(null)}
          />
        ) : null}
      </Modal>
      <Modal open={!!printParaTabela} onClose={() => setPrintParaTabela(null)} title="Transformar a imagem em tabela" size="xl" mobileSheet>
        {printParaTabela ? (
          <TabelaDoPrint
            key={printParaTabela.id}
            imagem={printParaTabela.imagem}
            eventos={dados.eventos ?? []}
            imagens={imagens}
            enviarDataUrl={ferramentas.enviarDataUrl}
            enviarArquivo={ferramentas.enviarLogo}
            onAplicar={aplicarTabelaDoPrint}
            onCancelar={() => setPrintParaTabela(null)}
          />
        ) : null}
      </Modal>
      <Modal open={!!ferramentas.escolhendoAnalise} onClose={() => ferramentas.setEscolhendoAnalise(null)} title="Inserir uma análise" size="md" mobileSheet>
        <EscolherAnalise onCancelar={() => ferramentas.setEscolhendoAnalise(null)} onEscolher={ferramentas.escolherAnalise} />
      </Modal>

      {rascunho ? (
        <GaleriaDeSlides
          aberta={galeria}
          onFechar={() => setGaleria(false)}
          onLivre={(layout) => {
            setGaleria(false);
            abrirOpcoesNoNovo.current = layout !== "personalizado" && layout !== "divisoria";
            if (layout === "personalizado") {
              setFormatarAberto(false);
              setAba("inserir");
            }
            acoes.adicionarLivre(layout, secaoSelecionada);
          }}
          onSecao={(tipo, periodo) => {
            setGaleria(false);
            acoes.adicionarSecao(tipo, periodo, secaoSelecionada);
          }}
          onPremio={() => {
            setGaleria(false);
            abrirOpcoesNoNovo.current = true;
            acoes.adicionarPremio(secaoSelecionada);
          }}
        />
      ) : null}

      {apresentando !== null && calculo ? (
        <Apresentador
          total={aVista.length}
          // Começando de um slide oculto: o próximo que aparece.
          inicial={Math.max(0, aVista.findIndex((i) => i >= apresentando))}
          renderSlide={(k, o) => renderNaApresentacao(aVista[k] ?? 0, o)}
          passos={(k) => passosNaApresentacao(aVista[k] ?? 0)}
          transicao={tema.transicao}
          velocidade={FATOR_VELOCIDADE[tema.velocidade]}
          secao={(k) => secaoDoSlide(aVista[k] ?? 0)}
          minutosPlanejados={minutosPlanejados}
          onFechar={() => setApresentando(null)}
          rotulo={(k) => calculo?.slides[aVista[k] ?? 0]?.rotulo ?? ""}
          nota={(k) => notaDoSlide(aVista[k] ?? 0)}
          onNota={(k, t) => mudarNota(aVista[k] ?? 0, t)}
          acao={(k) => acaoDoSlide(aVista[k] ?? 0)}
        />
      ) : null}

      <Modal open={janela === "periodo"} onClose={() => setJanela(null)} title="Período e reunião da agenda" description="De qual período são os números e qual reunião libera o QR de presença." size="md" mobileSheet footer={<Button onClick={() => setJanela(null)}>Pronto</Button>}>
        {rascunho ? (
          <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-text">Período dos resultados</span>
                <Select
                  aria-label="Período dos resultados"
                  value={valorPeriodo}
                  onChange={(e) => {
                    const t = trimestres.find((x) => x.id === e.target.value);
                    const a = periodosAnuais.find((x) => `ano:${x.ano}` === e.target.value);
                    if (t) atualizar({ periodo: { nome: t.nome, inicio: t.inicio, fim: t.fim }, titulo: `Reunião de resultados · ${t.nome}` });
                    else if (a) atualizar({ periodo: { nome: a.nome, inicio: a.inicio, fim: a.fim }, titulo: `Fechamento de ${a.ano}` });
                    else atualizar({ periodo: { ...rascunho.periodo, nome: rascunho.periodo.nome || "Período" } });
                  }}
                >
                  <optgroup label="Trimestres">
                    {trimestres.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nome} · {formatShortDate(t.inicio)} a {formatShortDate(t.fim)}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Ano inteiro">
                    {periodosAnuais.map((p) => (
                      <option key={p.ano} value={`ano:${p.ano}`}>
                        {hoje <= p.fim && hoje >= p.inicio ? `${p.ano} até agora` : `Fechamento de ${p.ano}`} · {formatShortDate(p.inicio)} a {formatShortDate(p.fim)}
                      </option>
                    ))}
                  </optgroup>
                  <option value="personalizado">Outras datas</option>
                </Select>
                {trimestres.length === 0 ? (
                  <p className="flex items-start gap-1.5 text-xs text-text-light">
                    <CalendarRange className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Cadastre os trimestres em{" "}
                      <Link href="/gestao/configuracoes" className="font-semibold text-primary hover:underline">
                        Configurar portal → Ranking e premiação
                      </Link>{" "}
                      para escolher com um toque.
                    </span>
                  </p>
                ) : null}
              </div>
              {valorPeriodo === "personalizado" ? (
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2">
                    <TextField label="Nome do período" value={rascunho.periodo.nome} onChange={(e) => atualizar({ periodo: { ...rascunho.periodo, nome: e.target.value } })} />
                  </div>
                  <TextField label="Início" type="date" value={rascunho.periodo.inicio} onChange={(e) => atualizar({ periodo: { ...rascunho.periodo, inicio: e.target.value } })} />
                  <TextField label="Fim" type="date" value={rascunho.periodo.fim} onChange={(e) => atualizar({ periodo: { ...rascunho.periodo, fim: e.target.value } })} />
                </div>
              ) : null}
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-text">Reunião da agenda (QR de presença)</span>
                <Select aria-label="Reunião da agenda" value={rascunho.eventoId ?? ""} onChange={(e) => atualizar({ eventoId: e.target.value || null })}>
                  <option value="">Sem QR de presença</option>
                  {reunioesAgenda.map((e) => (
                    <option key={e.id} value={e.id}>
                      {formatShortDate(e.data)} · {e.titulo}
                    </option>
                  ))}
                </Select>
                {semPermissao && evento ? <p className="text-xs text-warning">O QR ao vivo precisa da permissão Eventos.</p> : null}
              </div>
          </div>
        ) : null}
      </Modal>
      <Modal open={janela === "novos"} onClose={() => setJanela(null)} title={`Novos atletas${calculo ? ` · ${calculo.novos.length}` : ""}`} description="Quem aparece no slide de boas-vindas. Inclua ou tire alguém se precisar." size="md" mobileSheet footer={<Button onClick={() => setJanela(null)}>Pronto</Button>}>
        {calculo && dados.atletas && rascunho ? <EditorNovos atletas={dados.atletas} novos={calculo.novos} rascunho={rascunho} onChange={atualizar} /> : null}
      </Modal>
      <Modal open={janela === "revisar"} onClose={() => setJanela(null)} title="Antes de apresentar" description="O que pode sair errado no telão." size="md" mobileSheet footer={<Button onClick={() => setJanela(null)}>Fechar</Button>}>
        <div className="flex flex-col gap-3">
          {verificacoes ? (
            <AntesDeApresentar
              itens={verificacoes}
              onIrAoSlide={(id) => {
                setJanela(null);
                selecionarSecao(id);
              }}
            />
          ) : null}
          {rascunho ? numerosDaReuniao : null}
          <CopiaDeSeguranca gerando={exportando !== null && formato === "pdf" ? exportando : null} total={total} onBaixar={() => void baixarPdf()} />
        </div>
      </Modal>
      <Modal open={janela === "numeros"} onClose={() => setJanela(null)} title="Números da reunião" description="Fechados, os slides não mudam com lançamentos novos até você atualizar." size="md" mobileSheet footer={<Button onClick={() => setJanela(null)}>Pronto</Button>}>
        {rascunho ? numerosDaReuniao : null}
      </Modal>
      <Modal
        open={janela === "fora"}
        onClose={() => setJanela(null)}
        title={`Fora da apresentação${rascunho?.excluidos?.length ? ` · ${rascunho.excluidos.length}` : ""}`}
        description="Quem não deve aparecer nos slides desta reunião. O próximo da lista sobe."
        size="md"
        mobileSheet
        footer={<Button onClick={() => setJanela(null)}>Pronto</Button>}
      >
        {dados.atletas && rascunho ? <ForaDaApresentacao atletas={dados.atletas} excluidos={rascunho.excluidos ?? []} onChange={(excluidos) => atualizar({ excluidos })} /> : null}
      </Modal>

      {modalAssistente}

      <Modal
        open={revisao !== null}
        onClose={() => setRevisao(null)}
        title="Antes de apresentar"
        description="Alguns pontos podem aparecer errados no telão. Dá para apresentar assim mesmo."
        size="md"
        mobileSheet
        footer={
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => {
                setRevisao(null);
                setAba("reuniao");
                mudarRecolhida(false);
              }}
            >
              Ajustar primeiro
            </Button>
            <Button
              onClick={() => {
                const i = revisao;
                setRevisao(null);
                if (i !== null) setApresentando(i);
              }}
            >
              <MonitorPlay className="size-4" aria-hidden="true" />
              Apresentar assim mesmo
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          {verificacoes ? (
            <ListaDeVerificacoes
              itens={verificacoes.filter((v) => v.nivel === "atencao")}
              onIrAoSlide={(id) => {
                setJanela(null);
                selecionarSecao(id);
              }}
            />
          ) : null}
          <CopiaDeSeguranca gerando={exportando !== null && formato === "pdf" ? exportando : null} total={total} onBaixar={() => void baixarPdf()} />
        </div>
      </Modal>

      {podeEnviar && resumoAtletas ? (
        <NoticiaModal
          key={envio.versao}
          open={envio.aberto}
          inicial={{ ...resumoAtletas, notificar: true }}
          onClose={() => setEnvio((e) => ({ ...e, aberto: false }))}
        />
      ) : null}

      {/* Slides em tamanho real, fora da tela, só para gerar o PDF. */}
      {exportando !== null && calculo ? (
        <div aria-hidden="true" style={{ position: "fixed", left: -20000, top: 0, pointerEvents: "none" }}>
          {calculo.slides.map((s, i) => (
            <div key={s.chave} ref={(n) => { nosPdf.current[i] = n; }}>
              {renderSlide(i, true)}
            </div>
          ))}
        </div>
      ) : null}

      {modalApagar}
      {rascunho ? (
        <EnquadrarFoto
          aberto={!!enquadrando}
          nome={enquadrando?.nome ?? ""}
          foto={enquadrando ? fotoDe(enquadrando.id) : undefined}
          valor={(enquadrando && rascunho.enquadramentos?.[enquadrando.id]) || ENQUADRAMENTO_PADRAO}
          onChange={(e) => {
            if (!enquadrando) return;
            const resto = Object.fromEntries(Object.entries(rascunho.enquadramentos ?? {}).filter(([k]) => k !== enquadrando.id));
            atualizar({ enquadramentos: e ? { ...resto, [enquadrando.id]: e } : resto });
          }}
          onFechar={() => setEnquadrando(null)}
        />
      ) : null}
    </div>
  );
}
