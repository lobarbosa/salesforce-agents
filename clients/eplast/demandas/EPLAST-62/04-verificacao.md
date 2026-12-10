**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (única org em `sf org list`, Org Id 00DHa000006vfMLMAY, conectada como `005bJ00000piKAaQAM`). Nada na QAS nem em produção.

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1), reverificação depois da correção da rodada 4 do QA

## Resultado

O que roda sem o motor do CPQ passou: estado da correção dos operadores de vigência, fórmulas de UF e de interestadual, roll-ups e totais, aviso, nota informativa, restrições (origem 9, vigência invertida), permissões (C11 estrutural) e a integração de produto. **O critério principal, o cálculo de ICMS, base, CBS e IBS pelas regras, não foi exercitado**, e portanto a correção do operador de vigência (falha 1 do QA, rodada 4) **continua sem prova**. Nenhum caso executado falhou. Origem do que ficou sem prova: **ambiente** (o cálculo do CPQ só roda pela tela, e a decisão de 10/12 do gate de design manda o QA prová-lo pela tela na QAS). Pelo gate de design isso vai ao gate de build como inconclusiva, não como defeito.

## Estado do usuário de execução (nada alterado por mim)

Usuário `005bJ00000piKAaQAM`. Permission sets antes e depois, iguais: `PS_Comercial_ScorePrioridade`, `PS_Comercial_SinaisComerciais`, `PS_Comercial_ImpostosCotacao`, `SalesforceCPQUserAccess`, `SteelBrickCPQCustomerUser`, `SteelBrickCPQUser`. Licença de permission set `SalesforceCPQ_CPQStandardPerm` atribuída. Pacote `SBQQ`: licença ilimitada (`AllowedLicenses` -1, `Status` Free), sem `UserPackageLicense` para o usuário. Eu não atribuí nem removi nada; `ProtheusSellerId__c` não foi tocado. Escalar para `SteelBrickCPQAdmin` não foi feito: a decisão de 10/12 (espelhar o acesso, "nada além disso") não o autoriza nesta rodada.

## Tentativa de cálculo (por que ficou sem prova)

- Gravei uma linha da cotação Q-09568 (UPDATE sem mudar valor) para disparar o recálculo em segundo plano. O job `QueueableCalculatorService` falhou em seguida: `SBSecurityException`, "Você não tem permissão read para o campo Condições atendidas no objeto Regra de preço". É o mesmo erro das rodadas anteriores, na regra de preço standard e com as regras da demanda fora do caminho. As permissions `SteelBrickCPQUser` e `SteelBrickCPQCustomerUser` têm leitura desse campo (`FieldPermissions`), e mesmo assim o CPQ recusa: causa do lado do pacote ou do usuário, não da construção.
- Apex com `SBQQ.CalculateCallback`: a classe auxiliar não compila na dev (classes do pacote inválidas), registrado na rodada 1. O leitor `QuoteReader` já foi provado na rodada anterior com as 7 regras ativas (falha de `BranchState__c` corrigida).
- Plano B do builder (testar a data por fórmula, campo de data comum): é alteração de regra, que o verificador não faz.

## Retestagem das falhas anteriores

