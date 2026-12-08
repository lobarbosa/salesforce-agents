import { formatarReais, lerReais } from "@/lib/contas";

// Faturamento previsto por contrato assinado: regras puras (lib/faturamento-data.ts faz o banco;
// scripts/testa-faturamento.ts testa). O financeiro registra o contrato assinado na tarefa da fila com as parcelas
// do contrato; só então a previsão entra no fluxo de caixa (decisão do CEO, 08/12/2026).

export interface ParcelaEntrada {
  valor: number;
  /** YYYY-MM-DD; vazio na sugestão quando o contrato não fixa a data (ex.: "na entrega") — a pessoa preenche. */
  vencimento: string;
}

export interface RegistroEntrada {
  assinadoEm: string;
  tomador: string;
  parcelas: { valor: string | number; vencimento: string }[];
  /** A soma das parcelas difere do valor da venda e a pessoa confirmou que o contrato é assim. */
  confirmarDiferenca?: boolean;
}

export const MAX_PARCELAS = 60;
export const TOLERANCIA_SOMA = 0.05;

export function dataValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Soma `n` meses; dia 31 em mês curto vira o último dia do mês. */
export function somarMeses(dia: string, n: number): string {
  const [a, m, d] = dia.split("-").map(Number);
  const total = m - 1 + n;
  const ano = a + Math.floor(total / 12);
  const mes = ((total % 12) + 12) % 12;
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return `${String(ano).padStart(4, "0")}-${String(mes + 1).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

/** Divide em `n` partes em centavos; o resto vai para a última, então a soma é exata. */
export function dividirEmParcelas(valor: number, n: number): number[] {
  const cents = Math.round(valor * 100);
  const base = Math.floor(cents / n);
  const partes = Array.from({ length: n }, () => base);
  partes[n - 1] += cents - base * n;
  return partes.map((c) => c / 100);
}

/**
 * Parcelas sugeridas pela condição de parcelamento da oportunidade (Salesforce), a partir da data de assinatura —
 * é só um ponto de partida: o vencimento que vale é o do contrato, que a pessoa confere e corrige.
 */
export function sugerirParcelas(condicao: string | null | undefined, valor: number, assinadoEm: string): ParcelaEntrada[] {
  if (!dataValida(assinadoEm) || !(valor > 0)) return [];
  const c = (condicao ?? "").trim();
  if (c === "À vista") return [{ valor, vencimento: assinadoEm }];
  const m = /^(\d{1,2})x$/i.exec(c);
  if (m) {
    const n = Number(m[1]);
    if (n < 2 || n > 12) return [];
    return dividirEmParcelas(valor, n).map((v, i) => ({ valor: v, vencimento: somarMeses(assinadoEm, i) }));
  }
  const pct = /^(\d{2})% na entrada, (\d{2})% na entrega$/.exec(c);
  if (pct) {
    const [entrada, entrega] = [Number(pct[1]), Number(pct[2])];
    if (entrada + entrega !== 100) return [];
    const e = Math.round((valor * entrada) / 100 * 100) / 100;
    return [
      { valor: e, vencimento: assinadoEm },
      { valor: Math.round((valor - e) * 100) / 100, vencimento: "" },   // a entrega depende do contrato
    ];
  }
  return [];
}

/** Valida o registro. `valorVenda` = valor da oportunidade (null = desconhecido). `hoje` YYYY-MM-DD. */
export function validarRegistro(
  e: RegistroEntrada,
  valorVenda: number | null,
  hoje: string
): { erro: string } | { dados: { assinadoEm: string; tomador: string; parcelas: ParcelaEntrada[]; soma: number } } {
  if (!dataValida(e.assinadoEm)) return { erro: "data de assinatura inválida" };
  if (e.assinadoEm > hoje) return { erro: "a data de assinatura não pode ser futura" };
  const tomador = String(e.tomador ?? "").trim().slice(0, 120);
  if (!tomador) return { erro: "informe o cliente como aparece na nota fiscal (razão social)" };
  if (!Array.isArray(e.parcelas) || e.parcelas.length < 1) return { erro: "informe ao menos uma parcela" };
  if (e.parcelas.length > MAX_PARCELAS) return { erro: `no máximo ${MAX_PARCELAS} parcelas` };
  const parcelas: ParcelaEntrada[] = [];
  for (const [i, p] of e.parcelas.entries()) {
    const valor = typeof p.valor === "number" ? (p.valor > 0 ? Math.round(p.valor * 100) / 100 : null) : lerReais(String(p.valor ?? "").slice(0, 30));
    if (valor === null) return { erro: `parcela ${i + 1}: valor inválido — use 1.234,56` };
    if (!dataValida(String(p.vencimento ?? ""))) return { erro: `parcela ${i + 1}: informe o vencimento do contrato` };
    parcelas.push({ valor, vencimento: p.vencimento });
  }
  parcelas.sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const soma = parcelas.reduce((s, p) => s + Math.round(p.valor * 100), 0) / 100;
  if (valorVenda !== null && Math.abs(soma - valorVenda) > TOLERANCIA_SOMA && !e.confirmarDiferenca) {
    return {
      erro: `a soma das parcelas (${formatarReais(soma)}) difere do valor da venda (${formatarReais(valorVenda)}) — confirme que o contrato tem esse valor`,
    };
  }
  return { dados: { assinadoEm: e.assinadoEm, tomador, parcelas, soma } };
}

/** Razão social, entre as que já saíram em nota, que mais parece o nome do cliente no Salesforce (ou ""). */
export function sugerirTomador(nomeCliente: string, tomadores: string[]): string {
  const limpo = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\(.*?\)/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const nome = limpo(nomeCliente);
  if (!nome) return "";
  const achados = tomadores.filter((t) => {
    const x = limpo(t);
    return x === nome || x.startsWith(`${nome} `);
  });
  return achados.length === 1 ? achados[0] : "";
}
