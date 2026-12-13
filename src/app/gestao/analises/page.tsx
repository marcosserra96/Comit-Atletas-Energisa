"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { Bookmark, ChartColumnBig, Download, ImageDown, Link2, Presentation, RotateCcw, Trash2 } from "lucide-react";
import { db } from "@/lib/firebase";
import { useActiveSession } from "@/lib/session/SessionProvider";
import { temPermissao } from "@/lib/permissoes";
import { carregarTodosLancamentos } from "@/lib/lancamentosCache";
import { useRegrasDeTreino } from "@/lib/useRegrasDeTreino";
import { useDiasTreino } from "@/lib/useDiasTreino";
import { useTrimestresDoCalendario } from "@/lib/useTrimestresDoCalendario";
import { hojeBrasil } from "@/lib/calendarioPremiacao";
import { exportToExcel } from "@/lib/excel";
import { cn } from "@/lib/cn";
import {
  ESCOLHA_PADRAO,
  PRONTAS,
  configDaEscolha,
  escreverEscolha,
  lerEscolha,
  prontaAtiva,
  resolverPeriodo,
  type EscolhaAnalise,
} from "@/lib/analises/config";
import { DIMENSOES, MEDIDAS, combinacaoInvalida, registrosDaLinha, variacao, type LinhaResultado } from "@/lib/analises/motor";
import { SEM_VALOR, analisar, parteDoTotal, textoDaFaixa } from "@/lib/analises/faixas";
import { formatNumero } from "@/lib/format";
import { AtletasDaFaixa } from "./AtletasDaFaixa";
import { NOME_MAXIMO, type AnaliseSalva } from "@/lib/analises/salvas";
import { filtrosDaAnalise, tituloDaAnalise } from "@/lib/analises/formatar";
import { apiAutenticada } from "@/lib/apiCliente";
import { idDoAtleta } from "@/lib/modalidade";
import { Modal } from "@/components/ui/Modal";
import { TextField } from "@/components/ui/TextField";
import { FichaAtletaModal } from "../atletas/ficha/FichaAtletaModal";
import { DetalheDaLinha } from "./DetalheDaLinha";
import { LevarParaApresentacao } from "./LevarParaApresentacao";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { NotAuthorized } from "@/components/ui/NotAuthorized";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PainelNumeros } from "@/components/ui/PainelNumeros";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { Construtor } from "./Construtor";
import { PerguntaComIA } from "./PerguntaComIA";
import { RelatorioDaIA } from "./RelatorioDaIA";
import type { PedidoDeRelatorio } from "@/lib/analises/relatorio";
import { Grafico, TabelaCruzada, TabelaResultado, formatValor, formatVariacao } from "./Resultado";
import type { AtletaDoc, HistoricoMensalDoc, HistoricoPontoDoc, RegraPontuacaoDoc } from "@/lib/types";

interface Dados {
  atletas: AtletaDoc[];
  lancamentos: HistoricoPontoDoc[];
  resumos: HistoricoMensalDoc[];
  regras: RegraPontuacaoDoc[];
}

export default function AnalisesPage() {
  const { usuario } = useActiveSession();
  const pode = temPermissao(usuario, "analises");
  if (!pode) return <NotAuthorized />;
  return <Analises />;
}

