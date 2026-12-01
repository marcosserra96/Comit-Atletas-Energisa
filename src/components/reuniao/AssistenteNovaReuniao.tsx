"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarCheck2, ChevronDown, ChevronUp, Plus, Rocket, Sparkles, Trophy } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/format";
import {
  EXTRAS_DO_ROTEIRO,
  MODELOS_DE_REUNIAO,
  TITULO_SECAO,
  acrescentarAoRoteiro,
  moverNoRoteiro,
  nomeDaSecao,
  reuniaoDoModelo,
  type EstiloApresentacao,
  type ExtraDoRoteiro,
  type ModeloDeReuniao,
  type ReuniaoResultadosDoc,
} from "@/lib/reuniaoResultados";
import { AmostraDoEstilo, ESTILOS } from "@/components/reuniao/TemaApresentacao";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { TextField } from "@/components/ui/TextField";

export interface PeriodoEscolhivel {
  id: string;
  nome: string;
  inicio: string;
  fim: string;
  /** O ano inteiro (fechamento). */
  anual: boolean;
}

type NovaReuniao = Omit<ReuniaoResultadosDoc, "id">;

const ICONES: Record<ModeloDeReuniao, typeof Trophy> = { trimestre: CalendarCheck2, fechamento: Trophy, rapida: Rocket };
const PASSOS = ["Tipo e visual", "Período e reunião", "O que entra"] as const;

