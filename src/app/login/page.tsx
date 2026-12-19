"use client";

import { FormEvent, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Mail,
  Lock,
  User,
    TrendingUp,
  Trophy,
  CalendarCheck,
  ArrowRight,
  ArrowLeft,
  BadgeCheck,
  Bike,
  Building2,
  ChevronRight,
  Footprints,
  MapPin,
  Phone,
  Sparkles,
} from "lucide-react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { TextField } from "@/components/ui/TextField";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { AppSplash } from "@/components/ui/AppSplash";
import { useToast } from "@/components/ui/Toast";
import { firebaseErrorCode, mapFirebaseError } from "@/lib/firebaseErrors";
import {
  criarSolicitacaoSeNecessario,
  useSession,
} from "@/lib/session/SessionProvider";
import { homeForRole } from "@/lib/session/routing";
import { lerVoltarPara } from "@/lib/session/voltarPara";
import { souTambemAtleta } from "@/lib/session/dualRole";
import { ForgotPasswordModal } from "./ForgotPasswordModal";
import { apiAutenticada } from "@/lib/apiCliente";
import { cn } from "@/lib/cn";
import {
  formatarTelefone,
  prepararPedido,
  validarDadosDaFila,
  type DadosDaFila,
  type ErrosDaFila,
} from "@/lib/pedidoDeAcesso";
import type { Modalidade } from "@/lib/types";

/** login: entrar · acesso: já é atleta e quer o login · fila: quer participar do programa. */
type Mode = "login" | "acesso" | "fila";

const features = [
  { icon: TrendingUp, text: "Acompanhe seu desempenho e evolução" },
  { icon: CalendarCheck, text: "Acompanhe os eventos do programa" },
  { icon: Trophy, text: "Ranking e conquistas por modalidade" },
];

