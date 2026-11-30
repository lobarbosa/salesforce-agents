**Verificação:** aprovada
**Org de teste:** `sbx-somos-agility-dev`

# SOMOSAGILITY-31 — Verificação (dev)

Org confirmada com `sf org list`: só `sbx-somos-agility-dev` conectada (Sandbox, Connected). Todos os comandos com `--target-org sbx-somos-agility-dev`. QA e produção não tocadas. Nenhum SOQL devolveu dado de negócio: só metadata, contagens e saídas `len`/`ok`. Usuário de execução, permission set e opções de usuário: nada alterado.

## Resultado por critério

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| V-01 | CA-01 | `sf data query --use-tooling-api` em `FieldDefinition` (Propostas_de_Solucao__c, 9 campos) | `Área de texto longo(32768)`, Length 32768 | 9 de 9: DataType `Área de texto longo(32768)`, Length 32768 | passou |
| V-02 | CA-02 | Apex anônimo lê `Cotacao__c` da PSL de teste (criada antes do deploy, 255 caracteres) | mesmo tamanho e texto | `len=255`; igualdade com `'A'.repeat(255)` = `true` (texto de 255 "A", confirmado por prefixo e sufixo) | passou |
| V-03 | CA-03 | Apex anônimo grava 32.768 caracteres em `Proposta_Acabada_2__c`; outra execução lê | salva e `len=32768` | `ok=true`; leitura `len=32768` | passou |
| V-04 | CA-04 (negativo) | Apex anônimo grava 32.769 caracteres em `Informa_es_T_cnicas_Complementares_3__c` com `Database.update(p,false)`; outra execução lê | `STRING_TOO_LONG`, nada gravado | `ok=false err=STRING_TOO_LONG`; campo continua nulo | passou |
| V-05 | CA-05 (borda) | Apex anônimo grava `Cotacao__c = null` na PSL de teste | aceito, como hoje | `ok=true` | passou |
| V-06 | CA-06 | `SELECT COUNT()` em `FieldPermissions` por campo, depois do deploy, contra o recon (`02-recon.md`, linha 75: 63 / 66 / 63) | iguais | `Cotacao`, `_2`, `_3`: 63; `Proposta_Acabada` e sufixos: 66; `Informa_es_T_cnicas...` e sufixos: 63 | passou (ver nota 2) |
| V-07 | CA-07 | `git show cf0bf343` e `git diff main...HEAD -- clients/somos-agility` | só os 9 `.field-meta.xml` no cliente | força-app: só os 9 campos; diff por campo: `type`, `length`, `visibleLines` e `description` (ver ponto 1) | passou (ver nota 3) |
| V-08 | CA-08 | Retrieve dos 10 layouts de `Propostas_de_Solucao__c` da dev para pasta temporária; comparação, por layout, da lista ordenada de entradas dos 9 campos com o repo | mesma presença e ordem | 10 de 10 iguais (0, 6, 3, 6, 6, 9 entradas nos layouts que os têm). Layouts diferem do repo em campos alheios (`PFP_*_Texto__c`): repo defasado, não vem do build | passou |
| V-09 | CA-09 | Deploy do builder sem erro (`0AfHa00000ERb1qKAD`, plano de build); contagens Tooling/`FlowDefinitionView` depois do deploy | 13 validation rules ativas, 6 Flows ativos (recon) | 13 regras ativas; 6 Flows ativos | passou |
| V-10 | CA-10 | Não se prova na dev (design, seção 7) | — | P3/PR-4 sem lista de consumidor | não executado (ver "Fica sem prova") |
| V-11 | Regressão, heap/lote | 199 PSL inseridas na Opportunity de teste (transação própria, `inseridas=199`), depois update das 200 com `Cotacao__c` de 32.768 caracteres (outra transação) | sem erro de limite, flows e validation rules aceitam | `ok=200` de 200; consultas SOQL 6/100; CPU 3.527/10.000 ms; heap lido antes do commit 52.606 de 10.000.000 | passou |

