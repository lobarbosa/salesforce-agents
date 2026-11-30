**Veredito:** aprovado
**Org de teste:** `sbx-somos-agility-qa`

# SOMOSAGILITY-31 — Testes na sandbox de QA

Org confirmada com `sf org list`: `sbx-somos-agility-qa` (Sandbox, Connected). Todos os comandos com `--target-org sbx-somos-agility-qa`. Produção não tocada. `05-deploy-qa.md` encontrado: deploy `0AfHa00000ERgmIKAT` (Succeeded), commit `6871001b`, 9 campos de `Propostas_de_Solucao__c`. A demanda não tem Flow, agente nem modelo de prompt: nenhuma ativação necessária. Não há automação agendada.

Nota do preflight ("sem componentes no repositório") está defasada: o build existe e foi implantado na QA.

Falhas: nenhuma.

## Resultado por caso

| Caso | Critério | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| T-01 | CA-01 / componentes existem | `sf data query --use-tooling-api` em `FieldDefinition` dos 9 campos | 9 campos, Área de texto longo(32768) | 9 de 9 existem, `Área de texto longo(32768)`, Length 32768 | passou |
| T-02 | CA-02 | PSL de teste criada com `Cotacao__c` de 255 "A" (já no tipo longo); lida em outra execução | texto de 255 caracteres idêntico | `len=255 eq=true` | passou, ver nota 1 |
| T-03 | CA-03 | Apex anônimo grava 32.768 caracteres em `Proposta_Acabada_2__c`; leitura em outra execução | salva, `len=32768` | `ok=true`; `len=32768` | passou |
| T-04 | CA-04 (negativo) | Grava 32.769 caracteres em `Informa_es_T_cnicas_Complementares_3__c` com `Database.update(p,false)` | `STRING_TOO_LONG`, nada gravado | `STRING_TOO_LONG ... max length=32768`; leitura posterior `null` | passou |
| T-05 | CA-05 (borda) | Grava `Cotacao__c = null` | aceito como hoje | `ok=true` | passou |
| T-06 | CA-06 | `COUNT` de `FieldPermissions` por campo na QA, contra o recon (63 / 66 / 63) | iguais | Cotacao: 63; Cotacao_2: 63; Proposta_Acabada: 66; Informações Técnicas: 63 (amostra de 4 campos) | passou |
| T-07 | CA-07 | Lista de componentes de `05-deploy-qa.md` | só os 9 campos | só os 9 `.field-meta.xml` | passou |
| T-08 | CA-08 layouts | Não reexecutado na QA; verificado na dev (V-08, 10 de 10 iguais) e o deploy não incluiu layouts | layouts não alterados | deploy sem layout | passou por construção do pacote (sem retrieve na QA) |
| T-09 | CA-09 dependências | Deploy `0AfHa00000ERgmIKAT` Succeeded sem erro de dependência; gravações T-03 a T-05 passaram pelas 18 validation rules ativas e automações de `Propostas_de_Solucao__c` sem erro | deploy e gravação sem erro | Succeeded; gravações ok | passou |
| T-10 | CA-10 consumidor externo | Sem lista de consumidor (P3) | — | — | não executado: sem consumidor a testar |

Nota 1: na QA os campos já estavam no tipo longo antes do teste, então a preservação do valor de antes da conversão foi provada na dev (V-02 de `04-verificacao.md`). Aqui se prova que um texto de 255 caracteres é gravado e lido íntegro no campo longo.

## Dados de teste e o que pode ter saído da org

Criados na QA para o teste, com `TESTE SOMOSAGILITY-31` no nome: 1 Conta, 1 Contato (telefone sintético, necessário para a validação de telefone), 1 Oportunidade (exigiu `Conversao_de_Lead__c` e Orçamentista preenchido, por validation rule `PslSemOrcamentista`) e 1 Proposta de Solução. Todos apagados ao final (`SELECT COUNT()` de Conta com o nome de teste: 0). Nenhuma chamada externa, e-mail ou integração identificada; as automações da Oportunidade não foram inspecionadas além de não terem dado erro. Usuário de execução, permission sets e opções de usuário: nada alterado.

## Não executado

- T-10 (CA-10): depende de consumidor externo (template ou relatório) que a análise não listou.
- Teste por perfil (visualização do campo por perfil na tela): fica para o roteiro do cliente; não foi usado navegador.
