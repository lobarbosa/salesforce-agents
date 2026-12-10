**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev`

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1), reverificação de 10/12 (rodada 2)

**Org confirmada:** `sf org list` mostra uma só org, `sbx-eplast-dev` (usuário de execução `005bJ00000piKAaQAM`, Org Id 00DHa000006vfMLMAY). Todos os comandos usaram `--target-org sbx-eplast-dev`. Nada na QAS.

## Resultado em uma frase

A FALHA 1 da rodada anterior (leitura da cotação pelo CPQ) está **corrigida**: com as 7 regras `IBSCBS%` ativas, o CPQ lê a cotação. Mas o **cálculo** (C1 a C8, C13, C14, R1, R2) **não pôde ser exercitado**: o motor de cálculo do CPQ (`QueueableCalculatorService`) falha com `SBSecurityException` mesmo com a licença do CPQ e o `SteelBrickCPQUser` atribuídos, e falha igual com as 7 regras da demanda desligadas. Não é defeito da construção (origem: ambiente). Nenhum caso executado falhou.

## Conferência da licença do CPQ (decisão de 10/12 no design)

| Item | Resultado |
|---|---|
| `PermissionSetLicenseAssign` do usuário | `SalesforceCPQ_CPQStandardPerm` presente (licenças 5 de 5 usadas) |
| `PermissionSetAssignment` do usuário | `SteelBrickCPQUser` presente (read em `SBQQ__PriceRule__c.SBQQ__ConditionsMet__c` e `SBQQ__AdvancedCondition__c` confirmado em `FieldPermissions`; `isAccessible()` em Apex = true) |
| `UserPackageLicense` SBQQ | 0 registros; `PackageLicense` SBQQ com `AllowedLicenses` = -1 (sem limite), logo não há o que atribuir |

Não removi a licença nem o `SteelBrickCPQUser` (decisão do responsável).

## Mudanças no usuário de execução e na configuração (feitas e desfeitas, conferidas)

| O quê | Antes | Durante | Depois |
|---|---|---|---|
| `PermissionSetAssignment` de `PS_Comercial_ImpostosCotacao` | não atribuído | atribuído (`0PaHa00000Ews3EKAR`) | removido (`COUNT` = 0) |
| `ProtheusSellerId__c` do usuário | vazio | `TESTE62` | vazio (query devolve null) |
| 7 regras `IBSCBS%`, `SBQQ__Active__c` | 7 ativas | desligadas por um teste e religadas | 7 ativas (`COUNT` = 7) |
| TraceFlag e DebugLevel (diagnóstico) | inexistentes | criados | apagados |
| Classes Apex `V62CalcCb` e `V62CalcTest` (auxiliares só para chamar o calculador do CPQ, fora do repositório) | inexistentes | implantadas na dev | removidas (`COUNT` de `ApexClass` `V62%` = 0) |

Mantido do build/gate: par ES x ES de `ICMSRate__c` (`a3XHa000000TyeTMAS`) com `IsBenefit__c` = true (configuração da demanda, já preenchida). Perfil, papel e outros permission sets: intocados. Dados de teste: fixture `cotacao-cpq-ibscbs.apex` rodada inteira (`FIXTURE_62_OK filiais=3 contas=8 produtos=12 cotacoes=14 linhas=172`) e apagada pelo script de limpeza (`FIXTURE_62_LIMPA`); contas, produtos `TESTE62*` e cotações de teste = 0. Nenhum job agendado pendente.

## Reteste da falha da rodada anterior

**FALHA 1 (rodada 1): corrigida.** `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', <cotação>)` com as 7 regras ativas devolveu o modelo (`READ_LEN=8560`), sem `FormulaMappingException`. Fórmulas novas conferidas nas 14 cotações: `OriginState__c`/`DestinationState__c`/`IsInterstateSale__c` = SP/SP/false (Q-09554), GO/GO/false, ES/ES/false, SP/RJ/true, SP/BA/true, GO/SP/true, ES/SP/true, GO/AC/true, SP/MG/true; cotação sem UF do cliente: destino nulo.

