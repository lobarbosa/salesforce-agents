**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (sandbox de dev; `sf org list` mostra só ela conectada; Org Id 00DHa000006vfMLMAY). Todos os comandos usaram `--target-org sbx-eplast-dev`. Nada na QAS, nada em produção.

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1), rodada 6 (após correções da rodada 5 do QA)

## Resultado em uma frase

Nenhum caso executado falhou. As duas correções da rodada 5 estão na dev (fórmula de `GoodsOrigin__c` devolvendo `SEM_ORIGEM`, e fórmulas sem `/ 100` sobre campos Percentual) e o CPQ lê as 14 cotações com as 6 regras ativas. O que continua **sem prova** é o cálculo pelo editor de linhas (tela), a única forma de o CPQ calcular na dev (decisão do responsável de 10/12: o cálculo pela API falha para qualquer combinação de acesso e o QA prova pela tela). Marcado como `inconclusiva`, origem não exercitado: não há ferramenta de navegador nesta sessão e o Apex de cálculo não é aceito pelo pacote. Sem prova pela tela, a questão de o CPQ entregar o Percentual como fração (hipótese da rodada 5) segue em aberto.

## Estado do usuário da esteira (005bJ00000piKAaQAM) e do ambiente

Registrado no começo da rodada; **nada foi atribuído nem removido por mim** nesta rodada.

| O quê | Antes (ao começar) | Depois |
|---|---|---|
| Permission sets não-perfil atribuídos | `PS_Comercial_ScorePrioridade`, `PS_Comercial_SinaisComerciais`, `PS_Comercial_ImpostosCotacao`, `SalesforceCPQUserAccess`, `SteelBrickCPQCustomerUser`, `SteelBrickCPQUser` (já atribuídos por pessoa) | igual |
| `ProtheusSellerId__c` do usuário | não tocado | não tocado |
| `Product2` `TESTE62-OVAZIO` (produto de teste da fixture), `GoodsOrigin__c` | `5` (resíduo de teste anterior) | zerado para o caso R5-B e devolvido a `5` ao final (conferido) |

O usuário Konecta de teste (conta de serviço da Konecta, sem citar o username) tem os Ids `005bJ00000hBJmYQAW` (inativo) e `005bJ00000piKAaQAM` (ativo, o da esteira); perfil Administrador do sistema nos dois. Perfil, papel e permissão: intocados.

Atenção (ambiente, não bloqueia): `PS_Comercial_ImpostosCotacao` ficou atribuído ao usuário por pessoa, contra o que o plano de build previa (remover ao final). Não removi porque não fui eu que atribuí. Alguém deve decidir se permanece.

## Divergência de atribuição de commit

O commit `d489a0b2` (`EPLAST-62: corrigir escala do percentual e origem vazia nas regras IBSCBS`, autor `github-actions[bot]`) traz o trailer `Co-Authored-By: Claude Sonnet 5.5`. A atribuição pedida era `Claude Haiku 5.5`. Histórico não reescrito; só registrado aqui.

