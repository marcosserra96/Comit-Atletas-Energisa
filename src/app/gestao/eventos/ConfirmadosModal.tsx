"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BellOff, BellRing, Check, Copy, FileSpreadsheet, MapPin, Search, Undo2, Users, X } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { EmptyState } from "@/components/ui/EmptyState";
import { MenuAcoes, type AcaoDoMenu } from "@/components/ui/MenuAcoes";
import { useToast } from "@/components/ui/Toast";
import { AvatarPessoa } from "@/components/atletas/AvatarAtleta";
import { cn } from "@/lib/cn";
import { exportToExcel } from "@/lib/excel";
import { formatShortDate, plural } from "@/lib/format";
import { modalidadeFromEquipe, modalidadeLabel } from "@/lib/labels";
import { auth } from "@/lib/firebase";
import { buscaCombina } from "@/lib/semelhancaNome";
import { motivoAusenciaEventoLabel, type AusenciaEvento } from "@/lib/ausenciasEvento";
import { proximoLembretePermitido, semResposta, textoParaWhatsApp, type RespostaPeloComite } from "@/lib/respostasEvento";
import type { AtletaDoc, EventoDoc } from "@/lib/types";

type Aba = "confirmados" | "nao-vao" | "pendentes";

interface Pessoa {
  id: string;
  nome: string;
  modalidade: "corrida" | "bicicleta" | null;
  /** Só em "Não vão". */
  motivo?: string;
  motivoChave?: AusenciaEvento["motivo"];
  detalhe?: string;
  /** O comitê registrou a resposta no lugar do atleta. */
  peloComite?: string | null;
}

