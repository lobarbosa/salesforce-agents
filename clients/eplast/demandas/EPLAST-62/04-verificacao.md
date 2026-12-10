**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (Org Id 00DHa000006vfMLMAY, conferida por `sf org list`; todos os comandos com `--target-org sbx-eplast-dev`)

# EPLAST-62 · Verificação do build, rodada 3 (10/12)

## Resultado em uma frase

A correção da rodada 1 (leitura da cotação pelo CPQ) está provada. O cálculo em si (C1 a C14, R1, R2, e a correção da `IBSCBS 06`) **não pôde ser exercitado**: o job de cálculo do CPQ continua falhando com `SBSecurityException` mesmo com o acesso espelhado de quem calcula e com o administrador do CPQ. Origem: ambiente. Nenhum caso executado falhou. A prova do cálculo fica com o QA pela tela (decisão de 10/12 em `03-design.md`).

## Falhas da rodada anterior (`04-verificacao-rodada-1.md`)

| Falha | Estado | Evidência |
|---|---|---|
| FALHA 1 (regras 02 e 03 quebravam a leitura, `FormulaMappingException` em `BranchState__c`) | **Corrigida** | Apex anônimo: `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', <id>)` nas 14 cotações `TESTE EPLAST-62` com as 7 regras `IBSCBS%` ativas (`COUNT` = 7): `LEITURA ok=14 falha=0` |
| Correções da rodada 2 do build (`IBSCBS 06`, "value not of required type") | **Não provada** | Só o cálculo avalia a regra 06; não rodou (ver Falha 1 abaixo) |

## Estado do usuário da esteira (`005bJ00000piKAaQAM`) e o que mudei

Estado ao abrir (por `PermissionSetAssignment`): `PS_Comercial_ImpostosCotacao`, `PS_Comercial_ScorePrioridade`, `PS_Comercial_SinaisComerciais`, `SalesforceCPQUserAccess`, `SteelBrickCPQCustomerUser`, `SteelBrickCPQUser` e um permission set gerado pela plataforma (`X00ex...`). `UserPackageLicense` do usuário: vazio (o acesso ao CPQ vem pela licença de permission set). Tudo isso já estava atribuído por pessoa: **não removi nada disso** (decisão de 10/12, "nova verificação depois de atribuição feita por pessoa").

| O quê | Antes | Durante | Depois (conferido) |
|---|---|---|---|
| `CPQIntegrationUserPermSetGroup` (0PG...2RdW) | não atribuído | atribuído (0PaHa00000ExOUUKA3) | removido |
| `SteelBrickCPQAdmin` | não atribuído | atribuído (0PaHa00000ExFCiKAN) | removido |
| Lista final de atribuições | igual à de abertura | | igual à de abertura (7 itens, listados acima) |

Por não ter sido eu quem atribuiu `PS_Comercial_ImpostosCotacao` nesta rodada, ele permanece. `ProtheusSellerId__c` não foi tocado (a fixture não foi recriada). Par ES x ES de `ICMSRate__c` (`a3XHa000000TyeTMAS`): `IsBenefit__c` = true (conferido; preenchido na rodada 1 por decisão do gate). Nada na QAS.

## Falha (ambiente, não é defeito de construção)

### FALHA 1 (crítica) — o cálculo do CPQ não roda na dev para o usuário da esteira
**Origem:** ambiente

