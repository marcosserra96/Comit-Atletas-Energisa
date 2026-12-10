"use client";

import { useId, useRef, useState } from "react";
import { Flag, Award, BarChart3, Bold, Check, EyeOff, ImagePlus, Images, LayoutTemplate, Mic, Shapes, Sparkles, TrendingUp, Trophy, Type } from "lucide-react";
import { arrayMove } from "@dnd-kit/sortable";
import { GRADE_EDITOR } from "@/components/reuniao/estiloEditor";
import { FormatacaoLivre } from "@/components/reuniao/FormatacaoLivre";
import { EditorPremio } from "@/components/reuniao/EditorPremio";
import { MAX_DETALHES_PODIO, novoPremio, type DetalheDoPodio, type PremioPersonalizado, type ResultadoPremio } from "@/lib/premiacaoPersonalizada";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/cn";
import { IMAGEM_SLIDE_LADO } from "@/lib/fotoRegras";
import { reduzirImagem } from "@/lib/fotos";
import { enviarImagemSlide, guardarImagemNoCache } from "@/lib/reuniaoCliente";
import {
  camposDeTexto,
  CATEGORIAS_DESTAQUE,
  categoriasDaSecao,
  MODOS_REVELAR_DESTAQUES,
  novoSlideLivre,
  SECOES_COM_PERIODO,
  temaDaReuniao,
  textoPadrao,
  type CampoDeTexto,
  type ChaveTexto,
  type ReuniaoResultadosDoc,
  type SecaoReuniao,
  type SlideLivre,
  type TipoSecao,
  type CamadaDoSlide,
} from "@/lib/reuniaoResultados";
import { EditorRetrospectiva } from "@/components/reuniao/EditorRetrospectiva";
import { PainelPersonalizado } from "@/components/reuniao/EditorPersonalizado";
import type { AtletaDoc } from "@/lib/types";
import { Modal } from "@/components/ui/Modal";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { MAX_SORTEADOS, ehPadrao, validarConfigSorteio, type ConfigSorteio } from "@/lib/sorteio";
import { TextField } from "@/components/ui/TextField";

export type Roteiro = Pick<ReuniaoResultadosDoc, "secoes" | "livres"> & Partial<Pick<ReuniaoResultadosDoc, "textos" | "tempos" | "contagem" | "premios" | "tema">>;

/** Minutos planejados para a seção (a tela do apresentador avisa quando passa). */
function TempoPlanejado({ minutos, onChange }: { minutos?: number; onChange: (m: number | null) => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm font-medium text-text">
        Tempo planejado
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        max={180}
        step={0.5}
        value={minutos ?? ""}
        placeholder="—"
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className="h-9 w-20 rounded-[var(--radius-sm)] border border-border bg-bg px-2 text-sm tabular-nums text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
      />
      <span className="text-sm text-text-light">min</span>
    </div>
  );
}

/**
 * Os textos fixos de um slide automático. Vazio = o texto padrão (aparece
 * como dica); "Voltar aos textos padrão" limpa só os deste grupo.
 */
function CamposDeTextoDoSlide({ campos, roteiro, onChange, titulo }: { campos: CampoDeTexto[]; roteiro: Roteiro; onChange: (r: Partial<Roteiro>) => void; titulo?: string }) {
  const textos = roteiro.textos ?? {};
  const esportivo = temaDaReuniao(roteiro.tema).estilo === "esportivo";
  if (campos.length === 0) return null;
  // O campo mostra o texto que está no slide; apagar tudo deixa o padrão (que aparece como dica).
  // Nome de cartão de destaque é a exceção: o automático muda com a equipe, então vazio = automático.
  const automatico = (chave: ChaveTexto) => chave.startsWith("destaque.");
  const mudarTexto = (chave: ChaveTexto, valor: string) => {
    const novo = { ...textos };
    if (valor === textoPadrao(chave, esportivo) || (automatico(chave) && !valor.trim())) delete novo[chave];
    else novo[chave] = valor;
    onChange({ textos: novo });
  };
  const trocados = campos.some((c) => textos[c.chave]?.trim());
  return (
    <fieldset className="col-span-full flex flex-col gap-3">
      {titulo ? <legend className="mb-1 text-sm font-medium text-text">{titulo}</legend> : null}
      {titulo === "Textos do slide" ? <p className="-mt-2 text-xs text-text-light">Também dá para clicar no texto, no próprio slide, e escrever ali.</p> : null}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr))]">
        {campos.map((c) => (
          <TextField key={c.chave} label={c.rotulo} value={textos[c.chave] ?? (automatico(c.chave) ? "" : textoPadrao(c.chave, esportivo))} placeholder={textoPadrao(c.chave, esportivo)} maxLength={80} onChange={(e) => mudarTexto(c.chave, e.target.value)} />
        ))}
      </div>
      {trocados ? (
        <button type="button" onClick={() => onChange({ textos: Object.fromEntries(Object.entries(textos).filter(([k]) => !campos.some((c) => c.chave === k))) })} className="self-start text-xs font-semibold text-text-light hover:text-text">
          Voltar aos textos padrão
        </button>
      ) : null}
    </fieldset>
  );
}

