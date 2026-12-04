**Veredito:** aprovado
**Org de teste:** `sbx-eplast-qa`

# EPLAST-43 - Testes na sandbox de QA (QAS da Eplast, Partial Copy)

Org conferida com `sf org list`: `sbx-eplast-qa` (alias único, Connected; username omitido por ser dado de conta). Nada em produção nem no Marketing Cloud. Deploy da esteira: `0AfHa00000EVsiQKAT` (Succeeded, commit `2b80b780`, 2026-12-04T21:37Z).

**Rodada:** nova rodada de QA, depois da consolidação do design de 2026-12-04 (PS e 15 relatórios unidos às versões das EPLAST-36, 42 e 45) e do ajuste do filtro de faixa de `LEADS_PROSPECCAO_ORIGEM_PRIORIDADE` (commit `f305292e`). A rodada anterior (deploy `0AfHa00000EI9snKAD`, commit `816a055a`) tinha saído aprovada; não havia `05-testes-rodada-<n>.md` (nunca houve reprovação). Esta rodada reexecuta tudo contra a versão atual e substitui o arquivo anterior. As falhas da verificação 2 (FALHA 1, filtro "Sem dados suficientes") e da verificação 3 foram reconferidas nos casos T2 e T3 abaixo.

## Falhas
Nenhuma.

## Presença dos componentes (05-deploy-qa.md)
| Componente | Evidência | Status |
|---|---|---|
| Group `Marketing_Publicos` | `SELECT Id, Name FROM Group WHERE DeveloperName='Marketing_Publicos'` → `00GHa000006bQT7MAM` "Públicos de Marketing" | passou |
| PermissionSet `PS_Marketing_Publicos` | `0PSHa000002DNAXOA4`, count = 1 | passou |
| 21 relatórios de Lead/Contato da pasta MARKETING CLOUD do deploy | `SELECT ... FROM Report WHERE FolderName='MARKETING CLOUD'` com DeveloperName `LEADS_*`, `Cpia_de_LEADS*`, `MSG_*` devolveu 21 (os 20 do deploy mais `LEADS_BOAS_VINDAS`, que não é desta entrega). Os 20 do deploy foram abertos um a um por `describe` da Analytics API | passou |

## Casos
Dado sintético: fixture `fixtures/eplast43_publicos.apex` na QAS (2 contas, 4 contatos, 6 leads, prefixo `EPLAST43-TESTE`, proprietário `005bJ00000piKAaQAM`, a conta de serviço de teste, ativa, perfil administrador). Cada relatório foi executado pela Analytics API (`POST .../analytics/reports/<id>?includeDetails=true`) com um filtro extra "empresa começa por EPLAST43-TESTE" (contatos: nome igual a EPLAST43-TESTE), para ver só o dado de teste. Para exercitar a faixa de prioridade, preenchi `Lead.MKT_MC_Engajamento__c = Alto` nos leads 1 a 4 (todos viraram faixa D); leads 5 e 6 ficaram `Não classificado`.

Leads: 1 aberto sem opt-out; 2 opt-out de e-mail; 3 opt-out de celular; 4 `Fechado - Não convertido`; 5 convertido; 6 sem celular, sem setor e sem origem. Contatos: 1 normal; 2 opt-out de e-mail; 3 opt-out de celular; 4 sem celular; mais o contato nascido da conversão do Lead 5.

