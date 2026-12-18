import type { AtletaDoc } from "@/lib/types";

/*
 * A "tabela" de atletas: corrigir cadastro como numa planilha. Cada célula é
 * texto enquanto a pessoa digita; aqui ficam o que cada coluna aceita, como o
 * texto vira o valor salvo e o que mudou de fato.
 */

export type CampoEditavel = "nome" | "email" | "empresa" | "localidade" | "dataNascimento" | "sexo" | "anoEntrada";

export interface ColunaDaPlanilha {
  campo: CampoEditavel;
  rotulo: string;
  /** Largura mínima da coluna, em rem. */
  largura: number;
  tipo: "texto" | "email" | "data" | "sexo" | "ano";
  dica?: string;
}

export const COLUNAS_DA_PLANILHA: ColunaDaPlanilha[] = [
  { campo: "nome", rotulo: "Nome", largura: 13, tipo: "texto" },
  { campo: "email", rotulo: "E-mail", largura: 13, tipo: "email" },
  { campo: "empresa", rotulo: "Empresa", largura: 11, tipo: "texto" },
  { campo: "localidade", rotulo: "Localidade", largura: 8.5, tipo: "texto" },
  { campo: "dataNascimento", rotulo: "Nascimento", largura: 7.5, tipo: "data", dica: "dd/mm/aaaa" },
  { campo: "sexo", rotulo: "Sexo", largura: 7.75, tipo: "sexo" },
  { campo: "anoEntrada", rotulo: "Entrada", largura: 4.75, tipo: "ano", dica: "aaaa" },
];

export type ValorDoCampo = string | number | null;
export type Leitura = { ok: true; valor: ValorDoCampo } | { ok: false; erro: string };

/** Texto digitado por atleta e campo (só o que a pessoa mexeu). */
export type Alteracoes = Record<string, Partial<Record<CampoEditavel, string>>>;

export const SEXO_TEXTO: Record<"M" | "F" | "Outro", string> = { M: "Masculino", F: "Feminino", Outro: "Não informado" };

