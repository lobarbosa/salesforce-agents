# EPLAST-62 · Recon da org: IBS e CBS nas cotações do CPQ

**Data da coleta:** 2026-12-09 · **Org:** `sbx-eplast-dev` (a "QA" da Eplast, regra 5 do briefing; Org Id `00DHa000006vfMLMAY`), conectada, confirmada com `sf org list`. Só `sbx-eplast-dev` está conectada: a QAS (`sbx-eplast-qa`) **não** foi consultada.
**Escopo seguido:** `insumo-documento-tecnico-versao-final.md` (decisão de 09/12 no `01-analise.md`) e as respostas do Luiz (TOTVS). Só metadata e contagens agregadas; nenhum registro lido.
**Retrieve de recon:** em `/tmp/recon/proj/out`, fora de `force-app/`.
**Preflight:** sem bloqueios, sem outra demanda nos mesmos componentes. Grep em `force-app/` do repositório por `GoodsOrigin`, `ICMSRate`, `IBSCBS`, `IPIAmount__c`, `Total_sem_IPI__c`, `BranchState__c`: nada.

## 0. Achado que muda o desenho: a dev não tem a configuração do CPQ

O insumo (seção 2) diz que a QAS tem 3 regras de preço ativas e o modelo "Eplast". Na dev **não há nada disso**. As regras, os modelos e as cotações são registros, não metadata: não vêm por deploy.

| Objeto (dev) | Contagem | Comando |
|---|---|---|
| `SBQQ__PriceRule__c` | 0 | `sf data query -q "SELECT COUNT() FROM SBQQ__PriceRule__c" -o sbx-eplast-dev` |
| `SBQQ__QuoteTemplate__c` | 0 | idem |
| `SBQQ__Quote__c` | 0 | idem |
| `SBQQ__QuoteLine__c` | 0 | `SELECT COUNT(Id) FROM SBQQ__QuoteLine__c` (também 0) |
| `SBQQ__DiscountSchedule__c`, `SBQQ__ProductOption__c` | 0 | idem |
| `Quote`, `QuoteLineItem`, `Order`, `Opportunity`, `Branch__c` | 0 | idem |
| `Account` | 2, com `BillingState` nulo | `SELECT BillingState, COUNT(Id) n FROM Account GROUP BY BillingState` |
| `Product2` | 1042 (988 ativos; todos com `ProtheusId__c`) | `SELECT COUNT() FROM Product2 [WHERE ...]` |
| `Pricebook2` / `PricebookEntry` | 3723 / 35681 | idem |

Consequências para o design: para provar a ordem das regras, o verificador precisa recriar na dev as 3 regras atuais (2 de conversão de unidade, 1 de IPI), mais as 4 novas, as consultas (`SBQQ__LookupQuery__c`, objeto existe) e um modelo de documento. Isso é carga de registros, e o design define como (script em `fixtures/` ou carga). Não há cotação, oportunidade nem filial para testar: tudo é dado sintético (fixtures existentes cobrem Conta, Oportunidade, Filial e Pedido; **nenhuma cobre cotação do CPQ**: `grep` em `fixtures/`).

## 1. O que já cobre o pedido

