// EPLAST-62 · Corrige as consultas de vigência já gravadas na sandbox de DEV.
// Anônimo, idempotente e exclusivo da dev da esteira (domínio eplast--qa, IsSandbox).
// Não rode na QAS (eplast--qas) nem em produção. A QAS ainda não tem esta carga;
// produção nasce do cpq-config.apex já corrigido, com as regras inativas.
//
// O CPQ avalia "campo testado (cotação) operador campo da tabela".
// SBQQ__TestedField__c = TaxReferenceDate__c (cotação, lado esquerdo).
// SBQQ__LookupField__c = StartDate__c ou EndDate__c (tabela, lado direito).
// Certo: data da cotação >= início e data da cotação <= fim.
//
// O cpq-config.apex cria 6 consultas. Só 4 são de vigência (2 regras × início e fim)
// e são as que estavam invertidas. As 2 de UF (equals) ficam como estão.
// Este script não apaga regra, não lê cotação e não lê dado de cliente.
// Rodar: sf apex run -f corrigir-vigencia-dev.apex -o sbx-eplast-dev
// Se recusar o domínio, use o passo manual do runbook de implantação. Não force.

String host = URL.getOrgDomainUrl().getHost().toLowerCase();
Boolean sandbox = [SELECT IsSandbox FROM Organization LIMIT 1].IsSandbox;
Boolean devEsteira = sandbox && host.startsWith('eplast--qa.') && !host.contains('--qas');
if (!devEsteira) {
    System.assert(false, 'EPLAST-62: este script so roda na sandbox de dev da esteira (dominio eplast--qa e IsSandbox). Host=' + host + ' IsSandbox=' + sandbox + '. Nada foi alterado.');
}

List<SBQQ__LookupQuery__c> consultas = [
    SELECT Id, SBQQ__Operator__c, SBQQ__TestedField__c, SBQQ__LookupField__c, SBQQ__PriceRule2__r.Name
    FROM SBQQ__LookupQuery__c
    WHERE SBQQ__PriceRule2__r.Name IN ('IBSCBS 02 - Buscar ICMS', 'IBSCBS 04 - Buscar IBS e CBS')
      AND SBQQ__TestedField__c = 'TaxReferenceDate__c'
      AND SBQQ__LookupField__c IN ('StartDate__c', 'EndDate__c')
];
if (consultas.size() != 4) {
    String resumo = '';
    for (SBQQ__LookupQuery__c q : consultas) {
        resumo += q.SBQQ__PriceRule2__r.Name + ' | testado=' + q.SBQQ__TestedField__c + ' | tabela=' + q.SBQQ__LookupField__c + ' | ' + q.SBQQ__Operator__c + ' || ';
    }
    System.assert(false, 'EPLAST-62: esperava 4 consultas de vigencia (regras 02 e 04, inicio e fim) e achei ' + consultas.size() + '. ' + resumo + 'Nada foi alterado. Se as regras nao existem, rode cpq-config.apex. Se ha duplicata, pare e chame o arquiteto.');
}

Integer alteradas = 0;
Integer jaCertas = 0;
List<SBQQ__LookupQuery__c> paraGravar = new List<SBQQ__LookupQuery__c>();
for (SBQQ__LookupQuery__c q : consultas) {
    String esperado = q.SBQQ__LookupField__c == 'StartDate__c' ? 'greater or equals' : 'less or equals';
    if (q.SBQQ__Operator__c == esperado) {
        jaCertas++;
        continue;
    }
    q.SBQQ__Operator__c = esperado;
    paraGravar.add(q);
    alteradas++;
}
if (!paraGravar.isEmpty()) update paraGravar;

Integer aindaErradas = [
    SELECT COUNT()
    FROM SBQQ__LookupQuery__c
    WHERE SBQQ__PriceRule2__r.Name IN ('IBSCBS 02 - Buscar ICMS', 'IBSCBS 04 - Buscar IBS e CBS')
      AND SBQQ__TestedField__c = 'TaxReferenceDate__c'
      AND (
        (SBQQ__LookupField__c = 'StartDate__c' AND SBQQ__Operator__c != 'greater or equals')
        OR (SBQQ__LookupField__c = 'EndDate__c' AND SBQQ__Operator__c != 'less or equals')
      )
];
System.assert(aindaErradas == 0, 'EPLAST-62: depois da correcao ainda ha consulta de vigencia invertida. A gravacao foi desfeita.');
System.debug('EPLAST-62 vigencia dev: consultas=4 alteradas=' + alteradas + ' jaCertas=' + jaCertas);