function Analises() {
  const { show } = useToast();
  const { usuario } = useActiveSession();
  const podeVerFicha = temPermissao(usuario, "atletas");
  // Levar para a apresentação: precisa poder editar as reuniões de resultados.
  const podeApresentacao = temPermissao(usuario, "informativo");
  const [levando, setLevando] = useState(false);
  // Detalhe de uma linha ("de onde veio esse número") e a ficha aberta a partir dele.
  const [linhaAberta, setLinhaAberta] = useState<LinhaResultado | null>(null);
  const [fichaId, setFichaId] = useState<string | null>(null);
  // Análises salvas pelo comitê.
  const [salvas, setSalvas] = useState<AnaliseSalva[] | null>(null);
  const [salvando, setSalvando] = useState<{ nome: string } | null>(null);
  const [gravando, setGravando] = useState(false);
  const [gerandoImagem, setGerandoImagem] = useState(false);
  const areaDaImagem = useRef<HTMLDivElement>(null);
  const regrasTreino = useRegrasDeTreino();
  const diasTreino = useDiasTreino();
  const trimestres = useTrimestresDoCalendario();
  const [dados, setDados] = useState<Dados | null>(null);
  // Relatório da IA (pergunta com vários pedidos), por cima do construtor.
  const [relatorio, setRelatorio] = useState<PedidoDeRelatorio | null>(null);
  const [erro, setErro] = useState(false);
  const [escolha, setEscolha] = useState<EscolhaAnalise | null>(null);

  // A análise montada fica na URL: dá para salvar nos favoritos ou mandar o link.
  useEffect(() => {
    const id = window.setTimeout(() => setEscolha(lerEscolha(window.location.search)), 0);
    return () => window.clearTimeout(id);
  }, []);

  const carregar = useCallback(async () => {
    setErro(false);
    try {
      const [atletasSnap, lancamentos, resumosSnap, regrasSnap] = await Promise.all([
        getDocs(collection(db, "atletas")),
        carregarTodosLancamentos(),
        getDocs(collection(db, "historico_mensal")),
        getDocs(collection(db, "regras_pontuacao")),
      ]);
      setDados({
        atletas: atletasSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as AtletaDoc),
        lancamentos,
        resumos: resumosSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as HistoricoMensalDoc),
        regras: regrasSnap.docs.map((d) => ({ ...(d.data() as RegraPontuacaoDoc), id: d.id })),
      });
    } catch {
      setErro(true);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => void carregar(), 0);
    return () => window.clearTimeout(id);
  }, [carregar]);

  const carregarSalvas = useCallback(() => {
    apiAutenticada<{ analises: AnaliseSalva[] }>("/api/analises/salvas")
      .then((r) => setSalvas(r.analises))
      .catch(() => setSalvas([]));
  }, []);
  useEffect(() => {
    const id = window.setTimeout(carregarSalvas, 0);
    return () => window.clearTimeout(id);
  }, [carregarSalvas]);

  // A IA está ligada? (mostra a caixa de pergunta)
  const [iaLigada, setIaLigada] = useState(false);
  useEffect(() => {
    let vivo = true;
    apiAutenticada<{ ia: boolean }>("/api/analises/perguntar")
      .then((r) => vivo && setIaLigada(r.ia))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  const mudar = useCallback((parcial: Partial<EscolhaAnalise>) => {
    setEscolha((atual) => {
      const nova = { ...(atual ?? ESCOLHA_PADRAO), ...parcial };
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${escreverEscolha(nova)}`);
      return nova;
    });
  }, []);

  const hoje = hojeBrasil();
  const periodo = useMemo(() => (escolha ? resolverPeriodo(escolha, hoje, trimestres) : null), [escolha, hoje, trimestres]);
  const invalida = escolha ? (combinacaoInvalida(escolha.medida, escolha.linhas) ?? combinacaoInvalida(escolha.medida, escolha.colunas)) : null;

  const resultado = useMemo(() => {
    if (!escolha || !periodo || !dados || !regrasTreino || invalida) return null;
    return analisar(configDaEscolha(escolha, periodo), {
      atletas: dados.atletas,
      lancamentos: dados.lancamentos,
      resumos: dados.resumos,
      regrasTreino,
      diasTreino,
      hoje,
    });
  }, [escolha, periodo, dados, regrasTreino, diasTreino, hoje, invalida]);

  const dadosAnalise = useMemo(
    () => (dados && regrasTreino ? { atletas: dados.atletas, lancamentos: dados.lancamentos, resumos: dados.resumos, regrasTreino, diasTreino, hoje } : null),
    [dados, regrasTreino, diasTreino, hoje],
  );
  const registros = useMemo(
    () => (linhaAberta && escolha && escolha.linhas !== "faixa" && periodo && dadosAnalise ? registrosDaLinha(configDaEscolha(escolha, periodo), dadosAnalise, linhaAberta.chave) : null),
    [linhaAberta, escolha, periodo, dadosAnalise],
  );

  const criterios = useMemo(
    () => (dados?.regras ?? []).map((r) => ({ id: r.id, descricao: r.descricao })).sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR")),
    [dados],
  );

  if (!escolha || !periodo) return null;
  const medida = MEDIDAS[escolha.medida];
  const comparando = escolha.comparar && !escolha.colunas && !!periodo.anterior;
  const ativa = prontaAtiva(escolha);
  const emFaixas = escolha.linhas === "faixa";
  const modoMedia = !emFaixas && escolha.modo === "media" && medida.agregacao === "soma" && escolha.linhas !== "atleta";
  // Em faixas, os números da tabela são de atletas (quantos em cada faixa), não da medida.
  const medidaDaTabela = emFaixas ? "atletas" : escolha.medida;
  const titulo = tituloDaAnalise(escolha);
  const criterioNome = criterios.find((c) => c.id === escolha.criterio)?.descricao;
  const filtrosTexto = filtrosDaAnalise(escolha, criterioNome);

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      show("success", "Link copiado. Quem tiver acesso a Análises abre a mesma análise.");
    } catch {
      show("info", "Não deu para copiar. Copie o endereço da barra do navegador.");
    }
  }

  const consultaAtual = escreverEscolha(escolha) || "?";
  const salvaAtiva = salvas?.find((x) => x.consulta === consultaAtual);

  async function salvarAnalise() {
    if (!salvando) return;
    setGravando(true);
    try {
      const r = await apiAutenticada<{ substituiu: boolean }>("/api/analises/salvas", { method: "POST", body: JSON.stringify({ nome: salvando.nome, consulta: consultaAtual }) });
      show("success", r.substituiu ? `"${salvando.nome.trim()}" atualizada.` : `"${salvando.nome.trim()}" salva para o comitê.`);
      setSalvando(null);
      carregarSalvas();
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível salvar agora.");
    } finally {
      setGravando(false);
    }
  }

  async function apagarSalva(a: AnaliseSalva) {
    try {
      await apiAutenticada("/api/analises/salvas", { method: "DELETE", body: JSON.stringify({ id: a.id }) });
      setSalvas((atual) => atual?.filter((x) => x.id !== a.id) ?? null);
      show("success", `"${a.nome}" apagada das salvas.`, {
        acao: {
          rotulo: "Desfazer",
          onClick: () =>
            void apiAutenticada("/api/analises/salvas", { method: "POST", body: JSON.stringify({ nome: a.nome, consulta: a.consulta }) }).then(carregarSalvas, () => show("error", "Não foi possível desfazer.")),
        },
      });
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível apagar agora.");
    }
  }

  /** Título, números e gráfico numa imagem para o grupo ou para um slide. */
  async function baixarImagem() {
    const area = areaDaImagem.current;
    if (!area || !escolha || !periodo) return;
    setGerandoImagem(true);
    try {
      const { toPng } = await import("html-to-image");
      const fundo = getComputedStyle(area.closest("[data-cartao-analise]") ?? area).backgroundColor || "#ffffff";
      const url = await toPng(area, {
        pixelRatio: 2,
        backgroundColor: fundo,
        style: { padding: "24px" },
        width: area.offsetWidth + 48,
        height: area.offsetHeight + 48,
        filter: (no) => !(no instanceof HTMLElement && no.dataset.foraDaImagem !== undefined),
      });
      const a = document.createElement("a");
      a.href = url;
      a.download = `analise-${escolha.medida}-por-${escolha.linhas}-${periodo.periodo.de}.png`;
      a.click();
    } catch {
      show("error", "Não foi possível gerar a imagem agora. Tente de novo.");
    } finally {
      setGerandoImagem(false);
    }
  }

  async function exportar() {
    if (!resultado || !escolha) return;
    const rotuloLinha = emFaixas ? `Faixa de ${medida.curto}` : DIMENSOES[escolha.linhas].rotulo;
    const linhas = resultado.linhas.map((l) => {
      const base: Record<string, unknown> = { [rotuloLinha]: l.rotulo };
      if (l.detalhe) base.Equipe = l.detalhe;
      if (l.meses != null) base["Meses considerados"] = l.meses;
      if (resultado.colunas) for (const c of resultado.colunas) base[c.rotulo] = l.celulas?.[c.chave] ?? null;
      base[resultado.colunas ? "Total" : emFaixas ? "Atletas" : medida.rotulo] = l.valor;
      if (emFaixas && l.chave !== SEM_VALOR) base["% dos atletas"] = parteDoTotal(l.valor, resultado.total) ?? 0;
      if (comparando) {
        base[`${emFaixas ? "Atletas" : medida.rotulo} antes`] = l.anterior ?? null;
        base["Variação"] = variacao(l.valor, l.anterior)?.abs ?? null;
        base["Variação (%)"] = variacao(l.valor, l.anterior)?.pct ?? null;
      }
      return base;
    });
    await exportToExcel(`analise-${escolha.medida}-por-${escolha.linhas}-${periodo!.periodo.de}.xlsx`, "Análise", linhas);
  }

  /** Faixas: quantos têm valor, a mediana e quantos estão na faixa mais alta. */
  function numerosDasFaixas() {
    if (!resultado || !escolha || !periodo) return [];
    const topo = resultado.faixas?.[0];
    const noTopo = topo ? resultado.linhas.find((l) => l.chave === topo.chave) : null;
    const semValor = resultado.linhas.find((l) => l.chave === SEM_VALOR)?.valor ?? 0;
    return [
      {
        rotulo: "Atletas nas faixas",
        valor: formatNumero(resultado.total ?? 0, 0),
        detalhe: semValor ? `${semValor} sem dado no período` : comparando && resultado.totalAnterior != null ? `${resultado.totalAnterior} no período anterior` : `de ${resultado.atletasNoFiltro} no filtro`,
      },
      { rotulo: "Mediana", valor: formatValor(escolha.medida, resultado.mediana), detalhe: "Metade fica acima, metade abaixo" },
      ...(topo && noTopo ? [{ rotulo: `Na faixa ${topo.rotulo}`, valor: textoDaFaixa(noTopo.valor, resultado.total) }] : []),
    ];
  }

  const totalRotulo = { soma: modoMedia ? "Média por atleta" : "Total", media: "Média", maximo: "Maior", contagem: "Total" }[medida.agregacao];
  const comValor = resultado?.linhas.filter((l) => (l.valor ?? 0) > 0) ?? [];
  const porVariacao = comparando && !emFaixas && escolha.ordem === "variacao" && escolha.linhas !== "mes" && escolha.linhas !== "diaSemana";
  const lider = !emFaixas && !resultado?.colunas && resultado?.linhas.length && !["mes", "diaSemana"].includes(escolha.linhas) ? (porVariacao ? resultado.linhas[0] : [...resultado.linhas].sort((a, b) => (b.valor ?? -Infinity) - (a.valor ?? -Infinity))[0]) : null;
  const variacaoLider = lider && porVariacao ? formatVariacao(escolha.medida, lider.valor, lider.anterior) : null;
  const variacaoTotal = comparando && resultado ? formatVariacao(escolha.medida, resultado.total, resultado.totalAnterior) : null;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Análises"
        subtitle="Monte a pergunta e veja a resposta em gráfico e tabela: para premiações, reuniões e para olhar mais a fundo."
        icon={ChartColumnBig}
      />

      {iaLigada ? <PerguntaComIA escolhaAtual={escolha} aplicar={(e) => mudar(e)} mostrarRelatorio={setRelatorio} hoje={hoje} criterios={criterios} trimestres={trimestres} /> : null}

      {relatorio ? <RelatorioDaIA relatorio={relatorio} dados={dadosAnalise} hoje={hoje} trimestres={trimestres} criterios={criterios} onFechar={() => setRelatorio(null)} /> : null}

      <section aria-labelledby="prontas-titulo" className="flex flex-col gap-2.5">
        <h2 id="prontas-titulo" className="text-sm font-bold text-text">
          Comece por uma pronta
        </h2>
        <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4 xl:grid-cols-6">
          {PRONTAS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => mudar({ ...ESCOLHA_PADRAO, ...p.escolha })}
              aria-pressed={ativa === p.id}
              className={cn(
                "flex w-48 shrink-0 snap-start flex-col gap-0.5 rounded-[var(--radius-lg)] border px-3.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-auto",
                ativa === p.id ? "border-primary bg-primary-subtle" : "border-border bg-bg-card hover:border-primary/40 hover:bg-bg-inset/60",
              )}
            >
              <span className={cn("text-sm font-semibold", ativa === p.id ? "text-primary" : "text-text")}>{p.titulo}</span>
              <span className="text-xs text-text-light [text-wrap:pretty]">{p.descricao}</span>
            </button>
          ))}
        </div>
      </section>

      {salvas && salvas.length > 0 ? (
        <section aria-labelledby="salvas-titulo" className="flex flex-col gap-2.5">
          <h2 id="salvas-titulo" className="text-sm font-bold text-text">
            Salvas pelo comitê
          </h2>
          <ul className="flex flex-wrap gap-2">
            {salvas.map((a) => {
              const ativaSalva = a.consulta === consultaAtual;
              return (
                <li key={a.id} className={cn("group flex items-center rounded-full border pl-1 transition-colors", ativaSalva ? "border-primary bg-primary-subtle" : "border-border bg-bg-card hover:border-primary/40")}>
                  <button
                    type="button"
                    onClick={() => mudar(lerEscolha(a.consulta))}
                    aria-pressed={ativaSalva}
                    title={a.criadoPorNome ? `Salva por ${a.criadoPorNome.split(" ")[0]}` : undefined}
                    className={cn("flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary", ativaSalva ? "text-primary" : "text-text")}
                  >
                    <Bookmark className="size-3.5 shrink-0" aria-hidden="true" />
                    {a.nome}
                  </button>
                  <button
                    type="button"
                    onClick={() => void apagarSalva(a)}
                    aria-label={`Apagar a análise salva ${a.nome}`}
                    title="Apagar das salvas"
                    className="mr-1 flex size-7 items-center justify-center rounded-full text-text-muted hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <Construtor escolha={escolha} mudar={mudar} criterios={criterios} cortesAtuais={resultado?.faixas?.map((f) => f.de)} />

      {erro ? (
        <InlineAlert tone="danger">
          Não foi possível carregar os dados agora.{" "}
          <button type="button" className="font-semibold underline" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </InlineAlert>
      ) : null}

      {invalida ? null : !resultado ? (
        erro ? null : <Card className="h-72 animate-pulse" aria-label="Calculando" />
      ) : (
        <Card className="flex flex-col gap-5" data-cartao-analise="">
          <div ref={areaDaImagem} className="flex flex-col gap-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold leading-tight text-text [text-wrap:balance]">{titulo}</h2>
              <p className="mt-1 text-sm text-text-secondary">
                <span className="first-letter:uppercase">{periodo.titulo}</span>
                {comparando ? `, comparado com ${periodo.tituloAnterior}` : ""}
              </p>
              <p className="text-xs text-text-light first-letter:uppercase">{filtrosTexto.join(", ")}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2" data-fora-da-imagem="">
              {podeApresentacao ? (
                <Button variant="secondary" size="sm" onClick={() => setLevando(true)} disabled={!resultado.linhas.length}>
                  <Presentation className="size-4" aria-hidden="true" />
                  Levar para a apresentação
                </Button>
              ) : null}
              <Button variant="secondary" size="sm" onClick={() => setSalvando({ nome: salvaAtiva?.nome ?? titulo })}>
                <Bookmark className="size-4" aria-hidden="true" />
                {salvaAtiva ? "Salva" : "Salvar"}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void baixarImagem()} loading={gerandoImagem} disabled={!resultado.linhas.length}>
                <ImageDown className="size-4" aria-hidden="true" />
                Imagem
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void copiarLink()}>
                <Link2 className="size-4" aria-hidden="true" />
                Copiar link
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void exportar()} disabled={!resultado.linhas.length}>
                <Download className="size-4" aria-hidden="true" />
                Excel
              </Button>
            </div>
          </div>

          {resultado.semResumoMensal ? (
            <InlineAlert tone="info">Com filtro de critério ou tipo, o Histórico mensal fica de fora: ele guarda só os totais do mês, sem o critério.</InlineAlert>
          ) : null}
          {escolha.medida === "aderencia" && diasTreino && !diasTreino.corrida.dias.length && !diasTreino.bicicleta.dias.length ? (
            <InlineAlert tone="warning">A agenda de treinos não está configurada: sem treinos previstos, não há aderência para calcular. Configure em Configurar portal.</InlineAlert>
          ) : null}
          {comparando && periodo.emAndamento ? (
            <InlineAlert tone="info">O período ainda não terminou: para a comparação ser justa, o anterior conta o mesmo número de dias, desde o começo dele.</InlineAlert>
          ) : null}

          {resultado.linhas.length === 0 ? (
            <EmptyState
              icon={ChartColumnBig}
              title="Nada para mostrar com esses filtros"
              description={resultado.linhasAntesDoCorte > 0 ? "Ninguém chegou ao mínimo escolhido. Diminua o mínimo ou tire o filtro." : "Não há lançamentos no período escolhido."}
              action={
                escolha.minimo != null ? (
                  <Button variant="secondary" size="sm" onClick={() => mudar({ minimo: null })}>
                    <RotateCcw className="size-4" aria-hidden="true" />
                    Tirar o mínimo
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {emFaixas ? (
                <PainelNumeros emLinhasNoCelular itens={numerosDasFaixas()} />
              ) : (
              <PainelNumeros
                emLinhasNoCelular={!!lider}
                itens={[
                  {
                    rotulo: totalRotulo,
                    valor: formatValor(escolha.medida, resultado.total),
                    detalhe: variacaoTotal ? `${variacaoTotal.texto} sobre ${periodo.tituloAnterior}` : undefined,
                    tom: variacaoTotal ? (variacaoTotal.tom === "sobe" ? "success" : variacaoTotal.tom === "desce" ? "danger" : undefined) : undefined,
                  },
                  lider
                    ? porVariacao
                      ? { rotulo: "Maior evolução", valor: lider.rotulo, detalhe: variacaoLider ? `${variacaoLider.texto} (${formatValor(escolha.medida, lider.anterior)} para ${formatValor(escolha.medida, lider.valor)})` : undefined }
                      : { rotulo: "Primeiro lugar", valor: lider.rotulo, detalhe: formatValor(escolha.medida, lider.valor) }
                    : { rotulo: `${DIMENSOES[escolha.linhas].rotulo} com valor`, valor: `${comValor.length} de ${resultado.linhas.length}` },
                  { rotulo: "Atletas no filtro", valor: String(resultado.atletasNoFiltro) },
                ]}
              />
              )}
              {resultado.colunas ? (
                <TabelaCruzada
                  // Faixas por mês: a última coluna é a faixa do período inteiro, não a soma dos meses.
                  rotuloTotal={emFaixas ? (escolha.colunas === "mes" ? "No período" : "Total") : undefined}
                  resultado={resultado}
                  medida={medidaDaTabela} rotuloLinha={emFaixas ? `Faixa de ${medida.curto}` : DIMENSOES[escolha.linhas].rotulo} onAbrirLinha={setLinhaAberta} />
              ) : (
                <>
                  <Grafico
                    resultado={resultado}
                    medida={medidaDaTabela}
                    linhas={escolha.linhas}
                    comparando={comparando}
                    porVariacao={porVariacao}
                    rotuloAtual={periodo.titulo}
                    rotuloAnterior={periodo.tituloAnterior}
                    textoDoValor={emFaixas ? (l) => (l.chave === SEM_VALOR ? formatNumero(l.valor ?? 0, 0) : `${formatNumero(l.valor ?? 0, 0)} · ${parteDoTotal(l.valor, resultado.total) ?? 0}%`) : undefined}
                  />
                  {/* A tabela fica fora da imagem: o gráfico já mostra os mesmos números. */}
                  <div data-fora-da-imagem="" className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <p className="text-xs text-text-light">{emFaixas ? "Clique numa faixa para ver quem está nela." : "Clique num nome para ver os lançamentos que formam o número."}</p>
                      {/* Atalho entre as duas formas de olhar o mesmo número. */}
                      {escolha.linhas === "atleta" && escolha.medida !== "atletas" && !escolha.colunas ? (
                        <Button variant="ghost" size="sm" onClick={() => mudar({ linhas: "faixa" })}>
                          Ver em faixas
                        </Button>
                      ) : emFaixas ? (
                        <Button variant="ghost" size="sm" onClick={() => mudar({ linhas: "atleta", colunas: null })}>
                          Ver atleta por atleta
                        </Button>
                      ) : null}
                    </div>
                    <TabelaResultado
                      key={`${escolha.medida}-${escolha.linhas}`}
                      resultado={resultado}
                      medida={medidaDaTabela}
                      emFaixas={emFaixas}
                      rotuloLinha={emFaixas ? `Faixa de ${medida.curto}` : DIMENSOES[escolha.linhas].rotulo}
                      comparando={comparando}
                      porVariacao={porVariacao}
                      mostrarPosicao={escolha.linhas === "atleta"}
                      onAbrirLinha={setLinhaAberta}
                    />
                  </div>
                </>
              )}
            </>
          )}
          </div>
        </Card>
      )}
      <AtletasDaFaixa
        linha={emFaixas ? linhaAberta : null}
        membros={(linhaAberta && resultado?.membros?.[linhaAberta.chave]) || []}
        total={resultado?.total ?? null}
        medida={escolha.medida}
        periodoTitulo={periodo.titulo}
        comparando={comparando}
        onFechar={() => setLinhaAberta(null)}
        onAbrirAtleta={
          podeVerFicha
            ? (id) => {
                setFichaId(idDoAtleta(id));
                setLinhaAberta(null);
              }
            : undefined
        }
      />
      <DetalheDaLinha
        linha={emFaixas ? null : linhaAberta}
        registros={registros}
        medida={escolha.medida}
        porAtleta={escolha.linhas === "atleta"}
        periodoTitulo={periodo.titulo}
        onFechar={() => setLinhaAberta(null)}
        onAbrirFicha={
          escolha.linhas === "atleta" && podeVerFicha && linhaAberta
            ? () => {
                setFichaId(idDoAtleta(linhaAberta.chave));
                setLinhaAberta(null);
              }
            : undefined
        }
      />
      <FichaAtletaModal atleta={dados?.atletas.find((a) => a.id === fichaId) ?? null} onClose={() => setFichaId(null)} />

      {levando ? <LevarParaApresentacao aberto consulta={consultaAtual} nomeSugerido={salvaAtiva?.nome ?? titulo} onClose={() => setLevando(false)} /> : null}
      <Modal
        open={!!salvando}
        onClose={() => setSalvando(null)}
        title={salvaAtiva ? "Atualizar a análise salva" : "Salvar para o comitê"}
        description="Fica no topo da página, ao lado das prontas, para todos com acesso a Análises. Com o mesmo nome, substitui a anterior."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setSalvando(null)}>
              Cancelar
            </Button>
            <Button onClick={() => void salvarAnalise()} loading={gravando} disabled={!salvando?.nome.trim()}>
              Salvar
            </Button>
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void salvarAnalise();
          }}
        >
          <TextField label="Nome" value={salvando?.nome ?? ""} maxLength={NOME_MAXIMO} autoFocus onChange={(e) => setSalvando({ nome: e.target.value })} placeholder="Ex.: Km do ano para o troféu" />
        </form>
      </Modal>
    </div>
  );
}
