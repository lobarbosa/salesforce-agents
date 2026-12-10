# Runbook de implantação — EPLAST-62

Procedimento do consultor para a correção dos três riscos do build. Este arquivo não substitui os artefatos de etapa (`00` a `06`): esses continuam como estavam. Onde este runbook e o `03-documento-tecnico.md` ou o `04-plano-build.md` divergirem na implantação, vale este runbook.

Nada daqui foi executado em org. Não há deploy, retrieve nem Apex anônimo rodado por esta correção.

## 1. Vigência das regras de preço

### Sentido certo

A consulta do CPQ lê **campo testado, operador, campo da tabela**.

- Campo testado (`SBQQ__TestedField__c`): `TaxReferenceDate__c` da cotação. A descrição do campo no pacote diz que é o campo da cotação, da linha ou da opção de produto avaliado pela consulta. No `cpq-config.apex` a gravação põe `x[2]` em `SBQQ__TestedField__c` e `x[4]` em `SBQQ__LookupField__c`.
- Campo da tabela (`SBQQ__LookupField__c`): `StartDate__c` ou `EndDate__c`.

O documento técnico (regras 02 e 04) pede início ≤ data da cotação ≤ fim, os dois lados inclusivos. Com a data da cotação do lado esquerdo, o operador fica:

| Regra | Campo testado | Operador | Campo da tabela |
| --- | --- | --- | --- |
| 02 e 04 | `TaxReferenceDate__c` | `greater or equals` | `StartDate__c` |
| 02 e 04 | `TaxReferenceDate__c` | `less or equals` | `EndDate__c` |

A mesma leitura está no Trailhead de lookup query (tested field é o dado da cotação, lookup field é a coluna do objeto, o operador compara os dois) e no uso de faixa: data da cotação `>=` início e `<=` fim. O `cpq-config.apex` já grava nesse sentido. As duas consultas de UF (`equals` em `BranchState__c` e `DestinationState__c`) não mudam.

### O que já está na dev

O script de carga pula regra que já existe pelo nome. Rodar o `cpq-config.apex` corrigido não altera a dev.

A carga cria 6 `SBQQ__LookupQuery__c`. Quatro são de vigência (regras 02 e 04, início e fim) e nasceram invertidas. As outras duas são as de UF, com `equals`, e estão certas. Não são 6 regras invertidas nem 3 registros de cada operador: são 7 regras, 6 consultas, 4 consultas de vigência para corrigir.

### Correção na dev (não rodar na QAS nem em produção)

Arquivo: `carga/corrigir-vigencia-dev.apex`. Anônimo, idempotente e exclusivo da sandbox de dev da esteira (domínio que começa com `eplast--qa.` e `Organization.IsSandbox`). Recusa `eplast--qas` e qualquer org que não seja sandbox. Se o domínio da dev não for esse, o script para e o passo manual abaixo é o caminho. Não edite o script para alargar o domínio.

```
sf apex run --file clients/eplast/demandas/EPLAST-62/carga/corrigir-vigencia-dev.apex --target-org sbx-eplast-dev
```

O log deve mostrar `consultas=4`. Na primeira vez, `alteradas=4` e `jaCertas=0`. Na segunda, `alteradas=0` e `jaCertas=4`. Se a contagem não for 4, o script não grava.

Conferência, só metadata de configuração:

```
SELECT SBQQ__LookupField__c, SBQQ__Operator__c, COUNT(Id) total
FROM SBQQ__LookupQuery__c
WHERE SBQQ__PriceRule2__r.Name IN ('IBSCBS 02 - Buscar ICMS', 'IBSCBS 04 - Buscar IBS e CBS')
  AND SBQQ__TestedField__c = 'TaxReferenceDate__c'
GROUP BY SBQQ__LookupField__c, SBQQ__Operator__c
```

Resultado esperado: `StartDate__c` / `greater or equals` / 2 e `EndDate__c` / `less or equals` / 2.

As duas consultas `equals` da regra 02 permanecem.

### Passo manual, se o script recusar

Nas regras `IBSCBS 02 - Buscar ICMS` e `IBSCBS 04 - Buscar IBS e CBS`, em cada Lookup Query cujo tested field é `TaxReferenceDate__c`:

- lookup field `StartDate__c`: operador `greater or equals`
- lookup field `EndDate__c`: operador `less or equals`

Não altere as consultas de UF.

