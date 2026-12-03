import { prisma } from "@/lib/prisma";
import { acoesDisponiveis, bloqueioTarefa, proximoStatus, type AcaoTarefa, type StatusTarefa } from "@/lib/fila";

// Leitura e andamento da fila de tarefas. Quem cria a tarefa é o agente (service key); aqui a pessoa
// começa, conclui, cancela, reabre e comenta — tudo vira evento na trilha.

export interface TarefaVista {
  id: string;
  area: string;
  tipo: string;
  titulo: string;
  descricao: string;
  status: StatusTarefa;
  prioridade: string;
  campos: Record<string, unknown>;
  responsavelEmail: string | null;
  vencimento: string | null;
  criadoPor: string;
  criadoEm: string;
  concluidoEm: string | null;
  concluidoPorEmail: string | null;
}

export interface EventoTarefa {
  acao: string;
  por: string;
  comentario: string;
  em: string;
}

type Linha = Awaited<ReturnType<typeof prisma.filaTarefa.findFirstOrThrow>>;

export function paraVista(t: Linha): TarefaVista {
  return {
    id: t.id,
    area: t.area,
    tipo: t.tipo,
    titulo: t.titulo,
    descricao: t.descricao,
    status: t.status as StatusTarefa,
    prioridade: t.prioridade,
    campos: (t.campos && typeof t.campos === "object" && !Array.isArray(t.campos) ? t.campos : {}) as Record<string, unknown>,
    responsavelEmail: t.responsavelEmail,
    vencimento: t.vencimento?.toISOString().slice(0, 10) ?? null,
    criadoPor: t.criadoPor,
    criadoEm: t.criadoEm.toISOString(),
    concluidoEm: t.concluidoEm?.toISOString() ?? null,
    concluidoPorEmail: t.concluidoPorEmail,
  };
}

const ORDEM_PRIORIDADE = ["urgente", "alta", "normal", "baixa"];

export async function listarTarefas(area: string): Promise<TarefaVista[]> {
  const linhas = await prisma.filaTarefa.findMany({ where: { area }, orderBy: { criadoEm: "desc" }, take: 500 });
  return linhas
    .map(paraVista)
    .sort((a, b) => {
      const aberta = (t: TarefaVista) => (t.status === "aberta" || t.status === "em_andamento" ? 0 : 1);
      return aberta(a) - aberta(b) || ORDEM_PRIORIDADE.indexOf(a.prioridade) - ORDEM_PRIORIDADE.indexOf(b.prioridade);
    });
}

export async function eventosDa(tarefaId: string): Promise<EventoTarefa[]> {
  const ev = await prisma.filaEvento.findMany({ where: { tarefaId }, orderBy: { em: "asc" } });
  return ev.map((e) => ({ acao: e.acao, por: e.por, comentario: e.comentario, em: e.em.toISOString() }));
}

export async function detalhe(id: string): Promise<{ tarefa: TarefaVista; eventos: EventoTarefa[] } | null> {
  const t = await prisma.filaTarefa.findUnique({ where: { id } });
  if (!t) return null;
  return { tarefa: paraVista(t), eventos: await eventosDa(id) };
}

interface Quem {
  role: string;
  email: string;
}

/**
 * Muda o andamento. Compare-and-set no status lido: se outra pessoa agiu no meio do caminho, nada muda
 * e a tela recebe o conflito.
 */
export async function agirNaTarefa(
  id: string,
  acao: AcaoTarefa,
  quem: Quem,
  comentario: string
): Promise<{ tarefa: TarefaVista } | { erro: string; status: number }> {
  return prisma.$transaction(async (tx) => {
    const t = await tx.filaTarefa.findUnique({ where: { id } });
    if (!t) return { erro: "tarefa não encontrada", status: 404 };
    const bloqueio = bloqueioTarefa(t.area, quem.role);
    if (bloqueio) return { erro: bloqueio, status: 403 };
    const atual = t.status as StatusTarefa;
    const novo = proximoStatus(atual, acao);
    if (!novo) return { erro: `esta tarefa está ${atual.replace("_", " ")} — a ação não vale agora`, status: 409 };

    const agora = new Date();
    const dados =
      novo === "concluida"
        ? { status: novo, concluidoEm: agora, concluidoPorEmail: quem.email, atualizadoEm: agora }
        : { status: novo, concluidoEm: null, concluidoPorEmail: null, atualizadoEm: agora };
    // iniciar: quem começa fica como responsável (se ainda não havia).
    const responsavel = acao === "iniciar" && !t.responsavelEmail ? { responsavelEmail: quem.email } : {};
    const r = await tx.filaTarefa.updateMany({ where: { id, status: t.status }, data: { ...dados, ...responsavel } });
    if (r.count === 0) return { erro: "outra pessoa mudou esta tarefa agora — recarregue", status: 409 };
    await tx.filaEvento.create({ data: { tarefaId: id, acao: novo, por: quem.email, comentario } });
    return { tarefa: paraVista(await tx.filaTarefa.findUniqueOrThrow({ where: { id } })) };
  });
}

export async function comentarTarefa(id: string, quem: Quem, comentario: string): Promise<{ ok: true } | { erro: string; status: number }> {
  const t = await prisma.filaTarefa.findUnique({ where: { id }, select: { area: true } });
  if (!t) return { erro: "tarefa não encontrada", status: 404 };
  const bloqueio = bloqueioTarefa(t.area, quem.role);
  if (bloqueio) return { erro: bloqueio, status: 403 };
  if (!comentario.trim()) return { erro: "escreva o comentário", status: 400 };
  await prisma.filaEvento.create({ data: { tarefaId: id, acao: "comentario", por: quem.email, comentario: comentario.trim().slice(0, 1000) } });
  return { ok: true };
}

export { acoesDisponiveis };
