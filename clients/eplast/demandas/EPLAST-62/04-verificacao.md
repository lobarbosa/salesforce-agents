**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (sandbox de dev da Eplast, conferida por `sf org list`; única org conectada, Org Id 00DHa000006vfMLMAY; todos os comandos com `--target-org sbx-eplast-dev`)

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1), rodada 3 de reverificação (10/12, depois da atribuição feita por pessoa)

## Resultado em uma frase

Nenhum caso executado falhou, mas o **cálculo** (C1 a C10, C13, C14, R1, R2 e os 6 pontos de configuração do CPQ) **continua sem prova**: o job do calculador do CPQ (`QueueableCalculatorService`) falha com `SBSecurityException` mesmo com a atribuição feita pela pessoa e com os permission sets do CPQ autorizados no gate, e falha igual com as 7 regras `IBSCBS%` desligadas. Origem: ambiente. A construção pode estar certa; não há evidência de defeito.

## Divergências registradas

- **Preflight diz "a demanda ainda não tem componentes no repositório" e etapa `build`.** Não é verdade nesta etapa: o build está `concluído` e a branch tem os componentes (69 arquivos de metadata em `force-app`, conferidos na rodada anterior). Preflight gerado antes do build; não bloqueou nada.
- **EPLAST-37 (aguardando_homologacao) também mexe em `permissionsets/Protheus`.** O diff desta branch contra `main` traz só o bloco novo (`Product2.GoodsOrigin__c`, leitura e edição), nada removido (conferido na rodada anterior; nenhum arquivo de `force-app` mudou desde então). Sem colisão nesta branch e o `Protheus` não é usado pelos casos de cálculo. A conferência dos blocos da EPLAST-37 fica para o merge.

## Retestes da rodada anterior

| Item da rodada anterior | Situação |
|---|---|
| FALHA 1 (CPQ não lê a cotação, `FormulaMappingException` em `BranchState__c`) | **Continua corrigida.** `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', ...)` nas 14 cotações de teste, com as 7 regras ativas: `READ ok=14 erros=()` |
| Ambiente: calculador do CPQ recusa o usuário da esteira (`SBSecurityException`) | **Persiste, origem ambiente.** Ver abaixo |

## Estado do usuário da esteira ao começar (design, decisão de 10/12, item 1)

Usuário `005bJ00000piKAaQAM` (perfil Administrador do sistema, ativo). O outro usuário com username da Konecta (`005bJ00000hBJmYQAW`) está inativo e não foi usado.

- Permission sets: `PS_Comercial_ScorePrioridade`, `PS_Comercial_SinaisComerciais`, **`PS_Comercial_ImpostosCotacao`** (esta é a atribuição feita por pessoa; não removi), **`SteelBrickCPQUser`**. Nenhum grupo de permission set atribuído.
- Licença de permission set: `SalesforceCPQ_CPQStandardPerm` (licença do CPQ).
- Licença de pacote (`UserPackageLicense`) de `SBQQ`: 0 registros (nenhuma atribuída).
- `ProtheusSellerId__c`: vazio (não precisei preenchê-lo: reaproveitei a fixture, não rodei o script de criação).
- 7 regras `IBSCBS%` ativas; 0 jobs Apex pendentes; 0 classes `V62%`.

## Mudanças feitas por mim nesta rodada (todas desfeitas e conferidas)

| O quê | Antes | Durante | Depois (conferido) |
|---|---|---|---|
| `CPQIntegrationUserPermSetGroup` (tipo Session) no usuário da esteira | não atribuído | atribuído (`0PaHa00000Ex1T7KAJ`) | removido |
| `SteelBrickCPQAdmin` no usuário da esteira (fallback autorizado) | não atribuído | atribuído (`0PaHa00000Ewq34KAB`) | removido |
| Permission sets finais do usuário | `PS_Comercial_ScorePrioridade`, `PS_Comercial_SinaisComerciais`, `PS_Comercial_ImpostosCotacao`, `SteelBrickCPQUser` | + os dois acima | os mesmos quatro do início |
| 7 regras `IBSCBS%`, `SBQQ__Active__c` | 7 ativas | 0 ativas por cerca de 1 minuto (baseline do cálculo) | 7 ativas (`COUNT` = 7) |
| Classe auxiliar `V62CalcCb` (implementa `SBQQ.CalculateCallback` e salva a cotação; fora do repositório, em `/tmp`, não é do build) | inexistente | implantada (deploy `0AfHa00000EYsUBKA1`) | apagada (`COUNT` de `ApexClass` `V62%` = 0) |

