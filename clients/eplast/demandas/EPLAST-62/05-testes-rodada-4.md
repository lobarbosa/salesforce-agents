**Veredito:** reprovado
**Org de teste:** `sbx-eplast-qa`

# EPLAST-62 · Testes na sandbox de QA (IBS e CBS nas cotações do CPQ, fase 1), rodada 4

`sf org list` mostrou só `sbx-eplast-qa` (Org Id 00DHa000006vZtmMAE, QAS da Eplast, Partial Copy), conectada com o usuário da esteira `005bJ00000piKAaQAM`. O usuário de teste da conta Konecta (`005bJ00000hBJmYQAW`) continua inativo (conferido na rodada 3). Cuidado com a EPLAST-37 (aguardando homologação, mesmo `Protheus.permissionset`): não alterei permission set de ninguém.

## Resumo

As pré-condições da decisão de 10/12 foram cumpridas pelo consultor: as regras novas estão na QAS. Pela primeira vez o cálculo pela tela concluiu sem erro (a falha da regra 06 da rodada 2 acabou). Mas **o cálculo não acha nenhuma alíquota**: a linha de teste SP para RJ voltou sem ICMS, sem CBS e sem IBS, com o aviso de dado faltando, embora as tabelas tenham o par SP-RJ e a vigência de hoje. Causa provável: o sentido das condições de vigência nas consultas das regras `IBSCBS 02` e `IBSCBS 04`. É defeito de construção.

## Pré-condições conferidas na abertura (decisão de 10/12)

| Conferência | Consulta | Obtido | Status |
|---|---|---|---|
| Condição 5 das regras 05 e 06 usa `PISCOFINSBase__c` | `SBQQ__PriceCondition__c`, índice 5 | `IBSCBS 05` = `SEM_ICMS`; `IBSCBS 06` = `COM_ICMS` | passou |
| `IBSCBS 06` inativa | `SBQQ__PriceRule__c.SBQQ__Active__c` | 06 = false; as outras 6 = true (7 regras `IBSCBS`) | passou |
| PIS e COFINS 0 no registro de 2026 | `IBSCBSRate__c` | 1 registro, vigência 01/12 a 31/12/2026, `PISRate__c` 0, `COFINSRate__c` 0, `PISCOFINSBase__c` `SEM_ICMS`, CBS 0,9, IBS estadual 0,1, municipal 0 | passou |
| Tabela de ICMS | `ICMSRate__c` | 80 registros; SP-RJ = 12 e SP-SP = 18, vigência 01/12/2026 a 31/12/2099 | passou |

## Falhas

### FALHA 1 (crítica) — o cálculo não encontra ICMS nem alíquotas de IBS e CBS: a cotação sempre cai no aviso de dado faltando
**Origem:** construção

Reproduzir: (1) cotação de teste Q-09461 (filial SP, cliente RJ, 1 linha `TESTE62-O0`, origem 0, preço de lista 100,00, quantidade 1, criada em 10/12/2026); (2) editor de linhas do CPQ, Calculate e Save (captura `evidencias/01-c2-q-09461-sp-para-rj-depois-de-calculat.jpg`, tirada com a tela ainda salvando); (3) consulta dos campos da linha e da cotação.

Obtido: o salvamento concluiu sem erro (`SBQQ__Uncalculated__c` = false, `SBQQ__LastCalculatedOn__c` preenchido). Na linha: `GoodsOrigin__c` = 0, mas `ICMSRate__c`, `NetPriceExICMS__c`, `IBSCBSBase__c`, `CBSRate__c`, `CBSAmount__c`, `IBSStateAmount__c`, `IBSMunicipalAmount__c`, `PISCOFINSBase__c` todos vazios e `TaxWarning__c` = "IBS e CBS não calculados: falta origem do produto, UF de cobrança do cliente ou alíquota cadastrada para a UF e a data." Na cotação: `OriginState__c` = SP, `DestinationState__c` = RJ, `IsInterstateSale__c` = true, `TaxReferenceDate__c` = 2026-12-10 (todos corretos) e `TaxWarningMessage__c` = "1 linha(s) sem cálculo de IBS e CBS: confira a origem do produto, a UF de cobrança do cliente e as tabelas de alíquotas."

Esperado (C2, C13): ICMS 12 do par SP-RJ, base 88,00, CBS 0,79, IBS estadual 0,09, IBS municipal 0,00, sem aviso de dado faltando (exceto o aviso informativo de 2026).

Causa provável (não confirmada: o QA não altera regra de preço): as consultas de vigência de `IBSCBS 02` e `IBSCBS 04` estão com o operador no sentido contrário ao que o CPQ avalia. Hoje: `TaxReferenceDate__c` "less or equals" `StartDate__c` e "greater or equals" `EndDate__c` (em `carga/cpq-config.apex`, lista `queries`). Se o CPQ avalia "campo testado, operador, campo da tabela", a data de 10/12 teria de ser menor ou igual ao início (01/12) e maior ou igual ao fim (31/12/2026 ou 31/12/2099): nenhuma linha passa, e as duas buscas (ICMS e IBS/CBS) voltam vazias, como observado. O projeto já listava "operador de vigência" entre os pontos de configuração não provados (`04-verificacao.md`, Config 1 a 6). Correção a avaliar pelo builder: inverter os operadores (data testada maior ou igual ao início e menor ou igual ao fim), ou o equivalente que o CPQ aceite, e provar o cálculo por tela na dev antes de devolver. Como a QAS precisa das regras recarregadas, o builder deve dizer na entrega o passo para o consultor (apagar as 7 regras `IBSCBS 0%` e rodar `carga/cpq-config.apex`).

