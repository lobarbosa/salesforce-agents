**Veredito:** reprovado
**Org de teste:** `sbx-eplast-qa`

# EPLAST-62 · Testes na sandbox de QA (IBS e CBS nas cotações do CPQ, fase 1), rodada 5

`sf org list` mostrou só `sbx-eplast-qa` (Org Id 00DHa000006vZtmMAE, QAS da Eplast, Partial Copy), conectada com o usuário da esteira `005bJ00000piKAaQAM`. O usuário de teste da conta Konecta (`005bJ00000hBJmYQAW`) continua inativo. Aviso do preflight (EPLAST-37 também mexe em `Protheus.permissionset`): não atribuí nem alterei esse permission set nem o de ninguém; o deploy desta rodada o lista (bloco aditivo `GoodsOrigin__c`), sem remoção.

## Resumo

A correção da rodada 4 funcionou: a busca de vigência agora acha o ICMS (12 no par SP-RJ, 18 em SP-SP, 4% para origens 1, 2, 3 e 8) e a alíquota de CBS 0,9. Mas o **valor calculado está errado** (base 99,88 em vez de 88,00; CBS 0,01 em vez de 0,79), e uma linha de produto **sem origem foi calculada** em vez de avisar. Dois defeitos de construção.

## Pré-condições conferidas

| Conferência | Consulta | Obtido | Status |
|---|---|---|---|
| Pacote da `05-deploy-qa.md` | deploy `0AfHa00000EZC36KAH` Succeeded; campos da linha e da cotação lidos por consulta; 7 regras `IBSCBS` e 2 tabelas presentes | existem | passou |
| Regras recarregadas na QAS com o operador novo | `SBQQ__LookupQuery__c` das regras 02 e 04 | `TaxReferenceDate__c` "greater or equals" `StartDate__c` e "less or equals" `EndDate__c` (4 registros); 06 inativa, as outras 6 ativas | passou |
| Tabelas | `ICMSRate__c` e `IBSCBSRate__c` | 80 registros de ICMS; 1 de IBS/CBS (01/12 a 31/12/2026, CBS 0,9, IBS estadual 0,1, municipal 0, PIS 0, COFINS 0) | passou |

## Falhas

### FALHA 1 (crítica) — base, CBS e IBS calculados com a alíquota dividida por 100 duas vezes
**Origem:** construção

Reproduzir: cotações de teste Q-09474 (filial SP, cliente RJ, linha `TESTE62-O0`, origem 0, preço de lista 100,00, qtd 1), Q-09471 (SP para SP) e Q-09478 (SP para RJ, origens 1, 2, 3 e 8). Em cada uma, abrir `/apex/SBQQ__sb?id=<Id>` (editor de linhas), Calculate, depois Save, e consultar a linha (capturas `evidencias/03-...jpg` e `evidencias/04-...jpg`).

Obtido (consulta da linha):
- Q-09474: `ICMSRate__c` 12 (correto), `NetPriceExICMS__c` **99,88**, `IBSCBSBase__c` **99,88**, `CBSRate__c` 0,9, `CBSAmount__c` **0,01**, `IBSStateAmount__c` 0, `IBSMunicipalAmount__c` 0, `TaxWarning__c` vazio.
- Q-09471: `ICMSRate__c` 18, `NetPriceExICMS__c` **99,82**, base **99,82**, CBS **0,01**.
- Q-09478: `ICMSRate__c` 4 nas quatro linhas (correto, C3), `NetPriceExICMS__c` **99,96**, CBS **0,01**.
- Cotação Q-09474: `TotalCBS__c` 0,01, `TotalIBS__c` 0, `TotalWithIBSCBS__c` 100,01.

Esperado (C2, C13): base 88,00; CBS 0,79; IBS estadual 0,09; IBS municipal 0,00. Em Q-09471, base 82,00; em Q-09478, base 96,00.

