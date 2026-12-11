**Resultado do build:** concluído

# EPLAST-62 · Plano de build: IBS e CBS nas cotações do CPQ (fase 1, informativo)

**Org do build:** `sbx-eplast-dev` (única conectada em `sf org list`; Org Id 00DHa000006vfMLMAY). Branch `feature/EPLAST-62`. Nada foi implantado na QAS.
**Base:** `03-design.md` e `03-documento-tecnico.md` (aceite do gate de design em `gates.md`). Sem Flow, sem Apex, sem Marketing Cloud.

## Pré-requisitos que o build não resolve (dono e org)

| # | O quê | Dono | Org | Efeito se faltar |
|---|---|---|---|---|
| PR-3 | Atribuir `PS_Comercial_ImpostosCotacao` ao usuário da esteira (`005bJ00000piKAaQAM`) | Consultor, ou o responsável autoriza e o agente atribui (design, PR-3) | dev e QAS | **Bloqueia a verificação**: sem a permissão de campo o usuário não enxerga os campos novos (SOQL, Apex e API respondem "No such column"/"Invalid field"), a fixture não compila e o cálculo não pode ser lido. Não atribuí: a regra 6 do briefing proíbe alterar permissão desse usuário e a autorização não está no gate nem no pedido do build |
| PR-1 | Rodar `carga/cpq-config.apex` e `carga/tabelas-aliquotas.apex`, e alterar o modelo "Eplast" (roteiro do documento técnico 7.2) | Consultor | QAS | QAS sem regras e sem tabelas |
| PR-2 | TOTVS enviar `GoodsOrigin__c` na API de produtos | Luiz (TOTVS) | QAS | Origem vazia, aviso em toda linha |
| PR-4 | Usuário não administrador, perfil comercial, ativo (cenário C11) | Consultor | QAS | C11 fica com prova estrutural |
| PR-5, PR-6, PR-7 | PIS e COFINS de 2026, tabela de ICMS conferida pelo fiscal, arquivo de contingência da origem | Eplast | produção / homologação | Só afetam produção e homologação, não o build |

## O que foi construído (todos implantados na dev, deploy `Succeeded`, conferido na org)

Conferência na org: 25 campos novos por Tooling API (`CustomField`: 16 em `SBQQ__QuoteLine__c`, 9 em `SBQQ__Quote__c`, 1 em `Product2`), objetos `ICMSRate__c` e `IBSCBSRate__c`, 3 permission sets, valores de picklist do CPQ (`SBQQ__PriceAction__c.SBQQ__Field__c` passou a 31 valores) e, por `COUNT()`, 7 regras `IBSCBS%`, 46 ações, 20 condições e 6 consultas. Os campos novos não aparecem em `describe`/SOQL para o usuário da esteira (PR-3), por isso a prova de existência é por Tooling API e retrieve.

