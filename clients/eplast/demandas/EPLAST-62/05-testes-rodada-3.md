**Veredito:** reprovado
**Org de teste:** `sbx-eplast-qa`

# EPLAST-62 · Testes na sandbox de QA (IBS e CBS nas cotações do CPQ, fase 1), rodada 3

`sf org list` mostrou só `sbx-eplast-qa` (Org Id 00DHa000006vZtmMAE, QAS da Eplast, Partial Copy), conectada com o usuário da esteira `005bJ00000piKAaQAM` (ativo). O usuário de teste da conta de serviço Konecta (`005bJ00000hBJmYQAW`) continua inativo. Nenhum registro real foi lido ou alterado e nenhum dado de teste foi criado nesta rodada: só contagens e metadata.

## Resumo

Conforme a decisão do responsável de 10/12 (`03-design.md`, "QA da correção da regra 06"), conferi antes de calcular se as regras da QAS são as novas. **Ainda são as antigas**: o deploy de `0AfHa00000EZCZJKA5` levou a metadata (campo `PISCOFINSBase__c` existe na linha da cotação e na tabela `IBSCBSRate__c`), mas as 7 regras `IBSCBS` não foram recarregadas. Por isso **não repeti o cálculo e não julgo a correção da regra 06**: seria repetir o erro da rodada 2 contra a configuração antiga. Não há defeito de construção apontado nesta rodada.

## Falhas

### FALHA 1 (crítica) — regras de preço `IBSCBS` da QAS não foram recarregadas com a correção da regra 06
**Origem:** ambiente

Conferido por consulta (`SELECT SBQQ__Rule__r.Name, SBQQ__Field__c, SBQQ__Value__c FROM SBQQ__PriceCondition__c WHERE SBQQ__Rule__r.Name LIKE 'IBSCBS 0%' AND SBQQ__Index__c = 5`):
- `IBSCBS 05 - Calcular (PIS e COFINS sobre preço sem ICMS)`: campo `PISCOFINSIncludesICMS__c`, valor `false` (versão antiga; a nova usa `PISCOFINSBase__c`).
- `IBSCBS 06 - Calcular (PIS e COFINS sobre preço com ICMS)`: campo `PISCOFINSIncludesICMS__c`, valor `true` (versão antiga; é a que dava "value not of required type" na rodada 2).
- `SBQQ__PriceRule__c` com nome `IBSCBS%` ativas: 7.
- `IBSCBSRate__c`: 1 registro, `PISCOFINSBase__c` = `SEM_ICMS` (preenchido, ok).

O que falta e quem resolve: o consultor apaga as 7 regras `IBSCBS 0%` na QAS e roda de novo `carga/cpq-config.apex` (o script pula regra que já existe pelo nome), depois pede novo teste. O QA não altera regra de preço nem recarrega configuração. Não devolver ao builder.

## Retestagem das falhas da rodada 2

| Falha (rodada 2) | Situação |
|---|---|
| FALHA 1: regra `IBSCBS 06` devolve "value not of required type" | **Não julgada.** A correção está na metadata e no script, mas a QAS ainda tem a regra antiga (FALHA 1 desta rodada, ambiente). |
| FALHA 2: C11 sem usuário comercial ativo | **Persiste**, origem ambiente: ver FALHA 2. |
| FALHA 3: C8, sem alíquota de 2027 | **Persiste**, origem não exercitado: ver FALHA 3. |

### FALHA 2 (média) — C11, usuário comercial sem permissão de edição das tabelas: não executado
**Origem:** ambiente

A QAS não tem usuário comercial ativo e sem `PS_Fiscal_TabelaImpostos` designado para teste; `005bJ00000hBJmYQAW` está inativo (conferido, `IsActive` = false). Só vale a prova estrutural da verificação. Quem resolve: consultor, indicando um usuário comercial ativo.

### FALHA 3 (média) — C8 e a tabela de alíquotas de 2027: não exercitado
**Origem:** não exercitado

`IBSCBSRate__c` tem 1 registro (vigência 01/12/2026 a 31/12/2026). Não há alíquota de 2027, e o cálculo ainda depende da FALHA 1. Destrava: fiscal cadastra a vigência de 2027 (ou teste com data fora da vigência).

## Casos

| Caso | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|
| D0 Pacote na org | `05-deploy-qa.md` conferido: campo `PISCOFINSBase__c` em `SBQQ__QuoteLine__c` e `IBSCBSRate__c` (consulta a `FieldDefinition`); contagem de regras | componentes existem | os dois campos existem; 7 regras `IBSCBS` ativas | passou |
| Pré-condição: regras novas na QAS | consulta da condição 5 de `IBSCBS 05` e `06` | campo `PISCOFINSBase__c` | campo `PISCOFINSIncludesICMS__c` (antigo) | falhou (ambiente, FALHA 1) |
| C1 a C7, C9, C13, C14 | não executados: dependem do cálculo, e as regras da QAS são as antigas (que falham na 06 por prova da rodada 2) | ver `01-analise.md` | sem execução | não executado (ambiente) |
| C8 | ver FALHA 3 | alíquota de 2027, sem aviso | sem dado de 2027 | não executado |
| C10 regressão IPI e pedido | depende do cálculo | iguais | prova estrutural da verificação; sem prova de tela nesta rodada | não executado |
| C11 | ver FALHA 2 | recusa | só estrutural | não executado (ambiente) |
| C12 origem 9 recusada | prova da rodada 1: `bad value for restricted picklist field: 9`; mesmo pacote | recusa | passou na rodada 1 | passou (rodada anterior) |
| Regressão EPLAST-37 (`Protheus`) | diff do permission set: só bloco aditivo `GoodsOrigin__c` (rodada 2 e verificação); componente listado no deploy desta rodada | sem remoção | sem alteração nova no bloco | passou (estrutural) |

## Mudanças no usuário de execução e dado criado

Nenhuma: não atribuí permission set, não alterei campo do usuário e não criei registro. Nada a desfazer.

## O que pode ter saído da org

Nada: só consultas de metadata e contagem.

## Para a próxima rodada

Sem falha de construção. Roteiro reprovado só com falhas de ambiente e não exercitado: para no gate de build com uma pessoa. Antes de reaprovar: (1) apagar as 7 regras `IBSCBS 0%` e rodar de novo `carga/cpq-config.apex` na QAS; (2) indicar usuário comercial ativo para C11; (3) opcional, cadastrar a vigência de 2027 para C8. O QA então calcula pela tela e julga a correção da regra 06.
