**Resultado do build:** concluído

# Plano de build — EPLAST-27 (rodada de 2026-12-04: acesso ao agente e versão v19 sem a EPLAST-29)

Org: `sbx-eplast-dev` (`sf org list`: única conectada, Sandbox, Connected; é a "QA" da Eplast, regra 5 da conta). QA da esteira e produção não tocadas. Branch `feature/EPLAST-27`. Fonte: `03-design.md`, "Decisão do responsável (2026-12-04)". Deploy na dev: `0AfHa00000EVjNNKA1` falhou só por descrição de permission set com mais de 255 caracteres (corrigido); novo deploy dos 3 componentes abaixo: Succeeded.

## O que a esteira me pediu e o que já estava feito
- **Contagem do caminho por código no Flow:** já corrigida e aprovada. A rodada 8 de QA (`05-testes.md`, aprovado, Flow v8 na QAS) provou os 8 casos (código de uma conta, de duas, de outro dono `NOT_OWNER`, inexistente, texto, Id e nome). O arquivo do repositório tem o laço `LoopCodes` (5 ocorrências). **Nesta rodada o Flow não foi alterado.** Na dev o Flow segue v2 Ativa, v1/v3/v4 Obsoletas; nada ativado nem editado.
- Campo do código: `Account.ProtheusId__c` (decisão de 2026-11-24, QA: 1209 de 1210 com 6 dígitos). Não reconferido nesta rodada, a dev não tem conta com ele preenchido.

## Achado 1: acesso ao agente no `PS_Comercial_ProximaAcao`
- **Elemento:** `agentAccesses` (`agentName` = `SFAgent2`, `enabled` = true). Confirmado por leitura da org de dev: o `PS_Comercial_AssistenteAcoes` (EPLAST-29, já na dev) usa exatamente esse bloco, e o deploy dele em API 67.0 passou. Não inventei nome.
- **Edição aditiva** sobre o arquivo do repositório: só o bloco `agentAccesses` e a descrição (limite de 255 caracteres). Nada removido. **Nenhum perfil alterado.**
- Deploy: Succeeded, "Changed PS_Comercial_ProximaAcao". Atribuições do PS na dev: 0 (antes e depois).
- Os permission sets das EPLAST-34 (`PS_Comercial_ResumoReuniao`) e EPLAST-46 (`PS_Marketing_SugestaoCampanha`) **não foram tocados**: a decisão só pede o da EPLAST-27. Quem tem só o PS da 34 ou da 46 não acessa o agente; basta atribuir também o `PS_Comercial_ProximaAcao` (ou o acesso entrar no deles em demanda própria). Registrado para o gate.

## Achado 2: `SFAgent2_v19`, sem nada da EPLAST-29
- **Base:** `SFAgent2_v18` baixada da org de dev (`sf project retrieve`), não do repositório. As versões v17 e v18 também foram baixadas para comparar.
- **Retirado da v19:** tópico `acoes_comerciais_EPLAST29` (3 ações `IdentificarRegistro_EPLAST29`, `PrepararTarefa_EPLAST29`, `CriarTarefa_EPLAST29`, 9 instruções), seu `localTopicLink`, a pasta `localActions/acoes_comerciais_EPLAST29`, e no `agentScript` a transição `go_to_acoes_comerciais` do roteador e o subagente `acoes_comerciais` inteiro (com as ações `IdentificarRegistro` e `CriarTarefa`). O agentScript também carregava a EPLAST-29, em texto antigo; sem retirar dali, o roteador ainda mandaria para um tópico que não existe.
- **Comparação com a v17** (a ativa na QAS onde as três foram aprovadas), após normalizar o sufixo de versão:
  - Tópico `insights_comerciais_1790e90ae9fbdc8` (descrição, 91 elementos: instruções e ações de EPLAST-27, 34, 46 e as originais): **igual**.
  - Tópicos `agent_router`, `ambiguous_question`, `off_topic`: **iguais**.
  - `input/schema.json` e `output/schema.json` de `ProximaAcaoCliente_EPLAST27`, `ResumoReuniao_EPLAST34`, `SugestaoCampanha_EPLAST46`, `IdentificarConta`, `AgregacaoPedidos` e `ConsultarPedidos`: **idênticos** (12 de 12 arquivos).
  - `agentScript`: v17 e v18 eram idênticos entre si; a v19 difere deles só pelo trecho da EPLAST-29 (102 linhas removidas, nenhuma acrescentada).
  - Diferença esperada: a v18 trazia a `PrepararTarefa_EPLAST29` a mais que a v17; a v19 não tem nenhuma.