const OPCOES_DETALHE: { rotulo: string; d: DetalheDoPodio }[] = [
  { rotulo: "Treinos", d: { medida: "treinos", exibir: "total" } },
  { rotulo: "Km", d: { medida: "km", exibir: "total" } },
  { rotulo: "Provas", d: { medida: "provas", exibir: "total" } },
  { rotulo: "Treinos por mês", d: { medida: "treinos", exibir: "mediaMensal" } },
  { rotulo: "Km por mês", d: { medida: "km", exibir: "mediaMensal" } },
  { rotulo: "Pontos por mês", d: { medida: "pontos", exibir: "mediaMensal" } },
  { rotulo: "Meses com treino", d: { medida: "mesesComTreino", exibir: "total" } },
  { rotulo: "Aderência", d: { medida: "aderencia", exibir: "total" } },
  { rotulo: "Maior distância", d: { medida: "maiorDistancia", exibir: "total" } },
];
const mesmoDetalhe = (a: DetalheDoPodio, b: DetalheDoPodio) => a.medida === b.medida && a.exibir === b.exibir;

/** Premiação: o que o pódio comum mostra além dos pontos (como no pódio com critérios). */
/** Opções do sorteio: quem concorre, quantos saem e se separa por sexo ou equipe. */
function ConfigDoSorteio({ valor, onChange }: { valor: ConfigSorteio; onChange: (c: ConfigSorteio) => void }) {
  const m = (c: Partial<ConfigSorteio>) => onChange({ ...valor, ...c });
  const campo = "h-9 rounded-[var(--radius-sm)] border border-border bg-bg px-2 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
  const separado = valor.separar !== "nao";
  return (
    <fieldset className="col-span-full flex flex-col gap-4 rounded-[var(--radius)] border border-border p-3.5">
      <legend className="px-1 text-sm font-semibold text-text">Como é o sorteio</legend>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-text">Quem concorre</span>
        <SegmentedControl
          value={valor.publico}
          onChange={(v) => m({ publico: v as ConfigSorteio["publico"] })}
          className="w-full [&>button]:flex-1"
          options={[
            { value: "presentes", label: "Quem registrou presença" },
            { value: "ativos", label: "Todos os atletas ativos" },
          ]}
        />
      </div>
      <div className="grid gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text">Equipe</span>
          <SegmentedControl
            value={valor.equipe}
            onChange={(v) => m({ equipe: v as ConfigSorteio["equipe"] })}
            className="w-full [&>button]:flex-1"
            options={[
              { value: "todas", label: "Todas" },
              { value: "corrida", label: "Corrida" },
              { value: "bicicleta", label: "Bike" },
            ]}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text">Sexo</span>
          <SegmentedControl
            value={valor.sexo}
            onChange={(v) => m({ sexo: v as ConfigSorteio["sexo"] })}
            className="w-full [&>button]:flex-1"
            options={[
              { value: "todos", label: "Todos" },
              { value: "F", label: "Mulheres" },
              { value: "M", label: "Homens" },
            ]}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-text">Separar o sorteio</span>
        <SegmentedControl
          value={valor.separar}
          onChange={(v) => m({ separar: v as ConfigSorteio["separar"], quantidade: v !== "nao" && valor.quantidade == null ? 1 : valor.quantidade })}
          className="w-full [&>button]:flex-1"
          options={[
            { value: "nao", label: "Não separar" },
            { value: "sexo", label: "Por sexo" },
            { value: "equipe", label: "Por equipe" },
          ]}
        />
        <p className="text-xs text-text-light">
          {valor.separar === "sexo"
            ? "Sorteia a mesma quantidade de mulheres e de homens, um de cada vez, alternando."
            : valor.separar === "equipe"
              ? "Sorteia a mesma quantidade na Corrida e na Bike, um de cada vez, alternando."
              : "Todos concorrem juntos."}
        </p>
      </div>
      <div className="grid gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sorteio-quantidade" className="text-sm font-medium text-text">
            {separado ? "Pessoas sorteadas em cada grupo" : "Pessoas sorteadas"}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="sorteio-quantidade"
              type="number"
              min={1}
              max={MAX_SORTEADOS}
              value={valor.quantidade ?? ""}
              placeholder="Sem limite"
              onChange={(e) => m({ quantidade: e.target.value ? Math.min(MAX_SORTEADOS, Math.max(1, Number(e.target.value) || 1)) : separado ? 1 : null })}
              className={cn(campo, "w-28 tabular-nums")}
            />
            <span className="text-xs text-text-light">{valor.quantidade == null ? "Sorteia enquanto você quiser" : "Depois disso o botão encerra"}</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sorteio-minimo" className="text-sm font-medium text-text">
            Mínimo de treinos no período
          </label>
          <div className="flex items-center gap-2">
            <input id="sorteio-minimo" type="number" min={0} max={300} value={valor.minimoTreinos || ""} placeholder="Sem mínimo" onChange={(e) => m({ minimoTreinos: Math.max(0, Math.min(300, Number(e.target.value) || 0)) })} className={cn(campo, "w-28 tabular-nums")} />
            <span className="text-xs text-text-light">Premia quem treinou</span>
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="sorteio-premio" className="text-sm font-medium text-text">
          Prêmio <span className="font-normal text-text-light">(opcional, aparece no slide)</span>
        </label>
        <input id="sorteio-premio" value={valor.premio} maxLength={60} placeholder="Ex.: Kit de corrida" onChange={(e) => m({ premio: e.target.value })} className={cn(campo, "w-full")} />
      </div>
      {separado ? <p className="text-xs text-text-light">Quem não tem sexo cadastrado (ou marcou “Outro”) não entra no sorteio separado por sexo.</p> : null}
    </fieldset>
  );
}

