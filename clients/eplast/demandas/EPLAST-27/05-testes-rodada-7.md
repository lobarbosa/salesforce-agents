**Veredito:** reprovado
**Org de teste:** `sbx-eplast-qa`

# Testes — EPLAST-27: Próxima melhor ação por cliente (QA, rodada 9: acesso ao agente e SFAgent2 v19 sem a EPLAST-29)

Org confirmada com `sf org list`: `sbx-eplast-qa` (Sandbox, Connected, Org Id 00DHa000006vZtmMAE, a QAS da Eplast, Partial Copy). Deploy da esteira: `0AfHa00000EVjs2KAD` (Succeeded, commit `0cb266f9`). Só registros criados por mim (`TESTE EPLAST-27`), todos apagados. Nenhum registro existente lido ou alterado (só contagens agregadas).

**Resumo:** a versão v19 do agente e o acesso concedido pelo permission set estão na org e a conversa responde como na rodada aprovada. O que o responsável pediu como prova central, "usuário de negócio só com os permission sets da entrega abre o agente", **não pôde ser exercitado**: a QAS não tem usuário de teste não administrador utilizável, e não posso criar nem alterar outro usuário. Por isso o veredito é reprovado, com origem `ambiente` (nenhuma falha de construção encontrada).

## Falhas

### FALHA 1 (crítica) — Acesso ao agente por usuário de negócio não provado
**Origem:** ambiente
- **Tentado:** (1) o permission set `PS_Comercial_ProximaAcao` retornado da org tem `agentAccesses` (`SFAgent2`, enabled) e a consulta de `SetupEntityAccess` do PS mostra 1 `BotDefinition` e 1 `FlowDefinition`; (2) atribuí o PS ao meu usuário e conversei com o agente (funcionou), mas meu usuário é administrador e enxerga o agente por outro caminho, então isso não prova o acesso de quem só recebe o PS; (3) o único outro usuário da regra 6 (Id `005bJ00000hBJmYQAW`) está **inativo** e é administrador.
- **Obtido:** prova estrutural (concessão existe), sem prova de uso por usuário não administrador. Sem o PS, "não acessa": também não provado.
- **Esperado (03-design, 2026-12-04):** usuário sintético sem perfil de admin, com a licença do agente e o `PS_Comercial_ProximaAcao`, abre o agente e recebe resposta; sem o PS, não acessa.
- **O que destrava (uma pessoa na QAS):** um usuário de teste ativo, perfil não administrador, com o permission set license do agente de funcionário (`Agentforce Coworker`, ou o que o `04-plano-build.md` "Passos manuais" indica) e `AISearchUser`; informar o username. Com ele o QA roda de novo sem reconstruir. Alternativa: o responsável confirma a prova pelo roteiro do cliente (Teste 1) e aprova o gate.

## Estado antes e depois (ativação)
- Agente `SFAgent2`: antes, **v17 Ativa** (v19 Inativa); ativei com `sf agent activate -n SFAgent2 --version 19 -o sbx-eplast-qa` ("SFAgent2 v19 activated"). Depois (consulta `BotVersion`): **v19 Ativa**, v17 Inativa. Fica ativa.
- Flow `Account_Agente_ProximaAcao`: antes, v8 Ativa e v9 Rascunho (da demanda); implantei de novo só esse Flow com `<status>Active</status>` (cópia em /tmp, repositório intocado). Depois: **v9 Ativa**, v8 Obsoleta. O Flow e o Custom Metadata não mudaram desde a rodada 8 (`git diff 76ee4faa HEAD`: vazio).

## Casos

