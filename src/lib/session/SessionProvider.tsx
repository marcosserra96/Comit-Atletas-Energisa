"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { setUser as definirUsuarioMonitor } from "@sentry/nextjs";
import { doc, onSnapshot, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { AppSplash } from "@/components/ui/AppSplash";
import { PendingScreen } from "@/components/session/PendingScreen";
import { pedidoPreparado } from "@/lib/pedidoDeAcesso";
import { RecusadoScreen } from "@/components/session/RecusadoScreen";
import { TermosAceiteScreen } from "@/components/session/TermosAceiteScreen";
import { TermosErroScreen } from "@/components/session/TermosErroScreen";
import type {
  AtletaDoc,
  DocumentoProgramaDoc,
  DocumentoProgramaId,
  Modalidade,
  SolicitacaoAcessoDoc,
  TipoDocumentoPrograma,
  UsuarioDoc,
} from "@/lib/types";

type ActiveSessionData = { uid: string; usuario: UsuarioDoc; atleta: AtletaDoc };

type Session =
  | { status: "loading" }
  | { status: "signed-out" }
  /** fila: o pedido é para entrar na fila de espera dessa modalidade. */
  | { status: "pending"; fila?: Modalidade }
  | { status: "recusado"; motivo?: string }
  | ({
      status: "termos-pendentes";
      documentos: DocumentoProgramaDoc[];
      modalidade: Modalidade;
    } & ActiveSessionData)
  | ({ status: "erro-termos"; limiteUso?: boolean } & ActiveSessionData)
  | ({ status: "active" } & ActiveSessionData);

interface SessionContextValue {
  session: Session;
  logout: () => Promise<void>;
  aceitarTermos: () => Promise<void>;
  recarregarTermos: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export async function criarSolicitacaoSeNecessario(user: User, nomeInformado?: string) {
  const solicitacaoRef = doc(db, "solicitacoes_acesso", user.uid);
  const email = user.email?.trim().toLowerCase();
  if (!email) throw new Error("Usuário sem e-mail.");
  // A tela de login deixa o nome pronto antes de criar a conta (a sessão pode abrir o pedido antes dela).
  const preparado = pedidoPreparado(email);

  await user.getIdToken(true);
  await runTransaction(db, async (transaction) => {
    const existente = await transaction.get(solicitacaoRef);
    if (existente.exists()) return;

    transaction.set(solicitacaoRef, {
      uid: user.uid,
      nome: nomeInformado?.trim() || preparado?.nome.trim() || user.displayName?.trim() || email.split("@")[0],
      email,
      status: "pendente",
      criadoEm: serverTimestamp(),
    });
  });
}

async function respostaJson(response: Response) {
  const texto = await response.text();
  if (!texto) return {};
  try {
    return JSON.parse(texto) as Record<string, unknown>;
  } catch {
    throw new Error("O servidor retornou uma resposta inválida.");
  }
}

class ErroTermos extends Error {
  constructor(
    message: string,
    readonly limiteUso: boolean,
  ) {
    super(message);
  }
}

const limiteUsoDe = (erro: unknown) => erro instanceof ErroTermos && erro.limiteUso;

async function consultarTermos(user: User, dados: ActiveSessionData): Promise<Session> {
  const token = await user.getIdToken();
  const response = await fetch("/api/termos/status", {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const body = await respostaJson(response);
  if (!response.ok) {
    throw new ErroTermos(
      typeof body.error === "string" ? body.error : "Falha ao verificar os termos.",
      body.codigo === "limite_uso",
    );
  }

  if (body.exigido === true && Array.isArray(body.documentos) && body.documentos.length > 0) {
    const modalidade: Modalidade = body.modalidade === "bicicleta" ? "bicicleta" : "corrida";
    const documentos = body.documentos.map((item) => {
      const documento = item as Record<string, unknown>;
      return {
        id: String(documento.id) as DocumentoProgramaId,
        modalidade,
        tipo: String(documento.tipo) as TipoDocumentoPrograma,
        titulo: String(documento.titulo || "Documento do Programa"),
        conteudo: String(documento.conteudo || ""),
        versao: Number(documento.versao) || 1,
        ativo: true,
      };
    });
    return {
      status: "termos-pendentes",
      ...dados,
      documentos,
      modalidade,
    };
  }

  return { status: "active", ...dados };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session>({ status: "loading" });
  // Termos já conferidos nesta sessão (uid + modalidade). Mudanças comuns no
  // cadastro do atleta (pontos, perfil) não voltam a tela de carregamento.
  const termosConferidos = useRef<string | null>(null);

  useEffect(() => {
    let unsubUsuario: (() => void) | undefined;
    let unsubSolicitacao: (() => void) | undefined;
    let unsubAtleta: (() => void) | undefined;
    let verificacaoAtual = 0;

    function clearNested() {
      verificacaoAtual += 1;
      unsubUsuario?.();
      unsubSolicitacao?.();
      unsubAtleta?.();
      unsubUsuario = unsubSolicitacao = unsubAtleta = undefined;
    }

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      clearNested();
      // Monitor de erros: só o id anônimo do login, nunca nome ou e-mail.
      definirUsuarioMonitor(user ? { id: user.uid } : null);

      if (!user) {
        termosConferidos.current = null;
        setSession({ status: "signed-out" });
        return;
      }

      unsubUsuario = onSnapshot(doc(db, "usuarios", user.uid), async (usuarioSnap) => {
        unsubSolicitacao?.();
        unsubAtleta?.();

        if (!usuarioSnap.exists()) {
          try {
            await criarSolicitacaoSeNecessario(user);
          } catch {
            setSession({ status: "pending" });
            return;
          }

          unsubSolicitacao = onSnapshot(
            doc(db, "solicitacoes_acesso", user.uid),
            (solSnap) => {
              const sol = solSnap.data() as SolicitacaoAcessoDoc | undefined;
              if (sol?.status === "recusado") {
                setSession({ status: "recusado", motivo: sol.motivoRecusa });
              } else {
                setSession({ status: "pending", fila: sol?.tipo === "fila" ? sol.modalidade : undefined });
              }
            },
            () => setSession({ status: "pending" }),
          );
          return;
        }

        const usuario = usuarioSnap.data() as UsuarioDoc;
        unsubAtleta = onSnapshot(doc(db, "atletas", usuario.atletaId), (atletaSnap) => {
          if (!atletaSnap.exists()) {
            setSession({ status: "pending" });
            return;
          }
          const dados: ActiveSessionData = {
            uid: user.uid,
            usuario,
            atleta: { id: atletaSnap.id, ...atletaSnap.data() } as AtletaDoc,
          };
          const chaveTermos = `${user.uid}|${dados.atleta.equipe}`;
          if (termosConferidos.current === chaveTermos) {
            ++verificacaoAtual;
            setSession({ status: "active", ...dados });
            return;
          }
          const verificacao = ++verificacaoAtual;
          setSession({ status: "loading" });
          void consultarTermos(user, dados)
            .then((proximaSessao) => {
              if (verificacao !== verificacaoAtual) return;
              if (proximaSessao.status === "active") termosConferidos.current = chaveTermos;
              setSession(proximaSessao);
            })
            .catch((erro: unknown) => {
              if (verificacao === verificacaoAtual) {
                setSession({ status: "erro-termos", limiteUso: limiteUsoDe(erro), ...dados });
              }
            });
        });
      });
    });

    return () => {
      clearNested();
      unsubAuth();
    };
  }, []);

  async function logout() {
    // Este aparelho para de receber os avisos de quem saiu. Quem ainda espera a
    // liberação mantém o aviso "acesso liberado" (é o único que chega sem cadastro).
    if (session.status !== "pending") {
      const { removerAparelhoAoSair } = await import("@/lib/push/cliente");
      await removerAparelhoAoSair().catch(() => undefined);
    }
    await signOut(auth);
  }

  async function recarregarTermos() {
    const user = auth.currentUser;
    if (!user || (session.status !== "erro-termos" && session.status !== "termos-pendentes")) {
      return;
    }
    const dados = { uid: session.uid, usuario: session.usuario, atleta: session.atleta };
    setSession({ status: "loading" });
    try {
      setSession(await consultarTermos(user, dados));
    } catch (erro) {
      setSession({ status: "erro-termos", limiteUso: limiteUsoDe(erro), ...dados });
    }
  }

  async function aceitarTermos() {
    const user = auth.currentUser;
    if (!user || session.status !== "termos-pendentes") {
      throw new Error("Sessão encerrada. Entre novamente.");
    }
    const token = await user.getIdToken();
    const response = await fetch("/api/termos/aceitar", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        documentos: session.documentos.map((documento) => ({
          id: documento.id,
          versao: documento.versao,
        })),
      }),
    });
    const body = await respostaJson(response);
    if (!response.ok) {
      if (response.status === 409) {
        const dados = { uid: session.uid, usuario: session.usuario, atleta: session.atleta };
        setSession(await consultarTermos(user, dados));
        return;
      }
      throw new Error(
        typeof body.error === "string" ? body.error : "Não foi possível registrar o aceite.",
      );
    }
    setSession({
      status: "active",
      uid: session.uid,
      usuario: session.usuario,
      atleta: session.atleta,
    });
  }

  return (
    <SessionContext.Provider
      value={{ session, logout, aceitarTermos, recarregarTermos }}
    >
      {session.status === "loading" ? (
        <AppSplash />
      ) : session.status === "pending" ? (
        <PendingScreen onLogout={logout} fila={session.fila} />
      ) : session.status === "recusado" ? (
        <RecusadoScreen motivo={session.motivo} onLogout={logout} />
      ) : session.status === "termos-pendentes" ? (
        <TermosAceiteScreen
          documentos={session.documentos}
          modalidade={session.modalidade}
          nome={session.atleta.nome}
          email={session.atleta.email || auth.currentUser?.email || ""}
          onAceitar={aceitarTermos}
          onLogout={logout}
        />
      ) : session.status === "erro-termos" ? (
        <TermosErroScreen limiteUso={session.limiteUso} onRetry={recarregarTermos} onLogout={logout} />
      ) : (
        children
      )}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}

/** Helper para telas que exigem sessão ativa (uso após já saber status==="active"). */
export function useActiveSession() {
  const { session, logout } = useSession();
  if (session.status !== "active") {
    throw new Error("useActiveSession chamado fora de uma sessão ativa");
  }
  return { ...session, logout };
}
