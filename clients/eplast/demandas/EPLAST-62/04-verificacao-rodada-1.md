**Verificação:** reprovada
**Org de teste:** `sbx-eplast-dev` (sandbox de dev, conferida por `sf org list`; Org Id 00DHa000006vfMLMAY)

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1), reverificação de 10/12

**Org confirmada:** `sf org list` mostra uma só org conectada, `sbx-eplast-dev`. Todos os comandos usaram `--target-org sbx-eplast-dev`.

## Resultado em uma frase

Com a permissão atribuída (autorizada no gate de 10/12), a fixture rodou inteira, mas o CPQ **não consegue ler a cotação com as regras `IBSCBS 02` e `IBSCBS 03` ativas**: `SBQQ.FormulaFieldUtils.FormulaMappingException`. O motor de cálculo não chega a rodar, então o critério principal (cálculo de ICMS, IBS e CBS) falha por construção. Os outros critérios de cálculo não puderam ser exercitados depois disso (ver FALHA 1 e a nota de ambiente).

## Mudanças no usuário de execução e na configuração (feitas e desfeitas)

Usuário `005bJ00000piKAaQAM` (perfil Administrador do sistema, ativo).

| O quê | Antes | Durante | Depois (conferido) |
|---|---|---|---|
| `PermissionSetAssignment` de `PS_Comercial_ImpostosCotacao` | não atribuído (só `PS_Comercial_ScorePrioridade` e `PS_Comercial_SinaisComerciais`) | atribuído (`0Pa…EwtC9KAJ`) | removido; só os dois de antes |
| `ProtheusSellerId__c` | vazio | `TESTE62` | vazio (query devolve null) |
| 7 regras `IBSCBS%`, `SBQQ__Active__c` | 7 ativas | desativadas e reativadas várias vezes (diagnóstico da FALHA 1) | 7 ativas (`COUNT` = 7) |

Mudança de configuração que **ficou**, por decisão do gate (design, 10/12): par ES x ES de `ICMSRate__c` (`a3XHa000000TyeTMAS`): `IsBenefit__c` de `false` para `true` e `BenefitDescription__c` de vazio para "Beneficio ES (teste EPLAST-62)". Não é dado de teste criado por mim: é o registro de configuração da demanda, preenchido para o C5. Em QAS e produção o consultor preenche com o valor do fiscal.

Perfil, papel e outros permission sets: intocados. Nada foi feito na QAS.

## Falha

### FALHA 1 (crítica) — as regras `IBSCBS 02` e `IBSCBS 03` impedem o CPQ de ler a cotação (calculadora avançada recusa a fórmula `BranchState__c`)
**Origem:** construção

**Como reproduzir (dev):**
1. Com os dados da fixture (`fixtures/cotacao-cpq-ibscbs.apex`, 14 cotações, 172 linhas), Apex anônimo:
   `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', <Id de uma cotação TESTE EPLAST-62>)`. É a leitura do modelo de cotação que o CPQ faz antes de calcular.
2. Com as 7 regras ativas: falha com
   `SBQQ.FormulaFieldUtils.FormulaMappingException: o campo SBQQ__Quote__c.BranchState__c não pode fazer referência direta ao relacionamento Branch__r no objeto Opportunity` (mensagem remete a "Escrevendo fórmulas compatíveis com a calculadora avançada").
3. Com as 7 regras desativadas: a leitura funciona (`LEN=8094`).
4. Bisseção, uma regra ativa por vez (as outras desativadas): regras 01, 04, 05, 06 e 07 leem sem erro; **regra 02 e regra 03 falham** com a mesma exceção.

