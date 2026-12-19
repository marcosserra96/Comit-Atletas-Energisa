import type { TrocaDeModalidade } from "@/lib/modalidade";

export type Role = "atleta" | "comite" | "administrador";

export type Modalidade = "corrida" | "bicicleta";

export type Equipe =
  | Modalidade
  | "fila_corrida"
  | "fila_bicicleta"
  | "comite"
  | "nenhuma";

/**
 * Registro de atleta/staff. Não é mais chaveado pelo uid do Auth — o Comitê
 * pode cadastrar um atleta sem login (authUid null) e o Administrador
 * posteriormente vincula esse registro a uma conta criada em "Solicitar acesso".
 */
export interface AtletaDoc {
  id: string;
  nome: string;
  email: string | null;
  sexo?: "M" | "F" | "Outro";
  dataNascimento?: string;
  localidade?: string;
  /** Empresa do grupo em que o atleta trabalha (texto livre, com sugestões). */
  empresa?: string;
  /** Telefone/WhatsApp para o comitê chamar (vem do pedido da fila de espera). */
  telefone?: string;
  anoEntrada?: number;
  role: Role | null;
  equipe: Equipe;
  ativo: boolean;
  /**
   * Controla se o perfil participa das visões coletivas do portal. Ausente ou
   * true mantém compatibilidade com os cadastros anteriores; false reserva o
   * perfil para testes/manutenção e o deixa apenas na área administrativa de
   * perfis ocultos.
   */
  visivelNasListas?: boolean;
  ocultadoEm?: unknown;
  ocultadoPor?: string;
  pontuacaoTotal: number;
  authUid: string | null;
  criadoEm: unknown;
  atualizadoEm: unknown;
  criadoPor?: string;
  /** Posição relativa na fila de espera (menor = mais perto de entrar). Só relevante quando equipe é fila_*. */
  ordemFila?: number;
  /** Quando há foto (fotos_atletas/{id}, só pelo servidor): muda a cada troca. */
  fotoVersao?: number;
  /** Dia (YYYY-MM-DD) em que entrou na equipe de Corrida ou Bike: alimenta "Novos atletas". */
  entrouNaEquipeEm?: string;
  /**
   * Trocas entre Corrida e Bike, com a data de cada uma. Nas apurações, cada
   * registro conta na modalidade em que o atleta estava no dia (ver lib/modalidade).
   */
  trocasModalidade?: TrocaDeModalidade[];
}

export type AtletaPublicoDoc = Pick<
  AtletaDoc,
  "id" | "nome" | "equipe" | "ativo" | "pontuacaoTotal"
> & Pick<AtletaDoc, "visivelNasListas" | "fotoVersao">;

/** usuarios/{uid} — ponteiro auth -> atleta, escrito só por staff (nunca pelo próprio usuário). */
export interface UsuarioDoc {
  uid: string;
  role: Role;
  atletaId: string;
  /** Permissões granulares do Comitê (administrador sempre tem acesso total, independente disso). */
  permissoes?: string[];
  criadoEm: unknown;
  atualizadoEm?: unknown;
}

export type SolicitacaoStatus = "pendente" | "vinculado" | "recusado";

export interface SolicitacaoAcessoDoc {
  uid: string;
  nome: string;
  email: string;
  status: SolicitacaoStatus;
  /** "fila": quem ainda não é do programa e quer entrar na fila de espera. Sem o campo: atleta pedindo login. */
  tipo?: "acesso" | "fila";
  modalidade?: Modalidade;
  empresa?: string;
  localidade?: string;
  telefone?: string;
  motivoRecusa?: string;
  criadoEm: unknown;
  atualizadoEm?: unknown;
  /** Liberação do acesso (gravados desde nov/2026; antes, ver lib/historicoAcesso). */
  liberadoEm?: unknown;
  liberadoPor?: string;
  liberadoPorNome?: string;
  atletaId?: string;
  recusadoEm?: unknown;
  recusadoPorNome?: string;
}

