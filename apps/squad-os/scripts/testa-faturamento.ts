// Faturamento previsto por contrato assinado: sugestão de parcelas e validação do registro (lib/faturamento.ts).
import assert from "node:assert/strict";
import { dataValida, dividirEmParcelas, somarMeses, sugerirParcelas, sugerirTomador, validarRegistro } from "@/lib/faturamento";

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

caso("datas: válida, inexistente e soma de meses sem estourar o fim do mês", () => {
  assert.equal(dataValida("2026-12-21"), true);
  assert.equal(dataValida("2026-02-30"), false);
  assert.equal(dataValida("21/12/2026"), false);
  assert.equal(somarMeses("2026-12-21", 1), "2027-01-21");
  assert.equal(somarMeses("2026-01-31", 1), "2026-02-28");
  assert.equal(somarMeses("2026-11-30", 3), "2027-02-28");
});

caso("divisão em parcelas: a soma é exata e o resto vai para a última", () => {
  assert.deepEqual(dividirEmParcelas(35000, 4), [8750, 8750, 8750, 8750]);
  const p = dividirEmParcelas(100, 3);
  assert.deepEqual(p, [33.33, 33.33, 33.34]);
  assert.equal(Math.round(p.reduce((a, b) => a + b, 0) * 100), 10000);
});

caso("sugestão pela condição do Salesforce", () => {
  assert.deepEqual(sugerirParcelas("À vista", 4160, "2026-12-07"), [{ valor: 4160, vencimento: "2026-12-07" }]);
  const q = sugerirParcelas("4x", 35000, "2026-12-07");
  assert.deepEqual(q.map((x) => x.vencimento), ["2026-12-07", "2027-01-07", "2027-02-07", "2027-03-07"]);
  assert.equal(q.length, 4);
  const e = sugerirParcelas("50% na entrada, 50% na entrega", 1000, "2026-12-07");
  assert.deepEqual(e, [{ valor: 500, vencimento: "2026-12-07" }, { valor: 500, vencimento: "" }]);   // entrega: a pessoa preenche
  assert.deepEqual(sugerirParcelas("Especial (especificar)", 1000, "2026-12-07"), []);
  assert.deepEqual(sugerirParcelas("4x", 0, "2026-12-07"), []);
});

const HOJE = "2026-12-08";
const base = { assinadoEm: "2026-12-07", tomador: "EPLAST LTDA", parcelas: [{ valor: "35.000,00", vencimento: "2026-12-21" }] };

caso("registro válido: normaliza valores, ordena por vencimento e soma em centavos", () => {
  const r = validarRegistro(
    { ...base, parcelas: [{ valor: "8.750,00", vencimento: "2027-01-21" }, { valor: 8750, vencimento: "2026-12-21" }, { valor: "17.500", vencimento: "2027-02-21" }] },
    35000,
    HOJE
  );
  assert.ok("dados" in r);
  if ("dados" in r) {
    assert.deepEqual(r.dados.parcelas.map((p) => p.vencimento), ["2026-12-21", "2027-01-21", "2027-02-21"]);
    assert.equal(r.dados.soma, 35000);
  }
});

caso("registro recusa o que não vale", () => {
  assert.match((validarRegistro({ ...base, assinadoEm: "2026-12-30" }, 35000, HOJE) as { erro: string }).erro, /futura/);
  assert.match((validarRegistro({ ...base, assinadoEm: "x" }, 35000, HOJE) as { erro: string }).erro, /inválida/);
  assert.match((validarRegistro({ ...base, tomador: "  " }, 35000, HOJE) as { erro: string }).erro, /razão social/);
  assert.match((validarRegistro({ ...base, parcelas: [] }, 35000, HOJE) as { erro: string }).erro, /ao menos uma/);
  assert.match((validarRegistro({ ...base, parcelas: [{ valor: "abc", vencimento: "2026-12-21" }] }, 35000, HOJE) as { erro: string }).erro, /parcela 1: valor/);
  assert.match((validarRegistro({ ...base, parcelas: [{ valor: "1.000,00", vencimento: "" }] }, 1000, HOJE) as { erro: string }).erro, /vencimento do contrato/);
  assert.match((validarRegistro({ ...base, parcelas: [{ valor: "0", vencimento: "2026-12-21" }] }, 35000, HOJE) as { erro: string }).erro, /valor inválido/);
});

caso("soma diferente do valor da venda exige confirmação", () => {
  const dif = { ...base, parcelas: [{ valor: "30.000,00", vencimento: "2026-12-21" }] };
  assert.match((validarRegistro(dif, 35000, HOJE) as { erro: string }).erro, /difere do valor da venda/);
  assert.ok("dados" in validarRegistro({ ...dif, confirmarDiferenca: true }, 35000, HOJE));
  assert.ok("dados" in validarRegistro(dif, null, HOJE));                                   // venda sem valor: nada a comparar
  assert.ok("dados" in validarRegistro({ ...base, parcelas: [{ valor: "35.000,03", vencimento: "2026-12-21" }] }, 35000, HOJE));   // dentro de 5 centavos
});

caso("tomador sugerido só quando há uma razão social inequívoca nas notas", () => {
  const notas = ["EPLAST COMERCIO DE MATERIAL PLASTICO LTDA", "GAUGE COMUNICACAO DIGITAL LTDA", "AGILITY NETWORKS TECNOLOGIA LTDA"];
  assert.equal(sugerirTomador("Eplast", notas), "EPLAST COMERCIO DE MATERIAL PLASTICO LTDA");
  assert.equal(sugerirTomador("Gauge (Stefanini)", notas), "GAUGE COMUNICACAO DIGITAL LTDA");
  assert.equal(sugerirTomador("Delphos", notas), "");
  assert.equal(sugerirTomador("Eplast", [...notas, "EPLAST INDUSTRIA LTDA"]), "");           // duas candidatas: não adivinha
  assert.equal(sugerirTomador("", notas), "");
});

console.log(falhas === 0 ? "\ntodos ok" : `\n${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
