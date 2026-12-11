**Veredito:** reprovado
**Org de teste:** `sbx-eplast-qa`

# EPLAST-62 · Testes na sandbox de QA (IBS e CBS nas cotações do CPQ, fase 1), rodada 6

`sf org list` mostrou só `sbx-eplast-qa` (Org Id 00DHa000006vZtmMAE, QAS da Eplast, Partial Copy), usuário da esteira `005bJ00000piKAaQAM`. Deploy desta rodada: `0AfHa00000EZGrSKAX` (Succeeded, commit `74bea4ec`). O usuário Konecta de teste `005bJ00000hBJmYQAW` segue inativo. Aviso do preflight (EPLAST-37 também mexe em `Protheus.permissionset`): não atribuí nem alterei esse permission set nem o de ninguém.

## Resumo

As duas falhas de construção da rodada 5 estão **corrigidas**: o cálculo pela tela do CPQ dá 88,00 / 0,79 / 0,09 / 0,00 em SP para RJ, e produto sem origem não calcula e avisa. Nenhuma falha de construção nesta rodada. O veredito é reprovado só porque dois critérios não puderam ser provados por limite de ambiente: C8 (vigência de 2027, sem registro de 2027 e sem como criar cotação com data futura) e C11 (usuário comercial sem permissão de edição: a prova pela tela exige o "Login como", que a ferramenta não alcança). Por isso a demanda para no gate de build com uma pessoa, e não volta ao builder.

## Falhas

### FALHA 1 (média) — C11, usuário comercial sem permissão de edição das tabelas: só prova estrutural
**Origem:** ambiente

Tentei: usuário indicado pelo responsável, o primeiro ativo (Ana Pereira, `005bJ000004gGVxQAM`, perfil Comercial - Analista, ativa, sem `PS_Fiscal_TabelaImpostos`; consulta a `PermissionSetAssignment`: 0 linhas dos dois permission sets da demanda). Abri a página do usuário em Configuração para usar "Login como"; a página é um quadro e a ferramenta não alcançou o botão (timeout). Prova estrutural obtida (`ObjectPermissions`): `PS_Comercial_ImpostosCotacao` dá leitura sem edição em `ICMSRate__c` e `IBSCBSRate__c` (Read true, Edit false); `PS_Fiscal_TabelaImpostos` dá leitura e edição. Esse usuário hoje não tem nenhum dos dois, então não lê a tabela até o consultor atribuir o PS comercial. Falta: alguém logar como esse usuário (ou o próprio usuário, na homologação) depois de ter `PS_Comercial_ImpostosCotacao`, tentar editar um registro de teste da tabela (esperado: recusado) e abri-lo (esperado: lê). Quem resolve: o consultor. Persiste da rodada 5 (FALHA 3), com a prova estrutural acrescentada.

### FALHA 2 (média) — C8, cotação de 2027: não exercitado
**Origem:** não exercitado

Tentei: confirmar que `IBSCBSRate__c` só tem a vigência de 2026 (1 registro); criar cotação com data de criação passada ou futura por Apex (`CreatedDate` não é gravável: erro de compilação), porque a data de referência é a de criação da cotação. Sem como simular 2027, a nota informativa (some a partir de 01/01/2027) e as alíquotas de 2027 não se provam. Destrava: o fiscal cadastra a vigência de 2027 e o teste é feito a partir de 01/01/2027, ou o consultor confere na virada. Persiste da rodada 5 (FALHA 4).

### FALHA 3 (média) — C10, pedido gerado a partir da cotação: não exercitado
**Origem:** não exercitado

A parte da cotação (IPI, total sem IPI, total atual) foi provada (ver casos). Gerar o pedido da cotação de teste dispara a cadeia para o Protheus (`OrderAdapter`); não gerei para não chamar o ERP a partir de dado sintético sem necessidade. Fica para o roteiro do cliente (Teste 9). A premissa PA-3 diz que o pedido não muda.