/** "reuniao": só presença; soma pontos, nunca conta como treino nem entra na aderência. */
export type TipoLancamento = "treino" | "evento" | "avulso" | "importacao" | "reuniao";

export interface HistoricoPontoDoc {
  id: string;
  atletaId: string;
  atletaNome: string;
  equipe: Equipe;
  regraId: string;
  regraDesc: string;
  pontos: number;
  kmPercorrido?: number;
  tipoLancamento: TipoLancamento;
  dataTreino: string;
  /** Quando true, dataTreino usa o dia 01 só como convenção — a data real do treino não é conhecida (ex: migração de controle antigo). */
  dataAproximada?: boolean;
  loteId: string;
  /** Rótulo livre do lote (ex: "Treino de sábado"), preenchido manualmente ou a partir do evento vinculado. */
  descricaoLote?: string;
  /** Evento da agenda ao qual este lançamento está vinculado, se houver. */
  eventoId?: string;
  criadoPor: string;
  criadoPorNome: string;
  criadoEm: unknown;
  estornado: boolean;
  estornadoEm?: unknown;
  estornadoPor?: string;
  /** Última edição do lançamento (valor, data ou regra). */
  editadoEm?: unknown;
  motivoEstorno?: string;
  /** Observação vinculada ao lançamento para não depender apenas da ficha do atleta. */
  observacao?: string;
  /** Solicitação aprovada que originou uma falta justificada, quando houver. */
  justificativaAusenciaId?: string;
  justificativaMotivo?: MotivoAusencia;
  justificativaDescricao?: string;
  justificativaInicio?: string;
  justificativaFim?: string;
  /** Presença em reunião: "manual" (comitê) ou "qrcode" (confirmada pelo atleta). */
  origemPresenca?: "manual" | "qrcode";
}

export interface HistoricoMensalDoc {
  id: string;
  atletaId: string;
  atletaNome: string;
  equipe: Equipe;
  /** Competência civil no formato YYYY-MM. */
  competencia: string;
  pontos: number;
  km: number;
  treinos: number;
  /**
   * Aderência do mês informada pelo comitê (0–100). Quando existe, substitui o
   * cálculo pela agenda de treinos naquele mês (útil para meses anteriores à agenda).
   */
  aderencia?: number | null;
  criadoPor: string;
  criadoPorNome: string;
  criadoEm: unknown;
  atualizadoEm?: unknown;
  atualizadoPor?: string;
  atualizadoPorNome?: string;
}

export type MotivoAusencia =
  | "viagem"
  | "doenca"
  | "lesao"
  | "trabalho"
  | "pessoal"
  | "outro";

export type StatusJustificativaAusencia =
  | "pendente"
  | "aprovada"
  | "recusada"
  | "cancelada"
  | "encerrada";

export type PeriodicidadeAusencia = "periodo" | "semanal" | "mensal";

/** Solicitação privada: somente o atleta e a gestão autorizada acessam pela API. */
export interface JustificativaAusenciaDoc {
  id: string;
  atletaId: string;
  atletaNome: string;
  equipe: Equipe;
  motivo: MotivoAusencia;
  descricao: string;
  inicio: string;
  fim: string;
  periodicidade?: PeriodicidadeAusencia;
  diasSemana?: number[];
  diasMes?: number[];
  semDataFinal?: boolean;
  status: StatusJustificativaAusencia;
  criadoPor: string;
  criadoEm: unknown;
  atualizadoEm?: unknown;
  analisadoPor?: string;
  analisadoPorNome?: string;
  analisadoEm?: unknown;
  observacaoComite?: string;
  canceladoEm?: unknown;
  encerradaAPartirDe?: string;
  encerradoEm?: unknown;
  encerradoPor?: string;
  encerradoPorNome?: string;
}

