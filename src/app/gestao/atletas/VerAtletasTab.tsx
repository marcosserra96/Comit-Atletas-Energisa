"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import {
  IdCard,
  Search,
  Users,
  LinkIcon,
  LayoutGrid,
  List,
  FileSpreadsheet,
  Eye,
  Table2,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { carregarTodosLancamentos } from "@/lib/lancamentosCache";
import { consolidarAtividades } from "@/lib/activityConsolidation";
import { useActiveSession } from "@/lib/session/SessionProvider";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { MenuAcoes, useMenuDeContexto, type AcaoDoMenu } from "@/components/ui/MenuAcoes";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/ui/EmptyState";
import { equipeLabel, isWaitlisted, ehMembroDoElenco } from "@/lib/labels";
import { formatKmTotal, formatNumero, formatPontos, formatShortDate } from "@/lib/format";
import { exportToExcel } from "@/lib/excel";
import { cn } from "@/lib/cn";
import { perfilAtletaVisivel } from "@/lib/athleteVisibility";
import { FichaAtletaModal } from "./ficha/FichaAtletaModal";
import { AtletasPlanilha } from "./AtletasPlanilha";
import { idadeEm, SEXO_TEXTO, type Alteracoes } from "@/lib/atletasPlanilha";
import { dataIsoLocal } from "@/lib/date";
import { PainelNumeros } from "@/components/ui/PainelNumeros";
import type { AtletaDoc, Equipe } from "@/lib/types";
import { AvatarAtleta } from "@/components/atletas/AvatarAtleta";
import { useFotosAtletas } from "@/lib/fotos";

type FiltroModalidade = "todas" | "corrida" | "bicicleta";
type Visualizacao = "cards" | "lista" | "tabela";

interface Resumo {
  km: number;
  eventos: number;
  ultimo: string | null;
}

