**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (sandbox de dev; `sf org list` mostrou só ela conectada, Org Id 00DHa000006vfMLMAY; todos os comandos com `--target-org sbx-eplast-dev`; a QAS não foi tocada)

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1), rodada 2 (10/12)

## Divergências do preflight, conferidas no disco

- O preflight indica etapa `build`; esta sessão é de **verificação**. Tratada como verificação.
- O preflight diz "a demanda ainda não tem componentes no repositório". Isso está desatualizado: `04-plano-build.md` existe (resultado `concluído`, com a correção da FALHA 1 da rodada 1), o `git diff main...HEAD` traz o `Protheus.permissionset-meta.xml` alterado e os campos e objetos existem na org (ver abaixo). O build existe.
- EPLAST-37 (aguardando_homologacao) mexe no permission set `Protheus`. Regressão feita sem alterar: o diff da EPLAST-62 em `Protheus` é só um bloco aditivo (`Product2.GoodsOrigin__c`, leitura e edição), 5 linhas, nada removido.

## Resultado em uma frase

A falha da rodada 1 (CPQ não lia a cotação) está **corrigida**: o `QuoteReader` leu as cotações de teste sem erro. Mas o **cálculo** (C1 a C9, C13, C14, R1, R2 e os 6 pontos de configuração do CPQ) não pôde ser exercitado: o job do calculador do CPQ falha com `SBSecurityException` de leitura de campos de `SBQQ__PriceRule__c` para o usuário da esteira, mesmo depois de atribuir os dois permission sets autorizados. É limite do ambiente (permissão do pacote CPQ no usuário da esteira), não defeito da construção. O critério principal fica sem prova.

## Retestagem da falha da rodada anterior

| Falha | Situação |
|---|---|
| FALHA 1 (rodada 1): `FormulaMappingException` em `BranchState__c` ao ler a cotação com as regras `IBSCBS 02` e `IBSCBS 03` | **Corrigida.** `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', <Id>)` com as 7 regras ativas devolveu OK nas cotações Q-09568, Q-09569 e Q-09570 (saída 8560 caracteres cada, sem exceção). |

## Estado do usuário da esteira (`005bJ00000piKAaQAM`) e mudanças feitas

Estado ao começar (permission sets não de perfil): `PS_Comercial_ScorePrioridade`, `PS_Comercial_SinaisComerciais`, `PS_Comercial_ImpostosCotacao` (atribuído por pessoa, **não removido**), `SteelBrickCPQUser`. Grupos de permission set: 0. Licença de pacote por `UserPackageLicense`: 0 registros (a licença do CPQ está pelo modelo de licença de permission set, conforme a decisão do responsável).

| Mudança (decisão do responsável, 10/12, no design) | Antes | Depois (conferido) |
|---|---|---|
| `SalesforceCPQUserAccess` | não atribuído | atribuído (`0PaHa00000Ex8G1KAJ`) |
| `SteelBrickCPQCustomerUser` | não atribuído | atribuído (`0PaHa00000Ex84lKAB`), porque o primeiro não bastou |

Os dois **ficam atribuídos**, como manda a decisão (espelham o acesso de quem calcula; serão os mesmos no QA). Hoje o usuário tem 6 permission sets não de perfil. Nenhum perfil, papel, outro usuário ou a QAS foi alterado. `ProtheusSellerId__c` não foi tocado nesta rodada (fixture reaproveitada, não recriada).

## O que foi feito para calcular

1. Reaproveitada a fixture da dev: 14 cotações (Q-09568 a Q-09581), contas `TESTE EPLAST-62%` (8), 7 regras `IBSCBS%` ativas (`COUNT` = 7).
2. Atribuído `SalesforceCPQUserAccess`; alterada a quantidade da linha da Q-09568 (1 para 2) para disparar o recálculo em segundo plano. Job `QueueableCalculatorService` novo: `Failed`, `SBQQ.SecurityUtils.SBSecurityException: Você não tem permissão read para o campo Condições atendidas no objeto Regra de preço...`.
3. Atribuído também `SteelBrickCPQCustomerUser`; quantidade voltou a 1 e outra edição disparou novo job: `Failed`, mesma exceção (dois jobs novos, 15:39:15 e 15:39:49 UTC). Q-09568 continua `SBQQ__Uncalculated__c = true`, `SBQQ__LastCalculatedOn__c` vazio, nenhuma linha com campo de imposto preenchido.
4. Parei aí: a decisão de 10/12 autoriza só esses dois permission sets e diz "nada além disso". Não atribuí `SteelBrickCPQAdmin` nem outro. Chamar `SBQQ.ServiceRouter.load` de calculador exige classe com `SBQQ.CalculateCallback`, que não compila na dev (limite do pacote, registrado na rodada 1).

