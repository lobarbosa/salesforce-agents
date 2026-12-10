**Verificação:** inconclusiva
**Org de teste:** `sbx-eplast-dev` (alias da esteira; org conferida por `sf org list`, Org Id 00DHa000006vfMLMAY)

# EPLAST-62 · Verificação do build (IBS e CBS nas cotações do CPQ, fase 1), rodada 2 (10/12/2026)

## Resultado em uma frase

A FALHA 1 da rodada 1 está **corrigida**: o CPQ lê as 14 cotações de teste com as 7 regras `IBSCBS%` ativas. Nenhum caso executado falhou. Mas o **cálculo** (ICMS, IBS e CBS nas linhas, C1 a C9, C13, C14, R1, R2) **não pôde ser exercitado**: o motor de cálculo do CPQ recusa o usuário da esteira por falta de permissão de leitura em campo do pacote CPQ, com ou sem as regras da demanda. É limite de ambiente (usuário sem permission set e sem licença do CPQ), não defeito do build. Por isso o resultado é inconclusiva, e o critério principal fica sem prova.

## Mudanças no usuário de execução e na configuração (feitas e desfeitas)

Usuário `005bJ00000piKAaQAM` (perfil Administrador do sistema, ativo). Todas as mudanças só na `sbx-eplast-dev`.

| O quê | Antes | Durante | Depois (conferido) |
|---|---|---|---|
| `PermissionSetAssignment` de `PS_Comercial_ImpostosCotacao` (autorizado pelo responsável em 10/12, commit f49c3acb) | não atribuído; só `PS_Comercial_ScorePrioridade` e `PS_Comercial_SinaisComerciais` | atribuído (`0PaHa00000EwsaNKAR`) | removido (delete confirmado); consulta devolve só os dois de antes |
| `ProtheusSellerId__c` do usuário (para a fixture passar a validation da conta) | vazio | `TESTE62` | vazio (`COUNT` com `ProtheusSellerId__c = null` = 1) |
| 7 regras `IBSCBS%`, `SBQQ__Active__c` | 7 ativas | desativadas por um instante (diagnóstico do bloqueio de permissão) e reativadas | 7 ativas (`COUNT` = 7) |
| Par ES x ES de `ICMSRate__c` (`a3XHa000000TyeTMAS`): `IsBenefit__c` e `BenefitDescription__c` | já preenchido na rodada 1 (`true`, "Beneficio ES (teste EPLAST-62)") | conferido, não precisou repetir | permanece, por decisão do gate (dado de configuração da demanda, para o C5) |

Perfil, papel, outros permission sets e outros usuários: intocados. Nada foi feito na QAS nem no Marketing Cloud.

## Reteste da falha da rodada anterior

### FALHA 1 da rodada 1 (`FormulaMappingException` em `BranchState__c`): corrigida

Com as 7 regras `IBSCBS%` ativas (`COUNT` = 7), `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', <Id>)` foi rodado **uma cotação por execução** nas 14 cotações da fixture: as 14 leram sem erro (tamanhos do modelo entre 8.536 e 924.521 caracteres; a de 150 linhas lê). Antes da correção, as cotações falhavam com `FormulaMappingException`. Os campos novos de um salto também resolvem nas cotações: `OriginState__c` = UF da filial (SP, GO ou ES), `DestinationState__c` = UF da conta, `IsInterstateSale__c` = verdadeiro só quando origem e destino diferem (ex.: SP x RJ, MG, BA, GO x AC, GO x SP, ES x SP = true; SP x SP, GO x GO, ES x ES = false; conta sem UF: destino vazio, interestadual falso).

## Bloqueio que impede provar o cálculo

### FALHA 2 (crítica, não é defeito do build) — o motor de cálculo do CPQ recusa o usuário da esteira
**Origem:** ambiente