| Falha | Situação |
|---|---|
| Verificação 1, FALHA 1 (`FormulaMappingException` em `BranchState__c`) | **Corrigida** (rodada anterior, `OriginState__c`). Reconferido: `OriginState__c` e `DestinationState__c` corretos nas 14 cotações. |
| QA rodada 4, FALHA 1 (busca de vigência vazia, operador) | **Sem prova**: o operador está invertido na dev (caso V1), mas o cálculo não roda aqui. Quem prova é o QA pela tela, depois de a QAS receber as regras novas. |
| QA rodada 4, FALHA 2 (C11, sem usuário comercial) | **Persiste**, ambiente. Fica a prova estrutural (caso V9). Quem resolve: o consultor indica usuário comercial ativo. |
| QA rodada 4, FALHA 3 (C8, 2027) | **Persiste**, não exercitado: depende do cálculo e da vigência de 2027. |

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| V1 Operador de vigência | Correção da falha 1 do QA | `SELECT SBQQ__PriceRule2__r.Name, SBQQ__LookupField__c, SBQQ__Operator__c, SBQQ__TestedField__c FROM SBQQ__LookupQuery__c WHERE SBQQ__PriceRule2__r.Name LIKE 'IBSCBS%'` | 4 operadores trocados nas regras 02 e 04 | 02 e 04: `StartDate__c` "greater or equals" `TaxReferenceDate__c`, `EndDate__c` "less or equals" `TaxReferenceDate__c` (lido como campo da tabela, operador, campo testado, igual ao script `carga/cpq-config.apex`). Sentido na avaliação do CPQ não provado | passou (estado); sentido: não executado |
| V2 Regras | Estrutura | Consulta às 7 regras `IBSCBS%` | 7 regras After Calculate, ordem 10 a 70 | 01 a 07, ordens 10 a 70, After Calculate, todas ativas; condições/ações: 01 0/15, 02 0/2, 03 6/2, 04 0/5, 05 5/5... (05 5/7, 06 5/7, 07 4/8) | passou |
| V3 Cálculo C1 a C5, C13 (ICMS, base, CBS, IBS) | C1, C2, C3, C4, C5, C13 | Disparo do recálculo (UPDATE de linha) e consulta ao job | Linhas com ICMS, base 88,00, CBS 0,79, IBS 0,09 no par SP-RJ | Job `Failed` (`SBSecurityException`); nenhum campo calculado | não executado (origem: ambiente) |
| V4 Roteamento de UF (C1, C2, C5) | Pré-condição do cálculo | Consulta às 14 cotações de teste | Origem, destino e interestadual corretos | SP/SP falso; GO/GO falso; ES/ES falso; SP/RJ, SP/BA, GO/SP, ES/SP verdadeiro; GO/AC e SP/MG verdadeiro; conta sem UF: destino vazio | passou |
| V5 Tabelas de alíquota (C5, C13) | Dado | Consulta a `ICMSRate__c` e `IBSCBSRate__c` | 80 pares, par ES x ES com benefício, SP-RJ 12, SP-BA 7, SP-SP 18, GO x SP 12 | 80 registros; SP-RJ 12, SP-BA 7, SP-SP 18, GO-GO 17, GO-SP 12, ES-ES 7 com benefício, ES-SP 12. `IBSCBSRate__c`: 1 registro (01/12 a 31/12/2026), CBS 0,9, IBS estadual 0,1, municipal 0, base `SEM_ICMS`, **mas PIS 0,65 e COFINS 3** | passou; observação abaixo |
| V6 Totais e roll-ups (C13, C14) | C13, C14 | Gravei na linha de Q-09571 base 88,00, CBS 0,79, IBS 0,09; em Q-09575 (4 linhas) CBS 1 e 3, IBS 2 e 4 | Totais somam as linhas; total com IBS e CBS = valor líquido + IBS + CBS | Q-09571: `TotalCBS__c` 0,79, `TotalIBS__c` 0,09, `TotalWithIBSCBS__c` 100,88, `SBQQ__NetAmount__c` 100. Q-09575: `TotalCBS__c` 4, `TotalIBS__c` 6. Valores gravados à mão, não calculados pelas regras: prova só os roll-ups e as fórmulas | passou (fórmula e roll-up) |
| V7 Dado faltando (C6) | C6 | Em Q-09575 preenchi `TaxWarning__c` em uma linha | `TaxWarningLines__c` 1, mensagem preenchida, `TotalWithIBSCBS__c` vazio, não zero | `TaxWarningLines__c` 1, mensagem "1 linha(s) sem cálculo de IBS e CBS: ...", `TotalWithIBSCBS__c` nulo | passou (fórmula e roll-up) |
| V8 Nota informativa (C7, C8) | C7 | Consulta `TaxInformativeNote__c` das 14 cotações (data 10/12/2026) | Nota em 2026 | "Em 2026 os valores de IBS e CBS são apenas informativos." nas 14. Ausência em 2027: fórmula `IF(TaxReferenceDate__c < DATE(2027,1,1), ...)` lida no metadata, sem data simulada | passou (C7); C8 não executado |
| V9 Permissão das tabelas (C11) estrutural | C11 | `ObjectPermissions` dos permission sets novos | Comercial só lê; Fiscal cria e edita | `PS_Comercial_ImpostosCotacao`: ICMSRate__c e IBSCBSRate__c leitura apenas; `PS_Fiscal_TabelaImpostos`: criar, ler, editar, sem exclusão. Teste com usuário comercial: não executado (PR-4) | passou (estrutural) |
| V10 Origem fora de 0 a 8 (C12, negativo) | C12 | `sf data update record` no produto `TESTE62-O0` com `GoodsOrigin__c=9` | Recusado | "valor incorreto para campo de lista de opções restrita: 9"; origem seguiu 0 | passou |
| V11 Integração de produto (R3) | R3 | Atualizei `GoodsOrigin__c` e outro campo do produto de teste, e voltei a 0 | Gravação normal com a automação de produto | 3 atualizações sem erro | passou |
| V12 Vigência invertida | Regra da tabela | Criação de `ICMSRate__c` com fim antes do início | Recusado | "O fim da vigência não pode ser antes do início." Nada gravado | passou |
| V13 Pedido ao Protheus igual (C10) | C10 | Busca no repositório de classes, triggers e Flows pelos campos novos | Nenhum componente existente lê os campos novos | Nenhuma referência em `force-app` (a classe `OrderAdapter` existe) | passou (leitura); prova de execução na QAS |
| V14 IPI, Amount, ordem de automações, preço alterado, CPU de 150 linhas, vigência A e B (cenários 6 a 11, 15, R1, R2) | C3, C4, C9, C10 | Dependem do cálculo | Ver seção 6 do design | Fixture presente (14 cotações, 172 linhas, Q-09581 com 150 linhas), cálculo indisponível | não executado (origem: ambiente) |

