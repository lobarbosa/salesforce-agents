// "Atualizar agora": regras puras do pedido de atualização (lib/atualizar-data.ts
// faz o banco; scripts/testa-atualizar.ts testa isto). O pedido é atendido pelo
// runner da VM, que confere a fila a cada minuto.

export const AGENTE_NOTAS = "accounting_reconciliation_agent";
/** Sem resposta depois disso, a tela avisa que a VM não respondeu (runner parado). */
export const LIMITE_SEM_RESPOSTA_MIN = 15;
/** Depois de uma atualização concluída, espera um pouco antes de aceitar outra. */
export const INTERVALO_MIN_SEG = 60;

export interface PedidoLinha {
  id: string;
  pedidoEm: Date;
  iniciadoEm: Date | null;
  atendidoEm: Date | null;
  resultado: string | null;
  detalhe: string;
}

export type EstadoPedido =
  | { estado: "ocioso" }
  | { estado: "aguardando" | "rodando"; pedidoEm: string }
  | { estado: "sem_resposta"; pedidoEm: string }
  | { estado: "ok" | "erro"; pedidoEm: string; atendidoEm: string; detalhe: string };

/** Estado do último pedido, para a tela decidir o que mostrar. */
export function estadoDoPedido(p: PedidoLinha | null, agora: Date): EstadoPedido {
  if (!p) return { estado: "ocioso" };
  const pedidoEm = p.pedidoEm.toISOString();
  if (p.atendidoEm) {
    const ok = p.resultado === "ok";
    return { estado: ok ? "ok" : "erro", pedidoEm, atendidoEm: p.atendidoEm.toISOString(), detalhe: p.detalhe };
  }
  const minutos = (agora.getTime() - p.pedidoEm.getTime()) / 60_000;
  if (minutos > LIMITE_SEM_RESPOSTA_MIN) return { estado: "sem_resposta", pedidoEm };
  return { estado: p.iniciadoEm ? "rodando" : "aguardando", pedidoEm };
}

/** Motivo para recusar um pedido novo, ou null. Pedido pendente reaproveita o existente (não é erro). */
export function bloqueioPedido(p: PedidoLinha | null, agora: Date): string | null {
  if (!p?.atendidoEm) return null;
  const seg = (agora.getTime() - p.atendidoEm.getTime()) / 1000;
  return seg < INTERVALO_MIN_SEG ? "acabou de atualizar — espere um minuto para pedir de novo" : null;
}

/** Há pedido ainda em aberto e dentro do prazo: não cria outro, mostra o que já existe. */
export function pedidoEmAberto(p: PedidoLinha | null, agora: Date): boolean {
  const e = estadoDoPedido(p, agora).estado;
  return e === "aguardando" || e === "rodando";
}