### Alternativa: apagar as 7 regras e recarregar

Só na dev, e só se a correção pontual não achar as 4 consultas. Apagar a regra `IBSCBS 0%` leva os filhos em cascata. O bloco abaixo recusa qualquer org que não seja a dev da esteira. Depois rode o `cpq-config.apex` corrigido.

```
String host = URL.getOrgDomainUrl().getHost().toLowerCase();
Boolean sandbox = [SELECT IsSandbox FROM Organization LIMIT 1].IsSandbox;
if (!(sandbox && host.startsWith('eplast--qa.') && !host.contains('--qas'))) {
    System.assert(false, 'EPLAST-62: so na sandbox de dev da esteira. Nada foi apagado.');
}
delete [SELECT Id FROM SBQQ__PriceRule__c WHERE Name LIKE 'IBSCBS 0%'];
```

### Fronteira do dia

Os dois lados são inclusivos. Uma vigência que termina no mesmo dia em que a seguinte começa casa as duas, e a consulta fica ambígua. O fim da alíquota antiga é a véspera do início da nova. Vigência aberta continua `31/12/2099`.

A QAS ainda não recebeu esta carga. Com o script corrigido, a QAS e a produção nascem no sentido certo. Produção grava as regras inativas (seção 3).

## 2. Layout, field set e picklist do CPQ fora do pacote

O pacote da esteira é o diff de `clients/eplast/force-app` (`scripts/pacote_da_demanda.py` e o check-only do CI). Não há `package.xml` da demanda. Os arquivos abaixo saíram do `force-app`, então não entram na QAS nem na produção.

| Arquivo que saiu do pacote | Delta que continua valendo |
| --- | --- |
| `layouts/SBQQ__Quote__c-SBQQ__Quote Layout.layout-meta.xml` | Seção "Impostos (informativo)", 6 campos somente leitura, antes de System Information |
| `layouts/Product2-SBQQ__CPQ Product Layout.layout-meta.xml` | Seção "Impostos (origem fiscal)" com `GoodsOrigin__c` somente leitura, antes de Custom Links |
| `layouts/Product2-Product Layout.layout-meta.xml` | O arquivo volta ao que está na `main`. O delta é `GoodsOrigin__c` somente leitura depois de `IPIRate__c`. Não implantar este arquivo na dev (abaixo) |
| `objects/SBQQ__QuoteLine__c/fieldSets/SBQQ__LineEditor.fieldSet-meta.xml` | 5 colunas: `ICMSRate__c`, `NetPriceExICMS__c`, `IBSAmount__c`, `CBSAmount__c`, `TaxWarning__c`, depois de `Total_sem_IPI__c` |
| `SBQQ__PriceRule__c.SBQQ__LookupObject__c` | `ICMSRate__c`, `IBSCBSRate__c` |
| `SBQQ__LookupQuery__c.SBQQ__TestedField__c` | `BranchState__c`, `DestinationState__c`, `TaxReferenceDate__c` |
| `SBQQ__LookupQuery__c.SBQQ__LookupField__c` | `OriginState__c`, `DestinationState__c`, `StartDate__c`, `EndDate__c` |
| `SBQQ__PriceAction__c.SBQQ__SourceLookupField__c` | `Rate__c`, `BaseReduction__c`, `CBSRate__c`, `IBSStateRate__c`, `IBSMunicipalRate__c`, `PISCOFINSRate__c`, `PISCOFINSIncludesICMS__c` |
| `SBQQ__PriceCondition__c.SBQQ__Field__c` | `IsInterstateSale__c`, `DestinationState__c`, `GoodsOrigin__c`, `ICMSRate__c`, `CBSRate__c`, `PISCOFINSIncludesICMS__c` |
| `SBQQ__PriceAction__c.SBQQ__Field__c` | 15 campos da linha (de `ICMSRate__c` a `TaxWarning__c`), cada um com valueSettings em `Quote Line` |

Tirar do pacote não apaga o que a dev já tem. A esteira não faz deploy destrutivo de arquivo removido.

### Product Layout na dev

Não implante `layouts/Product2-Product Layout.layout-meta.xml` na `sbx-eplast-dev`. O arquivo no repositório voltou ao conteúdo da `main` e não tem `GoodsOrigin__c`. Na dev o layout já mostra esse campo, colocado pelo build. O deploy substitui o layout inteiro e tira o campo da tela.