## Regressão

Objeto com vizinhos (`Product2`, cotação e linha do CPQ). Retestado: gravação de produto (V11), valor líquido da cotação inalterado ao somar os campos novos (V6: `SBQQ__NetAmount__c` 100 e 400 antes e depois) e ausência de leitura dos campos novos em pedido, Flow e Apex (V13). Não retestado, com o motivo: IPI com regras ativas e inativas e `Opportunity.Amount` (precisam do cálculo), testes Apex vizinhos (a demanda não toca classe nem trigger).

## Observações para quem decide

1. **Dev com PIS e COFINS antigos:** o registro de 2026 de `IBSCBSRate__c` na dev tem PIS 0,65 e COFINS 3, e as regras 05 e 06 estão ativas. Pela decisão de 10/12 o esperado é 0 e a regra 06 inativa. A QAS já está com 0. O script de carga é idempotente e não atualiza o registro que existe; a dev só serve ao QA se alguém alinhar. Como a regra 06 só dispara com base `COM_ICMS` e o registro está `SEM_ICMS`, não muda a conta que o QA confere na QAS. Não alterei: é configuração do builder.
2. **Cálculo na dev:** oito rodadas sem conseguir calcular por API. A prova do cálculo fica com o QA pela tela na QAS, como decidido em 10/12. O que o QA deve conferir primeiro é V1 na QAS (regras recarregadas, com a consulta nos operadores novos) e o resultado esperado SP-RJ 88,00 / 0,79 / 0,09, SP-SP 82,00 / 0,74 / 0,08, ES-ES 93,00 / 0,84 / 0,09, importado 96,00 / 0,86 / 0,10. Se a busca continuar vazia, a próxima hipótese do builder é testar a data por fórmula.

## O que pode ter saído da org

Nada: sem Flow de e-mail, sem integração chamada. A `AccountTrigger` não rodou (a fixture usa o desvio de trigger). O job de recálculo do CPQ falhou na dev (sem efeito externo).

## Limpeza e o que ficou

- Valores que gravei nas linhas de Q-09571 e Q-09575 e o aviso foram desfeitos (totais voltaram a 0 e `TaxWarningLines__c` 0). O produto `TESTE62-O0` voltou a origem 0.
- A fixture (8 contas `TESTE EPLAST-62*`, 14 cotações Q-09568 a Q-09581, 172 linhas, 12 produtos `TESTE62-*`) **ficou na dev** pela decisão do gate (cálculo não rodou; só `cotacao-cpq-ibscbs-limpar.apex` apaga, depois da prova pela tela).
- Nenhum job Apex agendado criado.