function DetalhesDoPodioNoEditor({ secao, onChange }: { secao: SecaoReuniao; onChange: (d: NonNullable<SecaoReuniao["detalhesPodio"]>) => void }) {
  // Sem escolha ainda: o pódio mostra treinos e km.
  const atual = secao.detalhesPodio ?? { criterio: false, dados: [OPCOES_DETALHE[0].d, OPCOES_DETALHE[1].d] };
  const cheio = atual.dados.length >= MAX_DETALHES_PODIO;
  return (
    <fieldset className="col-span-full flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-text">No pódio</legend>
      <label className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-border px-2.5 py-2 text-sm">
        <span className="min-w-0">
          <span className="block font-semibold text-text">Mostrar o critério</span>
          <span className="block text-xs text-text-light">Quadro com como se chega ao pódio (pontos no período), como no pódio com critérios.</span>
        </span>
        <Switch ativo={atual.criterio} onChange={(criterio) => onChange({ ...atual, criterio })} rotulo="Mostrar o critério" />
      </label>
      <span className="mt-1 text-sm font-medium text-text">Embaixo do nome, além dos pontos · até {MAX_DETALHES_PODIO}</span>
      <div className="grid gap-1.5 sm:grid-cols-3">
        {OPCOES_DETALHE.map((o) => {
          const i = atual.dados.findIndex((d) => mesmoDetalhe(d, o.d));
          const marcado = i >= 0;
          return (
            <label key={o.rotulo} className={cn("flex min-h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-sm", marcado ? "border-primary bg-primary-subtle/50" : "border-border hover:bg-bg-inset/60", !marcado && cheio && "cursor-not-allowed opacity-50")}>
              <input
                type="checkbox"
                checked={marcado}
                disabled={!marcado && cheio}
                onChange={(e) => onChange({ ...atual, dados: e.target.checked ? [...atual.dados, o.d] : atual.dados.filter((d) => !mesmoDetalhe(d, o.d)) })}
                className="size-4 shrink-0 accent-[var(--color-primary)]"
              />
              <span className="min-w-0 flex-1 truncate font-medium text-text">{o.rotulo}</span>
              {marcado ? <span className="shrink-0 text-xs font-semibold tabular-nums text-primary">{i + 1}º</span> : null}
            </label>
          );
        })}
      </div>
      <p className="text-xs text-text-light">Aparecem na ordem em que você marca. Médias por mês dividem pelos meses do período que já começaram. Desmarcando tudo, fica só a pontuação.</p>
    </fieldset>
  );
}