O pacote da demanda contra a `main` não inclui esse layout, então a esteira não o leva. O risco é deploy manual, deploy da pasta `force-app` inteira, ou deploy do diff deste PR (que reverte o layout em relação à `feature/EPLAST-62`) com alvo na dev.

Como evitar:

- Exclua `Product2-Product Layout` de qualquer deploy cujo alvo seja `sbx-eplast-dev`.
- Para colocar `GoodsOrigin__c` na QAS e na produção, use o merge por org desta seção: retrieve do layout na org de destino e `aplicar_delta.py`, que parte do que a org já tem e só acrescenta o campo. Não use a cópia do repositório como origem do layout da dev.

Permanecem no pacote os componentes próprios da demanda: objetos `ICMSRate__c` e `IBSCBSRate__c`, campos, validation rules, list views, permission sets (`PS_Comercial_ImpostosCotacao`, `PS_Fiscal_TabelaImpostos`, `PS_Fiscal_OrigemProduto` e o acréscimo em `Protheus`) e a fórmula `GoodsOrigin__c` na linha.

### Q1b / P1b — retrieve, merge do delta, dry-run

Uma vez na QAS, outra vez em produção. Cada org usa o próprio retrieve. Não reaproveite o arquivo mesclado da QAS na produção, e não recupere dentro de `clients/eplast`: o retrieve cairia no `force-app` e voltaria para o pacote.

1. Numa pasta temporária, fora do repositório, crie um projeto com `sourceApiVersion` `67.0` e `packageDirectories.path` = `force-app`.
2. Recupere os 10 componentes da org de destino (leitura):

```
sf project retrieve start --target-org <alias da org de destino> \
  --metadata "Layout:SBQQ__Quote__c-SBQQ__Quote Layout" \
  --metadata "Layout:Product2-SBQQ__CPQ Product Layout" \
  --metadata "Layout:Product2-Product Layout" \
  --metadata "FieldSet:SBQQ__QuoteLine__c.SBQQ__LineEditor" \
  --metadata "CustomField:SBQQ__PriceRule__c.SBQQ__LookupObject__c" \
  --metadata "CustomField:SBQQ__LookupQuery__c.SBQQ__TestedField__c" \
  --metadata "CustomField:SBQQ__LookupQuery__c.SBQQ__LookupField__c" \
  --metadata "CustomField:SBQQ__PriceAction__c.SBQQ__SourceLookupField__c" \
  --metadata "CustomField:SBQQ__PriceCondition__c.SBQQ__Field__c" \
  --metadata "CustomField:SBQQ__PriceAction__c.SBQQ__Field__c"
```

3. Aplique só o delta. O script recusa o `force-app` do repositório como origem ou destino.

```
python3 clients/eplast/demandas/EPLAST-62/merge-cpq/aplicar_delta.py \
  --origem <pasta temporária do retrieve> \
  --destino /tmp/eplast62-mesclado-<org> \
  --mostrar-diff
```

4. O arquiteto revisa o diff. O que a org já tinha (botão, seção, coluna, valor de picklist, valueSettings) tem de continuar. O script acrescenta e não remove. Se a âncora não existir (`System Information`, `Custom Links`, `IPIRate__c`, `</valueSetDefinition>`), ele para sem gravar e vale o passo manual.
5. Dry-run na mesma org, só com a pasta mesclada, `--test-level NoTestRun`. Deploy de verdade só depois do dry-run e da revisão. Esta correção não faz nenhum dos dois.

Ordem na org: os campos e objetos da demanda (pacote normal) primeiro; estes 10 em seguida; o `cpq-config.apex` por último. A picklist precisa existir antes do script, senão a tela do CPQ recusa o valor.

Na QAS o alias da esteira é `sbx-eplast-qa`. Produção fica com o consultor, fora da esteira.

### Passo manual, se o merge não rodar

Anote o antes e o depois. Não substitua o layout, o field set nem a picklist pelo arquivo inteiro.

- Layout da cotação `SBQQ__Quote Layout`: seção "Impostos (informativo)", duas colunas, somente leitura: `TotalIBS__c`, `TotalCBS__c`, `TotalWithIBSCBS__c` e `TaxWarningLines__c`, `TaxWarningMessage__c`, `TaxInformativeNote__c`.
- Layout `CPQ Product Layout`: seção "Impostos (origem fiscal)" com `GoodsOrigin__c` somente leitura.
- Layout `Product Layout`: `GoodsOrigin__c` somente leitura, junto de `IPIRate__c`.
- Field set `SBQQ__LineEditor`: as 5 colunas da tabela acima entre as colunas de IPI e o total, como colunas exibidas.
- Em cada picklist da tabela, incluir o valor que falta. No `SBQQ__Field__c` de `SBQQ__PriceAction__c`, cada valor novo fica dependente de `Quote Line`. Não apague valor que a org já oferece.

