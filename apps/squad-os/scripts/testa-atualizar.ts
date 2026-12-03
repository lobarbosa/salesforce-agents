// "Atualizar agora": estado e bloqueios do pedido (lib/atualizar.ts).
import assert from "node:assert/strict";
import { bloqueioPedido, estadoDoPedido, pedidoEmAberto, type PedidoLinha } from "@/lib/atualizar";

let falhas = 0;
function caso(nome: string, fn: () => void) {
  try {
    fn();
    console.log(`ok    ${nome}`);
  } catch (e) {
    falhas++;
    console.log(`FALHA ${nome}\n        ${(e as Error).message.split("\n")[0]}`);
  }
}

const agora = new Date("2026-12-03T17:00:00Z");
const min = (m: number) => new Date(agora.getTime() - m * 60_000);
const p = (x: Partial<PedidoLinha> = {}): PedidoLinha => ({
  id: "a",
  pedidoEm: min(2),
  iniciadoEm: null,
  atendidoEm: null,
  resultado: null,
  detalhe: "",
  ...x,
});

caso("sem pedido: ocioso", () => assert.equal(estadoDoPedido(null, agora).estado, "ocioso"));

caso("aguardando, rodando e sem resposta", () => {
  assert.equal(estadoDoPedido(p(), agora).estado, "aguardando");
  assert.equal(estadoDoPedido(p({ iniciadoEm: min(1) }), agora).estado, "rodando");
  assert.equal(estadoDoPedido(p({ pedidoEm: min(16) }), agora).estado, "sem_resposta");
});

caso("atendido vira ok ou erro com o detalhe", () => {
  assert.equal(estadoDoPedido(p({ atendidoEm: min(0), resultado: "ok" }), agora).estado, "ok");
  const e = estadoDoPedido(p({ atendidoEm: min(0), resultado: "erro", detalhe: "falhou" }), agora);
  assert.equal(e.estado, "erro");
  assert.equal(e.estado === "erro" && e.detalhe, "falhou");
});

caso("pedido em aberto não cria outro; sem resposta deixa pedir de novo", () => {
  assert.equal(pedidoEmAberto(p(), agora), true);
  assert.equal(pedidoEmAberto(p({ pedidoEm: min(16) }), agora), false);
  assert.equal(pedidoEmAberto(null, agora), false);
});

caso("logo depois de atualizar, espera um minuto", () => {
  assert.match(bloqueioPedido(p({ atendidoEm: new Date(agora.getTime() - 20_000), resultado: "ok" }), agora)!, /espere/);
  assert.equal(bloqueioPedido(p({ atendidoEm: min(5), resultado: "ok" }), agora), null);
  assert.equal(bloqueioPedido(null, agora), null);
});

console.log(falhas === 0 ? "\ntodos ok" : `\n${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