## Retestagem da rodada 5

| Falha (rodada 5) | Situação |
|---|---|
| FALHA 1: base, CBS e IBS com a alíquota dividida por 100 duas vezes | **Corrigida.** Q-09487: base 88, CBS 0,79, IBS estadual 0,09, municipal vazio/0. |
| FALHA 2: produto sem origem calculado sem aviso | **Corrigida.** Q-09493: `GoodsOrigin__c` = `SEM_ORIGEM`, IBS e CBS vazios, aviso na linha e na cotação. |
| FALHA 3: C11 (ambiente) | **Persiste** (FALHA 1 desta rodada). |
| FALHA 4: C8 (não exercitado) | **Persiste** (FALHA 2 desta rodada). |

## Pré-condições conferidas

| Conferência | Consulta | Obtido | Status |
|---|---|---|---|
| Pacote da `05-deploy-qa.md` | deploy Succeeded; campos de linha e cotação, 2 tabelas e permission sets lidos por consulta | existem | passou |
| Regras recarregadas na QAS (versão sem `/ 100`) | `SBQQ__PriceAction__c` das 7 regras `IBSCBS` | 46 ações; fórmulas da regra 05 sem divisão por 100; 6 regras ativas, 06 inativa | passou |
| Tabelas | `COUNT` | 80 de `ICMSRate__c`, 1 de `IBSCBSRate__c` | passou |

## Casos

Cálculo feito de verdade pela tela: editor de linhas do CPQ (`/apex/SBQQ__sb?id=<cotação>`), Calculate e Save, e depois consulta das linhas. Cotações de teste (conta `TESTE EPLAST-62`).

| Caso | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|
| C2/C13 SP para RJ, nacional, preço 100 (Q-09487) | Calculate e Save; consulta da linha | ICMS 12; base 88,00; CBS 0,79; IBS estadual 0,09; municipal 0 | `ICMSRate__c` 12, `NetPriceExICMS__c` 88, `IBSCBSBase__c` 88, `CBSAmount__c` 0,79, `IBSStateAmount__c` 0,09, municipal null; capturas `01-...jpg` e `02-...jpg` | passou |
| C1 mesmo estado, SP para SP (Q-09484) | idem | ICMS 18; base 82,00; CBS 0,74; IBS 0,08 | 18 / 82 / 0,74 / 0,08 | passou |
| C3 importado para outro estado (Q-09491, origens 1, 2, 3 e 8) | idem | ICMS 4 nas quatro linhas; base 96,00 | ICMS 4, base 96, CBS 0,86, IBS 0,10 nas 4 linhas | passou |
| C4 origens 4, 5, 6, 7 não recebem 4% (Q-09492) | idem | par da tabela (12) | ICMS 12, base 88, CBS 0,79 nas 4 linhas | passou |
| C5 ES para ES (Q-09486) | idem | alíquota do par ES-ES | ICMS 7, base 93, CBS 0,84, IBS 0,09 | passou |
| C6 produto sem origem (Q-09493) | idem | IBS e CBS vazios, aviso, total não exibido | IBS/CBS null, `TaxWarning__c` = "IBS e CBS não calculados: falta origem...", `TaxWarningLines__c` 1, `TotalWithIBSCBS__c` null; captura `03-...jpg` | passou |
| C6 conta sem UF de cobrança (Q-09494) | idem | vazio e aviso na cotação | linha null com aviso; `TaxWarningMessage__c` = "1 linha(s) sem cálculo de IBS e CBS: confira..."; total null; captura `04-...jpg` | passou |
| C6 par sem linha na tabela, GO para AC (Q-09495) | idem | vazio e aviso | 2 linhas null com aviso; mensagem "2 linha(s) sem cálculo..."; total null | passou |
| C7 nota informativa de 2026 | consulta de Q-09484, 09487, 09493, 09496 | texto da nota | `TaxInformativeNote__c` = "Em 2026 os valores de IBS e CBS são apenas informativos." | passou (campo; tela e documento ficam para o roteiro) |
| C9 alíquota alterada na tabela vale para cotação nova, sem deploy | criei registro de teste GO para AC (ICMS 9, 2026) na tabela; cotação nova Q-09497 (GO para AC); Calculate e Save; reconsulta de Q-09495 (antiga) | nova usa 9; antiga não muda | Q-09497: ICMS 9, base 91, CBS 0,82; Q-09495 continua vazia com aviso; captura `05-...jpg`. Registro de teste apagado | passou |
| C10 IPI e totais (Q-09496, IPI 0, 5 e 9,75) | idem; consulta | IPI 0/5/9,75; total sem IPI 100 cada; total atual inalterado | `IPIAmount__c` 0 / 5 / 9,75; `Total_sem_IPI__c` 100 nas três; `SBQQ__NetAmount__c` 314,75 | passou (parte da cotação) |
| C10 pedido gerado | não gerado | pedido leva os mesmos campos | — | não executado (FALHA 3) |
| C14 totais somam as linhas (Q-09496, 3 linhas) | consulta da cotação | CBS 3×0,79=2,37; IBS 3×0,09=0,27; total com IBS/CBS = líquido + IBS + CBS; total atual igual | `TotalCBS__c` 2,37, `TotalIBS__c` 0,27, `TotalWithIBSCBS__c` 317,39 (314,75+2,37+0,27), `SBQQ__NetAmount__c` 314,75 | passou |
| C8 cotação de 2027 | ver FALHA 2 | | | não executado |
| C11 sem permissão de edição | ver FALHA 1 | recusa ao editar; leitura ok | prova estrutural: PS comercial Edit false, PS fiscal Edit true | não executado pela tela |
| C12 origem 9 recusada | rodada 5: Apex em produto de teste | recusa | `bad value for restricted picklist field: 9` (rodada 5; metadata do picklist não mudou nesta) | passou (rodada 5) |
| Regressão EPLAST-37 (`Protheus`) | nada atribuído nem alterado | sem remoção | sem alteração | passou (estrutural) |