- **Botversion:** `v19.botVersion-meta.xml` a partir da v18 baixada (só `fullName` e `genAiPlannerName`). `SFAgent2.bot-meta.xml` igual ao da org.
- **Conferência na org (dev) depois do deploy:** `BotVersion` v19 **Inactive**; tópicos v19 listados: `agent_router`, `ambiguous_question`, `insights_comerciais`, `off_topic` (4); ações v19: as 6 acima. **Nenhum componente `EPLAST29` na v19.**
- **Repositório:** removidos `SFAgent2_v15` e `v15.botVersion` (build anterior desta demanda, que levava a EPLAST-29 e iria no pacote). A v15 continua na org inativa; não apaguei na org. A v19 é a única versão do agente no pacote.

## Versões e ativação
- **Agente `SFAgent2`:** versão ativa antes (dev): **v13**. Versão criada: **v19**, Inactive, nada ativado. A v17 é a ativa na QAS (rodadas aprovadas). **O QA ativa a v19 na sandbox de QA** (`sf agent activate`, com `--target-org sbx-eplast-qa` explícito) e confere `BotVersion.Status`; ao ativar, a v17 é desligada. Vale também para a produção: subir a v19, não a v17, a v18 nem a v15.
- **A EPLAST-29** parte da v19 e acrescenta as ações dela numa versão própria (v20 ou seguinte), sem reaproveitar número. Enquanto ela estiver no gate de design, a v18 e a v17 (que têm as ações dela) não devem subir para produção.
- **Flow `Account_Agente_ProximaAcao`:** na dev, v2 Ativa; na QAS, v8 Ativa (a da rodada 8, com a correção do código). A v19 chama o Flow ativo, a assinatura da ação não mudou. Nada a ativar nem desativar além do agente.
- **Permission set:** `PS_Comercial_ProximaAcao` mudou no repositório e na dev; a esteira leva à QAS só o diff.

## Passos manuais (admin)
Licença exata para conversar com o agente (`SFAgent2` é `Type` InternalCopilot, `AgentType` AgentforceEmployeeAgent; consulta na dev):
- **Permission set license `AISearchUserPsl`, "Agentforce Coworker"** (100.000 licenças, 0 usadas na dev) e o permission set que ela habilita, **`AISearchUser`** ("Usuário do Agentforce Coworker", concede `PermissionsAISearchUser`; 0 atribuições). Não encontrei na org outra licença nem permission set de "agente de funcionário": os demais (`AgentforceServiceAgentUser`, Service Agent Builder, Coworker Setup, Sales Coach, Engagement Agent) são de agente de serviço, de construção ou de outro produto. Isto está pela evidência da org e do design da EPLAST-34; a prova é a verificação com usuário de teste (abaixo). Se o usuário de teste não abrir o agente com ela, a I3 continua aberta e a verificação sai com o que faltou.
- **Na QAS, para quem homologa** (por usuário):
  1. Atribuir a permission set license `Agentforce Coworker` (Configuração > Usuários > o usuário > "Licenças de conjunto de permissões").
  2. Atribuir o permission set `AISearchUser`, se o usuário ainda não tiver `PermissionsAISearchUser` por outro caminho (na dev, os conjuntos `SalesUsers`, `ServiceUsers`, `MarketingUsers`, `CommerceUsers` e `GeneralUsers` também têm essa permissão ligada).
  3. Atribuir `PS_Comercial_ProximaAcao` (acesso ao `SFAgent2`, leitura de Account e Opportunity, FLS dos campos e o Flow). Para resumo de reunião e sugestão de campanha, também `PS_Comercial_ResumoReuniao` e `PS_Marketing_SugestaoCampanha`.
  4. Conferir que o usuário tem permissão de objeto em Account e Opportunity pelo perfil ou outro conjunto; o PS da demanda dá leitura.