## 3. ATIVO e PIS/COFINS de teste

`cpq-config.apex` define `ATIVO` com `Organization.IsSandbox`. Sandbox (dev e QAS) grava as 7 regras ativas. Produção grava inativas. O script não ativa em produção, e a linha não deve ser editada para forçar `true`. A ativação é o P8, à mão, depois da conferência.

O script continua pulando regra que já existe. Se alguém gravou as 7 ativas em produção com a versão antiga, rodar de novo com `ATIVO` falso não desativa. Aí a desativação é manual (plano de rollback: `SBQQ__Active__c = false` nas 7).

`tabelas-aliquotas.apex` para sem gravar quando a org não é sandbox e ainda está com sentinela de teste: `INCLUIR_GO_AC = false`, `PIS_2026 = 0.65` ou `COFINS_2026 = 3.00`. Em sandbox o comportamento de dev e QAS permanece (GO x AC de fora, PIS 0,65, COFINS 3,00). Em produção o consultor grava `INCLUIR_GO_AC = true` e os PIS/COFINS do fiscal (PR-5 e PR-6) antes de rodar. Se o número conferido for exatamente 0,65 ou 3,00, pare e alinhe com o arquiteto; não comente a trava.

### Conferência das alíquotas internas antes da carga de produção (PR-6)

O mapa `interna` em `tabelas-aliquotas.apex` está com SP 18, GO 17 e ES 17. São a referência de teste e também alíquotas internas ordinárias: o fiscal pode confirmá-las como estão. Por isso não entram na trava que barra PIS 0,65, COFINS 3,00 e `INCLUIR_GO_AC = false`. Uma trava que exigisse número diferente bloquearia a carga certa ou empurraria alguém a comentar o `assert`.

Antes de rodar o script fora de sandbox, anote no registro da subida uma das duas conclusões. Sem essa anotação, a carga de produção não começa.

1. O fiscal confirmou SP 18, GO 17 e ES 17. O mapa permanece. A carga segue quando as outras travas já estiverem satisfeitas.
2. O fiscal passou outros números. Troque o mapa `interna` antes de rodar. Sem essa troca, não rode em produção.

O texto "teste:" nas descrições só é gravado em sandbox. O script não inventa o número do fiscal.

### Contagem no P7 e no P8

```
SELECT COUNT() FROM SBQQ__PriceRule__c
WHERE Name LIKE 'IBSCBS%' AND SBQQ__Active__c = true
```

- P7, depois da carga em produção: **0**.
- P8, depois de ativar e de calcular uma cotação de teste: **7**.

Ativação do P8, só em produção e só com a confirmação trocada para `true` na hora:

```
Boolean CONFIRMO_P8 = false;
if (!CONFIRMO_P8) System.assert(false, 'EPLAST-62: P8 nao confirmado. Nada foi ativado.');
Boolean sandbox = [SELECT IsSandbox FROM Organization LIMIT 1].IsSandbox;
if (sandbox) System.assert(false, 'EPLAST-62: P8 e producao. Em sandbox as regras ja nascem ativas.');
List<SBQQ__PriceRule__c> regras = [SELECT Id FROM SBQQ__PriceRule__c WHERE Name LIKE 'IBSCBS 0%'];
if (regras.size() != 7) System.assert(false, 'EPLAST-62: esperava 7 regras IBSCBS. Nada foi ativado.');
for (SBQQ__PriceRule__c r : regras) r.SBQQ__Active__c = true;
update regras;
```

Anote as duas contagens no registro da subida.

## 4. Como verificar esta correção, sem org

- `git diff main --name-only -- clients/eplast/force-app` não lista os 9 arquivos removidos nem o `Product Layout`.
- `cpq-config.apex` não contém `ATIVO = true` nem `less or equals` contra `StartDate__c`.
- `pytest tests/test_eplast62_merge_cpq.py` cobre o merge, a idempotência, a recusa do `force-app` do repositório e a ausência dos arquivos no pacote.