**Obtido:** o CPQ não monta o modelo da cotação; qualquer cálculo ou abertura do editor de linhas passa pelo mesmo leitor, então, com as regras ativas, a cotação não calcula e nenhum campo de IBS, CBS ou ICMS é gravado.
**Esperado:** a cotação lê e calcula, e as regras gravam ICMS, base, CBS e IBS nas linhas (C1 a C8, C13, C14).
**Causa provável:** `SBQQ__Quote__c.BranchState__c` é uma fórmula existente (criada em 22/07/2024, não alterada pela demanda): `TEXT(SBQQ__Opportunity2__r.Branch__r.Address__StateCode__s)`, que cruza dois relacionamentos (cotação, oportunidade, filial). A regra 02 usa `BranchState__c` na consulta de `ICMSRate__c`, e a regra 03 usa `IsInterstateSale__c` (campo novo, fórmula que lê `BranchState__c`). O CPQ mapeia os campos fórmula usados em regras de preço e não aceita esse tipo de referência. Caminho para o arquiteto/builder: trazer a UF da filial para um campo comum da cotação (preenchido por quem já grava a cotação, sem Flow novo, ou por campo fórmula de um salto só), ou outro desenho do cruzamento; as regras 02 e 03 deixam de depender de fórmula de dois saltos. Observação: o design (seção 5) cita `BranchState__c` como "fórmula" e a análise de risco R2 só olhou ROUND e BLANKVALUE, não o limite de fórmula da calculadora.

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| F0 | Fixture roda inteira com a permissão (pré-condição) | `sf apex run -f fixtures/cotacao-cpq-ibscbs.apex` depois da atribuição | cria dados incluindo `GoodsOrigin__c` | `FIXTURE_62_OK filiais=3 contas=8 produtos=12 cotacoes=14 linhas=172` | passou |
| C1 a C5, C13 (1 a 5, 13 do plano) | ICMS interno, ES 7%, interestadual, aritmética 88,00/0,79/0,09 | Leitura do modelo da cotação (passo prévio do cálculo) | cálculo grava ICMS, base, CBS, IBS | leitura falha com `FormulaMappingException` (FALHA 1) | falhou |
| C2/C3/C4 e cenários 6, 7 (origens 1, 2, 3, 8 com 4%; 6 e 7 pela tabela) | 4% só para as origens da lista | idem | alíquota por linha | não chegou ao cálculo; regra 03 é uma das duas que quebram a leitura | falhou (mesma causa) |
| C6 / cenário 8 | Dado faltando: valores nulos, aviso, total nulo | idem | `TaxWarning*` preenchido, valores nulos | não calculou | não executado (depende da FALHA 1) |
| C7, C8 | Nota de 2026 / ausente em 2027 | idem | `TaxInformativeNote__c` | não calculou | não executado (depende da FALHA 1) |
| C9 / cenário 11, C14 | Troca de alíquota por vigência; totais somam | idem | totais e vigência | não calculou | não executado (depende da FALHA 1) |
| Cenário 9 e 15, C10 (IPI, `Opportunity.Amount`) | Total atual igual com regras ativas e inativas | só a parte "inativas" lê; ativas não leem | iguais | sem comparação possível | não executado (depende da FALHA 1) |
| R1 | Mesma cadeia de automações (debug log) | Não rodado: cotação não calcula com as regras ativas | mesma cadeia | sem evidência | não executado (depende da FALHA 1) |
| R2 | 150 linhas, CPU abaixo de 7.000 ms | Cotação de 150 linhas criada pela fixture; cálculo não roda | CPU e SOQL medidos | sem medida | não executado (depende da FALHA 1) |
| Config 1 a 6 | Pontos de configuração do CPQ (vazio, "limpar", operador de vigência, ROUND/BLANKVALUE, fórmula cruzada de `GoodsOrigin__c`, usuário que calcula) | Bisseção por regra | avaliação como projetada | as regras 01, 04, 05, 06 e 07 leem; 02 e 03 não; avaliação das fórmulas não exercitada | não executado (parcial; ver FALHA 1) |
| C11 (estrutural) | Permission sets: comercial só lê as tabelas; fiscal edita | `ObjectPermissions` dos 3 permission sets em `ICMSRate__c` e `IBSCBSRate__c` | comercial Read; fiscal Create/Edit/Read | `PS_Comercial_ImpostosCotacao`: read true, create/edit false nos dois; `PS_Fiscal_TabelaImpostos`: tudo true nos dois | passou |
| C11 (negativo real) | Usuário sem permissão de edição é recusado | Não exercitado: o usuário da esteira e o de teste são administradores, e a PR-4 (não administrador, perfil comercial) não existe na dev | recusa na edição | sem evidência | não executado (ambiente: PR-4) |
| C12 | Origem fora de 0 a 8 recusada | `PATCH /sobjects/Product2/ProtheusId__c/TESTE62-OVAZIO` com `GoodsOrigin__c`="9" | erro, nada gravado | `INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST ... 9`; origem continuou vazia | passou |
| R3 | Integração de produto continua gravando, com e sem a origem | `PATCH` com `GoodsOrigin__c`="5" e depois só `Description` | grava; sem o campo, não apaga a origem | gravou "5"; o `PATCH` sem origem gravou a descrição e manteve "5" | passou |
| Cenário 14 / C10 (pedido) | `OrderAdapter` não lê campo novo; nenhum componente de pedido mudou | `grep -rn "GoodsOrigin\|ICMSRate\|IBSRate\|CBSRate" force-app/main/default/classes`; `git diff --stat main...HEAD -- force-app` filtrando classes, triggers e flows | nenhuma referência, nenhuma classe, trigger ou Flow alterado | 0 referências; 0 arquivos de classe, trigger ou Flow no diff | passou |
| Estrutural (E1 a E4 da rodada de 09/12) | Tabelas e regras carregadas | já provados em 09/12; reconferido o estado das regras | 7 regras ativas | 7 ativas, After Calculate, ordem 10 a 70 | passou |

