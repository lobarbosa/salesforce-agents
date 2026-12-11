**Veredito:** reprovado
**Org de teste:** `sbx-eplast-qa`

# EPLAST-62 · Testes na sandbox de QA (IBS e CBS nas cotações do CPQ, fase 1), rodada 2

`sf org list` mostrou só `sbx-eplast-qa` (Org Id 00DHa000006vZtmMAE, QAS da Eplast, Partial Copy), conectada com o usuário da esteira `005bJ00000piKAaQAM`. Nenhum registro real foi lido ou alterado: só dado `TESTE EPLAST-62` criado por mim e apagado ao final. Deploy conferido: `05-deploy-qa.md` (`0AfHa00000EZB5NKAX`, Succeeded). Preflight: EPLAST-37 também altera o permission set `Protheus`; a EPLAST-62 só acrescenta um bloco aditivo (`GoodsOrigin__c`), sem remover nada, e não toquei nos componentes dela.

## Resumo

O pacote e a carga de configuração agora estão na QAS (a falha de ambiente da rodada 1 foi resolvida). Ao calcular pelo editor de linhas do CPQ, **o cálculo não conclui**: ao salvar a cotação, o CPQ recusa com a mensagem `PIS e COFINS sobre preço com ICMS: value not of required type:` (regra de preço `IBSCBS 06`). Nenhuma linha recebeu valor de ICMS, base, CBS ou IBS. Por isso os critérios C1 a C9, C13 e C14 ficam sem prova, por defeito na configuração entregue.

## Falhas

### FALHA 1 (crítica) — o cálculo de IBS e CBS não conclui: a regra de preço "IBSCBS 06 - Calcular (PIS e COFINS sobre preço com ICMS)" devolve erro ao salvar
**Origem:** construção

Reproduzir (duas cotações de teste, mesma falha): (1) abrir o editor de linhas do CPQ da cotação de teste Q-09445 (filial SP, cliente SP, 1 linha do produto `TESTE62-O0`, preço de lista 100,00, quantidade 1); (2) clicar em Calculate, esperar; (3) clicar em Save. Repetido na Q-09448 (filial SP, cliente RJ). Executado com o usuário da esteira, que tem `SteelBrickCPQUser`, `SalesforceCPQUserAccess`, `SteelBrickCPQCustomerUser`, licença do CPQ e `PS_Comercial_ImpostosCotacao`.

Obtido: faixa vermelha `PIS e COFINS sobre preço com ICMS: value not of required type:` (capturas 05 e 06) e a cotação não grava. Consulta depois: na linha da Q-09445, `ICMSRate__c`, `NetPriceExICMS__c`, `IBSCBSBase__c`, `CBSAmount__c`, `IBSStateAmount__c`, `IBSMunicipalAmount__c` e `TaxWarning__c` todos vazios; na cotação, `SBQQ__Uncalculated__c = true`, `SBQQ__LastCalculatedOn__c` vazio, `TotalWithIBSCBS__c` = 100 (o total de hoje, sem IBS e CBS). Esperado (C1, C13): ICMS da tabela, base R$ 88,00 no exemplo, CBS, IBS estadual e municipal gravados, e o aviso informativo de 2026.

Causa provável (não confirmada, só metadata): erro de tipo na avaliação da regra `IBSCBS 06` (ordem 60), cuja condição 5 compara `PISCOFINSIncludesICMS__c` (caixa de seleção na linha) com o valor `true`, e cujas ações 3 a 7 usam fórmulas com `BLANKVALUE(PISCOFINSRate__c, 0)` sobre campo percentual, enquanto a tabela `IBSCBSRate__c.PISCOFINSRate__c` é fórmula do tipo percentual (valor 3,65 hoje). A regra `IBSCBS 05` (mesma forma, condição `false`) não acusou erro. O defeito apareceu só agora porque é a primeira vez que o cálculo roda de ponta a ponta: na dev o cálculo pela API nunca rodou (verificação inconclusiva, aprovada no gate para provar pela tela). Corrigir a regra `IBSCBS 06` (condição e fórmulas) em `carga/cpq-config.apex`, provar o cálculo por tela na dev ou deixar a correção pronta para a QAS e pedir a recarga das regras ao consultor.

### FALHA 2 (média) — C11, usuário comercial sem permissão de edição das tabelas: não executado
**Origem:** ambiente

Persiste da rodada 1 (FALHA 3): a QAS não tem usuário de teste comercial designado, e o único usuário de teste conhecido (`005bJ00000hBJmYQAW`) está inativo. Só vale a prova estrutural da verificação (apenas `PS_Fiscal_TabelaImpostos` edita as tabelas). Quem resolve: consultor, indicando um usuário comercial ativo sem esse permission set.

### FALHA 3 (média) — C8 e a tabela de alíquotas de 2027: não exercitado
**Origem:** não exercitado

Consulta de contagem: `IBSCBSRate__c` tem 1 registro (vigência 01/12/2026 a 31/12/2026, CBS 0,9, IBS estadual 0,1, municipal 0, PIS e COFINS 3,65, sem ICMS embutido). Não há alíquota com vigência em 2027, então C8 não tem dado, e o cálculo nem chega a ele (FALHA 1). Destrava: depois da correção da FALHA 1, o fiscal cadastra a vigência de 2027 ou o teste usa data de cotação de teste fora da vigência de 2026 (prova de que não calcula e avisa).

## Retestagem das falhas da rodada 1