A ativação do grupo de sessão (`SessionPermSetActivation`) não é feita por Apex nem por API (rodada anterior); não tentei de novo. Perfil, papel e outros permission sets: intocados. Nada na QAS. A licença do CPQ e o `SteelBrickCPQUser` ficam, como decidido. Nada alterado em `force-app/`.

## Por que o cálculo não foi provado (origem: ambiente)

Procedimento (o mesmo da rodada anterior): reaproveitei a fixture que ficou na dev (14 cotações, 172 linhas, contas `TESTE EPLAST-62*`; não rodei o script de criação). Em Apex anônimo, `QuoteReader` da cotação Q-09568 e `SBQQ.ServiceRouter.load('SBQQ.QuoteAPI.QuoteCalculator', null, {quote, callbackClass:'V62CalcCb'})`; depois consulta ao `AsyncApexJob`. Uma cotação por execução.

Resultado, três tentativas nesta rodada:

1. Só com o que já estava atribuído (inclui `PS_Comercial_ImpostosCotacao` e `SteelBrickCPQUser`): `QueueableCalculatorService` com `Status = Failed`, `ExtendedStatus` = `Calculation error on quote Q-09568: SBQQ.SecurityUtils.SBSecurityException: Você não tem permissão read para o campo Condições atendidas no objeto Regra de preço`.
2. Com `CPQIntegrationUserPermSetGroup` e `SteelBrickCPQAdmin` atribuídos também: mesmo erro (job criado 15:12:49 UTC).
3. Com as 7 regras `IBSCBS%` **desativadas** (baseline, sem nada da demanda ativo): mesmo erro (job criado 15:13:52 UTC). Isso mostra que a falha não depende da construção.

Diagnóstico de leitura: o campo citado é `SBQQ__PriceRule__c.SBQQ__ConditionsMet__c` ("Condições atendidas"); a consulta a `FieldPermissions` mostra leitura liberada em `sfdc_cpq`, no perfil e em 34 outros permission sets, e a rodada anterior mostrou `isAccessible()` verdadeiro em contexto síncrono. O bloqueio é do contexto assíncrono do CPQ (job do calculador), não da permissão de campo comum. Nenhuma linha da cotação foi calculada: `ICMSRate__c` e `CBSAmount__c` de Q-09568 seguem nulos.

