**Resultado do build:** concluído

# SOMOSAGILITY-31 — Plano de build

- **Branch:** `feature/SOMOSAGILITY-31`
- **Org:** `sbx-somos-agility-dev` (confirmada com `sf org list`). QA e produção não tocadas.
- **Decisão:** configuração nativa, opção (a) do design (alterar tipo; P1 aceita no gate de design). Sem Flow, Apex, versão nova nem ativação.

## Componentes alterados (9 CustomField de `Propostas_de_Solucao__c`)

Partiu-se do retrieve da dev (idêntico ao repo). Mudanças: `type` TextArea para LongTextArea, `length` 32768, `visibleLines` 5. Label, required (false) e flags de tracking (false) preservados.

| Campo | Critério atendido |
|---|---|
| `Cotacao__c`, `Cotacao_2__c`, `Cotacao_3__c` | CA-01, CA-03 a CA-05 |
| `Proposta_Acabada__c`, `Proposta_Acabada_2__c`, `Proposta_Acabada_3__c` | CA-01, CA-03 |
| `Informa_es_T_cnicas_Complementares__c`, `_2__c`, `_3__c` | CA-01, CA-04 |

CA-06 a CA-09: o pacote não leva layout, perfil, permission set nem report type (só os 9 `.field-meta.xml`), logo FLS e layouts ficam como estavam.

**Desvio mínimo do pedido:** 7 dos 9 campos não tinham `description` (só `Cotacao__c` e `Proposta_Acabada__c` tinham). Como metadata sem descrição não passa no code review, acrescentei `description` nesses 7. As 2 existentes foram preservadas.

## Deploy e conferência na dev

- `--dry-run` sem erro; deploy real `0AfHa00000ERb1qKAD`: Succeeded, 9 componentes.
- `FieldDefinition` (9 campos): `DataType` = Área de texto longo(32768), `Length` 32768.

## Massa sintética na dev (PR-1, criada antes do deploy)

Anônimo Apex na dev: 1 Account, 1 Contact, 1 Opportunity (`Or_amentista__c` = o Contact, `Conversao_de_Lead__c` = "Não") e 1 PSL (`Oportunidade__c` = a Opportunity) com `Cotacao__c` de 255 caracteres, confirmado `len=255` antes do deploy. Prefixo `TESTE SOMOSAGILITY-31`. Account e Contact exigiram `Phone` por validation rule. Os registros ficam na dev para o verificador (CA-02 a CA-05, lote de 200) e devem ser apagados por ele ao fim, conferido por contagem. Nenhum dado real.

## Versões e ativação

Nada a ativar ou desativar: nenhum Flow, agente ou classe alterado; nenhuma automação substituída.

## Rollback

Reimplantar o XML antigo (TextArea 255) só é seguro enquanto não houver valor acima de 255; depois disso trunca (design, seção 9).

## Pendências fora do build (donos no design)

P2, P3, P9 e PR-2 a PR-4 (QA e consultor); não bloqueiam este build.