## Reteste das correções da rodada 5 (pedido de verificação)

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| R5-A1 | Percentual sem `/ 100` (regras 05 e 06) | `SELECT ... SBQQ__Formula__c FROM SBQQ__PriceAction__c WHERE SBQQ__Rule__r.Name LIKE 'IBSCBS%'` (46 ações), procura de `/ 100` ou `/100` por expressão regular | nenhuma fórmula com divisão por 100 | 46 ações lidas, 0 com divisão por 100 | passou |
| R5-A2 | Tipos dos campos da linha | `FieldDefinition` de `SBQQ__QuoteLine__c` | `ICMSRate__c`, `ICMSBaseReduction__c`, `CBSRate__c`, `IBSStateRate__c`, `IBSMunicipalRate__c`, `PISCOFINSRate__c`, `ICMSEffectiveRate__c` são Percentual | os 7 são "Porcentagem" (precisão 5/2 e 7/4); `GoodsOrigin__c` é Fórmula (Texto) | passou |
| R5-A3 | Aritmética (C13 e C1 a C3) | Avaliei por script externo as **fórmulas reais lidas da org** (regra 05, 7 ações) com preço 100, Q 1, CBS 0,9%, IBS estadual 0,1%, PIS e COFINS 0, percentual como fração | SP-RJ 88,00/0,79/0,09; SP-SP 82,00/0,74/0,08; ES-ES 93,00/0,84/0,09; importado 96,00/0,86/0,10 | exatamente esses valores (municipal 0,00) | passou (fórmula; **não pela tela**) |
| R5-B1 | `GoodsOrigin__c` devolve `SEM_ORIGEM` quando vazio | Tooling API `CustomField.Metadata` do campo: fórmula `IF(ISBLANK(TEXT(SBQQ__Product__r.GoodsOrigin__c)), "SEM_ORIGEM", TEXT(...))`; zerei a origem do produto de teste `TESTE62-OVAZIO` e consultei a linha | linha do produto sem origem = `SEM_ORIGEM` | `COUNT` de linhas com `GoodsOrigin__c = 'SEM_ORIGEM'` = 1; com valor vazio = 0 | passou |
| R5-B2 | Condições usam `SEM_ORIGEM` | `SELECT ... FROM SBQQ__PriceCondition__c` com campo `GoodsOrigin__c` | 05 e 06 "not equals SEM_ORIGEM"; 07 "equals SEM_ORIGEM" | 05 cond. 1 not equals `SEM_ORIGEM`; 06 cond. 1 not equals `SEM_ORIGEM`; 07 cond. 1 equals `SEM_ORIGEM`; 03 equals 1, 2, 3 e 8 | passou |
| R5-C | Leitura do modelo da cotação (FALHA 1 da rodada 1 não voltou) | Apex anônimo: `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', <Id>)` sobre cotação de teste | leitura sem `FormulaMappingException` | `READ_OK len=8603`, `OriginState__c/DestinationState__c/IsInterstateSale__c` = SP/SP/false | passou |
| R5-D | Regras ativas conforme decisão de 10/12 | `SELECT Name, SBQQ__Active__c ... FROM SBQQ__PriceRule__c WHERE Name LIKE 'IBSCBS%'` | 01 a 05 e 07 ativas; 06 inativa | exatamente assim (After Calculate, ordem 10 a 70) | passou |

## Casos dos critérios de aceite

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| C1 a C5 | ICMS interno, interestadual, importado 4%, não-importado, ES | Fixture de 14 cotações / 172 linhas presente (`COUNT`); `ICMSRate__c` nas linhas = 0 registros preenchidos (nenhum cálculo rodou). Tabela por consulta: SP-SP 18, SP-RJ 12, SP-ES 7, ES-ES 7 com `IsBenefit__c` verdadeiro | cálculo grava a alíquota na linha | cálculo pela tela não exercitado; a tabela está certa | não executado (origem: não exercitado, falta a tela) |
| C6 | Dado faltando: valores vazios e aviso | Estrutural: linha de produto sem origem = `SEM_ORIGEM` (R5-B1) e regra 07 mapeada para esse valor | IBS/CBS vazios, `TaxWarning__c` preenchido | só a parte estrutural; o efeito sobre a linha depende do cálculo | não executado (parcial) |
| C7, C8 | Nota de 2026; 2027 | Registro de `IBSCBSRate__c`: 1, vigência 2026-12-01 a 2026-12-31, CBS 0,9, IBS estadual 0,1, municipal 0 | nota informativa e vigência | não calculou; não há alíquota de 2027 | não executado |
| C9 | Troca de alíquota vale para cotação nova | edição de tabela + novo cálculo | cotação nova usa o valor novo | não calculou | não executado |
| C10 | IPI, total atual e pedido não mudam | comparação antes/depois | iguais | não calculou | não executado |
| C11 (estrutural) | Comercial só lê as tabelas; fiscal edita | `ObjectPermissions` dos permission sets `PS_` em `ICMSRate__c` e `IBSCBSRate__c` | comercial só Read; fiscal Read/Create/Edit | `PS_Comercial_ImpostosCotacao`: read true, create/edit false nos dois; `PS_Fiscal_TabelaImpostos`: true nos 3, nos dois | passou |
| C11 (negativo real) | Usuário sem permissão de edição é recusado | não há usuário não administrador comercial (PR-4) | recusa | sem evidência | não executado (origem: ambiente, PR-4) |
| C12 | Origem fora de 0 a 8 recusada | Apex anônimo: `update` de `GoodsOrigin__c = '9'` em `TESTE62-OVAZIO` | erro, nada gravado | `INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST`; origem continuou nula; devolvi `5` | passou |
| C13 | 88,00/0,79/0,09/0,00 | só a avaliação das fórmulas (R5-A3) | idem pela linha | idem, sem o CPQ | não executado pela tela (fórmula passou) |
| C14 | Totais somam | roll-ups dependem de linhas calculadas | soma de linhas | linhas sem valores | não executado |
| R1 | Ordem das automações da cotação (debug log) | não rodado: sem cálculo | mesma cadeia | sem evidência | não executado |
| R2 | 150 linhas, CPU | cotação de 150 linhas existe na fixture; sem cálculo | CPU medida | sem medida | não executado |
| Config 1 a 6 (vazio, "limpar", operador de vigência, ROUND/BLANKVALUE, fórmula cruzada de `GoodsOrigin__c`, usuário que calcula) | pontos de configuração do CPQ | só leitura do modelo (R5-C) e metadata | avaliação pelo CPQ | a QA da rodada 5 já mostrou a busca de vigência funcionando; os demais não foram reexercitados | não executado (parcial) |

