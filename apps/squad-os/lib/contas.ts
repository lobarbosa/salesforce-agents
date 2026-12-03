import type { Role, StatusConta } from "@/lib/generated/prisma/client";

// Regras puras de contas a pagar — testadas em scripts/testa-contas.ts.
//
// Controles que o conselho exigiu para tirar o financeiro do ClickUp:
// - segregação de funções: quem lança a conta não aprova a própria conta;
// - alçada: admin aprova qualquer valor; o papel financeiro aprova só até
//   ALCADA_FINANCEIRO_ATE (em reais; vazio ou 0 = só admin aprova);
// - trilha imutável: toda ação vira um EventoConta (o banco recusa editar).

export type Acao = "aprovar" | "recusar" | "pagar" | "cancelar";

export interface ContaParaRegra {
  status: StatusConta;
  valor: number;
  lancadoPorEmail: string;
  /**
   * Quem corrigiu o valor enquanto a conta esperava aprovação (conta de
   * consumo gerada pela recorrência). Definir o valor equivale a lançar: essa
   * pessoa também não aprova.
   */
  valorAlteradoPor?: string[];
}

export interface QuemAge {
  role: Role;
  email: string;
}

export function alcadaFinanceiro(): number {
  const v = Number(process.env.ALCADA_FINANCEIRO_ATE ?? "0");
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** Motivo pelo qual a ação NÃO pode ser feita, ou null se pode. Texto pronto para a tela. */
export function bloqueio(acao: Acao, conta: ContaParaRegra, quem: QuemAge, alcada = alcadaFinanceiro()): string | null {
  const financeiro = quem.role === "admin" || quem.role === "financeiro";
  if (!financeiro) return "só o time financeiro age sobre contas a pagar";

  if (acao === "aprovar" || acao === "recusar") {
    if (conta.status !== "aguardando_aprovacao") return "esta conta não está aguardando aprovação";
    if (quem.email.toLowerCase() === conta.lancadoPorEmail.toLowerCase()) {
      return "quem lançou a conta não pode decidir sobre ela — outra pessoa precisa aprovar";
    }
    if ((conta.valorAlteradoPor ?? []).some((e) => e.toLowerCase() === quem.email.toLowerCase())) {
      return "quem corrigiu o valor não pode decidir sobre a conta — outra pessoa precisa aprovar";
    }
    if (quem.role === "financeiro" && conta.valor > alcada) {
      return alcada
        ? `acima da sua alçada (até ${formatarReais(alcada)}) — precisa de um admin`
        : "a aprovação é do admin (sem alçada configurada para o financeiro)";
    }
    return null;
  }
  if (acao === "pagar") {
    return conta.status === "aprovada" ? null : "só conta aprovada pode ser marcada como paga";
  }
  if (acao === "cancelar") {
    if (conta.status !== "aguardando_aprovacao" && conta.status !== "aprovada") {
      return "conta paga, recusada ou cancelada não pode ser cancelada";
    }
    return null;
  }
  return "ação desconhecida";
}

/**
 * Documento fiscal: anexa ou troca só enquanto a conta espera aprovação. Na
 * conta já aprovada, só o primeiro anexo (estava "sem documento") — trocar o
 * documento depois que alguém aprovou com base nele trocaria o que foi
 * aprovado. Paga, recusada e cancelada não mudam mais. Null = pode.
 */
export function bloqueioDocumento(status: StatusConta, temDocumento: boolean): string | null {
  if (status === "aguardando_aprovacao") return null;
  if (status === "aprovada" && !temDocumento) return null;
  if (status === "aprovada") return "conta já aprovada: o documento que foi aprovado não pode ser trocado";
  return "conta paga, recusada ou cancelada não recebe documento novo";
}

/** Valor só muda enquanto ninguém aprovou (é o que se aprova). Null = pode. */
export function bloqueioValor(status: StatusConta): string | null {
  return status === "aguardando_aprovacao" ? null : "o valor só pode ser corrigido enquanto a conta aguarda aprovação";
}

export const PROXIMO_STATUS: Record<Acao, StatusConta> = {
  aprovar: "aprovada",
  recusar: "recusada",
  pagar: "paga",
  cancelar: "cancelada",
};

export const ROTULO_STATUS: Record<StatusConta, string> = {
  aguardando_aprovacao: "aguardando aprovação",
  aprovada: "aprovada, a pagar",
  recusada: "recusada",
  paga: "paga",
  cancelada: "cancelada",
};

/** Lê valor digitado em reais: "1.234,56", "1234,56", "1234.56", "R$ 1.234". null se inválido. */
export function lerReais(entrada: string): number | null {
  let s = entrada.replace(/r\$\s*/i, "").replace(/\s+/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const v = Number(s);
  return v > 0 ? Math.round(v * 100) / 100 : null;
}

/** Encargo digitado (juros, multa, desconto): vazio ou "0,00" = 0; negativo ou ilegível = null. */
export function lerEncargo(entrada: string): number | null {
  const s = entrada.trim();
  if (!s) return 0;
  const v = lerReais(s);
  if (v !== null) return v;
  return /^(r\$\s*)?0+([.,]0+)?$/i.test(s) ? 0 : null;
}

export interface Encargos {
  juros: number;
  multa: number;
  desconto: number;
}

export const SEM_ENCARGOS: Encargos = { juros: 0, multa: 0, desconto: 0 };

/** O que saiu do caixa: valor lançado + juros + multa − desconto (em centavos, sem erro de ponto flutuante). */
export function valorPago(valor: number, e: Encargos = SEM_ENCARGOS): number {
  const c = (n: number) => Math.round(n * 100);
  return (c(valor) + c(e.juros) + c(e.multa) - c(e.desconto)) / 100;
}

/** Motivo pelo qual os encargos não valem, ou null. O total pago precisa continuar positivo. */
export function bloqueioEncargos(valor: number, e: Encargos): string | null {
  if (valorPago(valor, e) <= 0) return "o desconto não pode ser igual ou maior que o valor da conta";
  return null;
}

/** Linha da trilha: "Pago R$ 1.100,00 (valor R$ 1.000,00 + juros R$ 70,00 + multa R$ 30,00)"; sem encargos, vazio. */
export function descreverPagamento(valor: number, e: Encargos): string {
  const partes = [
    e.juros ? `+ juros ${formatarReais(e.juros)}` : "",
    e.multa ? `+ multa ${formatarReais(e.multa)}` : "",
    e.desconto ? `− desconto ${formatarReais(e.desconto)}` : "",
  ].filter(Boolean);
  if (!partes.length) return "";
  return `Pago ${formatarReais(valorPago(valor, e))} (valor ${formatarReais(valor)} ${partes.join(" ")})`;
}

export function formatarReais(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** "R$ 12,3 mil" em vez de "R$ 12.345,67" — rótulo de gráfico, não extrato. */
export function formatarReaisCompacto(v: number): string {
  const sinal = v < 0 ? "-" : "";
  const abs = Math.abs(v);
  if (abs >= 1000) return `${sinal}R$ ${(abs / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `${sinal}R$ ${abs.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
}

/** "vence hoje", "vence em 3 dias", "vencida há 2 dias" — situação por texto, não só cor. */
export function prazo(vencimento: string, hoje: string): { texto: string; vencida: boolean; urgente: boolean } {
  const dias = Math.round((Date.parse(`${vencimento}T00:00:00Z`) - Date.parse(`${hoje}T00:00:00Z`)) / 86_400_000);
  if (dias < 0) return { texto: `vencida há ${-dias} dia${dias === -1 ? "" : "s"}`, vencida: true, urgente: true };
  if (dias === 0) return { texto: "vence hoje", vencida: false, urgente: true };
  return { texto: `vence em ${dias} dia${dias === 1 ? "" : "s"}`, vencida: false, urgente: dias <= 3 };
}
