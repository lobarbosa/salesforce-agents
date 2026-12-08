**Verificação:** aprovada
**Org de teste:** `sbx-somos-agility-dev`

# SOMOSAGILITY-9 — Verificação do build

Org confirmada com `sf org list`: única conectada, sandbox `sbx-somos-agility-dev`. Todos os comandos com `--target-org`. QA e produção não foram tocadas. Casos derivados dos critérios da seção 9 do `03-design.md` (que substituem os cenários bloqueados da análise).

## O que foi feito no ambiente
- **Ativação do Flow** `ECT_AfterSave_ValidaAprovacaoDiretorFinanceiro`: antes v1 Draft, sem versão ativa; depois v1 Active. Feito por PATCH na Tooling API (`FlowDefinition`, `activeVersionNumber=1`) e conferido por consulta (Status=Active). Motivo: sem o Flow o bloqueio da aprovação não existe; ativação é parte do teste na dev. **O Flow ficou ativo na dev** (a QA ativa na QA, passo separado).
- **Permission set** `PS_ECT_DiretorFinanceiro` atribuído ao usuário de execução (`PermissionSetAssignment`) durante os casos T4 a T8 e **removido ao final** (contagem de atribuições do PS na dev: 0 antes, 0 depois). Perfil, papel e outros usuários intocados. Nenhum campo do usuário alterado.
- Dados: 4 ECT sintéticas, tag `TESTE SOMOSAGILITY-9` em `Descricao_do_Atendimento__c` (o `Name` é autonumeração). Criadas por Apex anônimo; a ação testada em outra execução. **Todas apagadas** (contagem do objeto na dev: 0 antes, 0 depois). Nenhum dado real lido.
- Fixtures do cliente: não há pasta `fixtures/`; o objeto não tem campo obrigatório e as únicas validation rules ativas são as duas novas, então o dado mínimo passou de primeira.
- Caminho de aprovação real: `Approval.process` (submissão e `ProcessWorkitemRequest` Approve/Reject) sobre o approval process ativo. A field update do status vem do próprio processo, que não executa validation rules; por isso a mensagem "Antes de aprovar..." prova que o Flow, e não a validation rule, bloqueou.

## Estado da metadata (Tooling API)
| Componente | Esperado | Obtido |
|---|---|---|
| `ECT_Campos_Diretor_Fin_Obrigatorios` | ativa | Active=true |
| `ECT_Campos_Diretor_Financeiro_Exclusivos` | ativa | Active=true |
| `Checa_Responsavel_pelo_Custo_se_Walmor`, `Checa_Ressalvas_se_Walmor`, `Checa_Ressalvas_se_Soto`, `Checa_Responsavel_pelo_Custo_se_Soto` | inativas | as 4 com Active=false |
| Flow `SLA_2` | ativo, intocado | v6 Active |

## Casos
| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| T1 | Sem permissão não altera | Sem o PS, insert de ECT com `Responsavel_pelo_Custo__c=Cliente` | Erro "...de preenchimento exclusivo do Diretor Financeiro." | `FIELD_CUSTOM_VALIDATION_EXCEPTION` com essa mensagem | passou |
| T2 | (base) | Sem o PS, insert de ECT vazia em `Pendente - Diretor financeiro` | Salva | Salvou | passou |
| T3 | Sem permissão não altera | Sem o PS, update de `Responsavel_pelo_Custo__c` | Erro de exclusividade | Mesmo erro | passou |
| T4 | Diretor preenche na sua etapa | Com o PS, update dos dois campos na ECT em `Pendente - Diretor financeiro` | Salva, sem nome de pessoa na mensagem | Salvou sem erro; as mensagens das regras não citam pessoa | passou |
| T5 | Aprovação com campo vazio é bloqueada | ECT em Rascunho, submetida (foi para `Pendente - Diretor financeiro`), campos vazios; Approve do workitem | Erro "Antes de aprovar, preencha ...", status e workitem mantidos | Erro com essa mensagem (Flow). Status continuou `Pendente - Diretor financeiro`; 1 workitem pendente | passou |
| T6 | Aprovação com campos preenchidos segue | Mesma ECT: preenche os dois campos (T8) e Approve | Status vai a `Pendente - Diretor comercial` | `isSuccess=true`; status `Pendente - Diretor comercial` | passou |
| T7 | Rejeição não exige campos | Outra ECT submetida, campos vazios, Reject | Status `Rejeitado` | `Rejected`; status `Rejeitado` | passou |
| T8 | Sem permissão: outro campo | Sem o PS, update de `Justificativa__c` em ECT com os campos do diretor preenchidos | Salva (regra não pega outros campos) | Salvou | passou |
| T9 | Sem permissão após PS removido | Sem o PS, trocar `Responsavel_pelo_Custo__c` em ECT já aprovada pela etapa | Erro de exclusividade | Erro de exclusividade | passou |
| T10 | Obrigatórios por status | Update direto de status para `Pendente - Diretor comercial` com campos vazios | Erro "...obrigatórios após a aprovação do Diretor Financeiro." | Erro com essa mensagem | passou |
| T11 | Conflito com `SLA_2` (ordem) | Aprovações T5 e T6 com `SLA_2` v6 e o novo Flow ativos | Nenhum erro de ordem; bloqueio e aprovação funcionam | Os dois funcionaram, sem erro de execução | passou |
| T12 | Regras antigas inativas, novas ativas | Consulta Tooling | 4 inativas, 2 ativas | Ver tabela acima | passou |
| T13 | Outros approval processes inalterados | Revisão do pacote | Pacote só traz CustomPermission, PermissionSet, 2 validation rules, 4 regras desativadas e 1 Flow | Conferido no plano de build e em `force-app`; nenhum approval process no pacote | passou |

