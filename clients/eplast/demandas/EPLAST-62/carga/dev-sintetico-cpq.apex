// EPLAST-62 · SOMENTE DEV (sbx-eplast-dev): a dev não tem configuração do CPQ (recon, seção 0). Cria dado de teste:
//  1) regra de preço "Calculate IPI (teste EPLAST-62)", evento On Calculate: preço líquido = preço de lista x (1 + IPI/100),
//     equivalente à regra "Calculate IPI" da QAS descrita no insumo (a real da QAS não foi lida: PA-9). Serve ao cenário 9.
//  2) modelo de documento "Eplast (teste EPLAST-62)" com as colunas de IBS e CBS e o bloco de totais e nota (cenário 13).
// NÃO levar para a QAS nem para produção: lá o modelo "Eplast" e a regra real já existem e são alterados à mão (roteiro do documento técnico, seção 7.2).
// Idempotente pelo nome. Apagar: DELETE [SELECT Id FROM SBQQ__PriceRule__c WHERE Name LIKE '%teste EPLAST-62%'];
//   DELETE [SELECT Id FROM SBQQ__QuoteTemplate__c WHERE Name LIKE '%teste EPLAST-62%']; (seções, colunas e conteúdos: apagar por nome também).
String RN = 'Calculate IPI (teste EPLAST-62)';
String TN = 'Eplast (teste EPLAST-62)';
Integer criados = 0;
if ([SELECT COUNT() FROM SBQQ__PriceRule__c WHERE Name = :RN] == 0) {
  SBQQ__PriceRule__c r = new SBQQ__PriceRule__c(Name = RN, SBQQ__Active__c = true, SBQQ__TargetObject__c = 'Calculator',
    SBQQ__EvaluationEvent__c = 'On Calculate', SBQQ__EvaluationOrder__c = 5, SBQQ__ConditionsMet__c = 'All');
  insert r;
  insert new SBQQ__PriceAction__c(SBQQ__Rule__c = r.Id, SBQQ__Order__c = 1, SBQQ__TargetObject__c = 'Quote Line', SBQQ__Field__c = 'SBQQ__NetPrice__c',
    SBQQ__Formula__c = 'SBQQ__ListPrice__c * (1 + BLANKVALUE(IPIRate__c, 0) / 100)');
  criados++;
}
if ([SELECT COUNT() FROM SBQQ__QuoteTemplate__c WHERE Name = :TN] == 0) {
  SBQQ__QuoteTemplate__c t = new SBQQ__QuoteTemplate__c(Name = TN, SBQQ__Default__c = false);
  insert t;
  List<SBQQ__TemplateContent__c> cs = new List<SBQQ__TemplateContent__c>{
    new SBQQ__TemplateContent__c(Name = 'Cabeçalho (teste EPLAST-62)', SBQQ__Type__c = 'HTML', SBQQ__Markup__c = '<p>Cotação {!quote.Name}</p>'),
    new SBQQ__TemplateContent__c(Name = 'Linhas (teste EPLAST-62)', SBQQ__Type__c = 'Line Items'),
    new SBQQ__TemplateContent__c(Name = 'Totais (teste EPLAST-62)', SBQQ__Type__c = 'HTML', SBQQ__Markup__c =
      '<table><tr><td>Total</td><td>{!quote.SBQQ__NetAmount__c}</td></tr><tr><td>Total de IBS</td><td>{!quote.TotalIBS__c}</td></tr>'
      + '<tr><td>Total de CBS</td><td>{!quote.TotalCBS__c}</td></tr><tr><td>Total com IBS e CBS</td><td>{!quote.TotalWithIBSCBS__c}</td></tr></table>'
      + '<p>{!quote.TaxInformativeNote__c}</p>')
  };
  insert cs;
  List<SBQQ__TemplateSection__c> ss = new List<SBQQ__TemplateSection__c>();
  for (Integer i = 0; i < cs.size(); i++) ss.add(new SBQQ__TemplateSection__c(Name = 'Seção ' + (i + 1) + ' (teste EPLAST-62)', SBQQ__Template__c = t.Id, SBQQ__Content__c = cs[i].Id, SBQQ__DisplayOrder__c = i + 1));
  insert ss;
  List<SBQQ__LineColumn__c> cols = new List<SBQQ__LineColumn__c>();
  List<String> campos = new List<String>{'SBQQ__ProductName__c','SBQQ__Quantity__c','IPIAmount__c','IBSAmount__c','CBSAmount__c','SBQQ__NetTotal__c'};
  for (Integer i = 0; i < campos.size(); i++) cols.add(new SBQQ__LineColumn__c(Name = campos[i], SBQQ__Template__c = t.Id, SBQQ__Section__c = ss[1].Id, SBQQ__FieldName__c = campos[i], SBQQ__DisplayOrder__c = i + 1, SBQQ__Width__c = 15));
  insert cols;
  criados++;
}
System.debug('EPLAST-62 dev sintetico CPQ: criados=' + criados);
