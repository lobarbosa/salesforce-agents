// Limpeza da fixture EPLAST-62 (cotacao-cpq-ibscbs.apex). Apaga SO registros cujo nome comeca por TESTE EPLAST-62 / TESTE62.
// Ordem: cotacoes (linhas saem em cascata), oportunidades, contas, produtos (e entradas de catalogo), filiais, condicao de pagamento.
TriggerUtility.bypassTrigger = true;
delete [SELECT Id FROM SBQQ__Quote__c WHERE SBQQ__Account__r.Name LIKE 'TESTE EPLAST-62%'];
delete [SELECT Id FROM Opportunity WHERE Name LIKE 'TESTE EPLAST-62%'];
delete [SELECT Id FROM Account WHERE Name LIKE 'TESTE EPLAST-62%'];
delete [SELECT Id FROM PricebookEntry WHERE Product2.ProductCode LIKE 'TESTE62-%'];
delete [SELECT Id FROM Product2 WHERE ProductCode LIKE 'TESTE62-%'];
delete [SELECT Id FROM Branch__c WHERE Name LIKE 'TESTE EPLAST-62%'];
delete [SELECT Id FROM PaymentTerms__c WHERE Name LIKE 'TESTE EPLAST-62%'];
System.debug('FIXTURE_62_LIMPA');