| Item | Existe? | Prova |
|---|---|---|
| Objeto de alíquota de ICMS (`ICMSRate__c`), de IBS e CBS (`IBSCBSRate__c`), `TaxRate__c`, `GoodsOrigin__c` | **Não** (todos novos; sem colisão de nome) | `SELECT QualifiedApiName FROM EntityDefinition WHERE QualifiedApiName IN (...)` retornou só objetos SBQQ e `Product2` |
| Campo de origem, ICMS, IBS ou CBS em `Product2`, `SBQQ__QuoteLine__c`, `SBQQ__Quote__c` | **Não** | `sf sobject describe` dos 3 objetos, filtro por `Origin\|ICMS\|IBS\|CBS\|TaxWarn`: só vieram `SBQQ__OriginalX` (nativos, sem relação) |
| IPI por linha | Sim, fórmulas | retrieve: `SBQQ__QuoteLine__c.IPIRate__c` (`SBQQ__Product__r.IPIRate__c`, percentual 18,2), `IPIAmount__c` (`SBQQ__PartnerPrice__c * SBQQ__Product__r.IPIRate__c`, moeda 18,6), `Total_sem_IPI__c` (`SBQQ__Quantity__c * SBQQ__ListPrice__c`, moeda 18,2) |
| UF da filial na cotação | Sim, fórmula | `SBQQ__Quote__c.BranchState__c` = `TEXT(SBQQ__Opportunity2__r.Branch__r.Address__StateCode__s)`. `Opportunity.Branch__c` é lookup para `Branch__c` (describe); `Branch__c.Address__StateCode__s` é picklist (código de UF) |
| Total de IPI na cotação | Sim, fórmula | `SBQQ__Quote__c.IPI__c` = `SBQQ__Opportunity2__r.SBQQ__PrimaryQuote__r.Quote__r.Tax` (lê o `Tax` da cotação padrão, alimentado pelo sync) |
| UF do cliente | Parcial | `Account.BillingState` é texto livre (80), **sem picklist de estado/país** (describe). `SBQQ__Quote__c` tem `SBQQ__BillingState__c` (texto, nativo) |
| Totais de IBS e CBS, total com IBS e CBS | Não | campos propostos ausentes (ver linha 2) |
| Regras de preço, modelo "Eplast" | Não na dev (seção 0) | contagens 0 |
| Agente Agentforce `SFAgent2` | Não tocado: a demanda não é de assistente | não consultado |
| Marketing Cloud Connect (`et4ae5`) | Instalado (523 classes, objetos como `et4ae5__Automated_Send__c`); **a demanda não toca marketing**, sem seção de preparação do MC | `SELECT COUNT(Id) FROM ApexClass WHERE NamespacePrefix='et4ae5'`; `EntityDefinition` |
| Campos CPQ de imposto nativos | Existem, sem uso na demanda | `SBQQ__TaxCode__c`, `SBQQ__Taxable__c` em `Product2` e `SBQQ__QuoteLine__c` (describe). Decisão de reaproveitar ou ignorar é do design |

## 2. O que será tocado

| Componente | Situação na dev | Prova |
|---|---|---|
| `Product2` (campo novo `GoodsOrigin__c`) | `ProtheusId__c` (string) e `IPIRate__c` (percent) existem; origem não | describe |
| `SBQQ__QuoteLine__c` (10 campos novos) | objeto existe; nenhum campo novo existe | describe |
| `SBQQ__Quote__c` (6 campos novos) | objeto existe; nenhum campo novo existe | describe |
| `ICMSRate__c`, `IBSCBSRate__c` | não existem | EntityDefinition |
| Regras de preço, consultas, modelo de documento | objetos `SBQQ__PriceRule__c`, `SBQQ__PriceCondition__c`, `SBQQ__PriceAction__c`, `SBQQ__LookupQuery__c`, `SBQQ__QuoteTemplate__c` existem, vazios | EntityDefinition e COUNT |
| `Account` e `Opportunity` | só leitura (`BillingState`, `Branch__c`) | decisão da análise (PA-12) |

Nenhum campo existente tem a descrição lida neste recon; campo novo sai com `Description` (achado 4 do assessment).

## 3. Automação concorrente

Flows ativos (todos ativos = última versão, uma versão ativa por Flow). Prova: `SELECT ApiName, TriggerObjectOrEventLabel, TriggerType, ActiveVersionId, LatestVersionId FROM FlowDefinitionView WHERE IsActive=true LIMIT 200` e retrieve em `/tmp/recon`.

