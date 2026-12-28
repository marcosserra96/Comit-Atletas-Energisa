"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, EyeOff, Film, FolderOpen, Images, Music, Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { GRADE_EDITOR } from "@/components/reuniao/estiloEditor";
import { useNumerosDaRetro } from "@/components/reuniao/numerosDaRetro";
import { ExportarVideoRetro } from "@/components/reuniao/ExportarVideoRetro";
import { duracaoLegivel, montarCenas, ordenarItens, tituloDoCapitulo, type ItemRetro, type OrganizacaoRetro } from "@/lib/retrospectiva";
import { carregarPasta, definirMusica, limparFotos, marcarItem, tirarMusica, useRetrospectiva } from "@/lib/retrospectivaFotos";
import { LIMITES_RETRO, opcoesDaRetrospectiva, organizacaoDaRetrospectiva, type SlideLivre } from "@/lib/reuniaoResultados";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Switch } from "@/components/ui/Switch";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";

const ACEITA = "image/*,video/mp4,video/webm,video/quicktime,audio/*,.heic,.heif,.mov";

function Opcao({ titulo, dica, ativo, onChange, disabled }: { titulo: string; dica: string; ativo: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className={cn("flex items-start gap-3", disabled && "opacity-50")}>
      <Switch ativo={ativo} onChange={onChange} rotulo={titulo} disabled={disabled} className="mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-sm font-medium text-text">{titulo}</p>
        <p className="text-xs text-text-light [text-wrap:pretty]">{dica}</p>
      </div>
    </div>
  );
}

/**
 * Organizar a retrospectiva: a ordem dos eventos (subpastas), o título e uma
 * frase de cada um, e por foto: tirar, dar estrela e escrever uma frase.
 * A organização fica salva na reunião; as fotos, só neste computador.
 */
