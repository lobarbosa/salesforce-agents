// EPLAST-62 · Configuração do CPQ: 7 regras de preço IBSCBS 01 a 07 (registros, não metadata).
// Cria: SBQQ__PriceRule__c, SBQQ__LookupQuery__c, SBQQ__PriceCondition__c, SBQQ__PriceAction__c.
// Exige: metadata da EPLAST-62 já implantada na org (campos novos e valores de picklist do CPQ).
// Idempotente: regra que já existe pelo nome é pulada (nada é apagado nem alterado).
// Rodar UMA vez por org: sf apex run -f cpq-config.apex -o <alias da esteira>.
// Produção: rodada pelo consultor com ATIVO = false; ativa depois da conferência (passo P8).
// Desfazer: SBQQ__Active__c = false nas 7 regras, ou apagar as regras 'IBSCBS 0%' (filhos saem em cascata).
Boolean ATIVO = true;
// Sem PIS e COFINS em 2026 (decisão da Eplast, 10/12): a IBSCBS 06 (base com ICMS) é carregada INATIVA; a IBSCBS 05 calcula sobre o preço sem ICMS.
Set<String> INATIVAS = new Set<String>{'IBSCBS 06 - Calcular (PIS e COFINS sobre preço com ICMS)'};

String EV = 'After Calculate';
String ICMS = 'ICMSRate__c';
String IBSCBS = 'IBSCBSRate__c';
String P = 'SBQQ__ListPrice__c';
String Q = 'SBQQ__Quantity__c';
// Campo Percentual entra na formula da acao do CPQ como fracao (12% = 0,12) e o resultado gravado em campo Percentual e multiplicado por 100:
// por isso NENHUM '/ 100' sobre campo Percentual (rodada 5 de QA). Tipos na linha: ICMSRate, ICMSBaseReduction, CBSRate, IBSStateRate,
// IBSMunicipalRate, PISCOFINSRate e ICMSEffectiveRate sao todos Percent.
String EF = '(ICMSRate__c * (1 - BLANKVALUE(ICMSBaseReduction__c, 0)))';
String PC = 'BLANKVALUE(PISCOFINSRate__c, 0)';
String BASE_S = 'ROUND(' + Q + ' * ' + P + ' * (1 - ' + EF + ') * (1 - ' + PC + '), 2)';
String BASE_C = 'ROUND(' + Q + ' * ' + P + ' * (1 - ' + EF + ') - ' + Q + ' * ' + P + ' * ' + PC + ', 2)'; // mesma forma de BASE_S
// GoodsOrigin__c da linha devolve este texto quando o produto nao tem origem (formula do campo, rodada 5).
String SEM_ORIGEM = 'SEM_ORIGEM';
String AVISO = 'IBS e CBS não calculados: falta origem do produto, UF de cobrança do cliente ou alíquota cadastrada para a UF e a data.';