export interface RegraPontuacaoDoc {
  id: string;
  descricao: string;
  modalidade: "ambas" | Modalidade;
  pontos: number;
  tiposLancamento: TipoLancamento[];
  /** IDs de outras regras que não podem ser pontuadas junto com esta, para o mesmo atleta no mesmo lançamento. */
  regrasExcludentes?: string[];
  /**
   * Lançamentos deste critério contam como treino (quantidade de treinos e
   * aderência) também quando lançados como Avulso ou Evento. Lançados como
   * Treino contam sempre. Sem valor: vale `regraContaComoTreino`.
   */
  contaComoTreino?: boolean;
  criadoEm: unknown;
}

/** Configuração pública da confirmação de presença (o segredo fica em `reunioes_checkin`). */
export interface CheckinReuniao {
  ativo: boolean;
  /** ISO. Ausente = 15 min antes do início. */
  abreEm?: string;
  /** ISO. Ausente = 30 min depois do fim. */
  fechaEm?: string;
  /** Código que muda a cada 30 s (só para apresentar pelo portal). */
  dinamico: boolean;
}

export interface EventoDoc {
  id: string;
  titulo: string;
  local: string;
  modalidade: "ambas" | Modalidade;
  data: string;
  km?: number;
  /** Ausente = evento esportivo (prova, treinão). "reuniao" = encontro do programa, vale presença. */
  tipo?: "evento" | "reuniao";
  /** Reunião: horário "HH:MM" de início e fim (horário de Brasília). */
  horaInicio?: string;
  horaFim?: string;
  /** Reunião online: link da chamada (Teams, Meet…). */
  linkOnline?: string;
  /** Reunião só online (sem local físico). `local` fica "Online". */
  online?: boolean;
  /** Posição no mapa quando o local foi escolhido nas sugestões (o "Ver mapa" abre no ponto exato). */
  coordenadas?: { lat: number; lng: number } | null;
  /** Reunião: confirmação de presença pelo app (QR code ou código). */
  checkin?: CheckinReuniao;
  /**
   * Reunião: a presença fica registrada (contador, sorteio, histórico), mas
   * não soma pontos. Ex.: reunião depois do fechamento do ano, para não mudar
   * o resultado.
   */
  semPontos?: boolean;
  criadoEm: unknown;
  criadoPor: string;
  atualizadoEm?: unknown;
  /** IDs de atletas confirmados. Cada atleta só pode adicionar/remover o próprio id. */
  inscritos?: string[];
  /** Respostas que o comitê registrou no lugar do atleta (id do atleta → quem e quando). */
  respostasDoComite?: Record<string, import("@/lib/respostasEvento").RegistroDoComite>;
  /** Último "lembrar quem não respondeu" (ISO) e quem mandou. */
  ultimoLembreteEm?: string;
  ultimoLembretePorNome?: string;
  /** O evento não vai acontecer (fica na agenda marcado como cancelado). */
  cancelado?: { em: string; porNome: string; motivo?: string };
  /** Data original, quando o evento foi adiado (a `data` já é a nova). */
  adiadoDe?: string;
  /** O comitê confirmou que o evento aconteceu (sozinho, ou ao conferir a presença). */
  realizado?: boolean;
  /** Quem realmente foi: conferido pelo comitê e/ou registrado pelo QR no local. */
  presenca?: PresencaEvento;
  /** Logo própria do evento (a imagem fica em `agenda_eventos_logos/{id}`); muda a cada troca. */
  logoVersao?: number;
}

export interface PresencaEvento {
  /** Ids de quem foi (confirmados ou não). */
  foram: string[];
  /** Dos que foram, quem registrou pelo QR code no local. */
  peloApp?: string[];
  /** Última conferência do comitê (ISO) e quem fez. */
  conferidoEm?: string;
  conferidoPorNome?: string;
}

export interface NoticiaDoc {
  id: string;
  titulo: string;
  resumo: string;
  corpo: string;
  fixado: boolean;
  /** Último dia (YYYY-MM-DD, inclusive) em que a notícia aparece para os atletas. Vazio = sem prazo. */
  visivelAte?: string | null;
  autorNome: string;
  autorUid: string;
  criadoEm: unknown;
  atualizadoEm?: unknown;
}

