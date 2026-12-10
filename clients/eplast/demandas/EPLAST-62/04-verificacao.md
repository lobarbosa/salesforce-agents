**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (sandbox de dev da Eplast, conferida por `sf org list`; única org conectada, todos os comandos com `--target-org sbx-eplast-dev`)

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1), rodada 3 (10/12)

## Resultado em uma frase

A construção continua sem nenhuma falha executada, mas o **cálculo** (C1 a C10, C13, C14, R1, R2 e os 6 pontos de configuração) **não pôde ser exercitado**: com tudo o que o gate de 10/12 autorizou atribuído ao usuário da esteira, o job do calculador do CPQ (`QueueableCalculatorService`) segue falhando com `SBSecurityException`. Origem: ambiente. Nada falhou por construção.

## Divergências registradas

- **Preflight diz "a demanda ainda não tem componentes no repositório" e etapa `build`.** Divergente da realidade: `git diff --name-only main...HEAD -- force-app` mostra 69 arquivos de metadata da demanda na branch `feature/EPLAST-62`, e `04-plano-build.md` está em `concluído`. O preflight foi gerado antes do build; esta sessão é de verificação. Não bloqueou nada.
- **EPLAST-37 (aguardando_homologacao) também mexe em `permissionsets/Protheus`.** `git diff main...HEAD` do arquivo traz só um bloco `fieldPermissions` novo (`Product2.GoodsOrigin__c`, leitura e edição), nada removido. Sem interferência no teste (o `Protheus` não é usado pelos casos). A conferência dos blocos da EPLAST-37 fica para o merge.

## Retestes da rodada anterior

| Item da rodada 2 | Situação |
|---|---|
| FALHA 1 da rodada 1 (CPQ não lê a cotação, `FormulaMappingException` em `BranchState__c`) | **Continua corrigida.** `QuoteReader` nas 14 cotações de teste, com as 7 regras `IBSCBS%` ativas: `READ ok=14 erros=()` |
| Ambiente: calculador do CPQ recusa o usuário da esteira (`SBSecurityException`) | **Persiste, origem ambiente.** Ver abaixo: o que foi autorizado em 10/12 foi feito e não resolveu |

## Mudanças no usuário de execução (`005bJ00000piKAaQAM`, perfil Administrador do sistema) e na org, feitas e desfeitas

| O quê | Antes | Durante | Depois (conferido) |
|---|---|---|---|
| `PS_Comercial_ImpostosCotacao` | não atribuído | atribuído (`0PaHa00000EwtiVKAR`) | removido |
| `CPQIntegrationUserPermSetGroup` (permission set do tipo Session) | não atribuído | atribuído (`0PaHa00000Ewx4YKAR`) | removido |
| `SteelBrickCPQAdmin` (fallback autorizado) | não atribuído | atribuído (`0PaHa00000Ex0VQKAZ`) | removido |
| `SteelBrickCPQUser` e licença do CPQ | atribuídos | iguais | iguais (ficam, decisão anterior) |
| `ProtheusSellerId__c` | vazio | `TESTE62` | vazio (query devolve null) |
| Classe auxiliar `V62CalcCb` (implementa `SBQQ.CalculateCallback`, só para chamar o calculador; fora do repositório, em `/tmp`) | inexistente | implantada (deploy `0AfHa00000EYv5RKAT`) | apagada (`COUNT` de `ApexClass` `V62%` = 0) |
| `DebugLevel` `V62Dbg` e `TraceFlag` do usuário | inexistentes | criados para diagnóstico | apagados (um segundo `TraceFlag` do usuário, que já existia sem eu o criar, foi apagado junto pela minha query por `TracedEntityId`; é de log, sem efeito funcional) |
| 7 regras `IBSCBS%` | 7 ativas | não toquei | 7 ativas |

Mantido (configuração da demanda, decisão do gate): par ES x ES de `ICMSRate__c` (`a3XHa000000TyeTMAS`) com `IsBenefit__c` = true e descrição "Beneficio ES (teste EPLAST-62)". Perfil, papel e outros permission sets: intocados. Nada na QAS. Sem job pendente (`COUNT` de `AsyncApexJob` em Queued, Processing, Preparing, Holding = 0).

## Por que o cálculo não foi provado (origem: ambiente)

Procedimento: `fixtures/cotacao-cpq-ibscbs.apex` (`FIXTURE_62_OK filiais=3 contas=8 produtos=12 cotacoes=14 linhas=172`), depois, em outra execução de Apex anônimo, `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', <cotação>)` seguido de `SBQQ.ServiceRouter.load('SBQQ.QuoteAPI.QuoteCalculator', null, {quote, callbackClass:'V62CalcCb'})`, uma cotação por execução. O `QuoteCalculator` responde, mas o job assíncrono falha, três vezes nesta rodada (14:32, 14:33 e 14:36 UTC), todas as vezes na cotação Q-09568:

`QueueableCalculatorService, Failed: Calculation error on quote Q-09568: SBQQ.SecurityUtils.SBSecurityException: Você não tem permissão read para o campo Condições atendidas no objeto Regra de preço ...` (mensagem cortada em "Condição a...", o campo `SBQQ__AdvancedCondition__c`).

Passos da decisão de 10/12 e resultado:
1. Atribuí `CPQIntegrationUserPermSetGroup` (Session). Falhou igual. Ativar na sessão: `SessionPermSetActivation` não é gravável em Apex (`Field is not writeable: SessionPermSetActivation.PermissionSetId`) e a API recusa a inserção (`entity type cannot be inserted`). Além disso, o job assíncrono não tem sessão própria; as sessões de `AuthSession` do usuário são de interface e OAuth, não a do job.
2. Atribuí `SteelBrickCPQAdmin`. Falhou igual.
3. Em contexto síncrono, `isAccessible()` das 21 campos de `SBQQ__PriceRule__c` é true para o usuário (nenhum inacessível), então o bloqueio é do contexto assíncrono do CPQ, não de permissão de campo comum. O log do job mostra só a leitura de `CalculatorReferencedField__c` (37 linhas), a consulta ao permission set `CPQIntegrationUserPermSetGroup` e a exceção.
4. Em rodada anterior o mesmo erro ocorreu com as 7 regras da demanda desligadas: a causa não é da construção.

Não passei dos permission sets autorizados (nada de `SteelBrickCPQSessionBasedAdmin`, `sfdc_cpq`, perfil ou outro usuário).

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| F0 | Fixture roda inteira com a permissão | `sf apex run -f fixtures/cotacao-cpq-ibscbs.apex` | cria dados incluindo `GoodsOrigin__c` | `FIXTURE_62_OK filiais=3 contas=8 produtos=12 cotacoes=14 linhas=172` | passou |
| Leitura (FALHA 1 da rodada 1) | CPQ lê a cotação com as 7 regras ativas | `QuoteReader` nas 14 cotações, `COUNT` regras ativas = 7 | sem exceção | `READ ok=14 erros=()` | passou |
| Apoio | UF origem e destino das cotações (base de C1 a C5) | `SELECT OriginState__c, DestinationState__c` | SP/SP, GO/GO, ES/ES; pares diferentes; Q-09578 sem UF do cliente | SP/SP (Q-09568), GO/GO, ES/ES, SP/RJ, SP/BA, GO/SP, ES/SP, GO/AC, SP/MG; Q-09578 destino nulo | passou |
| Apoio | `GoodsOrigin__c` copiado do produto para a linha (R1, parte estática) | `SELECT GoodsOrigin__c` nas linhas de Q-09568, Q-09571, Q-09578 (produtos de origem 0) | origem da linha igual à do produto | 0, 0, 0 (produto `TESTE62-O0`) | passou |
| Estrutural | 7 regras ativas; tabela de ICMS carregada; benefício ES x ES marcado | `COUNT` e `SELECT` | 7 ativas; 80 registros; ES x ES com benefício | 7; 80; `IsBenefit__c` = true | passou |
| C1, C2, C3, C4, C5, C13 | ICMS interno, par interestadual, 4% de importado, ES com benefício, aritmética 88,00 / 0,79 / 0,09 | `QuoteCalculator` com callback de salvamento, uma cotação por execução | linhas com ICMS, base, CBS, IBS | job falha com `SBSecurityException`; `ICMSRate__c` e `CBSAmount__c` das linhas continuam nulos | não executado (ambiente) |
| C6 | Dado faltando: valores nulos, aviso, total nulo | idem | `TaxWarning*` preenchido | não calculou | não executado (ambiente) |
| C7, C8 | Nota informativa de 2026 / ausente em 2027 | idem | `TaxInformativeNote__c` | não calculou | não executado (ambiente) |
| C9 | Troca de alíquota por vigência vale para cotação nova | idem | usa a nova alíquota | não calculou | não executado (ambiente) |
| C10 | IPI, total atual e pedido iguais | idem | iguais com regras ativas e inativas | não calculou | não executado (ambiente) |
| C10 (pedido, parte estrutural) | Nenhum componente de pedido, classe, trigger ou Flow alterado | `git diff --name-only main...HEAD -- force-app` filtrando `classes`, `triggers`, `flows` | vazio | vazio (0 arquivos) | passou |
| C14 | Totais somam os itens | idem | roll-ups corretos | não calculou | não executado (ambiente) |
| R1 | Mesma cadeia de automações (debug log) | log do job do calculador | cadeia sem sobreposição | só leitura de configuração e a falha; sem execução do cálculo | não executado (ambiente) |
| R2 | 150 linhas, CPU abaixo de 7.000 ms | cotação de 150 linhas existe (Q-09581); cálculo não roda | CPU e SOQL medidos | sem medida | não executado (ambiente) |
| Config 1 a 6 | Vazio, "limpar", operador de vigência, ROUND/BLANKVALUE, fórmula cruzada, usuário que calcula | dependem do cálculo | avaliação como projetada | não exercitado | não executado (ambiente) |
| C11 (estrutural) | Comercial só lê as tabelas; fiscal edita | `ObjectPermissions` dos permission sets da demanda | comercial Read; fiscal Create, Edit, Read | `PS_Comercial_ImpostosCotacao`: read true, create e edit false em `ICMSRate__c` e `IBSCBSRate__c`; `PS_Fiscal_TabelaImpostos`: os três true nos dois | passou |
| C11 (negativo real) | Usuário sem permissão de edição é recusado | não há usuário não administrador de perfil comercial na dev (PR-4); o usuário da Konecta é o mesmo da esteira | recusa na edição | sem evidência | não executado (ambiente: PR-4, a QAS cobre) |
| C12 | Origem fora de 0 a 8 recusada | `sf api request rest` PATCH `Product2/ProtheusId__c/TESTE62-OVAZIO` com `GoodsOrigin__c`="9" | erro, nada gravado | `INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST` em `GoodsOrigin__c`; origem seguiu vazia (null) | passou |
| R3 | Integração de produto grava com e sem a origem | PATCH com `GoodsOrigin__c`="5"; depois PATCH só com `Description` | grava; sem o campo, não apaga a origem | `success: true` nos dois; origem "5" mantida e descrição gravada | passou |
| Regressão: `Protheus` | Permission set da EPLAST-37 não perde nada | `git diff main...HEAD` do arquivo | só o bloco novo | única alteração: `Product2.GoodsOrigin__c` (leitura e edição) | passou |