### Limites da prova
- **Alerta de SLA agendado após aprovação bloqueada** (critério "nenhum alerta de SLA fica agendado"): a fila de scheduled paths não é consultável (`FlowInterview` não suportado na API/Tooling). O que provei: a transação foi desfeita (status e workitem mantidos) e `SLA_2` estava ativo. Que os scheduled paths saem junto é comportamento do rollback da plataforma, não medido aqui. Origem: não exercitado. Para provar: pessoa conferir em Setup, "Scheduled Flow paths" (monitor de tempo), depois do T5 na QA; esse item entra no roteiro de QA.
- **Usuário distinto, perfil equivalente ao do diretor financeiro (R1)**: usei o usuário de execução (Administrador do sistema). Os dois caminhos (com e sem o PS) foram exercitados no mesmo usuário, com o PS atribuído e removido. O approver real de cada etapa não foi usado; o Approve foi feito por administrador via `ProcessWorkitemRequest`. A prova com o diretor financeiro real fica para QA e homologação.
- A UI (mensagem na tela do Lightning) não foi aberta; a mensagem foi provada pela API.

## Regressão (aprovação de ECT)
Fluxo de aprovação submetido, aprovado e rejeitado ponta a ponta pelo approval process ativo (`Qualificacao_v2_3` não foi tocado): submissão vai a `Pendente - Diretor financeiro`, aprovação com campos vai a `Pendente - Diretor comercial`, rejeição vai a `Rejeitado`. Nada da Oportunidade foi tocado pelo pacote (sem Apex, sem outros objetos).

## Análise estática
Sem classe Apex. Resultado do Code Analyzer (engine `flow`) do plano de build: 0 violações. Não repeti.

## O que pode ter saído da org
Nada externo. A cadeia do objeto inclui o Flow `SLA_2` (email alerts agendados, 13 caminhos) e o approval process (e-mails de aprovação aos aprovadores fixos, na dev). Na aprovação que seguiu (T6) e nas submissões, e-mails de aprovação/alerta podem ter sido enfileirados para usuários da sandbox. Nenhum registro de integração, pedido ou cotação criado. As ECT e os workitems foram apagados com o registro.

## Pendência de limpeza
- Flow de spike `ZZ_Spike_S1_ECT` (v1 Obsolete, v2 Draft) ainda existe na dev, inerte. A exclusão falhou no build; precisa ser removida **pela UI de Setup, por uma pessoa**. Não foi usado como prova. Importante: classe/flow pendente pode atrapalhar validação de PR se alguém tentar deploy destrutivo.
- Flow `ECT_AfterSave_ValidaAprovacaoDiretorFinanceiro` v1 ficou ativo na dev (decisão desta verificação).

## Divergências do build confirmadas
- Nome da regra: `ECT_Campos_Diretor_Fin_Obrigatorios` (limite de 40 caracteres). Atualizar `03-design.md` e o roteiro de QA.