Causa provável: o preço sem ICMS vale `lista × (1 − ICMS/100)` onde o valor deduzido é 0,12 centésimos (99,88 = 100 − 0,12; 99,82 = 100 − 0,18; 99,96 = 100 − 0,04). O CPQ avalia campo do tipo Percentual, dentro da fórmula da ação de preço, como fração (12% vira 0,12), e grava o resultado em campo Percentual multiplicado por 100 (por isso `ICMSEffectiveRate__c` volta 12). As fórmulas da regra `IBSCBS 05` (e da 06, inativa) dividem `ICMSRate__c`, `ICMSBaseReduction__c`, `PISCOFINSRate__c`, `CBSRate__c`, `IBSStateRate__c` e `IBSMunicipalRate__c` por 100 de novo. Corrigir: retirar o `/ 100` das referências a campos de tipo Percentual nas ações 2 a 7 da regra 05 e equivalentes na 06 (conferir o tipo de cada campo: `ICMSRate__c`, `CBSRate__c` e `ICMSEffectiveRate__c` são Percentual; `IBSStateRate__c`, `IBSMunicipalRate__c`, `ICMSBaseReduction__c`, `PISCOFINSRate__c` conferir). Provar por tela na dev com o exemplo de preço 100, SP para RJ, antes de devolver, e informar a recarga das regras na QAS (apagar as 7 regras `IBSCBS 0%` e rodar `carga/cpq-config.apex`).

### FALHA 2 (crítica) — produto sem origem é calculado em venda dentro do mesmo estado, sem aviso
**Origem:** construção

Reproduzir: Q-09480 (filial SP, cliente SP, linha `TESTE62-OVAZIO`, `GoodsOrigin__c` vazio). Calculate e Save no editor de linhas; consultar a linha.

Obtido: `GoodsOrigin__c` vazio, `ICMSRate__c` 18, `CBSAmount__c` 0,01, `IBSAmount__c` 0, `TaxWarning__c` vazio. Na cotação, `TotalWithIBSCBS__c` 100,01.

Esperado (C6, e regra 4 da análise): produto sem origem não calcula; campos de IBS e CBS vazios (nunca valor) e aviso de dado faltando na linha e na cotação.

Causa provável: a regra `IBSCBS 02` (mesmo estado) grava o ICMS sem exigir origem, e a regra 07 (aviso) ou as regras 05/06 não têm condição que barre linha com origem vazia. Ajustar: condição "origem preenchida" em 02 a 05 (ou no aviso e na limpeza), e provar com a cotação de origem vazia na dev. Observação: a mesma cotação de teste com UF de cobrança vazia (C6, Q-09481) e o par sem linha (Q-09482) não foram calculados nesta rodada, porque o cálculo está errado (FALHA 1); voltam na próxima.

### FALHA 3 (média) — C11, usuário comercial sem permissão de edição das tabelas: não executado
**Origem:** ambiente

`005bJ00000hBJmYQAW` segue inativo e a QAS não tem outro usuário comercial ativo indicado e sem `PS_Fiscal_TabelaImpostos`. Quem resolve: o consultor, indicando um usuário comercial ativo para o teste. Persiste da rodada 4 (FALHA 2 de lá), sem mudança.

### FALHA 4 (média) — C8, cotação de 2027: não exercitado
**Origem:** não exercitado

`IBSCBSRate__c` só tem a vigência de 2026. Tentei: confirmar a tabela por consulta (1 registro). Parei porque o cálculo ainda erra os valores (FALHA 1) e porque não cadastro alíquota de 2027 (dado do fiscal). Destrava: corrigida a FALHA 1, o fiscal cadastra a vigência de 2027, ou o teste usa data fora da vigência de 2026 para provar o aviso. Persiste da rodada 4 (FALHA 3 de lá).

## Retestagem das falhas da rodada 4

| Falha (rodada 4) | Situação |
|---|---|
| FALHA 1: cálculo não acha ICMS nem alíquotas (operador de vigência) | **Corrigida na busca.** ICMS 12, 18 e 4 e CBS 0,9 agora voltam. O cálculo seguinte é outro defeito (FALHA 1 desta rodada, causa diferente: escala da alíquota), não repetição. |
| FALHA 2: C11 (ambiente) | **Persiste** (FALHA 3 desta rodada). |
| FALHA 3: C8 (não exercitado) | **Persiste** (FALHA 4 desta rodada). |

## Casos

