**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (org 00DHa000006vfMLMAY, `sf org list`: única conectada)

# Verificação — EPLAST-27 (rodada de 2026-12-04: acesso ao agente e SFAgent2 v19 sem a EPLAST-29)

QA e produção não tocadas. Tudo o que foi possível exercitar na dev passou. Ficou sem prova o critério principal do Achado 1 (usuário de negócio abrir o agente só com os permission sets da entrega), por falta de licença na dev (origem: ambiente), e a conversa com o agente v19 (não scriptável aqui). Nenhuma falha de construção encontrada.

## Casos
| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| V1 | Achado 1: PS concede acesso ao agente | Retrieve do `PS_Comercial_ProximaAcao` da dev e consulta de `SetupEntityAccess` | Bloco `agentAccesses` com `SFAgent2`, enabled | `agentAccesses` / `agentName` SFAgent2 / `enabled` true. `SetupEntityAccess` do PS: 1 `BotDefinition` (`0XxHa0000001xIzKAI` = `BotDefinition` `SFAgent2`) e 1 `FlowDefinition` | passou |
| V2 | Achado 1: nenhum perfil alterado, 0 atribuições do PS | Consulta de `PermissionSetAssignment` do PS | 0 | 0 | passou |
| V3 | Achado 1: usuário não admin só com os PS da entrega abre o agente; sem o PS não acessa | Tentei criar usuário sintético (perfil `Minimum Access - Salesforce`) | Usuário criado, atribuições, conversa | `Limite de licenças excedido - Salesforce`. `UserLicense` Salesforce 14 de 14 usadas; as licenças com folga (Chatter Free, Identity, External Apps Login, Einstein Agent) não servem para usuário interno com Account e Opportunity. Não desativei nem alterei outro usuário. | não executado (ambiente) |
| V4 | Achado 2: v19 sem componente EPLAST29 | Retrieve de `GenAiPlannerBundle:SFAgent2_v19` da org e busca por `eplast29` (nomes de arquivo e conteúdo) | 0 | 0 arquivos e 0 ocorrências. 4 `localTopicLinks` (`agent_router`, `ambiguous_question`, `insights_comerciais`, `off_topic`); 6 ações locais (`AgregacaoPedidos`, `ConsultarPedidos`, `IdentificarConta`, `ProximaAcaoCliente_EPLAST27`, `ResumoReuniao_EPLAST34`, `SugestaoCampanha_EPLAST46`). `agentScript` sem `acoes_comerciais` | passou |
| V5 | Achado 2: v19 inativa; ativa na dev segue v13 | Consulta `BotVersion` do `SFAgent2` | v19 Inactive, v13 Active | v19 Inactive; única ativa v13 (antes e depois dos testes). Nada ativado. | passou |
| V6 | Achado 2: ações das EPLAST-27, 34 e 46 idênticas às da v17 | Retrieve da v17 e comparação com a v19 (sufixo de versão normalizado) | Iguais | 12 de 12 `input/output schema.json` idênticos. Bundle: 0 linhas só na v19; as únicas diferenças são linhas só da v17 (tópico e ações EPLAST-29). `agentScript`: 0 linhas só na v19 | passou |
| V7 | Regressão do Flow: Id válido | `Flow.Interview` `Account_Agente_ProximaAcao`, `recordId` = Id da conta C1 | A1 | A1, "Tratar risco da conta ... risco E ..." | passou |
| V8 | Próxima ação por código, uma conta | `recordId`=`927001` (C1) | A1 | A1, mesma mensagem | passou |
| V9 | Código de duas contas | `recordId`=`927002` | AMBIGUOUS com nome e loja | AMBIGUOUS, "TESTE EPLAST-27 C2 A2 parada (loja 001); TESTE EPLAST-27 C3 A3 inativo (loja 002)" | passou |
| V10 | Código de conta de outro dono | `recordId`=`927006` | NOT_OWNER | NOT_OWNER, "Esta conta não está na sua carteira." | passou |
| V11 | Código inexistente | `recordId`=`999999` | NOT_FOUND | NOT_FOUND, "Não encontrei conta com esse código que você possa ver." | passou |
| V12 | Regressão: nome da conta | `accountName`="C2 A2" | A2 | A2, "Retomar oportunidade parada ... Qualificação sem atividade há 31 dias" | passou |
| V13 | Conversa com a v19: próxima ação por código, resumo de reunião, sugestão de campanha | Não feito | Resposta do agente | Exige ativar a v19 na dev e conversar (o `sf agent preview` é interativo, sem modo scriptável aqui). A parte determinística foi provada em V6 (ações idênticas à v17 aprovada na QAS) e V7 a V12 (Flow). | não executado (não exercitado) |
| V14 | Regressão: acesso negado da EPLAST-46 continua negando | Depende de usuário sem o PS (V3) | Nega | Não feito, mesma causa de V3 | não executado (ambiente) |

