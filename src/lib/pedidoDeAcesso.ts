import type { Modalidade } from "@/lib/types";

/*
 * O que a tela de login envia junto com o pedido. Dois caminhos:
 * - "acesso": já é atleta do programa e quer o login;
 * - "fila": ainda não é do programa e quer entrar na fila de espera.
 * As regras do Firestore conferem os mesmos limites daqui.
 */

export const LIMITE_TEXTO_DO_PEDIDO = 80;

export interface DadosDaFila {
  modalidade: Modalidade;
  empresa: string;
  localidade: string;
  telefone: string;
}

export type ExtrasDoPedido = { tipo: "fila" } & DadosDaFila;

/** Só os dígitos; aceita +55 na frente. */
export function digitosDoTelefone(texto: string) {
  const d = texto.replace(/\D/g, "");
  return d.length > 11 && d.startsWith("55") ? d.slice(2) : d;
}

/** (65) 99999-9999 enquanto digita; fixo com 10 dígitos vira (65) 3333-4444. */
export function formatarTelefone(texto: string) {
  const d = digitosDoTelefone(texto).slice(0, 11);
  if (d.length <= 2) return d ? `(${d}` : "";
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  if (resto.length <= 4) return `(${ddd}) ${resto}`;
  const corte = d.length === 11 ? 5 : 4;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

export function telefoneValido(texto: string) {
  const d = digitosDoTelefone(texto);
  return (d.length === 10 || d.length === 11) && Number(d.slice(0, 2)) >= 11;
}

export interface ErrosDaFila {
  modalidade?: string;
  empresa?: string;
  localidade?: string;
  telefone?: string;
}

/** Confere o formulário da fila antes de criar a conta (nada de conta criada com pedido incompleto). */
export function validarDadosDaFila(dados: Partial<DadosDaFila>): ErrosDaFila {
  const erros: ErrosDaFila = {};
  if (dados.modalidade !== "corrida" && dados.modalidade !== "bicicleta") erros.modalidade = "Escolha a modalidade.";
  if (!dados.empresa?.trim()) erros.empresa = "Informe a empresa.";
  if (!dados.localidade?.trim()) erros.localidade = "Informe a cidade.";
  if (!telefoneValido(dados.telefone ?? "")) erros.telefone = "Informe o telefone com DDD.";
  return erros;
}

const limpo = (texto: string) => texto.trim().replace(/\s+/g, " ").slice(0, LIMITE_TEXTO_DO_PEDIDO);

/** Campos extras gravados no pedido (já limpos). */
export function extrasDaFila(dados: DadosDaFila): ExtrasDoPedido {
  return {
    tipo: "fila",
    modalidade: dados.modalidade,
    empresa: limpo(dados.empresa),
    localidade: limpo(dados.localidade),
    telefone: formatarTelefone(dados.telefone),
  };
}

/*
 * Ao criar a conta, o Firebase avisa a sessão na hora, e ela também tenta
 * abrir o pedido. Quem chegar primeiro grava; por isso a tela deixa aqui o
 * nome (por e-mail) antes de criar a conta. Os dados da fila vão depois, pela
 * rota /api/acesso/fila, que valida no servidor.
 */
const preparados = new Map<string, string>();

export function prepararPedido(email: string, nome: string) {
  preparados.set(email.trim().toLowerCase(), nome);
}

export function pedidoPreparado(email: string) {
  const nome = preparados.get(email.trim().toLowerCase());
  return nome ? { nome } : undefined;
}

/** Lê o corpo enviado à rota (o servidor não confia na tela). */
export function lerDadosDaFila(corpo: unknown): DadosDaFila | null {
  if (!corpo || typeof corpo !== "object") return null;
  const c = corpo as Record<string, unknown>;
  const dados = {
    modalidade: c.modalidade as Modalidade,
    empresa: typeof c.empresa === "string" ? c.empresa : "",
    localidade: typeof c.localidade === "string" ? c.localidade : "",
    telefone: typeof c.telefone === "string" ? c.telefone : "",
  };
  return Object.keys(validarDadosDaFila(dados)).length ? null : dados;
}
