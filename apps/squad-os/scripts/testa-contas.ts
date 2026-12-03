// Regras de contas a pagar (lib/contas.ts): segregação, alçada, transições.
import assert from "node:assert/strict";
import {
  bloqueio,
  bloqueioEncargos,
  descreverPagamento,
  lerEncargo,
  lerReais,
  prazo,
  valorPago,
  type ContaParaRegra,
} from "@/lib/contas";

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

const conta = (p: Partial<ContaParaRegra> = {}): ContaParaRegra => ({
  status: "aguardando_aprovacao",
  valor: 1000,
  lancadoPorEmail: "ana@acxya.com",
  ...p,
});
const admin = { role: "admin" as const, email: "ceo@acxya.com" };
const fin = { role: "financeiro" as const, email: "bia@acxya.com" };

caso("quem lancou nao aprova a propria conta (segregacao)", () => {
  assert.match(bloqueio("aprovar", conta({ lancadoPorEmail: "CEO@acxya.com" }), admin, 0)!, /quem lançou/);
  assert.match(bloqueio("recusar", conta({ lancadoPorEmail: "bia@acxya.com" }), fin, 5000)!, /quem lançou/);
});

caso("admin aprova qualquer valor de conta alheia", () => {
  assert.equal(bloqueio("aprovar", conta({ valor: 999999 }), admin, 0), null);
});

caso("financeiro aprova so ate a alcada", () => {
  assert.equal(bloqueio("aprovar", conta({ valor: 5000 }), fin, 5000), null);
  assert.match(bloqueio("aprovar", conta({ valor: 5000.01 }), fin, 5000)!, /alçada/);
  assert.match(bloqueio("aprovar", conta({ valor: 1 }), fin, 0)!, /admin/);
});

caso("consultor e cliente nao agem", () => {
  assert.match(bloqueio("pagar", conta({ status: "aprovada" }), { role: "consultor", email: "x@a" }, 0)!, /financeiro/);
  assert.match(bloqueio("cancelar", conta(), { role: "cliente", email: "y@a" }, 0)!, /financeiro/);
});

caso("transicoes validas", () => {
  assert.match(bloqueio("pagar", conta(), admin, 0)!, /aprovada/);
  assert.equal(bloqueio("pagar", conta({ status: "aprovada" }), fin, 0), null);
  assert.match(bloqueio("aprovar", conta({ status: "paga" }), admin, 0)!, /não está aguardando/);
  assert.equal(bloqueio("cancelar", conta({ status: "aprovada" }), fin, 0), null);
  assert.match(bloqueio("cancelar", conta({ status: "paga" }), admin, 0)!, /não pode ser cancelada/);
});

caso("valor em reais digitado", () => {
  assert.equal(lerReais("1.234,56"), 1234.56);
  assert.equal(lerReais("R$ 1.234"), 1234);
  assert.equal(lerReais("1234.5"), 1234.5);
  assert.equal(lerReais("89,9"), 89.9);
  assert.equal(lerReais("0"), null);
  assert.equal(lerReais("abc"), null);
  assert.equal(lerReais("1,234,5"), null);
});

caso("prazo por texto", () => {
  assert.deepEqual(prazo("2026-09-27", "2026-09-27"), { texto: "vence hoje", vencida: false, urgente: true });
  assert.equal(prazo("2026-09-30", "2026-09-27").texto, "vence em 3 dias");
  assert.equal(prazo("2026-09-26", "2026-09-27").texto, "vencida há 1 dia");
  assert.equal(prazo("2026-10-10", "2026-09-27").urgente, false);
});

caso("juros e multa somam ao valor pago sem mexer no valor lançado", () => {
  assert.equal(valorPago(227.98, { juros: 0, multa: 0, desconto: 0 }), 227.98);
  assert.equal(valorPago(1000, { juros: 70.1, multa: 29.9, desconto: 0 }), 1100);
  assert.equal(valorPago(0.1, { juros: 0.2, multa: 0, desconto: 0 }), 0.3); // sem erro de ponto flutuante
  assert.equal(valorPago(1000, { juros: 0, multa: 0, desconto: 50 }), 950);
});

caso("encargo: vazio e zero valem 0; negativo e texto são recusados", () => {
  assert.equal(lerEncargo(""), 0);
  assert.equal(lerEncargo("0,00"), 0);
  assert.equal(lerEncargo("R$ 0"), 0);
  assert.equal(lerEncargo("1.234,56"), 1234.56);
  assert.equal(lerEncargo("-5"), null);
  assert.equal(lerEncargo("abc"), null);
});

caso("desconto não pode zerar o pagamento; a trilha descreve o que foi pago", () => {
  assert.match(bloqueioEncargos(100, { juros: 0, multa: 0, desconto: 100 })!, /desconto/);
  assert.equal(bloqueioEncargos(100, { juros: 0, multa: 5, desconto: 0 }), null);
  assert.equal(descreverPagamento(100, { juros: 0, multa: 0, desconto: 0 }), "");
  assert.match(descreverPagamento(1000, { juros: 70, multa: 30, desconto: 0 }), /Pago .*1\.100,00.*juros .*70,00.*multa .*30,00/);
});

console.log(falhas === 0 ? "\ntodos ok" : `\n${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