## Por que o cálculo não foi provado

Procedimento: criei as classes auxiliares na dev, li o modelo e chamei `SBQQ.ServiceRouter.load('SBQQ.QuoteAPI.QuoteCalculator', null, {"quote": <modelo>, "callbackClass": "V62CalcCb"})`, uma cotação por execução de Apex (uma transação por coisa). A chamada responde, mas o job assíncrono do CPQ falha, três vezes (14:14, 14:16 e 14:20 UTC):

`AsyncApexJob QueueableCalculatorService, Failed: Calculation error on quote Q-09554: SBQQ.SecurityUtils.SBSecurityException: Você não tem permissão read para o campo Condições atendidas no objeto Regra de preço.` (mensagem cortada em "Condição a...", que é o campo `SBQQ__AdvancedCondition__c`)

Diagnóstico:
- O job roda como o usuário da esteira (`CreatedById` = `005bJ00000piKAaQAM`), que tem as duas permissões de campo e o `SteelBrickCPQUser`.
- O log do job mostra o CPQ consultando o permission set de sessão `CPQIntegrationUserPermSetGroup` (existe na dev, tipo Session, 0 atribuições ao usuário da esteira). A decisão de 10/12 manda parar aqui, sem escalar para outro permission set do CPQ; não o atribuí.
- Com as 7 regras `IBSCBS%` desligadas (religadas em seguida), o erro é idêntico: a causa é independente da construção.
- Rodar o calculador dentro de um teste Apex também não gravou as linhas (`ICMSRate__c` e `CBSAmount__c` nulos), mesma causa.
- O editor de linhas (navegador) não está disponível para a sessão.

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| F0 | Fixture roda inteira com a permissão | `sf apex run -f fixtures/cotacao-cpq-ibscbs.apex` depois da atribuição | cria dados incluindo `GoodsOrigin__c` | `FIXTURE_62_OK filiais=3 contas=8 produtos=12 cotacoes=14 linhas=172` | passou |
| Leitura | CPQ lê a cotação com as 7 regras ativas (FALHA 1) | `QuoteReader` sobre a cotação, `COUNT` de regras ativas = 7 | sem exceção | `READ_LEN=8560` | passou |
| Apoio | UF de origem, destino e venda interestadual (base de C1 a C5) | `SELECT OriginState__c, DestinationState__c, IsInterstateSale__c` nas 14 cotações | SP/SP false, GO/GO false, ES/ES false; pares diferentes true; sem UF, destino nulo | conforme a lista acima | passou |
| Apoio | `GoodsOrigin__c` na linha (R1, parte estática) | consulta das linhas de Q-09554 e Q-09561 | origem copiada do produto (0, 1, 2, 3, 8) | 0, 1, 2, 3, 8 | passou |
| Estrutural | 7 regras na ordem, After Calculate, ativas | `SELECT` das regras | 01 a 07, ordem 10 a 70, ativas | 7 regras, ordem 10 a 70, 03 em modo Custom, 07 em modo Any | passou |
| C1, C2, C3, C4, C5, C13 | ICMS interno, par, 4% de importado, ES 7%, aritmética 88,00 / 0,79 / 0,09 | `QuoteCalculator` com callback de salvamento | linhas com ICMS, base, CBS, IBS | job do CPQ falha com `SBSecurityException`; linhas continuam nulas | não executado (ambiente) |
| C6 | Dado faltando: valores nulos, aviso, total nulo | idem | `TaxWarning*` preenchido | não calculou | não executado (ambiente) |
| C7, C8 | Nota de 2026 / ausente em 2027 | idem | `TaxInformativeNote__c` | não calculou | não executado (ambiente) |
| C9 | Troca de alíquota por vigência | idem | cotação nova usa a nova alíquota | não calculou | não executado (ambiente) |
| C10 | IPI, total atual e pedido iguais com regras ativas e inativas | idem | iguais | não calculou (nem com as regras inativas) | não executado (ambiente) |
| C14 | Totais somam os itens | idem | roll-ups corretos | não calculou | não executado (ambiente) |
| R1 | Mesma cadeia de automações (debug log) | log do job do calculador mostra só a leitura de configuração e a falha | cadeia sem sobreposição | sem execução do cálculo | não executado (ambiente) |
| R2 | 150 linhas, CPU abaixo de 7.000 ms | cotação de 150 linhas criada (Q-09567); cálculo não roda | CPU e SOQL medidos | sem medida | não executado (ambiente) |
| Config 1 a 6 | Vazio, "limpar", operador de vigência, ROUND/BLANKVALUE, fórmula cruzada, usuário que calcula (com e sem `PS_Comercial_ImpostosCotacao`) | depende do cálculo | avaliação como projetada | não exercitado | não executado (ambiente) |
| C11 (estrutural) | Comercial só lê as tabelas; fiscal edita | `ObjectPermissions` dos permission sets da demanda | comercial Read; fiscal Create/Edit/Read | `PS_Comercial_ImpostosCotacao`: read true, create/edit false nas duas tabelas; `PS_Fiscal_TabelaImpostos`: read, create e edit true | passou |
| C11 (negativo real) | Usuário sem permissão de edição é recusado | não há usuário não administrador na dev (PR-4) | recusa | sem evidência | não executado (ambiente: PR-4) |
| C12 | Origem fora de 0 a 8 recusada | `sf api request rest` PATCH `Product2/ProtheusId__c/TESTE62-OVAZIO` com `GoodsOrigin__c`="9" | erro, nada gravado | `INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST` em `GoodsOrigin__c`; origem continuou vazia | passou |
| R3 | Integração de produto grava com e sem a origem | PATCH com origem "5" e depois só `Description` | grava; sem o campo, não apaga a origem | 2 respostas `success: true`; origem "5" mantida, descrição gravada | passou |
| Conflito EPLAST-37 | Permission set `Protheus` | `git diff main` do arquivo `Protheus.permissionset-meta.xml`; `FieldPermissions` na org | só o bloco novo de `Product2.GoodsOrigin__c` | única alteração: esse bloco (leitura e edição); nenhum bloco existente removido | passou |

