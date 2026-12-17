"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock4,
  KeyRound,
  ListChecks,
  Moon,
  Sparkles,
  UserX,
  Users,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { SportBadge } from "@/components/ui/SportBadge";
import { formatPontos, formatShortDate, plural } from "@/lib/format";
import { hojeBrasil, type avisoDeFimDoCalendario } from "@/lib/calendarioPremiacao";
import { mesParaConfirmar, type MesesFechados, type TrimestreDoResumo } from "@/lib/resumoPeriodo";
import { PerguntaFechamento } from "@/components/fechamento/PerguntaFechamento";
import { equipeLabel } from "@/lib/labels";
import { ehReuniao, horarioDoEvento } from "@/lib/eventos";
import { RequestCard } from "./atletas/RequestCard";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { LinkDeSenha } from "@/components/senha/LinkDeSenha";
import { dispensarPedidoSenha, gerarLinkSenha, type LinkSenha, type PedidoSenha } from "@/lib/senhaComite";
import { FichaAtletaModal } from "./atletas/ficha/FichaAtletaModal";
import { LembreteParados } from "./LembreteParados";
import { AvatarAtleta } from "@/components/atletas/AvatarAtleta";
import { useFotoAtleta } from "@/lib/fotos";
import type { AtletaDoc, EventoDoc, RegraPontuacaoDoc, SolicitacaoAcessoDoc } from "@/lib/types";
import { AvatarPessoa } from "@/components/atletas/AvatarAtleta";

export type ChaveAtencao = "fechamento" | "calendario" | "senhas" | "solicitacoes" | "fila" | "eventos" | "inativos" | "semParticipacao" | "criterios";

export interface DadosAtencao {
  solicitacoes: SolicitacaoAcessoDoc[] | null;
  pedidosSenha: PedidoSenha[];
  atletasSemVinculo: AtletaDoc[];
  /** Cadastros com login: o pedido pode trocar o e-mail de acesso deles. */
  atletasComLogin: AtletaDoc[];
  fila: AtletaDoc[];
  eventosPendentes: EventoDoc[];
  inativos30d: AtletaDoc[];
  semParticipacao: AtletaDoc[];
  criteriosSemUso: RegraPontuacaoDoc[];
  /** Começo do mês: o mês anterior ainda sem a confirmação de que está todo lançado. */
  fechamento?: { fechados: MesesFechados; carregado: boolean; diasSozinho: number; trimestres: TrimestreDoResumo[]; onFechado: () => void };
  /** Calendário de premiação acabando sem o próximo trimestre (só administrador). */
  fimDoCalendario?: ReturnType<typeof avisoDeFimDoCalendario>;
}

export interface PermissoesAtencao {
  admin: boolean;
  /** Pode enviar notificações (lembrete para os parados). */
  notificacoes?: boolean;
  atletas: boolean;
  registrar: boolean;
}

interface Item {
  chave: ChaveAtencao;
  icon: typeof Clock4;
  titulo: string;
  dica: string;
  destaque?: boolean;
}

function modalidadeDaEquipe(equipe: string) {
  return equipe.includes("bicicleta") ? "bicicleta" : equipe.includes("corrida") ? "corrida" : null;
}

/* ---------- Linhas reutilizadas nas listas ---------- */