export default function LoginPage() {
  const router = useRouter();
  const { session } = useSession();
  const { show } = useToast();
  const reduceMotion = useReducedMotion();
  const [mode, setMode] = useState<Mode>("login");
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [registerError, setRegisterError] = useState("");

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [regNome, setRegNome] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [fila, setFila] = useState<Omit<DadosDaFila, "modalidade"> & { modalidade: Modalidade | null }>({
    modalidade: null,
    empresa: "",
    localidade: "",
    telefone: "",
  });
  const [errosFila, setErrosFila] = useState<ErrosDaFila>({});
  // Empresas configuradas pelo administrador; sem lista, a empresa é digitada.
  const [empresas, setEmpresas] = useState<string[]>([]);

  useEffect(() => {
    if (mode !== "fila") return;
    let vivo = true;
    fetch("/api/acesso/empresas")
      .then((r) => (r.ok ? r.json() : { empresas: [] }))
      .then((r: { empresas?: string[] }) => {
        if (vivo) setEmpresas(Array.isArray(r.empresas) ? r.empresas : []);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [mode]);

  function mudarFila<K extends keyof typeof fila>(campo: K, valor: (typeof fila)[K]) {
    setFila((atual) => ({ ...atual, [campo]: valor }));
    if (errosFila[campo]) setErrosFila((atual) => ({ ...atual, [campo]: undefined }));
  }

  useEffect(() => {
    if (session.status !== "active") return;

    let destino = homeForRole(session.usuario.role);
    if (souTambemAtleta(session.usuario, session.atleta)) {
      const areaSalva = window.sessionStorage.getItem(
        "atletas-energisa:area:" + session.uid,
      );
      destino =
        areaSalva === "atleta"
          ? "/dashboard"
          : areaSalva === "comite"
            ? "/gestao"
            : "/escolher-area";
    }

    // Veio de um link do app (ex.: QR code da reunião) sem estar logado.
    const voltar = lerVoltarPara();
    const podeVoltar =
      voltar !== null &&
      (session.usuario.role === "atleta" || souTambemAtleta(session.usuario, session.atleta));
    router.replace(podeVoltar ? voltar : destino);
  }, [session, router]);

  function trocarModo(proximoModo: Mode) {
    setMode(proximoModo);
    setLoading(false);
    setLoginError("");
    setRegisterError("");
    setErrosFila({});
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setLoginError("");
    setLoading(true);
    try {
      await signInWithEmailAndPassword(
        auth,
        loginEmail.trim().toLowerCase(),
        loginPassword,
      );
      // O listener de sessão assume daqui e mantém o feedback até o redirecionamento.
    } catch (error) {
      setLoginError(mapFirebaseError(firebaseErrorCode(error)));
      setLoading(false);
    }
  }

  /** Cria a conta e o pedido. Na fila, a conta só é criada com o formulário completo. */
  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    setRegisterError("");
    const ehFila = mode === "fila";
    let dadosFila: DadosDaFila | null = null;
    if (ehFila) {
      const erros = validarDadosDaFila({ ...fila, modalidade: fila.modalidade ?? undefined });
      setErrosFila(erros);
      if (Object.keys(erros).length || !fila.modalidade) return;
      dadosFila = { ...fila, modalidade: fila.modalidade };
    }
    setLoading(true);
    const email = regEmail.trim().toLowerCase();
    const nome = regNome.trim();
    try {
      prepararPedido(email, nome);
      const credential = await createUserWithEmailAndPassword(auth, email, regPassword);
      await updateProfile(credential.user, { displayName: nome });
      try {
        await criarSolicitacaoSeNecessario(credential.user, nome);
      } catch {
        // A sessão também abre o pedido; segue para os dados da fila.
      }
      if (dadosFila) {
        const enviar = () => apiAutenticada("/api/acesso/fila", { method: "POST", body: JSON.stringify(dadosFila) });
        try {
          await enviar().catch(enviar);
          show("success", "Pedido enviado. O Comitê confere e coloca você na fila de espera.");
        } catch {
          show("info", "Sua conta foi criada, mas a modalidade e o contato não chegaram. O Comitê vai falar com você pelo e-mail.");
        }
      } else {
        show("success", "Pedido enviado ao Comitê. Você recebe o acesso assim que ele for liberado.");
      }
    } catch (error) {
      setRegisterError(mapFirebaseError(firebaseErrorCode(error)));
    } finally {
      setLoading(false);
    }
  }

  const motionState = {
    initial: reduceMotion ? false : { opacity: 0, x: 16 },
    animate: { opacity: 1, x: 0 },
    exit: reduceMotion ? { opacity: 1 } : { opacity: 0, x: -16 },
    transition: { duration: reduceMotion ? 0 : 0.2 },
  };

  if (session.status === "active") {
    return <AppSplash message="Acesso reconhecido. Entrando..." />;
  }

  return (
    <div className="flex min-h-dvh flex-1">
      {/* PAINEL ESQUERDO — Branding */}
      <div className="superficie-escura relative hidden flex-col items-center justify-center overflow-hidden p-12 text-white lg:flex lg:w-[64%]">
        <div className="absolute inset-0" style={{ background: "var(--login-bg)" }} />
        <span className="pointer-events-none absolute -left-20 -top-32 size-[420px] rounded-full bg-white/10 blur-[110px]" />
        <span className="pointer-events-none absolute left-1/4 top-1/3 size-[320px] rounded-full bg-primary/40 blur-[110px]" />
        <span className="pointer-events-none absolute -bottom-40 -right-10 size-[480px] rounded-full bg-secondary/50 blur-[120px]" />
        <span className="pointer-events-none absolute -bottom-24 left-1/3 size-[260px] rounded-full bg-navy/60 blur-[100px]" />

        <div className="relative z-10 flex max-w-[480px] flex-col items-start">
          <Image
            src="/logos/logo-comite-branca-trim.png"
            alt="Atletas Energisa"
            width={260}
            height={82}
            priority
            className="mb-9 h-auto w-[220px] drop-shadow-[0_12px_28px_rgba(0,0,0,0.28)]"
          />

          <h1 className="mb-4 text-[clamp(1.9rem,3vw,2.6rem)] font-bold leading-[1.1] tracking-[-0.03em]">
            Portal Atletas
            <br />
            <span className="bg-gradient-to-r from-secondary to-[#5eead4] bg-clip-text text-transparent">
              Energisa
            </span>
          </h1>
          <p className="mb-10 text-[15px] leading-relaxed text-white/65">
            Desempenho, pontuação e evolução do programa de atletas em um só lugar.
          </p>

          <ul className="mb-10 flex w-full flex-col gap-3">
            {features.map(({ icon: Icon, text }) => (
              <li
                key={text}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.07] px-4 py-3.5 text-[13px] font-medium text-white/80 backdrop-blur-sm"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>

          <p className="text-xs tracking-wide text-white/40">
            Energisa · Programa de Atletas
          </p>
        </div>
      </div>

      {/* PAINEL DIREITO — Formulário */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-bg px-4 py-6 [padding-bottom:max(1.5rem,env(safe-area-inset-bottom))] [padding-top:max(1.5rem,env(safe-area-inset-top))] sm:px-6 lg:py-12">
        <div className="absolute inset-x-0 top-0 h-[42%] bg-navy lg:hidden" aria-hidden="true" />
        <span
          className="pointer-events-none absolute -right-24 top-8 size-64 rounded-full bg-primary/15 blur-3xl lg:hidden"
          aria-hidden="true"
        />
        <span
          className="pointer-events-none absolute -left-24 top-36 size-56 rounded-full bg-secondary/10 blur-3xl lg:hidden"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full max-w-[400px]">
          <div className="mb-5 flex justify-center lg:hidden">
            <Image
              src="/logos/logo-comite-branca-trim.png"
              alt="Atletas Energisa"
              width={190}
              height={60}
              priority
              className="h-auto w-[170px] drop-shadow-[0_10px_24px_rgba(0,0,0,0.24)]"
            />
          </div>

          <div className="rounded-3xl border border-border/60 bg-bg-card p-6 shadow-[var(--shadow-modal)] sm:p-9">
            <AnimatePresence mode="wait">
              {mode === "login" ? (
                <motion.div key="login" {...motionState}>
                  <div className="mb-6 flex items-center gap-3.5">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Lock className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h1 className="text-xl font-bold tracking-[-0.02em] text-text">
                        Acesse sua conta
                      </h1>
                      <p className="mt-0.5 text-sm text-text-light">
                        Use o e-mail cadastrado no programa.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleLogin} className="flex flex-col gap-4" noValidate={false}>
                    <TextField
                      label="E-mail"
                      type="email"
                      icon={<Mail className="size-[18px]" aria-hidden="true" />}
                      placeholder="voce@energisa.com.br"
                      autoComplete="email"
                      inputMode="email"
                      value={loginEmail}
                      onChange={(e) => {
                        setLoginEmail(e.target.value);
                        if (loginError) setLoginError("");
                      }}
                      required
                    />
                    <TextField
                      label="Senha"
                      type="password"
                      icon={<Lock className="size-[18px]" aria-hidden="true" />}
                      placeholder="Sua senha"
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        if (loginError) setLoginError("");
                      }}
                      error={loginError || undefined}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="-mt-2 inline-flex min-h-11 self-end items-center rounded-lg px-2 text-sm font-semibold text-primary transition-colors hover:bg-primary-subtle hover:text-primary-hover focus-visible:outline-none focus-visible:shadow-[var(--ring-primary)]"
                    >
                      Esqueceu a senha?
                    </button>
                    <Button type="submit" loading={loading} className="w-full">
                      Entrar
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  </form>

                  <div className="mt-6 border-t border-border pt-5">
                    <p className="mb-3 text-sm font-semibold text-text">Ainda não tem acesso?</p>
                    <div className="flex flex-col gap-2">
                      <CaminhoDeEntrada
                        icone={<BadgeCheck className="size-5" aria-hidden="true" />}
                        titulo="Já sou atleta do programa"
                        descricao="Crie seu login para ver pontos, ranking e eventos."
                        onClick={() => trocarModo("acesso")}
                      />
                      <CaminhoDeEntrada
                        icone={<Sparkles className="size-5" aria-hidden="true" />}
                        titulo="Quero participar do programa"
                        descricao="Entre na fila de espera de Corrida ou Bike."
                        destaque
                        onClick={() => trocarModo("fila")}
                      />
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div key={mode} {...motionState}>
                  <button
                    type="button"
                    onClick={() => trocarModo("login")}
                    className="-ml-2 -mt-2 mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-text-light transition-colors hover:bg-bg hover:text-text focus-visible:outline-none focus-visible:shadow-[var(--ring-primary)]"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Voltar para o login
                  </button>
                  <div className="mb-6 flex items-center gap-3.5">
                    <span
                      className={cn(
                        "flex size-11 shrink-0 items-center justify-center rounded-xl",
                        mode === "fila" ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary",
                      )}
                    >
                      {mode === "fila" ? <Sparkles className="size-5" aria-hidden="true" /> : <BadgeCheck className="size-5" aria-hidden="true" />}
                    </span>
                    <div>
                      <h1 className="text-xl font-bold tracking-[-0.02em] text-text">
                        {mode === "fila" ? "Entrar na fila de espera" : "Criar meu login"}
                      </h1>
                      <p className="mt-0.5 text-sm text-text-light [text-wrap:pretty]">
                        {mode === "fila"
                          ? "O Comitê confere o pedido e chama por ordem quando abrir vaga."
                          : "Para quem já faz parte do programa. O Comitê confirma seu cadastro."}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleRegister} className="flex flex-col gap-4">
                    <TextField
                      label="Nome completo"
                      icon={<User className="size-[18px]" aria-hidden="true" />}
                      placeholder="Seu nome completo"
                      autoComplete="name"
                      value={regNome}
                      onChange={(e) => {
                        setRegNome(e.target.value);
                        if (registerError) setRegisterError("");
                      }}
                      required
                    />
                    <TextField
                      label="E-mail"
                      type="email"
                      icon={<Mail className="size-[18px]" aria-hidden="true" />}
                      placeholder="voce@energisa.com.br"
                      autoComplete="email"
                      inputMode="email"
                      value={regEmail}
                      onChange={(e) => {
                        setRegEmail(e.target.value);
                        if (registerError) setRegisterError("");
                      }}
                      error={registerError || undefined}
                      required
                    />

                    {mode === "fila" ? (
                      <>
                        <fieldset className="flex flex-col gap-1.5">
                          <legend className="mb-1.5 text-sm font-medium text-text">Modalidade</legend>
                          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-describedby={errosFila.modalidade ? "erro-modalidade" : undefined}>
                            {(
                              [
                                { valor: "corrida", rotulo: "Corrida", Icone: Footprints },
                                { valor: "bicicleta", rotulo: "Bike", Icone: Bike },
                              ] as const
                            ).map(({ valor, rotulo, Icone }) => {
                              const ativo = fila.modalidade === valor;
                              return (
                                <button
                                  key={valor}
                                  type="button"
                                  role="radio"
                                  aria-checked={ativo}
                                  onClick={() => mudarFila("modalidade", valor)}
                                  className={cn(
                                    "flex min-h-12 items-center justify-center gap-2 rounded-[var(--radius)] border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:shadow-[var(--ring-primary)]",
                                    ativo
                                      ? "border-primary bg-primary-subtle text-primary"
                                      : errosFila.modalidade
                                        ? "border-danger bg-bg text-text"
                                        : "border-border bg-bg text-text hover:border-primary/50",
                                  )}
                                >
                                  <Icone className="size-[18px]" aria-hidden="true" />
                                  {rotulo}
                                </button>
                              );
                            })}
                          </div>
                          {errosFila.modalidade ? (
                            <p id="erro-modalidade" className="text-xs font-medium text-danger">
                              {errosFila.modalidade}
                            </p>
                          ) : null}
                        </fieldset>
                        <TextField
                          label="Telefone / WhatsApp"
                          type="tel"
                          icon={<Phone className="size-[18px]" aria-hidden="true" />}
                          placeholder="(32) 99999-9999"
                          autoComplete="tel-national"
                          inputMode="tel"
                          value={fila.telefone}
                          onChange={(e) => mudarFila("telefone", formatarTelefone(e.target.value))}
                          error={errosFila.telefone}
                        />
                        <div className="flex flex-col gap-4">
                          {empresas.length ? (
                            <div className="flex flex-col gap-1.5">
                              <label htmlFor="fila-empresa" className="text-sm font-medium text-text">
                                Empresa
                              </label>
                              <Select
                                id="fila-empresa"
                                value={fila.empresa}
                                onChange={(e) => mudarFila("empresa", e.target.value)}
                                placeholder="Escolha a empresa"
                                searchable={empresas.length > 8}
                                className={errosFila.empresa ? "border-danger" : undefined}
                              >
                                {empresas.map((empresa) => (
                                  <option key={empresa} value={empresa}>
                                    {empresa}
                                  </option>
                                ))}
                              </Select>
                              {errosFila.empresa ? <p className="text-xs font-medium text-danger">{errosFila.empresa}</p> : null}
                            </div>
                          ) : (
                            <TextField
                              label="Empresa"
                              icon={<Building2 className="size-[18px]" aria-hidden="true" />}
                              placeholder="Ex: Energisa MG"
                              autoComplete="organization"
                              value={fila.empresa}
                              onChange={(e) => mudarFila("empresa", e.target.value)}
                              error={errosFila.empresa}
                              maxLength={80}
                            />
                          )}
                          <TextField
                            label="Cidade"
                            icon={<MapPin className="size-[18px]" aria-hidden="true" />}
                            placeholder="Ex: Cataguases - MG"
                            autoComplete="address-level2"
                            value={fila.localidade}
                            onChange={(e) => mudarFila("localidade", e.target.value)}
                            error={errosFila.localidade}
                            maxLength={80}
                          />
                        </div>
                      </>
                    ) : null}

                    <TextField
                      label="Crie uma senha"
                      type="password"
                      icon={<Lock className="size-[18px]" aria-hidden="true" />}
                      placeholder="Mínimo 6 caracteres"
                      autoComplete="new-password"
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => {
                        setRegPassword(e.target.value);
                        if (registerError) setRegisterError("");
                      }}
                      required
                    />
                    <Button type="submit" loading={loading} className="mt-1 w-full">
                      {mode === "fila" ? "Pedir vaga na fila" : "Enviar pedido de login"}
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  </form>

                  <p className="mt-5 text-center text-sm text-text-light">
                    {mode === "fila" ? "Já faz parte do programa? " : "Ainda não é do programa? "}
                    <button
                      type="button"
                      onClick={() => trocarModo(mode === "fila" ? "acesso" : "fila")}
                      className="font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:shadow-[var(--ring-primary)]"
                    >
                      {mode === "fila" ? "Crie seu login" : "Entre na fila de espera"}
                    </button>
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <ForgotPasswordModal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        initialEmail={loginEmail}
      />
    </div>
  );
}

/** Um dos dois caminhos de quem ainda não tem acesso: ícone, o que é e para quem serve. */
function CaminhoDeEntrada({
  icone,
  titulo,
  descricao,
  destaque,
  onClick,
}: {
  icone: ReactNode;
  titulo: string;
  descricao: string;
  destaque?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-2xl border border-border bg-bg px-3.5 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary-subtle/60 focus-visible:outline-none focus-visible:shadow-[var(--ring-primary)]"
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          destaque ? "bg-secondary/10 text-secondary" : "bg-primary/10 text-primary",
        )}
      >
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-text">{titulo}</span>
        <span className="block text-xs text-text-light [text-wrap:pretty]">{descricao}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
    </button>
  );
}