function isoParaBr(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** O valor salvo de um campo, como aparece na célula. */
export function textoDoCampo(atleta: AtletaDoc, campo: CampoEditavel): string {
  switch (campo) {
    case "dataNascimento":
      return atleta.dataNascimento ? isoParaBr(atleta.dataNascimento) : "";
    case "sexo":
      return atleta.sexo ?? "Outro";
    case "anoEntrada":
      return atleta.anoEntrada ? String(atleta.anoEntrada) : "";
    default:
      return (atleta[campo] as string | null | undefined) ?? "";
  }
}

/** O valor salvo, já normalizado, para comparar com o digitado. */
export function valorDoCampo(atleta: AtletaDoc, campo: CampoEditavel): ValorDoCampo {
  if (campo === "sexo") return atleta.sexo ?? "Outro";
  if (campo === "anoEntrada") return atleta.anoEntrada ?? null;
  const v = atleta[campo] as string | null | undefined;
  return v?.trim() ? v.trim() : null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Data em dd/mm/aaaa, dd/mm/aa, dd-mm-aaaa ou aaaa-mm-dd → aaaa-mm-dd. */
export function lerData(texto: string, hoje: string): Leitura {
  const t = texto.trim();
  if (!t) return { ok: true, valor: null };
  let d: number, m: number, a: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  const br = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t);
  if (iso) [a, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (br) {
    [d, m, a] = [Number(br[1]), Number(br[2]), Number(br[3])];
    if (br[3].length === 2) {
      const anoAtual = Number(hoje.slice(2, 4));
      a += a > anoAtual ? 1900 : 2000;
    }
  } else return { ok: false, erro: "Use dd/mm/aaaa." };
  const data = new Date(Date.UTC(a, m - 1, d));
  if (data.getUTCFullYear() !== a || data.getUTCMonth() !== m - 1 || data.getUTCDate() !== d) return { ok: false, erro: "Essa data não existe." };
  const valor = `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  if (valor > hoje) return { ok: false, erro: "A data está no futuro." };
  if (a < 1920) return { ok: false, erro: "Confira o ano." };
  return { ok: true, valor };
}

export function lerSexo(texto: string): "M" | "F" | "Outro" | null {
  const t = texto.trim().toLowerCase();
  if (!t || ["outro", "não informado", "nao informado", "n", "-", "prefiro não informar"].includes(t)) return "Outro";
  if (["m", "masc", "masculino", "homem"].includes(t)) return "M";
  if (["f", "fem", "feminino", "mulher"].includes(t)) return "F";
  return null;
}

/** O texto de uma célula vira o valor a salvar (ou o motivo de não poder). */
export function lerCelula(campo: CampoEditavel, texto: string, hoje: string): Leitura {
  const t = texto.trim().replace(/\s+/g, " ");
  switch (campo) {
    case "nome":
      return t.length >= 3 ? { ok: true, valor: t } : { ok: false, erro: "O nome é obrigatório." };
    case "email":
      if (!t) return { ok: true, valor: null };
      return EMAIL_RE.test(t) ? { ok: true, valor: t.toLowerCase() } : { ok: false, erro: "E-mail incompleto." };
    case "dataNascimento":
      return lerData(t, hoje);
    case "sexo": {
      const s = lerSexo(t);
      return s ? { ok: true, valor: s } : { ok: false, erro: "Use Masculino, Feminino ou deixe em branco." };
    }
    case "anoEntrada": {
      if (!t) return { ok: true, valor: null };
      const ano = Number(t);
      const limite = Number(hoje.slice(0, 4)) + 1;
      return Number.isInteger(ano) && ano >= 2000 && ano <= limite ? { ok: true, valor: ano } : { ok: false, erro: `Ano entre 2000 e ${limite}.` };
    }
    default:
      return { ok: true, valor: t || null };
  }
}

export interface EstadoDaCelula {
  texto: string;
  mudou: boolean;
  erro: string | null;
}

export function estadoDaCelula(atleta: AtletaDoc, campo: CampoEditavel, alteracoes: Alteracoes, hoje: string): EstadoDaCelula {
  const digitado = alteracoes[atleta.id]?.[campo];
  if (digitado === undefined) return { texto: textoDoCampo(atleta, campo), mudou: false, erro: null };
  const lido = lerCelula(campo, digitado, hoje);
  if (!lido.ok) return { texto: digitado, mudou: true, erro: lido.erro };
  return { texto: digitado, mudou: lido.valor !== valorDoCampo(atleta, campo), erro: null };
}

export interface Resumo {
  /** O que salvar, por atleta (só campos que mudaram de fato). */
  mudancas: { atleta: AtletaDoc; patch: Partial<Record<CampoEditavel, ValorDoCampo>> }[];
  celulasAlteradas: number;
  erros: number;
}

export function resumirAlteracoes(atletas: AtletaDoc[], alteracoes: Alteracoes, hoje: string): Resumo {
  const porId = new Map(atletas.map((a) => [a.id, a]));
  const mudancas: Resumo["mudancas"] = [];
  let celulasAlteradas = 0;
  let erros = 0;
  for (const [id, campos] of Object.entries(alteracoes)) {
    const atleta = porId.get(id);
    if (!atleta) continue;
    const patch: Partial<Record<CampoEditavel, ValorDoCampo>> = {};
    for (const [campo, texto] of Object.entries(campos) as [CampoEditavel, string][]) {
      const lido = lerCelula(campo, texto, hoje);
      if (!lido.ok) {
        erros += 1;
        celulasAlteradas += 1;
        continue;
      }
      if (lido.valor === valorDoCampo(atleta, campo)) continue;
      patch[campo] = lido.valor;
      celulasAlteradas += 1;
    }
    if (Object.keys(patch).length) mudancas.push({ atleta, patch });
  }
  return { mudancas, celulasAlteradas, erros };
}

/** Bloco colado do Excel/Sheets: linhas por quebra, colunas por tab. */
export function blocoColado(texto: string): string[][] {
  const linhas = texto.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
  return linhas.map((l) => l.split("\t"));
}

/**
 * Aplica um bloco colado a partir de uma célula: anda para a direita pelas
 * colunas da tabela e para baixo pelas linhas visíveis. O que passa da borda
 * é ignorado.
 */
export function colarBloco(
  alteracoes: Alteracoes,
  bloco: string[][],
  inicio: { linha: number; coluna: number },
  idsDasLinhas: string[],
): { alteracoes: Alteracoes; celulas: number } {
  const novo: Alteracoes = { ...alteracoes };
  let celulas = 0;
  bloco.forEach((valores, i) => {
    const id = idsDasLinhas[inicio.linha + i];
    if (!id) return;
    valores.forEach((texto, j) => {
      const coluna = COLUNAS_DA_PLANILHA[inicio.coluna + j];
      if (!coluna) return;
      novo[id] = { ...novo[id], [coluna.campo]: texto.trim() };
      celulas += 1;
    });
  });
  return { alteracoes: novo, celulas };
}

/** Idade completa em anos na data de referência. */
export function idadeEm(nascimento: string | null | undefined, referencia: string): number | null {
  if (!nascimento || !/^\d{4}-\d{2}-\d{2}$/.test(nascimento)) return null;
  const [a, m, d] = nascimento.split("-").map(Number);
  const [ra, rm, rd] = referencia.split("-").map(Number);
  const idade = ra - a - (rm < m || (rm === m && rd < d) ? 1 : 0);
  return idade >= 0 && idade < 120 ? idade : null;
}
