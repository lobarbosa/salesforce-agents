import { prisma } from "@/lib/prisma";
import { bloqueioTarefa } from "@/lib/fila";
import { formatarReais } from "@/lib/contas";
import { chaveDia } from "@/lib/horas";
import { notasEmitidas } from "@/lib/ops";
import { validarRegistro, type RegistroEntrada } from "@/lib/faturamento";

// Registro do contrato assinado (parcelas com os vencimentos do contrato) a partir da tarefa de contrato da fila.
// Tudo numa transação: parcelas + conclusão da tarefa + trilha. Desfazer cancela as parcelas e reabre a tarefa.

export interface ParcelaVista {
  id: string;
  numero: number;
  total: number;
  valor: number;
  vencimento: string;
  tomador: string;
  assinadoEm: string;
  registradoPorEmail: string;
}

interface Quem {
  role: string;
  email: string;
}

const dia = (d: Date) => d.toISOString().slice(0, 10);
const dataBr = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

export async function parcelasDaTarefa(tarefaId: string): Promise<ParcelaVista[]> {
  const rows = await prisma.faturamentoPrevisto.findMany({ where: { tarefaId, canceladoEm: null }, orderBy: { numero: "asc" } });
  return rows.map((r) => ({
    id: r.id,
    numero: r.numero,
    total: r.total,
    valor: Number(r.valor),
    vencimento: dia(r.vencimento),
    tomador: r.tomador,
    assinadoEm: dia(r.assinadoEm),
    registradoPorEmail: r.registradoPorEmail,
  }));
}

/** Razões sociais que já saíram em NFS-e (para sugerir o cliente "como na nota"). Vazio se as notas não chegam. */
export async function tomadoresConhecidos(): Promise<string[]> {
  const n = await notasEmitidas().catch(() => null);
  const nomes = (n?.notas ?? []).map((x) => String(x.cliente ?? "").trim()).filter(Boolean);
  return [...new Set(nomes)].sort();
}

export async function registrarContratoAssinado(
  tarefaId: string,
  entrada: RegistroEntrada,
  quem: Quem
): Promise<{ ok: true } | { erro: string; status: number }> {
  return prisma.$transaction(async (tx) => {
    const t = await tx.filaTarefa.findUnique({ where: { id: tarefaId } });
    if (!t || t.tipo !== "contrato") return { erro: "tarefa de contrato não encontrada", status: 404 };
    const bloqueio = bloqueioTarefa(t.area, quem.role);
    if (bloqueio) return { erro: bloqueio, status: 403 };
    if (t.status !== "aberta" && t.status !== "em_andamento") {
      return { erro: "esta tarefa já está encerrada — desfaça o registro antes de registrar de novo", status: 409 };
    }
    if (!t.refExterna) return { erro: "a tarefa não tem a oportunidade do Salesforce — não dá para registrar", status: 400 };
    const ja = await tx.faturamentoPrevisto.count({ where: { oppId: t.refExterna, canceladoEm: null } });
    if (ja > 0) return { erro: "este contrato já tem parcelas registradas", status: 409 };

    const campos = (t.campos && typeof t.campos === "object" && !Array.isArray(t.campos) ? t.campos : {}) as Record<string, unknown>;
    const venda = Number(campos.valor);
    const v = validarRegistro(entrada, venda > 0 ? venda : null, chaveDia(new Date()));
    if ("erro" in v) return { erro: v.erro, status: 400 };

    const { assinadoEm, tomador, parcelas, soma } = v.dados;
    const agora = new Date();
    const r = await tx.filaTarefa.updateMany({
      where: { id: tarefaId, status: t.status },
      data: { status: "concluida", concluidoEm: agora, concluidoPorEmail: quem.email, atualizadoEm: agora },
    });
    if (r.count === 0) return { erro: "outra pessoa mudou esta tarefa agora — recarregue", status: 409 };
    await tx.faturamentoPrevisto.createMany({
      data: parcelas.map((p, i) => ({
        oppId: t.refExterna as string,
        tarefaId,
        cliente: String(campos.cliente ?? ""),
        tomador,
        numero: i + 1,
        total: parcelas.length,
        valor: p.valor,
        vencimento: new Date(`${p.vencimento}T00:00:00Z`),
        assinadoEm: new Date(`${assinadoEm}T00:00:00Z`),
        registradoPorEmail: quem.email,
      })),
    });
    const lista = parcelas.map((p, i) => `${i + 1}/${parcelas.length} ${formatarReais(p.valor)} em ${dataBr(p.vencimento)}`).join("; ");
    await tx.filaEvento.create({
      data: {
        tarefaId,
        acao: "concluida",
        por: quem.email,
        comentario: `Contrato assinado em ${dataBr(assinadoEm)} (${formatarReais(soma)}, cliente na nota: ${tomador}). Parcelas: ${lista}`.slice(0, 1000),
      },
    });
    return { ok: true as const };
  });
}

export async function desfazerRegistroContrato(
  tarefaId: string,
  motivo: string,
  quem: Quem
): Promise<{ ok: true } | { erro: string; status: number }> {
  const m = motivo.trim().slice(0, 300);
  if (!m) return { erro: "diga o motivo de desfazer o registro", status: 400 };
  return prisma.$transaction(async (tx) => {
    const t = await tx.filaTarefa.findUnique({ where: { id: tarefaId } });
    if (!t || t.tipo !== "contrato") return { erro: "tarefa de contrato não encontrada", status: 404 };
    const bloqueio = bloqueioTarefa(t.area, quem.role);
    if (bloqueio) return { erro: bloqueio, status: 403 };
    const agora = new Date();
    const r = await tx.faturamentoPrevisto.updateMany({
      where: { tarefaId, canceladoEm: null },
      data: { canceladoEm: agora, canceladoPorEmail: quem.email, cancelamentoMotivo: m },
    });
    if (r.count === 0) return { erro: "não há registro de contrato para desfazer", status: 404 };
    await tx.filaTarefa.update({
      where: { id: tarefaId },
      data: { status: "aberta", concluidoEm: null, concluidoPorEmail: null, atualizadoEm: agora },
    });
    await tx.filaEvento.create({
      data: { tarefaId, acao: "aberta", por: quem.email, comentario: `Registro do contrato desfeito (${r.count} parcelas): ${m}` },
    });
    return { ok: true as const };
  });
}