function Pergunta({ titulo, dica, children }: { titulo: string; dica?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div>
        <h3 className="text-sm font-bold text-text">{titulo}</h3>
        {dica ? <p className="text-xs text-text-light">{dica}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Opcao({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={ativo}
      onClick={onClick}
      className={cn(
        "flex flex-col gap-1.5 rounded-[var(--radius)] border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        ativo ? "border-primary bg-primary-subtle ring-1 ring-primary" : "border-border hover:border-border-strong hover:bg-bg-inset/50",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Nova apresentação em três passos: tipo e visual, período e reunião da
 * agenda, e o que entra (e em que ordem). Tudo continua editável depois.
 */
export function AssistenteNovaReuniao({
  aberto,
  onFechar,
  periodos,
  periodoTrimestre,
  periodoAno,
  reunioes,
  reuniaoPadrao,
  onCriar,
}: {
  aberto: boolean;
  onFechar: () => void;
  periodos: PeriodoEscolhivel[];
  /** Sugestões: o último trimestre fechado e o ano atual. */
  periodoTrimestre: string;
  periodoAno: string;
  reunioes: { id: string; titulo: string; data: string }[];
  reuniaoPadrao: string | null;
  onCriar: (reuniao: NovaReuniao) => void;
}) {
  const [passo, setPasso] = useState(0);
  const [modelo, setModelo] = useState<ModeloDeReuniao>("trimestre");
  const [estilo, setEstilo] = useState<EstiloApresentacao>("esportivo");
  const [periodoId, setPeriodoId] = useState<string | null>(null);
  const [eventoId, setEventoId] = useState<string | null | undefined>(undefined);
  const [titulo, setTitulo] = useState<string | null>(null);
  // O roteiro do passo 3: refeito quando o tipo ou o período mudam.
  const [roteiro, setRoteiro] = useState<{ chave: string; reuniao: NovaReuniao } | null>(null);
  const [acrescentados, setAcrescentados] = useState<string[]>([]);
  // O que acabou de ser acrescentado aparece na lista (rola até ele).
  const lista = useRef<HTMLOListElement>(null);
  const ultimoAcrescentado = acrescentados.at(-1);
  useEffect(() => {
    if (ultimoAcrescentado) lista.current?.querySelector(`[data-secao="${ultimoAcrescentado}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [ultimoAcrescentado]);

  // Até a pessoa escolher, o período acompanha o tipo (fechamento → o ano).
  const periodo = periodos.find((p) => p.id === (periodoId ?? (modelo === "fechamento" ? periodoAno : periodoTrimestre))) ?? periodos[0];
  const evento = eventoId === undefined ? reuniaoPadrao : eventoId;
  const tituloPadrao = periodo ? (modelo === "fechamento" ? `Fechamento de ${periodo.fim.slice(0, 4)}` : `Reunião de resultados · ${periodo.nome}`) : "";
  const chave = `${modelo}|${periodo?.id ?? ""}`;

  const base = useMemo(() => (periodo ? reuniaoDoModelo(modelo, { nome: periodo.nome, inicio: periodo.inicio, fim: periodo.fim }, null) : null), [modelo, periodo]);
  const atual = roteiro?.chave === chave ? roteiro.reuniao : base;
  const mudar = (r: NovaReuniao) => setRoteiro({ chave, reuniao: r });

  function acrescentar(extra: ExtraDoRoteiro) {
    if (!atual) return;
    const { reuniao, id } = acrescentarAoRoteiro(atual, extra);
    mudar(reuniao);
    setAcrescentados((a) => [...a, id]);
  }

  function criar() {
    if (!atual || !periodo) return;
    onCriar({ ...atual, titulo: (titulo ?? tituloPadrao).trim() || tituloPadrao, eventoId: evento ?? null, tema: { ...atual.tema, estilo } });
  }

  const ultimo = passo === PASSOS.length - 1;
  const ativos = atual?.secoes.filter((x) => x.ativo).length ?? 0;

  return (
    <Modal
      open={aberto}
      onClose={onFechar}
      title="Nova apresentação"
      description={`Passo ${passo + 1} de ${PASSOS.length} · ${PASSOS[passo]}. Tudo pode ser mudado depois.`}
      size="lg"
      mobileSheet
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="ghost" onClick={passo === 0 ? onFechar : () => setPasso((p) => p - 1)}>
            {passo === 0 ? (
              "Cancelar"
            ) : (
              <>
                <ArrowLeft className="size-4" aria-hidden="true" />
                Voltar
              </>
            )}
          </Button>
          {ultimo ? (
            <Button onClick={criar} disabled={!atual || ativos === 0}>
              <Sparkles className="size-4" aria-hidden="true" />
              Criar apresentação
            </Button>
          ) : (
            <Button onClick={() => setPasso((p) => p + 1)} disabled={!periodo}>
              Próximo
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      }
    >
      {/* Onde estou: os três passos, com o atual em destaque. */}
      <ol className="mb-5 grid grid-cols-3 gap-1.5" aria-label="Passos">
        {PASSOS.map((p, i) => (
          <li key={p} aria-current={i === passo ? "step" : undefined} className="flex flex-col gap-1.5">
            <span className={cn("h-1 rounded-full", i <= passo ? "bg-primary" : "bg-border")} />
            <span className={cn("text-xs font-semibold", i === passo ? "text-text" : "text-text-muted")}>{p}</span>
          </li>
        ))}
      </ol>

      {passo === 0 ? (
        <div className="flex flex-col gap-6">
          <Pergunta titulo="Que tipo de reunião?" dica="Cada tipo já vem com um roteiro pronto; no último passo dá para tirar, pôr e reordenar.">
            <div role="radiogroup" aria-label="Tipo de reunião" className="grid gap-2 sm:grid-cols-3">
              {MODELOS_DE_REUNIAO.map((m) => {
                const Icone = ICONES[m.id];
                return (
                  <Opcao key={m.id} ativo={m.id === modelo} onClick={() => setModelo(m.id)}>
                    <Icone className={cn("size-5", m.id === modelo ? "text-primary" : "text-text-light")} aria-hidden="true" />
                    <span className="text-sm font-bold text-text">{m.titulo}</span>
                    <span className="text-xs leading-snug text-text-light">{m.descricao}</span>
                  </Opcao>
                );
              })}
            </div>
          </Pergunta>
          <Pergunta titulo="Qual visual?">
            <div role="radiogroup" aria-label="Estilo da apresentação" className="grid grid-cols-2 gap-2">
              {ESTILOS.map((e) => (
                <Opcao key={e.valor} ativo={e.valor === estilo} onClick={() => setEstilo(e.valor)}>
                  <span className="block aspect-video w-full">
                    <AmostraDoEstilo estilo={e.valor} />
                  </span>
                  <span className="text-sm font-bold text-text">{e.nome}</span>
                  <span className="text-xs leading-snug text-text-light">{e.dica}</span>
                </Opcao>
              ))}
            </div>
          </Pergunta>
        </div>
      ) : passo === 1 ? (
        <div className="flex flex-col gap-6">
          <Pergunta titulo="De qual período são os resultados?">
            <Select aria-label="Período dos resultados" value={periodo?.id ?? ""} onChange={(e) => setPeriodoId(e.target.value)}>
              <optgroup label="Trimestres">
                {periodos
                  .filter((p) => !p.anual)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome} · {formatShortDate(p.inicio)} a {formatShortDate(p.fim)}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Ano inteiro">
                {periodos
                  .filter((p) => p.anual)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome} · {formatShortDate(p.inicio)} a {formatShortDate(p.fim)}
                    </option>
                  ))}
              </optgroup>
            </Select>
          </Pergunta>
          <Pergunta titulo="Qual reunião da agenda?" dica="Ela libera o QR code para os atletas registrarem presença na hora.">
            <Select aria-label="Reunião da agenda" value={evento ?? ""} onChange={(e) => setEventoId(e.target.value || null)}>
              <option value="">Nenhuma (sem QR de presença)</option>
              {reunioes.map((r) => (
                <option key={r.id} value={r.id}>
                  {formatShortDate(r.data)} · {r.titulo}
                </option>
              ))}
            </Select>
          </Pergunta>
          <TextField label="Nome da apresentação" value={titulo ?? tituloPadrao} maxLength={80} onChange={(e) => setTitulo(e.target.value)} placeholder={tituloPadrao} />
        </div>
      ) : atual ? (
        <div className="flex flex-col gap-4">
          <Pergunta titulo="O que entra e em que ordem" dica={`${ativos} de ${atual.secoes.length} partes ligadas. As que dependem de dados (aniversariantes, novos) só aparecem quando houver o que mostrar.`}>
            <ol ref={lista} className="flex max-h-[min(24rem,48vh)] flex-col divide-y divide-border-subtle overflow-y-auto rounded-[var(--radius)] border border-border">
              {atual.secoes.map((secao, i) => {
                const livre = atual.livres.find((l) => l.id === secao.id);
                const premio = atual.premios?.find((p) => p.id === secao.id);
                const nome = nomeDaSecao(secao, livre, premio);
                const dica = secao.tipo === "livre" ? (livre?.layout === "retrospectiva" ? "Fotos do período, com música" : livre?.layout === "fala" ? "O nome de quem fala você escreve depois" : "Slide escrito pelo comitê") : TITULO_SECAO[secao.tipo].dica;
                const novo = acrescentados.includes(secao.id);
                return (
                  <li key={secao.id} data-secao={secao.id} className={cn("flex items-center gap-2 px-2 py-1.5 sm:gap-3", !secao.ativo && "bg-bg-inset/40", novo && "bg-primary-subtle/60")}>
                    <div className="flex shrink-0 flex-col">
                      <button type="button" onClick={() => mudar(moverNoRoteiro(atual, secao.id, -1))} disabled={i === 0} aria-label={`Subir ${nome}`} className="flex size-6 items-center justify-center rounded text-text-light hover:bg-bg-inset hover:text-text disabled:opacity-30">
                        <ChevronUp className="size-4" aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => mudar(moverNoRoteiro(atual, secao.id, 1))} disabled={i === atual.secoes.length - 1} aria-label={`Descer ${nome}`} className="flex size-6 items-center justify-center rounded text-text-light hover:bg-bg-inset hover:text-text disabled:opacity-30">
                        <ChevronDown className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={cn("truncate text-sm font-semibold", secao.ativo ? "text-text" : "text-text-muted")}>{nome}</p>
                      <p className="truncate text-xs text-text-light">{dica}</p>
                    </div>
                    <Switch ativo={secao.ativo} onChange={(ativo) => mudar({ ...atual, secoes: atual.secoes.map((x) => (x.id === secao.id ? { ...x, ativo } : x)) })} rotulo={`Incluir ${nome}`} />
                  </li>
                );
              })}
            </ol>
          </Pergunta>
          <Pergunta titulo="Acrescentar">
            <div className="flex flex-wrap gap-2">
              {EXTRAS_DO_ROTEIRO.map((x) => (
                <button key={x.id} type="button" onClick={() => acrescentar(x.id)} title={x.dica} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 text-sm font-semibold text-text hover:border-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <Plus className="size-4 text-primary" aria-hidden="true" />
                  {x.titulo}
                </button>
              ))}
            </div>
          </Pergunta>
        </div>
      ) : null}
    </Modal>
  );
}