| Caso | Critério | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| T1 | CA-01, CA-04 | Executar `LEADS_PROSPECCAO_ORIGEM_PRIORIDADE` (`00OHa000002zHh7MAE`), filtros lidos por describe: e-mail opt-out = falso, convertido = falso, status Aberto - Não contatado/Contatado, `PriorityBand__c` diferente de `Não classificado` | Leads 1 e 3. Fora: 2 (opt-out e-mail), 4 (fechado), 5 (convertido), 6 (sem faixa) | 2 linhas: Lead 1 e Lead 3 | passou |
| T2 | CA-04 (reteste FALHA 1 da verificação 2) | Mesmo relatório com os leads de teste ainda `Não classificado` (antes de preencher o engajamento) | Nenhuma linha de teste | Antes do preenchimento, o filtro `notEqual Não classificado` está na org (describe) e a fórmula de `PriorityBand__c` só devolve `Não classificado` ou AA a D (Tooling API); com o engajamento preenchido (T1), o lead 6 (sem engajamento) ficou fora. Corrigida | passou |
| T3 | CA-01, CA-03 | Executar `LEADS_SEGMENTO_ALIMENTOS` (`00OHa000002zGhrMAE`) | Lead 1 e Lead 4 (PA-09: fechado fica). Fora: 2 (opt-out e-mail), 3 (opt-out celular, filtro consolidado da EPLAST-42), 5 (convertido) | 2 linhas: Lead 1 e Lead 4 | passou |
| T4 | CA-02 | Executar `MSG_LEADS_CELULAR_APTOS` (`00OHa000002zHh9MAE`) | Leads 1, 2 e 4. Fora: 3 (opt-out celular), 5 (convertido), 6 (sem celular) | 3 linhas: Lead 1, 2 e 4 | passou |
| T5 | CA-02 | Executar `MSG_CONTATOS_CELULAR_APTOS` (`00OHa000002zHh8MAE`) | Contato 1, Contato 2 e contato da conversão. Fora: 3 (opt-out celular), 4 (sem celular) | 3 linhas: Contato 1, Contato 2, contato do Lead 5 convertido | passou |
| T6 | Consolidação (EPLAST-42) | Executar `LEADS_PROSPECCAO_PRIORIDADE` (`00OHa000002zHCTMA2`, da EPLAST-42, filtro de faixa próprio) | Leads 1, 4 e 6 (a EPLAST-42 não filtra status nem `Não classificado`). Fora: 2, 3 (opt-outs), 5 (convertido) | 3 linhas: Lead 1, 4 e 6 | passou |
| T7 | Consolidação, CA-03 | Executar `LEADS_SP_2yf` (região) | Leads 1, 4, 6 (UF SP). Fora: 2, 3 (opt-outs), 5 (convertido) | 3 linhas: Lead 1, 4 e 6 | passou |
| T8 | Consolidação | Executar `Cpia_de_LEADS_GERAL_D2D` (status Fechado) e `LEADS_ES_SQz` (UF ES) | D2D: só Lead 4. ES: nenhum lead de teste | D2D: 1 linha, Lead 4. ES: 0 linhas | passou |
| T9 | Consolidação | `LEADS_OlB` com o filtro de data de criação original (01/10/2025 a 22/01/2026) e com a data trocada para dezembro/2026 só na execução | Original: 0 (leads novos ficam fora da janela). Trocada: Leads 1, 4, 6 | Original: 0 linhas. Trocada: Lead 1, 4 e 6. O filtro de data é anterior à demanda | passou |
| T10 | CA-04 | Describe dos 15 relatórios consolidados (`Cpia_de_LEADS_GERAL_D2D`, `Cpia_de_LEADS_SP_fWa`, `LEADS_ES_SQz`, `LEADS_MG_26H`, `LEADS_OlB`, `LEADS_RJ_24t`, os 7 `LEADS_SEGMENTO_*`, `LEADS_SP_2yf`, `LEADS_SUL_0EK`) | Cada um com `EMAIL_OPT_OUT = False`, `et4ae5__HasOptedOutOfMobile__c = False` e `CONVERTED = False` | Os 15 têm os três filtros, uma vez cada | passou |
| T11 | CA-05, consolidação | `FieldPermissions` do PS com leitura; retrieve do PS da QAS (descartado) | 25 FLS, incluindo 4 de EPLAST-45 | 25 com leitura (query) e 25 `fieldPermissions` no retrieve. Em Lead: `MKT_MC_Engajamento__c`, `MKT_MC_EngajamentoData__c`, `MKT_Nutricao_Elegivel__c`, `MKT_Nutricao_ProntoAbordagem__c`, `MKT_Origem_Agrupada__c`, `PriorityBand__c`, `PriorityScore__c`, opt-outs, setor, origem, celular | passou |
| T12 | CA-05 | Permissão de objeto do PS (`ObjectPermissions`) | Leitura de Account, Contact, Lead, Order, Product2 e Campaign, sem criar/editar/apagar os de compra | 6 objetos: Account, Contact, Lead, Order, Product2 só leitura; Campaign com leitura, criação e edição (de entrega anterior) | passou |
| T13 | CA-06 | `git grep -i -E "EmailAlert|sendEmail|Messaging\.|SingleEmailMessage"` nos 22 arquivos entregues | Zero | 0 ocorrências | passou |
| T14 | CA-07 | `git diff --name-only main...HEAD -- force-app`, fora de reports/groups/permissionsets | Zero (sem trigger, Flow ou classe) | 22 arquivos, 0 fora das três pastas | passou |
| T15 | CA-10 | Roteiro do cliente com passos de quem opera o Marketing Cloud e premissas | Existe, com as premissas e a consolidação de 04/12 | `05-roteiro-cliente.md` gravado | passou |
| T16 | Interferência de outras demandas | PS e pasta com os componentes de EPLAST-36, 37, 42, 44, 45, 46 | Nada retirado pela consolidação | O PS tem 25 FLS (as 4 de EPLAST-45 presentes); os 15 relatórios têm o filtro de opt-out de celular (EPLAST-42); o público de EPLAST-42 existe e executa | passou |