function LinhaAtleta({
  atleta,
  detalhe,
  onAbrir,
  posicao,
}: {
  atleta: AtletaDoc;
  detalhe?: ReactNode;
  /** Sem permissão de Atletas a linha só informa (a ficha exige essa permissão). */
  onAbrir?: () => void;
  posicao?: number;
}) {
  // Na fila a lista já vem separada por modalidade: o selo seria repetição.
  const modalidade = posicao === undefined ? modalidadeDaEquipe(atleta.equipe) : null;
  const foto = useFotoAtleta(posicao === undefined ? atleta : null);
  const Raiz = onAbrir ? "button" : "div";
  return (
    <li>
      <Raiz
        {...(onAbrir ? { type: "button" as const, onClick: onAbrir } : {})}
        className="group flex w-full min-h-14 items-center gap-3 px-1 py-2.5 text-left transition-colors hover:bg-bg-inset focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-2"
      >
        {posicao !== undefined ? (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-bg-inset text-xs font-bold tabular-nums text-text-light">
            {posicao}º
          </span>
        ) : (
          <AvatarAtleta nome={atleta.nome} foto={foto} className="size-8 text-xs" tom="bg-primary-subtle text-primary" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-text">{atleta.nome}</span>
          {detalhe ? <span className="block truncate text-xs text-text-light">{detalhe}</span> : null}
        </span>
        {modalidade ? <SportBadge modalidade={modalidade} /> : null}
        {onAbrir ? (
          <span className="flex shrink-0 items-center gap-0.5 text-xs font-bold text-primary">
            <span className="hidden sm:inline">Abrir ficha</span>
            <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        ) : null}
      </Raiz>
    </li>
  );
}

function Lista({ children }: { children: ReactNode }) {
  return <ul className="-mx-1 flex flex-col divide-y divide-border sm:-mx-2">{children}</ul>;
}

function LinkRodape({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-text-light hover:text-text">
      {children}
      <ArrowRight className="size-4" aria-hidden="true" />
    </Link>
  );
}

function haQuanto(iso: string | null) {
  if (!iso) return "";
  const min = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `há ${h} h` : `há ${Math.round(h / 24)} dia${h >= 48 ? "s" : ""}`;
}

/** Pedidos de nova senha: gera o link ali mesmo e mostra como mandar. */
function PedidosDeSenha({ pedidos }: { pedidos: PedidoSenha[] }) {
  const { show } = useToast();
  const [links, setLinks] = useState<Record<string, LinkSenha>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [dispensados, setDispensados] = useState<Set<string>>(new Set());

  async function gerar(p: PedidoSenha) {
    setOcupado(p.uid);
    try {
      const dados = await gerarLinkSenha({ uid: p.uid });
      setLinks((atual) => ({ ...atual, [p.uid]: dados }));
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível gerar o link.");
    } finally {
      setOcupado(null);
    }
  }

  async function dispensar(p: PedidoSenha) {
    setOcupado(p.uid);
    try {
      await dispensarPedidoSenha(p.uid);
      setDispensados((atual) => new Set(atual).add(p.uid));
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível dispensar.");
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-text-light">
        Confira se é mesmo a pessoa (o pedido pode ser feito por qualquer um que saiba o e-mail) e mande o link direto para ela.
      </p>
      <Lista>
        {pedidos
          .filter((p) => !dispensados.has(p.uid))
          .map((p) => (
            <li key={p.uid} className="flex flex-col gap-3 px-1 py-3 sm:px-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <AvatarPessoa
                  pessoa={{ id: p.atletaId ?? `sem-atleta:${p.uid}`, porId: !!p.atletaId }}
                  nome={p.nome}
                  className="size-8 text-xs"
                  tom="bg-primary-subtle text-primary"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-text">{p.nome}</span>
                  <span className="block truncate text-xs text-text-light">
                    {p.email} · pediu {haQuanto(p.criadoEm)}
                  </span>
                </span>
                {links[p.uid] ? null : (
                  <div className="flex shrink-0 gap-2">
                    <Button variant="ghost" size="sm" onClick={() => void dispensar(p)} disabled={ocupado === p.uid}>
                      Dispensar
                    </Button>
                    <Button size="sm" onClick={() => void gerar(p)} loading={ocupado === p.uid}>
                      <KeyRound className="size-4" />
                      Gerar link
                    </Button>
                  </div>
                )}
              </div>
              {links[p.uid] ? <LinkDeSenha dados={links[p.uid]} /> : null}
            </li>
          ))}
      </Lista>
    </div>
  );
}

/* ---------- Painel ---------- */

/**
 * "Precisa da sua atenção": cada item abre a lista de verdade, com a ação ali
 * mesmo (aprovar acesso, abrir a ficha, lançar os pontos do evento), sem
 * mandar para uma tela genérica.
 */
export function PainelAtencao({
  carregando,
  dados,
  permissoes,
  onFechar,
  abrir,
  className,
}: {
  carregando: boolean;
  dados: DadosAtencao;
  permissoes: PermissoesAtencao;
  /** Ao fechar uma lista: recarrega o que vem do servidor (pedidos de senha). */
  onFechar?: () => void;
  /** Pedido de fora para abrir uma lista (ex.: o atalho "avisar os parados" do resumo do dia). */
  abrir?: { chave: ChaveAtencao; vez: number } | null;
  className?: string;
}) {
  const [aberto, setAberto] = useState<ChaveAtencao | null>(null);
  const [pedidoVisto, setPedidoVisto] = useState(0);
  if (abrir && abrir.vez !== pedidoVisto) {
    setPedidoVisto(abrir.vez);
    setAberto(abrir.chave);
  }
  const [ficha, setFicha] = useState<AtletaDoc | null>(null);

  const itens: Item[] = [];
  if (permissoes.atletas && dados.pedidosSenha.length > 0) {
    itens.push({
      chave: "senhas",
      icon: KeyRound,
      titulo: plural(dados.pedidosSenha.length, "pedido de nova senha", "pedidos de nova senha"),
      dica: "Gerar o link e mandar pelo WhatsApp",
      destaque: true,
    });
  }
  const nSolic = dados.solicitacoes?.length ?? 0;
  if (permissoes.admin && nSolic > 0) {
    itens.push({
      chave: "solicitacoes",
      icon: Clock4,
      titulo: plural(nSolic, "pedido de acesso", "pedidos de acesso"),
      dica: "Aprovar ou recusar",
      destaque: true,
    });
  }
  const fechar = permissoes.registrar && dados.fechamento?.carregado ? mesParaConfirmar(hojeBrasil(), dados.fechamento.fechados, dados.fechamento.diasSozinho) : null;
  if (fechar) {
    itens.push({
      chave: "fechamento",
      icon: CalendarClock,
      titulo: `Fechar o mês de ${fechar.nome}`,
      dica: "Os lançamentos estão completos? Os atletas recebem o resumo",
      destaque: true,
    });
  }
  const fim = permissoes.admin ? dados.fimDoCalendario : null;
  if (fim) {
    itens.push({
      chave: "calendario",
      icon: CalendarClock,
      titulo: fim.jaEncerrou ? "Ranking sem trimestre" : "Calendário de premiação acabando",
      dica: fim.jaEncerrou ? "Cadastre os próximos trimestres" : `O ${fim.ultimo.nome} termina em ${formatShortDate(fim.ultimo.fim)}`,
      destaque: true,
    });
  }
  if (permissoes.registrar && dados.eventosPendentes.length > 0) {
    itens.push({
      chave: "eventos",
      icon: CalendarClock,
      titulo: plural(dados.eventosPendentes.length, "evento sem pontos", "eventos sem pontos"),
      dica: "Lançar a pontuação",
      destaque: true,
    });
  }
  if (dados.inativos30d.length > 0) {
    itens.push({
      chave: "inativos",
      icon: Moon,
      titulo: plural(dados.inativos30d.length, "atleta parado", "atletas parados"),
      dica: "Sem atividade há mais de 30 dias",
    });
  }
  if (dados.semParticipacao.length > 0) {
    itens.push({
      chave: "semParticipacao",
      icon: UserX,
      titulo: plural(dados.semParticipacao.length, "atleta sem participação", "atletas sem participação"),
      dica: "Nunca teve um lançamento",
    });
  }
  if (permissoes.atletas && dados.fila.length > 0) {
    itens.push({
      chave: "fila",
      icon: Users,
      titulo: `${dados.fila.length} na fila de espera`,
      dica: "Ver a ordem de entrada",
    });
  }
  if (permissoes.admin && dados.criteriosSemUso.length > 0) {
    itens.push({
      chave: "criterios",
      icon: ListChecks,
      titulo: plural(dados.criteriosSemUso.length, "critério nunca usado", "critérios nunca usados"),
      dica: "Revisar ou remover",
    });
  }

  const abrirFicha = (a: AtletaDoc) => (permissoes.atletas ? () => setFicha(a) : undefined);
  const itemAberto = itens.find((i) => i.chave === aberto) ?? null;

  function conteudo(chave: ChaveAtencao) {
    switch (chave) {
      case "fechamento":
        return dados.fechamento ? (
          <PerguntaFechamento
            variante="painel"
            fechados={dados.fechamento.fechados}
            carregado={dados.fechamento.carregado}
            diasSozinho={dados.fechamento.diasSozinho}
            trimestres={dados.fechamento.trimestres}
            onFechado={dados.fechamento.onFechado}
          />
        ) : null;
      case "calendario": {
        const f = dados.fimDoCalendario;
        if (!f) return null;
        return (
          <div className="flex flex-col gap-3 text-sm text-text-secondary">
            <p>
              {f.jaEncerrou
                ? `O último trimestre cadastrado, o ${f.ultimo.nome}, já acabou. Sem um próximo no calendário, o ranking dos atletas mostra só o geral, sem trimestre, e a ocultação antes da premiação não é programada.`
                : `É o último trimestre cadastrado. Depois de ${formatShortDate(f.encerra)}, quando termina a premiação dele, o ranking dos atletas passa a mostrar só o geral, sem trimestre, e a ocultação antes da premiação deixa de ser programada.`}
            </p>
            <p>Em Configurar portal → Ranking e premiação, use “Gerar trimestres” para criar os do próximo ano e ajuste as datas e as premiações.</p>
          </div>
        );
      }
      case "senhas":
        return <PedidosDeSenha pedidos={dados.pedidosSenha} />;
      case "solicitacoes":
        return (
          <div className="flex flex-col gap-3">
            {(dados.solicitacoes ?? []).map((s) => (
              <RequestCard key={s.uid} solicitacao={s} atletasSemVinculo={dados.atletasSemVinculo} atletasComLogin={dados.atletasComLogin} />
            ))}
          </div>
        );
      case "eventos":
        return (
          <Lista>
            {dados.eventosPendentes.map((e) => {
              const reuniao = ehReuniao(e);
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1 py-3 sm:px-2">
                  <span className="w-16 shrink-0 whitespace-nowrap text-xs font-bold uppercase tabular-nums text-primary">{formatShortDate(e.data)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-text">{e.titulo}</span>
                    <span className="block truncate text-xs text-text-light">
                      {reuniao ? `Reunião · ${horarioDoEvento(e)}` : e.local || "Evento esportivo"} ·{" "}
                      {plural(e.inscritos?.length ?? 0, "confirmado")}
                    </span>
                  </span>
                  <Link
                    href={reuniao ? `/gestao/eventos/${e.id}/presenca` : `/gestao/pontuacao?evento=${encodeURIComponent(e.id)}`}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius)] bg-primary px-3 text-sm font-bold text-on-primary transition-colors hover:bg-primary-hover"
                  >
                    {reuniao ? "Ver presenças" : "Lançar pontos"}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </Lista>
        );
      case "inativos":
        return (
          <>
            {permissoes.notificacoes ? <LembreteParados atletaIds={dados.inativos30d.map((a) => a.id)} /> : null}
            <Lista>
              {dados.inativos30d.map((a) => (
                <LinhaAtleta key={a.id} atleta={a} detalhe={equipeLabel[a.equipe] ?? a.equipe} onAbrir={abrirFicha(a)} />
              ))}
            </Lista>
          </>
        );
      case "semParticipacao":
        return (
          <Lista>
            {dados.semParticipacao.map((a) => (
              <LinhaAtleta
                key={a.id}
                atleta={a}
                detalhe={a.anoEntrada ? `No programa desde ${a.anoEntrada}` : equipeLabel[a.equipe] ?? a.equipe}
                onAbrir={abrirFicha(a)}
              />
            ))}
          </Lista>
        );
      case "fila": {
        const grupos = [
          { titulo: "Bike", atletas: dados.fila.filter((a) => a.equipe === "fila_bicicleta") },
          { titulo: "Corrida", atletas: dados.fila.filter((a) => a.equipe === "fila_corrida") },
        ].filter((g) => g.atletas.length > 0);
        return (
          <div className="flex flex-col gap-5">
            {grupos.map((g) => (
              <div key={g.titulo}>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-text-light">
                  Fila · {g.titulo} ({g.atletas.length})
                </p>
                <Lista>
                  {g.atletas.map((a, i) => (
                    <LinhaAtleta key={a.id} atleta={a} posicao={i + 1} onAbrir={abrirFicha(a)} />
                  ))}
                </Lista>
              </div>
            ))}
          </div>
        );
      }
      case "criterios":
        return (
          <Lista>
            {dados.criteriosSemUso.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-1 py-3 sm:px-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-text">{r.descricao}</span>
                  <span className="block truncate text-xs text-text-light">
                    {r.modalidade === "ambas" ? "Corrida e Bike" : r.modalidade === "bicicleta" ? "Bike" : "Corrida"}
                  </span>
                </span>
                <Badge tone="neutral">{formatPontos(r.pontos)} pts</Badge>
              </li>
            ))}
          </Lista>
        );
    }
  }

  const rodape: Partial<Record<ChaveAtencao, ReactNode>> = {
    calendario: <LinkRodape href="/gestao/configuracoes?tab=ranking">Abrir o calendário de premiação</LinkRodape>,
    solicitacoes: <LinkRodape href="/gestao/atletas?tab=pendentes">Ver também as recusadas</LinkRodape>,
    eventos: <p className="text-xs text-text-muted">Eventos dos últimos 7 dias ainda sem lançamento.</p>,
    inativos: <p className="text-xs text-text-muted">Abra a ficha para ver o histórico e registrar um comentário. Quem fica 3 semanas sem treinar também recebe um convite automático (no máximo um por mês).</p>,
    fila: <LinkRodape href="/gestao/atletas?tab=equipes">Reordenar as filas</LinkRodape>,
    criterios: <LinkRodape href="/gestao/criterios">Editar critérios</LinkRodape>,
  };

  return (
    <section
      aria-labelledby="titulo-atencao"
      className={cn("rounded-[var(--radius-lg)] border border-border bg-bg-card p-4 shadow-[var(--shadow-card)] sm:p-5", className)}
    >
      <h2 id="titulo-atencao" className="flex items-center gap-2 text-base font-bold text-text">
        <Sparkles className="size-4 text-primary" aria-hidden="true" />
        Precisa da sua atenção
      </h2>
      {carregando ? (
        <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-[var(--radius)] bg-bg-inset" />
          ))}
        </div>
      ) : itens.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-text-light">
          <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
          Tudo em ordem — nenhuma ação pendente.
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {itens.map((item) => (
            <li key={item.chave}>
              <button
                type="button"
                onClick={() => setAberto(item.chave)}
                className={cn(
                  "group flex w-full min-h-16 items-center gap-3 rounded-[var(--radius)] border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  item.destaque
                    ? "border-accent/30 bg-accent-subtle hover:border-accent/50"
                    : "border-border bg-bg hover:bg-bg-inset",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-[var(--radius)]",
                    item.destaque ? "bg-accent/15 text-accent" : "bg-bg-inset text-text-light",
                  )}
                >
                  <item.icon className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-text">{item.titulo}</span>
                  <span className="block truncate text-xs text-text-light">{item.dica}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={itemAberto !== null}
        onClose={() => {
          setAberto(null);
          onFechar?.();
        }}
        title={itemAberto?.titulo ?? ""}
        description={itemAberto?.dica}
        size="lg"
        mobileSheet
        footer={itemAberto && rodape[itemAberto.chave] ? <div className="flex w-full justify-start">{rodape[itemAberto.chave]}</div> : undefined}
      >
        {itemAberto ? conteudo(itemAberto.chave) : null}
      </Modal>
      <FichaAtletaModal atleta={ficha} onClose={() => setFicha(null)} />
    </section>
  );
}
