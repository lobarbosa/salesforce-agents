// Fixture EPLAST-62 (sbx-eplast-dev). Dado SINTETICO para provar o calculo de IBS e CBS nas cotacoes do CPQ.
// Cria: 3 filiais (SP, GO, ES), 1 condicao de pagamento, 8 contas (SP, GO, ES, RJ, BA, MG, AC, sem UF), 3 oportunidades (uma por filial),
//   12 produtos TESTE62-* (origens 0 a 8, sem origem, IPI 5 e IPI 9,75) com entrada no catalogo padrao (preco 100),
//   cotacoes C1..C9 (uma por cenario do design, secao 6) com 1 a 4 linhas e, se LINHAS_R2 > 0, a cotacao R2 com LINHAS_R2 linhas.
// Exige: (1) metadata da EPLAST-62 implantada e PS_Comercial_ImpostosCotacao atribuido ao usuario que roda (sem ele o
//   calculo nao grava os campos novos); (2) ProtheusSellerId__c preenchido no usuario de execucao (validation
//   CheckAccountOwnerHasProtheusSellerId), so na dev, devolvendo o valor ao final; (3) tabelas ICMSRate__c e IBSCBSRate__c
//   carregadas (carga/tabelas-aliquotas.apex) e as 7 regras (carga/cpq-config.apex).
// Conta usa TriggerUtility.bypassTrigger (a AccountTrigger enfileira envio ao Protheus). Nada e lido ou alterado fora dos registros TESTE EPLAST-62.
// Calculo: linhas inseridas por API NAO sao calculadas sozinhas; o calculo roda ao salvar pelo editor de linhas do CPQ ou pelo
//   recalculo do CPQ (ver fixtures/README.md, linha EPLAST-62, para o que a verificacao provou).
// Apagar: ver fixtures/cotacao-cpq-ibscbs-limpar.apex.
Integer LINHAS_R2 = 150;
if ([SELECT COUNT() FROM Account WHERE Name LIKE 'TESTE EPLAST-62%'] > 0) { System.debug('FIXTURE_62_JA_EXISTE: rode o script de limpeza antes'); return; }
TriggerUtility.bypassTrigger = true;
Id pb = [SELECT Id FROM Pricebook2 WHERE IsStandard = true LIMIT 1].Id;
PaymentTerms__c pt = new PaymentTerms__c(Name = 'TESTE EPLAST-62 Prazo', Codigo__c = 'T62'); insert pt;
Map<String, Branch__c> br = new Map<String, Branch__c>();
for (String uf : new List<String>{'SP','GO','ES'})
  br.put(uf, new Branch__c(Name = 'TESTE EPLAST-62 Filial ' + uf, CodeERP__c = 'T6' + uf, Address__StateCode__s = uf, Address__CountryCode__s = 'BR'));
insert br.values();
Map<String, Account> ac = new Map<String, Account>();
for (String uf : new List<String>{'SP','GO','ES','RJ','BA','MG','AC','SEMUF'})
  ac.put(uf, new Account(Name = 'TESTE EPLAST-62 ' + uf, CompanyName__c = 'TESTE EPLAST-62 Ltda', Phone = '(11)30000000',
    BillingStreet = 'Rua Teste 1', BillingCity = 'Cidade Teste', BillingState = (uf == 'SEMUF' ? null : uf), BillingPostalCode = '01000-000',
    BillingNeighborhood__c = 'Bairro Teste', Email__c = 'teste62@example.invalid', Store__c = '01', CNAE__c = '0000-0/00'));
insert ac.values();
Id rt = Schema.SObjectType.Opportunity.getRecordTypeInfosByDeveloperName().get('Industria').getRecordTypeId();
Map<String, Opportunity> op = new Map<String, Opportunity>();
for (String uf : new List<String>{'SP','GO','ES'})
  op.put(uf, new Opportunity(Name = 'TESTE EPLAST-62 Opp ' + uf, AccountId = ac.get(uf).Id, RecordTypeId = rt, StageName = 'Qualificação', Probability = 90,
    Amount = 1000, CloseDate = Date.today().addDays(30), LeadSource = 'Campanha', Branch__c = br.get(uf).Id, PaymentTermId__c = pt.Id, Formas_de_Pagamento__c = 'AV'));
