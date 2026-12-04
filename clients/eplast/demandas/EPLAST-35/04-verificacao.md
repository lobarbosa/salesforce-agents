**Verificação:** aprovada
**Org de teste:** sbx-eplast-dev (00DHa000006vfMLMAY)

# EPLAST-35: verificação do build (distribuição de Leads sem Apex)

`sf org list`: única org conectada, `sbx-eplast-dev` (Sandbox, Connected). Todos os comandos com `--target-org sbx-eplast-dev`. Nada em QA, QAS, produção ou Marketing Cloud. Nenhuma classe Apex de teste de produto criada. Nada do build foi alterado.

## Estado de partida (conferido por query)
- Flow `Lead_AfterSave_DistribuiDonoRodizio`: v1 e v2 Obsolete, **v3 Active** (Tooling).
- Regra de Lead (retrieve): `Distribuicao_Regional_Leads` (v1) `active=false`, `Distribuicao_Regional_Leads_v2` `active=true`.
- CMDT `Padrao`: `DistribuicaoAtiva__c`, `RodizioAtivo__c`, `RespeitarDonoConta__c` = true.
- Filas `Leads_*` sem membros diretos (0). Nada foi ativado nem desativado por mim.
- Usuário de execução: `005bJ00000piKAaQAM` (Administrador do sistema, ativo). Usuário inativo da conta de serviço: `005bJ00000hBJmYQAW`. Não alterei campo, permission set nem opção de usuário nenhuma.

## Rodada anterior (`04-verificacao-rodada-1.md`)
- FALHA 1 (`Get_Membros` caía no caminho de falha, Lead ficava na fila): **corrigida**. O rodízio roda de ponta a ponta na v3 (T1, T2, T3, T4, T7 abaixo).

## Dados e como foram montados
- Fixture `fixtures/lead_rodizio_dono_conta.apex`, ações `preparar`, `filas`, `leads`, `limpar`, `limparfilas`, uma por execução (as 3 primeiras rodaram sem ajuste no script).
- Cenários que a fixture não cobre (contas com dono fora das filas, UF vazia, lote 200/40, conversão, transferência manual) em scripts de Apex anônimo em `/tmp`, fora do repositório, um por execução. A regra de duplicidade de Conta (`Standard_Account_Duplicate_Rule`) recusou as contas E a H; criei com `DuplicateRuleHeader.allowSave` (contas `TESTE EPLAST-35`, sintéticas) e telefone no formato exigido.
- Contas de teste com `TriggerUtility.bypassTrigger = true` (sem Protheus nem BrasilAPI). Donos: o usuário de teste da conta de serviço (`005bJ00000piKAaQAM`), `005bJ000004gGVxQAM` (Ana Pereira, Comercial) e `005bJ00000F1pMVQAZ` (Matheus Oliveira, Comercial).
- Membros de teste nas filas: `Leads_MG`, `Leads_SP`, `Leads_RJ_ES` (usuário de teste e `…4gGVx`), `Leads_Sul` (os dois e `…F1pMV`), `Leads_CO` (só o inativo).
- Valores do CMDT `Padrao`: troquei `RodizioAtivo__c` e depois `DistribuicaoAtiva__c` para false por deploy de um projeto temporário, só para T13, e **devolvi ao valor de antes** (conferido: true, true).
- Campo `Lead.DIST_SequenciaRodizio__c` não é visível ao meu usuário (sem permissão de campo, por desenho). Não foi lido; o resultado do rodízio foi conferido pelo dono do Lead.

## Casos