export type CategoriaDespesa =
  | "Provas / Inscrições"
  | "Mensalidade Treinador"
  | "Encontros e Eventos"
  | "Uniformes e Materiais"
  | "Outros";

/** Uma parcela mensal de uma despesa recorrente (ex: mensalidade). */
export interface ParcelaDespesa {
  /** 1 a 12. */
  mes: number;
  valorPrevisto: number;
  valorPago: number;
  pago: boolean;
  /** Data em que o pagamento saiu de fato (yyyy-mm-dd) — auto-preenchida ao marcar como pago, editável. */
  dataPagamento?: string;
}

export interface DespesaDoc {
  id: string;
  categoria: CategoriaDespesa;
  equipe: string;
  evento: string;
  /** Ano orçamentário a que esse lançamento pertence. */
  anoReferencia: number;
  /** Mês (1-12) a que esse lançamento pertence — só para despesas não recorrentes; opcional. */
  mesReferencia?: number;
  /** Empresa que efetuou o pagamento — só usado quando não há rateio. */
  empresaPagadora?: string;
  /** Quando o valor realizado é dividido entre empresas, cada fatia soma totalRealizado. Tem precedência sobre empresaPagadora. */
  rateio?: { empresa: string; valor: number }[];
  /** Custo recorrente (ex: mensalidade) — quando true, usa "parcelas" em vez do detalhamento por tipo de custo. */
  recorrente?: boolean;
  /** Uma entrada por mês (1 a 12) quando recorrente=true. totalProposto/totalRealizado são derivados daqui. */
  parcelas?: ParcelaDespesa[];
  /** Lançamento não previsto no orçamento — quando true, não entra no "proposto". */
  avulso: boolean;
  /** Detalhamento do valor proposto por tipo de custo (soma vira totalProposto). */
  propInsc?: number;
  propTransp?: number;
  propHosp?: number;
  propAlim?: number;
  propDemais?: number;
  /** Detalhamento do valor realizado por tipo de custo (soma vira totalRealizado). */
  realInsc?: number;
  realTransp?: number;
  realHosp?: number;
  realAlim?: number;
  realDemais?: number;
  totalProposto: number;
  totalRealizado: number;
  /** Observações livres sobre o lançamento. */
  observacoes?: string;
  criadoEm: unknown;
  criadoPor: string;
  criadoPorNome: string;
  atualizadoEm?: unknown;
  atualizadoPor?: string;
  atualizadoPorNome?: string;
}

/** empresas_pagadoras/{id} — lista viva de empresas, cadastrada sob demanda ao lançar despesas. */
export interface EmpresaPagadoraDoc {
  id: string;
  nome: string;
  criadoEm: unknown;
}

export interface ComentarioAtletaDoc {
  id: string;
  atletaId: string;
  texto: string;
  autorNome: string;
  autorUid: string;
  criadoEm: unknown;
}

export type LoginBackgroundStyle = "solido" | "gradiente";

/** configuracoes/branding — identidade visual do portal, lida inclusive por visitantes não autenticados (tela de login). */
export interface BrandingDoc {
  primary: string;
  secondary: string;
  accent: string;
  danger: string;
  loginStyle: LoginBackgroundStyle;
  loginCorInicio: string;
  loginCorFim: string;
  atualizadoEm?: unknown;
  atualizadoPor?: string;
}

export type AlertaCriterio = "sem_treino_mes" | "sem_treino_30d" | "ate_x_treinos" | "ate_x_pontos";

/** configuracoes/informativo — padrão do Informativo do Ranking, definido pelo Administrador. */
/** "mes" = mês corrente (horário de Brasília), reinicia no dia 1º. */
export type RankingPeriodKey = "geral" | "trimestre" | "mes";