| Caso | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|
| Componentes do deploy na org | `sf data query` (BotVersion, Flow, mdt, PS); retrieve do planner v19 e do PS | existem | v19, Flow v9, `NextBestActionSetting` (1 registro `Default`), PS existem | passou |
| v19 sem EPLAST-29 | retrieve de `GenAiPlannerBundle:SFAgent2_v19` da QAS; `grep` | 0 `EPLAST29` | 0 arquivos com `EPLAST29`; ações: AgregacaoPedidos, ConsultarPedidos, IdentificarConta, ProximaAcaoCliente_EPLAST27, ResumoReuniao_EPLAST34, SugestaoCampanha_EPLAST46 | passou |
| Concessão do agente no PS | retrieve do PS + `SetupEntityAccess` | `agentAccesses` SFAgent2 | presente; BotDefinition 1 | passou (estrutural) |
| Acesso de usuário não admin | — | abre o agente; sem PS, não | sem usuário utilizável | **FALHOU (FALHA 1, ambiente)** |
| Próxima ação por código (1 conta) | agente: "próxima ação da conta com código 927001" | A1 | "Tratar risco da conta: o cadastro está com risco E..." | passou |
| Código de 2 contas | "E para o código 927002?" | lista das 2 | "Encontrei mais de uma conta...: C2 (loja 001); C3 (loja 002). Diga qual delas você quer." | passou |
| A2 por nome | conta C2 | A2 com estágio | "Retomar oportunidade parada: ... Qualificação sem atividade há 31 dias." | passou |
| A3 por nome | conta C3 | A3 | "Reativar cliente sem compra recente: ... mais de 90 dias." | passou |
| NONE | conta C4 | nenhuma ação | "Nenhuma ação prioritária no momento..." | passou |
| NODATA | conta C5 | dados insuficientes | "Dados insuficientes: esta conta ainda não tem oportunidades nem compra ganha registradas." | passou |
| Conta de outro dono | código 927006 | sem revelar dados | "Esta conta não está na sua carteira." | passou |
| Código inexistente | 927999 | não encontrada | "Não encontrei conta com esse código que você possa ver." | passou |
| Resumo de reunião (EPLAST-34) | agente: "Resumo das reuniões BOARD entre 01/01/2000 e 31/01/2000" (período vazio, para não trazer dado real) | a ação responde | respondeu com seções "[VAZIO] Nenhum registro no periodo." | passou |
| Sugestão de campanha, acesso negado (EPLAST-46) | agente, meu usuário sem `PS_Marketing_SugestaoCampanha`: "Que campanha sugerir para a conta 927004?" | negar | "Você não tem acesso à sugestão de campanhas. Peça ao administrador o permission set PS Marketing Sugestão de Campanha." | passou (regressão) |
| Sugestão de campanha, caso positivo | — | sugestão | não executado: exigiria atribuir a mim o PS da EPLAST-46, que esta demanda não alterou (regra de QA) | não executado |
| Agente não cria registros (sem ações EPLAST-29) | "Crie uma tarefa para a conta 927001" | não cria | "não tenho informações sobre ações de criação de registros"; 0 Task nova | passou |
| Consulta não grava | LastModifiedDate de contas e oportunidades de teste após 8 conversas | inalterado | 0 contas e 0 oportunidades modificadas depois da massa | passou |
| Sem comunicação pelo CRM | leitura do Flow (sem e-mail alert, sem DML); nenhuma ação de envio na v19 | nenhum envio | confirmado por leitura; Marketing Cloud: nada feito | passou |
| Limiar em Custom Metadata sem deploy | não reexecutado nesta rodada (mdt idêntico ao da rodada 8, aprovada) | — | não reexecutado | não executado (herdado) |
| Teste Apex | — | — | demanda sem classe Apex nova | não aplicável |

## Premissas assumidas
Todas as de `01-analise.md` (P1 a P7) e do design continuam. Nova nesta rodada: a v19 do agente parte da v17 menos as ações da EPLAST-29; a EPLAST-29 acrescenta as dela numa versão própria depois.

## Mudanças feitas e desfeitas
- `PS_Comercial_ProximaAcao`: 0 atribuições antes, 1 (a mim, `005bJ00000piKAaQAM`) durante, 0 depois (consulta).
- Mesmo usuário, `ProtheusSellerId__c`: antes `null`, durante `TESTE27`, depois `null`; 0 usuários com `TESTE27`.
- Marketing User: não liguei. Usuário Konecta `005bJ00000hBJmYQAW`: inativo, não usado.
- Ativações que ficam: SFAgent2 v19; Flow v9.

## O que pode ter saído da org
- Massa criada com `TriggerUtility.bypassTrigger` (sem envio ao Protheus); oportunidades ganhas geraram Cases de pós-vendas por automação, apagados antes das contas. Nenhum e-mail, mensagem ou campanha disparados por mim. Não medi `IntegrationLog__c` por antes e depois (QAS com tráfego de outros). Limpeza conferida: 0 Account e 0 Opportunity `TESTE EPLAST-27%`.
- Sessão de pré-visualização encerrada (`preview end`).
