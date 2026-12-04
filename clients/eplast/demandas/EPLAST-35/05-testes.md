**Veredito:** aprovado
**Org de teste:** `sbx-eplast-qa` (sandbox `eplast--qas`, Partial Copy, Org Id 00DHa000006vZtmMAE, Connected; única org em `sf org list`)

# EPLAST-35: Testes na QA, rodada 3 (reteste do deploy `0AfHa00000EVlFXKA1`, commit `280e6f40`)

A rodada 2 aprovou o commit `061718df`. O commit `280e6f40` restaurou, no pacote, o layout de Lead e o atributo `doesIncludeBosses` das filas (estado das demandas 26 e 38) e consolidou componentes compartilhados. Por isso refiz o caminho feliz e a regressão. Não há `05-testes-rodada-2.md` na pasta: a falha da rodada 1 (FALHA 1, Flow em Draft e interruptor desligado) segue **corrigida**, confirmada abaixo (Flow ativo, regra v2 ativa, interruptor ligado).

## Estado conferido na org antes de testar (caso C0)
- Flow `Lead_AfterSave_DistribuiDonoRodizio`: v1 Obsolete, **v2 Active**. Flow `Lead_AfterInsert_AplicaRegraAtribuicao`: v1 a v3 Obsolete, **v4 Active** (vem do deploy, tem mudança da EPLAST-38). **Nenhuma ativação feita por mim.** Antes e depois do meu teste: as mesmas versões.
- Regras de Lead: `Distribuicao_Regional_Leads_v2` ativa; `Distribuicao_Regional_Leads` inativa.
- CMDT `DistribuicaoLeadSetting.Padrao`: `DistribuicaoAtiva__c`, `RodizioAtivo__c`, `RespeitarDonoConta__c` = true; prefixo `Leads_`; `FilasSemRodizio__c` = `Leads_Triagem`.
- Campo `DIST_SequenciaRodizio__c` (Auto Number) existe em Lead; `PriorityScore__c` e `PriorityBand__c` existem (layout).
- 9 filas `Leads_*` (incluindo `Leads_RJ_ES`). Membros diretos de usuário nelas antes: 0.
- Usuário de teste (conta de serviço Konecta, ativo, Administrador do sistema): `005bJ00000piKAaQAM`. Segundo membro (Comercial, ativo): `005bJ000004gGVxQAM`. Inativo `005bJ00000hBJmYQAW` não usado.
- Mudanças no meu usuário de execução: nenhuma.

## Falhas
Nenhuma falha nos casos executados.

## Casos