As capturas guardadas mostram a página de cada cotação de teste depois do Save; os valores calculados estão nas consultas acima.

## Mudanças no usuário de execução e desfeitas

- `ProtheusSellerId__c` de `005bJ00000piKAaQAM`: era vazio; pus `TESTE62` para a validation `CheckAccountOwnerHasProtheusSellerId` deixar criar as contas de teste; devolvi para vazio (conferido `null`).
- `PS_Comercial_ImpostosCotacao`: já estava atribuído a ele por pessoa (contagem 1 antes e depois); não atribuí nem retirei. Perfil, papel e outros usuários intocados. Nenhuma alteração no usuário Ana Pereira (só consulta de atribuições).

## O que pode ter saído da org

Fixture `fixtures/cotacao-cpq-ibscbs.apex` (cópia com `LINHAS_R2 = 0` e duplicidade permitida): 3 filiais, 1 condição de pagamento, 8 contas, 3 oportunidades, 12 produtos e 14 cotações `TESTE EPLAST-62` (13 da fixture e Q-09497), contas pelo desvio `TriggerUtility.bypassTrigger` (sem fila para o Protheus). Mais 1 registro de teste em `ICMSRate__c` (GO para AC, 9%). Sem e-mail, sem callout, sem pedido. Tudo apagado (`cotacao-cpq-ibscbs-limpar.apex` e `delete` do registro de ICMS): contagem 0 de conta, cotação e produto de teste; `ICMSRate__c` voltou a 80.

## Para a próxima rodada

Sem falha de construção: o builder não é acionado. Uma pessoa resolve o ambiente: (1) C11, atribuir `PS_Comercial_ImpostosCotacao` ao usuário comercial indicado (ou conferir na homologação com um usuário comercial real), e (2) C8, o fiscal cadastrar a vigência de 2027. O C10 do pedido segue no roteiro do cliente.