**Como reproduzir:** Apex anônimo que atualiza uma linha da cotação de teste Q-09568 (mesma quantidade) dispara o job `QueueableCalculatorService`. Duas tentativas: (1) com o acesso de abertura (já espelhando quem calcula); (2) depois de atribuir `CPQIntegrationUserPermSetGroup` e `SteelBrickCPQAdmin`.
**Obtido (nas duas):** `Failed ... Calculation error on quote Q-09568: SBQQ.SecurityUtils.SBSecurityException: Você não tem permissão read para o campo Condições atendidas no objeto Regra de preço.` As 172 linhas seguem com `ICMSRate__c` e `CBSAmount__c` vazios (`COUNT` = 0).
**Esperado:** job concluído e campos de imposto gravados.
**O que tentei além:** criar por Tooling API uma classe `SBQQ.CalculateCallback` para calcular por `ServiceRouter.load`: recusada ("Dependent class is invalid ... PermissionSet.HasActivationRequired"), pacote CPQ da dev com classes inválidas.
**O que destravaria:** a pessoa que administra o CPQ na dev recompila/atualiza o pacote ou calcula pela tela. O erro é de leitura de campo do pacote em `SBQQ__PriceRule__c`, também com as regras da demanda desligadas (diagnóstico das rodadas anteriores), então não aponta para a construção. O QA prova pela tela (decisão de 10/12).

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| L1 | CPQ lê a cotação com as 7 regras ativas (FALHA 1 da rodada 1) | `QuoteReader` nas 14 cotações de teste | sem exceção | ok=14, falha=0 | passou |
| F1 | Fixture (reaproveitada da dev) | `COUNT` de contas, cotações e linhas | 8 contas, 14 cotações, 172 linhas | 8, 14, 172 | passou |
| S1 | Seleção de UF por cotação (insumo dos C1 a C5, C13) | consulta de `OriginState__c`, `DestinationState__c`, `IsInterstateSale__c` | SP>SP, GO>GO, ES>ES internas; SP>RJ, SP>BA, GO>SP, ES>SP interestaduais; sem UF de destino não interestadual | Q-09568 SP>SP F; Q-09569 GO>GO F; Q-09570 ES>ES F; Q-09571 SP>RJ T; Q-09572 SP>BA T; Q-09573 GO>SP T; Q-09574 ES>SP T; Q-09578 SP>vazio F; Q-09579 GO>AC T | passou (parcial: é só a fórmula, não a alíquota) |
| C1 a C4, C6, C13 | Alíquota interna, interestadual, origens 1/2/3/8 a 4%, 6/7 pela tabela, dado faltando, aritmética 88,00/0,79/0,09 | cálculo | valores gravados | cálculo não roda (Falha 1) | não executado (ambiente) |
| C5 | ES x ES 7% e benefício | tabela conferida; cálculo não roda | efetiva 7%, benefício marcado | `IsBenefit__c` = true no par; alíquota na linha não medida | não executado (ambiente) |
| Regra `IBSCBS 06` corrigida | Erro "value not of required type" some | cálculo | sem erro, base 88,00 | cálculo não roda | não executado (ambiente) |
| C7, C8 | Nota 2026; sem alíquota em 2027 | cálculo | `TaxInformativeNote__c` | cálculo não roda; C8 também depende do fiscal cadastrar 2027 | não executado (ambiente / não exercitado) |
| C9, C14 | Vigência e totais | cálculo | totais somam | cálculo não roda | não executado (ambiente) |
| C10, cenários 9 e 15 | IPI, `Opportunity.Amount` iguais com regras ativas e inativas | cálculo | iguais | cálculo não roda | não executado (ambiente) |
| R1 | Mesma cadeia de automações | debug log de cálculo | igual | cálculo não roda | não executado (ambiente) |
| R2 | 150 linhas, CPU abaixo de 7.000 ms | Q-09581 existe com 150 linhas; cálculo não roda | CPU e SOQL medidos | sem medida | não executado (ambiente) |
| Config 1 a 6 | Pontos de configuração do CPQ (vazio, "limpar", operador de vigência, ROUND/BLANKVALUE, fórmula cruzada, usuário que calcula) | cálculo | avaliação como projetada | só a leitura é provada (L1) | não executado (ambiente) |
| C11 (estrutural) | Comercial só lê as tabelas; fiscal edita | `ObjectPermissions` (rodada 1, sem mudança nos PS nesta rodada) | comercial Read; fiscal Create/Edit/Read | provado na rodada 1 | passou |
| C11 (negativo real) | Usuário sem permissão de edição é recusado | não há usuário comercial não administrador (PR-4) | recusa | sem evidência | não executado (ambiente: PR-4; pendência conhecida) |
| C12 | Origem fora de 0 a 8 recusada | rodada 1 (`INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST` para "9") | erro | provado na rodada 1; nada mudou | passou (rodada 1) |
| R3 | Integração de produto grava com e sem origem | rodada 1 | grava, sem apagar a origem | provado na rodada 1 | passou (rodada 1) |
| Tabelas | Carga das alíquotas | `COUNT` | 80 de `ICMSRate__c`, 1 de `IBSCBSRate__c` | 80 e 1 | passou |

## Pendências conhecidas (não são de construção)

- C11 negativo (usuário comercial sem permissão de edição, PR-4): consultor indica o usuário.
- C8 (2027): o fiscal cadastra a vigência de 2027, ou o QA usa cotação com data fora da vigência de 2026 (prova do aviso).
- Cálculo (C1 a C14, R1, R2, regra 06 corrigida): QA pela tela, com as cotações abaixo.

## Cotações de teste que ficaram na dev (não limpei, para o teste pela tela)

Contas `TESTE EPLAST-62 <UF>` (8), oportunidades `TESTE EPLAST-62 Opp SP/GO/ES`, filiais e produtos `TESTE62-*` ficaram. Cotações (linhas): Q-09568 SP>SP (1), Q-09569 GO>GO (1), Q-09570 ES>ES (1), Q-09571 SP>RJ (1), Q-09572 SP>BA (1), Q-09573 GO>SP (1), Q-09574 ES>SP (1), Q-09575 SP>RJ (4), Q-09576 SP>RJ (4), Q-09577 SP>SP (1), Q-09578 SP>sem UF (1), Q-09579 GO>AC (2), Q-09580 SP>MG (3), Q-09581 SP>RJ (150, para R2). Limpeza depois da tela: `fixtures/cotacao-cpq-ibscbs-limpar.apex`.

Uma linha de Q-09568 foi regravada com o mesmo valor para disparar o cálculo (2 jobs falhos, nada mudou nos dados).

## Regressão

Objeto novo e metadata aditiva; nenhum Flow, trigger ou classe alterado (provado na rodada 1: 0 referências, 0 arquivos no diff). Nesta rodada a leitura da cotação pelo CPQ com as 7 regras ativas passou (L1), o que cobre o risco de quebrar o editor de linhas das cotações existentes. Não retestado e deveria: o cálculo de cotação existente com as regras ativas (mesma causa de ambiente); `Protheus` (permission set) com a EPLAST-37 só no merge.

## O que pode ter saído da org

Nada. Sem chamada externa, sem e-mail, sem registro criado pela cadeia. Conta de teste usa `TriggerUtility.bypassTrigger` (criada na rodada anterior). Esta rodada não criou registros novos.

## Análise estática

Não se aplica: a demanda não cria classe, trigger, Flow nem LWC.