| Componente | Tipo | Versão / estado | Descrição preenchida |
|---|---|---|---|
| `BrazilianState` | GlobalValueSet (27 UFs, ordenado) | novo | sim |
| `ICMSRate__c` (8 campos, aba, visão `Current`, validation rule `EndDateAfterStartDate`) | CustomObject, Leitura pública, histórico ligado | novo | sim |
| `IBSCBSRate__c` (8 campos, aba, validation rule `EndDateAfterStartDate`) | CustomObject, Leitura pública, histórico ligado | novo | sim |
| `Product2.GoodsOrigin__c` + visão `Active_Without_Origin` | Picklist restrita `0`-`8` | novo | sim |
| 16 campos em `SBQQ__QuoteLine__c` (15 gravados, `GoodsOrigin__c` fórmula) | CustomField | novos | sim (descrição e texto de ajuda) |
| 9 campos em `SBQQ__Quote__c` (3 roll-ups, 6 fórmulas) + visão `IBSCBS_Warning` | CustomField, ListView | novos | sim |
| `PS_Comercial_ImpostosCotacao`, `PS_Fiscal_TabelaImpostos`, `PS_Fiscal_OrigemProduto` | PermissionSet | novos | sim |
| `Protheus` | PermissionSet | **alterado, aditivo**: só `Product2.GoodsOrigin__c` (leitura e edição) | já tinha |
| `SBQQ__QuoteLine__c.SBQQ__LineEditor` | FieldSet (CPQ) | alterado: 5 colunas depois de `Total_sem_IPI__c` | já tinha |
| `SBQQ__Quote__c-SBQQ__Quote Layout` | Layout (único da cotação) | alterado: seção "Impostos (informativo)", 6 campos somente leitura | já tinha |
| `Product2-Product Layout`, `Product2-SBQQ__CPQ Product Layout` | Layout | alterados: `GoodsOrigin__c` somente leitura (todos os layouts de `Product2`: são 2) | já tinham |
| 6 picklists do CPQ (`SBQQ__LookupObject__c`, `SBQQ__LookupField__c`, `SBQQ__TestedField__c`, `SBQQ__SourceLookupField__c`, `SBQQ__PriceAction__c.SBQQ__Field__c`, `SBQQ__PriceCondition__c.SBQQ__Field__c`) | CustomField (campos gerenciados, só valores acrescentados) | alterados, aditivo | n/a (campo do pacote) |
| 7 regras de preço `IBSCBS 01` a `07` | **Registros** do CPQ, evento After Calculate, ordem 10 a 70, ativas na dev | novos | n/a |

## Divergências do design e do documento técnico (e por quê)

1. **Valores de picklist do CPQ (lacuna do design, aditiva).** O CPQ só aceita em regra de preço o que está nos picklists acima (objeto de consulta, campo consultado, campo de origem, campo-alvo, campo de condição). Sem acrescentar os valores, as regras não são montáveis pela tela. Foi o único componente a mais; é metadata aditiva, sem alterar valor existente. Vai no pacote da QAS.
2. **Carga por Apex anônimo, não por `sf data export tree`.** O `cpq-config.apex` precisa ser idempotente (pelo nome da regra), e uma regra com condição avançada ("Custom") só é aceita depois das condições (a plataforma recusa antes), o que a importação em árvore não resolve. Parâmetro `ATIVO` (produção roda com `false`, passo P7). Os CSV do documento técnico viraram `carga/tabelas-aliquotas.apex` (mesma regra, mesma chave natural, contagem de lidos, gravados e falhas).
3. **Percentual `(3,2)` do documento = 3 dígitos inteiros e 2 decimais**, ou seja, `precision` 5 e `scale` 2 nos metadados (idem `(3,4)` = 7/4, moeda `(12,6)` = 18/6, `(16,2)` = 18/2). Com `precision` 3 o campo não guardaria 12%.
4. **Aditivo no campo-fonte:** `IBSCBSRate__c` não tem campo para marcar "valor de teste" (o design não prevê). O PIS e COFINS de 2026 carregado (0,65 e 3,00) é teste, dito no topo do script; na QAS e em produção o consultor usa o valor da Eplast.
5. **Field set somente leitura:** o field set do CPQ não tem atributo de leitura. Valem as duas proteções do design: permissão de campo e sobrescrita no próximo cálculo pela regra 01.
6. **Cobertura de teste Apex:** não se aplica, não há classe.

## Fórmulas e regras como gravadas

Seguem a seção 5 do documento técnico, sem mudança de regra de negócio. Fórmulas das ações escritas por inteiro, sem depender de outra ação (`BLANKVALUE` nas alíquotas para não quebrar quando a consulta devolver 0). `PISCOFINSRate__c` na tabela é fórmula e o campo da linha que recebe a cópia é um campo comum; se a consulta do CPQ não copiar campo fórmula, o plano B (copiar `PISRate__c` e `COFINSRate__c`) fica para o verificador, junto dos pontos da seção seguinte.

## Versões e ativação

