**Veredito:** aprovado
**Org de teste:** `sbx-eplast-qa`

# EPLAST-62 · Testes na sandbox de QA (IBS e CBS nas cotações do CPQ, fase 1), rodada 7

`sf org list` mostrou só `sbx-eplast-qa` (Org Id 00DHa000006vZtmMAE, QAS da Eplast, Partial Copy), usuário da esteira `005bJ00000piKAaQAM`. Deploy desta rodada: `0AfHa00000EZFLDKA5` (Succeeded, commit `f63ff6b7`). O usuário Konecta de teste `005bJ00000hBJmYQAW` segue inativo. Aviso do preflight (EPLAST-37 também mexe em `Protheus.permissionset`): não atribuí nem alterei esse permission set nem o de ninguém.

## Escopo desta rodada

Conforme a decisão do responsável de 10/12/2026 (`03-design.md`, última seção): a rodada 6 não teve nenhuma falha de construção e provou o cálculo pela tela. Esta rodada confere que a QAS segue como na rodada 6 (contagens e fórmulas), recalcula **uma** cotação de teste como prova de vida e reaproveita as evidências da rodada 6. C8, C10 e C11 passam a ser prova da homologação, registrados abaixo como "provados na homologação" (não como falha). Não há `### FALHA` nesta rodada.

## Retestagem da rodada 6

| Falha (rodada 6) | Situação |
|---|---|
| FALHA 1: C11, usuário comercial sem edição (ambiente) | **Não é mais falha da esteira**, por decisão do responsável: prova pela tela na homologação (Teste 8 do roteiro). Prova estrutural da rodada 6 mantida; permissão não foi alterada. |
| FALHA 2: C8, cotação de 2027 (não exercitado) | **Não é mais falha da esteira**, por decisão: a vigência de 2027 agora existe na QAS (2 registros em `IBSCBSRate__c`); prova na virada, a partir de 01/01/2027 (Teste 7 do roteiro). |
| FALHA 3: C10, pedido gerado (não exercitado) | **Não é mais falha da esteira**, por decisão: prova na homologação (Teste 9 do roteiro). |

## Pré-condições conferidas (iguais à rodada 6)

| Conferência | Consulta | Obtido | Status |
|---|---|---|---|
| Pacote da `05-deploy-qa.md` | deploy Succeeded; consultas ao objeto e às tabelas | tabelas `ICMSRate__c` e `IBSCBSRate__c` consultáveis, regras presentes | passou |
| Regras de preço | `SBQQ__PriceRule__c` `IBSCBS%` | 7 regras: 01, 02, 03, 04, 05, 07 ativas; 06 inativa | passou |
| Ações de preço | `COUNT` de `SBQQ__PriceAction__c` das regras `IBSCBS%` | 46 (igual à rodada 6) | passou |
| Fórmulas da regra 05 | leitura de `SBQQ__Formula__c` | sem divisão por 100; usam `ICMSRate__c * (1 - BLANKVALUE(ICMSBaseReduction__c, 0))` e `BLANKVALUE(<alíquota>, 0)` | passou |
| `SEM_ORIGEM` nas condições | `COUNT` de `SBQQ__PriceCondition__c` com valor `SEM_ORIGEM` | 3 | passou |
| Tabela de ICMS | `COUNT` | 80 registros de `ICMSRate__c` (igual à rodada 6) | passou |
| Tabela de IBS e CBS | consulta de vigência e alíquotas | 2 registros: um de 2026 (CBS 0,9; IBS estadual 0,1; municipal 0) e um de 2027 (01/01 a 31/12/2027; CBS 10,4; IBS estadual 0,05; municipal 0,05) | passou |

## Prova de vida (cálculo pela tela)

Fixture `fixtures/cotacao-cpq-ibscbs.apex` (cópia com `LINHAS_R2 = 0` e duplicidade permitida para as contas): 13 cotações de teste. Usei só a Q-09501 (conta de teste RJ, filial SP, produto origem 0, preço 100). Editor de linhas do CPQ (`/apex/SBQQ__sb?id=<cotação>`), Calculate e Save, e consulta da linha.

| Caso | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|
| C2/C13 SP para RJ, nacional, preço 100 (prova de vida) | Calculate e Save pela tela; consulta da linha | ICMS 12; base 88,00; CBS 0,79; IBS estadual 0,09; municipal 0 | `ICMSRate__c` 12, `NetPriceExICMS__c` 88, `IBSCBSBase__c` 88, `CBSAmount__c` 0,79, `IBSStateAmount__c` 0,09, `IBSMunicipalAmount__c` 0; captura `evidencias/01-prova-de-vida-cotacao-de-teste-sp-para-r.jpg` (página da Q-09501 depois do Save) | passou |

