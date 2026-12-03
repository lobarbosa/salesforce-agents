// Fila de tarefas: transições, bloqueio por papel e campos legíveis (lib/fila.ts).
import assert from "node:assert/strict";
import { acoesDisponiveis, bloqueioTarefa, camposLegiveis, proximoStatus } from "@/lib/fila";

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

caso("o andamento segue as transições permitidas", () => {
  assert.equal(proximoStatus("aberta", "iniciar"), "em_andamento");
  assert.equal(proximoStatus("aberta", "concluir"), "concluida");
  assert.equal(proximoStatus("em_andamento", "reabrir"), "aberta");
  assert.equal(proximoStatus("concluida", "reabrir"), "aberta");
  assert.equal(proximoStatus("cancelada", "reabrir"), "aberta");
});

caso("ação que não vale na situação é recusada", () => {
  assert.equal(proximoStatus("concluida", "concluir"), null);
  assert.equal(proximoStatus("concluida", "iniciar"), null);
  assert.equal(proximoStatus("cancelada", "cancelar"), null);
  assert.equal(proximoStatus("em_andamento", "iniciar"), null);
});

caso("a tela só oferece o que vale agora", () => {
  assert.deepEqual(acoesDisponiveis("concluida"), ["reabrir"]);
  assert.deepEqual(acoesDisponiveis("aberta").sort(), ["cancelar", "concluir", "iniciar"]);
});

caso("só o time financeiro age na fila do Financeiro", () => {
  assert.equal(bloqueioTarefa("financeiro", "admin"), null);
  assert.equal(bloqueioTarefa("financeiro", "financeiro"), null);
  assert.match(bloqueioTarefa("financeiro", "consultor")!, /time financeiro/);
});

caso("campos do agente viram texto legível; vazio some", () => {
  assert.deepEqual(camposLegiveis({ tipo_de_receita: "MRR", valor: 4000, escopo: "", ae: null }), [
    { chave: "Tipo de receita", valor: "MRR" },
    { chave: "Valor", valor: "4000" },
  ]);
  assert.deepEqual(camposLegiveis(null), []);
  assert.deepEqual(camposLegiveis([1, 2]), []);
});

console.log(falhas === 0 ? "\ntodos ok" : `\n${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