/** Seção automática aberta: textos fixos do slide e, na contagem, os minutos. */
function EditorSecao({
  secao,
  roteiro,
  onChange,
}: {
  secao: SecaoReuniao;
  roteiro: Roteiro;
  onChange: (r: Partial<Roteiro>) => void;
}) {
  const estilo = temaDaReuniao(roteiro.tema).estilo === "esportivo" ? "esportivo" : "classico";
  const campos = secao.tipo === "livre" ? [] : camposDeTexto(secao.tipo, estilo);
  const mudarSecao = (campos: Partial<SecaoReuniao>) => onChange({ secoes: roteiro.secoes.map((x) => (x.id === secao.id ? { ...x, ...campos } : x)) });
  const categorias = categoriasDaSecao(secao);
  return (
    <div className={GRADE_EDITOR}>
      {SECOES_COM_PERIODO.includes(secao.tipo) ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text">Números de</span>
          <SegmentedControl
            value={secao.periodo === "ano" ? "ano" : "reuniao"}
            onChange={(v) => mudarSecao({ periodo: v === "ano" ? "ano" : undefined })}
            className="w-full [&>button]:flex-1"
            options={[
              { value: "reuniao", label: "Período da reunião" },
              { value: "ano", label: "Ano até agora" },
            ]}
          />
          {secao.periodo === "ano" ? <p className="text-xs text-text-light">Do começo do ano até o fim do período da reunião, comparado com o mesmo trecho do ano anterior.</p> : null}
        </div>
      ) : null}
      {secao.tipo === "desafios" ? (
        <p className="rounded-[var(--radius)] bg-bg-inset/60 px-3 py-2.5 text-xs text-text-light [text-wrap:pretty]">
          Os desafios do slide vêm do cadastro em{" "}
          <a href="/gestao/desafios" target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
            Desafios
          </a>
          : os que terminam depois do fim do período da reunião, até quatro. Sem nenhum cadastrado, o slide avisa que os primeiros saem em breve.
        </p>
      ) : null}
      {secao.tipo === "destaques" ? (
        <fieldset className="col-span-full flex flex-col gap-1.5">
          <legend className="mb-1 text-sm font-medium text-text">Quais destaques entram</legend>
          <div className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
            {CATEGORIAS_DESTAQUE.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-sm)] border border-border px-2.5 py-2 text-sm hover:bg-bg-inset/60">
                <input
                  type="checkbox"
                  checked={categorias.has(c.id)}
                  onChange={(e) => {
                    const novo = new Set(categorias);
                    if (e.target.checked) novo.add(c.id);
                    else novo.delete(c.id);
                    mudarSecao({ destaques: CATEGORIAS_DESTAQUE.filter((x) => novo.has(x.id)).map((x) => x.id) });
                  }}
                  className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
                />
                <span className="min-w-0">
                  <span className="block font-semibold text-text">{c.nome}</span>
                  <span className="block text-xs text-text-light">{c.descricao}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="text-xs text-text-light">Categoria sem ninguém no período não aparece. Até 4 cartões por slide.</p>
        </fieldset>
      ) : null}
      {secao.tipo === "destaques" ? (
        <div className="col-span-full flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text">Como aparecem ao apresentar</span>
          <SegmentedControl
            value={secao.revelar ?? "junto"}
            onChange={(v) => mudarSecao({ revelar: v === "junto" ? undefined : v })}
            className="w-full [&>button]:flex-1"
            options={MODOS_REVELAR_DESTAQUES.map((m) => ({ value: m.id, label: m.nome }))}
          />
          <p className="text-xs text-text-light">{MODOS_REVELAR_DESTAQUES.find((m) => m.id === (secao.revelar ?? "junto"))?.dica} Nas miniaturas e no PDF, tudo aparece.</p>
        </div>
      ) : null}
      {secao.tipo === "premiacao" ? <DetalhesDoPodioNoEditor secao={secao} onChange={(detalhesPodio) => mudarSecao({ detalhesPodio })} /> : null}
      {secao.tipo === "sorteio" ? <ConfigDoSorteio valor={validarConfigSorteio(secao.sorteio)} onChange={(c) => mudarSecao({ sorteio: ehPadrao(c) ? undefined : c })} /> : null}
      <CamposDeTextoDoSlide campos={campos} roteiro={roteiro} onChange={onChange} titulo="Textos do slide" />
      {secao.tipo === "destaques" ? (
        <CamposDeTextoDoSlide
          campos={CATEGORIAS_DESTAQUE.filter((c) => categorias.has(c.id)).map((c) => ({ chave: `destaque.${c.id}` as ChaveTexto, rotulo: c.nome }))}
          roteiro={roteiro}
          onChange={onChange}
          titulo="Nome de cada cartão"
        />
      ) : null}
      {secao.tipo === "contagem" ? (
        <div className="flex items-center gap-2">
          <label htmlFor={`contagem-${secao.id}`} className="text-sm font-medium text-text">
            Contar
          </label>
          <input
            id={`contagem-${secao.id}`}
            type="number"
            min={1}
            max={60}
            value={roteiro.contagem?.minutos ?? 5}
            onChange={(e) => onChange({ contagem: { minutos: Math.min(60, Math.max(1, Number(e.target.value) || 5)) } })}
            className="h-9 w-20 rounded-[var(--radius-sm)] border border-border bg-bg px-2 text-sm tabular-nums text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          <span className="text-sm text-text-light">min, ou até o horário da reunião da agenda</span>
        </div>
      ) : null}
      {secao.tipo !== "contagem" ? <TempoPlanejado minutos={roteiro.tempos?.[secao.id]} onChange={(m) => onChange({ tempos: tempoNovo(roteiro.tempos, secao.id, m) })} /> : null}
    </div>
  );
}

function tempoNovo(tempos: Record<string, number> | undefined, id: string, m: number | null) {
  const novo = { ...(tempos ?? {}) };
  if (m && m > 0) novo[id] = Math.min(180, m);
  else delete novo[id];
  return novo;
}