**Como reproduzir (dev):** com a fixture carregada e `PS_Comercial_ImpostosCotacao` atribuído, Apex anônimo com `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', <cotação>)` seguido de `SBQQ.ServiceRouter.load('SBQQ.QuoteAPI.QuoteCalculator', null, <contexto com a cotação lida e callbackClass nulo>)`.
**Obtido:** `SBQQ.JSQCClient.JSQCClientException: Calculation error on quote Q-09530: SBQQ.SecurityUtils.SBSecurityException: Você não tem permissão read para o campo Condições atendidas no objeto Regra de preço.` Nenhum campo de imposto foi gravado (valores nulos na linha).
**Esperado:** o cálculo roda e as regras gravam os campos nas linhas.
**Prova de que não é do build:** a mesma exceção ocorre com as 7 regras `IBSCBS%` **desativadas** (só a regra de IPI sintética ativa). O motor lê todos os campos de toda regra de preço ativa como o usuário; o campo é do pacote CPQ (`SBQQ__PriceRule__c.SBQQ__ConditionsMet__c`). O usuário da esteira é Administrador do sistema sem nenhum permission set do CPQ e sem licença: `PermissionSetLicenseAssign` = 0 para ele; a licença `SalesforceCPQ_CPQStandardPerm` está 5 de 5 usada por outros usuários; os permission sets do CPQ (`SteelBrickCPQAdmin`, `SteelBrickCPQUser`) não estão atribuídos a ele. A autorização do responsável cobre só `PS_Comercial_ImpostosCotacao`, por isso não atribuí nada do CPQ, não mexi em perfil nem em outro usuário.
**O que destrava (uma pessoa):** (a) liberar uma licença CPQ na dev e atribuir `SteelBrickCPQUser` (ou o Admin) ao usuário da esteira, com autorização do responsável para esse permission set e para a licença, e remover ao final; ou (b) um usuário CPQ da dev rodar o roteiro de tela (abrir a cotação de teste, salvar pelo editor de linhas e conferir as colunas IBS e CBS). Com qualquer das duas, a fixture `cotacao-cpq-ibscbs.apex` (já provada nesta rodada, 14 cotações e 172 linhas) e a consulta de conferência da seção 6 do design bastam.
Observação de método: tentei o recálculo pelo próprio Apex (sem classe auxiliar, porque a rodada 1 mostrou que o pacote CPQ impede compilar classe de callback); ele chega ao motor e para na permissão acima.

## Casos