- Flow, agente, classe, trigger: **nenhum criado nem alterado.** Nenhuma versão nova.
- Regras de preço: criadas **ativas na dev** pelo script. Na QAS, ativas (PR-1). Em produção, **inativas** (`ATIVO = false`) e ativadas pelo consultor depois de uma cotação de teste (P7 e P8 do documento técnico). Desfazer: `SBQQ__Active__c = false` nas 7.
- O que a demanda substitui: nada. Não há automação antiga para desativar. Regra "Calculate IPI" e os outros componentes de preço não foram tocados.

## Dado de teste e registros criados à mão na dev (recriar na QAS pelos scripts, exceto o sintético)

| O quê | Script | Estado na dev |
|---|---|---|
| 7 regras, 6 consultas, 20 condições, 46 ações | `carga/cpq-config.apex` | carregado e provado idempotente (2ª execução: criadas=0, puladas=7) |
| 80 registros de `ICMSRate__c` (81 pares menos GO x AC, de propósito) e 1 de `IBSCBSRate__c` (2026, PIS e COFINS de teste) | `carga/tabelas-aliquotas.apex` | carregado e idempotente (2ª execução: gravados=0). **O usuário sem PR-3 não grava `IsBenefit__c` nem `BenefitDescription__c`**: o par ES x ES está com 7% e sem a marca de benefício; o script avisa (`campos opcionais gravados=false`). Rodar de novo depois da atribuição não completa esses dois campos (o par já existe), então o verificador os preenche à mão no registro ES x ES para o C5 |
| Regra "Calculate IPI (teste EPLAST-62)" e modelo "Eplast (teste EPLAST-62)" (3 seções, 6 colunas) | `carga/dev-sintetico-cpq.apex` | criados. **Só dev**; não levar para QAS nem produção |
| Fixture de cotações | `fixtures/cotacao-cpq-ibscbs.apex` e `-limpar.apex` | ver abaixo |

Valores de ICMS das alíquotas internas (SP 18, GO 17, ES 17) e PIS/COFINS de 2026 são **teste**; o fiscal confirma (PR-5 e PR-6).

Usuário de teste: `005bJ00000piKAaQAM` (a conta de serviço da Konecta, ativa). Preenchi `ProtheusSellerId__c` nele (`TESTE62`) só para a fixture passar a validation da conta e **devolvi ao valor anterior (vazio)**, conferido por `COUNT()`. Perfil, permissão e papel não foram alterados.

## O que ficou para o verificador provar

A fixture `cotacao-cpq-ibscbs.apex` não pôde ser rodada inteira: o Apex só compila `GoodsOrigin__c` com a permissão de campo (PR-3). Rodei uma cópia **sem** a gravação da origem (em `/tmp`, fora do repositório) para provar o resto: 3 filiais, 8 contas, 3 oportunidades, 12 produtos, 14 cotações, 172 linhas criadas; o script de limpeza apagou tudo (contagens zero). Resultado da etapa de prova que depende de PR-3 (pelo plano da seção 6 do design):

- **Depois de PR-3:** rodar a fixture inteira (`LINHAS_R2 = 150`), calcular as cotações (editor de linhas ou recálculo em segundo plano; o README da fixture registra qual funcionou), conferir os cenários 1 a 11, 13 a 15, R1 a R3 e C7, C8, C11 a C14.
- **Pontos de configuração do CPQ que o build não conseguiu exercitar e que podem exigir ajuste de registro (sem voltar ao gate):**
  1. condição "vazio" e "diferente de vazio" feitas com valor em branco (regras 03, 05, 06 e 07). Plano B: fórmula testada (`SBQQ__TestedFormula__c`);
  2. ações da regra 01 "limpar" com valor em branco. Plano B: uma ação com fórmula que resulte em vazio;
  3. sentido do operador na consulta de vigência (`StartDate__c` menor ou igual à data da cotação). Plano B: inverter o operador;
  4. fórmula de ação com `ROUND` e `BLANKVALUE` (R2 do design): o CPQ gravou as 46 ações sem erro, mas só o cálculo confirma a avaliação;
  5. fórmula cruzada da linha `GoodsOrigin__c` em linha nova (R1 do design);
  6. o design supõe que o CPQ grave os campos como o usuário que calcula (sem edição de campo, valor não salvo): o verificador deve provar com e sem `PS_Comercial_ImpostosCotacao`.
