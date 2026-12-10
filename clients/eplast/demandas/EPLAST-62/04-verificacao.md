**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (sandbox de dev, conferida por `sf org list`; Org Id 00DHa000006vfMLMAY; única org conectada, todos os comandos com `--target-org sbx-eplast-dev`)

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1), rodada 2 (10/12)

## Resultado em uma frase

A FALHA 1 da rodada anterior está **corrigida**: o CPQ lê as 14 cotações de teste com as 7 regras `IBSCBS` ativas. O **cálculo** (C1 a C9, C13, C14, R1, R2) **não pôde ser exercitado**: o motor do CPQ recusa o usuário da esteira (`SBSecurityException`, sem leitura em `SBQQ__PriceRule__c.SBQQ__ConditionsMet__c`) e o permission set `SteelBrickCPQUser` não pode ser atribuído porque a licença de permission set do CPQ está esgotada (5 de 5). Não é defeito de construção: origem ambiente.

## Retestes da rodada anterior

| Falha | Estado | Evidência |
|---|---|---|
| FALHA 1 (regras 02 e 03 impediam o CPQ de ler a cotação, `FormulaMappingException` em `BranchState__c`) | **Corrigida** | Apex anônimo: `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', <id>)` para as 14 cotações `TESTE EPLAST-62` com 7 regras `IBSCBS%` ativas (`COUNT` = 7, After Calculate, ordem 10 a 70): `V62_READ ok=14 fail=0`. `OriginState__c`/`DestinationState__c`/`IsInterstateSale__c` calculam como esperado: SP>SP false (2), GO>GO false, ES>ES false, SP>RJ true (4), SP>BA true, SP>MG true, GO>SP true, ES>SP true, GO>AC true, SP>vazio false |

## Falha de ambiente (impede provar o critério principal)

### FALHA 1 (rodada 2) — cálculo do CPQ não executa para o usuário da esteira
**Origem:** ambiente

**O que tentei (seguindo a decisão do gate de 10/12, design):**
1. Licença do pacote `SBQQ` (`PackageLicense` `AllowedLicenses` = -1, ilimitada): atribuída ao usuário da esteira (`UserPackageLicense`).
2. `PS_Comercial_ImpostosCotacao`: atribuído (ok).
3. `SteelBrickCPQUser`: **recusado pela plataforma**: "contém objetos personalizados ... que requerem uma licença". A licença necessária é a de permission set `SalesforceCPQ_CPQStandardPerm` (`PermissionSetLicense`): `TotalLicenses` 5, `UsedLicenses` 5, nenhuma livre. A decisão do gate manda não tirar licença de ninguém quando não sobra; não tirei e parei aí.
4. Cálculo mesmo assim: classe auxiliar minha `V62Callback` (só implementa `SBQQ.CalculateCallback` e guarda o JSON calculado; criada por Tooling API, a versão com `QuoteSaver` não compila por limite do pacote da dev) + `ServiceRouter.load('SBQQ.QuoteAPI.QuoteCalculator', ...)`. O job assíncrono falha (`AsyncApexJob`): "SBSecurityException: Você não tem permissão read para o campo Condições atendidas no objeto Regra de preço", com e sem a licença do pacote.

