// EPLAST-62 · Carga das tabelas de alíquota: ICMSRate__c (81 pares: filiais SP, GO e ES x 27 UFs) e IBSCBSRate__c (2026).
// Fonte dos valores: referência do insumo 5.1 (SP: 7% para N, NE, CO e ES e 12% para S e SE; GO e ES: 12% para qualquer UF;
//   ES x ES = 7% com benefício). Alíquotas INTERNAS (SP, GO, ES) e PIS/COFINS de 2026 são valores de TESTE: o fiscal da Eplast confirma.
// Idempotente: confere antes de gravar (chave: UF origem + UF destino + início da vigência; IBSCBSRate__c: início da vigência).
// Rodar UMA vez por org: sf apex run -f tabelas-aliquotas.apex -o <alias da esteira>. Quem roda precisa de PS_Fiscal_TabelaImpostos
//   (criar e editar nas duas tabelas); sem a permissão de campo, os campos opcionais (redução, benefício) ficam de fora e o script avisa.
// Dev e QAS: GO x AC fica de fora de propósito (cenário C6, par sem linha) e PIS/COFINS de teste.
// Produção: INCLUIR_GO_AC = true, alíquotas internas conferidas (PR-6) e PIS/COFINS da Eplast (PR-5).
// Se a org não for sandbox e INCLUIR_GO_AC, PIS ou COFINS ainda forem os de teste, o script para e não grava.
// SP 18, GO 17 e ES 17 não entram nessa trava: são alíquotas internas ordinárias e o fiscal pode
// confirmá-las como estão (PR-6). A conferência obrigatória está no runbook de implantação.
// Desfazer: DELETE [SELECT Id FROM ICMSRate__c]; DELETE [SELECT Id FROM IBSCBSRate__c]; (só se a tabela era vazia antes da carga).
Boolean INCLUIR_GO_AC = false;
Decimal PIS_2026 = 0.65;     // TESTE — sentinela; produção não grava enquanto este valor permanecer
Decimal COFINS_2026 = 3.00;  // TESTE — sentinela; produção não grava enquanto este valor permanecer
Boolean sandbox = [SELECT IsSandbox FROM Organization LIMIT 1].IsSandbox;
if (!sandbox && (!INCLUIR_GO_AC || PIS_2026 == 0.65 || COFINS_2026 == 3.00)) {
  System.assert(false, 'EPLAST-62: org que nao e sandbox, com valor de teste ainda no script. Producao exige INCLUIR_GO_AC = true e PIS_2026 e COFINS_2026 diferentes de 0,65 e 3,00 (PR-5 e PR-6). Se o numero conferido pelo fiscal for exatamente um desses, pare e alinhe com o arquiteto; nao comente esta trava. Nada foi gravado.');
}
Date INI = Date.newInstance(2026, 12, 1);
Date FIM = Date.newInstance(2099, 12, 31);
String marcaTeste = sandbox ? 'teste: ' : '';

Map<String, Decimal> interna = new Map<String, Decimal>{'SP' => 18, 'GO' => 17, 'ES' => 17}; // referência de teste; pode ser o valor confirmado
Set<String> SP7 = new Set<String>{'AC','AP','AM','PA','RO','RR','TO','AL','BA','CE','MA','PB','PE','PI','RN','SE','DF','GO','MT','MS','ES'};
List<String> ufs = new List<String>{'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'};
Boolean temOpcionais = Schema.SObjectType.ICMSRate__c.fields.getMap().containsKey('baseReduction__c');

Set<String> chaves = new Set<String>();
for (ICMSRate__c e : [SELECT OriginState__c, DestinationState__c, StartDate__c FROM ICMSRate__c]) chaves.add(e.OriginState__c + '|' + e.DestinationState__c + '|' + String.valueOf(e.StartDate__c));
List<ICMSRate__c> novos = new List<ICMSRate__c>();
Integer lidos = 0;
for (String org : new List<String>{'SP','GO','ES'}) {
  for (String dst : ufs) {
    lidos++;
    if (!INCLUIR_GO_AC && org == 'GO' && dst == 'AC') continue;
    if (chaves.contains(org + '|' + dst + '|' + String.valueOf(INI))) continue;
    Decimal taxa; Boolean beneficio = false; String descricao = null;
    if (org == dst) {
      taxa = interna.get(org); descricao = marcaTeste + 'alíquota interna de referência, fiscal confirma';
      if (org == 'ES') { taxa = 7; beneficio = true; descricao = 'Benefício fiscal ES x ES: alíquota efetiva de 7% (resposta 7, reunião de 04/12)'; }
    } else if (org == 'SP') {
      taxa = SP7.contains(dst) ? 7 : 12; descricao = marcaTeste + 'alíquota interestadual de referência (insumo 5.1)';
    } else {
      taxa = 12; descricao = marcaTeste + 'alíquota interestadual de referência (insumo 5.1)';
    }
    ICMSRate__c r = new ICMSRate__c(OriginState__c = org, DestinationState__c = dst, Rate__c = taxa, StartDate__c = INI, EndDate__c = FIM);
    if (temOpcionais) { r.put('IsBenefit__c', beneficio); r.put('BenefitDescription__c', descricao); }
    novos.add(r);
  }
}
Database.SaveResult[] sr = Database.insert(novos, false);
Integer gravadosIcms = 0, falhasIcms = 0;
for (Database.SaveResult s : sr) { if (s.isSuccess()) gravadosIcms++; else falhasIcms++; }

Integer gravadosIbs = 0, falhasIbs = 0;
Boolean ibsExiste = [SELECT COUNT() FROM IBSCBSRate__c WHERE StartDate__c = :INI] > 0;
if (!ibsExiste) {
  IBSCBSRate__c ib = new IBSCBSRate__c(StartDate__c = INI, EndDate__c = Date.newInstance(2026, 12, 31), CBSRate__c = 0.9, IBSStateRate__c = 0.1,
    IBSMunicipalRate__c = 0, PISRate__c = PIS_2026, COFINSRate__c = COFINS_2026);
  Database.SaveResult s2 = Database.insert(ib, false);
  if (s2.isSuccess()) gravadosIbs++; else { falhasIbs++; System.debug('FALHA IBSCBSRate__c: ' + s2.getErrors()[0].getMessage()); }
}
System.debug('EPLAST-62 carga tabelas: ICMS lidos=' + lidos + ' gravados=' + gravadosIcms + ' falhas=' + falhasIcms
  + ' | IBSCBS gravados=' + gravadosIbs + ' falhas=' + falhasIbs + ' | campos opcionais gravados=' + temOpcionais
  + ' | sandbox=' + sandbox + ' | incluirGoAc=' + INCLUIR_GO_AC);