insert op.values();
// produto: codigo | origem (null = sem origem) | IPI
List<List<Object>> prods = new List<List<Object>>();
for (Integer i = 0; i <= 8; i++) prods.add(new List<Object>{'TESTE62-O' + i, String.valueOf(i), 0});
prods.add(new List<Object>{'TESTE62-OVAZIO', null, 0});
prods.add(new List<Object>{'TESTE62-IPI5', '0', 5});
prods.add(new List<Object>{'TESTE62-IPI975', '0', 9.75});
Map<String, Product2> pr = new Map<String, Product2>();
for (List<Object> x : prods) {
  Product2 np = new Product2(Name = 'TESTE EPLAST-62 ' + (String)x[0], ProductCode = (String)x[0], ProtheusId__c = (String)x[0], IsActive = true, IPIRate__c = Decimal.valueOf(String.valueOf(x[2])));
  np.put('GoodsOrigin__c', (String)x[1]); // dinamico: compila mesmo se o usuario ainda nao tiver a permissao de campo
  pr.put((String)x[0], np);
}
insert pr.values();
Map<String, Id> pbe = new Map<String, Id>();
List<PricebookEntry> pes = new List<PricebookEntry>();
for (Product2 p : pr.values()) pes.add(new PricebookEntry(Pricebook2Id = pb, Product2Id = p.Id, UnitPrice = 100, IsActive = true));
insert pes;
for (PricebookEntry e : pes) pbe.put(e.Product2Id, e.Id);
// cotacao: nome | UF da filial (oportunidade) | UF da conta | produtos
List<List<Object>> qs = new List<List<Object>>{
  new List<Object>{'C1a SP-SP','SP','SP',new List<String>{'TESTE62-O0'}},
  new List<Object>{'C1b GO-GO','GO','GO',new List<String>{'TESTE62-O0'}},
  new List<Object>{'C2 ES-ES','ES','ES',new List<String>{'TESTE62-O0'}},
  new List<Object>{'C3 SP-RJ','SP','RJ',new List<String>{'TESTE62-O0'}},
  new List<Object>{'C4 SP-BA','SP','BA',new List<String>{'TESTE62-O0'}},
  new List<Object>{'C5a GO-SP','GO','SP',new List<String>{'TESTE62-O0'}},
  new List<Object>{'C5b ES-SP','ES','SP',new List<String>{'TESTE62-O0'}},
  new List<Object>{'C6 SP-RJ importado','SP','RJ',new List<String>{'TESTE62-O1','TESTE62-O2','TESTE62-O3','TESTE62-O8'}},
  new List<Object>{'C7 SP-RJ origens 4 5 6 7','SP','RJ',new List<String>{'TESTE62-O4','TESTE62-O5','TESTE62-O6','TESTE62-O7'}},
  new List<Object>{'C8a sem origem','SP','SP',new List<String>{'TESTE62-OVAZIO'}},
  new List<Object>{'C8b conta sem UF','SP','SEMUF',new List<String>{'TESTE62-O0'}},
  new List<Object>{'C8c par sem linha GO-AC','GO','AC',new List<String>{'TESTE62-O0','TESTE62-O1'}},
  new List<Object>{'C9 IPI 0 5 e 9,75','SP','MG',new List<String>{'TESTE62-O0','TESTE62-IPI5','TESTE62-IPI975'}}
};
List<SBQQ__Quote__c> quotes = new List<SBQQ__Quote__c>();
for (List<Object> q : qs)
  quotes.add(new SBQQ__Quote__c(SBQQ__Account__c = ac.get((String)q[2]).Id, SBQQ__Opportunity2__c = op.get((String)q[1]).Id, SBQQ__PriceBook__c = pb, SBQQ__Status__c = 'Draft', SBQQ__Primary__c = false));
if (LINHAS_R2 > 0) quotes.add(new SBQQ__Quote__c(SBQQ__Account__c = ac.get('RJ').Id, SBQQ__Opportunity2__c = op.get('SP').Id, SBQQ__PriceBook__c = pb, SBQQ__Status__c = 'Draft', SBQQ__Primary__c = false));
insert quotes;
List<SBQQ__QuoteLine__c> lines = new List<SBQQ__QuoteLine__c>();
for (Integer i = 0; i < qs.size(); i++)
  for (String code : (List<String>)qs[i][3]) {
    Product2 p = pr.get(code);
    lines.add(new SBQQ__QuoteLine__c(SBQQ__Quote__c = quotes[i].Id, SBQQ__Product__c = p.Id, SBQQ__PricebookEntryId__c = pbe.get(p.Id), SBQQ__Quantity__c = 1, SBQQ__ListPrice__c = 100, SBQQ__NetPrice__c = 100, SBQQ__CustomerPrice__c = 100));
  }
if (LINHAS_R2 > 0) for (Integer k = 0; k < LINHAS_R2; k++) {
  Product2 p = pr.get('TESTE62-O0');
  lines.add(new SBQQ__QuoteLine__c(SBQQ__Quote__c = quotes[quotes.size() - 1].Id, SBQQ__Product__c = p.Id, SBQQ__PricebookEntryId__c = pbe.get(p.Id), SBQQ__Quantity__c = 1, SBQQ__ListPrice__c = 100, SBQQ__NetPrice__c = 100, SBQQ__CustomerPrice__c = 100));
}
insert lines;
System.debug('FIXTURE_62_OK filiais=' + br.size() + ' contas=' + ac.size() + ' produtos=' + pr.size() + ' cotacoes=' + quotes.size() + ' linhas=' + lines.size());