**O que destravaria (pessoa):** liberar uma licença de permission set CPQ (`SalesforceCPQ_CPQStandardPerm`) na dev, ou desatribuí-la de um usuário que não precise, e atribuir `SteelBrickCPQUser` ao usuário da esteira; ou rodar o cálculo pelo editor de linhas na tela com um usuário que já tenha o CPQ. Depois disso a verificação roda de novo sem reconstruir (fixture e roteiro prontos).

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| F0 | Fixture roda inteira com a permissão | `sf apex run -f fixtures/cotacao-cpq-ibscbs.apex` com `PS_Comercial_ImpostosCotacao` atribuído | cria dados com `GoodsOrigin__c` | `FIXTURE_62_OK filiais=3 contas=8 produtos=12 cotacoes=14 linhas=172` | passou |
| L1 | Leitura do modelo da cotação com as regras ativas (correção da FALHA 1) | `QuoteReader` nas 14 cotações | sem exceção | ok=14, fail=0 | passou |
| L2 | UF de origem, destino e venda interestadual (base de C1 a C5) | consulta aos campos fórmula das 14 cotações | origem da filial, destino da conta, interestadual quando difere | combinações acima, todas coerentes | passou |
| D1 | Tabelas carregadas para C1 a C5 | `ICMSRate__c`: 80 registros; pares SP>SP 18, SP>RJ 12, SP>ES 7, GO>SP 12, ES>SP 12, ES>ES 7 com `IsBenefit__c` = true | pares existentes | confere (o par GO>AC não existe, de propósito, para C6) | passou (dado, não cálculo) |
| C1 a C5, C13 | ICMS interno, interestadual, ES 7%, aritmética 88,00 / 0,79 / 0,09 | cálculo pelo motor do CPQ | linhas gravam ICMS, base, CBS, IBS | motor recusa o usuário (FALHA 1 da rodada 2) | não executado (ambiente) |
| C2 a C4 (origens 1, 2, 3, 8 com 4%; 4 a 7 pelo par) | 4% só para a lista de importados | idem | alíquota por linha | idem | não executado (ambiente) |
| C6 | Dado faltando: valores nulos, aviso, total não exibido | idem | `TaxWarning*` preenchido, valores nulos | idem | não executado (ambiente) |
| C7, C8 | Nota de 2026; ausente em 2027 | idem | `TaxInformativeNote__c` conforme o ano | idem | não executado (ambiente) |
| C9 | Troca de alíquota por vigência vale só para cotação nova | idem | nova usa alíquota alterada, antiga não muda | idem | não executado (ambiente) |
| C10 e cenário 15 | IPI, `Total_sem_IPI__c`, total atual iguais com regras ativas e inativas | idem | iguais | idem | não executado (ambiente) |
| C14 | Totais somam as linhas e não alteram o total atual | idem | `TotalCBS__c`, `TotalIBS__c`, `TotalWithIBSCBS__c` | idem | não executado (ambiente) |
| R1 | Mesma cadeia de automações (debug log) | idem | mesma cadeia | idem | não executado (ambiente) |
| R2 | 150 linhas, CPU abaixo de 7.000 ms | cotação de 150 linhas criada pela fixture; cálculo não roda | CPU e SOQL medidos | sem medida | não executado (ambiente) |
| Config 1 a 6 | Vazio e "limpar", operador de vigência, `ROUND`/`BLANKVALUE`, fórmula cruzada de `GoodsOrigin__c`, usuário que calcula (com e sem permission set) | avaliação das ações exige o cálculo | avaliação como projetada | só a leitura (regras 01 a 07 sem exceção) foi provada | não executado (ambiente) |
| C11 (estrutural) | Comercial só lê as tabelas; fiscal edita | `ObjectPermissions` dos permission sets em `ICMSRate__c` e `IBSCBSRate__c` | comercial Read; fiscal Create/Edit/Read | `PS_Comercial_ImpostosCotacao`: read true, create/edit false nos dois; `PS_Fiscal_TabelaImpostos`: tudo true nos dois | passou |
| C11 (negativo real) | Usuário sem edição é recusado | usuário não administrador (PR-4) não existe na dev | recusa | sem evidência | não executado (ambiente: PR-4) |
| C12 | Origem fora de 0 a 8 recusada | `PATCH /sobjects/Product2/ProtheusId__c/TESTE62-OVAZIO` com `GoodsOrigin__c`="9" | erro, nada gravado | `INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST ... 9` | passou |
| R3 | Integração de produto grava com e sem a origem | `PATCH` com origem "5", depois só `Description` | grava; sem o campo mantém a origem | origem "5" gravada; descrição gravada e origem mantida em "5" | passou |
| Cenário 14 (pedido) | Nenhum componente de pedido, classe, trigger ou Flow alterado | `grep` de `GoodsOrigin/ICMSRate/IBSCBSRate` em classes e diff do branch (conferido na rodada 1, sem mudança de código desde então) | 0 referências | 0 | passou |