| Caso | Critério | O que foi feito | Esperado | Obtido | Status |
|---|---|---|---|---|---|
| F0 | Fixture roda inteira com a permissão | `sf apex run -f fixtures/cotacao-cpq-ibscbs.apex` depois da atribuição | cria os dados incluindo `GoodsOrigin__c` | `FIXTURE_62_OK filiais=3 contas=8 produtos=12 cotacoes=14 linhas=172` | passou |
| Retest FALHA 1 | CPQ lê a cotação com as regras ativas | `QuoteReader` por cotação, 14 execuções, 7 regras ativas | sem exceção | 14 de 14 leram | passou |
| UF e venda interestadual | C2 (parte da determinação de origem e destino) | consulta de `OriginState__c`, `DestinationState__c`, `IsInterstateSale__c` nas 14 cotações | UF da filial, UF da conta, interestadual quando difere | conforme descrito acima, 14 de 14 | passou |
| Origem na linha | R1 parcial: fórmula `GoodsOrigin__c` da linha em linha salva | consulta de `GoodsOrigin__c` da linha e do produto | linha = produto (0 a 8); produto sem origem fica vazio | linhas dos produtos O0 a O8, IPI5, IPI975 iguais à origem do produto; 1 linha nula = produto sem origem | passou (parcial: linha nova ainda não salva não exercitada) |
| C1, C2, C3, C4, C5 (cenários 1 a 7) | ICMS interno, ES 7%, interestadual, origens 1, 2, 3, 8 a 4% e 6, 7 pela tabela | cálculo | alíquotas por linha | não calculou (FALHA 2) | não executado (ambiente) |
| C6 (cenário 8) | Dado faltando: valores nulos, aviso, total nulo | cálculo | `TaxWarning*` preenchido | não calculou | não executado (ambiente) |
| C7, C8 | Nota informativa em 2026, ausente em 2027 | cálculo | `TaxInformativeNote__c` | não calculou | não executado (ambiente) |
| C9 (cenário 11) | Troca de alíquota por vigência | cálculo | A mantém, B usa a nova | não calculou | não executado (ambiente) |
| Cenários 9, 10, 15 e C10 | IPI, total e `Opportunity.Amount` iguais com regras ativas e inativas; preço alterado recalcula | cálculo | iguais | não calculou | não executado (ambiente) |
| C13, C14 | Aritmética 88,00 / 0,79 / 0,09 / 0,00; totais somam | cálculo | valores do exemplo; roll-ups | não calculou | não executado (ambiente) |
| R1 | Mesma cadeia de automações (debug log) | cálculo salvo com regras ativas e inativas | mesma cadeia | não calculou | não executado (ambiente) |
| R2 | 150 linhas, CPU abaixo de 7.000 ms | cálculo da cotação de 150 linhas | CPU e SOQL medidos | só a leitura (`QuoteReader`, 924.521 caracteres) funcionou; cálculo não rodou | não executado (ambiente) |
| Config 1 a 6 | Pontos de configuração do CPQ (vazio, "limpar", operador de vigência, `ROUND` e `BLANKVALUE`, fórmula cruzada, usuário que calcula) | cálculo | avaliação como projetada | só se prova no cálculo; as regras 02 e 03 agora leem | não executado (ambiente) |
| C11 (estrutural) | Comercial só lê as tabelas; fiscal edita | `ObjectPermissions` dos permission sets em `ICMSRate__c` e `IBSCBSRate__c` | comercial Read; fiscal Create, Edit, Read | `PS_Comercial_ImpostosCotacao`: read true, create e edit false nos dois; `PS_Fiscal_TabelaImpostos`: read, create e edit true nos dois | passou |
| C11 (negativo real) | Usuário sem permissão de edição é recusado | não exercitado: o usuário da esteira é administrador e a PR-4 (usuário comercial não administrador) não existe na dev | recusa na edição | sem evidência | não executado (ambiente: PR-4) |
| C12 | Origem fora de 0 a 8 recusada | `sf data update record -s Product2 -w ProtheusId__c=TESTE62-OVAZIO -v GoodsOrigin__c=9` | erro, nada gravado | `valor incorreto para campo de lista de opções restrita: 9`; origem continuou vazia | passou |
| R3 | Integração de produto continua gravando, com e sem origem | atualização com `GoodsOrigin__c`=5 e depois só `Description` | grava; sem o campo não apaga a origem | gravou "5"; a atualização só da descrição gravou a descrição e manteve "5" (leitura posterior: 5 / "TESTE EPLAST-62 desc") | passou |
| Cenário 14 / C10 (pedido) | Nenhum componente de pedido nem classe lê campo novo | `grep -rlE "GoodsOrigin\|ICMSRate\|IBSCBSRate\|OriginState__c"` em `force-app/main/default/{classes,triggers,flows}`; `git diff --name-only main...HEAD` filtrando classes, triggers e Flows | 0 e 0 | 0 referências; 0 arquivos de classe, trigger ou Flow alterados | passou |
| Estrutural | 7 regras de preço ativas | `COUNT()` de `SBQQ__PriceRule__c` com nome `IBSCBS%` e ativas | 7 | 7 (antes e depois dos testes) | passou |