// regra: nome | ordem | conditionsMet | condição avançada | objeto de consulta
List<List<String>> rules = new List<List<String>>{
  new List<String>{'IBSCBS 01 - Limpar','10','All',null,null},
  new List<String>{'IBSCBS 02 - Buscar ICMS','20','All',null,ICMS},
  new List<String>{'IBSCBS 03 - ICMS importado','30','Custom','1 AND 2 AND (3 OR 4 OR 5 OR 6)',null},
  new List<String>{'IBSCBS 04 - Buscar IBS e CBS','40','All',null,IBSCBS},
  new List<String>{'IBSCBS 05 - Calcular (PIS e COFINS sobre preço sem ICMS)','50','All',null,null},
  new List<String>{'IBSCBS 06 - Calcular (PIS e COFINS sobre preço com ICMS)','60','All',null,null},
  new List<String>{'IBSCBS 07 - Aviso','70','Any',null,null}
};
// consulta: regra | objeto testado | campo testado | operador | campo da tabela
// O CPQ le 'campo testado OPERADOR campo da tabela': data da cotacao >= inicio e <= fim da vigencia (rodada 4 de QA).
List<List<String>> queries = new List<List<String>>{
  new List<String>{'IBSCBS 02 - Buscar ICMS','Quote','OriginState__c','equals','OriginState__c'},
  new List<String>{'IBSCBS 02 - Buscar ICMS','Quote','DestinationState__c','equals','DestinationState__c'},
  new List<String>{'IBSCBS 02 - Buscar ICMS','Quote','TaxReferenceDate__c','greater or equals','StartDate__c'},
  new List<String>{'IBSCBS 02 - Buscar ICMS','Quote','TaxReferenceDate__c','less or equals','EndDate__c'},
  new List<String>{'IBSCBS 04 - Buscar IBS e CBS','Quote','TaxReferenceDate__c','greater or equals','StartDate__c'},
  new List<String>{'IBSCBS 04 - Buscar IBS e CBS','Quote','TaxReferenceDate__c','less or equals','EndDate__c'}
};
// condição: regra | índice | objeto | campo | operador | valor
List<List<String>> conds = new List<List<String>>{
  new List<String>{'IBSCBS 03 - ICMS importado','1','Quote','IsInterstateSale__c','equals','true'},
  new List<String>{'IBSCBS 03 - ICMS importado','2','Quote Line','ICMSRate__c','not equals',null},
  new List<String>{'IBSCBS 03 - ICMS importado','3','Quote Line','GoodsOrigin__c','equals','1'},
  new List<String>{'IBSCBS 03 - ICMS importado','4','Quote Line','GoodsOrigin__c','equals','2'},
  new List<String>{'IBSCBS 03 - ICMS importado','5','Quote Line','GoodsOrigin__c','equals','3'},
  new List<String>{'IBSCBS 03 - ICMS importado','6','Quote Line','GoodsOrigin__c','equals','8'}
};
for (String rn : new List<String>{'IBSCBS 05 - Calcular (PIS e COFINS sobre preço sem ICMS)','IBSCBS 06 - Calcular (PIS e COFINS sobre preço com ICMS)'}) {
  Boolean comICMS = rn.contains('com ICMS');
  conds.add(new List<String>{rn,'1','Quote Line','GoodsOrigin__c','not equals',SEM_ORIGEM}); // sentinela: o CPQ nao compara texto vazio com valor nulo (rodada 5)
  conds.add(new List<String>{rn,'2','Quote','DestinationState__c','not equals',null});
  conds.add(new List<String>{rn,'3','Quote Line','ICMSRate__c','not equals',null});
  conds.add(new List<String>{rn,'4','Quote Line','CBSRate__c','not equals',null});
  conds.add(new List<String>{rn,'5','Quote Line','PISCOFINSBase__c','equals', comICMS ? 'COM_ICMS' : 'SEM_ICMS'}); // texto, nao caixa de selecao (rodada 2 de QA)
}
conds.add(new List<String>{'IBSCBS 07 - Aviso','1','Quote Line','GoodsOrigin__c','equals',SEM_ORIGEM});
conds.add(new List<String>{'IBSCBS 07 - Aviso','2','Quote','DestinationState__c','equals',null});
conds.add(new List<String>{'IBSCBS 07 - Aviso','3','Quote Line','ICMSRate__c','equals',null});
conds.add(new List<String>{'IBSCBS 07 - Aviso','4','Quote Line','CBSRate__c','equals',null});

// ação: regra | ordem | campo da linha | campo de origem da tabela | valor fixo | fórmula
List<List<String>> acts = new List<List<String>>();
Integer o = 0;
for (String f : new List<String>{'ICMSRate__c','ICMSBaseReduction__c','ICMSEffectiveRate__c','NetPriceExICMS__c','IBSCBSBase__c','CBSRate__c','IBSStateRate__c','IBSMunicipalRate__c','PISCOFINSRate__c','PISCOFINSBase__c','CBSAmount__c','IBSStateAmount__c','IBSMunicipalAmount__c','IBSAmount__c','TaxWarning__c'}) {
  o++; acts.add(new List<String>{'IBSCBS 01 - Limpar',String.valueOf(o),f,null,null,null});
}
acts.add(new List<String>{'IBSCBS 02 - Buscar ICMS','1','ICMSRate__c','Rate__c',null,null});
acts.add(new List<String>{'IBSCBS 02 - Buscar ICMS','2','ICMSBaseReduction__c','BaseReduction__c',null,null});
acts.add(new List<String>{'IBSCBS 03 - ICMS importado','1','ICMSRate__c',null,'4',null});
acts.add(new List<String>{'IBSCBS 03 - ICMS importado','2','ICMSBaseReduction__c',null,'0',null});
acts.add(new List<String>{'IBSCBS 04 - Buscar IBS e CBS','1','CBSRate__c','CBSRate__c',null,null});
acts.add(new List<String>{'IBSCBS 04 - Buscar IBS e CBS','2','IBSStateRate__c','IBSStateRate__c',null,null});
acts.add(new List<String>{'IBSCBS 04 - Buscar IBS e CBS','3','IBSMunicipalRate__c','IBSMunicipalRate__c',null,null});
acts.add(new List<String>{'IBSCBS 04 - Buscar IBS e CBS','4','PISCOFINSRate__c','PISCOFINSRate__c',null,null});
acts.add(new List<String>{'IBSCBS 04 - Buscar IBS e CBS','5','PISCOFINSBase__c','PISCOFINSBase__c',null,null});
for (String rn : new List<String>{'IBSCBS 05 - Calcular (PIS e COFINS sobre preço sem ICMS)','IBSCBS 06 - Calcular (PIS e COFINS sobre preço com ICMS)'}) {
  String base = rn.contains('com ICMS') ? BASE_C : BASE_S;
  String cbs = 'ROUND(' + base + ' * BLANKVALUE(CBSRate__c, 0), 2)';
  String ibsE = 'ROUND(' + base + ' * BLANKVALUE(IBSStateRate__c, 0), 2)';
  String ibsM = 'ROUND(' + base + ' * BLANKVALUE(IBSMunicipalRate__c, 0), 2)';
  acts.add(new List<String>{rn,'1','ICMSEffectiveRate__c',null,null,'ICMSRate__c * (1 - BLANKVALUE(ICMSBaseReduction__c, 0))'});
  acts.add(new List<String>{rn,'2','NetPriceExICMS__c',null,null,'ROUND(' + P + ' * (1 - ' + EF + '), 6)'});
  acts.add(new List<String>{rn,'3','IBSCBSBase__c',null,null,base});
  acts.add(new List<String>{rn,'4','CBSAmount__c',null,null,cbs});
  acts.add(new List<String>{rn,'5','IBSStateAmount__c',null,null,ibsE});
  acts.add(new List<String>{rn,'6','IBSMunicipalAmount__c',null,null,ibsM});
  acts.add(new List<String>{rn,'7','IBSAmount__c',null,null,ibsE + ' + ' + ibsM});
}
acts.add(new List<String>{'IBSCBS 07 - Aviso','1','TaxWarning__c',null,AVISO,null});
Integer oo = 1;
for (String f : new List<String>{'ICMSEffectiveRate__c','NetPriceExICMS__c','IBSCBSBase__c','CBSAmount__c','IBSStateAmount__c','IBSMunicipalAmount__c','IBSAmount__c'}) {
  oo++; acts.add(new List<String>{'IBSCBS 07 - Aviso',String.valueOf(oo),f,null,null,null});
}