| Objeto | Automação | Evento | Lê ou grava algo que a demanda toca? |
|---|---|---|---|
| `SBQQ__QuoteLine__c` | Flow `QuoteLineCPQFlow` (API 60.0) | after save, criar e atualizar | Lê `SBQQ__ListPrice__c`, `SBQQ__NetPrice__c`, `SBQQ__PricebookEntryId__c` e grava `QuoteLineItem` (cotação padrão). **Não lê nenhum campo novo.** Pela decisão da demanda (sem espelho), não muda |
| `SBQQ__QuoteLine__c` | Flow `DeleteLineItemCPQFlow` | before delete | Não toca campo da demanda (só o nome foi conferido) |
| `SBQQ__QuoteLine__c` | Triggers `SBQQ.QuoteLineBefore`, `QuoteLineAfter` | ativos | Motor de cálculo do CPQ: é onde as regras de preço rodam e gravam os campos novos |
| `SBQQ__Quote__c` | Flow `CPQQuoteFlow` (60.0, `Quote`/`SBQQ__Quote__c`, criar e atualizar) | after save | Lê `SBQQ__BillingState__c` e `SBQQ__ShippingState__c` e grava a cotação padrão |
| `SBQQ__Quote__c` | Triggers `SBQQ.QuoteBefore`, `QuoteAfter` | ativos | Roll-ups novos recalculam por aqui |
| `Quote` (padrão) | Flow `Quote_AfterUpdate_SyncToCPQ` (61.0, after update) | after save | Lê `BillingState`, `ShippingState`; grava `SBQQ__Quote__c`. Sem relação com campo novo |
| `QuoteLineItem` | Flow `QuoteLineItemFlowCreatedOrUpdated` (60.0) e platform events `EventQuoteLineItemUpdated`, `EventQuoteUpdated` | after save | Lê `PricebookEntry.UnitPrice`; não toca campo novo |
| `Product2` | Flow `ProductFlowNewOrUpdated` (59.0, after save, criar e atualizar) | after save | Mantém saldos de unidade principal e secundária (elementos `UpdateMainUnitBalance`, `UpdateSecondUnitBalance`) **no próprio produto**. Roda a cada `POST`/`PATCH` da TOTVS; o campo novo de origem não entra nele, mas o flow dispara junto na integração |
| `Product2` | Triggers `SBQQ.ProductBefore`, `ProductAfter` | ativos | Nativos do CPQ |
| `Product2` | Validation rules ativas: `Include_or_Exclude_Maintenance`, `RecurringChargeTypeMustHaveBillingType`, `Term_schedule_requires_subscription`, `Validate_billing_frequency`, `Validate_billing_type`, `ConverterRequiredIfHasQuantity` | save | Fórmulas não lidas; nomes sugerem cobrança recorrente e conversão. Não consta que toquem a origem, **fórmula não confirmada** (ver seção 8) |
| `SBQQ__QuoteLine__c` | Validation rules ativas: `Additional_discount_percent_or_amount`, `Invalid_Subscription_Term`, `Markup_percent_or_amount`, `RecurringChargeTypeMustHaveBillingType`, `Validate_billing_frequency`, `Validate_billing_type` | save | Idem: fórmulas não lidas |
| `SBQQ__Quote__c` | Validation rules: `End_Date_Before_Start_Date` (ativa), `Invalid_Subscription_Term` (ativa), `CreateQuoteLineItemWithoutPaymentTerm` (ativa), `Invalid_First_Segment_Term_End_Date` (inativa) | save | Idem |
| `Opportunity` (pai da cotação) | Flows `Oportunidade_Industria`, `OpportunityFlow`, `Opportunity_AfterSave_ClassificaConta`, `Opportunity_AfterSave_CriaCasoPosVendas`, `Opportunity_BeforeSave_QualificaOportunidade`; trigger custom `OpportunityTrigger` e do CPQ | save | A demanda não grava em `Opportunity`. O valor da oportunidade não muda (IBS e CBS fora do preço líquido, seção 2.1 do insumo), então o pai não é regravado pela solução |
| `Account` | `AccountTrigger` (Protheus/BrasilAPI), Flows `AccountTriggered`, `UpdateParentAccountUsedLimit` | save | Só leitura; **nenhuma gravação em Account** (CLAUDE.md do cliente) |
| `Order` | Flows `Order`, atribuição de id externo, `OrderScheduledFlow`; classe `OrderAdapter` | — | O insumo diz que o pedido não muda; cenário 14 do insumo prova. `OrderAdapter` não foi relido neste recon |