function EditorLivre({
  livre,
  imagem,
  onChange,
}: {
  livre: SlideLivre;
  imagem?: string;
  onChange: (l: SlideLivre) => void;
}) {
  const { show } = useToast();
  const idTexto = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const campoTexto = useRef<HTMLTextAreaElement>(null);

  /** Negrito: põe ** em volta do trecho selecionado (ou insere um par para digitar dentro). */
  function negrito() {
    const t = campoTexto.current;
    if (!t) return;
    const { selectionStart: a, selectionEnd: b, value } = t;
    const trecho = value.slice(a, b);
    const novo = `${value.slice(0, a)}**${trecho || "texto"}**${value.slice(b)}`;
    onChange({ ...livre, texto: novo.slice(0, 1500) });
    requestAnimationFrame(() => {
      t.focus();
      t.setSelectionRange(a + 2, a + 2 + (trecho || "texto").length);
    });
  }
  const [enviando, setEnviando] = useState(false);
  const conteudo = livre.layout === "conteudo";
  const enquete = livre.layout === "enquete";

  async function escolherImagem(arquivo?: File) {
    if (!arquivo) return;
    setEnviando(true);
    try {
      const dataUrl = await reduzirImagem(arquivo, { lado: IMAGEM_SLIDE_LADO, qualidade: 0.85 });
      const id = await enviarImagemSlide(dataUrl);
      guardarImagemNoCache(id, dataUrl);
      onChange({ ...livre, imagemId: id });
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível enviar a imagem.");
    } finally {
      setEnviando(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  const seletorDeFoto = (
    <div className="flex items-center gap-3">
      {imagem ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imagem} alt="" className={cn("border border-border object-cover", livre.layout === "fala" ? "size-14 rounded-full" : "h-14 w-24 rounded-[var(--radius-sm)]")} />
      ) : null}
      <input ref={entrada} type="file" accept="image/*" className="sr-only" onChange={(e) => void escolherImagem(e.target.files?.[0])} aria-label="Escolher imagem" />
      <Button type="button" size="sm" variant="secondary" loading={enviando} onClick={() => entrada.current?.click()}>
        <ImagePlus className="size-4" aria-hidden="true" />
        {livre.imagemId ? (livre.layout === "fala" ? "Trocar a foto" : "Trocar imagem") : livre.layout === "fala" ? "Adicionar a foto" : "Adicionar imagem"}
      </Button>
      {livre.imagemId ? (
        <button type="button" onClick={() => onChange({ ...livre, imagemId: null })} className="min-h-9 text-xs font-semibold text-text-light hover:text-danger">
          {livre.layout === "fala" ? "Tirar a foto" : "Tirar imagem"}
        </button>
      ) : null}
    </div>
  );

  if (livre.layout === "fala") {
    return (
      <div className={GRADE_EDITOR}>
        <TextField label="Nome" value={livre.titulo} maxLength={60} placeholder="Ex.: Maria Souza" onChange={(e) => onChange({ ...livre, titulo: e.target.value })} />
        <TextField label="Cargo ou papel" value={livre.sobretitulo} maxLength={60} placeholder="Ex.: Atleta do time de corrida" onChange={(e) => onChange({ ...livre, sobretitulo: e.target.value })} />
        <TextField
          id={idTexto}
          label="Linha de apoio (opcional)"
          value={livre.texto}
          maxLength={90}
          placeholder="Ex.: Participou do programa de 2021 a 2024"
          onChange={(e) => onChange({ ...livre, texto: e.target.value })}
        />
        {seletorDeFoto}
        <p className="text-xs text-text-light">Funciona melhor com uma foto do rosto, de frente. Ela é recortada em círculo.</p>
      </div>
    );
  }
  if (livre.layout === "retrospectiva") return <EditorRetrospectiva livre={livre} onChange={onChange} />;

  return (
    <div className={GRADE_EDITOR}>
      <div className="flex gap-1 rounded-[var(--radius)] bg-bg-inset p-1" role="radiogroup" aria-label="Tipo do slide">
        {(
          [
            { v: "divisoria", t: "Divisória", d: "Título grande", I: Type },
            { v: "conteudo", t: "Conteúdo", d: "Lista e/ou imagem", I: LayoutTemplate },
            { v: "enquete", t: "Enquete", d: "Votação ao vivo", I: BarChart3 },
          ] as const
        ).map(({ v, t, I }) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={livre.layout === v}
            onClick={() => onChange({ ...livre, layout: v })}
            className={cn(
              "flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-[calc(var(--radius)-2px)] text-xs font-semibold transition-colors",
              livre.layout === v ? "bg-bg-card text-text shadow-sm" : "text-text-light hover:text-text",
            )}
          >
            <I className="size-3.5" aria-hidden="true" />
            {t}
          </button>
        ))}
      </div>
      {conteudo || enquete ? null : (
        <TextField
          label="Linha de cima (laranja)"
          value={livre.sobretitulo}
          maxLength={60}
          placeholder="Ex.: Fala da"
          onChange={(e) => onChange({ ...livre, sobretitulo: e.target.value })}
        />
      )}
      <TextField
        label={enquete ? "Pergunta" : conteudo ? "Título" : "Título (azul)"}
        value={livre.titulo}
        maxLength={enquete ? 140 : 120}
        placeholder={enquete ? "Ex.: Qual prova fazemos no próximo trimestre?" : conteudo ? "Ex.: Relembrando nossos combinados" : "Ex.: Diretoria"}
        onChange={(e) => onChange({ ...livre, titulo: e.target.value })}
      />
      <div className="flex flex-col gap-1.5">
        <div className="flex items-end justify-between gap-2">
          <label htmlFor={idTexto} className="text-sm font-medium text-text">
            {enquete ? (
              <>
                Opções <span className="font-normal text-text-muted">(uma por linha, de 2 a 6)</span>
              </>
            ) : (
              <>
                {conteudo ? "Itens (um por linha)" : "Texto abaixo do título"} <span className="font-normal text-text-muted">(opcional)</span>
              </>
            )}
          </label>
          <button
            type="button"
            hidden={enquete}
            onClick={negrito}
            title="Negrito: selecione o trecho e toque aqui"
            className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-border text-text-light hover:border-border-strong hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Bold className="size-4" aria-hidden="true" />
            <span className="sr-only">Negrito</span>
          </button>
        </div>
        <textarea
          ref={campoTexto}
          id={idTexto}
          rows={conteudo || enquete ? 5 : 2}
          maxLength={1500}
          value={livre.texto}
          onChange={(e) => onChange({ ...livre, texto: e.target.value })}
          className="w-full resize-y rounded-[var(--radius)] border border-border bg-bg px-3 py-2 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
        {livre.texto.includes("**") ? <p className="text-xs text-text-muted">O que está entre ** aparece em negrito no slide.</p> : null}
      </div>
      {conteudo ? seletorDeFoto : null}
      {enquete ? (
        <p className="text-xs text-text-light">
          Na apresentação, toque em <span className="font-semibold">Abrir votação</span>: aparece um QR code e os atletas votam pelo app, com o resultado ao vivo no telão. Precisa da permissão Pesquisas.
        </p>
      ) : (
        <FormatacaoLivre livre={livre} temImagem={!!livre.imagemId} onChange={onChange} />
      )}
    </div>
  );
}