Não fui além dos permission sets autorizados (nada de `SteelBrickCPQSessionBasedAdmin`, `sfdc_cpq`, perfil ou outro usuário).

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| Leitura (FALHA 1 da rodada 1) | CPQ lê a cotação com as 7 regras ativas | `QuoteReader` nas 14 cotações de teste; `COUNT` de regras `IBSCBS%` ativas | sem exceção | 7 ativas; `READ ok=14 erros=()` | passou |
| Apoio | UF de origem e destino (base de C1 a C5) | `SELECT Name, OriginState__c, DestinationState__c, IsInterstateSale__c` em Q-09568, Q-09571, Q-09578, Q-09579 | SP/SP e false; SP/RJ e true; sem UF do cliente; GO/AC e true | Q-09568 SP/SP false; Q-09571 SP/RJ true; Q-09578 SP/nulo false; Q-09579 GO/AC true | passou |
| Estrutural | Tabela de ICMS carregada; regras ativas | `COUNT` | 80 registros; 7 regras | 80; 7 | passou |
| C1, C2, C3, C4, C5, C13 | ICMS interno, par interestadual, 4% de importado, ES com benefício, aritmética 88,00 / 0,79 / 0,09 | `QuoteCalculator` com callback de salvamento, 3 tentativas (acima) | linhas com ICMS, base, CBS, IBS | job falha com `SBSecurityException`; campos nulos | não executado (ambiente) |
| C6 | Dado faltando: valores nulos, aviso, total nulo | idem | `TaxWarning*` preenchido | não calculou | não executado (ambiente) |
| C7, C8 | Nota informativa de 2026 / ausente em 2027 | idem | `TaxInformativeNote__c` | não calculou | não executado (ambiente) |
| C9 | Troca de alíquota por vigência vale para cotação nova | idem | usa a nova alíquota | não calculou | não executado (ambiente) |
| C10, cenários 9 e 15 | IPI, total atual e valor da oportunidade iguais com regras ativas e inativas | idem | iguais | não calculou (nem com regras inativas) | não executado (ambiente) |
| C14 | Totais da cotação somam os itens | idem | roll-ups corretos | não calculou | não executado (ambiente) |
| R1 | Mesma cadeia de automações (debug log) | idem | cadeia sem sobreposição | só a falha do job | não executado (ambiente) |
| R2 | 150 linhas, CPU abaixo de 7.000 ms | cotação de 150 linhas existe (Q-09581); cálculo não roda | CPU e SOQL medidos | sem medida | não executado (ambiente) |
| Config 1 a 6 | Vazio, "limpar", operador de vigência, ROUND/BLANKVALUE, fórmula cruzada de `GoodsOrigin__c`, usuário que calcula (com e sem `PS_Comercial_ImpostosCotacao`) | dependem do cálculo | avaliação como projetada | só "lê" foi provado | não executado (ambiente) |
| C11 (estrutural) | Comercial só lê as tabelas; fiscal edita | `ObjectPermissions` dos permission sets da demanda (rodada anterior; nenhum arquivo mudou) | comercial Read; fiscal Create, Edit, Read | comercial: read true, create e edit false em `ICMSRate__c` e `IBSCBSRate__c`; `PS_Fiscal_TabelaImpostos`: os três true | passou (não repetido nesta rodada) |
| C11 (negativo real) | Usuário sem permissão de edição é recusado | não há usuário não administrador de perfil comercial na dev (PR-4) | recusa na edição | sem evidência | não executado (ambiente: PR-4, a QAS cobre) |
| C12, R3, `Protheus`, pedido sem alteração | Origem fora de 0 a 8 recusada; integração de produto; permission set; nenhum componente de pedido, classe, trigger ou Flow alterado | provados na rodada anterior (`PATCH` em `Product2`, `git diff main...HEAD`); nenhum arquivo de `force-app` mudou desde então | como antes | não repeti nesta rodada (sem mudança de código nem de metadata desde a prova) | passou (rodada anterior) |

Contagem desta rodada: 3 casos exercitados e passaram, nenhum falhou. Os demais ficaram sem prova por ambiente.

## O que ficou sem prova e o que destrava

Sem prova: o cálculo em si (C1 a C10, C13, C14, R1, R2, os 6 pontos de configuração: das regras 02, 03, 05, 06 e 07 só se provou que o CPQ as lê) e o C11 negativo. Origem: **ambiente**. Nenhuma evidência de defeito de construção.

Uma pessoa precisa fazer uma destas:
1. **Calcular pela tela, na dev**, com um usuário que já calcula cotação lá (o calculador pela tela corre no contexto de interface, que não é o do job que falha): abrir o editor de linhas de cada cotação listada abaixo (as 7 regras estão ativas) e conferir `ICMSRate__c`, base, `CBSAmount__c`, `IBSAmount__c` e demais campos de imposto das linhas e os totais da cotação. Provar também sem `PS_Comercial_ImpostosCotacao` (ponto de configuração 6).
2. Habilitar na dev o que o job assíncrono do CPQ exige (quem administra o CPQ na Eplast sabe qual configuração do pacote libera o `QueueableCalculatorService` quando chamado por API; o erro é o mesmo com as regras da demanda desligadas).
3. Provar o cálculo na QAS, na sessão de QA, onde há usuário comercial real com CPQ, o que também resolve a PR-4 do C11 negativo.