## Retestagem das falhas da rodada 3

| Falha (rodada 3) | Situação |
|---|---|
| FALHA 1: regras da QAS não recarregadas (ambiente) | **Corrigida.** Regras novas, 06 inativa e PIS e COFINS 0 conferidos acima. |
| FALHA 2: C11, sem usuário comercial ativo | **Persiste**, ambiente (FALHA 2). |
| FALHA 3: C8, sem alíquota de 2027 | **Persiste**, não exercitado (FALHA 3). |

### FALHA 2 (média) — C11, usuário comercial sem permissão de edição das tabelas: não executado
**Origem:** ambiente

`005bJ00000hBJmYQAW` segue inativo, e a QAS não tem outro usuário comercial ativo indicado e sem `PS_Fiscal_TabelaImpostos`. Quem resolve: o consultor, indicando um usuário comercial ativo para o teste. Fica a prova estrutural da verificação.

### FALHA 3 (média) — C8, cotação de 2027: não exercitado
**Origem:** não exercitado

`IBSCBSRate__c` só tem a vigência de 2026, e o cálculo ainda não funciona (FALHA 1). Destrava: corrigida a FALHA 1, o fiscal cadastra a vigência de 2027 (ou o teste usa cotação fora da vigência para provar o aviso).

## Casos

| Caso | Passos | Esperado | Obtido | Status |
|---|---|---|---|---|
| D0 Pacote na org | Rodada 3 conferiu campos; esta rodada: campos da linha e da cotação gravados e lidos por consulta, 7 regras e 2 tabelas presentes | componentes existem | existem | passou |
| Pré-condições | ver tabela acima | regras novas, 06 inativa, PIS e COFINS 0 | confere | passou |
| C2 SP para RJ nacional (e C13 aritmética 88,00 / 0,79 / 0,09) | Q-09461, Calculate e Save, consulta da linha | ICMS 12, base 88,00, CBS 0,79, IBS 0,09 | campos vazios + aviso de dado faltando | **falhou** (FALHA 1) |
| C1, C3, C4, C5, C7, C14 | dependem do cálculo; a falha é na busca da tabela e atinge todas as linhas com UF e origem válidos | ver `01-analise.md` | não executados individualmente: o mesmo erro de busca vale para toda cotação, e uma só prova o defeito | não executado (consequência da FALHA 1) |
| C6 dado faltando (parcial) | a cotação de teste mostra o aviso e deixa IBS e CBS vazios, não zero | vazio, nunca zero, com aviso | vazio, com aviso e `TotalWithIBSCBS__c` não calculado | comportamento do aviso conferido, mas misturado com a FALHA 1; não conta como aprovado |
| C8, C11 | ver FALHAS 3 e 2 | | | não executado |
| C9, C10 | dependem do cálculo | | | não executado |
| C12 origem 9 recusada | prova da rodada 1: `bad value for restricted picklist field: 9`; mesmo pacote | recusa | passou na rodada 1 | passou (rodada anterior) |
| Regressão EPLAST-37 (`Protheus`) | nada atribuído nem alterado nesta rodada; deploy desta rodada lista o `Protheus.permissionset` (bloco aditivo `GoodsOrigin__c`, verificado antes) | sem remoção | sem alteração nova | passou (estrutural) |

## Mudanças no usuário de execução e desfeitas

- `ProtheusSellerId__c` do `005bJ00000piKAaQAM`: era vazio; pus `TESTE62` para a validation `CheckAccountOwnerHasProtheusSellerId` deixar criar as contas de teste; devolvi para vazio (conferido `null`).
- Permission sets (`PS_Comercial_ImpostosCotacao`, `SteelBrickCPQUser`) já estavam atribuídos por pessoa; não atribuí nem retirei nada. Perfil, papel e outros usuários intocados.

## O que pode ter saído da org

Fixture `fixtures/cotacao-cpq-ibscbs.apex` (cópia com `LINHAS_R2 = 0` e duplicidade permitida nas contas e oportunidades de teste, porque a regra de duplicidade da QAS barrou a inserção): 3 filiais, 1 condição de pagamento, 8 contas, 3 oportunidades, 12 produtos e 13 cotações `TESTE EPLAST-62`, com contas pelo desvio `TriggerUtility.bypassTrigger` (sem fila para o Protheus). Sem e-mail, sem callout. Apagado pelo `cotacao-cpq-ibscbs-limpar.apex`: contagem 0 para conta, cotação, produto e filial de teste. Só a Q-09461 foi calculada pela tela.

## Evidências

`evidencias/01-c2-q-09461-sp-para-rj-depois-de-calculat.jpg`: editor de linhas da Q-09461 no momento do salvamento (a captura mostra o carregamento; o resultado está nas consultas acima). Uma segunda captura, da página da cotação, saiu em branco e foi descartada.

## Para a próxima rodada

Há falha de construção (FALHA 1): a demanda volta ao builder para corrigir as consultas de vigência das regras `IBSCBS 02` e `IBSCBS 04`, provar o cálculo por tela na dev e informar a recarga na QAS. As falhas 2 e 3 não dependem do builder.