Os V7 a V12 usaram o Flow v4, ativado na dev só para o teste (ver abaixo). O Flow não foi alterado por esta rodada; a aprovação dele é a da rodada 8 de QA na QAS (v8).

## Sem prova, origem e o que uma pessoa precisa fazer
### SEM PROVA 1 — Acesso do usuário de negócio ao agente (V3, V14)
**Origem:** ambiente
- Tentado: criar usuário sintético não administrador (perfil `Minimum Access - Salesforce`). Parou na licença: Salesforce 14 de 14 usadas na dev.
- O que destravaria: liberar uma licença Salesforce na dev (ou aprovar desativar um usuário que não seja a conta de serviço), ou fazer a prova na QAS com um usuário real de homologação (atribuir `Agentforce Coworker`, `AISearchUser` e `PS_Comercial_ProximaAcao`, abrir o agente; repetir sem o `PS_Comercial_ProximaAcao`). A prova estrutural está em V1: o PS concede `BotDefinition` `SFAgent2`. A premissa da licença `Agentforce Coworker` (I3) segue sem confirmação por teste.
### SEM PROVA 2 — Conversa com a v19 (V13)
**Origem:** não exercitado
- Tentado: avaliar `sf agent preview` (interativo) e comparar a v19 com a v17 aprovada. Não ativei a v19 na dev para não trocar a v13 ativa sem poder conversar. O QA ativa a v19 na QAS e conversa lá.

## Mudanças feitas na dev e o que foi desfeito
- **Flow `Account_Agente_ProximaAcao`:** antes v2 Ativa (v1, v3, v4 Obsoletas). Ativei a v4 por Tooling API só para V7 a V12. Depois: v2 Ativa de novo, v4 Obsoleta (conferido por consulta). Nenhuma metadata do Flow alterada.
- **`User.ProtheusSellerId__c` do usuário de execução `005bJ00000piKAaQAM`** (exigido pela fixture): antes `null`, durante `TESTE27`, depois `null` (conferido).
- Perfil, papel e permission sets desse usuário intocados. `PS_Comercial_ProximaAcao` não foi atribuído a ninguém. O usuário sintético não foi criado (licença).
- Dados: fixtures `conta-oportunidade-proxima-acao.apex` e `conta-codigo-protheus.apex` (7 contas `TESTE EPLAST-27`, oportunidades, tasks; `ProtheusId__c` em 5). Apagados (Case, Task, Opportunity, Account, `Branch__c`, `PaymentTerms__c`); contagem depois: 0 contas e 0 oportunidades `TESTE EPLAST-27%`. Nada ficou. Arquivos baixados da org ficaram só em `/tmp`, fora do repositório.

## O que pode ter saído da org
Nada. Contas criadas com `TriggerUtility.bypassTrigger` (sem Protheus nem BrasilAPI); o Flow não faz DML nem envio. As oportunidades ganhas geraram Cases internos de pós-vendas, apagados.