## Cotações de teste mantidas na dev para o teste pela tela (design de 10/12, item 4)

A fixture **não foi limpa**. Todas sob contas `TESTE EPLAST-62*` (8 contas, 3 oportunidades, 3 filiais, 12 produtos `TESTE62-*`):

| Cotação | Id | Cenário (UF origem/destino; linhas) |
|---|---|---|
| Q-09568 | a2iHa0000050gJRIAY | SP/SP; 1 |
| Q-09569 | a2iHa0000050gJSIAY | GO/GO; 1 |
| Q-09570 | a2iHa0000050gJTIAY | ES/ES (benefício); 1 |
| Q-09571 | a2iHa0000050gJUIAY | SP/RJ interestadual, origem 0; 1 |
| Q-09572 | a2iHa0000050gJVIAY | SP/BA; 1 |
| Q-09573 | a2iHa0000050gJWIAY | GO/SP; 1 |
| Q-09574 | a2iHa0000050gJXIAY | ES/SP; 1 |
| Q-09575 | a2iHa0000050gJYIAY | SP/RJ; 4 |
| Q-09576 | a2iHa0000050gJZIAY | SP/RJ; 4 |
| Q-09577 | a2iHa0000050gJaIAI | SP/SP; 1 |
| Q-09578 | a2iHa0000050gJbIAI | sem UF de cobrança (dado faltando); 1 |
| Q-09579 | a2iHa0000050gJcIAI | GO/AC; 2 |
| Q-09580 | a2iHa0000050gJdIAI | SP/MG; 3 |
| Q-09581 | a2iHa0000050gJeIAI | SP/RJ, 150 linhas (R2) |

Contagem conferida: 14 cotações e 172 linhas. Limpeza depois do teste pela tela: `fixtures/cotacao-cpq-ibscbs-limpar.apex` com `--target-org sbx-eplast-dev`. Não há classe nem job pendente que impeça deploy (`ApexClass` `V62%` = 0; `AsyncApexJob` pendente = 0). Ficam também na dev, por decisão do gate, o par ES x ES de `ICMSRate__c` (`a3XHa000000TyeTMAS`) com benefício marcado e o que o build deixou (80 registros de `ICMSRate__c`, 1 de `IBSCBSRate__c`, regra e modelo sintéticos).

## Regressão

Objeto novo e metadata aditiva; o que existe e foi tocado: `Protheus` (permission set), layouts da cotação e do produto, field set `SBQQ__LineEditor`, 6 picklists do CPQ. Nada mudou em `force-app/` desde a rodada anterior, então a regressão estática dela vale (nenhuma classe, trigger ou Flow alterado; sem testes Apex vizinhos a rodar). Retestado nesta rodada: leitura do CPQ nas 14 cotações com as regras ativas (passou). Não retestado e deveria: comportamento do cálculo nas cotações existentes da Eplast (não li cotação real; guardrail #2): confirmar só com cotação de teste na QAS. O calculador do CPQ falha na dev inclusive sem as regras da demanda, o que impede também a comparação antes e depois.

## Premissas assumidas usadas

PA-2 (arredondamento por linha, 2 casas) não exercitada (depende do cálculo). PIS e COFINS de 2026 (0,65 e 3,00) são valores de **teste** do build, não validação fiscal. PA-12 (sem escrita em `Account` ou `Opportunity`): a fixture só usou o desvio de trigger e nenhum Flow ou trigger foi alterado.

## O que pode ter saído da org

Nada. Nenhuma conta, pedido ou integração criados nesta rodada (reaproveitei a fixture, criada com `TriggerUtility.bypassTrigger`, sem Protheus nem BrasilAPI); o calculador do CPQ não faz chamada externa; nenhum e-mail enviado.

## Pacote de Marketing Cloud e análise estática

A demanda não tem `mc/`. Análise estática não se aplica: a demanda não cria classe, trigger, Flow nem LWC (a `V62CalcCb` foi auxiliar, fora do repositório, e foi apagada).