Contagem: 9 casos passaram (F0, leitura, apoio UF, apoio origem, estrutural, C10 estrutural, C11 estrutural, C12, R3, mais o do `Protheus`: 10 linhas de tabela passadas), nenhum falhou, e os demais (C1 a C10 de cálculo, C13, C14, R1, R2, 6 pontos de configuração e o C11 negativo) ficaram sem prova.

## O que ficou sem prova e o que destrava

Sem prova: o cálculo em si (C1 a C10, C13, C14, R1, R2, os 6 pontos de configuração: as regras 02, 03, 05, 06 e 07 só foram provadas como "leem") e o C11 negativo. Origem: **ambiente**. A construção pode estar certa; não há evidência de defeito.

Uma pessoa precisa fazer uma destas:
1. **Calcular pela tela, na dev**, com um usuário que já calcula cotação lá: abrir o editor de linhas de cada cotação de teste listada abaixo (as 7 regras estão ativas) e conferir `ICMSRate__c`, `ICMSBase__c`/base, `CBSAmount__c` e os demais campos de imposto nas linhas, e os totais da cotação. Pelo plano do design: o usuário que calcula deve ter `PS_Comercial_ImpostosCotacao` (e provar também sem ele, ponto 6 de configuração).
2. Habilitar na dev o que o job assíncrono do CPQ exige para o usuário da esteira (o responsável do CPQ na Eplast sabe qual configuração do pacote libera o `QueueableCalculatorService` para quem o chama por API; não é permission set autorizado até aqui) e rodar a verificação de novo.
3. Provar o cálculo na QAS, na sessão de QA, onde há usuário comercial real com CPQ, que também resolve a PR-4 do C11 negativo.

## Cotações de teste mantidas na dev para o teste pela tela (design de 10/12, item 4)

A fixture **não foi limpa**, por decisão do design. Todas ficam sob contas `TESTE EPLAST-62*` (8 contas, 3 oportunidades, 3 filiais, 12 produtos `TESTE62-*`):

| Cotação | Id | Cenário (UF origem/destino; linhas) |
|---|---|---|
| Q-09568 | a2iHa0000050gJRIAY | mesmo estado SP/SP; 1 |
| Q-09569 | a2iHa0000050gJSIAY | mesmo estado GO/GO; 1 |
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

Limpeza depois do teste pela tela: `fixtures/cotacao-cpq-ibscbs-limpar.apex` com `--target-org sbx-eplast-dev`. Classe com job do calculador não existe mais; não há classe com job pendente que impeça deploy.

## O que pode ter saído da org

Nada. As contas foram criadas com `TriggerUtility.bypassTrigger` (sem BrasilAPI nem Protheus); a demanda não tem Flow nem Apex que chame sistema externo; nenhum pedido foi criado; o calculador do CPQ não faz chamada externa. O `PATCH` de `Product2` foi pela API da própria org, em produto sintético.

## Pacote de Marketing Cloud e análise estática

A demanda não tem `mc/`: nada a validar. Análise estática não se aplica: a demanda não cria classe, trigger, Flow nem LWC (a classe `V62CalcCb` foi auxiliar, fora do repositório, e foi apagada).

## Premissas assumidas usadas

PA-2 (arredondamento por linha, 2 casas) não foi exercitada (depende do cálculo); coerente com a resposta do Luiz. PIS e COFINS de 2026 carregados são valores de teste do build (0,65 e 3,00), não validação fiscal. PA-12 (sem escrita em `Account` ou `Opportunity`): a fixture só usou o desvio de trigger e nenhum Flow ou trigger foi alterado.