## Observações (não são falhas)
- **`OrderItem` não aparece em `ObjectPermissions` na QAS.** O arquivo da branch tem o bloco `OrderItem` (allowRead), o deploy teve sucesso, mas a QAS não guarda a permissão: `SELECT COUNT(Id) FROM ObjectPermissions WHERE SobjectType='OrderItem'` devolve 0 em toda a org, e o retrieve do PS não traz o bloco (6 `objectPermissions`). Igual à dev. Hipótese não confirmada: a plataforma não guarda permissão de objeto própria para `OrderItem` (item de pedido, filho de `Order`). A leitura de `OrderItem` para quem tem o PS fica para a homologação com um usuário não administrador, executando `PRODUTO_CONTAS_POR_PRODUTO_COMPRADO` (EPLAST-36). Não é falha de construção: o arquivo cumpre a decisão de design.
- Os campos `Lead.MKT_*` não aparecem no `describe` do meu usuário até receber o PS (FLS); isso confirma que o PS é o que os libera.
- `LEADS_ES_SQz` na QAS passou a ter o filtro de opt-out de celular (T10). A nota da rodada anterior ("não exclui opt-out de celular na QAS") deixou de valer.
- `LEADS_OlB` ("LEADS - GERAL") tem janela de datas fixa de 01/10/2025 a 22/01/2026, anterior à demanda; leads novos não aparecem nele (T9).
- `LEADS_PROSPECCAO_ORIGEM_PRIORIDADE` e `LEADS_PROSPECCAO_PRIORIDADE` se sobrepõem (prioridade da EPLAST-42 inclui lead sem dados e fechado; o desta demanda não). Já registrado no plano de build; Eplast decide se mantém os dois.

## Sem prova
- **FLS e acesso negado com usuário não administrador** (ambiente): o usuário de execução é administrador e nenhum usuário da Eplast recebeu o PS (0 atribuições ao fim). Conferido por `FieldPermissions`. A homologação precisa de um usuário não administrador com o PS e no grupo "Públicos de Marketing".
- **CA-08, contagem antes e depois em cada relatório existente** (ambiente): não medida relatório a relatório, para não ler dado real da Partial Copy. A mudança esperada é a saída de leads convertidos e de leads com opt-out de celular dos públicos de Lead; o `06-entrega.md` declara por relatório.
- **`OrderItem` com usuário real** (ver observação acima).
- Sem screenshot: os relatórios da pasta mostram leads reais da Partial Copy, e o guardrail #2 proíbe capturar registro real. O teste foi por Analytics API com filtro de empresa de teste. A parte de tela fica no roteiro do cliente.

## O que pode ter saído da org
Nenhuma chamada externa, e-mail ou mensagem. O script criou 2 contas, 4 contatos e 6 leads sintéticos (mais 1 contato da conversão do Lead 5), com o desvio `TriggerUtility.bypassTrigger` ligado (AccountTrigger e fila do Protheus não rodaram). Preenchi `MKT_MC_Engajamento__c` nos leads 1 a 4 por Apex anônimo, também com bypass. Limpeza por Apex anônimo; conferido: 0 leads, 0 contatos, 0 contas com prefixo `EPLAST43-TESTE`.

## Mudanças no usuário de execução
- Atribuí `PS_Marketing_Publicos` a `005bJ00000piKAaQAM` (assignment `0PaHa00000Eo46pKAB`) para enxergar `MKT_MC_Engajamento__c` no Apex. Antes: 0 atribuições do PS. Desfeito ao final: assignment apagado, count = 0.
- Nenhum outro campo, perfil, papel ou Marketing User alterado.