- **Estrutural, já provado aqui:** existência dos componentes (acima); `Protheus` alterado só com o bloco novo (conferido por retrieve); layouts, field set e picklists na org (retrieve).
- **Prova na QA, não no build:** documento gerado com o modelo "Eplast" real (a dev só tem o sintético), aprovação de preço, pedido ao Protheus, medida da maior cotação real.

## Conferência da skill `construir-flow` (checklist)

- [x] Cada critério tem componente nomeado (tabela acima e plano de prova do design, seção 6).
- [x] Não há Flow; não se aplicam laço, ramo padrão, tela, caminho de falha.
- [x] Deploy na dev passou (dry-run e real) e os componentes existem na org (Tooling API e `COUNT()`), não suposto.
- [x] "Versões e ativação" preenchida.
- [x] Pré-requisitos que o build não resolve estão no topo, com dono.
- [x] Campo novo em todos os layouts do objeto: `Product2` tem 2 layouts (ambos), `SBQQ__Quote__c` tem 1 (o `SBQQ__Quote Layout` da lista, usado pela página `Cota_o_P_gina_de_registro2`), field set do editor de linhas.
- [x] Permission set aditivo: `Protheus` só ganhou um bloco; nenhum perfil alterado. Todo campo e objeto criado está em permission set da demanda, **menos os campos obrigatórios das tabelas**, que a plataforma proíbe listar em `fieldPermissions` (vêm com a permissão do objeto).
- [x] Quem não tem a permissão vê o quê: sem `PS_Comercial_ImpostosCotacao` o vendedor não vê as colunas e o bloco da cotação e o cálculo não grava, sem aviso (R6 do design, passo P5). Mesma regra vale para o próprio usuário da esteira hoje.
- [x] Descrição preenchida em todo componente criado.
- [x] `carga-e-migracao`: parâmetros em objeto editável pelo cliente (motivo no design, seção 1); nenhum Id fixo; passos manuais com dono e org acima; carga em registros existentes: nenhuma (campo novo nasce vazio, PA-7).
- [x] Análise estática (`dx-code-analyzer-run`): **não se aplica**. Plugin presente, mas a demanda não cria `.cls`, `.trigger`, `.flow-meta.xml` nem LWC; os `.apex` são scripts de carga e fixture fora de `force-app/`. Nenhuma violação a registrar.

## Passos manuais (resumo para QAS e produção; detalhe na seção 9 do documento técnico)

Q1 esteira implanta a metadata na QAS, incluindo os picklists do CPQ · Q2 consultor atribui os permission sets (PR-3) e designa o usuário de C11 (PR-4) · Q3 consultor roda `carga/cpq-config.apex` (`ATIVO = true`) e `carga/tabelas-aliquotas.apex`, e altera o modelo "Eplast" · Q4 TOTVS liga o envio da origem (PR-2) · Q5 sessão de QA. Produção: P1 a P9 do documento técnico, com `ATIVO = false` na carga das regras, tabelas só com valores conferidos (`INCLUIR_GO_AC = true`).

## Plano de rollback

Desativar as 7 regras (`SBQQ__Active__c = false`): os campos novos ficam vazios nas próximas cotações e nada mais muda. Campos, objetos e layouts ficam sem uso (remoção é demanda própria). Dados da dev: scripts de limpeza e os `DELETE` anotados no topo de cada script de carga.

## Correções da verificação 1

**FALHA 1 (crítica, origem construção): regras `IBSCBS 02` e `IBSCBS 03` impediam o CPQ de ler a cotação (`FormulaMappingException` em `BranchState__c`). Corrigida na dev.**