| Caso | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|
| C0 Componentes do deploy existem | Consultas em `Flow`, `AssignmentRule`, CMDT, `Group`, `FieldDefinition`/`EntityParticle` | Itens ativos e presentes | Ver seção acima: Flow v2 e v4 ativos, regra v2 ativa, CMDT ligado, 9 filas, campos presentes | Aprovado |
| T1/T2/T4 RJ e ES vão para a fila nova, com rodízio | 2 membros em `Leads_RJ_ES`; 4 Leads (RJ, ES, RJ, ES), um por execução, `useDefaultRule = true` | Dono = membro, nunca `Leads_RJ`/`Leads_ES`; alterna | RJ `…4gGVxQAM`, ES `…piKAaQAM`, RJ `…4gGVxQAM`, ES `…piKAaQAM`. Por Lead: SOQL 7, DML 2, CPU 96 a 113 ms | Aprovado |
| T11 Fila regional sem elegível | Lead UF SP (fila sem membro) | Fica na fila | Dono = fila `Leads SP`. SOQL 5, DML 1 | Aprovado |
| T5a CNPJ sem conta cadastrada | Lead UF RS, CNPJ mascarado sem conta; fila Sul sem membro | Região: fila Sul | Dono = `Leads Sul (PR, SC, RS)`. Captura `evidencias/01-lead-de-teste-teste-eplast-35-proprietar.jpg` (campo Lead Owner) | Aprovado |
| T5b CNPJ com exatamente uma conta de teste | Conta de teste (CNPJ só dígitos, dono `…piKAaQAM`, criada com desvio da trigger); Lead UF RS com o mesmo CNPJ mascarado | Dono = dono da conta, apesar da UF | Dono `…piKAaQAM` | Aprovado |
| T12 Sem regra de atribuição (caixa desmarcada) | 1 Lead UF RJ, insert sem `useDefaultRule` | Dono = criador | Dono `…piKAaQAM` (criador) | Aprovado |
| T3 Lote de 200 Leads em uma inserção (70 RJ, 70 ES, 60 SP) | `Database.insert` com regra padrão | Sem erro de limite, todos com dono | 0 erros. RJ 35/35 e ES 35/35 entre os 2 membros; SP 60 na fila. **SOQL 6/100, DML 2/150, CPU 1555 ms/10000 (16%)** | Aprovado |
| L1 Layout de Lead (regressão da EPLAST-26) | Abrir Lead de teste na Lightning | Seção "Prioridade" no layout | Seção "Prioridade" presente. Captura `evidencias/02-layout-do-lead-de-teste-com-a-secao-prio.jpg` | Aprovado |
| T17 Classe da EPLAST-38 (regressão) | `sf apex run test -n LeadAssignmentServiceTest` | Passa | 7 de 7, 100% | Aprovado |
| T16 Isolamento | Contagens antes e depois da limpeza | Iguais | Lead 716/716, Account 1223/1223, `TESTE EPLAST-35` 0 em Lead e Account. `AsyncApexJob` de Protheus/BrasilAPI criados hoje: 0 | Aprovado |
| T13 Transferência manual redistribui, T18 conversão, T7 concentração (R5) | Executados na rodada 2, sem mudança de Flow nesta | Fora do escopo do delta | Não reexecutados. Flow da 35 é v2 (nesta rodada); regressão ampla fica para o cliente | Não executado (coberto na rodada 2) |
| T3b Lote por usuário de integração, T9 dono de conta inativo, T14 falha de gravação, T15 criação pela tela por Comercial, interruptores | Exigem permission set da 38 em usuário, conta com dono inativo (a plataforma recusa), perfil sem leitura, login do usuário ou deploy do CMDT | Medições | Não executados. Estão no roteiro do cliente quando dá para ver pela tela | Não executado |

Resumo: o critério principal (região pela regra v2, dono da conta por CNPJ, rodízio, fila sem elegível, caixa desmarcada, lote de 200) está provado na QAS com o pacote atual. Os casos sem prova são de borda e não bloqueiam o aceite.

## Impacto cruzado (EPLAST-26 e EPLAST-38)
- **EPLAST-26** (layout `Lead-Lead Layout`): o pacote traz a seção "Prioridade" de volta; conferida na tela (L1). Campos de prioridade só leitura.
- **EPLAST-38** (regra de atribuição, `LeadAssignmentService`, Flow antigo v4, permission set e custom permission de integração, filas): a classe passa (7/7); o Flow v4 está ativo e a regra v2 distribui sem erro; filas com `doesIncludeBosses` no pacote. **Não exercitado** o caminho do usuário de integração (exige o permission set da 38; não é meu atribuir a outro usuário).

## Mudanças que fiz e o que ficou
- 2 `GroupMember` em `Leads_RJ_ES`, removidos ao final (0 membros diretos em `Leads_*`).
- 10 Leads de teste e 200 do lote, 1 conta de teste (criada com `allowSave` de duplicidade, porque a regra de duplicados recusou a primeira tentativa): **todos apagados**. Lead total 716 (igual ao início), Account 1223.
- Nenhum deploy, ativação, job agendado ou permission set.

## O que pode ter saído da org
- Nenhum e-mail, nenhuma chamada ao Protheus ou BrasilAPI (0 jobs novos; a conta de teste foi criada com o desvio da trigger e não foi atualizada depois). Nenhum Marketing Cloud tocado.
- Os Leads de teste de RJ e ES foram distribuídos a `…4gGVxQAM` (usuário real) por alguns minutos e apagados.
