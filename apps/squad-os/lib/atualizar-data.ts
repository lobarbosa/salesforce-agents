import { prisma } from "@/lib/prisma";
import {
  AGENTE_NOTAS,
  bloqueioPedido,
  estadoDoPedido,
  pedidoEmAberto,
  type EstadoPedido,
  type PedidoLinha,
} from "@/lib/atualizar";

// Banco do "Atualizar agora": grava o pedido; a VM atende (integrations/pedidos.py).

async function ultimo(agente: string): Promise<PedidoLinha | null> {
  return prisma.pedidoAtualizacao.findFirst({ where: { agente }, orderBy: { pedidoEm: "desc" } });
}

export async function estadoAtual(agente = AGENTE_NOTAS): Promise<EstadoPedido> {
  return estadoDoPedido(await ultimo(agente), new Date());
}

/** Pede a atualização. Com pedido ainda aberto, devolve o estado dele em vez de criar outro. */
export async function pedirAtualizacao(
  porEmail: string,
  agente = AGENTE_NOTAS
): Promise<{ estado: EstadoPedido } | { erro: string; status: number }> {
  const agora = new Date();
  const p = await ultimo(agente);
  if (pedidoEmAberto(p, agora)) return { estado: estadoDoPedido(p, agora) };
  const motivo = bloqueioPedido(p, agora);
  if (motivo) return { erro: motivo, status: 429 };
  const novo = await prisma.pedidoAtualizacao.create({ data: { agente, pedidoPorEmail: porEmail } });
  return { estado: estadoDoPedido(novo, agora) };
}
