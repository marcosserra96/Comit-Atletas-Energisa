"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Presentation } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { useToast } from "@/components/ui/Toast";
import { apiAutenticada } from "@/lib/apiCliente";
import { cn } from "@/lib/cn";
import type { ReuniaoResultadosDoc } from "@/lib/reuniaoResultados";

/**
 * Leva a análise montada para uma apresentação: vira um slide personalizado
 * (título + análise), que lá dá para mover, redimensionar e animar. Os números
 * se atualizam sozinhos no dia da reunião.
 */
export function LevarParaApresentacao({ aberto, consulta, nomeSugerido, onClose }: { aberto: boolean; consulta: string; nomeSugerido: string; onClose: () => void }) {
  const { show } = useToast();
  const [reunioes, setReunioes] = useState<ReuniaoResultadosDoc[] | null>(null);
  const [erro, setErro] = useState(false);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [nome, setNome] = useState(nomeSugerido);
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState<{ reuniaoId: string; slideId: string; titulo: string } | null>(null);

  useEffect(() => {
    if (!aberto) return;
    let ativo = true;
    apiAutenticada<{ reunioes: ReuniaoResultadosDoc[] }>("/api/reunioes-resultados")
      .then((r) => {
        if (!ativo) return;
        setReunioes(r.reunioes);
        setEscolhida((atual) => atual ?? r.reunioes[0]?.id ?? null);
      })
      .catch(() => ativo && setErro(true));
    return () => {
      ativo = false;
    };
  }, [aberto]);

  async function levar() {
    if (!escolhida) return;
    setEnviando(true);
    try {
      const r = await apiAutenticada<{ slideId: string }>("/api/reunioes-resultados/analise", { method: "POST", body: JSON.stringify({ reuniaoId: escolhida, consulta, nome }) });
      setPronto({ reuniaoId: escolhida, slideId: r.slideId, titulo: reunioes?.find((x) => x.id === escolhida)?.titulo || "a apresentação" });
    } catch (e) {
      show("error", e instanceof Error ? e.message : "Não foi possível levar a análise agora.");
    } finally {
      setEnviando(false);
    }
  }

  const fechar = () => {
    setPronto(null);
    onClose();
  };

  return (
    <Modal
      open={aberto}
      onClose={fechar}
      size="md"
      title={pronto ? "Slide criado" : "Levar para a apresentação"}
      description={pronto ? undefined : "Vira um slide personalizado: lá dá para mover, mudar o tamanho, trocar o visual e animar. Os números se atualizam no dia da reunião."}
      footer={
        pronto ? (
          <>
            <Button variant="ghost" onClick={fechar}>
              Fechar
            </Button>
            <Link
              href={`/gestao/reuniao?id=${encodeURIComponent(pronto.reuniaoId)}&slide=${encodeURIComponent(pronto.slideId)}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius)] bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
            >
              Abrir o slide
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={fechar}>
              Cancelar
            </Button>
            <Button onClick={() => void levar()} loading={enviando} disabled={!escolhida}>
              Criar o slide
            </Button>
          </>
        )
      }
    >
      {pronto ? (
        <p className="flex items-start gap-2 text-sm text-text">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          <span>
            A análise entrou em <strong className="font-semibold">{pronto.titulo}</strong>, antes do encerramento.
          </span>
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <TextField label="Título do slide" value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} />
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-semibold text-text">Em qual apresentação</p>
            {erro ? (
              <p className="text-sm text-danger">Não foi possível carregar as apresentações.</p>
            ) : reunioes === null ? (
              <p className="text-sm text-text-light">Carregando…</p>
            ) : reunioes.length === 0 ? (
              <p className="text-sm text-text-light">Nenhuma apresentação ainda. Crie uma em Reunião de resultados.</p>
            ) : (
              <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto" role="radiogroup" aria-label="Apresentação">
                {reunioes.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={escolhida === r.id}
                      onClick={() => setEscolhida(r.id ?? null)}
                      className={cn(
                        "flex min-h-12 w-full items-center gap-3 rounded-[var(--radius)] border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        escolhida === r.id ? "border-primary bg-primary-subtle" : "border-border hover:border-border-strong",
                      )}
                    >
                      <Presentation className={cn("size-5 shrink-0", escolhida === r.id ? "text-primary" : "text-text-muted")} aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-text">{r.titulo || r.periodo?.nome || "Apresentação"}</span>
                        <span className="block truncate text-xs text-text-light">
                          {r.periodo?.nome}
                          {r.atualizadoPorNome ? ` · editada por ${r.atualizadoPorNome}` : ""}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