Pontos para o arquiteto:
- As regras de preço do CPQ rodam dentro do cálculo do `SBQQ__QuoteLine__c`; gravar nos campos novos não dispara `QuoteLineCPQFlow` com efeito sobre os campos novos, mas **todo salvamento de linha já dispara o Flow** (after save). Roll-ups novos na cotação regravam `SBQQ__Quote__c` e disparam `CPQQuoteFlow`: contagem de automações por salvamento de cotação com linhas: 4 triggers CPQ + 2 Flows em `SBQQ__Quote__c`/`Quote` + 1 Flow por linha. Não medi CPU (dev sem cotação).
- Roll-up summary no mestre-detalhe só vale se `SBQQ__Quote__c` for pai em mestre-detalhe de `SBQQ__QuoteLine__c`. **Não confirmei o tipo de relacionamento** (ver seção 8): o design não deve assumir roll-up nativo sem checar.
- `IPIAmount__c` usa `SBQQ__PartnerPrice__c` e não o preço de lista. O insumo (2.1) afirma que o valor do IPI por unidade fica em `IPIAmount__c`; a fórmula na dev confirma o campo, mas **a equivalência entre `SBQQ__PartnerPrice__c` e o preço líquido não foi provada** sem cotação.

## 4. Volume e dados de teste

Ver seção 0. Resumo: 1042 produtos e 35681 entradas de catálogo (dado real copiado, só contagem); 0 cotações, linhas, oportunidades, filiais. Conta: 2 registros, sem UF de cobrança. O produto tem `ProtheusId__c` em todos os 1042, então a carga de origem por arquivo cabe pela chave externa. Dado de teste: fixtures `opportunity.apex` e `conta-oportunidade-ganha.apex` (Filial, Conta, Oportunidade) servem de base; cotação do CPQ precisa de fixture nova. Conta passa pela `AccountTrigger`: usar `TriggerUtility.bypassTrigger`.
Usuário de teste da Konecta (regra 6): `SELECT Id, IsActive, Profile.Name FROM User WHERE Username LIKE '<conta de serviço Konecta>%'` retornou 2 usuários; ativo: `005bJ00000piKAaQAM` (perfil Administrador do sistema); inativo: `005bJ00000hBJmYQAW`.
Licenças (`UserLicense`): `Salesforce` 14 de 14 usadas (**sem licença livre para criar usuário de perfil comercial na dev**); `Salesforce Integration` 5, 1 usada. O cenário "perfil sem permissão não edita a tabela" precisa de usuário existente ou de permission set sobre o usuário de teste.

## 5. Permissões

| Pergunta | Achado | Prova |
|---|---|---|
| Quem edita `Product2` | Perfis Administrador do sistema, `Pricing`, e permission sets `Protheus`, `SteelBrickCPQStandardObjectsAccess`, `Modify_All`, `CommerceUsers`, `GeneralUsers` entre outros (lista cortada em 40 linhas) | `ObjectPermissions` com `SobjectType='Product2' AND PermissionsEdit=true` |
| Usuário da integração de produtos | O permission set **`Protheus`** tem leitura e edição em `Product2` e está atribuído a **1** usuário, de perfil "Salesforce API Only System Integrations". É o candidato a ser quem grava produto, **sem prova de que é o usuário usado pela API da TOTVS** | `PermissionSetAssignment` agrupado por perfil (só contagem e nome do perfil) |
| FLS do `Protheus` em `Product2` | Tem permissão de edição de campo explícita nos campos de `Product2` (lista inclui muitos `SBQQ__*`): campo novo **não herda** acesso; o build precisa dar FLS no permission set `Protheus` ao `GoodsOrigin__c` | `FieldPermissions WHERE Parent.Name='Protheus' AND SobjectType='Product2'` |
| Quem edita IPI por perfil | dezenas de perfis com edição de `Product2.IPIRate__c` | `FieldPermissions` (cortado em 20) |
| Permission set de tabela de ICMS | não existe (`Name LIKE '%ICMS%' OR '%Fiscal%'` retornou 0) | `COUNT()` em `PermissionSet` |
| OWD das tabelas novas | n/a (objetos novos); o design define | — |
| Perfis comerciais duplicados | achado 7 do assessment: permissão por permission set, nenhum perfil alterado | assessment |

## 6. Impacto cruzado

