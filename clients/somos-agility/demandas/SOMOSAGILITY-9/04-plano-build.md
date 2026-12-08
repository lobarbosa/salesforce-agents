**Resultado do build:** concluído

# SOMOSAGILITY-9 — Plano de build

- **Org de build:** `sbx-somos-agility-dev` (única org conectada, sandbox; confirmada com `sf org list`). QA e produção não foram tocadas.
- **Branch:** `feature/SOMOSAGILITY-9`. Projeto DX criado em `clients/somos-agility/` (`sfdx-project.json`, API 68.0), porque o cliente ainda não tinha.
- **Design seguido:** `03-design.md` seção 2 e 3. Aviso: `03-documento-tecnico.md` não existia no gate de design (gates.md registra "AUSENTE"); construí só pelo design.

## Pré-requisitos que o build não resolve (dono humano)
1. **Atribuir `PS_ECT_DiretorFinanceiro`** ao usuário que representa o diretor financeiro, em dev (teste), QA e produção. Atribuição é dado de usuário, não vai no pacote. Sem isso ninguém consegue preencher os dois campos. Dono: admin do cliente (produção), QA/verificador (dev e QA). Não atribuí nada na dev.
2. Decisões D1 a D5 do design (seção 10) seguem com o arquiteto/cliente; o build assumiu as respostas do design (D1 sim, D2 sim).
3. Correção de `ECT-000080` em produção: passo manual pós-deploy (design seção 6), fora do build.

## Spike S1 (risco R2): PASSOU
Feito na dev com um Flow descartável idêntico ao entregue, ativo só durante o teste, e registros sintéticos (sem dado real), via Apex anônimo na dev.
- Aprovar a etapa financeira com os dois campos vazios: o Flow after-save disparou na field update, o Custom Error apareceu ("Antes de aprovar, preencha ...") e a aprovação foi desfeita. Status continuou `Pendente - Diretor financeiro` e o workitem continuou pendente.
- Controle positivo com os dois campos preenchidos: aprovação seguiu e o status foi para `Pendente - Diretor comercial`.
- Limpeza: os 2 registros de teste foram excluídos (contagem do objeto voltou a 0). O Flow descartável `ZZ_Spike_S1_ECT` foi **desativado** (v1 Obsolete, v2 Draft) mas **não pôde ser excluído** (`insufficient access rights on cross-reference id` no deploy destrutivo). Fica inerte na dev; excluir pela UI de Setup. Não vai no PR.
- Não coberto pelo spike: ordem de execução com `SLA_2` (R3) e alerta de SLA agendado. Fica para a verificação/QA.

## Componentes criados (todos com descrição; deploy na dev: Succeeded)
| Tipo | API name | Observação |
|---|---|---|
| CustomPermission | `ECT_Diretor_Financeiro` | label "ECT - Diretor Financeiro" |
| PermissionSet | `PS_ECT_DiretorFinanceiro` | Read+Edit no objeto (sem View/Modify All, sem create/delete); FLS Read+Edit em `Responsavel_pelo_Custo__c` e `Ressalvas_do_Diretor_Financeiro__c`; custom permission acima |
| ValidationRule | `Excecao_Comercial_p_Atendimento_Tecnico__c.ECT_Campos_Diretor_Financeiro_Exclusivos` | ativa, fórmula do design com `$Permission` |
| ValidationRule | `Excecao_Comercial_p_Atendimento_Tecnico__c.ECT_Campos_Diretor_Fin_Obrigatorios` | ativa, fórmula do design |
| Flow | `ECT_AfterSave_ValidaAprovacaoDiretorFinanceiro` | record-triggered after-save Update, entrada por fórmula do design, um Custom Error, `triggerOrder=10`, sem DML/SOQL, **versão Draft** |

## Componentes alterados (desativados, não excluídos)
`Checa_Responsavel_pelo_Custo_se_Walmor`, `Checa_Ressalvas_se_Walmor`, `Checa_Ressalvas_se_Soto`, `Checa_Responsavel_pelo_Custo_se_Soto`, todas em `Excecao_Comercial_p_Atendimento_Tecnico__c`: `active=false`. Confirmado na dev por consulta Tooling.

## Divergências do design (para o gate de PR)
- A regra `ECT_Campos_Diretor_Financeiro_Obrigatorios` virou **`ECT_Campos_Diretor_Fin_Obrigatorios`**: o nome do design tem 42 caracteres e o limite de API name da validation rule é 40 (o deploy recusou). Fórmula e mensagem iguais ao design. Atualizar `03-design.md` e o roteiro de QA com o nome novo.
- `triggerOrder` fica no nível raiz do Flow (não no `start`); efeito igual ao do design.
- Descrição do permission set encurtada (limite de 255 caracteres).

## Versões e ativação
- Nenhum Flow ativo foi editado. `SLA_2` (ativo) não foi tocado. O Flow `ECT_AfterSave_ValidaAprovacaoDiretorFinanceiro` é novo: v1 em **Draft**, nenhuma versão ativa.
- **A ativar (passo separado):** `ECT_AfterSave_ValidaAprovacaoDiretorFinanceiro` v1. Sem ativá-lo, o bloqueio da aprovação não existe; só as validation rules estão valendo. O verificador na dev precisa ativá-lo para provar os critérios; o QA ativa na QA.
- **A desativar:** as 4 validation rules antigas já vão desativadas no pacote. Approval process `Qualificacao_v2_3` e `processOrder`: não tocados.
- Rollback: reativar as 4 regras antigas, desativar as 2 novas e o Flow; nada foi excluído.

## Impacto de permissão (quem vê/edita)
Perfis `Admin`, `Administração` e o PS `DiretorComercial` deixam de alterar os dois campos sem o novo PS (D2). Nenhum perfil nem FLS existente foi alterado. Layout: nenhum campo novo, nada a marcar.

## Critérios de aceite do design x componente
- Preencher durante a etapa, sem mensagem com nome de pessoa: PS + custom permission + `..._Exclusivos` (regras antigas desativadas).
- Aprovar com campo vazio bloqueado, status mantido, sem SLA agendado: Flow (prova do bloqueio no S1; SLA a verificar).
- Aprovar com campos preenchidos segue: coberto no controle positivo do S1.
- Rejeitar sem exigir campos: a entrada do Flow só cobre `Pendente - Diretor financeiro` para `Pendente - Diretor comercial`; não testado no build.
- Sem permissão não altera: `..._Exclusivos`. Não testado no build.
- Outros approval processes inalterados: pacote não os contém.

## Análise estática
Code Analyzer, engine `flow`, sobre `force-app/main/default/flows`: 0 violações. Não há Apex.
