"use client";

import { ehReuniao } from "@/lib/eventos";
import { useEffect, useMemo, useState } from "react";
import { collection, deleteDoc, doc, getDocs, onSnapshot, orderBy, query } from "firebase/firestore";
import { CalendarCheck, FileSpreadsheet, Plus } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { dataIsoLocal } from "@/lib/date";
import { useActiveSession } from "@/lib/session/SessionProvider";
import { useToast } from "@/components/ui/Toast";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmActionModal } from "@/components/ui/ConfirmActionModal";
import { NotAuthorized } from "@/components/ui/NotAuthorized";
import { plural } from "@/lib/format";
import { exportToExcel } from "@/lib/excel";
import { temPermissao } from "@/lib/permissoes";
import { situacaoDoEvento } from "@/lib/eventosSituacao";
import { useLogosEventos } from "@/lib/logosEventos";
import { EventoCard, modalidadeDoEvento } from "./EventoCard";
import { EventoModal } from "./EventoModal";
import { ConfirmadosModal } from "./ConfirmadosModal";
import { PresencaEventoModal } from "./PresencaEventoModal";
import { SituacaoEventoModal, type AcaoSituacao } from "./SituacaoEventoModal";
import type { AtletaDoc, EventoDoc } from "@/lib/types";

export default function EventosPage() {
  const { usuario } = useActiveSession();
  const { show } = useToast();
  const [eventos, setEventos] = useState<EventoDoc[] | null>(null);
  const [atletas, setAtletas] = useState<AtletaDoc[] | null>(null);
  const [formulario, setFormulario] = useState<{ aberto: boolean; evento: EventoDoc | null; versao: number }>({
    aberto: false,
    evento: null,
    versao: 0,
  });
  const [lista, setLista] = useState<{ aberto: boolean; eventoId: string | null; versao: number }>({
    aberto: false,
    eventoId: null,
    versao: 0,
  });
  const [removendo, setRemovendo] = useState<EventoDoc | null>(null);
  const [presencaDe, setPresencaDe] = useState<{ eventoId: string | null; versao: number }>({ eventoId: null, versao: 0 });
  const [situacaoDe, setSituacaoDe] = useState<{ evento: EventoDoc | null; acao: AcaoSituacao; versao: number }>({ evento: null, acao: "cancelar", versao: 0 });
  const logos = useLogosEventos(eventos);
  const hoje = dataIsoLocal();

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(db, "agenda_eventos"), orderBy("data", "asc")),
      (snap) => {
        setEventos(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as EventoDoc));
      },
      () => setEventos([]),
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    let ativo = true;
    getDocs(collection(db, "atletas"))
      .then((snap) => {
        if (ativo) setAtletas(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AtletaDoc));
      })
      .catch(() => {
        if (ativo) setAtletas([]);
      });
    return () => {
      ativo = false;
    };
  }, []);

  const { proximos, aConferir, realizados } = useMemo(() => {
    const todos = eventos ?? [];
    const passados = todos.filter((e) => e.data < hoje).reverse();
    // Passou, não foi cancelado e ninguém disse se aconteceu: fica em destaque até conferir.
    const aConferir = passados.filter((e) => !ehReuniao(e) && situacaoDoEvento(e, hoje) === "aguardando");
    return {
      proximos: todos.filter((e) => e.data >= hoje),
      aConferir,
      realizados: passados.filter((e) => !aConferir.includes(e)),
    };
  }, [eventos, hoje]);

  async function reativar(evento: EventoDoc) {
    try {
      const user = auth.currentUser;
      if (!user) throw new Error();
      const r = await fetch("/api/eventos/situacao", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({ eventoId: evento.id, acao: "reativar" }),
      });
      if (!r.ok) throw new Error();
      show("success", "Evento reativado na agenda.");
    } catch {
      show("error", "Não foi possível reativar agora.");
    }
  }

  // Sempre a versão mais recente do evento, para a lista refletir novas confirmações na hora.
  const eventoDaLista = eventos?.find((e) => e.id === lista.eventoId) ?? null;
  const eventoDaPresenca = eventos?.find((e) => e.id === presencaDe.eventoId) ?? null;

  async function handleRemover() {
    if (!removendo) return;
    try {
      await deleteDoc(doc(db, "agenda_eventos", removendo.id));
      setRemovendo(null);
      show("success", "Evento removido da agenda.");
    } catch {
      show("error", "Não foi possível remover agora. Tente novamente.");
    }
  }

  function handleExportar() {
    void exportToExcel(
      "lista-eventos.xlsx",
      "Eventos",
      (eventos ?? []).map((e) => ({
        Título: e.titulo,
        Local: e.local,
        Modalidade: modalidadeDoEvento[e.modalidade],
        Data: e.data,
        KM: e.km ?? "",
        Situação: ehReuniao(e) ? "" : { previsto: "Previsto", aguardando: "A conferir", realizado: "Realizado", cancelado: "Cancelado" }[situacaoDoEvento(e, hoje)],
        Confirmados: e.inscritos?.length ?? 0,
        Foram: e.presenca?.foram?.length ?? "",
      })),
    );
  }

  function renderGrupo(titulo: string, id: string, grupo: EventoDoc[]) {
    return (
      <section className="flex flex-col gap-3" aria-labelledby={id}>
        <h2 id={id} className="text-xs font-bold uppercase tracking-wide text-text-muted">
          {titulo}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {grupo.map((evento) => (
            <EventoCard
              key={evento.id}
              evento={evento}
              logo={logos[evento.id]}
              hoje={hoje}
              onPresenca={() => setPresencaDe((a) => ({ eventoId: evento.id, versao: a.versao + 1 }))}
              onSituacao={(acao) => setSituacaoDe((a) => ({ evento, acao, versao: a.versao + 1 }))}
              onReativar={() => void reativar(evento)}
              onConfirmados={() =>
                setLista((atual) => ({ aberto: true, eventoId: evento.id, versao: atual.versao + 1 }))
              }
              onEditar={() =>
                setFormulario((atual) => ({ aberto: true, evento, versao: atual.versao + 1 }))
              }
              onRemover={() => setRemovendo(evento)}
            />
          ))}
        </div>
      </section>
    );
  }

  if (!temPermissao(usuario, "eventos")) {
    return <NotAuthorized />;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">Eventos</h1>
          <p className="text-sm text-text-light">
            {eventos === null
              ? "Carregando…"
              : `${plural(proximos.length, "evento próximo", "eventos próximos")}` +
                (aConferir.length > 0 ? ` · ${aConferir.length} a conferir` : "") +
                (realizados.length > 0 ? ` · ${plural(realizados.length, "passado")}` : "")}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={handleExportar} disabled={!eventos || eventos.length === 0}>
            <FileSpreadsheet className="size-4" />
            Exportar
          </Button>
          <Button onClick={() => setFormulario((atual) => ({ aberto: true, evento: null, versao: atual.versao + 1 }))}>
            <Plus className="size-4" />
            Novo evento
          </Button>
        </div>
      </div>

      {eventos === null ? (
        <Card className="h-40 animate-pulse" />
      ) : eventos.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarCheck}
            title="Nenhum evento agendado"
            description="Publique o primeiro evento do programa para os atletas verem na agenda."
          />
        </Card>
      ) : (
        <>
          {proximos.length > 0 ? (
            renderGrupo("Próximos", "eventos-proximos", proximos)
          ) : (
            <Card className="text-sm text-text-light">
              Nenhum evento futuro na agenda. Use “Novo evento” para publicar o próximo.
            </Card>
          )}
          {aConferir.length > 0 && renderGrupo("A conferir · aconteceram?", "eventos-conferir", aConferir)}
          {realizados.length > 0 && renderGrupo("Passados", "eventos-realizados", realizados)}
        </>
      )}

      <EventoModal
        key={`form-${formulario.versao}`}
        open={formulario.aberto}
        evento={formulario.evento}
        eventosAnteriores={eventos ?? []}
        onClose={() => setFormulario((atual) => ({ ...atual, aberto: false }))}
      />
      <ConfirmadosModal
        key={`lista-${lista.versao}`}
        open={lista.aberto}
        evento={eventoDaLista}
        atletas={atletas}
        onClose={() => setLista((atual) => ({ ...atual, aberto: false }))}
      />
      <PresencaEventoModal
        key={`presenca-${presencaDe.versao}`}
        evento={eventoDaPresenca}
        atletas={atletas}
        onClose={() => setPresencaDe((a) => ({ ...a, eventoId: null }))}
      />
      <SituacaoEventoModal
        key={`situacao-${situacaoDe.versao}`}
        evento={situacaoDe.evento}
        acao={situacaoDe.acao}
        onClose={() => setSituacaoDe((a) => ({ ...a, evento: null }))}
      />
      <ConfirmActionModal
        open={!!removendo}
        title="Excluir evento"
        description={
          removendo && (removendo.inscritos?.length ?? 0) > 0
            ? `O evento “${removendo.titulo}” será removido da agenda junto com ${plural(removendo.inscritos!.length, "confirmação", "confirmações")}. Essa ação não pode ser desfeita.`
            : `O evento “${removendo?.titulo ?? ""}” será removido da agenda. Essa ação não pode ser desfeita.`
        }
        onClose={() => setRemovendo(null)}
        onConfirm={handleRemover}
      />
    </div>
  );
}