// --- gravação idempotente
Set<String> existentes = new Set<String>();
for (SBQQ__PriceRule__c r : [SELECT Name FROM SBQQ__PriceRule__c WHERE Name LIKE 'IBSCBS 0%']) existentes.add(r.Name);
Map<String, SBQQ__PriceRule__c> novas = new Map<String, SBQQ__PriceRule__c>();
for (List<String> r : rules) {
  if (existentes.contains(r[0])) continue;
  novas.put(r[0], new SBQQ__PriceRule__c(Name = r[0], SBQQ__Active__c = (ATIVO && !INATIVAS.contains(r[0])), SBQQ__TargetObject__c = 'Calculator',
    SBQQ__EvaluationEvent__c = EV, SBQQ__EvaluationOrder__c = Decimal.valueOf(r[1]), SBQQ__ConditionsMet__c = (r[2] == 'Custom' ? 'All' : r[2]),
    SBQQ__LookupObject__c = r[4]));
}
insert novas.values();
List<SBQQ__LookupQuery__c> lq = new List<SBQQ__LookupQuery__c>();
for (List<String> x : queries) if (novas.containsKey(x[0]))
  lq.add(new SBQQ__LookupQuery__c(SBQQ__PriceRule2__c = novas.get(x[0]).Id, SBQQ__TestedObject__c = x[1], SBQQ__TestedField__c = x[2],
    SBQQ__Operator__c = x[3], SBQQ__LookupField__c = x[4], SBQQ__MatchType__c = 'Field Value'));
insert lq;
List<SBQQ__PriceCondition__c> pcs = new List<SBQQ__PriceCondition__c>();
for (List<String> x : conds) if (novas.containsKey(x[0]))
  pcs.add(new SBQQ__PriceCondition__c(SBQQ__Rule__c = novas.get(x[0]).Id, SBQQ__Index__c = Decimal.valueOf(x[1]), SBQQ__Object__c = x[2],
    SBQQ__Field__c = x[3], SBQQ__Operator__c = x[4], SBQQ__FilterType__c = 'Value', SBQQ__Value__c = x[5]));
insert pcs;
// 'Custom' só é aceito depois de existirem condições: a regra nasce 'All' e é promovida aqui
List<SBQQ__PriceRule__c> promover = new List<SBQQ__PriceRule__c>();
for (List<String> r : rules) if (r[2] == 'Custom' && novas.containsKey(r[0])) {
  SBQQ__PriceRule__c pr = novas.get(r[0]); pr.SBQQ__ConditionsMet__c = 'Custom'; pr.SBQQ__AdvancedCondition__c = r[3]; promover.add(pr);
}
update promover;
List<SBQQ__PriceAction__c> pas = new List<SBQQ__PriceAction__c>();
for (List<String> x : acts) if (novas.containsKey(x[0]))
  pas.add(new SBQQ__PriceAction__c(SBQQ__Rule__c = novas.get(x[0]).Id, SBQQ__Order__c = Decimal.valueOf(x[1]), SBQQ__TargetObject__c = 'Quote Line',
    SBQQ__Field__c = x[2], SBQQ__SourceLookupField__c = x[3], SBQQ__Value__c = x[4], SBQQ__Formula__c = x[5]));
insert pas;
System.debug('EPLAST-62 carga CPQ: regras lidas=' + rules.size() + ', criadas=' + novas.size() + ', puladas=' + existentes.size()
  + ', consultas=' + lq.size() + ', condicoes=' + pcs.size() + ', acoes=' + pas.size() + ', ativas=' + ATIVO);