| Caso | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|
| D0 Pacote na org | consultas aos campos, regras e tabelas | componentes existem | existem | passou |
| C2 SP para RJ nacional, par da tabela | Q-09474, Calculate e Save, consulta | ICMS 12 | `ICMSRate__c` = 12 | passou (só a alíquota) |
| C2/C13 aritmética (base 88,00; CBS 0,79; IBS 0,09) | idem | 88,00 / 0,79 / 0,09 / 0,00 | 99,88 / 0,01 / 0 / 0 | **falhou** (FALHA 1) |
| C1 mesmo estado, alíquota interna | Q-09471 SP para SP | ICMS 18 e base sem ICMS 82,00 | ICMS 18; base 99,82 | alíquota passou, base **falhou** (FALHA 1) |
| C3 importado para outro estado usa 4% | Q-09478, origens 1, 2, 3 e 8 | ICMS 4 nas quatro linhas | ICMS 4 nas quatro | passou (só a alíquota; valores na FALHA 1) |
| C4 origem fora da lista de 4% | Q-09479 (origens 4, 5, 6, 7) | par da tabela, não 4 | não calculada (a cotação não foi aberta no editor; o 4% de C3 já está provado) | não executado |
| C5 ES para ES | Q-09473 | alíquota do par ES-ES | não calculada nesta rodada | não executado |
| C6 produto sem origem | Q-09480 | vazio e aviso | calculado (ICMS 18, CBS 0,01), sem aviso | **falhou** (FALHA 2) |
| C6 sem UF de cobrança e par sem linha | Q-09481, Q-09482 | vazio e aviso | não calculadas nesta rodada | não executado |
| C7 aviso informativo de 2026 | consulta da cotação Q-09474 | texto do aviso | `TaxInformativeNote__c` = "Em 2026 os valores de IBS e CBS são apenas informativos." | passou (campo; tela e documento ficam para o roteiro do cliente) |
| C8 cotação de 2027 | ver FALHA 4 | | | não executado |
| C9, C10, C14 | dependem do cálculo correto | | | não executado |
| C11 | ver FALHA 3 | | | não executado |
| C12 origem 9 recusada | Apex em produto de teste, `GoodsOrigin__c` = 9 | recusa | `bad value for restricted picklist field: 9` | passou |
| Regressão EPLAST-37 (`Protheus`) | nada atribuído nem alterado | sem remoção | sem alteração nova | passou (estrutural) |

## Mudanças no usuário de execução e desfeitas

- `ProtheusSellerId__c` do `005bJ00000piKAaQAM`: era vazio; pus `TESTE62` para a validation `CheckAccountOwnerHasProtheusSellerId` deixar criar as contas de teste; devolvi para vazio (conferido `null`).
- `PS_Comercial_ImpostosCotacao` já estava atribuído a esse usuário (contagem 1 antes de começar); não atribuí nem retirei nada. Perfil, papel e outros usuários intocados.

## O que pode ter saído da org

Fixture `fixtures/cotacao-cpq-ibscbs.apex` (cópia com `LINHAS_R2 = 0` e duplicidade permitida nas contas e oportunidades de teste): 3 filiais, 1 condição de pagamento, 8 contas, 3 oportunidades, 12 produtos e 13 cotações `TESTE EPLAST-62`, com contas pelo desvio `TriggerUtility.bypassTrigger` (sem fila para o Protheus). Sem e-mail e sem callout. Calculadas pela tela: Q-09471, Q-09474, Q-09478 e Q-09480. Apagado pelo `cotacao-cpq-ibscbs-limpar.apex`: contagem 0 para conta, cotação e produto de teste.

## Evidências

`evidencias/03-q-09474-teste-sp-para-rj-editor-de-linha.jpg` (editor da Q-09474 durante o cálculo), `evidencias/04-q-09478-teste-sp-para-rj-origens-1-2-3-e.jpg` (página da Q-09478, de teste, depois do Save). `01-...jpg` e `02-...jpg` são capturas da primeira tentativa, pelo caminho da Lightning, em que o editor carregava e a ferramenta não alcançava os botões (a tela fica dentro de um quadro); a rodada seguiu pelo endereço direto do editor. Os valores calculados estão nas consultas acima.

## Para a próxima rodada

Há falhas de construção (FALHAS 1 e 2): o builder corrige a escala das alíquotas nas fórmulas da regra `IBSCBS 05` (e 06) e a condição de origem preenchida, prova o cálculo por tela na dev (preço 100, SP para RJ: 88,00 / 0,79 / 0,09 / 0,00; e linha sem origem: vazia com aviso), e informa a recarga na QAS. As FALHAS 3 e 4 não dependem do builder.