type OpcaoGaleria = { titulo: string; descricao: string; icone: typeof Type } & ({ livre: SlideLivre["layout"] } | { secao: TipoSecao; periodo?: "ano" } | { premio: true });

const GRUPOS_GALERIA: { titulo: string; opcoes: OpcaoGaleria[] }[] = [
  {
    titulo: "Escritos pelo comitê",
    opcoes: [
      { livre: "personalizado", titulo: "Personalizado", descricao: "Tela livre: textos, imagens e números do portal onde você quiser", icone: Shapes },
      { livre: "divisoria", titulo: "Divisória", descricao: "Título grande para abrir um assunto", icone: Type },
      { livre: "conteudo", titulo: "Conteúdo", descricao: "Lista de itens e uma imagem", icone: LayoutTemplate },
      { livre: "fala", titulo: "Com a palavra", descricao: "Chama quem vai falar: foto, nome e cargo", icone: Mic },
      { livre: "retrospectiva", titulo: "Retrospectiva", descricao: "Fotos de uma pasta do computador, com efeitos", icone: Images },
      { livre: "enquete", titulo: "Enquete", descricao: "Votação ao vivo pelo celular", icone: BarChart3 },
    ],
  },
  {
    titulo: "Números do portal",
    opcoes: [
      { secao: "resultados", periodo: "ano", titulo: "Resultados do ano", descricao: "Treinos, pontos e km do ano até agora", icone: TrendingUp },
      { secao: "destaques", periodo: "ano", titulo: "Destaques do ano", descricao: "Quem se destacou no ano até agora", icone: Sparkles },
      { premio: true, titulo: "Premiação com critérios", descricao: "Atleta do ano e outros prêmios, com os pesos que você define", icone: Trophy },
      { secao: "premiacao", periodo: "ano", titulo: "Premiação do ano", descricao: "Pódio e classificação do ano até agora", icone: Award },
      { secao: "destaques", titulo: "Mais destaques do período", descricao: "Outro slide com outras categorias", icone: Sparkles },
      { secao: "desafios", titulo: "Desafios", descricao: "Novidade para os atletas: como funcionam e os desafios que vêm aí, com os pontos", icone: Flag },
    ],
  },
];