export function VerAtletasTab() {
  const searchParams = useSearchParams();
  const { usuario } = useActiveSession();
  const isAdmin = usuario.role === "administrador";
  const [atletas, setAtletas] = useState<AtletaDoc[] | null>(null);
  const [resumos, setResumos] = useState<Record<string, Resumo>>({});
  const [busca, setBusca] = useState(() => searchParams.get("q") ?? "");
  const [filtroModalidade, setFiltroModalidade] = useState<FiltroModalidade>("todas");
  const [filtroSituacao, setFiltroSituacao] = useState<"ativos" | "todos" | "inativos">("ativos");
  const [visualizacao, setVisualizacao] = useState<Visualizacao>("cards");
  const [fichaAberta, setFichaAberta] = useState<AtletaDoc | null>(null);
  // Fica aqui (e não na tabela) para não se perder ao trocar de visualização.
  const [alteracoes, setAlteracoes] = useState<Alteracoes>({});
  const pendentes = Object.keys(alteracoes).length;

  // `?ficha=<id>` abre a ficha direto (links da Visão estratégica).
  const fichaDaUrl = searchParams.get("ficha");
  const [fichaDaUrlAberta, setFichaDaUrlAberta] = useState<string | null>(null);
  if (atletas && fichaDaUrl && fichaDaUrl !== fichaDaUrlAberta) {
    setFichaDaUrlAberta(fichaDaUrl);
    const alvo = atletas.find((a) => a.id === fichaDaUrl);
    if (alvo) setFichaAberta(alvo);
  }

  function fecharFicha() {
    setFichaAberta(null);
    if (fichaDaUrl) {
      const url = new URL(window.location.href);
      url.searchParams.delete("ficha");
      window.history.replaceState(null, "", url);
    }
  }

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(db, "atletas"), orderBy("nome", "asc")),
      (snap) => {
        setAtletas(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as AtletaDoc)
            .filter((a) => perfilAtletaVisivel(a) && ehMembroDoElenco(a.equipe)),
        );
      },
      () => setAtletas([]),
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    carregarTodosLancamentos().then((lancamentos) => {
      const acc: Record<string, Resumo> = {};
      for (const atividade of consolidarAtividades(lancamentos)) {
        const atual = acc[atividade.atletaId] ?? { km: 0, eventos: 0, ultimo: null };
        atual.km += atividade.km;
        atual.eventos += 1;
        if (!atual.ultimo || atividade.data > atual.ultimo) atual.ultimo = atividade.data;
        acc[atividade.atletaId] = atual;
      }
      setResumos(acc);
    }, () => setResumos({}));
  }, []);

  const filtrados = useMemo(() => {
    if (!atletas) return [];
    return atletas.filter((a) => {
      const matchModalidade =
        filtroModalidade === "todas" ||
        a.equipe === filtroModalidade ||
        a.equipe === (`fila_${filtroModalidade}` as Equipe);
      const termo = busca.trim().toLowerCase();
      const matchBusca =
        !termo ||
        [a.nome, a.localidade, a.empresa, a.email].some((v) => (v ?? "").toLowerCase().includes(termo));
      const matchSituacao =
        filtroSituacao === "todos" ||
        (filtroSituacao === "ativos" && a.ativo) ||
        (filtroSituacao === "inativos" && !a.ativo);
      return matchModalidade && matchBusca && matchSituacao;
    });
  }, [atletas, busca, filtroModalidade, filtroSituacao]);
  const fotos = useFotosAtletas(filtrados);

  const kmTotal = filtrados.reduce((sum, a) => sum + (resumos[a.id]?.km ?? 0), 0);
  const kmBike = filtrados
    .filter((a) => a.equipe === "bicicleta")
    .reduce((sum, a) => sum + (resumos[a.id]?.km ?? 0), 0);
  const kmCorrida = filtrados
    .filter((a) => a.equipe === "corrida")
    .reduce((sum, a) => sum + (resumos[a.id]?.km ?? 0), 0);
  const totalParticipacoes = filtrados.reduce((sum, a) => sum + (resumos[a.id]?.eventos ?? 0), 0);

  function visualizarComoAtleta(id: string) {
    window.open(`/dashboard?visualizarAtleta=${encodeURIComponent(id)}`, "_blank", "noopener");
  }

  function handleExportar() {
    const hoje = dataIsoLocal();
    exportToExcel(
      `atletas-${hoje}.xlsx`,
      "Atletas",
      filtrados.map((a) => ({
        Nome: a.nome,
        "E-mail": a.email ?? "",
        Telefone: a.telefone ?? "",
        Empresa: a.empresa ?? "",
        Localidade: a.localidade ?? "",
        "Data de nascimento": a.dataNascimento ?? "",
        Idade: idadeEm(a.dataNascimento, hoje) ?? "",
        Sexo: a.sexo && a.sexo !== "Outro" ? SEXO_TEXTO[a.sexo] : "",
        Equipe: equipeLabel[a.equipe],
        Situação: isWaitlisted(a.equipe) ? "Na fila" : a.ativo ? "Ativo" : "Inativo",
        "Ano de entrada": a.anoEntrada ?? "",
        "Na equipe desde": a.entrouNaEquipeEm ?? "",
        "Acesso ao portal": a.authUid ? "Com login" : "Sem login",
        Pontos: a.pontuacaoTotal,
        "Km total": Math.round((resumos[a.id]?.km ?? 0) * 10) / 10,
        Participações: resumos[a.id]?.eventos ?? 0,
        "Última atividade": resumos[a.id]?.ultimo ?? "",
      })),
    );
  }

  // Clique direito num atleta: as mesmas ações do "⋯".
  const contexto = useMenuDeContexto();
  const acoesDoAtleta = (a: AtletaDoc): AcaoDoMenu[] => [
    { rotulo: "Abrir ficha", icone: IdCard, onSelect: () => setFichaAberta(a) },
    ...(isAdmin ? [{ rotulo: "Visualizar como atleta", icone: Eye, onSelect: () => visualizarComoAtleta(a.id) }] : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <PainelNumeros
        itens={[
          { rotulo: "Km total", valor: formatKmTotal(kmTotal), detalhe: "Soma dos atletas" },
          { rotulo: "Bike", valor: formatKmTotal(kmBike) },
          { rotulo: "Corrida", valor: formatKmTotal(kmCorrida) },
          { rotulo: "Na lista", valor: String(filtrados.length), detalhe: `${totalParticipacoes} participações` },
        ]}
      />

      <Card>
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-bold text-text">Lista de atletas</p>
            <p className="text-xs text-text-light">
              {visualizacao === "tabela"
                ? "Corrija nome, e-mail, empresa, localidade, nascimento, sexo e ano de entrada direto nas células."
                : "Clique num atleta para abrir a ficha completa."}
            </p>
          </div>
          <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleExportar} disabled={filtrados.length === 0}>
            <FileSpreadsheet className="size-3.5" />
            Exportar
          </Button>
          <div className="hidden w-fit gap-1 rounded-[var(--radius-sm)] border border-border bg-bg p-[3px] sm:flex">
            <button
              onClick={() => setVisualizacao("cards")}
              className={cn(
                "flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium transition-colors",
                visualizacao === "cards"
                  ? "bg-bg-card font-semibold text-primary shadow-sm"
                  : "text-text-light",
              )}
            >
              <LayoutGrid className="size-3.5" />
              Cards
            </button>
            <button
              onClick={() => setVisualizacao("lista")}
              className={cn(
                "flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium transition-colors",
                visualizacao === "lista"
                  ? "bg-bg-card font-semibold text-primary shadow-sm"
                  : "text-text-light",
              )}
            >
              <List className="size-3.5" />
              Lista
            </button>
            <button
              onClick={() => setVisualizacao("tabela")}
              title="Corrigir os cadastros direto na tabela, como numa planilha"
              className={cn(
                "flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium transition-colors",
                visualizacao === "tabela"
                  ? "bg-bg-card font-semibold text-primary shadow-sm"
                  : "text-text-light",
              )}
            >
              <Table2 className="size-3.5" />
              Editar em tabela
              {pendentes && visualizacao !== "tabela" ? (
                <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold leading-4 text-on-accent">{pendentes}</span>
              ) : null}
            </button>
          </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-text">Buscar</label>
            <div className="flex h-10 items-center gap-2 rounded-[var(--radius)] border border-border bg-bg-card px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
              <Search className="size-4 text-text-muted" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Nome, e-mail, empresa ou cidade…"
                className="h-full w-full bg-transparent text-sm text-text placeholder:text-text-muted outline-none"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-text">Equipe</label>
            <Select
              value={filtroModalidade}
              onChange={(e) => setFiltroModalidade(e.target.value as FiltroModalidade)}
            >
              <option value="todas">Todas as equipes</option>
              <option value="corrida">Corrida</option>
              <option value="bicicleta">Bike</option>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-text">Situação</label>
            <Select
              value={filtroSituacao}
              onChange={(e) => setFiltroSituacao(e.target.value as typeof filtroSituacao)}
            >
              <option value="ativos">Ativos</option>
              <option value="todos">Todos</option>
              <option value="inativos">Inativos</option>
            </Select>
          </div>
        </div>
      </Card>

      {atletas === null ? (
        <Card className="h-40 animate-pulse" />
      ) : filtrados.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Nenhum atleta encontrado"
            description="Cadastre atletas ou ajuste os filtros para ver resultados."
          />
        </Card>
      ) : visualizacao === "tabela" ? (
        <AtletasPlanilha
          linhas={filtrados}
          todos={atletas}
          alteracoes={alteracoes}
          setAlteracoes={setAlteracoes}
          onAbrirFicha={setFichaAberta}
        />
      ) : visualizacao === "cards" ? (
        // Uma linha por atleta (no celular, uma lista só): tocar abre a ficha; o resto fica no "⋯".
        <Card padding="none" className="overflow-hidden sm:border-0 sm:bg-transparent sm:shadow-none">
          <ul className="divide-y divide-border-subtle sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 lg:grid-cols-3">
            {filtrados.map((a) => {
              const resumo = resumos[a.id];
              const situacao = isWaitlisted(a.equipe) ? "Na fila" : a.ativo ? null : "Inativo";
              const detalhes = [
                `${formatPontos(a.pontuacaoTotal)} pts`,
                resumo?.km ? `${formatNumero(resumo.km, 0)} km` : null,
              ].filter(Boolean);
              return (
                <li
                  key={a.id}
                  onContextMenu={contexto.abrir(acoesDoAtleta(a), `Ações de ${a.nome}`)}
                  className="flex items-center gap-1 pr-2 sm:rounded-[var(--radius-lg)] sm:border sm:border-border sm:bg-bg-card sm:shadow-[var(--shadow-card)]"
                >
                  <button
                    type="button"
                    onClick={() => setFichaAberta(a)}
                    className="group flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-lg)] px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                  >
                    <AvatarAtleta nome={a.nome} foto={fotos[a.id]} className={cn("size-10 text-sm", !a.ativo && "opacity-60")} tom="bg-primary/10 text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn("truncate font-semibold group-hover:text-primary", a.ativo ? "text-text" : "text-text-light")}>{a.nome}</span>
                        {situacao ? (
                          <Badge tone={situacao === "Na fila" ? "warning" : "neutral"} className="shrink-0 px-2 py-0.5">
                            {situacao}
                          </Badge>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs text-text-light">
                        {equipeLabel[a.equipe]} · {detalhes.join(" · ")}
                      </span>
                      {!a.authUid ? (
                        <span className="mt-0.5 flex items-center gap-1 text-xs text-text-muted">
                          <LinkIcon className="size-3" aria-hidden="true" />
                          Ainda sem login
                        </span>
                      ) : null}
                    </span>
                  </button>
                  <MenuAcoes rotulo={`Ações de ${a.nome}`} acoes={acoesDoAtleta(a)} />
                </li>
              );
            })}
          </ul>
        </Card>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-left text-xs text-text-light">
                <th className="px-3.5 py-2.5 font-bold">Atleta</th>
                <th className="px-3.5 py-2.5 font-bold">Equipe</th>
                <th className="px-3.5 py-2.5 font-bold">Pontos</th>
                <th className="px-3.5 py-2.5 font-bold">KM</th>
                <th className="px-3.5 py-2.5 font-bold">Eventos</th>
                <th className="px-3.5 py-2.5 font-bold">Último</th>
                <th className="px-3.5 py-2.5 font-bold">Status</th>
                <th className="px-3.5 py-2.5"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((a) => {
                const resumo = resumos[a.id];
                return (
                  <tr key={a.id} onContextMenu={contexto.abrir(acoesDoAtleta(a), `Ações de ${a.nome}`)} className="border-b border-border last:border-0 hover:bg-primary/[0.03]">
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-3">
                        <AvatarAtleta nome={a.nome} foto={fotos[a.id]} className="size-8 text-xs" tom="bg-primary/10 text-primary" />
                        <div className="min-w-0">
                          <p className="font-semibold text-text">{a.nome}</p>
                          <p className="text-xs text-text-light">{a.email ?? "—"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 text-text-light">{equipeLabel[a.equipe]}</td>
                    <td className="px-3.5 py-2.5 text-text-light">{formatPontos(a.pontuacaoTotal)}</td>
                    <td className="px-3.5 py-2.5 tabular-nums text-text-light">{formatKmTotal(resumo?.km ?? 0)}</td>
                    <td className="px-3.5 py-2.5 text-text-light">{resumo?.eventos ?? 0}</td>
                    <td className="px-3.5 py-2.5 text-text-light">
                      {resumo?.ultimo ? formatShortDate(resumo.ultimo) : "—"}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <Badge tone={isWaitlisted(a.equipe) ? "warning" : a.ativo ? "success" : "neutral"}>
                        {isWaitlisted(a.equipe) ? "Na fila" : a.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setFichaAberta(a)}>
                          <IdCard className="size-3.5" aria-hidden="true" />
                          Ficha
                        </Button>
                        {isAdmin ? (
                          <MenuAcoes
                            rotulo={`Ações de ${a.nome}`}
                            acoes={[{ rotulo: "Visualizar como atleta", icone: Eye, onSelect: () => visualizarComoAtleta(a.id) }]}
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {contexto.menu}
      <FichaAtletaModal
        key={fichaAberta?.id ?? "none"}
        atleta={fichaAberta}
        onClose={fecharFicha}
      />
    </div>
  );
}

