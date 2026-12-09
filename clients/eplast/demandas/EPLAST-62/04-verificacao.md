**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev`

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1)

**Org confirmada:** `sf org list` mostra uma só org conectada, `sbx-eplast-dev` (Org Id 00DHa000006vfMLMAY, sandbox). Todos os comandos usaram `--target-org sbx-eplast-dev`.

## Resultado em uma frase

O cálculo (critério principal) não foi exercitado. O usuário da esteira (`005bJ00000piKAaQAM`) não tem o permission set `PS_Comercial_ImpostosCotacao`, então não enxerga os campos novos. Não atribuí a permissão porque o pedido da verificação proíbe. Isso não é defeito da construção, e nenhum caso executado falhou. O que deu para provar sem a permissão foi só estrutural.

## Por que ficou inconclusiva

- Conferido: dos três permission sets da demanda (`PS_Comercial_ImpostosCotacao`, `PS_Fiscal_TabelaImpostos`, `PS_Fiscal_OrigemProduto`), nenhum está atribuído ao `005bJ00000piKAaQAM`. Só estão `PS_Comercial_ScorePrioridade` e `PS_Comercial_SinaisComerciais`, de outras demandas.
- Sem a permissão de campo, o Apex não compila `GoodsOrigin__c` e as consultas não leem IBS, CBS e ICMS da linha. A fixture `cotacao-cpq-ibscbs.apex` não roda inteira e o resultado do cálculo não pode ser lido.
- Procurei outro usuário autorizado nos scripts de `fixtures/` e no README. Só existe o usuário da Konecta, que é o mesmo da esteira. Não há alternativa.
- Origem: **ambiente** (permissão de campo não atribuída por restrição de autorização). Não é origem de construção.
- Não alterei perfil, permissão, papel nem campo de usuário. Não rodei fixture nem criei registro: nenhum dado de teste foi criado, então não há o que limpar. Conferido: 0 contas `TESTE EPLAST-62` ou `TESTE62`, 0 cotações `TESTE%`.

## O que uma pessoa precisa fazer para provar

1. Atribuir `PS_Comercial_ImpostosCotacao` ao usuário `005bJ00000piKAaQAM` na dev. O responsável autoriza no gate, ou o consultor atribui (PR-3 do design). A etapa do verificador pode atribuí-la só na dev, só desse permission set da demanda, e desfazê-la ao final.
2. Preencher à mão `IsBenefit__c` e `BenefitDescription__c` no par ES x ES de `ICMSRate__c`, para o cenário C5.
3. Rodar de novo a verificação: fixture inteira (`LINHAS_R2 = 150`), calcular e conferir os cenários 1 a 11, 13 a 15, R1 a R3, C7, C8, C11 a C14.
4. Provar os 6 pontos de configuração do CPQ que o build deixou para o cálculo: condição de vazio e não vazio com valor em branco, ação "limpar" da regra 01, sentido do operador da vigência, ROUND e BLANKVALUE nas fórmulas de ação, fórmula cruzada `GoodsOrigin__c` em linha nova, e o CPQ gravar como o usuário que calcula (com e sem a permissão). Cada um tem plano B no plano de build.
5. C11 (negativo de edição da tabela) precisa do usuário não administrador da PR-4.

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| E1 | Tabela de ICMS carregada (80 pares, GO x AC fora de propósito) | `SELECT COUNT() FROM ICMSRate__c` | 80 | 80 | passou |
| E2 | Tabela IBS e CBS 2026 carregada | `SELECT COUNT() FROM IBSCBSRate__c` | 1 | 1 | passou |
| E3 | 7 regras de preço ativas, After Calculate, ordem 10 a 70 | SOQL em `SBQQ__PriceRule__c` com nome `IBSCBS%` | 7 ativas, ordens 10, 20, 30, 40, 50, 60, 70 | 7 ativas, After Calculate, ordens 10 a 70 | passou |
| E4 | Ações e condições das regras | `COUNT()` em `SBQQ__PriceAction__c` e `SBQQ__PriceCondition__c` por nome de regra | 46 ações, 20 condições | 46 ações, 20 condições | passou |
| E5 | Campos novos existem em `SBQQ__QuoteLine__c` | Tooling API, `CustomField` com `DeveloperName LIKE '%Rate%'` | campos presentes | 15 campos de alíquota; contagem não exaustiva dos 16 | passou (parcial: só os campos com "Rate" no nome) |
| E6 | Os 3 permission sets da demanda estão atribuídos ao usuário da esteira | `PermissionSetAssignment` do `005bJ00000piKAaQAM` | pré-condição PR-3 atendida | nenhum atribuído | não executado (ambiente) |
| C1 a C11, C13 a C15 | Cálculo de ICMS, IBS e CBS, benefício, aviso, origem | Não rodado | ver plano de prova do design, seção 6 | sem evidência | não executado (ambiente) |
| R1 a R3 | Recálculo, cotação grande (150 linhas), fórmula cruzada | Não rodado | ver design | sem evidência | não executado (ambiente) |
| C7, C8, C12 a C14 | Casos de borda e negativos do design | Não rodado | ver design | sem evidência | não executado (ambiente) |
| C11 | Sem permission set de edição, não altera a tabela | Não rodado | recusa na edição de `ICMSRate__c` | sem evidência; precisa do usuário de PR-4 | não executado (ambiente) |
| Config 1 a 6 | Pontos de configuração do CPQ da seção anterior | Não rodado | cálculo avalia as fórmulas e condições como projetado | sem evidência | não executado (ambiente) |

Prova estrutural do build (já registrada no plano, não repetida por mim): campos por Tooling API, retrieve de layouts, field set e `Protheus`. Eu só repeti as contagens de E1 a E5.

## Análise estática

Não se aplica: a demanda não cria classe, trigger, Flow nem LWC (`.apex` de carga e fixture ficam fora de `force-app/`).

## O que pode ter saído da org

Nada. Não criei registro, não rodei automação e não houve chamada externa.

## Dado de teste e limpeza

Nenhum dado criado nesta verificação. Nenhuma alteração em usuário (sem atribuição de permission set, sem mudança de `ProtheusSellerId__c`). A dev mantém o que o build deixou: 80 registros de `ICMSRate__c`, 1 de `IBSCBSRate__c`, 7 regras do CPQ ativas.