function OrganizarFotos({ livre, onChange, itens, aberto, onFechar }: { livre: SlideLivre; onChange: (l: SlideLivre) => void; itens: ItemRetro[]; aberto: boolean; onFechar: () => void }) {
  const org = organizacaoDaRetrospectiva(livre);
  const grupos = useMemo(() => {
    const m = new Map<string, ItemRetro[]>();
    for (const i of ordenarItens(itens, org.capitulos?.map((c) => c.nome))) m.set(i.capitulo, [...(m.get(i.capitulo) ?? []), i]);
    return [...m.entries()];
  }, [itens, org.capitulos]);
  const eventos = grupos.map(([nome]) => nome).filter(Boolean);
  const ocultas = itens.filter((i) => i.oculta).length;
  const comFrase = itens.filter((i) => org.frases?.[i.id]?.trim()).length;
  const salvar = (novo: Partial<OrganizacaoRetro>) => onChange({ ...livre, retro: { ...livre.retro, ...org, ...novo } });
  const dadosDo = (nome: string) => org.capitulos?.find((c) => c.nome === nome) ?? { nome };
  // A lista de eventos guarda a ordem atual inteira (com os textos de cada um).
  const salvarEventos = (ordem: string[], mudanca?: { nome: string; campo: "titulo" | "texto"; valor: string }) =>
    salvar({ capitulos: ordem.map((n) => ({ ...dadosDo(n), ...(mudanca?.nome === n ? { [mudanca.campo]: mudanca.valor } : {}) })) });
  const mover = (nome: string, d: -1 | 1) => {
    const i = eventos.indexOf(nome);
    const j = i + d;
    if (j < 0 || j >= eventos.length) return;
    const ordem = [...eventos];
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
    salvarEventos(ordem);
  };
  const mudarFrase = (id: string, valor: string) => {
    const frases = { ...org.frases };
    if (valor.trim()) frases[id] = valor.slice(0, LIMITES_RETRO.frase);
    else delete frases[id];
    salvar({ frases });
  };

  return (
    <Modal
      open={aberto}
      onClose={onFechar}
      title="Organizar a retrospectiva"
      description="Mude a ordem dos eventos, dê um título e uma frase para cada um e escreva frases nas fotos. Tocar na foto tira ou põe de volta; a estrela deixa mais tempo na tela."
      size="xl"
      mobileSheet
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-sm text-text-secondary">
            {itens.length - ocultas} de {itens.length} entram{comFrase ? ` · ${comFrase} com frase` : ""}
          </span>
          <Button onClick={onFechar}>Pronto</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {grupos.map(([capitulo, lista]) => {
          const k = eventos.indexOf(capitulo);
          const dados = dadosDo(capitulo);
          return (
            <section key={capitulo || "_"} className="flex flex-col gap-3 rounded-[var(--radius)] border border-border p-3">
              {capitulo ? (
                <div className="flex items-start gap-2">
                  <div className="flex shrink-0 flex-col pt-6">
                    <button type="button" onClick={() => mover(capitulo, -1)} disabled={k <= 0} aria-label={`Subir o evento ${dados.titulo || tituloDoCapitulo(capitulo)}`} className="flex size-8 items-center justify-center rounded text-text-light hover:bg-bg-inset hover:text-text disabled:opacity-30">
                      <ChevronUp className="size-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => mover(capitulo, 1)} disabled={k >= eventos.length - 1} aria-label={`Descer o evento ${dados.titulo || tituloDoCapitulo(capitulo)}`} className="flex size-8 items-center justify-center rounded text-text-light hover:bg-bg-inset hover:text-text disabled:opacity-30">
                      <ChevronDown className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                    <TextField label={`Evento ${k + 1}`} value={dados.titulo ?? ""} placeholder={tituloDoCapitulo(capitulo)} maxLength={LIMITES_RETRO.titulo} onChange={(e) => salvarEventos(eventos, { nome: capitulo, campo: "titulo", valor: e.target.value })} />
                    <TextField label="Frase do evento (opcional)" value={dados.texto ?? ""} placeholder="Ex.: 120 km juntos debaixo de chuva" maxLength={LIMITES_RETRO.texto} onChange={(e) => salvarEventos(eventos, { nome: capitulo, campo: "texto", valor: e.target.value })} />
                  </div>
                </div>
              ) : grupos.length > 1 ? (
                <h3 className="text-sm font-bold text-text">Fotos soltas na pasta (abrem a retrospectiva)</h3>
              ) : null}
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {lista.map((i) => (
                  <li key={i.id} className="flex flex-col gap-1.5">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => marcarItem(livre.id, i.id, "oculta")}
                        aria-pressed={!i.oculta}
                        aria-label={`${i.oculta ? "Pôr de volta" : "Tirar"} ${i.nome}`}
                        className={cn(
                          "relative block aspect-[4/3] w-full overflow-hidden rounded-[var(--radius-sm)] bg-bg-inset focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                          i.oculta && "opacity-35 grayscale",
                        )}
                      >
                        {i.tipo === "video" ? (
                          <video src={i.url} muted preload="metadata" className="size-full object-cover" />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={i.url} alt="" loading="lazy" className="size-full object-cover" />
                        )}
                        {i.tipo === "video" ? <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">vídeo</span> : null}
                        {i.oculta ? (
                          <span className="absolute inset-0 flex items-center justify-center">
                            <EyeOff className="size-6 text-text" aria-hidden="true" />
                          </span>
                        ) : null}
                      </button>
                      {!i.oculta ? (
                        <button
                          type="button"
                          onClick={() => marcarItem(livre.id, i.id, "favorita")}
                          aria-pressed={!!i.favorita}
                          aria-label={`${i.favorita ? "Tirar a estrela de" : "Dar estrela para"} ${i.nome}`}
                          className={cn(
                            "absolute right-1 top-1 flex size-8 items-center justify-center rounded-full backdrop-blur-sm",
                            i.favorita ? "bg-[var(--color-ranking-gold)] text-white" : "bg-black/35 text-white hover:bg-black/55",
                          )}
                        >
                          <Star className={cn("size-4", i.favorita && "fill-current")} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                    {!i.oculta ? (
                      <input
                        type="text"
                        value={org.frases?.[i.id] ?? ""}
                        onChange={(e) => mudarFrase(i.id, e.target.value)}
                        maxLength={LIMITES_RETRO.frase}
                        placeholder="Frase na foto (opcional)"
                        aria-label={`Frase na foto ${i.nome}`}
                        className="h-9 w-full rounded-[var(--radius-sm)] border border-border bg-bg px-2.5 text-sm text-text outline-none placeholder:text-text-muted focus:border-primary focus:ring-2 focus:ring-primary/15"
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Modal>
  );
}

/** Retrospectiva: textos, tempo, música e opções; a pasta fica guardada neste computador. */
export function EditorRetrospectiva({ livre, onChange }: { livre: SlideLivre; onChange: (l: SlideLivre) => void }) {
  const { itens, musica, preparando, ignorados } = useRetrospectiva(livre.id);
  const pasta = useRef<HTMLInputElement>(null);
  const entradaMusica = useRef<HTMLInputElement>(null);
  const [revisar, setRevisar] = useState(false);
  const [exportar, setExportar] = useState(false);
  const { show } = useToast();
  const opcoes = opcoesDaRetrospectiva(livre);
  const mudar = (campos: Partial<typeof opcoes>) => {
    const novo = { ...opcoes, ...campos };
    onChange({ ...livre, segundos: novo.segundos, retro: { ...livre.retro, repetir: novo.repetir, embaralhar: novo.embaralhar, legendas: novo.legendas, ajustarMusica: novo.ajustarMusica, montagens: novo.montagens, numeros: novo.numeros } });
  };
  const organizacao = useMemo(() => organizacaoDaRetrospectiva(livre), [livre]);
  const numeros = useNumerosDaRetro(livre.id);
  const { cenas, total } = useMemo(() => montarCenas(itens, opcoes, musica?.duracao, organizacao, numeros), [itens, opcoes, musica?.duracao, organizacao, numeros]);
  const cenaDeNumeros = cenas.find((c) => c.tipo === "numeros");
  const entram = itens.filter((i) => !i.oculta);
  const videos = entram.filter((i) => i.tipo === "video").length;
  const capitulos = cenas.filter((c) => c.tipo === "capitulo").length;
  const resumo = [
    `${entram.length - videos} ${entram.length - videos === 1 ? "foto" : "fotos"}`,
    videos ? `${videos} ${videos === 1 ? "vídeo" : "vídeos"}` : "",
    capitulos ? `${capitulos} capítulos` : "",
    `cerca de ${duracaoLegivel(total)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  async function receber(lista: FileList | null) {
    if (!lista?.length) return;
    const r = await carregarPasta(livre.id, lista);
    if (!r) return;
    const partes = [r.aceitas ? `${r.aceitas} fotos e vídeos prontos` : "Nenhuma foto ou vídeo que o navegador abra nessa pasta", r.musica ? "a música da pasta vai tocar junto" : "", r.ignoradas ? `${r.ignoradas} arquivos ignorados` : ""];
    show(r.aceitas ? "success" : "info", `${partes.filter(Boolean).join("; ")}.`);
  }

  return (
    <div className={GRADE_EDITOR}>
      <TextField label="Título" value={livre.titulo} maxLength={60} placeholder="Ex.: Retrospectiva 2026" onChange={(e) => onChange({ ...livre, titulo: e.target.value })} />
      <TextField label="Subtítulo" value={livre.texto} maxLength={80} placeholder="Ex.: Os momentos do nosso time" onChange={(e) => onChange({ ...livre, texto: e.target.value })} />

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-text">Tempo de cada foto</span>
        <SegmentedControl
          value={String(opcoes.segundos)}
          onChange={(v) => mudar({ segundos: Number(v) })}
          className="w-full [&>button]:flex-1"
          options={["3", "4", "5", "7", "10"].map((v) => ({ value: v, label: `${v} s` }))}
        />
        {opcoes.ajustarMusica && musica ? <p className="text-xs text-text-light">Com a música, o tempo das fotos se ajusta para acabar junto com ela.</p> : null}
      </div>

      <div className="flex flex-col gap-3">
        <Opcao
          titulo="Montagens com várias fotos"
          dica="De vez em quando, fotos caindo na mesa, grade em onda, tira de filme, trio, diagonal, pilha e faixas. Desligado, uma (ou duas em pé) por vez."
          ativo={opcoes.montagens}
          onChange={(v) => mudar({ montagens: v })}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text">Cena “em números”</span>
          <SegmentedControl
            value={opcoes.numeros}
            onChange={(v) => mudar({ numeros: v as typeof opcoes.numeros })}
            className="w-full [&>button]:flex-1"
            options={[
              { value: "ano", label: "Do ano" },
              { value: "reuniao", label: "Da reunião" },
              { value: "nao", label: "Sem" },
            ]}
          />
          <p className="text-xs text-text-light [text-wrap:pretty]">
            {opcoes.numeros === "nao"
              ? "Sem a cena de números antes do encerramento."
              : cenaDeNumeros && cenaDeNumeros.tipo === "numeros"
                ? `Antes do encerramento: ${cenaDeNumeros.numeros.map((n) => `${n.valor.toLocaleString("pt-BR")} ${n.rotulo}`).join(", ")}.`
                : "Antes do encerramento, os totais contando na tela: treinos, km, atletas, eventos e momentos."}
          </p>
        </div>
        <Opcao titulo="Legenda com o mês" dica="“Março 2026” aparece quando o mês das fotos muda." ativo={opcoes.legendas} onChange={(v) => mudar({ legendas: v })} />
        <Opcao titulo="Embaralhar a ordem" dica="Mistura as fotos dentro de cada capítulo (sem legenda do mês)." ativo={opcoes.embaralhar} onChange={(v) => mudar({ embaralhar: v })} />
        <Opcao
          titulo="Repetir sem parar"
          dica="Bom para deixar passando no intervalo. Desligado, termina num cartão de encerramento."
          ativo={opcoes.repetir}
          onChange={(v) => mudar({ repetir: v })}
        />
        <Opcao
          titulo="Ajustar o tempo à música"
          dica={musica ? `As fotos se ajustam para a retrospectiva durar o mesmo que a música (${duracaoLegivel(musica.duracao)}).` : "Escolha uma música para usar."}
          ativo={opcoes.ajustarMusica}
          onChange={(v) => mudar({ ajustarMusica: v })}
          disabled={!musica}
        />
      </div>

      <div className="flex flex-col gap-3 rounded-[var(--radius)] bg-bg-inset/60 p-3">
        <p className="text-sm text-text [text-wrap:pretty]">
          Fotos, vídeos e música <b>não são enviados ao portal</b>: ficam guardados só neste computador, mesmo recarregando a página. Escolha a pasta no computador em que vai apresentar. Cada subpasta vira um evento; a ordem, os títulos e as frases você ajusta em “Organizar fotos e eventos”.
        </p>
        <input ref={pasta} type="file" multiple accept={ACEITA} className="sr-only" aria-label="Escolher a pasta" onChange={(e) => void receber(e.target.files).finally(() => (e.target.value = ""))} {...({ webkitdirectory: "", directory: "" } as Record<string, string>)} />
        <input
          ref={entradaMusica}
          type="file"
          accept="audio/*"
          className="sr-only"
          aria-label="Escolher a música"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void definirMusica(livre.id, f).then((ok) => !ok && show("error", "O navegador não conseguiu abrir essa música. Use MP3 ou M4A."));
            e.target.value = "";
          }}
        />
        {preparando ? (
          <div className="flex flex-col gap-1.5" role="status">
            <span className="text-sm font-medium text-text">
              Preparando… {preparando.feitos} de {preparando.total}
            </span>
            <div className="h-2 overflow-hidden rounded-full bg-border">
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(preparando.feitos / Math.max(1, preparando.total)) * 100}%` }} />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => pasta.current?.click()}>
              <FolderOpen className="size-4" aria-hidden="true" />
              {itens.length ? "Trocar a pasta" : "Escolher a pasta agora"}
            </Button>
            {itens.length ? (
              <Button type="button" size="sm" variant="secondary" onClick={() => setRevisar(true)}>
                <Images className="size-4" aria-hidden="true" />
                Organizar fotos e eventos
              </Button>
            ) : null}
            {itens.length ? (
              <Button type="button" size="sm" variant="secondary" onClick={() => setExportar(true)}>
                <Film className="size-4" aria-hidden="true" />
                Baixar em vídeo
              </Button>
            ) : null}
          </div>
        )}
        {itens.length && !preparando ? (
          <p className="text-sm text-text-secondary">
            {resumo}
            {ignorados ? <span className="text-text-light"> · {ignorados} arquivos ignorados</span> : null}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <Music className="size-4 shrink-0 text-text-light" aria-hidden="true" />
          {musica ? (
            <>
              <span className="min-w-0 flex-1 truncate text-sm text-text">
                {musica.nome} <span className="text-text-light">· {duracaoLegivel(musica.duracao)}</span>
              </span>
              <button type="button" onClick={() => entradaMusica.current?.click()} className="min-h-9 text-xs font-semibold text-primary hover:underline">
                Trocar
              </button>
              <button type="button" onClick={() => tirarMusica(livre.id)} className="min-h-9 text-xs font-semibold text-text-light hover:text-danger">
                Tirar
              </button>
            </>
          ) : (
            <>
              <span className="min-w-0 flex-1 text-sm text-text-light">Sem música (uma música dentro da pasta entra sozinha)</span>
              <button type="button" onClick={() => entradaMusica.current?.click()} className="min-h-9 text-xs font-semibold text-primary hover:underline">
                Escolher música
              </button>
            </>
          )}
        </div>
        {itens.length || musica ? (
          <button type="button" onClick={() => limparFotos(livre.id)} className="self-start text-xs font-semibold text-text-light hover:text-danger">
            Tirar tudo
          </button>
        ) : null}
      </div>
      <p className="text-xs text-text-light">Ao vivo: espaço pausa e as setas trocam a foto. Para ir ao próximo slide, use o passador (Page Down) ou Enter.</p>
      <OrganizarFotos livre={livre} onChange={onChange} itens={itens} aberto={revisar} onFechar={() => setRevisar(false)} />
      {exportar ? (
        <ExportarVideoRetro aberto onFechar={() => setExportar(false)} titulo={livre.titulo} subtitulo={livre.texto} itens={itens} opcoes={opcoes} organizacao={organizacao} numeros={numeros} musica={musica} />
      ) : null}
    </div>
  );
}