### 6.1 Quem usa o que vai mudar
| Componente | Referências | Prova |
|---|---|---|
| `IPIAmount__c`, `Total_sem_IPI__c`, `IPIRate__c`, `BranchState__c` | No retrieve de recon, só eles mesmos e o relacionamento `SBQQ__Product__r.IPIRate__c`; os 5 Flows retrieved **não** os citam. Nenhum uso no repositório | grep nos arquivos retrieved e em `force-app/` |
| Referências em layouts, relatórios, documento do CPQ, regras de preço | **Sem referência encontrada pela consulta**: `MetadataComponentDependency` não é suportada nesta org (`sObject type ... is not supported`), então a resposta é "não consegui consultar", não "não é usado" | `sf data query` padrão e `-t` |

A demanda não altera nem renomeia campo existente; só a coluna "Valor IPI" do documento passa a "IPI unitário" (rótulo no modelo, que não existe na dev).

### 6.2 Dev × QA
Não executável: só `sbx-eplast-dev` está conectada (`sf org list`). Diferenças já sabidas por outras fontes: o insumo cita 3 regras ativas e o modelo "Eplast" na QAS; a dev tem 0 (medido). Lista de validation rules, Flows e triggers da QAS: **não comparada**.

| Item | Dev (medido) | QAS |
|---|---|---|
| Regras de preço | 0 | 3 (segundo o insumo, não confirmado por mim) |
| Modelo de documento | 0 | "Eplast" (segundo o insumo) |
| Cotações e linhas | 0 | linhas reais existem (insumo 2.1) |

### 6.3 Outras demandas
Preflight: nenhuma. Demandas anteriores do cliente na pasta (EPLAST-25 a 49 e 61): não foi feito levantamento de componentes em comum além do preflight. A EPLAST-63 (fase 2) é futura e vai tocar a integração e a segurança do Protheus; ordem: esta primeiro.

### 6.4 O que precisa existir para testar
| Item | Estado | Prova |
|---|---|---|
| Licença livre (perfil comercial) | `Salesforce` 14/14: não há | `UserLicense` |
| Fixture de cotação CPQ | não existe | `fixtures/` |
| Filiais SP, GO e ES (filial `Branch__c`) | 0 registros; `conta-oportunidade-ganha.apex` cria filial | COUNT e README |
| UF de cobrança nas contas | as 2 contas existentes estão sem UF | GROUP BY |

## 7. Agente Agentforce
A demanda não toca agente. `SFAgent2` não foi mapeado.

## 8. O que não consegui confirmar
- **QAS:** não conectada. Não comparei validation rules, Flows, triggers e campos; não confirmei as 3 regras de preço, o modelo "Eplast" nem o conteúdo real das linhas.
- **PIS e COFINS (P-B2):** não é questão de org; segue aberta (prazo 11/12). Não afeta o recon.
- **Fórmulas das validation rules** de `Product2`, `SBQQ__QuoteLine__c`, `SBQQ__Quote__c`: só nomes e status lidos; não verifiquei se alguma barra um `PATCH` da integração ou o salvamento de linha com campo novo vazio.
- **Tipo de relacionamento** `SBQQ__QuoteLine__c` para `SBQQ__Quote__c` (mestre-detalhe ou lookup) e se os roll-ups propostos são nativos.
- **`SBQQ__PartnerPrice__c`** (base do `IPIAmount__c`): não confirmei a relação com o preço líquido, sem linha para ler.
- **Usuário que a TOTVS usa** na API REST de produtos: o permission set `Protheus` tem 1 atribuído em perfil de integração, mas não identifiquei o usuário nem sua conexão.
- **Dependências** (relatórios, layouts, documento): `MetadataComponentDependency` indisponível.
- **Formato dos valores de `Account.BillingState`** (sigla ou nome por extenso): as 2 contas da dev estão sem valor; só a QAS, com dado real, responderia (por GROUP BY agregado). O design de `DestinationState__c` ("em maiúsculas") depende disso.
- **`OrderAdapter`**, `Quote.Tax` (quem preenche), `Protheus__mdt`: não lidos.
- **CPU e limites** por salvamento de cotação com muitas linhas: sem dado de cotação para medir; contagem de automações na seção 3.
- **Descrição de campos existentes** e `Opportunity.TaxAnalysis__c` (levantado pela análise): não lidos neste recon.