Resumo: executados e aprovados 9 (F0, reteste da FALHA 1, UF e interestadual, origem na linha, C11 estrutural, C12, R3, cenário 14, estrutural das regras); executados e reprovados 0; não exercitados por ambiente: o cálculo (C1 a C9, C13, C14, R1, R2, cenários 9, 10, 15, config 1 a 6) e o C11 negativo.

## Regressão

Objeto novo e metadata aditiva; foi tocado o que já existe: permission set `Protheus` (só o bloco `Product2.GoodsOrigin__c`, conferido na rodada 1; EPLAST-37 também mexe nele, a conferência dos blocos fica para o merge), layouts da cotação e do produto, field set `SBQQ__LineEditor`, 6 picklists do CPQ e os 2 campos novos de um salto (`Opportunity.BranchStateCode__c`, `SBQQ__Quote__c.OriginState__c`).
- Classes, triggers e Flows: nenhum alterado, por isso não rodei testes Apex vizinhos.
- Gravação de `Product2` pela API (R3): funciona como antes, com e sem origem.
- Leitura de cotação pelo CPQ com as regras ativas: funciona (a regressão da rodada 1 foi corrigida).
- Não retestado e deveria: cálculo e salvamento de uma cotação como vendedor com permission set do CPQ (ver FALHA 2), e o comportamento nas cotações existentes da Eplast (não li cotação real, guardrail #2; confirmar só com cotação de teste do QA).

## Premissas assumidas usadas

PD-1 a PD-11 aplicadas como decisões. PIS e COFINS de 2026 (0,65 e 3,00) são valores de teste do build; nenhuma validação fiscal nesta rodada. PD-2 (data de referência = criação) confirmada: `TaxReferenceDate__c` = 2026-12-10 em todas as cotações criadas hoje.

## O que pode ter saído da org

Nada. Contas criadas com `TriggerUtility.bypassTrigger = true` (sem envio ao Protheus nem consulta à BrasilAPI); nenhum Flow ou Apex da demanda chama sistema externo; nenhum e-mail enviado de propósito. As atualizações de `Product2` foram pelo `sf data` na própria org (produto sintético). A tentativa de cálculo chamou o serviço de cálculo do próprio CPQ (JSQC), que recusou por permissão; nada gravado.

## Análise estática

Não se aplica: a demanda não cria classe, trigger, Flow nem LWC (`.apex` de carga e fixture ficam fora de `force-app/`).

## Dado de teste e limpeza

Criados pela fixture: 3 filiais, 1 condição de pagamento, 8 contas, 3 oportunidades, 12 produtos `TESTE62-*` com entradas de catálogo, 14 cotações e 172 linhas. Removidos por `fixtures/cotacao-cpq-ibscbs-limpar.apex` (`FIXTURE_62_LIMPA`). Conferido por `COUNT(Id)`: 0 em contas, produtos (por nome e por `ProtheusId__c`), filiais, oportunidades e condições de pagamento `TESTE EPLAST-62%`; 0 linhas de cotação ligadas a oportunidade de teste; 0 cotações criadas hoje pelo usuário da esteira. O que ficou na dev: o que o build deixou (80 registros de `ICMSRate__c`, 1 de `IBSCBSRate__c`, 7 regras ativas, regra e modelo sintéticos) e o par ES x ES com o benefício marcado.

## O que falta para aprovar (para quem decide no gate)

1. Uma pessoa dar ao usuário da esteira, na dev, o acesso CPQ que o motor exige (permission set `SteelBrickCPQUser` ou Admin, com licença livre), ou rodar o roteiro de tela com um usuário CPQ. A autorização atual cobre só `PS_Comercial_ImpostosCotacao`.
2. Com isso, repetir o cálculo e conferir C1 a C9, C13, C14, R1, R2 e os pontos de configuração 1 a 6 (o design prevê plano B para os pontos 1 a 4 sem voltar ao gate).
3. C11 negativo e prova de documento, aprovação de preço e pedido: QA, com PR-4 e o modelo "Eplast" real (QAS).