- **Em produção, para os usuários finais:** os mesmos 3 itens, só depois de a v19 estar ativa. Confirmar antes se a Eplast tem a licença Agentforce Coworker contratada na org de produção (não conferido: produção não é tocada). Nenhum perfil é alterado.
- Usuário de teste do acesso (para a verificação): criar um usuário sintético de perfil não administrador; **não** usar a conta de serviço da Konecta (Id `005bJ00000piKAaQAM`, ativa na dev; existe também um usuário inativo de mesmo prefixo `005bJ00000hBJmYQAW`), pois ela enxerga o agente por outro caminho. Atribuições do usuário de teste desfeitas no fim, com contagem antes e depois.

## Premissas assumidas (validar na homologação)
- **Licença para conversar com o agente = Agentforce Coworker (`AISearchUserPsl`)**, mais `AISearchUser`. Evidência: tipo do agente (Employee Agent), licenças da org e design da EPLAST-34. Mudar: se a verificação mostrar outra necessidade, ajustar os passos manuais.
- **O acesso ao agente vem só do `PS_Comercial_ProximaAcao`** (EPLAST-27); os PS da 34 e da 46 seguem sem ele. Mudar: acrescentar `agentAccesses` neles em demanda própria.
- **v15 removida do pacote** por levar a EPLAST-29. Mudar: restaurar do git (`d9bb36c2`) se alguém precisar dela.
- Premissas das rodadas anteriores (campo do código `ProtheusId__c`, igualdade exata, mesmo código em lojas diferentes devolve lista com a loja) seguem como no plano anterior abaixo.

## Interação com EPLAST-29, 34 e 46
- **EPLAST-29** (gate de design): nada dela foi aprovado nem subiu; saiu da v19. Os Flows `Task_Agente_*` e o `PS_Comercial_AssistenteAcoes` (que também dá `agentAccesses`) continuam na org e no repositório dela, não foram tocados.
- **EPLAST-34 e 46** (homologação): ações, instruções e esquemas idênticos aos da v17 (comparação acima). Dependem da v19 estar ativa para responder; o `PS_Comercial_ResumoReuniao` e o `PS_Marketing_SugestaoCampanha` não foram alterados.

## Checagem da skill `construir-flow` e `agentforce`
- Laço e coleção: o Flow não mudou nesta rodada; a lista foi relida (`LoopCodes` lê `GetAccountsByCode`, `LoopNames` lê `GetAccountsByName`, os dois voltam a `AfterNames`), e a rodada 8 de QA exercitou os dois caminhos. `construir-flow`: critérios de aceite nomeados, deploy confirmado na org (Bot v19, tópicos, ações, PS), "Versões e ativação" preenchida, pré-requisitos (licença, usuário) no plano com dono.
- `agentforce`: versão nova criada a partir da mais nova **baixada da org**, inativa; ações das outras demandas conferidas iguais; assinatura da ação não mudou; seção "Versões e ativação" com ativa antes, criada e a que o QA ativa.

## Para a verificação e o QA
- **Acesso:** usuário sintético não administrador com a licença `Agentforce Coworker`, `AISearchUser` e `PS_Comercial_ProximaAcao` abre o agente e recebe resposta; sem `PS_Comercial_ProximaAcao`, não acessa. Desfazer as atribuições no fim.
- **Versão:** listar os componentes do planner da v19 (nenhum `EPLAST29`); um caso de cada: próxima ação por código (ex.: contas `TESTE EPLAST-27`, fixture `conta-oportunidade-proxima-acao.apex` e `conta-codigo-protheus.apex`), resumo de reunião, sugestão de campanha.
- **Regressão:** o caso de acesso negado da EPLAST-46 continua negando.
- **Não testado por mim nesta rodada:** a conversa com o agente e o acesso por usuário de teste (a v19 está inativa e a dev não tem a licença atribuída a ninguém). Só deploy e listagem dos componentes.

---

# Histórico (rodadas anteriores deste plano)
# Plano de build — EPLAST-27: Próxima melhor ação por cliente (a ação aceita o código da conta no lugar do Id)

Org: `sbx-eplast-dev` (`sf org list`: única org, Sandbox, Connected; é a "QA" da Eplast, regra 5 da conta). QA da esteira e produção não tocadas. Nada ativado. Fonte: `03-design.md`, seção "Decisão do responsável (2026-11-23): a ação aceita o código da conta no lugar do Id". As decisões das rodadas 4 e 5 (nome da conta, limitação da pergunta de continuação) continuam valendo e não foram alteradas.