export interface RankingPeriodsConfigDoc {
  trimestre: {
    ativo: boolean;
    nome: string;
    inicio: string;
    fim: string;
  };
  geracaoPublicada?: string;
  /** @deprecated substituído por `mesesDesde`. */
  mesPublicado?: boolean;
  /**
   * Primeira competência ("YYYY-MM") com ranking mensal publicado. Existe só depois
   * de uma publicação completa que gerou os meses; a navegação vai daqui até o mês atual.
   */
  mesesDesde?: string;
  rankingAtualizadoEm?: unknown;
  rankingAtualizacaoModo?: "automatico" | "manual";
  rankingAtualizacaoOrigem?: string;
  atualizadoEm?: unknown;
  atualizadoPor?: string;
}

export interface RankingResultadoDoc extends AtletaPublicoDoc {
  periodoId: RankingPeriodKey;
  geracaoId: string;
  atletaId: string;
  treinos: number;
  km: number;
  /** Só no período "mes": competência "YYYY-MM" do resultado. */
  competencia?: string;
  /** Pontos de uma modalidade que o atleta já deixou (trocou de Bike para Corrida ou o contrário). */
  outraModalidade?: boolean;
  geradoEm: unknown;
}

export interface RankingVisibilityPeriodConfig {
  ativo: boolean;
  /** Datas civis inclusivas no formato yyyy-mm-dd. */
  inicio: string;
  fim: string;
  mensagem: string;
  /** Timestamps equivalentes usados pelas regras do Firestore. */
  inicioEm?: unknown;
  fimEm?: unknown;
}

export interface RankingVisibilityConfigDoc {
  /** Controle geral da presença do ranking no portal dos atletas. */
  exibirParaAtletas: boolean;
  corrida: RankingVisibilityPeriodConfig;
  bicicleta: RankingVisibilityPeriodConfig;
  atualizadoEm?: unknown;
  atualizadoPor?: string;
}

export interface TermosProgramaDoc {
  titulo: string;
  conteudo: string;
  ativo: boolean;
  versao: number;
  atualizadoEm?: unknown;
  atualizadoPor?: string;
}

export type TipoDocumentoPrograma = "regulamento" | "termo_responsabilidade";

export type DocumentoProgramaId =
  | "corrida_regulamento"
  | "corrida_termo_responsabilidade"
  | "bicicleta_regulamento"
  | "bicicleta_termo_responsabilidade";

/** Documento jurídico/operacional versionado e específico de uma modalidade. */
export interface DocumentoProgramaDoc {
  id: DocumentoProgramaId;
  modalidade: Modalidade;
  tipo: TipoDocumentoPrograma;
  titulo: string;
  conteudo: string;
  ativo: boolean;
  versao: number;
  atualizadoEm?: unknown;
  atualizadoPor?: string;
}

/** Aceite individual de uma versão exata de um documento do programa. */
export interface AceiteDocumentoProgramaDoc {
  uid: string;
  atletaId: string;
  nome: string;
  email: string;
  documentoId: DocumentoProgramaId;
  modalidade: Modalidade;
  tipo: TipoDocumentoPrograma;
  titulo: string;
  conteudo: string;
  hashConteudo: string;
  versao: number;
  aceitoEm: unknown;
}

export interface AceiteTermosDoc {
  uid: string;
  atletaId: string;
  nome: string;
  email: string;
  versao: number;
  aceitoEm: unknown;
}

export interface InformativoConfigDoc {
  modalidade: "todos" | Modalidade;
  limite: number;
  paginasSeparadas: boolean;
  mostrarKpis: boolean;
  mostrarLegenda: boolean;
  mostrarTop3: boolean;
  mostrarAlertas: boolean;
  mostrarDemais: boolean;
  /** Esconde o top 3 do Ranking geral (eles já aparecem no pódio) — a tabela passa a começar no 4º. */
  ocultarTop3NoRanking?: boolean;
  alertaCriterio: AlertaCriterio;
  alertaValor: number;
  atualizadoEm?: unknown;
  atualizadoPor?: string;
}

export interface AuditoriaDoc {
  id: string;
  acao: string;
  entidade: string;
  entidadeId: string;
  dados?: Record<string, unknown>;
  criadoPor: string;
  criadoPorNome: string;
  criadoEm: unknown;
}
