// Fila de tarefas das áreas: regras puras (lib/fila-data.ts faz o banco; scripts/testa-fila-tarefas.ts testa).
// Os agentes criam as tarefas (integrations/filas.py, konecta-agents); a pessoa muda o andamento e comenta.

export type StatusTarefa = "aberta" | "em_andamento" | "concluida" | "cancelada";
export type AcaoTarefa = "iniciar" | "concluir" | "cancelar" | "reabrir";

export const ROTULO_STATUS_TAREFA: Record<StatusTarefa, string> = {
  aberta: "aberta",
  em_andamento: "em andamento",
  concluida: "concluída",
  cancelada: "cancelada",
};

export const ROTULO_ACAO_TAREFA: Record<AcaoTarefa, string> = {
  iniciar: "Começar",
  concluir: "Concluir",
  cancelar: "Cancelar",
  reabrir: "Reabrir",
};

export const ROTULO_PRIORIDADE: Record<string, string> = { urgente: "urgente", alta: "alta", normal: "normal", baixa: "baixa" };

export const ROTULO_TIPO: Record<string, string> = {
  contrato: "Contrato a elaborar",
  faturamento: "Revisão de faturamento",
};

/** Para onde cada ação leva, a partir de cada situação. Ação fora daqui é recusada. */
const TRANSICOES: Record<StatusTarefa, Partial<Record<AcaoTarefa, StatusTarefa>>> = {
  aberta: { iniciar: "em_andamento", concluir: "concluida", cancelar: "cancelada" },
  em_andamento: { concluir: "concluida", cancelar: "cancelada", reabrir: "aberta" },
  concluida: { reabrir: "aberta" },
  cancelada: { reabrir: "aberta" },
};

export function acoesDisponiveis(status: StatusTarefa): AcaoTarefa[] {
  return Object.keys(TRANSICOES[status]) as AcaoTarefa[];
}

export function proximoStatus(status: StatusTarefa, acao: AcaoTarefa): StatusTarefa | null {
  return TRANSICOES[status]?.[acao] ?? null;
}

/** Motivo pelo qual a pessoa não pode agir (só o time financeiro mexe na fila do Financeiro), ou null. */
export function bloqueioTarefa(area: string, role: string): string | null {
  if (area === "financeiro" && role !== "admin" && role !== "financeiro") return "só o time financeiro age na fila do Financeiro";
  return null;
}

export const ABERTAS: StatusTarefa[] = ["aberta", "em_andamento"];

/** Campos que o agente guardou na tarefa, prontos para mostrar: chave legível e valor em texto. Vazio some. */
export function camposLegiveis(campos: unknown): { chave: string; valor: string }[] {
  if (!campos || typeof campos !== "object" || Array.isArray(campos)) return [];
  const rotulo = (k: string) => k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  return Object.entries(campos as Record<string, unknown>)
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
    .map(([k, v]) => ({ chave: rotulo(k), valor: typeof v === "object" ? JSON.stringify(v) : String(v) }));
}
