**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (Sandbox, Connected, instância https://eplast--qa.sandbox.my.salesforce.com, API 68.0, Org Id 00DHa000006vfMLMAY; usuário de execução 005bJ00000piKAaQAM, confirmado por `sf org list` e `sf org display`)

# EPLAST-26 — Verificação (rodada 3: score e faixas AA/A/B/C/D)

## Resumo

Todos os casos de fórmula (Lead e Opportunity), faixa, campos somente leitura, list views e regressão que a dev permite foram executados e passaram. Ficou sem prova um único ponto: **I-2** (usuário sem "Personalizar aplicativo" lê o valor calculado). Não é defeito encontrado: não há como exercitá-lo com o que a esteira autoriza (ver "Sem prova"). Por isso a verificação é inconclusiva e não aprovada. Nenhuma falha de construção.

Nada em QA, produção ou Marketing Cloud. Sem Apex de teste, sem `RunAllTestsInOrg`.

## Mudanças no usuário de execução (só dev, desfeitas)

| Item | Antes | Durante | Depois (conferido por consulta) |
|---|---|---|---|
| Permission set `PS_Marketing_RetornoMC` (acesso ao campo `Lead.MKT_MC_Engajamento__c`; decisão de 2026-11-17, item 3) | sem atribuição | atribuição `0PaHa00000Enxy9KAB` | atribuição removida; contagem de atribuições = 0 |
| `User.ProtheusSellerId__c` (exigido pela validation `CheckAccountOwnerHasProtheusSellerId` para criar Opportunity) | vazio | valor sintético `TESTE26` | vazio |
| `UserPermissionsMarketingUser` | false | não alterado | false |

`PS_Comercial_ScorePrioridade` já estava atribuído ao usuário antes da sessão e não foi tocado.

## Dados de teste

- Leads: criados com variação do `fixtures/lead.apex` (5 leads, `Company='TESTE EPLAST-26'`, um por nível de engajamento: Alto, Médio, Baixo, Sem engajamento, vazio). A fixture original só cria 2 leads sem engajamento; usei cópia em `/tmp`, sem alterar a fixture.
- Conta e Opportunity: `fixtures/opportunity.apex` sem alteração (conta `TESTE EPLAST-26 Conta` com `TriggerUtility.bypassTrigger`, Opportunity O1). Demais Opportunities criadas por Apex anônimo, uma por execução, mesma conta, RT Indústria.
- Atividade: `Task` concluída em `WhatId` da Opportunity, com `ActivityDate` de hoje menos 5, 30 e 31 dias, para gerar `LastActivityDate`.
- Fechado/Ganho: exigiu `Branch__c` (com `CodeERP__c`), `PaymentTerms__c` e `Formas_de_Pagamento__c` (fórmulas lidas pela Tooling API). Criei `TESTE EPLAST-26 Filial` e `TESTE EPLAST-26 Cond` e usei `bypassTrigger` na atualização (evita a cadeia do `OpportunityTriggerHandler`; os Flows rodaram).
- Em nenhum momento foi lido registro que eu não criei. Consultas só trouxeram nome de teste, engajamento, score, faixa e booleanos.

## Casos (seção 8 do design)

Valores iniciais do `Default`: Lead Alto 15 / Médio 10 / Baixo 5; Opportunity 10/10/5/10/10, 30 dias; cortes 90/75/60/40.

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| 1 | Lead engajamento Alto | Lead E0 com `MKT_MC_Engajamento__c='Alto'`; `SELECT PriorityScore__c, PriorityBand__c` | 15, D | 15, D | passou |
| 1b | Lead Médio e Baixo (pesos do Default) | Leads E1 e E2 | 10, D e 5, D | 10, D e 5, D | passou |
| 2 | Lead "Sem engajamento" | Lead E3 | 0, D | 0, D | passou |
| 3 | Lead engajamento vazio | Lead E4 | 0, Não classificado | 0, Não classificado | passou |
| 4 | Critérios antigos saíram | Lead E4 com Status "Contatado", `Sector__c` e `LeadSource` preenchidos, sem engajamento | 0 | 0, Não classificado | passou |
| 5 | Opportunity completa | O5: "Negociação Comercial", descoberta, orçamento, `NextStep`, Task há 5 dias (`LastActivityDate` 2026-11-29) | 45, C | 45, C. Antes da Task: 35, D (confirma que a atividade pesa 10) | passou |
| 6 | Opportunity "Qualificação" sem nada | O1 (fixture, aberta) e Oc | 0, D | 0, D (O1 aberta); Oc 0, D | passou |
| 7a | Atividade há 31 dias | O7a (`LastActivityDate` 2026-11-03) | 35, D | 35, D | passou |
| 7b | Atividade há 30 dias | O7b (`LastActivityDate` 2026-11-04) | 45, C | 45, C | passou |
| 8a | Fechado/Perdido | O1 atualizada para "Fechado/Perdido" | 0, Não classificado | 0, Não classificado | passou |
| 8b | Fechado/Ganho | O8g, Ganho com filial, condição e forma de pagamento sintéticas | 0, Não classificado | 0, Não classificado (`IsWon` true) | passou |
| 9 | Campos somente leitura (API) | `sf sobject describe` e tentativa de `update` de `PriorityScore__c` (Opportunity) e `PriorityBand__c` (Lead) | calculated, não editável; gravação recusada | `calculated=true`, `createable=false`, `updateable=false` nos 4 campos; update recusado: "Unable to create/update fields". Tela: ver "Sem prova" | passou (API) |
| 10 | List view `Oportunidades_Prioridade_Alta` filtra AA e A | `GET .../listviews/<id>/describe` (só a consulta, sem resultados, para não ler registro real); depois contagem com os cortes baixos | `WHERE IsClosed = false AND (PriorityBand__c = 'AA' OR PriorityBand__c = 'A')` | exatamente esse WHERE. Com cortes baixos: 4 registros de teste abertos (O5, O7a, O7b em AA; Oa em A), os fechados e B/D fora | passou |
| 10b | List views com colunas novas | describe das outras duas | `NextStep` e `LastActivityDate` na Oportunidades abertas; `MKT_MC_Engajamento__c` na de Leads | confirmado nos dois describes | passou |
| 11 | `MKT_Nutricao_ProntoAbordagem__c` | Leads com cortes originais e depois com cortes baixos | falso com cortes originais (nenhum chega a AA/A); verdadeiro quando elegível e AA ou A | originais: false nos 5 leads; cortes baixos: true só no lead AA (E0), false em C, B, D e Não classificado, todos elegíveis | passou |
| 12 | Regressão em Opportunity | criar e alterar Opportunity sintética (estágios, Perdido, Ganho) | automações existentes se comportam como antes | criar e alterar funcionaram; Flows rodaram sem erro. No Ganho, `Opportunity_AfterSave_CriaCasoPosVendas` criou um Caso "Pós-vendas" (comportamento existente; ver "O que pode ter saído da org") | passou |
| 13 | Diff sem Apex, Flow, e-mail, callout, Named Credential | `git diff --name-only main...HEAD -- clients/eplast/force-app` por pasta | só metadata declarativa | 1 customMetadata, 22 objects, 2 flexipages, 2 layouts, 1 permissionset; nenhuma classe, trigger, flow, credencial. Layouts, flexipages e permission set aparecem por causa da consolidação de 04/12 (abaixo) | passou |
| C1 | Faixas AA, A, B, C, D e Não classificado leem o parâmetro | Deploy só na dev (`0AfHa00000EVkBNKA1`, Succeeded) de cópia do `Default` com AA 15, A 10, B 5, C 1 e `LeadEngagementMediumPoints__c` 3 (ver nota). Consulta confirmou os valores; leitura de score e faixa | Lead Alto AA, Baixo B, "Sem engajamento" D, vazio Não classificado; Opportunity A, B, D | Lead: Alto 15 AA, Médio 3 C, Baixo 5 B, Sem engajamento 0 D, vazio 0 Não classificado. Opportunity: Oa 10 A, Ob (Amostra) 5 B, Oc 0 D, O5/O7a/O7b AA (45/35/45), fechadas Não classificado | passou |
| C2 | Parâmetro de pontos lido da metadata | mesmo deploy: Médio de 10 para 3 | score do Médio muda de 10 para 3 | 3 | passou |
| C3 | Restauração do `Default` original | Redeploy do arquivo do repositório (`0AfHa00000EVkCzKAL`, Succeeded, 1/1) | 90/75/60/40 e pontos 15/10/5 | 90/75/60/40; 15/10/5; leads de teste voltaram a 15 D, 10 D, 5 D, 0 D, 0 Não classificado | passou |
| I-2 | Usuário sem "Personalizar aplicativo" lê o valor calculado | ver "Sem prova" | score e faixa legíveis | não exercitado | não executado |

Nota sobre C1: com os pontos originais (Alto 15, Médio 10, Baixo 5) e os cortes pedidos (15/10/5/1), a faixa C (score de 1 a 4) é inalcançável no Lead. Por isso a cópia temporária também baixou `LeadEngagementMediumPoints__c` para 3, o que torna C alcançável e, de quebra, prova (C2) que o ponto vem do parâmetro. Faixa A foi provada na Opportunity (score 10) e B no Lead (5) e na Opportunity (5). Cópia e redeploy só na dev; a QA não foi tocada.

Observação: o `describe` devolve `precision=18` para os campos de fórmula, mas o XML do repositório diz Number(3,0). É comportamento do describe de campo calculado, não uma divergência; os valores lidos são inteiros de 0 a 45.

## Consolidação dos componentes compartilhados (decisão de 2026-12-04)

Retrieve da dev para pasta temporária (descartada), só leitura:
- `Opportunity-Opportunity Layout`: ação `Opportunity.Rascunho_Texto_IA` presente (1 ocorrência); campos de prioridade mantidos (2 ocorrências de `PriorityScore__c`/`PriorityBand__c`). Passou.
- `Opportunity_Record_Page`: aba `flexipage_tab_rascunhoIA`, visibilidade por `$Permission.CustomPermission.IA_Rascunho_Comercial` e o Flow `Opportunity_Screen_RascunhoComercial` presentes. Passou. A visibilidade real da aba (visível com a permissão, oculta sem) não foi exercitada em tela; ver "Sem prova".
- `PS_Comercial_ScorePrioridade`: 8 campos com leitura (`Lead.MKT_MC_EngajamentoData__c`, `Lead.MKT_MC_Engajamento__c`, `Lead.MKT_Nutricao_Elegivel__c`, `Lead.MKT_Nutricao_ProntoAbordagem__c`, `Lead.PriorityBand__c`, `Lead.PriorityScore__c`, `Opportunity.PriorityBand__c`, `Opportunity.PriorityScore__c`), nenhum com `editable=true`. Passou.

## Regressão

Objeto existente alterado (Lead, Opportunity). Retestado: criação e atualização de Opportunity sintética até Perdido e Ganho (caso 12), valor do campo vizinho da EPLAST-45 (`MKT_Nutricao_ProntoAbordagem__c`, caso 11), e as três list views (caso 10). Não retestado: testes Apex vizinhos (não há Apex na demanda e o design proíbe `RunAllTestsInOrg`), gravação em lote (sem automação nova), comportamento com perfil de outro usuário (ver I-2).

## Sem prova

1. **I-2: leitura por usuário sem "Personalizar aplicativo"** (origem: não exercitado). O usuário de execução e o usuário de teste da regra 6 (005bJ00000piKAaQAM) são o mesmo, e é Administrador do sistema, então a leitura dele não prova nada. Para provar com outro perfil seria preciso criar usuário na dev ou usar `System.runAs` com usuário existente, e `runAs` só roda em classe de teste (não é Apex anônimo). Ler o Id de usuário real é vetado. O que existe como indício: `PriorityScoreSetting__mdt` é Public, e as fórmulas de Lead e Opportunity calcularam sem erro para o administrador. Para provar: uma pessoa abre um Lead ou Opportunity de teste logada com perfil comercial (com `PS_Comercial_ScorePrioridade`, sem "Personalizar aplicativo") e confere que score e faixa aparecem. Se falhar, a correção mexe em `PS_Comercial_ScorePrioridade`, e o responsável decide (volta ao gate, como o design previu).
2. **Tela do caso 9 e visibilidade da aba "Rascunho IA"** ficam para o roteiro do cliente e o QA: a verificação foi por API e por metadata, sem navegador.

Nenhuma falha de construção foi encontrada.

## O que pode ter saído da org

- Nenhum e-mail, callout ou integração foi disparado por mim. O `TriggerUtility.bypassTrigger` evitou `AccountTrigger` (BrasilAPI/Protheus) e `OpportunityTrigger` nas atualizações para Ganho.
- A cadeia criou 1 Caso `00001720` ("Pós-vendas: TESTE EPLAST-26 O8g", `Opportunity_AfterSave_CriaCasoPosVendas`), apagado na limpeza.

## Limpeza

Apagados: Task, Opportunities (O1, O5, O7a, O7b, O8g, Oa, Ob, Oc), Caso criado pela cadeia, Branch, PaymentTerms, Conta e 5 Leads. Consulta final com `LIKE 'TESTE EPLAST%'` devolveu 0 em Lead, Opportunity, Account, Task, `Branch__c`, `PaymentTerms__c` e Case. Nada ficou. Nenhum Job Apex agendado foi criado.
O `Default` de `PriorityScoreSetting__mdt` foi restaurado (C3); implantações de teste: `0AfHa00000EVkBNKA1` (cópia com cortes baixos) e `0AfHa00000EVkCzKAL` (original).