## Pontos explícitos

1. **`description` acrescentada em 7 dos 9 campos.** O design (seção 1) mandava preservar `description` (existente só em `Cotacao__c` e `Proposta_Acabada__c`) e o critério CA-07 pede "nenhum campo fora dos nove". A descrição é atributo dos próprios 9 campos, não toca outro componente, tipo, FLS, layout nem regra; não contradiz nenhum CA (CA-01 a CA-10 não tratam de `description`). As duas descrições existentes foram preservadas (diff de `Cotacao__c` e `Cotacao_2__c` conferido). Aceitável, e registrado como desvio do design para o revisor do PR decidir se mantém; não é falha.
2. **CA-06:** a contagem "antes" é a do recon (63/66/63 para os 3 campos sem sufixo); para os campos `_2` e `_3` não havia contagem prévia, e eles seguem o mesmo valor dos sem sufixo. Não foi usado perfil sem permissão (PR-5 do design dispensa). A conferência de que quem não via continua sem ver fica para a homologação.
3. **CA-07, fora da pasta do cliente:** o commit `cf0bf343` também grava arquivos de esteira (`.claude/`, `scripts/`, `src/salesforce_agents/`, `CLAUDE.md`). `git diff main HEAD` nesses caminhos está vazio, ou seja, são idênticos à `main` atual (a branch estava atrás da `main`); o merge não altera nada ali. O revisor deve só estar ciente do ruído no diff. Dentro de `clients/somos-agility/force-app`, só os 9 campos.
4. V-02: o texto só foi comparado por tamanho e por igualdade com a sequência de 255 "A" (a regra de geração não está documentada no plano; prefixo e sufixo confirmados `A`).

## Regressão

Objeto existente, campos em uso. Retestados: preservação do valor (V-02); salvamento sem o campo (V-05); gravação em lote de 200 com os 6 Flows e as 13 regras ativos (V-11); FLS (V-06); layouts (V-08); contagem de regras e Flows (V-09). Testes Apex vizinhos: não rodados; o recon não aponta classe ou trigger lendo os 9 campos e o deploy foi só de metadata de campo (design, seção 3). Não retestado: Conga/SDocs, relatórios, list views e integração SnapERP (P3/PR-4, só o consultor tem a lista).

## Fica sem prova

- CA-10 e a conferência de consumidores externos (relatórios, list views, templates, SnapERP) com filtro nos 9 campos: depende da resposta P3 do consultor ou do "Onde é usado" na QA. Origem: não exercitado (não se prova na dev, conforme o plano de prova). Não bloqueia a aprovação do build; vai ao roteiro do cliente.
- P2 (tipo na QA) e comparação antes/depois do CA-02 na QA: fase de QA (PR-3).

## Dados de teste e limpeza

Massa do builder (1 Account, 1 Contact, 1 Opportunity, 1 PSL com `Cotacao__c` de 255 caracteres) reaproveitada, mais 199 PSL criadas por mim na mesma Opportunity (prefixo `TESTE SOMOSAGILITY-31`, todas filhas da Opportunity de teste). Apagado do filho para o pai: 200 PSL, 1 Opportunity, 1 Contact, 1 Account, sem erro. Contagens finais por nome `TESTE SOMOSAGILITY-31%`: PSL 0, Opportunity 0, Contact 0, Account 0. Nada ficou. Pasta temporária de retrieve dos layouts (`/tmp`) descartada, fora do repo.

## O que pode ter saído da org

Nada identificado: nenhuma chamada externa, e-mail ou integração disparada. Os 6 Flows são `RecordAfterSave` do objeto (recon) e os registros de teste não passam por trigger de integração no recon. Não verifiquei o histórico de execução dos Flows por objeto externo; se houver registro criado por Flow fora de `Propostas_de_Solucao__c`, o prefixo `TESTE` não o cobriria. Sem indício disso.

## Mudanças no usuário de execução

Nenhuma (sem atribuição de permission set, sem campo alterado, sem Marketing User).