## Estado encontrado
- Flow `Account_Agente_ProximaAcao` na dev: v1 Obsoleta, **v2 Ativa**, v3 Draft (nome da conta, ainda não ativada). A v2 ativa não foi editada.
- `SFAgent2` na dev: v1 a v18, **v13 ativa**. Nenhuma versão nova do agente: a assinatura da ação `ProximaAcaoCliente` (entradas `recordId` e `accountName`) não mudou, como manda o design. Pacote do agente da branch intocado.
- Conferência do campo do código (exigida pelo design): `Account.ProtheusId__c` ("ID da Conta no Protheus", Text 255, External Id, não único) existe na dev. Na dev há 2 contas e **0 com `ProtheusId__c` preenchido**, então o formato de 6 dígitos **não pôde ser confirmado por contagem agregada na dev**. Evidência na metadata e no código: `OrderUtility` envia `Account.ProtheusId__c` com `Account.Store__c` ao Protheus como identificação do cliente, e os testes Apex da org usam valores de 6 dígitos (`'123457'`). Nenhum outro campo de Account se apresenta como código do cliente (busca por rótulo e nome entre os custom de texto e número: só `ProtheusId__c`, `Store__c` e `Loja__c`). Decisão pela regra 4 da conta (org, depois padrão): segue com `ProtheusId__c`, é campo único de troca no Flow se a Eplast disser outro. Ver premissas.

## Componentes alterados
| Componente | Detalhe | Caminho |
|---|---|---|
| Flow `Account_Agente_ProximaAcao` (Draft) | Antes de `GetAccount`, nova decisão `IsIdShape` (fórmula `IsAccountIdShape`: 15 ou 18 caracteres e começa por `001`). Forma de Id: caminho de antes (`GetAccount` por Id). Qualquer outro `recordId` preenchido: marca `byCode` e busca `Account` por `ProtheusId__c` igual ao texto (`GetAccountsByCode`, todas as contas, ordem por nome). Resultado: nenhuma conta, `NOT_FOUND` com "Não encontrei conta com esse código que você possa ver."; uma, usa o Id dela e segue por `GetAccount` (inclui a regra de dono `RestrictToOwner__c`); várias, reaproveita o laço da busca por nome e devolve `AMBIGUOUS` com até 5 itens, **com a loja** (`Store__c`) ao lado do nome, pedindo para escolher. `GetAccountsByCode` tem `faultConnector` para `NOT_FOUND`. Caminho por nome e por Id não mudou (a lista por nome só ganha a loja se for busca por código). Sem DML, sem e-mail. | `force-app/main/default/flows/Account_Agente_ProximaAcao.flow-meta.xml` |
| Permission set `PS_Comercial_ProximaAcao` | Edição aditiva: leitura (sem edição) de `Account.ProtheusId__c` e `Account.Store__c`. Nada removido; descrição atualizada. | `force-app/main/default/permissionsets/PS_Comercial_ProximaAcao.permissionset-meta.xml` |

Deploy na `sbx-eplast-dev` (ID `0AfHa00000ENGaHKAX`): Succeeded, 2 componentes. Consulta de versões do Flow depois do deploy: v1 Obsoleta, v2 Ativa, v3 Draft.

## Versões e ativação
- **Atenção sobre a numeração:** o design chama a correção de "v4", mas na dev a v3 era Draft nunca ativada e o deploy sobre uma versão Draft a atualiza em vez de criar outra. Resultado: na dev a correção está na **v3 Draft** (que reúne nome da conta e código). A v2 ativa, a única em uso, não foi tocada. Na QA, onde a esteira implanta sobre a versão ativa, o deploy gera a versão seguinte.
- Ativação **não feita**. Flow: v2 segue ativa; v3 Draft. Agente: v13 segue ativa; v15 (build anterior) segue inativa e sem mudança.
- **Ordem para verificação e QA:** a ação do agente chama a versão **ativa** do Flow. Para exercitar nome e código é preciso ativar o Flow (passo à parte, da esteira/QA), depois a v15 do agente. Sem a ativação, o Flow ativo é a v2 e o código cai no caminho do Id.

## Interação com EPLAST-29, 34 e 46
Todas mexem no agente `SFAgent2`. Este build **não toca em nenhum arquivo do agente** (`genAiPlannerBundles`, `bots`): só o Flow da própria demanda e o permission set `PS_Comercial_ProximaAcao`, que nenhuma delas usa. Portanto nada delas foi removido, editado nem sobreposto. Como a assinatura da ação não mudou, não há nova versão do agente a conciliar com v16 a v18.