## Pontos que merecem atenção do gate e do QA (nenhum é falha de construção provada)

1. **Dado da dev defasado em relação à decisão de 10/12.** O registro único de `IBSCBSRate__c` na dev está com `PISRate__c` 0,65 e `COFINSRate__c` 3 (vigência 2026-12-01 a 2026-12-31). O script `carga/tabelas-aliquotas.apex` já grava 0 e 0, mas é idempotente e não atualiza o registro que existia. Na dev, um cálculo faria base 84,79 em vez de 88,00 (base com PIS e COFINS), não por defeito de regra. Na QAS o consultor deve zerar os dois campos (passo 4 da decisão). Origem: ambiente (dado de configuração), a ser acertado antes de qualquer cálculo.
2. **Hipótese em aberto da rodada 5:** se o CPQ passar o Percentual à fórmula como número inteiro (12 em vez de 0,12), o `/ 100` voltaria só nesse ponto. A prova é a tela (QA).
3. O plano de build diz que `PS_Comercial_ImpostosCotacao` seria removido ao final; ele está atribuído por pessoa. Conferir antes do QA se é intencional.

## O que ficou sem prova e o que uma pessoa precisa fazer

- Cálculo pelo editor de linhas do CPQ (C1 a C9, C13, C14, R1, R2, C10 e os pontos de configuração): abrir cada cotação `TESTE EPLAST-62` na dev ou na QAS, Calculate e Save, e conferir 88,00/0,79/0,09 (SP-RJ), 82,00/0,74/0,08 (SP-SP), 93,00/0,84/0,09 (ES-ES) e 96,00/0,86/0,10 (importado). Na dev, antes, zerar PIS e COFINS do registro de 2026 (ponto 1).
- C11 negativo: usuário comercial não administrador ativo (PR-4).
- C8: alíquota de 2027 no `IBSCBSRate__c`, ou cotação com data fora da vigência para provar o aviso.

## O que pode ter saído da org

Nenhuma automação externa foi disparada (sem Flow, sem Apex novos, sem DML em conta ou oportunidade nesta rodada; só a atualização de `GoodsOrigin__c` do produto de teste e o `read` do modelo, que não grava).

## Limpeza

Fixture mantida de propósito, conforme a decisão de 10/12 do design (cálculo não rodou, teste pela tela): 8 contas `TESTE EPLAST-62*`, 14 cotações, 172 linhas, 12 produtos `TESTE62-*`. Limpar com `fixtures/cotacao-cpq-ibscbs-limpar.apex` depois do teste pela tela. Os registros de configuração (regras, tabelas, 80 `ICMSRate__c` e 1 `IBSCBSRate__c`) ficam, são o build.

## Regressão

Sem Flow, trigger ou classe criados ou alterados pela demanda: não há teste Apex vizinho a rodar. Regressão de IPI e total (C10, R1) não executada (depende do cálculo).
