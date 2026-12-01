"use client";

import { cn } from "@/lib/cn";
import { Switch } from "@/components/ui/Switch";
import { FONTES_SLIDE, temaDaReuniao, type EstiloApresentacao, type FonteSlide, type TemaReuniao, type TransicaoSlide, type VelocidadeAnimacao } from "@/lib/reuniaoResultados";

const TRANSICOES: { valor: TransicaoSlide; nome: string }[] = [
  { valor: "nenhuma", nome: "Nenhuma" },
  { valor: "esmaecer", nome: "Esmaecer" },
  { valor: "deslizar", nome: "Deslizar" },
  { valor: "zoom", nome: "Aproximar" },
];

const DICA_TRANSFORMAR = "Como o Transformar do PowerPoint, só onde há ligação: o nome da seção vira o título do slide seguinte, a tabela troca de página sem o cabeçalho sair do lugar, a foto do atleta vai do pódio para o destaque dele.";

const VELOCIDADES: { valor: VelocidadeAnimacao; nome: string }[] = [
  { valor: "lenta", nome: "Lenta" },
  { valor: "normal", nome: "Normal" },
  { valor: "rapida", nome: "Rápida" },
];

const ESTILOS: { valor: EstiloApresentacao; nome: string; dica: string }[] = [
  { valor: "classico", nome: "Clássico", dica: "Fundos ilustrados, o visual de sempre" },
  { valor: "esportivo", nome: "Esportivo", dica: "Números grandes, fotos e movimento" },
];

