/**
 * Edição ao mesmo tempo: junta as mudanças de quem está nesta tela (local)
 * com as de outra pessoa que já foram salvas (remoto), a partir da versão que
 * as duas tinham em comum (base).
 *
 * Regra: o que só um lado mudou, vale a mudança. Listas com id (slides,
 * prêmios, elementos de um slide) se juntam item a item, então mexer em slides
 * ou elementos diferentes nunca se perde. Se os dois mudaram o mesmo campo do
 * mesmo item, vale o daqui (é a mudança mais recente, ainda por salvar).
 */

export function iguais(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    return a.length === bb.length && a.every((x, i) => iguais(x, bb[i]));
  }
  const ka = Object.keys(a as object).filter((k) => (a as Record<string, unknown>)[k] !== undefined);
  const kb = Object.keys(b as object).filter((k) => (b as Record<string, unknown>)[k] !== undefined);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => iguais((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const comId = (v: unknown): v is { id: string } => objeto(v) && typeof v.id === "string";
const listaComId = (v: unknown): v is { id: string }[] => Array.isArray(v) && v.every(comId);

/** Junta três versões de um valor qualquer. `undefined` = não existe (apagado ou nunca criado). */
export function mesclar(base: unknown, local: unknown, remoto: unknown): unknown {
  if (iguais(local, base)) return remoto;
  if (iguais(remoto, base)) return local;
  if (iguais(local, remoto)) return local;
  // Os dois mudaram.
  if (local === undefined || remoto === undefined) return local === undefined ? undefined : local;
  if (listaComId(local) && listaComId(remoto) && (base === undefined || listaComId(base))) return mesclarLista(base ?? [], local, remoto);
  if (objeto(local) && objeto(remoto) && (base === undefined || objeto(base))) {
    const b = (base ?? {}) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(local), ...Object.keys(remoto), ...Object.keys(b)])) {
      const v = mesclar(b[k], local[k], remoto[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return local;
}

function mesclarLista(base: { id: string }[], local: { id: string }[], remoto: { id: string }[]) {
  const porId = (l: { id: string }[]) => new Map(l.map((x) => [x.id, x]));
  const b = porId(base);
  const lo = porId(local);
  const re = porId(remoto);
  // Ordem: se aqui não mudou a ordem, vale a de lá; senão, a daqui.
  const mesmaOrdem = iguais(
    local.map((x) => x.id).filter((id) => b.has(id) && re.has(id)),
    base.map((x) => x.id).filter((id) => lo.has(id) && re.has(id)),
  );
  const ordem = (mesmaOrdem ? remoto : local).map((x) => x.id);
  // O que só o outro lado acrescentou entra logo depois do vizinho de antes dele.
  const outro = mesmaOrdem ? local : remoto;
  outro.forEach((x, i) => {
    if (ordem.includes(x.id) || b.has(x.id)) return;
    const antes = outro[i - 1]?.id;
    const j = antes ? ordem.indexOf(antes) : -1;
    ordem.splice(j + 1, 0, x.id);
  });
  const out: { id: string }[] = [];
  for (const id of ordem) {
    const v = mesclar(b.get(id), lo.get(id), re.get(id));
    if (v !== undefined) out.push(v as { id: string });
  }
  return out;
}

/** Campos que são do servidor (versão, autor) e não entram na junção. */
const DO_SERVIDOR = new Set(["id", "atualizadoEm", "atualizadoPorNome"]);

export function mesclarReuniao<T extends Record<string, unknown>>(base: T, local: T, remoto: T): T {
  const out: Record<string, unknown> = { ...remoto };
  for (const k of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remoto)])) {
    if (DO_SERVIDOR.has(k)) continue;
    const v = mesclar(base[k], local[k], remoto[k]);
    if (v === undefined) delete out[k];
    else out[k] = v;
  }
  return out as T;
}