## Mudanças feitas e desfeitas (usuário `005bJ00000piKAaQAM`, só na dev)

| O quê | Antes | Durante | Depois (conferido) |
|---|---|---|---|
| `UserPackageLicense` do pacote `SBQQ` | nenhuma (`COUNT` = 0) | atribuída | removida (`COUNT` = 0) |
| `PS_Comercial_ImpostosCotacao` | não atribuído | atribuído | removido; só `PS_Comercial_ScorePrioridade` e `PS_Comercial_SinaisComerciais` |
| `SteelBrickCPQUser` | não atribuído | tentativa recusada (sem licença de permission set) | não atribuído |
| `ProtheusSellerId__c` | vazio | `TESTE62` | vazio (null) |
| Classe auxiliar `V62Callback` (minha, não do build) | inexistente | criada por Tooling API | apagada (`COUNT` = 0) |

Perfil, papel e outros permission sets intocados. As 7 regras `IBSCBS%` ficaram ativas (`COUNT` = 7), como estavam. Nada na QAS. O par ES x ES de `ICMSRate__c` continua com `IsBenefit__c` = true (configuração da demanda, definida na rodada anterior).

## Regressão

- `Protheus` (permission set): a EPLAST-37 (aguardando_homologacao) também o altera. Nesta branch o diff traz só o bloco novo de `Product2.GoodsOrigin__c`; não alterei o componente. A conferência dos blocos das duas demandas fica para o merge (risco de conflito textual, não funcional).
- Gravação de `Product2` pela API (R3): como antes, com e sem a origem.
- Classes, triggers e Flows: nenhum alterado; sem classe da demanda, então sem teste Apex vizinho.
- Não retestado: comportamento do CPQ nas cotações existentes da Eplast (não li cotação real, guardrail #2); com a FALHA 1 corrigida o leitor funciona na cotação sintética. Confirmar com cotação de teste na QA.

## Premissas assumidas usadas

- PA-2 (arredondamento por linha, 2 casas): não exercitada (cálculo não roda).
- PIS e COFINS de 2026 (0,65 e 3,00) são valores de **teste** do build, não validação fiscal.
- PA-12 (sem escrita em Account ou Opportunity): confirmada; contas e oportunidades criadas só com o desvio `TriggerUtility.bypassTrigger`, nenhum Flow ou trigger de cotação alterado.

## O que pode ter saído da org

Nada. Conta com `TriggerUtility.bypassTrigger = true` (sem Protheus nem BrasilAPI); nenhum Flow ou Apex da demanda chama sistema externo; nenhum e-mail. Os jobs de cálculo que falharam são do CPQ e não chamam sistema externo.

## Dado de teste e limpeza

Criados pela fixture: 3 filiais, 1 condição de pagamento, 8 contas, 3 oportunidades, 12 produtos, 14 cotações, 172 linhas. Removidos por `fixtures/cotacao-cpq-ibscbs-limpar.apex` (`FIXTURE_62_LIMPA`); conferido por `COUNT`: 0 contas, 0 produtos e 0 cotações `TESTE EPLAST-62%`; 0 `ContentVersion` de teste. O que ficou na dev é o que o build deixou (tabelas, 7 regras, regra e modelo sintéticos).

## Análise estática

Não se aplica: a demanda não cria classe, trigger, Flow nem LWC.

## O que ficou sem prova e quem resolve

Todo o cálculo (C1 a C10, C13, C14, R1, R2 e os 6 pontos de configuração do CPQ). Quem resolve: pessoa com administração da dev, liberando a licença de permission set CPQ para o usuário da esteira (acima), ou o QA/homologação rodando pelo editor de linhas com usuário CPQ. A construção não precisa de correção por este achado; a correção da FALHA 1 da rodada anterior está provada pela leitura.
