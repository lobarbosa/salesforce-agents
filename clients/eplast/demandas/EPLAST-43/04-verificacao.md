**Verificação:** aprovada
**Org de teste:** `sbx-eplast-dev` (sandbox, Connected, único alias em `sf org list`)

# EPLAST-43 - Verificação do build (rodada 3)

Só dev. Nada em QA, produção ou Marketing Cloud. Dados sintéticos `EPLAST43-TESTE` pelo fixture `fixtures/eplast43_publicos.apex` (com `TriggerUtility.bypassTrigger`), medidos pela Analytics API, lendo só as linhas de teste. Nenhuma alteração de usuário, perfil, permission set ou Marketing User.

## Rodada anterior
- FALHA 1 da rodada 2 (`LEADS_PROSPECCAO_ORIGEM_PRIORIDADE` incluía lead sem dados): **corrigida.** O commit f305292e trocou o filtro para `Lead.PriorityBand__c notEqual Não classificado` (confere com a fórmula atual do campo, lida pela Tooling API: devolve `Não classificado` ou AA a D). O reteste abaixo passou.
- Os demais casos da rodada 2 já tinham passado. O commit f305292e só altera esse relatório e o plano de build; não os repeti, exceto a regressão do Q8.

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| R1 | CA-04 (reteste FALHA 1) | `describe` de `LEADS_PROSPECCAO_ORIGEM_PRIORIDADE` (`00OHa000002zGxxMAE`) na dev | Filtro de faixa `notEqual Não classificado` | Filtros: EMAIL_OPT_OUT=Falso, CONVERTED=Falso, STATUS=Aberto - Não contatado,Contatado, PriorityBand__c notEqual Não classificado | passou |
| R2 | CA-04 | Fixture; relatório executado com leads de teste todos em `Não classificado` (sem engajamento) | Nenhuma linha | 0 linhas (total 0); o filtro agora exclui o lead sem dados | passou |
| R3 | CA-04 | Setei `MKT_MC_Engajamento__c` nos meus leads 1 a 4 (todos viraram faixa D) e executei o relatório | Inclui 1 e 3; exclui 2 (opt-out), 4 (fechado), 5 (convertido), 6 (`Não classificado`) | 2 linhas de teste: Lead 1 e Lead 3. Total do relatório: 2 (não há outro lead na dev) | passou |
| R4 | CA-07, CA-09 | Diff `main...HEAD` em `force-app` | Só relatórios, grupo e PS | 22 arquivos, apenas `groups`, `permissionsets` e `reports` (sem classes, Flow, trigger ou campo) | passou |
| R5 | CA-06 | Sem mudança de envio no commit f305292e | Zero e-mail/alert | O commit só toca 1 relatório e o plano | passou |
| Q6c / Q6d | CA-05 | FLS e compartilhamento com usuário não administrador | Prova só com não administrador | Não executado: usuário de execução é administrador (risco R6 do design). Compartilhamento da pasta foi provado na rodada 1 | não executado |
| Q11 | CA-08 | Mudança de contagem antes e depois | Só mensurável com lead real | Não executado: a dev tem zero lead real | não executado |
| Q12 | CA-10 | Roteiro do cliente com passos de quem opera o Marketing Cloud | Seção declarada | Cabe ao QA reconferir contra a consolidação de 2026-12-04 | não executado |
| Q6e | CA-05 | `OrderItem` no `PS_Marketing_Publicos` | Leitura de `OrderItem` | Presente no arquivo da branch; na org `ObjectPermissions` não mostra `OrderItem` em nenhum PS ou perfil | não executado na org |

## Sem prova (origem: não exercitado ou ambiente, não é defeito de construção)
- **FLS e acesso negado com usuário não administrador** (ambiente): o usuário de teste é administrador. A homologação precisa de um usuário não administrador com o PS.
- **Mudança de contagem (CA-08)** (ambiente): a dev tem zero leads reais. O QA mede na QAS por contagem agregada.
- **`OrderItem` na org** (ambiente): o deploy teve sucesso, mas a dev não mostra a permissão. O QA confirma na QA com um usuário não administrador.
- **Roteiro (CA-10)**: o QA reconfere.

## Observação
O fixture não preenche `MKT_MC_Engajamento__c`, então todo lead de teste sai em `Não classificado`. Para o caso positivo do relatório de prospecção foi preciso setar o campo nos meus leads, por Apex anônimo. Vale acrescentar isso ao fixture.

## O que pode ter saído da org
Nada. O fixture usa `bypassTrigger`, não há envio nem integração. Sem pedido, cotação ou log de integração.

## Limpeza
Apaguei por Apex anônimo os leads, contatos e contas `EPLAST43-TESTE`. Conferido por `COUNT`: Lead 0, Contact 0, Account 0. Nada ficou. Nenhuma alteração de usuário a desfazer.