| Caso | Critério (design, seção 12) | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| T1 | Rodízio na criação | Lead UF SP, `useDefaultRule=true`, `Leads_SP` com 2 elegíveis | Dono = membro, não a fila; histórico fila → vendedor | Dono `005bJ00000piKAaQAM`; `LeadHistory` Owner: `Leads SP` → `Konecta2 Konecta2` | passou |
| T2 | Alternância | 4 Leads UF MG seguidos, 2 elegíveis | A, B, A, B | Ana, Konecta2, Ana, Konecta2 | passou |
| T3 | Lote de 200, 3 regiões, 3 elegíveis em uma (regiões em blocos: 67 SP, 67 MG, 66 RS) | `Database.insert` de 200 Leads com cabeçalho de regra; Limits lidos na mesma transação | Todos com dono, cada elegível recebe, sem erro de limite; medir | 200 de 200 com dono. SP 34/33, MG 34/33, RS 22/22/22. **SOQL 6/100, DML 2/150, linhas DML 400/10000, CPU 1646 ms/10000 (16%)** (1ª execução, regiões intercaladas: 6, 2, 400, 1753 ms) | passou |
| T3b | Lote por usuário com `PS_Integracao_DistribuicaoLead`, sem cabeçalho | Não executado | Todos com dono após o assíncrono | O permission set é da EPLAST-38, não criado por esta demanda: atribuí-lo ao meu usuário foge do que a regra da esteira permite. Origem: não exercitado. O que falta: quem tem o usuário de integração (ou autoriza a atribuição) roda o lote de 200 sem cabeçalho e mede SOQL/DML/CPU | não executado |
| T4 | RJ e ES | Leads UF RJ e ES, `Leads_RJ_ES` com 2 membros | Em `Leads_RJ_ES` (ou membro dela), nenhum em `Leads_RJ`/`Leads_ES` | RJ → `005bJ000004gGVxQAM`, ES → `005bJ00000piKAaQAM` (ambos membros de `Leads_RJ_ES`); nenhum em fila `Leads_RJ`/`Leads_ES` (donos são usuários) | passou |
| T5 | Dono da conta | Lead MG com CNPJ só dígitos de conta cujo dono (`005bJ00000F1pMVQAZ`) não é membro de `Leads_MG` | Dono = dono da conta | Dono `005bJ00000F1pMVQAZ` | passou |
| T6 | Máscara × dígitos, nos dois sentidos | Lead com máscara × conta só dígitos; Lead só dígitos × conta com máscara | Dono da conta nos dois | Ambos `005bJ00000F1pMVQAZ` | passou |
| T6b | Só na QAS | Não aplicável à dev | n/a | Prova da QAS (contagem agregada) fica com o QA | não executado (escopo QAS, por desenho) |
| T7 | Lote alternando SP, MG (40 Leads), 2 elegíveis cada | Insert de 40 Leads alternados | Registrar distribuição com `MOD` (concentração R5 é evidência, não reprovação) | **SP: 20 para um único vendedor; MG: 20 para o outro.** Concentração total, como o design prevê com `MOD` (seção 1.5, R5). SOQL 6, DML 2, CPU 487 ms. Evidência para o cliente decidir pela fórmula alternativa | passou (evidência registrada) |
| T8 | CNPJ em 2 contas, donos diferentes | Lead MG com CNPJ de duas contas (donos `…F1pMV` e usuário de teste) | Vai para o rodízio | Dono `005bJ00000piKAaQAM` (membro de `Leads_MG`), não `…F1pMV` | passou |
| T9 | Conta casada com dono inativo | Tentativa de criar conta com dono inativo | Rodízio | A plataforma recusa (`INACTIVE_OWNER_OR_USER`) criar conta com dono inativo e também trocá-lo. Sem dado para o caso. Origem: ambiente (restrição da plataforma). O ramo existe no Flow (Get `User` ativo), não provado em execução | não executado |
| T10 | UF vazia | Com conta (CNPJ de conta de `…F1pMV`) e sem conta | Com conta: dono da conta. Sem conta: `Leads_Triagem` | Com conta: `005bJ00000F1pMVQAZ`. Sem conta: `Leads Triagem` (fila) | passou |
| T11 | Fila regional sem elegível | Lead UF GO; `Leads_CO` só com o membro inativo | Fica na fila | Dono `Leads Centro-Oeste` (fila) | passou |
| T12 | Caixa desmarcada | Lead UF SP, `useDefaultRule=false` | Dono = criador | `005bJ00000piKAaQAM` (criador) | passou |
| T13 | Transferência manual e interruptores | (a) Lead de `Leads_Triagem` para `Leads_MG` com tudo ligado; (b) `RodizioAtivo__c=false`, mover 2 Leads (um sem CNPJ, um com CNPJ de conta) para `Leads_MG`; (c) `DistribuicaoAtiva__c=false`, mesmo movimento | (a) redistribui; (b) sem CNPJ fica na fila; (c) nada acontece | (a) dono virou usuário `005bJ00000piKAaQAM`; (b) sem CNPJ: `Leads MG`; com CNPJ: dono da conta `Matheus Oliveira`; (c) os dois ficaram em `Leads MG`. Valores do CMDT devolvidos (true/true) | passou |
| T14 | Falha na gravação (elegível sem leitura de Lead) | Não há perfil assim na dev | Lead fica na fila, sem erro | Não exercitado. Origem: ambiente (sem perfil sem leitura de Lead). Os Gets e o Update têm caminho de falha sem desfazer o salvamento (leitura do XML, não de execução) | não executado |
| T15 | Usuário `Comercial - Analista` cria o Lead | Não executado | Distribui sem erro de acesso | Anonymous Apex não permite `runAs` fora de teste e eu não posso me autenticar como outro usuário nem alterar o perfil de ninguém. Origem: não exercitado. O que falta: o QA ou o cliente cria um Lead pela tela com esse perfil | não executado |
| T16 | Isolamento | `COUNT()` antes e depois; `AsyncApexJob` agregado | Account, Opportunity, Order iguais; nenhum job de `SendAccountToProtheus`/`UpdateAccountCompanyInfo` | Antes: Account 2, Opportunity 0, Order 0, jobs 0. Depois de apagar o dado de teste: Account 2, Opportunity 0, Order 0, jobs 0 | passou |
| T17 | Versões | Tooling e `sf org list metadata` | 3 `ApprovalProcess`, `LeadAssignmentService` e Flow antigo sem mudança; nenhuma classe nova; regra v2 ativa, v1 inativa | `ApprovalProcess` (Order.LiberationFinancial, Quote.AssignPricing, Opportunity.FinancialAnalysis): última alteração 2025-01-29, 2026-08-31, 2024-09-04, sem diff no pacote. `LeadAssignmentService` alterada em 2026-11-15 (antes do build); `LeadAssignmentServiceTest` em 2026-11-17. Flow antigo v1 Active, alterado 2026-11-15. `ApexClass` não gerenciada: 71 antes e depois. Regra v2 `true`, v1 `false` (retrieve) | passou |
| T18 | Lead convertido com troca de dono | Converti um Lead (conta e contato criados com `bypassTrigger`); tentei trocar o dono do Lead convertido | Flow entra e sai, sem erro | Conversão com sucesso, Flow ativo sem erro. A plataforma recusa alterar o dono do Lead convertido (`cannot reference converted lead`), então o Flow não é chamado nesse cenário | passou (com a limitação da plataforma) |
| Layout | Seção "Prioridade" (EPLAST-26) | Retrieve de `Lead-Lead Layout` | Seção com `PriorityScore__c` e `PriorityBand__c` | Seção "Prioridade" presente, 2 campos | passou |
| Filas | `doesIncludeBosses` (EPLAST-38) | Retrieve das 9 filas `Leads_*` | true em todas | true nas 9, inclusive `Leads_RJ_ES` | passou |
| Regressão | `LeadAssignmentServiceTest` (classe existente) | `sf apex run test` | Passa | 7 de 7, 100% | passou |