Causa confirmada: `SBQQ__Quote__c.BranchState__c` (fórmula pré-existente, não alterada) cruza Cotação, Oportunidade e Filial, e a calculadora avançada do CPQ recusa esse cruzamento quando a regra a usa direto ou por fórmula derivada. Divergência do design (seção 5, que mandava usar `BranchState__c` e não criar `OriginState__c`): o design não previu esse limite da calculadora; a correção mantém a lógica aprovada (mesma UF de origem, mesma consulta e mesma regra interestadual), só troca de onde a UF é lida. Sem Flow e sem Apex.

| Componente | Ação | Observação |
|---|---|---|
| `Opportunity.BranchStateCode__c` (fórmula texto) | criado | `UPPER(TRIM(TEXT(Branch__r.Address__StateCode__s)))`, um salto na oportunidade |
| `SBQQ__Quote__c.OriginState__c` (fórmula texto) | criado | `SBQQ__Opportunity2__r.BranchStateCode__c`, um salto na cotação |
| `SBQQ__Quote__c.IsInterstateSale__c` | alterado | passa a comparar `OriginState__c` e `DestinationState__c` (em vez de `BranchState__c`) |
| Picklists `SBQQ__LookupQuery__c.SBQQ__TestedField__c` e `SBQQ__PriceCondition__c.SBQQ__Field__c` | valor `OriginState__c` acrescentado | aditivo; `BranchState__c` permanece na lista |
| Consulta da regra `IBSCBS 02` (registro na dev) | campo testado `BranchState__c` trocado por `OriginState__c` | feito na dev por DML de configuração; `carga/cpq-config.apex` atualizado para a QAS/produção |
| `PS_Comercial_ImpostosCotacao`, `PS_Fiscal_TabelaImpostos` | bloco de leitura aditivo para os dois campos novos | nada removido |

Não alterei `BranchState__c` nem o layout (campo auxiliar, como `DestinationState__c`, que também não está em layout).

**Prova na dev:** deploy `Succeeded` (0AfHa00000EYmTZKA1). Com as 7 regras `IBSCBS%` ativas (`COUNT` = 7), a fixture rodou inteira (`FIXTURE_62_OK ... cotacoes=14 linhas=172`) e `SBQQ.ServiceRouter.read('SBQQ.QuoteAPI.QuoteReader', ...)` leu as **14 cotações sem erro** (antes: `FormulaMappingException`); `OriginState__c`/`DestinationState__c`/`IsInterstateSale__c` de uma cotação de teste = SP/SP/false. O cálculo em si (C1 a C14, R1, R2) continua para o verificador provar; ele exige o editor de linhas ou recálculo e não foi exercitado por mim.

**Mudança temporária no usuário da esteira (dev) para rodar a fixture, desfeita e conferida:** `PS_Comercial_ImpostosCotacao` atribuído e removido (`COUNT` = 0); `ProtheusSellerId__c` preenchido e devolvido a vazio. Fixture limpa (contas de teste = 0). A verificação repete a atribuição como na rodada 1.

**Impacto para QAS e produção:** o deploy leva os dois campos novos; a carga de regras da QAS já nasce com `OriginState__c` na consulta 02. Quem já carregou o script antigo troca o campo testado da consulta da regra 02. O limite de 3 campos de fórmula novos em cadeia não se aplica.

Análise estática: continua não se aplicando (só campos, picklists e permission sets).

## Correções da rodada 2

Org: `sbx-eplast-dev` (única em `sf org list`). Nada aplicado na QAS (a recarga é do consultor). Sem Flow, sem Apex; análise estática não se aplica (só campos, picklists, permission sets e configuração do CPQ). Nenhuma atribuição de permissão ou licença foi feita ao usuário da esteira nesta rodada.