/** Galeria para incluir slides: os escritos pelo comitê e os de números (inclusive do ano). */
export function GaleriaDeSlides({
  aberta,
  onFechar,
  onLivre,
  onSecao,
  onPremio,
}: {
  aberta: boolean;
  onFechar: () => void;
  onLivre: (layout: SlideLivre["layout"]) => void;
  onSecao: (tipo: TipoSecao, periodo?: "ano") => void;
  onPremio: () => void;
}) {
  return (
    <Modal open={aberta} onClose={onFechar} title="Adicionar slide" description="Ele entra antes do Obrigado. Para mudar de lugar, arraste pela alça à esquerda." size="lg" mobileSheet>
      <div className="flex flex-col gap-5">
        {GRUPOS_GALERIA.map((g) => (
          <section key={g.titulo} className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-text">{g.titulo}</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {g.opcoes.map((o) => {
                const Icone = o.icone;
                return (
                  <button
                    key={o.titulo}
                    type="button"
                    onClick={() => ("livre" in o ? onLivre(o.livre) : "premio" in o ? onPremio() : onSecao(o.secao, o.periodo))}
                    className="flex items-start gap-3 rounded-[var(--radius)] border border-border p-3 text-left transition-colors hover:border-primary/40 hover:bg-bg-inset/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-primary-subtle text-primary">
                      <Icone className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-text">{o.titulo}</span>
                      <span className="block text-xs text-text-light [text-wrap:pretty]">{o.descricao}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </Modal>
  );
}

/** Ações sobre o roteiro: incluir, duplicar, remover, mudar de lugar e editar um slide. */
export function useAcoesDoRoteiro(roteiro: Roteiro, onChange: (r: Partial<Roteiro>) => void, aoCriar?: (secaoId: string) => void) {
  const livres = new Map(roteiro.livres.map((l) => [l.id, l]));
  const premios = new Map((roteiro.premios ?? []).map((p) => [p.id, p]));

  /** Novos slides entram logo depois do selecionado (ou antes do "Obrigado"). */
  function inserir(secao: SecaoReuniao, extra: Partial<Roteiro> = {}, depoisDe?: string | null) {
    const secoes = [...roteiro.secoes];
    const i = depoisDe ? secoes.findIndex((s) => s.id === depoisDe) : -1;
    const fim = secoes.findIndex((s) => s.tipo === "obrigado");
    secoes.splice(i >= 0 ? i + 1 : fim >= 0 ? fim : secoes.length, 0, secao);
    onChange({ secoes, ...extra });
    aoCriar?.(secao.id);
  }

  return {
    livres,
    premios,
    adicionarLivre(layout: SlideLivre["layout"], depoisDe?: string | null) {
      const l = novoSlideLivre(layout);
      inserir({ id: l.id, tipo: "livre", ativo: true }, { livres: [...roteiro.livres, l] }, depoisDe);
    },
    adicionarPremio(depoisDe?: string | null) {
      const p = novoPremio();
      inserir({ id: p.id, tipo: "premio", ativo: true }, { premios: [...(roteiro.premios ?? []), p] }, depoisDe);
    },
    adicionarSecao(tipo: TipoSecao, periodo?: "ano", depoisDe?: string | null) {
      // Um segundo slide de destaques do mesmo período começa com as categorias que o primeiro não mostra.
      const jaTem = tipo === "destaques" && roteiro.secoes.some((x) => x.tipo === "destaques" && (x.periodo ?? "reuniao") === (periodo ?? "reuniao"));
      const destaques = jaTem ? CATEGORIAS_DESTAQUE.filter((c) => !c.padrao).map((c) => c.id) : undefined;
      inserir({ id: `s-${Math.random().toString(36).slice(2, 9)}`, tipo, ativo: true, ...(periodo ? { periodo } : {}), ...(destaques ? { destaques } : {}) }, {}, depoisDe);
    },
    /** Só slides escritos e prêmios se duplicam; a cópia entra logo abaixo. */
    podeDuplicar: (id: string) => livres.has(id) || premios.has(id),
    duplicar(id: string) {
      const i = roteiro.secoes.findIndex((s) => s.id === id);
      if (i < 0) return;
      const premio = premios.get(id);
      const original = livres.get(id);
      const secoes = [...roteiro.secoes];
      if (premio) {
        const copia: PremioPersonalizado = { ...premio, id: novoPremio().id, titulo: `${premio.titulo} (cópia)`.slice(0, 60) };
        secoes.splice(i + 1, 0, { id: copia.id, tipo: "premio", ativo: true });
        onChange({ secoes, premios: [...(roteiro.premios ?? []), copia] });
        aoCriar?.(copia.id);
      } else if (original) {
        const copia: SlideLivre = { ...original, id: novoSlideLivre(original.layout).id };
        secoes.splice(i + 1, 0, { id: copia.id, tipo: "livre", ativo: true });
        onChange({ secoes, livres: [...roteiro.livres, copia] });
        aoCriar?.(copia.id);
      }
    },
    /** Slides escritos, prêmios e números repetidos saem; os automáticos únicos só se escondem. */
    podeRemover(id: string) {
      const s = roteiro.secoes.find((x) => x.id === id);
      if (!s) return false;
      return s.tipo === "livre" || s.tipo === "premio" || roteiro.secoes.filter((x) => x.tipo === s.tipo).length > 1;
    },
    remover(id: string) {
      onChange({ secoes: roteiro.secoes.filter((s) => s.id !== id), livres: roteiro.livres.filter((l) => l.id !== id), premios: (roteiro.premios ?? []).filter((p) => p.id !== id) });
    },
    mostrar(id: string, ativo: boolean) {
      onChange({ secoes: roteiro.secoes.map((s) => (s.id === id ? { ...s, ativo } : s)) });
    },
    mover(de: number, para: number) {
      if (de === para || de < 0 || para < 0) return;
      onChange({ secoes: arrayMove(roteiro.secoes, de, para) });
    },
  };
}

/** Camada livre do slide aberto (slides prontos): elementos por cima e partes escondidas. */
export interface CamadaNoEditor {
  chave: string;
  valor: CamadaDoSlide;
  onChange: (c: CamadaDoSlide) => void;
  escondendo: boolean;
  onEscondendo: (v: boolean) => void;
}

/** O painel do slide escolhido e, nos slides prontos, os elementos que dá para pôr por cima. */
export function EditorDoSlide(props: Parameters<typeof EditorDoSlideBase>[0] & { camada?: CamadaNoEditor }) {
  const { camada, ...resto } = props;
  if (!camada) return <EditorDoSlideBase {...resto} />;
  const ocultos = camada.valor.ocultos ?? [];
  return (
    <div className="flex flex-col gap-6">
      <EditorDoSlideBase {...resto} />
      <section className="flex flex-col gap-4 border-t border-border pt-5" aria-label="Personalizar este slide">
        <div>
          <h3 className="text-sm font-bold text-text">Personalizar este slide</h3>
          <p className="text-xs text-text-light [text-wrap:pretty]">Ponha textos, imagens, listas e blocos do portal por cima, ou esconda partes. O resto do slide continua se atualizando sozinho.</p>
        </div>
        <PainelPersonalizado
          livre={{ id: camada.chave, elementos: camada.valor.elementos, ordemEntrada: camada.valor.ordemEntrada }}
          atletas={props.personalizado?.atletas ?? null}
          selecionado={props.personalizado?.selecionado ?? null}
          onSelecionar={props.personalizado?.onSelecionar ?? (() => undefined)}
          onChange={(l) => camada.onChange({ ...camada.valor, elementos: l.elementos ?? [], ordemEntrada: l.ordemEntrada })}
          camada={
            <section className="flex flex-col gap-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wide text-text-muted">Partes do slide</h3>
              <Button type="button" size="sm" variant={camada.escondendo ? "primary" : "secondary"} onClick={() => camada.onEscondendo(!camada.escondendo)} className="self-start">
                {camada.escondendo ? <Check className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}
                {camada.escondendo ? "Pronto" : "Esconder partes"}
              </Button>
              <p className="text-xs text-text-light [text-wrap:pretty]">
                {camada.escondendo
                  ? "Passe o mouse no slide e clique no que quer esconder. As partes escondidas ficam apagadas aqui; clique de novo para mostrar."
                  : ocultos.length
                    ? `${ocultos.length === 1 ? "1 parte escondida" : `${ocultos.length} partes escondidas`}.`
                    : "Título, rodapé, um bloco de números… some só deste slide."}
              </p>
              {ocultos.length > 0 && !camada.escondendo ? (
                <button type="button" onClick={() => camada.onChange({ ...camada.valor, ocultos: [] })} className="self-start text-xs font-semibold text-primary hover:underline">
                  Mostrar tudo de novo
                </button>
              ) : null}
            </section>
          }
        />
      </section>
    </div>
  );
}

/** Os campos do slide escolhido: escrito pelo comitê, prêmio ou slide de números. */
function EditorDoSlideBase({
  secao,
  roteiro,
  imagens,
  resultados,
  onChange,
  personalizado,
}: {
  secao: SecaoReuniao;
  roteiro: Roteiro;
  imagens: Record<string, string>;
  resultados?: Record<string, ResultadoPremio>;
  onChange: (r: Partial<Roteiro>) => void;
  /** Slide personalizado: atletas para escolher e o elemento selecionado no slide. */
  personalizado?: { atletas: AtletaDoc[] | null; selecionado: string | null; onSelecionar: (id: string | null) => void };
}) {
  const livre = secao.tipo === "livre" ? roteiro.livres.find((l) => l.id === secao.id) : undefined;
  const premio = secao.tipo === "premio" ? roteiro.premios?.find((p) => p.id === secao.id) : undefined;
  const tempo = <TempoPlanejado minutos={roteiro.tempos?.[secao.id]} onChange={(m) => onChange({ tempos: tempoNovo(roteiro.tempos, secao.id, m) })} />;
  if (livre?.layout === "personalizado") {
    return (
      <div className="flex flex-col gap-5">
        <PainelPersonalizado
          livre={livre}
          atletas={personalizado?.atletas ?? null}
          selecionado={personalizado?.selecionado ?? null}
          onSelecionar={personalizado?.onSelecionar ?? (() => undefined)}
          onChange={(l) => onChange({ livres: roteiro.livres.map((x) => (x.id === l.id ? { ...x, ...l } : x)) })}
        />
        {tempo}
      </div>
    );
  }
  if (livre) {
    return (
      <div className="flex flex-col gap-4">
        <EditorLivre livre={livre} imagem={livre.imagemId ? imagens[livre.imagemId] : undefined} onChange={(l) => onChange({ livres: roteiro.livres.map((x) => (x.id === l.id ? l : x)) })} />
        {tempo}
      </div>
    );
  }
  if (premio) {
    return (
      <div className="flex flex-col gap-4">
        <EditorPremio premio={premio} resultado={resultados?.[premio.id]} onChange={(p) => onChange({ premios: (roteiro.premios ?? []).map((x) => (x.id === p.id ? p : x)) })} />
        <CamposDeTextoDoSlide campos={camposDeTexto("premio", "classico")} roteiro={roteiro} onChange={onChange} />
        {tempo}
      </div>
    );
  }
  return <EditorSecao secao={secao} roteiro={roteiro} onChange={onChange} />;
}