## Premissas assumidas
PA-20, PA-24, PA-26, PA-28, PA-31..PA-34 foram testadas como decisões do design, sem reprovar por elas. PA-29 (Update de dono pelo Flow não reaplica a regra): confirmada pelo resultado de T1, o Lead não voltou à fila.

## Pontos para o cliente e o QA
- **R5 / T7:** com `MOD`, chegada alternada de duas regiões concentra todos os Leads de uma região em um vendedor (20 e 20). Com regiões em blocos (T3) a distribuição é uniforme. A alternativa de Weyl (troca da fórmula `fxIdx`) segue pronta no design.
- Não provados em execução: T3b, T9, T14, T15 (motivos acima); T6b é da QAS.

## O que pode ter saído da org
Nada saiu. As contas de teste foram criadas com `TriggerUtility.bypassTrigger`, sem Protheus nem BrasilAPI; `AsyncApexJob` de `SendAccountToProtheus`/`UpdateAccountCompanyInfo` = 0. O Flow não envia e-mail e não chama sistema externo. A conversão criou 1 conta e 1 contato, apagados.

## Limpeza
Apagados: todos os Leads com `Company` `TESTE EPLAST-35%`, as 8 contas `TESTE EPLAST-35`, a conta e o contato da conversão, os membros de fila criados pela fixture (`limparfilas`). Conferido: Leads de teste 0, Account 2 (igual ao início), membros diretos das filas `Leads_*` 0. Nada ficou na org. Permission set, perfil, papel e opções de usuário: não alterados.