## Premissas assumidas (validar na homologação)
- **Campo do código = `Account.ProtheusId__c`.** Evidência: metadata, uso no envio ao Protheus e testes com 6 dígitos; a dev não tem conta com o campo preenchido, então o formato não foi medido nela. Mudar: trocar o campo no filtro de `GetAccountsByCode`.
- **Comparação por igualdade exata.** Código com zeros à esquerda (`000682`) casa só com o mesmo texto. Se a Eplast guardar sem zeros, não casa; ajustar o campo ou completar com zeros no Flow.
- **Mesmo código em lojas diferentes** devolve a lista com a loja (`Store__c`) para escolha; o Flow não escolhe sozinho.
- `recordId` não vazio e sem forma de Id vale como código mesmo se vier um nome; o resultado é `NOT_FOUND` com mensagem de código. Nome só pelo `accountName`.
- Id malformado com forma de Id (começa por `001`, 15 ou 18 caracteres, mas inválido) ainda cai na falha tratada do `GetAccount` (resposta "não está na sua carteira"), como na v2; não alterado.

## Para a verificação
Massa sintética: contas `TESTE EPLAST-27` com `ProtheusId__c` preenchido por script de `fixtures/` (as 2 contas da dev não têm). Criar uma conta com código único de 6 dígitos, duas contas com o mesmo código e lojas diferentes, e usar o Id de uma delas. Com `TriggerUtility.bypassTrigger` (regra da conta: Protheus/AccountTrigger). Em todos os casos o Flow termina sem erro e com a mensagem certa:
1. `recordId` com Id válido (regressão).
2. `recordId` com código que casa uma conta: devolve a ação da conta (A1, A2, A3, NONE ou NODATA); testar também conta de outro dono (`NOT_OWNER` com `RestrictToOwner__c`).
3. Código que casa duas contas: `AMBIGUOUS` com nome e loja.
4. Código inexistente: `NOT_FOUND` de código.
5. Texto qualquer que não é Id nem código: `NOT_FOUND`.
6. `recordId` vazio com `accountName` (regressão do nome, uma, várias, nenhuma).
O Flow v3 Draft precisa estar ativo na dev para testar pela conversa; sem ativar, testar o Flow direto.

## Não testado neste build
Execução do Flow (sem ativação e sem massa com `ProtheusId__c`); só o deploy validado. Nenhum DML de dados foi feito.

## Correções da verificação 2 (e da rodada de QA 7, mesma falha)
Org: `sbx-eplast-dev` (única conectada). QA e produção não tocadas. Nada ativado.

- **FALHA 1 (código da conta devolvia `AMBIGUOUS` com lista vazia): corrigida no Flow.** Causa confirmada no arquivo: `HasCodeMatches` entrava em `LoopNames`, que percorre só `GetAccountsByName` (vazio no caminho por código). Correção: laço próprio `LoopCodes` sobre `GetAccountsByCode`, com `CheckOverflowCode` (limite de 5), `CountMatchCode` (conta, guarda o Id da última conta e monta a lista) e a fórmula `NameItemCode` (nome e loja `Store__c`). `HasCodeMatches` agora aponta para `LoopCodes`. O fim dos dois laços volta à mesma decisão `AfterNames`: uma conta segue por `UseSingleMatch` e `GetAccount` (regra de dono e `NOT_OWNER` preservadas), várias dão `AMBIGUOUS` com nome e loja. Caminho por nome e por Id não mudou.
- **Deploy** na `sbx-eplast-dev`: `0AfHa00000ENK4PKAX`, Succeeded. Flow na dev: v1 e v3 Obsoletas, v2 Ativa, **v4 Draft** (a correção, nova versão porque a v3 já fora ativada e obsoleta). A v2 ativa não foi tocada. Nenhum arquivo do agente alterado (assinatura da ação igual); nada de EPLAST-29, 34 e 46 foi tocado.
- **Não executado por mim:** a dev tem a v4 só em Draft e sem massa com `ProtheusId__c`. Para a verificação: ativar a v4 na dev (passo da esteira) e repetir os casos de código (uma conta, duas contas com loja, outro dono, inexistente) com `fixtures/conta-codigo-protheus.apex`.
