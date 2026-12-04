**Veredito:** aprovado
**Org de teste:** `sbx-eplast-qa`

# EPLAST-26 — Testes na sandbox de QA (rodada 3 de QA: consolidação de layout, página e permission set + regressão do score)

Terceira rodada de QA. Desde a rodada anterior (aprovada, commit `b2695652`) o build só consolidou três componentes compartilhados com EPLAST-30, 41 e 45 (commits `c65d641f` e `b8e89578`): o deploy anterior sobrescrevia o que essas demandas tinham acrescentado. Fórmulas, campos e list views não mudaram.

- Org conferida com `sf org list`: `sbx-eplast-qa` (Sandbox, Connected, QAS da Eplast, org `00DHa000006vZtmMAE`). Deploy `0AfHa00000EViRNKA1` (Succeeded, commit `a2623227`, 28 componentes) conferido em `05-deploy-qa.md`.
- Casos derivados do `03-design.md` (seção 8 e consolidação) e do `04-plano-build.md`. Só registros `TESTE EPLAST-26`, uma transação por coisa. Nenhum registro existente da QAS foi lido ou alterado.

## Retestes da rodada anterior
Não havia falha aberta (rodada anterior aprovada). A pendência da verificação na dev (I-2 e visibilidade da aba em tela) foi repassada ao QA: ver "Não testável nesta sandbox".

## Falhas
Nenhuma.

## Resultado por caso

| Caso | Critério | Passos | Esperado | Obtido (evidência) | Status |
|---|---|---|---|---|---|
| C1 | Componentes do deploy existem na org | Retrieve de `Layout:Opportunity-Opportunity Layout`, `FlexiPage:Opportunity_Record_Page`, `PermissionSet:PS_Comercial_ScorePrioridade`; SOQL do Flow e da permissão personalizada | presentes | Os 3 recuperados; Flow `Opportunity_Screen_RascunhoComercial` com versão ativa `301Ha000016VihDIAS`; permissão personalizada `IA_Rascunho_Comercial` existe | passou |
| C2 | Layout de Oportunidade: ação de EPLAST-41 mantida e seção Prioridade mantida | grep no layout recuperado da QA | `Opportunity.Rascunho_Texto_IA` e campos de score/faixa | ação: 1 ocorrência; campos `PriorityScore__c`/`PriorityBand__c`: 2 ocorrências | passou |
| C3 | Página de Oportunidade: aba "Rascunho IA" (EPLAST-30) com visibilidade por permissão, Flow referenciado, e score na página | grep na flexipage recuperada | `flexipage_tab_rascunhoIA`, `Facet-EPLAST30-RascunhoIA`, `IA_Rascunho_Comercial`, `Opportunity_Screen_RascunhoComercial`, `Record.PriorityScore__c` | todos presentes (linhas 368, 588, 595, 598, 621, 627 do XML recuperado) | passou (metadata). Tela: ver "Não testável" |
| C4 | `PS_Comercial_ScorePrioridade` com os 4 campos de score e os 4 de nutrição (EPLAST-45), todos só leitura | leitura do XML recuperado | 8 campos, `readable=true`, `editable=false` | 8 de 8: Lead.PriorityScore/Band, Opportunity.PriorityScore/Band, Lead.MKT_Nutricao_Elegivel, MKT_Nutricao_ProntoAbordagem, MKT_MC_Engajamento, MKT_MC_EngajamentoData | passou |
| R1 | Regressão Lead engajamento Alto/Médio/Baixo/vazio | Insert de 4 Leads de teste (com permission sets atribuídos a mim); SOQL | 15 D / 10 D / 5 D / 0 Não classificado | 15 D; 10 D; 5 D; 0 Não classificado | passou |
| R2 | Regressão `MKT_Nutricao_ProntoAbordagem__c` falso para leads D | mesma consulta | falso | falso nos 4 | passou |
| R3 | Regressão Opportunity: criar e atualizar | Conta de teste (bypass de trigger), Opp Indústria "Qualificação"; update de `NextStep`; SOQL | 0 D, depois 10 D; sem erro de automação | 0 D; após `NextStep`: 10 D; ambas as execuções "Executed successfully" | passou |
| R4 | Casos 5 a 10 e 14 da rodada anterior (45 C, atividade 30/31 dias, encerrada, list views, `Default`) | Sem mudança de fórmula, campo, list view ou custom metadata no diff desta rodada (`git log b2695652..HEAD -- force-app`: só os 3 arquivos consolidados) | inalterado | Não reexecutados; cobertos pela aprovação anterior (`05-testes` do commit `7f7abbfd`) | passou por ausência de mudança |

## Evidências de tela
Nenhuma. A tentativa de abrir a Oportunidade de teste no navegador (`qa_browser_*`) devolveu a página sem renderizar (só o esqueleto da Lightning; cliques em "Rascunho IA" e "Detalhes" expiraram). A captura em branco foi descartada. Não é reprovação: a prova é pela metadata recuperada da QA (C1 a C4) e o roteiro do cliente cobre a tela.

## Mudanças no usuário de execução (`005bJ00000piKAaQAM`, desfeitas)

| Item | Antes | Durante | Depois (consulta) |
|---|---|---|---|
| `PS_Comercial_ScorePrioridade` (da demanda) | não atribuído | atribuído (`0PaHa00000Eo1iRKAR`) | removido |
| `PS_Marketing_RetornoMC` (decisão do responsável, 17/11) | não atribuído | atribuído (`0PaHa00000Eo0XqKAJ`) | removido |
| Total de atribuições | 11 | 13 | 11 |
| `ProtheusSellerId__c` | vazio | `TESTE26` | vazio, conferido |

Perfil, papel e outros permission sets intactos. O Id `005bJ00000hBJmYQAW` (mesma conta de serviço) está inativo; o ativo é o `005bJ00000piKAaQAM`, Administrador do sistema.

## O que pode ter saído da org
- Criados e apagados: 1 Conta, 1 Opportunity, 4 Leads (`TESTE EPLAST-26`); contagens finais por consulta: 0 em cada. Conta criada com `TriggerUtility.bypassTrigger` (sem BrasilAPI nem Protheus). Nenhum e-mail, callout ou Marketing Cloud.

## Premissas assumidas
Do design (seção 9). Não motivaram reprovação. Repetidas no roteiro do cliente.

## Não testável nesta sandbox
- Aba "Rascunho IA" visível com `IA_Rascunho_Comercial` e oculta sem ela, na tela: o navegador não renderizou a página; a regra está provada no XML. Fica para o roteiro (Teste 7).
- I-2: usuário comercial sem "Personalizar aplicativo" lendo score e faixa. O usuário do job é administrador e `runAs` não roda em Apex anônimo. Fica para o roteiro (Testes 1 e 2, feitos por perfil comercial).
- Faixas AA, A e B (máximo atual 15 no Lead e 45 na Opportunity com o `Default`); taxa de ganho por faixa; "Fechado/Ganho" (exige filial e pagamento); cálculo sobre registros reais da QAS.
