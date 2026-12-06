"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, ScanText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { EditorDeTabela } from "@/components/reuniao/EditorDeTabela";
import { lerTabelaDoPrint } from "@/lib/reuniaoCliente";
import { chaveLogoEvento } from "@/lib/reuniaoResultados";
import { recortarLogo } from "@/lib/recortarLogo";
import { eventoPeloNome, type DadosDaTabela } from "@/lib/tabelaNoSlide";
import { plural } from "@/lib/format";

type Estado =
  | { etapa: "lendo" }
  | { etapa: "erro"; mensagem: string }
  | { etapa: "revisar"; dados: DadosDaTabela; ladoALado: boolean; daAgenda: number; recortadas: number; temporarias: Record<string, string> };

const PREFIXO_TEMPORARIO = "tmp-print-";

/**
 * Print colado → tabela editável: a IA lê a imagem, as logos vêm da Agenda
 * (pelo nome do evento) ou são recortadas do próprio print, e tudo passa
 * pela revisão antes de entrar no slide.
 */
export function TabelaDoPrint({
  imagem,
  eventos,
  imagens,
  enviarDataUrl,
  enviarArquivo,
  onAplicar,
  onCancelar,
}: {
  imagem: string;
  /** Eventos da Agenda com logo (as logos já estão em `imagens`, pela chave do evento). */
  eventos: readonly { id: string; titulo: string }[];
  imagens: Record<string, string>;
  /** Envia uma logo recortada (data URL) e devolve o id dela. */
  enviarDataUrl: (dataUrl: string) => Promise<string>;
  enviarArquivo: (arquivo: File) => Promise<string>;
  onAplicar: (dados: DadosDaTabela, ladoALado: boolean) => void;
  onCancelar: () => void;
}) {
  const [estado, setEstado] = useState<Estado>({ etapa: "lendo" });
  const [aplicando, setAplicando] = useState(false);
  const eventosRef = useRef(eventos);
  const imagensRef = useRef(imagens);

  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const lida = await lerTabelaDoPrint(imagem);
        const dados = lida.dados;
        let daAgenda = 0;
        let recortadas = 0;
        // Logos recortadas ficam só aqui até aplicar (cancelar não deixa nada guardado).
        const temporarias: Record<string, string> = {};
        const comLogo = eventosRef.current.filter((e) => imagensRef.current[chaveLogoEvento(e.id)]);
        for (const [gi, g] of dados.grupos.entries()) {
          for (const [li, linha] of g.linhas.entries()) {
            for (const [ci, cel] of linha.entries()) {
              if (dados.colunas[ci]?.tipo !== "imagem") continue;
              const evento = cel.t ? eventoPeloNome(cel.t, comLogo) : null;
              if (evento) {
                cel.img = chaveLogoEvento(evento.id);
                daAgenda++;
                continue;
              }
              const caixa = lida.logos.find((x) => x.g === gi && x.l === li && x.c === ci)?.caixa;
              if (!caixa) continue;
              const recorte = await recortarLogo(imagem, caixa).catch(() => null);
              if (!recorte) continue;
              const id = `${PREFIXO_TEMPORARIO}${gi}-${li}-${ci}`;
              temporarias[id] = recorte;
              cel.img = id;
              recortadas++;
            }
          }
        }
        if (vivo) setEstado({ etapa: "revisar", dados, ladoALado: lida.ladoALado, daAgenda, recortadas, temporarias });
      } catch (e) {
        if (vivo) setEstado({ etapa: "erro", mensagem: e instanceof Error ? e.message : "Não foi possível ler a imagem." });
      }
    })();
    return () => {
      vivo = false;
    };
  }, [imagem]);

  async function aplicar(dados: DadosDaTabela, ladoALado: boolean, temporarias: Record<string, string>) {
    setAplicando(true);
    try {
      // As logos recortadas vão para as imagens da reunião só agora.
      const enviados = new Map<string, string>();
      for (const g of dados.grupos)
        for (const l of g.linhas)
          for (const c of l) {
            if (!c.img?.startsWith(PREFIXO_TEMPORARIO)) continue;
            const url = temporarias[c.img];
            if (!url) {
              delete c.img;
              continue;
            }
            if (!enviados.has(c.img)) enviados.set(c.img, await enviarDataUrl(url));
            c.img = enviados.get(c.img);
          }
      onAplicar(dados, ladoALado);
    } catch (e) {
      setEstado({ etapa: "erro", mensagem: e instanceof Error ? e.message : "Não foi possível guardar as logos." });
    } finally {
      setAplicando(false);
    }
  }

  if (estado.etapa === "lendo")
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <span className="relative flex size-14 items-center justify-center rounded-full bg-primary-subtle text-primary">
          <ScanText className="size-6" aria-hidden="true" />
          <Loader2 className="absolute inset-0 size-14 animate-spin text-primary/40" aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-text" role="status">
            Lendo a tabela da imagem…
          </p>
          <p className="text-sm text-text-light">Costuma levar de 10 a 20 segundos.</p>
        </div>
        <p className="inline-flex max-w-md items-start gap-1.5 text-left text-xs text-text-light">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          A imagem vai para a IA só para esta leitura. Nada entra no slide antes de você conferir.
        </p>
        <Button variant="secondary" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    );
  if (estado.etapa === "erro")
    return (
      <div className="flex flex-col gap-4">
        <InlineAlert tone="warning">{estado.mensagem}</InlineAlert>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onCancelar}>
            Fechar
          </Button>
        </div>
      </div>
    );
  const logos = [estado.daAgenda ? `${plural(estado.daAgenda, "logo")} da Agenda` : null, estado.recortadas ? `${plural(estado.recortadas, "logo")} ${estado.recortadas === 1 ? "recortada" : "recortadas"} da imagem` : null].filter(Boolean).join(" e ");
  return (
    <div className="flex flex-col gap-3">
      <EditorDeTabela
        inicial={estado.dados}
        imagens={{ ...imagens, ...estado.temporarias }}
        enviarImagem={enviarArquivo}
        aviso={
          <InlineAlert tone="info">
            <span className="flex flex-col gap-1">
              <span className="font-semibold">Confira antes de usar: a IA pode errar uma letra ou um número.</span>
              <span>
                {logos ? `${logos.charAt(0).toUpperCase()}${logos.slice(1)}. ` : ""}Troque o que precisar aqui; depois, a tabela continua editável no slide.
              </span>
            </span>
          </InlineAlert>
        }
        rotuloAplicar={aplicando ? "Guardando…" : "Trocar a imagem pela tabela"}
        onAplicar={(d) => void aplicar(d, estado.ladoALado, estado.temporarias)}
        onCancelar={onCancelar}
      />
    </div>
  );
}