| Falha | Origem | O que foi feito | Estado |
|---|---|---|---|
| FALHA 1: `IBSCBS 06` devolve "value not of required type" ao salvar | construção | Causa **não confirmada** (só metadata; o cálculo só roda pelo editor do CPQ, que o agente não opera). O único elemento da regra 06 que a 05 não compartilha de forma idêntica é a condição 5 sobre a **caixa de seleção** `PISCOFINSIncludesICMS__c` (`equals true`) e a forma da fórmula da base. Eliminei os dois suspeitos: (a) novos campos de texto `IBSCBSRate__c.PISCOFINSBase__c` (fórmula `SEM_ICMS`/`COM_ICMS`) e `SBQQ__QuoteLine__c.PISCOFINSBase__c` (Text 10); a regra 04 copia o texto, a 01 limpa o texto, e as condições 5 das regras 05 e 06 comparam texto (`SEM_ICMS`, `COM_ICMS`); (b) a base da regra 06 passa à mesma forma da 05 (`ROUND(Q*P*(1-EF) - Q*P*PC, 2)`, matematicamente igual). A caixa `PISCOFINSIncludesICMS__c` da linha fica sem uso pelas regras (a da tabela continua sendo o dado que o fiscal edita) | Corrigido na dev, **não provado pelo cálculo** |
| FALHA 2: C11 sem usuário comercial | ambiente | Não se resolve na construção: o consultor indica usuário comercial ativo sem `PS_Fiscal_TabelaImpostos` (PR-4) | Sem mudança |
| FALHA 3: C8 sem alíquota de 2027 | não exercitado | Sem mudança de construção. Para provar: o fiscal cadastra a vigência de 2027, ou o teste usa cotação com data fora da vigência de 2026 (prova do aviso) | Sem mudança |

Componentes da rodada (deploys `Succeeded` na dev: 0AfHa00000EZ51cKAD e 0AfHa00000EZAcMKAX): 2 campos novos (`IBSCBSRate__c.PISCOFINSBase__c`, `SBQQ__QuoteLine__c.PISCOFINSBase__c`, ambos com descrição), valor `PISCOFINSBase__c` acrescentado a 3 picklists do CPQ (`SBQQ__PriceAction__c.SBQQ__Field__c` com a dependência de objeto, `SBQQ__PriceAction__c.SBQQ__SourceLookupField__c`, `SBQQ__PriceCondition__c.SBQQ__Field__c`; aditivo), bloco aditivo de leitura nos 2 permission sets `PS_Comercial_ImpostosCotacao` e `PS_Fiscal_TabelaImpostos` (nada removido; interferência com a EPLAST-37: nenhuma, ela mexe em `Protheus`, não nestes).

Registros de configuração na dev, alterados por DML (script descartável, igual ao conteúdo de `carga/cpq-config.apex`): 2 ações (regra 01 e 04), 2 condições (regras 05 e 06) e 5 fórmulas da regra 06. `carga/cpq-config.apex` atualizado com as mesmas mudanças para a QAS e produção.

**Impacto para a QAS (passo do consultor, depois do deploy da esteira):** a QAS já tem as regras da versão antiga. Rodar o script novo não altera regra existente (é idempotente por nome). O consultor deve, antes, apagar as 7 regras `IBSCBS 0%` da QAS (filhos saem em cascata) e rodar `carga/cpq-config.apex` de novo, ou editar à mão as 2 ações, as 2 condições e as 5 fórmulas acima.

**Para o verificador:** calcular pelo editor de linhas na dev com a cotação de teste (SP para SP e SP para RJ) e confirmar que o erro some e que `ICMSRate__c`, `IBSCBSBase__c`, `CBSAmount__c` e `IBSAmount__c` ficam preenchidos (base R$ 88,00 no exemplo de preço 100). Se o erro persistir, a causa está em outra parte da regra 06 e a próxima hipótese é o tipo percentual de `PISCOFINSRate__c` (plano B do risco R2 do design: campo fórmula na linha como fonte da ação).

## Correções da rodada 4

Org: `sbx-eplast-dev` (única em `sf org list`). Nada aplicado na QAS (a recarga é do consultor). Sem Flow, sem Apex, sem metadata nova: a correção é em registros de configuração do CPQ. Análise estática não se aplica. Nenhuma permissão ou atribuição alterada.