/** Miniatura de cada estilo: dá para reconhecer sem abrir a apresentação. */
function AmostraDoEstilo({ estilo }: { estilo: EstiloApresentacao }) {
  if (estilo === "classico") {
    return (
      <span aria-hidden="true" className="relative block h-full w-full overflow-hidden rounded-[3px] bg-[#dfeaf7]">
        <span className="absolute inset-y-0 left-0 w-[38%] bg-[#1462c4]/80" />
        <span className="absolute left-[46%] top-[30%] h-[14%] w-[40%] rounded-sm bg-[#f37021]" />
        <span className="absolute left-[46%] top-[52%] h-[18%] w-[46%] rounded-sm bg-[#0b2c5f]" />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="relative block h-full w-full overflow-hidden rounded-[3px] bg-[#071b36]">
      <span className="absolute left-[10%] top-[22%] h-[10%] w-[18%] rounded-sm bg-[#9cc31f]" />
      <span className="absolute left-[10%] top-[40%] h-[22%] w-[44%] rounded-sm bg-white" />
      <span className="absolute inset-y-0 right-0 w-[34%] bg-[#0b4f9c] [clip-path:polygon(25%_0,100%_0,100%_100%,0_100%)]" />
      <span className="absolute -bottom-[30%] -left-[10%] h-[60%] w-[130%] rounded-[50%] border-t-2 border-[#9cc31f]" />
    </span>
  );
}

function EscolhaDoEstilo({ valor, onChange, compacto = false }: { valor: EstiloApresentacao; onChange: (e: EstiloApresentacao) => void; compacto?: boolean }) {
  return (
    <div className={cn("grid grid-cols-2", compacto ? "gap-1" : "gap-1.5")} role="radiogroup" aria-label="Estilo da apresentação">
      {ESTILOS.map((e) => (
        <button
          key={e.valor}
          type="button"
          role="radio"
          aria-checked={valor === e.valor}
          onClick={() => onChange(e.valor)}
          title={e.dica}
          className={cn(
            "flex flex-col items-stretch gap-1 rounded-[var(--radius-sm)] p-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
            compacto ? "w-[84px]" : "border",
            valor === e.valor ? (compacto ? "bg-primary-subtle ring-1 ring-primary" : "border-primary bg-primary-subtle") : compacto ? "hover:bg-bg-inset" : "border-border hover:border-border-strong",
          )}
        >
          <span className={cn("block w-full", compacto ? "h-[34px]" : "aspect-video")}>
            <AmostraDoEstilo estilo={e.valor} />
          </span>
          <span className={cn("px-0.5 font-semibold", compacto ? "text-center text-[10px]" : "text-xs", valor === e.valor ? "text-primary" : "text-text-light")}>{e.nome}</span>
          {compacto ? null : <span className="px-0.5 pb-0.5 text-[11px] leading-snug text-text-muted">{e.dica}</span>}
        </button>
      ))}
    </div>
  );
}

const grupo = "grid gap-1 rounded-[var(--radius)] bg-bg-inset p-1";
const opcao = (ativo: boolean) =>
  cn(
    "flex min-h-9 items-center justify-center rounded-[calc(var(--radius)-2px)] px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
    ativo ? "bg-bg-card text-text shadow-sm" : "text-text-light hover:text-text",
  );

/**
 * Aparência da apresentação inteira: fonte de todos os slides, transição entre
 * eles e animações (entrada dos elementos e pódio revelado no clique).
 */
export function TemaApresentacao({ tema: salvo, onChange }: { tema: Partial<TemaReuniao> | undefined; onChange: (tema: TemaReuniao) => void }) {
  const tema = temaDaReuniao(salvo);
  const mudar = (campos: Partial<TemaReuniao>) => onChange({ ...tema, ...campos });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold text-text-light">Estilo</p>
        <EscolhaDoEstilo valor={tema.estilo} onChange={(estilo) => mudar({ estilo })} />
      </div>

      <div className={cn("flex flex-col gap-1.5", tema.estilo === "esportivo" && "hidden")}>
        <p className="text-xs font-semibold text-text-light">Fonte dos slides</p>
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Fonte dos slides">
          {(Object.keys(FONTES_SLIDE) as FonteSlide[]).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={tema.fonte === f}
              onClick={() => mudar({ fonte: f })}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                tema.fonte === f ? "border-primary bg-primary-subtle text-text" : "border-border text-text-light hover:border-border-strong hover:text-text",
              )}
            >
              <span className="text-lg font-extrabold leading-none" style={{ fontFamily: FONTES_SLIDE[f].familia }} aria-hidden="true">
                Aa
              </span>
              <span className="truncate text-xs font-semibold">{FONTES_SLIDE[f].nome}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold text-text-light">Transição entre slides</p>
        <div className={cn(grupo, "grid-cols-4")} role="radiogroup" aria-label="Transição entre slides">
          {TRANSICOES.map((t) => (
            <button key={t.valor} type="button" role="radio" aria-checked={tema.transicao === t.valor} onClick={() => mudar({ transicao: t.valor })} className={opcao(tema.transicao === t.valor)}>
              {t.nome}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold text-text-light">Velocidade das animações</p>
        <div className={cn(grupo, "grid-cols-3")} role="radiogroup" aria-label="Velocidade das animações">
          {VELOCIDADES.map((v) => (
            <button
              key={v.valor}
              type="button"
              role="radio"
              aria-checked={tema.velocidade === v.valor}
              disabled={!tema.animacoes && !tema.revelarPodio && tema.transicao === "nenhuma"}
              onClick={() => mudar({ velocidade: v.valor })}
              className={cn(opcao(tema.velocidade === v.valor), "disabled:opacity-40")}
            >
              {v.nome}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col divide-y divide-border-subtle rounded-[var(--radius)] border border-border">
        <div className="flex items-center gap-3 px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-text">Animar a entrada</p>
            <p className="text-xs text-text-light">Título, números e fotos entram um a um.</p>
          </div>
          <Switch ativo={tema.animacoes} onChange={(animacoes) => mudar({ animacoes })} rotulo="Animar a entrada" />
        </div>
        <div className="flex items-center gap-3 px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-text">Revelar o pódio no clique</p>
            <p className="text-xs text-text-light">Cada clique mostra um lugar: 3º, 2º e por fim o 1º.</p>
          </div>
          <Switch ativo={tema.revelarPodio} onChange={(revelarPodio) => mudar({ revelarPodio })} rotulo="Revelar o pódio no clique" />
        </div>
        {tema.estilo === "esportivo" ? (
          <div className="flex items-center gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-text">Transformar entre slides ligados</p>
              <p className="text-xs text-text-light">O que se repete desliza em vez de trocar: a seção vira o título seguinte, a tabela muda de página, a foto do atleta vai do pódio ao destaque.</p>
            </div>
            <Switch ativo={tema.transformar} onChange={(transformar) => mudar({ transformar })} rotulo="Transformar entre slides ligados" />
          </div>
        ) : null}
      </div>

      <p className="text-xs text-text-muted">
        Cores, fundo e tamanho de cada slide escrito pelo comitê ficam no roteiro: abra o slide e toque em <span className="font-semibold text-text-light">Formatar</span>.
      </p>
    </div>
  );
}

/** A mesma aparência numa linha só, para a faixa de opções (aba Design). */
export function TemaNaFaixa({ tema: salvo, onChange }: { tema: Partial<TemaReuniao> | undefined; onChange: (tema: TemaReuniao) => void }) {
  const tema = temaDaReuniao(salvo);
  const mudar = (campos: Partial<TemaReuniao>) => onChange({ ...tema, ...campos });
  const rotulo = "text-center text-[10px] font-medium text-text-muted";
  return (
    <div className="flex items-stretch gap-x-5 gap-y-3 overflow-x-auto pb-1">
      <section className="flex shrink-0 flex-col justify-between gap-1">
        <EscolhaDoEstilo valor={tema.estilo} onChange={(estilo) => mudar({ estilo })} compacto />
        <h3 className={rotulo}>Estilo</h3>
      </section>
      <div className="w-px shrink-0 self-stretch bg-border" aria-hidden="true" />
      <section className={cn("flex shrink-0 flex-col justify-between gap-1", tema.estilo === "esportivo" && "hidden")}>
        <div className="flex gap-1" role="radiogroup" aria-label="Fonte dos slides">
          {(Object.keys(FONTES_SLIDE) as FonteSlide[]).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={tema.fonte === f}
              onClick={() => mudar({ fonte: f })}
              title={FONTES_SLIDE[f].nome}
              className={cn(
                "flex min-h-[50px] w-[64px] flex-col items-center justify-center gap-0.5 rounded-[var(--radius-sm)] px-1 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                tema.fonte === f ? "bg-primary-subtle text-primary ring-1 ring-primary" : "text-text-light hover:bg-bg-inset hover:text-text",
              )}
            >
              <span className="text-lg font-extrabold leading-none text-text" style={{ fontFamily: FONTES_SLIDE[f].familia }} aria-hidden="true">
                Aa
              </span>
              <span className="w-full truncate text-center">{FONTES_SLIDE[f].nome}</span>
            </button>
          ))}
        </div>
        <h3 className={rotulo}>Fonte</h3>
      </section>
      <div className={cn("w-px shrink-0 self-stretch bg-border", tema.estilo === "esportivo" && "hidden")} aria-hidden="true" />
      <section className="flex shrink-0 flex-col justify-between gap-1">
        <div className="flex flex-col gap-1.5">
          <div className={cn(grupo, "grid-cols-4")} role="radiogroup" aria-label="Transição entre slides">
            {TRANSICOES.map((t) => (
              <button key={t.valor} type="button" role="radio" aria-checked={tema.transicao === t.valor} onClick={() => mudar({ transicao: t.valor })} className={cn(opcao(tema.transicao === t.valor), "min-h-7 px-2.5")}>
                {t.nome}
              </button>
            ))}
          </div>
          <div className={cn(grupo, "grid-cols-3")} role="radiogroup" aria-label="Velocidade das animações">
            {VELOCIDADES.map((v) => (
              <button key={v.valor} type="button" role="radio" aria-checked={tema.velocidade === v.valor} onClick={() => mudar({ velocidade: v.valor })} className={cn(opcao(tema.velocidade === v.valor), "min-h-7")}>
                {v.nome}
              </button>
            ))}
          </div>
        </div>
        <h3 className={rotulo}>Transição e velocidade</h3>
      </section>
      <div className="w-px shrink-0 self-stretch bg-border" aria-hidden="true" />
      <section className="flex shrink-0 flex-col justify-between gap-1">
        <div className="flex flex-col gap-1.5 [&_button[role=switch]]:-my-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-text" title="Título, números e fotos entram um a um">
            <Switch ativo={tema.animacoes} onChange={(animacoes) => mudar({ animacoes })} rotulo="Animar a entrada" />
            Animar a entrada
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-text" title="Cada clique mostra um lugar: 3º, 2º e por fim o 1º">
            <Switch ativo={tema.revelarPodio} onChange={(revelarPodio) => mudar({ revelarPodio })} rotulo="Revelar o pódio no clique" />
            Revelar o pódio no clique
          </label>
          {tema.estilo === "esportivo" ? (
            <label className="flex items-center gap-2 text-xs font-semibold text-text" title={DICA_TRANSFORMAR}>
              <Switch ativo={tema.transformar} onChange={(transformar) => mudar({ transformar })} rotulo="Transformar entre slides ligados" />
              Transformar entre slides ligados
            </label>
          ) : null}
        </div>
        <h3 className={rotulo}>Animações</h3>
      </section>
    </div>
  );
}