async function api<T>(caminho: string, init?: RequestInit): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Entre de novo para continuar.");
  const r = await fetch(caminho, { ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` } });
  const corpo = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(corpo.error || "Não foi possível concluir agora.");
  return corpo;
}

/** Quem avisou que não vai (o motivo fica numa coleção só do servidor). */
function useAusencias(eventoId: string | null) {
  const [estado, setEstado] = useState<{ id: string; lista: AusenciaEvento[] | null; erro: boolean } | null>(null);
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    if (!eventoId) return;
    let ativo = true;
    api<{ ausencias: AusenciaEvento[] }>(`/api/eventos/ausencias?evento=${encodeURIComponent(eventoId)}`)
      .then((c) => ativo && setEstado({ id: eventoId, lista: c.ausencias, erro: false }))
      .catch(() => ativo && setEstado({ id: eventoId, lista: [], erro: true }));
    return () => {
      ativo = false;
    };
  }, [eventoId, versao]);
  const recarregar = useCallback(() => setVersao((v) => v + 1), []);
  return { ...(estado && estado.id === eventoId ? estado : { lista: null, erro: false }), recarregar };
}

function nomeDoArquivo(evento: EventoDoc) {
  const base = evento.titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `confirmados-${base || "evento"}.xlsx`;
}

function horaCurta(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(", ", " às ");
}

/**
 * Respostas de um evento: quem vai, quem não vai e quem ainda não respondeu
 * (atletas ativos da modalidade do evento). O comitê pode registrar a
 * resposta de alguém e lembrar no celular quem ainda não respondeu.
 */
export function ConfirmadosModal({
  open,
  evento,
  atletas,
  onClose,
}: {
  open: boolean;
  evento: EventoDoc | null;
  /** `null` enquanto carrega. */
  atletas: AtletaDoc[] | null;
  onClose: () => void;
}) {
  const { show } = useToast();
  const [aba, setAba] = useState<Aba>("confirmados");
  const [busca, setBusca] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  // Mudar o que o próprio atleta respondeu pede confirmação (apagaria o motivo dele).
  const [confirmando, setConfirmando] = useState<{ id: string; resposta: RespostaPeloComite } | null>(null);
  const [lembrete, setLembrete] = useState<{ atletas: number; pendentes: number } | "consultando" | "enviando" | null>(null);
  const ausencias = useAusencias(open && evento ? evento.id : null);
  // Quem tem as notificações do portal ativas: os outros não recebem o lembrete no celular.
  const [comNotificacao, setComNotificacao] = useState<Set<string> | null>(null);
  const eventoId = open && evento ? evento.id : null;
  useEffect(() => {
    if (!eventoId) return;
    let ativo = true;
    api<{ comNotificacao: string[] }>(`/api/eventos/lembrete?evento=${encodeURIComponent(eventoId)}`)
      .then((r) => ativo && setComNotificacao(new Set(r.comNotificacao)))
      .catch(() => ativo && setComNotificacao(null));
    return () => {
      ativo = false;
    };
  }, [eventoId]);

  const { confirmados, naoVao, pendentes } = useMemo(() => {
    if (!evento) return { confirmados: [] as Pessoa[], naoVao: [] as Pessoa[], pendentes: [] as Pessoa[] };
    const porId = new Map((atletas ?? []).map((a) => [a.id, a]));
    const inscritos = new Set(evento.inscritos ?? []);
    const doComite = evento.respostasDoComite ?? {};
    const ordenar = (lista: Pessoa[]) => lista.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    const confirmados = ordenar(
      [...inscritos].map((id) => {
        const atleta = porId.get(id);
        return {
          id,
          nome: atleta?.nome ?? "Atleta sem cadastro",
          modalidade: atleta ? modalidadeFromEquipe(atleta.equipe) : null,
          peloComite: doComite[id]?.resposta === "vai" ? doComite[id].porNome : null,
        };
      }),
    );

    // Confirmou depois de avisar? Vale a confirmação.
    const avisos = (ausencias.lista ?? []).filter((a) => !inscritos.has(a.atletaId));
    const ausentes = new Set(avisos.map((a) => a.atletaId));
    const naoVao = ordenar(
      avisos.map((a) => {
        const atleta = porId.get(a.atletaId);
        return {
          id: a.atletaId,
          nome: atleta?.nome ?? "Atleta sem cadastro",
          modalidade: atleta ? modalidadeFromEquipe(atleta.equipe) : null,
          motivo: motivoAusenciaEventoLabel[a.motivo] ?? "Outro motivo",
          motivoChave: a.motivo,
          detalhe: a.detalhe,
          peloComite: a.registradoPorNome ?? null,
        };
      }),
    );

    const pendentes = ordenar(semResposta(evento, atletas ?? [], ausentes).map((a) => ({ id: a.id, nome: a.nome, modalidade: modalidadeFromEquipe(a.equipe) })));
    return { confirmados, naoVao, pendentes };
  }, [evento, atletas, ausencias.lista]);

  const carregandoAusencias = ausencias.lista === null;
  const lista = aba === "confirmados" ? confirmados : aba === "nao-vao" ? naoVao : pendentes;
  const filtrada = busca.trim() ? lista.filter((p) => buscaCombina(busca, p.nome)) : lista;
  const carregando = atletas === null || (aba !== "confirmados" && carregandoAusencias);
  const total = confirmados.length + naoVao.length + pendentes.length;
  const responderam = confirmados.length + naoVao.length;
  const porModalidade = (m: "corrida" | "bicicleta") => confirmados.filter((p) => p.modalidade === m).length;

  async function responder(p: Pessoa, resposta: RespostaPeloComite, opcoes: { motivo?: string; detalhe?: string; desfazendo?: boolean } = {}) {
    if (!evento) return;
    // Como estava antes, para o "Desfazer" do aviso.
    const antes: { resposta: RespostaPeloComite; motivo?: string; detalhe?: string } =
      aba === "confirmados" ? { resposta: "vai" } : aba === "nao-vao" ? { resposta: "nao-vai", motivo: p.motivoChave, detalhe: p.detalhe } : { resposta: "limpar" };
    setOcupado(p.id);
    setConfirmando(null);
    try {
      const naoVai = resposta === "nao-vai" ? { motivo: opcoes.motivo ?? "outro", detalhe: opcoes.detalhe ?? "Avisou ao comitê" } : {};
      await api("/api/eventos/respostas", { method: "POST", body: JSON.stringify({ eventoId: evento.id, atletaId: p.id, resposta, ...naoVai }) });
      ausencias.recarregar();
      const primeiro = p.nome.split(" ")[0];
      if (opcoes.desfazendo) {
        show("info", `Pronto: ${primeiro} voltou para onde estava.`);
        return;
      }
      show("success", resposta === "vai" ? `${primeiro} marcado como "vai".` : resposta === "nao-vai" ? `${primeiro} marcado como "não vai".` : `Resposta de ${primeiro} tirada: voltou para "sem resposta".`, {
        acao: { rotulo: "Desfazer", onClick: () => void responder(p, antes.resposta, { motivo: antes.motivo, detalhe: antes.detalhe, desfazendo: true }) },
      });
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível registrar agora.");
    } finally {
      setOcupado(null);
    }
  }

  async function consultarLembrete() {
    if (!evento) return;
    setLembrete("consultando");
    try {
      const r = await api<{ pendentes: number; atletas: number }>("/api/eventos/lembrete", { method: "POST", body: JSON.stringify({ eventoId: evento.id, simular: true }) });
      setLembrete({ atletas: r.atletas, pendentes: r.pendentes });
    } catch (e) {
      setLembrete(null);
      show("error", e instanceof Error ? e.message : "Não foi possível consultar agora.");
    }
  }

  async function enviarLembrete() {
    if (!evento) return;
    setLembrete("enviando");
    try {
      const r = await api<{ enviados: number; atletas: number }>("/api/eventos/lembrete", { method: "POST", body: JSON.stringify({ eventoId: evento.id }) });
      show("success", r.atletas ? `Lembrete enviado para ${plural(r.atletas, "pessoa")}.` : "Ninguém dessa lista tem as notificações ativas. Use o WhatsApp.");
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível mandar o lembrete agora.");
    } finally {
      setLembrete(null);
    }
  }

  async function copiarParaWhatsApp() {
    if (!evento) return;
    try {
      await navigator.clipboard.writeText(textoParaWhatsApp(evento, formatShortDate(evento.data), pendentes.map((p) => p.nome)));
      show("success", "Mensagem copiada. Cole no grupo do WhatsApp.");
    } catch {
      show("error", "Não foi possível copiar. Tente de novo.");
    }
  }

  function exportar() {
    if (!evento) return;
    void exportToExcel(
      nomeDoArquivo(evento),
      "Respostas",
      [
        ...confirmados.map((p) => ({ ...p, resposta: "Vai" })),
        ...naoVao.map((p) => ({ ...p, resposta: "Não vai" })),
        ...pendentes.map((p) => ({ ...p, resposta: "Sem resposta" })),
      ].map((p) => ({
        Atleta: p.nome,
        Modalidade: p.modalidade ? modalidadeLabel[p.modalidade] : "",
        Resposta: p.resposta,
        Motivo: p.motivo ?? "",
        Detalhe: p.detalhe ?? "",
        "Registrado pelo comitê": p.peloComite ?? "",
        Evento: evento.titulo,
        Data: formatShortDate(evento.data),
        Local: evento.local,
      })),
    );
  }

  /** Resposta dada pelo próprio atleta: confirma antes de mudar. Marcada pelo comitê: muda direto (com Desfazer). */
  const mudar = (p: Pessoa, resposta: RespostaPeloComite) => (p.peloComite ? void responder(p, resposta) : setConfirmando({ id: p.id, resposta }));
  const acoesDe = (p: Pessoa): AcaoDoMenu[] =>
    aba === "confirmados"
      ? [
          { rotulo: "Mudar para não vai", icone: X, onSelect: () => mudar(p, "nao-vai") },
          { rotulo: "Tirar a resposta", icone: Undo2, onSelect: () => mudar(p, "limpar"), perigo: true },
        ]
      : [
          { rotulo: "Mudar para vai", icone: Check, onSelect: () => mudar(p, "vai") },
          { rotulo: "Tirar a resposta", icone: Undo2, onSelect: () => mudar(p, "limpar"), perigo: true },
        ];

  const proximo = evento ? proximoLembretePermitido(evento.ultimoLembreteEm) : null;
  const eventoPassou = evento ? evento.data < new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()) : false;
  const dia = evento
    ? (() => {
        const t = new Date(`${evento.data}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
        return t.charAt(0).toUpperCase() + t.slice(1);
      })()
    : "";

  return (
    <Modal
      open={open && !!evento}
      onClose={onClose}
      title="Respostas dos atletas"
      size="md"
      mobileSheet
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Fechar
          </Button>
          <Button type="button" variant="secondary" onClick={exportar} disabled={total === 0}>
            <FileSpreadsheet className="size-4" aria-hidden="true" />
            Exportar respostas
          </Button>
        </>
      }
    >
      {evento && (
        <div className="flex flex-col gap-4">
          <div className="min-w-0">
            <p className="font-semibold text-text">{evento.titulo}</p>
            <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-text-light">
              <span className="shrink-0 whitespace-nowrap font-medium text-text-secondary">
                {dia}
                {evento.horaInicio ? `, ${evento.horaInicio.replace(":00", "h").replace(":", "h")}` : ""}
              </span>
              {evento.local ? (
                <>
                  <span aria-hidden>·</span>
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 truncate" title={evento.local}>
                    {evento.local}
                  </span>
                </>
              ) : null}
            </p>
          </div>

          {/* Resumo: quanto já respondeu e como se divide quem vai. */}
          <div className="flex flex-col gap-2 rounded-[var(--radius)] bg-bg-inset/60 px-3 py-2.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-text-secondary">
                {carregandoAusencias || atletas === null ? (
                  "Contando as respostas…"
                ) : (
                  <>
                    <span className="font-bold tabular-nums text-text">{total ? Math.round((responderam / total) * 100) : 0}%</span> já responderam
                  </>
                )}
              </span>
              {evento.modalidade === "ambas" && confirmados.length > 0 ? (
                <span className="text-xs text-text-light">
                  Vão: <span className="font-semibold tabular-nums text-text-secondary">{porModalidade("corrida")}</span> da Corrida ·{" "}
                  <span className="font-semibold tabular-nums text-text-secondary">{porModalidade("bicicleta")}</span> da Bike
                </span>
              ) : null}
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-border/60" aria-hidden="true">
              {total > 0 && !carregandoAusencias ? (
                <>
                  <span className="bg-success" style={{ width: `${(confirmados.length / total) * 100}%` }} />
                  <span className="bg-danger/70" style={{ width: `${(naoVao.length / total) * 100}%` }} />
                </>
              ) : null}
            </div>
          </div>

          <SegmentedControl
            value={aba}
            onChange={(a) => {
              setAba(a);
              setLembrete(null);
            }}
            className="w-full [&>button]:flex-1 [&>button]:whitespace-nowrap"
            options={[
              { value: "confirmados", label: `Vão (${confirmados.length})` },
              { value: "nao-vao", label: `Não vão (${carregandoAusencias ? "…" : naoVao.length})` },
              { value: "pendentes", label: `Sem resposta (${atletas === null || carregandoAusencias ? "…" : pendentes.length})` },
            ]}
          />

          <div className="flex items-center gap-2 rounded-[var(--radius)] border border-border bg-bg px-3 focus-within:border-primary focus-within:bg-bg-card focus-within:ring-2 focus-within:ring-primary/15">
            <Search className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar pelo nome"
              aria-label="Buscar atleta pelo nome"
              className="h-10 w-full bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
            />
          </div>

          {/* Altura fixa: trocar de aba não faz o modal crescer ou encolher. */}
          <div className="flex h-[min(24rem,44vh)] flex-col overflow-hidden rounded-[var(--radius)] border border-border">
            {aba === "pendentes" && pendentes.length > 0 && !carregando && !eventoPassou ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-bg-inset/40 px-3 py-2">
                {lembrete && typeof lembrete === "object" ? (
                  <>
                    <p className="min-w-0 flex-1 text-xs text-text-secondary [text-wrap:pretty]">
                      {lembrete.atletas === 0
                        ? "Ninguém dessa lista ativou as notificações do portal. Use o WhatsApp."
                        : `Vai para ${plural(lembrete.atletas, "pessoa")}${lembrete.atletas < lembrete.pendentes ? ` (${lembrete.pendentes - lembrete.atletas} não ativaram as notificações)` : ""}.`}
                    </p>
                    {lembrete.atletas > 0 ? (
                      <Button size="sm" onClick={() => void enviarLembrete()}>
                        Mandar
                      </Button>
                    ) : null}
                    <Button size="sm" variant="ghost" onClick={() => setLembrete(null)}>
                      Cancelar
                    </Button>
                  </>
                ) : (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => void consultarLembrete()} loading={lembrete === "consultando" || lembrete === "enviando"} disabled={!!proximo}>
                      <BellRing className="size-4" aria-hidden="true" />
                      Lembrar no celular
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void copiarParaWhatsApp()} title="Copia uma mensagem com os nomes, para colar no grupo do WhatsApp">
                      <Copy className="size-4" aria-hidden="true" />
                      Copiar a lista
                    </Button>
                    {comNotificacao ? (
                      <p className="w-full text-xs text-text-light">
                        {(() => {
                          const recebem = pendentes.filter((p) => comNotificacao.has(p.id)).length;
                          return recebem === pendentes.length
                            ? "Todos aqui ativaram as notificações e recebem o lembrete."
                            : `${recebem} de ${pendentes.length} recebem o lembrete no celular. Quem tem o sino cortado não ativou as notificações: avise pelo WhatsApp.`;
                        })()}
                      </p>
                    ) : null}
                    {evento.ultimoLembreteEm ? (
                      <p className="w-full text-xs text-text-light">
                        Último lembrete: {horaCurta(evento.ultimoLembreteEm)}
                        {evento.ultimoLembretePorNome ? `, por ${evento.ultimoLembretePorNome.split(" ")[0]}` : ""}.
                        {proximo ? ` O próximo pode sair às ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(proximo))}.` : ""}
                      </p>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}

            {aba === "nao-vao" && ausencias.erro ? (
              <p className="m-3 rounded-[var(--radius)] bg-bg-inset p-3 text-sm text-text-light">Não foi possível carregar os avisos de ausência agora. Feche e abra de novo.</p>
            ) : carregando ? (
              <div className="flex flex-col gap-2 p-3" aria-busy="true">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-11 animate-pulse rounded-[var(--radius)] bg-bg-subtle" />
                ))}
              </div>
            ) : filtrada.length === 0 ? (
              <div className="flex flex-1 items-center justify-center p-4">
                {busca.trim() ? (
                  <p className="text-sm text-text-light">Ninguém com esse nome nesta aba.</p>
                ) : (
                  <EmptyState
                    icon={Users}
                    title={aba === "confirmados" ? "Ninguém confirmou ainda" : aba === "nao-vao" ? "Ninguém avisou que não vai" : "Todos responderam"}
                    description={
                      aba === "confirmados"
                        ? "As confirmações aparecem aqui assim que os atletas responderem."
                        : aba === "nao-vao"
                          ? "Quando um atleta disser que não vai, o motivo aparece aqui."
                          : "Todos os atletas ativos desta modalidade já responderam."
                    }
                  />
                )}
              </div>
            ) : (
              <ul className="min-h-0 flex-1 overflow-y-auto">
                {filtrada.map((p) =>
                  confirmando?.id === p.id ? (
                    <li key={p.id} className="flex flex-col gap-2 border-b border-border-subtle bg-[var(--color-warning-subtle)] px-3 py-2.5 last:border-b-0" role="alertdialog" aria-label={`Mudar a resposta de ${p.nome}`}>
                      <p className="text-sm text-text [text-wrap:pretty]">
                        <span className="font-semibold">{p.nome.split(" ")[0]}</span> respondeu pelo portal que {aba === "confirmados" ? "vai" : `não vai${p.motivo ? ` (${p.motivo}${p.detalhe ? `: ${p.detalhe}` : ""})` : ""}`}.{" "}
                        {confirmando.resposta === "limpar" ? "Tirar a resposta?" : confirmando.resposta === "vai" ? "Mudar para “vai”?" : "Mudar para “não vai”?"}
                        {aba === "nao-vao" ? " O motivo informado será apagado." : ""}
                      </p>
                      <div className="flex gap-2">
                        <Button size="sm" variant={confirmando.resposta === "limpar" ? "danger" : "primary"} onClick={() => void responder(p, confirmando.resposta)}>
                          {confirmando.resposta === "limpar" ? "Tirar a resposta" : "Mudar"}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmando(null)} autoFocus>
                          Cancelar
                        </Button>
                      </div>
                    </li>
                  ) : (
                  <li key={p.id} className={cn("flex min-h-12 items-center gap-3 border-b border-border-subtle py-1.5 pl-3 pr-1.5 last:border-b-0", ocupado === p.id && "opacity-60")}>
                    <AvatarPessoa pessoa={{ id: p.id, porId: true }} nome={p.nome} className="size-8 text-xs" />
                    <div className="min-w-0 flex-1">
                      <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-text">
                        <span className="truncate">{p.nome}</span>
                        {comNotificacao && !comNotificacao.has(p.id) ? (
                          <span title="Não ativou as notificações do portal: não recebe lembretes no celular" className="shrink-0 text-text-muted">
                            <BellOff className="size-3.5" aria-hidden="true" />
                            <span className="sr-only">(sem notificações no celular)</span>
                          </span>
                        ) : null}
                      </p>
                      {(() => {
                        // Uma linha só embaixo do nome: modalidade, motivo e quem marcou.
                        const partes = [
                          evento.modalidade === "ambas" && p.modalidade ? modalidadeLabel[p.modalidade] : "",
                          p.motivo ?? "",
                          p.detalhe && p.detalhe !== "Avisou ao comitê" ? p.detalhe : "",
                          p.peloComite ? `marcado por ${p.peloComite.split(" ")[0]}` : "",
                        ].filter(Boolean);
                        return partes.length ? <p className="truncate text-xs text-text-light">{partes.join(" · ")}</p> : null;
                      })()}
                    </div>
                    {aba === "pendentes" ? (
                      <span className="flex shrink-0 gap-1.5">
                        <button
                          type="button"
                          onClick={() => void responder(p, "vai")}
                          disabled={!!ocupado}
                          title="Vai"
                          aria-label={`Marcar que ${p.nome} vai`}
                          className="flex size-9 items-center justify-center rounded-full border border-border text-success hover:border-success/50 hover:bg-success/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                        >
                          <Check className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void responder(p, "nao-vai")}
                          disabled={!!ocupado}
                          title="Não vai"
                          aria-label={`Marcar que ${p.nome} não vai`}
                          className="flex size-9 items-center justify-center rounded-full border border-border text-danger hover:border-danger/50 hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                        >
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      </span>
                    ) : (
                      <MenuAcoes acoes={acoesDe(p).map((a) => ({ ...a, disabled: !!ocupado }))} rotulo={`Mudar a resposta de ${p.nome}`} />
                    )}
                  </li>
                  ),
                )}
              </ul>
            )}
          </div>
          <p className="-mt-2 text-xs text-text-muted [text-wrap:pretty]">
            Avisou no WhatsApp ou pessoalmente? Marque com ✓ ou ✕ (ou pelo menu ⋯); fica anotado quem marcou, e o aviso tem Desfazer. Se o atleta responder depois pelo portal, vale a resposta dele.
          </p>
        </div>
      )}
    </Modal>
  );
}