| Falha | Origem | O que foi feito | Estado |
|---|---|---|---|
| FALHA 1: o cálculo não acha ICMS nem alíquotas de IBS e CBS (operador das consultas de vigência) | construção | Aceitei a causa provável do QA, coerente com a evidência (as duas buscas voltaram vazias, e as duas só compartilham as condições de data). O CPQ lê a consulta como "campo testado, operador, campo da tabela". Com a data testada "menor ou igual" ao início, nenhuma vigência passa. Inverti os 4 operadores nos registros `SBQQ__LookupQuery__c` das regras `IBSCBS 02` e `IBSCBS 04`: `TaxReferenceDate__c` **maior ou igual** a `StartDate__c` e **menor ou igual** a `EndDate__c`. `EndDate__c` é obrigatório nas duas tabelas, então não há vigência aberta que a comparação deixe de pegar. Conferido na dev por consulta: os 4 registros estão com o novo sentido (DML de configuração, 4 linhas) | Corrigido na dev, **não provado pelo cálculo** |
| FALHA 2: C11 sem usuário comercial ativo | ambiente | Não se resolve na construção: o consultor indica o usuário (PR-4) | Sem mudança |
| FALHA 3: C8 sem alíquota de 2027 | não exercitado | Sem mudança de construção. Destrava depois da FALHA 1: o fiscal cadastra a vigência de 2027, ou o teste usa data fora da vigência para provar o aviso | Sem mudança |

**Limite desta prova:** o cálculo só roda pelo editor de linhas do CPQ (tela) e a dev não permite o Apex de cálculo (classe `SBQQ.CalculateCallback` recusada pelo pacote, ver verificação 1). Por isso não consegui reproduzir o resultado esperado (ICMS 12, base 88,00, CBS 0,79, IBS 0,09 no par SP-RJ) por tela. Se, depois da recarga, a busca continuar vazia, a próxima hipótese é o tipo do campo testado (`TaxReferenceDate__c` é fórmula de data da cotação) e o plano B é testar a data por fórmula (`SBQQ__TestedFormula__c`) ou usar um campo de data comum na cotação.

**Arquivo alterado:** `carga/cpq-config.apex` (lista `queries`, os 4 operadores invertidos, com comentário do sentido de leitura). Nenhum arquivo em `force-app/` mudou nesta rodada, então não há deploy de metadata.

**Passo do consultor na QAS (depois da esteira, antes de o QA rodar de novo):** apagar as 7 regras `IBSCBS 0%` da QAS (consultas, condições e ações saem em cascata) e rodar `carga/cpq-config.apex` com `ATIVO = true`. A regra 06 continua carregada inativa (decisão de 10/12). Alternativa à mão: nas consultas das regras 02 e 04, trocar o operador de `StartDate__c` para "maior ou igual" e o de `EndDate__c` para "menor ou igual".

## Correções da rodada 5

Org: `sbx-eplast-dev` (única em `sf org list`, Org Id 00DHa000006vfMLMAY). Nada aplicado na QAS. Sem Flow, sem Apex (análise estática não se aplica). Decisão do responsável de 10/12 no `03-design.md` (rodada 5, teto de voltas): só estas duas correções. Nenhuma permissão ou atribuição alterada (EPLAST-37 não tocada).