## Nota sobre o que o ambiente impede (não é a causa do reprovo)

- O Apex que chama `SBQQ.ServiceRouter.load` com callback exige uma classe própria que implemente `SBQQ.CalculateCallback`. Tentei criá-la por Tooling API na dev (classe auxiliar minha, não do build) e a compilação recusa por classes do pacote CPQ marcadas como inválidas ("Dependent class is invalid ... Field is not writeable: PermissionSet.HasActivationRequired"). A classe não foi criada. Disso decorre que, **mesmo depois de corrigir a FALHA 1**, o cálculo só pode ser exercitado pelo editor de linhas do CPQ na tela (navegador) ou por recálculo em segundo plano, que nesta sessão não estão disponíveis. A reverificação deve ter o roteiro de tela como complemento; a leitura do modelo (`QuoteReader`), que é o que falhou, é provável pelo Apex anônimo e continua sendo o teste de entrada. Origem desse limite: ambiente (pacote CPQ da dev).
- Não corrigi nem alterei nenhum componente do build.

## Regressão

Objeto novo e metadata aditiva; o que existe e foi tocado: `Protheus` (permission set), layouts da cotação e do produto, field set `SBQQ__LineEditor`, 6 picklists do CPQ.
- `Protheus` permission set: o diff contra `main` traz só o bloco novo (`Product2.GoodsOrigin__c`, leitura e edição). Nada removido. A EPLAST-37 (aguardando_homologacao) também mexe nesse permission set: não houve conflito no diff desta branch, e não alterei o componente. A conferência dos blocos da EPLAST-37 fica para o merge.
- Classes, triggers e Flows: nenhum alterado (diff vazio), então não rodei testes Apex vizinhos: não há classe da demanda nem mudança em `AccountTrigger`, `OpportunityTrigger` ou Flows de cotação.
- Gravação de `Product2` pela API (R3): funciona como antes (com e sem a origem).
- Não retestado e deveria: o comportamento do CPQ nas cotações **existentes** da Eplast, que passam pelo mesmo leitor. Com as regras 02 e 03 ativas o leitor falha na cotação sintética; se o mesmo ocorre nas cotações reais, o impacto é no editor de linhas de toda cotação (por isso a FALHA 1 é crítica). Não li cotação real (guardrail #2); confirme só com cotação de teste do QA.
- A QAS não foi tocada.

## Premissas assumidas usadas

- PA-2 (arredondamento por linha, 2 casas): não chegou a ser exercitada (cálculo não roda). P-B1 respondida pelo Luiz (2 casas) coerente com a premissa.
- PIS e COFINS de 2026 carregados (0,65 e 3,00) como valores de **teste**, do build; vigência 01/12 a 31/12/2026. Usados sem alteração; não são validação fiscal.
- PA-12 (sem escrita em Account ou Opportunity): confirmada pela fixture, que criou contas e oportunidades só com o desvio `TriggerUtility.bypassTrigger` e nenhum Flow ou trigger de cotação alterado.

## O que pode ter saído da org

Nada. Conta criada com `TriggerUtility.bypassTrigger = true` (sem envio ao Protheus nem consulta à BrasilAPI); nenhum Flow ou Apex da demanda chama sistema externo; nenhum e-mail enviado de propósito. O `PATCH` de `Product2` foi pela API REST da própria org (produto sintético).

## Análise estática

Não se aplica: a demanda não cria classe, trigger, Flow nem LWC.

## Dado de teste e limpeza

Criados pela fixture: 3 filiais, 1 condição de pagamento, 8 contas, 3 oportunidades, 12 produtos `TESTE62-*` com entradas de catálogo, 14 cotações e 172 linhas. Removidos por `fixtures/cotacao-cpq-ibscbs-limpar.apex` (`FIXTURE_62_LIMPA`); conferido por `COUNT(Id)`: 0 contas e 0 produtos `TESTE EPLAST-62%`, e 0 filiais, oportunidades, cotações e condições de pagamento com o mesmo prefixo. O que ficou na dev: o que o build deixou (80 registros de `ICMSRate__c`, 1 de `IBSCBSRate__c`, 7 regras ativas, a regra e o modelo sintéticos do build) e o par ES x ES com o benefício marcado (acima).