A exceção é de leitura em campo **padrão do pacote** (`SBQQ__PriceRule__c`), não em campo da EPLAST-62, e ocorre para as regras existentes também; os 21 jobs anteriores da dev falharam igual, todos do usuário da esteira. Por isso a origem é ambiente.

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| L1 | Correção FALHA 1 | `QuoteReader` em 3 cotações de teste, 7 regras ativas | leitura sem exceção | OK nas 3 | passou |
| C1 a C5 | ICMS por UF, par, 4% importado, ES | recálculo em segundo plano da Q-09568 (2 jobs) | linha grava alíquota | job falhou, `SBSecurityException` (PriceRule); nada gravado | não executado |
| C6 | Dado faltando não grava zero, aviso | idem | campos vazios e aviso | depende do cálculo | não executado |
| C7, C8, C13 | Base 2026/2027, exemplo R$ 100 | idem | base 88,00, CBS 0,79 etc. | depende do cálculo | não executado |
| C9 | Alterar tabela vale para cotação nova | idem | nova alíquota | depende do cálculo | não executado |
| C10 | Regressão IPI e total | `grep`/diff: nenhum Flow, classe ou trigger alterado; `Protheus` só aditivo | iguais | diff de `force-app` só em metadata de campos, objetos, layouts, permission sets, picklists; nenhuma referência nas classes de pedido (conferido na rodada 1, diff inalterado) | passou (estrutural); comparação numérica não executada |
| C11 | Perfil sem permissão não altera a tabela | prova estrutural: `PS_Fiscal_TabelaImpostos` é o único com edição; `PS_Comercial_ImpostosCotacao` só leitura | recusa | usuário não administrador (PR-4) não existe na dev; estrutura conferida na rodada 1 | não executado (só estrutural) |
| C12 | Origem fora de 0 a 8 recusada | `sf data update record` em `Product2` `TESTE62-OVAZIO` com `GoodsOrigin__c=9` | erro, nada gravado | `valor incorreto para campo de lista de opções restrita: 9`; origem continuou `5` | passou |
| C14 | Totais da cotação | depende do cálculo | soma das linhas | não calculou | não executado |
| Regressão Protheus (EPLAST-37) | `Protheus` só ganhou `GoodsOrigin__c` | `git diff main...HEAD` no permission set | só bloco aditivo | 5 linhas adicionadas, nenhuma removida | passou |

## Origem do que ficou sem prova

### PENDÊNCIA 1 (crítica) — cálculo do CPQ não roda para o usuário da esteira na dev
**Origem:** ambiente

Como reproduzir: editar a quantidade de uma linha de `TESTE EPLAST-62` com o usuário da esteira e consultar `AsyncApexJob` da classe `QueueableCalculatorService`. Obtido: `Failed`, `SBSecurityException` de leitura de campos de `SBQQ__PriceRule__c` ("Condições atendidas" e outro). Esperado: cotação calculada. Tentado: licença e `SteelBrickCPQUser` (já havia), `PS_Comercial_ImpostosCotacao` (já havia), `SalesforceCPQUserAccess` e `SteelBrickCPQCustomerUser`.

O que destravaria (pessoa): (a) com o responsável, autorizar `SteelBrickCPQAdmin` (ou o grupo de permissão do pacote que dá leitura de `SBQQ__PriceRule__c`) só no usuário da esteira na dev; ou (b) abrir a cotação com um usuário que calcula (por exemplo o do consultor) e abrir o editor de linhas, o que roda o cálculo na tela; ou (c) rodar o roteiro na QAS, onde há as regras reais e usuários que calculam, depois do deploy da esteira.

Também ficam sem prova, por dependerem do cálculo: os 6 pontos de configuração do CPQ listados no plano de build (condição "vazio", ações "limpar" com valor em branco, sentido do operador da consulta de vigência, `ROUND` e `BLANKVALUE`, fórmula cruzada `GoodsOrigin__c`, gravação com e sem `PS_Comercial_ImpostosCotacao`) e o C11 com usuário real.

## O que ficou na dev

- **Fixture mantida, não apagada** (decisão do design: sem cálculo, a fixture fica para o teste pela tela): contas `TESTE EPLAST-62*` (8) e 14 cotações `Q-09568, Q-09569, Q-09570, Q-09571, Q-09572, Q-09573, Q-09574, Q-09575, Q-09576, Q-09577, Q-09578, Q-09579, Q-09580, Q-09581`. Limpeza depois do teste pela tela: `fixtures/cotacao-cpq-ibscbs-limpar.apex`.
- Dados alterados por mim: linha da Q-09568, quantidade 1 para 2 e de volta para 1 (dado de teste). Nada em registro que eu não criei.
- Permission sets `SalesforceCPQUserAccess` e `SteelBrickCPQCustomerUser` ficam atribuídos ao usuário da esteira (decisão do responsável).

## O que pode ter saído da org

Nada. A cadeia desta demanda não tem Flow, Apex, callout nem e-mail; as contas de teste usam o desvio de trigger da fixture, sem chamada ao Protheus ou à BrasilAPI. Os jobs `QueueableCalculatorService` que rodaram são locais e falharam.
