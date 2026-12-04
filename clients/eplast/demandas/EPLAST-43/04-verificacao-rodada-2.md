**Verificação:** reprovada
**Org de teste:** `sbx-eplast-dev` (https://eplast--qa.sandbox.my.salesforce.com, sandbox, Connected, único alias em `sf org list`)

# EPLAST-43 - Verificação do build (rodada 2)

Só dev. Nada em QA, produção ou Marketing Cloud. Dados sintéticos `EPLAST43-TESTE` pelo fixture `fixtures/eplast43_publicos.apex` (com `TriggerUtility.bypassTrigger`), medidos pela Analytics API (`GET /analytics/reports/<id>?includeDetails=true`). Usuário de teste da regra 6 (conta de serviço da Konecta, resolvida por Id na dev): dois usuários na dev (`005bJ00000hBJmYQAW` inativo, `005bJ00000piKAaQAM` ativo, ambos administrador); o fixture usou o ativo. Nenhuma alteração de perfil, permissão, papel, Marketing User ou atribuição de permission set no usuário.

## Rodada anterior
A FALHA 1 da rodada 1 (CA-03, lista dos públicos ausente do plano) foi corrigida: `04-plano-build.md` traz a seção "Correções da verificação 1" com a lista da pasta (68 relatórios na dev hoje, conferido por `COUNT` em `Report` da pasta `MARKETING CLOUD`: 68) e a distinção entre criados, ajustados e de outras demandas.

## Resultado em uma linha
Um caso falhou por causa do ambiente (a fórmula de `Lead.PriorityBand__c` mudou depois do design e o filtro do relatório novo ficou sem efeito). Os demais critérios executáveis passaram. OrderItem no PS não é demonstrável na org.

### FALHA 1 (média) — `LEADS_PROSPECCAO_ORIGEM_PRIORIDADE` inclui lead sem dados, porque "Sem dados suficientes" deixou de existir
**Origem:** ambiente

- Reproduzir: rodar o fixture e executar o relatório `LEADS_PROSPECCAO_ORIGEM_PRIORIDADE` (`00OHa000002zGxxMAE`).
- Esperado (design Q5): inclui leads 1 e 3; exclui 2 (opt-out), 4 (fechado), 5 (convertido) e 6 (faixa "Sem dados suficientes").
- Obtido: apareceram os leads 1, 3 e 6, mais 3 linhas que não são de teste (não lidas). Os leads 2, 4 e 5 saíram como esperado. O lead 6 (sem origem e sem setor) está na faixa `Não classificado`, não em "Sem dados suficientes".
- Causa: a fórmula atual de `Lead.PriorityBand__c` na dev devolve `Não classificado` quando `MKT_MC_Engajamento__c` está vazio e, senão, AA, A, B, C ou D. Nunca devolve "Sem dados suficientes". O campo é da EPLAST-42/45; o relatório desta demanda foi construído conforme o design aprovado, e o valor do filtro deixou de existir depois. Não confirmei qual demanda mudou a fórmula (o campo não está versionado nesta branch).
- O que uma pessoa decide: trocar o filtro para `PriorityBand__c notEqual Não classificado` (ou aceitar que o lead sem dados entra) e pedir ao arquiteto para atualizar o Q5. Não é defeito do builder; o critério CA-04 (aberto entra, convertido sai) passou.

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| Q1 | CA-01, CA-04 | Fixture, depois executei `LEADS_SEGMENTO_ALIMENTOS` (`00OHa000002zG3XMAU`) | Exclui lead 2 (opt-out e-mail) e 5 (convertido) | 2 linhas de teste: leads 1 e 4. Excluídos 2, 3 e 5. Lead 3 sai pelo filtro de opt-out de celular que já existia na dev e agora está no XML (premissa do design); lead 4 (fechado) fica nos públicos de segmento por decisão do design | passou |
| Q2 | CA-01 | Executei `SEGMENTO_ALIMENTOS` (`00OHa000002zG3gMAE`) | Contato com opt-out fora | 3 linhas de teste (contatos 1 e 4 e o contato da conversão); contato 2 (opt-out) fora, contato 3 (opt-out de celular) fora | passou |
| Q3 | CA-02 | Executei `MSG_CONTATOS_CELULAR_APTOS` (`00OHa000002zGoIMAU`) | Inclui 1 e 2; exclui 3 (opt-out celular) e 4 (sem celular) | 3 linhas (contatos 1 e 2 mais o da conversão); 3 e 4 fora | passou |
| Q4 | CA-02, CA-04 | Executei `MSG_LEADS_CELULAR_APTOS` (`00OHa000002zGoJMAU`) | Inclui 1, 2, 4; exclui 3, 5, 6 | 3 linhas: Empresa 1, 2 e 4. 3, 5 e 6 fora | passou |
| Q5 | CA-04, PA-09 | Executei `LEADS_PROSPECCAO_ORIGEM_PRIORIDADE` | Inclui 1 e 3; exclui 2, 4, 5, 6 | Incluiu 1, 3 e 6; excluiu 2, 4, 5. CA-04 cumprido (aberto entra, convertido e fechado saem); lead 6 entra | falhou (FALHA 1, ambiente) |
| Q5b | CA-04 | Executei `LEADS_SP_2yf` (região SP, um dos 15 ajustados) | Convertido (lead 5) e opt-out (lead 2) fora | Leads 1, 4 e 6 de teste; 2, 3 e 5 fora | passou |
| Q5c | CA-01 | Executei `LEADS_ES_SQz` (região ES) | Nenhum lead de teste (todos em SP) | 0 linhas | passou |
| Q6a | CA-05 | `FieldPermissions` de `PS_Marketing_Publicos`, `PermissionsRead=true` | 25 FLS (21 + 4 de EPLAST-45) | 25. Presentes `Lead.LeadSource`, `Lead.MobilePhone`, `Lead.HasOptedOutOfEmail`, `Lead.et4ae5__Mobile_Country_Code__c`, os equivalentes de Contact, `Account.Type`, `Lead.MKT_Nutricao_Elegivel__c`, `Lead.MKT_Nutricao_ProntoAbordagem__c`, `Lead.MKT_MC_Engajamento__c`, `Lead.MKT_MC_EngajamentoData__c`, `Lead.PriorityBand__c`, `Lead.MKT_Origem_Agrupada__c` | passou |
| Q6b | CA-05 | Cruzei as colunas customizadas de `MSG_CONTATOS`, `MSG_LEADS` e `PROSP_ORIGEM` com as 25 FLS | Toda coluna custom tem FLS no PS | `et4ae5__Mobile_Country_Code__c`, `Account.Sector__c`, `RelationshipClass__c`, `LastPurchase__c`, `Lead.Sector__c`, `PriorityBand__c` constam | passou |
| Q6c | CA-05 | Atribuir o PS ao usuário de execução e executar os relatórios | Prova de FLS só com usuário não administrador | Não executado: o usuário é administrador (risco R6 do design), então a atribuição não provaria FLS. Nenhuma alteração feita no usuário. Fica para a homologação com um usuário não administrador | não executado |
| Q6d | CA-05 | Compartilhamento da pasta (build já conferiu `user/manage` + `group/view`, rodada 1 reconferiu) | Preservado | Não repeti nesta rodada (nenhuma mudança de pasta desde a rodada 1) | não executado (provado na rodada 1) |
| Q6e | CA-05, atenção do builder | `ObjectPermissions` com `SobjectType='OrderItem'` na dev; leitura do XML da branch | Leitura de `OrderItem` no PS | Na org: 0 linhas de `OrderItem` (em todo permission set e perfil). No arquivo `clients/eplast/force-app/main/default/permissionsets/PS_Marketing_Publicos.permissionset-meta.xml`: bloco `objectPermissions` de `OrderItem` com `allowRead=true` e criar, editar e apagar `false`; description cita EPLAST-36, 42, 43, 45 | passou só pelo arquivo; na org **não demonstrável** (ver "Sem prova") |
| Q7 | CA-06 | Busca de `EmailAlert`, `sendEmail`, `Messaging.`, `SingleEmailMessage`, `emailAlerts`, `emailSimple` nos 22 arquivos alterados de `force-app` (`main...HEAD`) | Zero | 0 arquivos | passou |
| Q8 | CA-07 | Diff `main...HEAD`: `classes`, `triggers`, `flows`, `workflows`, `objects`, `reportFolder` | Zero | Só 1 `groups`, 1 `permissionsets` e 20 `reports`. Zero nos demais | passou |
| Q9 | CA-03 | `COUNT` de `Report` na pasta e conferência dos 3 relatórios novos na org | Os 3 novos existem e executam | Pasta com 68. `MSG_CONTATOS_CELULAR_APTOS`, `MSG_LEADS_CELULAR_APTOS`, `LEADS_PROSPECCAO_ORIGEM_PRIORIDADE` existem e executaram (Q3 a Q5). Lista com nomes no plano | passou |
| Q10 | CA-01, CA-08 | `describe` dos 15 relatórios ajustados na dev: `CONVERTED`, `EMAIL_OPT_OUT`, `et4ae5__HasOptedOutOfMobile__c` | Os três `equals Falso` | 15 de 15 com os três filtros | passou |
| Q11 | CA-08 | Mudança de contagem antes e depois | Só mensurável com lead real | Não executado: a dev não tem lead real e a QAS é de outro passo. Cabe ao QA | não executado |
| Q12 | CA-10 | Existência de `05-roteiro-cliente.md` com passos de quem opera o Marketing Cloud | Seção declarada | O arquivo existe (rodada de QA anterior) e tem a seção "Passos de quem opera o Marketing Cloud (fora desta entrega)". Não reconferido contra a consolidação de 2026-12-04 | não executado (cabe ao QA) |
| Q13 | CA-09 | Campo custom criado pela demanda | Nenhum campo novo | Diff sem `objects`: zero campos novos | passou |

## Sem prova

- **`OrderItem` no `PS_Marketing_Publicos`, na org.** A leitura está no arquivo da branch (Q6e), mas a dev não mostra nenhuma `ObjectPermissions` de `OrderItem` em nenhum permission set ou perfil. Não verifiquei a causa (hipótese do builder, não confirmada: a plataforma não guarda permissão própria de `OrderItem` nesta org, que o herda de `Order`). Para provar: o QA, ou uma pessoa, conferir na QA se um usuário não administrador com o PS lê `OrderItem`.
- **Acesso negado e FLS com usuário real:** o usuário de teste é administrador. Fica para a homologação.
- **Compartilhamento da pasta, mudança de contagem (CA-08):** não repetidos nesta rodada; ver Q6d e Q11.

## Observações para o gate

- O build da consolidação diz "rodar um relatório na QAS". Não fiz: QA e QAS são fora do escopo deste verificador.
- Lead de teste 6 e relatório de prospecção: ver FALHA 1. A causa está na fórmula de `PriorityBand__c`, de outra demanda.
- O Flow de atribuição de Lead roda no fixture e não afeta os relatórios (escopo `org`).

## O que pode ter saído da org
Nada. O fixture usa `bypassTrigger`, não há envio e a demanda não tem integração. Sem registro de integração, pedido ou cotação.

## Limpeza
Apaguei por Apex anônimo (bypass ligado) os leads, contatos e contas `EPLAST43-TESTE`. Conferido por `COUNT`: Lead 0, Contact 0, Account 0. Nada ficou. Nenhuma alteração de usuário a desfazer.