## O que ficou sem prova e o que destrava

Sem prova: o cálculo em si, ou seja C1 a C10, C13, C14, R1, R2 e os 6 pontos de configuração (as regras 02, 03, 05, 06 e 07 só foram provadas como "leem"; a avaliação das fórmulas e condições não rodou), mais o C11 negativo.

Origem: **ambiente**. O motor de cálculo do CPQ recusa o usuário da esteira na dev mesmo com licença e `SteelBrickCPQUser`. O que uma pessoa precisa fazer, uma destas:
1. Calcular as cotações de teste pelo editor de linhas do CPQ na dev, com um usuário que já calcula cotações lá (o fixture recria as 14 cotações em um comando; as regras estão ativas), e conferir `ICMSRate__c`, `CBSAmount__c` etc. nas linhas; ou
2. Autorizar o responsável a atribuir ao usuário da esteira o que o calculador exige (provavelmente o grupo `CPQIntegrationUserPermSetGroup` ou o permission set de administrador do CPQ; o agente não o fez por não estar na decisão de 10/12), e rodar a verificação de novo; ou
3. Provar o cálculo na QAS, na sessão de QA, onde há usuário comercial real com CPQ (a QA também resolve a PR-4 do C11 negativo).

## O que pode ter saído da org

Nada saiu. A fixture usa o desvio `TriggerUtility.bypassTrigger` nas contas (sem consulta à BrasilAPI nem envio ao Protheus) e não cria pedido. As chamadas ao calculador do CPQ não geram chamada externa. As cotações, linhas, contas, filiais, oportunidades e produtos de teste foram apagados.

## Pacote de Marketing Cloud

A demanda não tem `mc/`; nada a validar.