## Casos aprovados na rodada 6 e reaproveitados (sem repetir)

Mesmas regras, ações, fórmulas e tabelas (conferidas acima); evidência detalhada em `05-testes-rodada-6.md`, com capturas daquela rodada no histórico do git.

| Caso | Evidência (rodada 6) | Status |
|---|---|---|
| C1 SP para SP (Q-09484): ICMS 18, base 82, CBS 0,74, IBS 0,08 | consulta das linhas | passou |
| C3 importado, origens 1, 2, 3 e 8 (Q-09491): ICMS 4, base 96 | consulta das linhas | passou |
| C4 origens 4 a 7 (Q-09492): ICMS 12, base 88 | consulta das linhas | passou |
| C5 ES para ES (Q-09486): ICMS 7, base 93 | consulta das linhas | passou |
| C6 sem origem, conta sem UF, par sem linha (Q-09493 a 09495): vazio e aviso, total vazio | consulta e capturas `03`/`04` da rodada 6 | passou |
| C7 nota informativa de 2026 (campo) | consulta dos campos | passou |
| C9 alíquota alterada na tabela vale para cotação nova (Q-09497) | consulta e captura `05` da rodada 6 | passou |
| C10 IPI e totais, parte da cotação (Q-09496) | `IPIAmount__c` 0 / 5 / 9,75; `Total_sem_IPI__c` 100; total atual 314,75 | passou |
| C12 origem 9 recusada | Apex: `bad value for restricted picklist field: 9` | passou |
| C14 totais somam as linhas (Q-09496) | `TotalCBS__c` 2,37; `TotalIBS__c` 0,27; `TotalWithIBSCBS__c` 317,39 | passou |
| Regressão EPLAST-37 (`Protheus`) | nada atribuído nem alterado | passou (estrutural) |

## Provados na homologação (decisão do responsável, 10/12/2026)

| Caso | Motivo de não ser provado pela esteira | Onde se prova | Valor esperado |
|---|---|---|---|
| C8 cotação de 2027 | data de referência é a de criação da cotação; não há como criar cotação com data futura (`CreatedDate` não é gravável) | Teste 7 do roteiro, a partir de 01/01/2027 | base 88,00; CBS 9,15; IBS estadual 0,04; municipal 0,04; total com IBS e CBS 109,23; sem a nota de 2026 |
| C10 pedido gerado | gerar o pedido dispara o Protheus (`OrderAdapter`) | Teste 9 do roteiro | pedido igual ao de antes, sem campo novo de IBS e CBS (premissa PA-3) |
| C11 usuário comercial sem edição das tabelas | a ferramenta não alcança o "Login como" | Teste 8 do roteiro, com usuário comercial que tenha `PS_Comercial_ImpostosCotacao` | abre para leitura; edição recusada |

Prova estrutural do C11 (rodada 6, `ObjectPermissions`): `PS_Comercial_ImpostosCotacao` dá Read true e Edit false em `ICMSRate__c` e `IBSCBSRate__c`; `PS_Fiscal_TabelaImpostos` dá leitura e edição.

## Mudanças no usuário de execução e desfeitas

- `ProtheusSellerId__c` de `005bJ00000piKAaQAM`: era vazio; pus `TESTE62` para a validation `CheckAccountOwnerHasProtheusSellerId` deixar criar as contas de teste; devolvi para vazio (conferido `null`).
- `PS_Comercial_ImpostosCotacao`: já estava atribuído a ele por pessoa (contagem 1); não atribuí nem retirei. Perfil, papel e outros usuários intocados.

## O que pode ter saído da org

Fixture `cotacao-cpq-ibscbs.apex` (`LINHAS_R2 = 0`): 3 filiais, 1 condição de pagamento, 8 contas, 3 oportunidades, 12 produtos e 13 cotações `TESTE EPLAST-62`, contas pelo desvio `TriggerUtility.bypassTrigger` (sem fila para o Protheus). Sem e-mail, sem callout, sem pedido. Tudo apagado com `cotacao-cpq-ibscbs-limpar.apex`: contagem 0 de conta, cotação e produto de teste. Nenhuma alteração em tabela de alíquotas nesta rodada (`ICMSRate__c` segue 80, `IBSCBSRate__c` 2).

## Para a homologação

Roteiro do cliente em `05-roteiro-cliente.md`, com os Testes 7, 8 e 9 como provas pendentes. Em paralelo, um desenvolvedor Salesforce da Konecta valida a implementação na QAS; o que ele achar volta como correção pela esteira.