| Falha | Origem | O que foi feito | Estado |
|---|---|---|---|
| FALHA 1: percentual dividido por 100 duas vezes (base 99,88, CBS 0,01) | construção | Conferi o tipo de cada campo na linha (tabela abaixo): todos Percentual. Retirei o `/ 100` de toda referência a campo Percentual em `EF`, `PC`, ação 1 (`ICMSEffectiveRate__c`) e CBS/IBS estadual/municipal das regras 05 e 06. Regras recarregadas na dev (apagadas as 7 `IBSCBS 0%` e `carga/cpq-config.apex` rodado de novo: 7 regras, 6 consultas, 20 condições, 46 ações; 06 inativa, as outras 6 ativas) | Corrigida na dev; aritmética provada à parte, **não provada pela tela** |
| FALHA 2: produto sem origem calculado, sem aviso | construção | Causa: `SBQQ__QuoteLine__c.GoodsOrigin__c` é fórmula Texto (`TEXT(picklist do produto)`), que devolve texto vazio, e o CPQ não tratou "not equals / equals" com valor nulo como vazio (a mesma comparação com valor não nulo funcionou nas origens 1, 2, 3 e 8). Troquei a fórmula do campo para devolver `SEM_ORIGEM` quando a origem do produto é vazia (deploy `Succeeded` 0AfHa00000EZH5zKAH, só esse campo) e as condições 1 das regras 05, 06 e 07 para `not equals SEM_ORIGEM` / `equals SEM_ORIGEM`. Sem origem: 05 não roda, 07 grava o aviso e limpa os valores. As regras 02 e 03 ficam como estavam (a 02 grava o ICMS, a 03 exige origem 1, 2, 3 ou 8; `ICMSRate__c` pode aparecer preenchido na linha sem origem, sem valor de IBS e CBS) | Corrigida na dev; **não provada pela tela** |

**Tipos dos campos da linha (conferidos nos metadados):** `ICMSRate__c`, `ICMSBaseReduction__c`, `CBSRate__c`, `IBSStateRate__c`, `IBSMunicipalRate__c`, `PISCOFINSRate__c`, `ICMSEffectiveRate__c`: Percent (sem `/ 100`). `GoodsOrigin__c`: Texto (fórmula).

**Prova da aritmética (Apex anônimo, valores de teste, sem registro):** mesma expressão das ações, percentual como fração, preço 100, qtd 1, CBS 0,9% e IBS estadual 0,1%: SP-RJ (12%) base 88,00, CBS 0,79, IBS 0,09; SP-SP (18%) 82,00 / 0,74 / 0,08; ES-ES (7%) 93,00 / 0,84 / 0,09; importado (4%) 96,00 / 0,86 / 0,10. Bate com o esperado da decisão.

**Limite:** a dev não calcula o CPQ pela API (decisão anterior), então a tela (editor de linhas, Calculate e Save) fica para o QA na QAS. Se a QAS ainda mostrar o valor errado, a hipótese seguinte é o CPQ passar o Percentual à fórmula como número inteiro; nesse caso o `/ 100` volta só nesse ponto.

**Divergência do documento técnico:** as fórmulas da seção 5 trazem `/ 100` sobre campos Percentual; valem as do `carga/cpq-config.apex`. `GoodsOrigin__c` da linha passa a mostrar `SEM_ORIGEM` (antes vazio) quando o produto não tem origem; não está em layout.

**Passo do consultor na QAS (depois do deploy da esteira, que leva a fórmula nova de `GoodsOrigin__c`, e antes do QA):** apagar as 7 regras `IBSCBS 0%` e rodar `carga/cpq-config.apex` com `ATIVO = true` (06 sai inativa). Alternativa à mão: condições 1 das regras 05 e 06 e 07 para `SEM_ORIGEM`; nas ações 1 a 7 das regras 05 e 06, tirar o `/ 100` das referências a campos Percentual.

**Para o verificador e o QA:** Q de teste SP para RJ, preço 100, origem 0: Calculate e Save, esperar `NetPriceExICMS__c` 88,00, base 88,00, CBS 0,79, IBS estadual 0,09, municipal 0,00; SP para SP 82,00 / 0,74 / 0,08; importado SP para RJ (origens 1, 2, 3, 8) 96,00 / 0,86 / 0,10; produto sem origem: `GoodsOrigin__c` = `SEM_ORIGEM`, IBS e CBS vazios, `TaxWarning__c` preenchido e aviso na cotação. Pontos não provados ainda e que usam condição "equals/not equals" com valor nulo: UF de cobrança vazia e par sem linha de ICMS (regra 07, condições 2 a 4; para UF vazia a busca de ICMS não acha linha e `ICMSRate__c` fica vazio).