| Falha (rodada 1) | Situação |
|---|---|
| FALHA 1: QAS sem as regras de preço IBSCBS e sem as tabelas | **Corrigida.** `SBQQ__PriceRule__c` = 10 (as 3 antigas e as 7 `IBSCBS` ativas, ordens 10 a 70); `ICMSRate__c` = 80; `IBSCBSRate__c` = 1. |
| FALHA 2: cálculo pelo usuário da esteira não exercitado | **Mudou de causa.** O acesso do CPQ está ok (o editor abre, calcula e tenta salvar), e o cálculo agora falha por erro da regra `IBSCBS 06` (FALHA 1 desta rodada). |
| FALHA 3: C11 sem usuário comercial | **Persiste** (FALHA 2 desta rodada), origem ambiente. |

## Casos

| Caso | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|
| D0 Pacote na org | `05-deploy-qa.md` conferido contra a QAS (objetos, campos, permission sets e regras) | componentes existem | `ICMSRate__c` 80 linhas, `IBSCBSRate__c` 1, 7 regras `IBSCBS` ativas, `PS_Comercial_ImpostosCotacao` atribuído ao usuário da esteira | passou |
| Fixture | `cotacao-cpq-ibscbs.apex` com `LINHAS_R2 = 0` e duplicidade permitida (duplicate rule de Conta e Filial bloqueou a primeira tentativa) | dados de teste | `FIXTURE_62_OK filiais=3 contas=8 produtos=12 cotacoes=13 linhas=22` | passou |
| C1 mesmo estado (SP-SP) | Q-09445, editor de linhas, Calculate, Save (capturas 03 a 05) | ICMS interno de SP e valores gravados | erro da regra `IBSCBS 06`; campos vazios | **falhou** (FALHA 1) |
| C2 interestadual nacional | Q-09448 (SP-RJ), Calculate, Save (captura 06) | ICMS do par SP-RJ | mesmo erro | **falhou** (FALHA 1) |
| C3, C4, C5, C6, C7 | cálculo de cada cotação da fixture | ICMS conforme a regra | não executados individualmente: a regra `IBSCBS 06` falha em toda cotação testada (2 de 2) | não executado (FALHA 1) |
| C8 2027 | ver FALHA 3 | sem aviso, alíquota de 2027 | sem dado de 2027 | não executado |
| C9 alteração de alíquota | depende do cálculo | cotação nova usa o valor novo | depende de FALHA 1; não alterei a tabela existente (não é dado meu) | não executado |
| C13 exemplo R$ 100,00 | depende do cálculo | base 88,00, CBS 0,79, IBS 0,09 | cálculo não conclui | não executado (FALHA 1) |
| C14 totais | depende do cálculo | soma das linhas | cotação ficou com `TotalWithIBSCBS__c` = 100 (valor de hoje), sem IBS e CBS | não executado (FALHA 1) |
| C10 regressão | IPI e total atual na Q-09445 antes e depois: `Total sem IPI` 100,00 e Valor IPI 0 inalterados na tela do editor; pedido ao Protheus não exercitado | iguais | tela do editor mostra IPI e total sem IPI como antes; nada gravado | parcial (estrutural passou na verificação) |
| C11 | ver FALHA 2 | recusa | só estrutural | não executado (ambiente) |
| C12 origem 9 recusada | rodada 1: `bad value for restricted picklist field: 9`, origem continuou 5 | recusa | prova da rodada 1 (mesmo pacote, restrito a 0 a 8) | passou (rodada anterior) |
| Regressão EPLAST-37 | diff do `Protheus.permissionset`: só bloco aditivo `GoodsOrigin__c` | sem remoção | confirmado na verificação | passou |

## Evidências (capturas, só registros de teste)

`evidencias/`: 01 e 02 (carregando), 03 e 04 (editor da Q-09445 com Calculate), 05 (erro ao salvar, Q-09445), 06 (mesmo erro, Q-09448). A captura 01 mostra a página da cotação ainda sem renderizar; só o editor de linhas foi usado.

## Mudanças no usuário de execução (`005bJ00000piKAaQAM`) e desfeitas

- `ProtheusSellerId__c`: era vazio; pus `TESTE62` para a validation `CheckAccountOwnerHasProtheusSellerId` deixar criar contas; devolvi para vazio (conferido `null`).
- `PS_Comercial_ImpostosCotacao`, `SteelBrickCPQUser`, `SalesforceCPQUserAccess` e `SteelBrickCPQCustomerUser` já estavam atribuídos por pessoa; não alterei nem atribuí nada.
- Perfil, papel, Marketing User e outros usuários intocados.

## O que pode ter saído da org

Cadeia com Apex de fixture: contas com `TriggerUtility.bypassTrigger` (sem fila para o Protheus), 3 filiais, 12 produtos, 3 oportunidades e 13 cotações com 22 linhas. Sem e-mail, sem callout. Tudo apagado pelo `cotacao-cpq-ibscbs-limpar.apex` (`FIXTURE_62_LIMPA`; contagem 0 para conta, produto, filial e cotação `TESTE EPLAST-62`). As tentativas de salvar falharam no CPQ e não geraram gravação.

## Para a próxima rodada

Há falha de construção (FALHA 1): a demanda volta ao builder, para corrigir a regra `IBSCBS 06`, e o consultor recarrega as regras na QAS. As falhas 2 e 3 são de ambiente e dependência de dado, e não dependem do builder.
