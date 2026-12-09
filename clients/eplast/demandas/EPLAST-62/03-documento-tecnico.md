# Documento técnico – EPLAST-62: IBS e CBS nas cotações do CPQ (fase 1)

**Cliente:** Eplast · **Versão:** 2026-12-09 · **Design:** `03-design.md` · **Org de construção:** `sbx-eplast-dev`

## 1. Resumo

A cotação do CPQ mostra o IPI, mas não IBS e CBS. O ICMS vem embutido no preço de lista do catálogo, e a base de IBS e CBS é o valor sem ICMS (e, em 2026, sem PIS e COFINS); o Salesforce não sabe a alíquota de ICMS de nenhuma venda.

Duas tabelas novas, editáveis pela Eplast, guardam as alíquotas de ICMS (UF da filial × UF de cobrança, com vigência) e de IBS, CBS, PIS e COFINS (por vigência). Sete regras de preço do CPQ buscam as alíquotas, aplicam os 4% do importado pela origem do produto e gravam na linha alíquota de ICMS, preço sem ICMS, base, CBS, IBS estadual e municipal; roll-ups e fórmulas fecham os totais da cotação. Sem Flow e sem Apex; pedido, IPI, total de hoje e valor da oportunidade não mudam.

| Quem | O que faz |
| --- | --- |
| Dev Salesforce (builder) | Metadata (objetos, campos, permission sets, layouts, field set, visões de lista), configuração do CPQ na dev, scripts de carga, fixture de cotação |
| Protheus (TOTVS, Luiz) | Enviar `GoodsOrigin__c` na API de produtos (seção 6), 4 h depois de o campo existir na QAS |
| Fiscal da Eplast | Valores das tabelas de ICMS e de IBS/CBS/PIS/COFINS; manutenção depois |
| Consultor (Konecta) | Carga da configuração do CPQ e das tabelas na QAS e em produção, alteração do modelo "Eplast", atribuição de permission sets, implantação e ativação em produção |

## 2. Contexto na org

| Fato | Onde |
| --- | --- |
| `SBQQ__QuoteLine__c.SBQQ__Quote__c` é mestre-detalhe | `FieldDefinition`, design 2026-12-09 |
| Linha: `SBQQ__ListPrice__c` e `SBQQ__NetPrice__c` moeda (12,2); `SBQQ__Quantity__c` número (10,2); `SBQQ__NetTotal__c` e `SBQQ__ListTotal__c` fórmula; `SBQQ__Product__c` lookup | `FieldDefinition` |
| Linha: `IPIRate__c` (fórmula `SBQQ__Product__r.IPIRate__c`), `IPIAmount__c`, `Total_sem_IPI__c` (fórmulas) | `02-recon.md` §1 |
| Cotação: `BranchState__c` (fórmula, UF da filial), `SBQQ__Account__c` (lookup), `SBQQ__NetAmount__c` e `SBQQ__ListAmount__c` (roll-up SUM), `SBQQ__LineItemCount__c` (roll-up COUNT), `SBQQ__StartDate__c` (data), `IPI__c` (fórmula). 6 roll-ups custom hoje | `FieldDefinition` |
| `Account.BillingState` texto (80), sem picklist de estado | `02-recon.md` §1 |
| `Product2.ProtheusId__c` texto (255), id externo; `IPIRate__c` percentual (14,4); 1042 produtos, 988 ativos, todos com `ProtheusId__c` | `FieldDefinition`; recon §0 |
| Página da cotação `Cota_o_P_gina_de_registro2` usa `force:detailPanel` → layout `Quote Layout` (único) | retrieve da FlexiPage, design |
| Field sets da linha (namespace SBQQ): `LineEditor`, `SegmentedLineEditor`, `StandardLineItemDrawer`, `SummaryFields` e outros | `FieldSet` |
| Layouts de produto: `CPQ Product Layout`, `Product Layout` | `Layout` |
| Nenhum GlobalValueSet de UF | `GlobalValueSet` |
| Dev: 0 regras de preço, 0 modelos, 0 cotações, 0 filiais, 0 oportunidades | recon §0 |
| Automação no salvamento: `QuoteLineCPQFlow` (linha, after save), `CPQQuoteFlow`, `Quote_AfterUpdate_SyncToCPQ`, `QuoteLineItemFlowCreatedOrUpdated`, `ProductFlowNewOrUpdated`, triggers `SBQQ.*` | recon §3 |
| Validation rule `Product2.ConverterRequiredIfHasQuantity`: exige `QuantityConverter__c` se `MainUnitBalance__c` ou `SecondUnitBalance__c` preenchidos | fórmula lida, design |
| Permission set `Protheus`: edição em `Product2`, FLS explícita, 1 usuário de perfil de integração | recon §5 |
| `Opportunity.TaxAnalysis__c` é caixa de seleção ("Análise Fiscal"), sem relação | `FieldDefinition` |

## 3. Arquitetura alvo

```mermaid
flowchart LR
  P[Protheus / TOTVS] -- "PATCH Product2 por ProtheusId__c\n+ GoodsOrigin__c (0-8)" --> PR[Product2]
  F[Fiscal Eplast] -- "edita" --> T1[ICMSRate__c]
  F -- "edita" --> T2[IBSCBSRate__c]
  Q[SBQQ__Quote__c\nBranchState__c, DestinationState__c,\nTaxReferenceDate__c] --> R[Motor do CPQ\nregras IBSCBS 01-07\nAfter Calculate]
  PR -- "GoodsOrigin__c (fórmula na linha)" --> R
  T1 -- "consulta por UF x UF x data" --> R
  T2 -- "consulta por data" --> R
  R -- "grava campos" --> L[SBQQ__QuoteLine__c]
  L -- "roll-up" --> Q2[Totais na cotação\nTotalIBS, TotalCBS, TotalWithIBSCBS]
  Q2 --> D[Modelo Eplast / Quote Layout]
  L -- "sem mudança" --> OA[QuoteLineCPQFlow / OrderAdapter]
```

| Componente | Tipo | Novo, alterado ou nova versão | API name |
| --- | --- | --- | --- |
| UFs do Brasil | GlobalValueSet | novo | `BrazilianState` |
| Tabela de ICMS | CustomObject + CustomTab + ListView + ValidationRule | novo | `ICMSRate__c` |
| Tabela de IBS, CBS, PIS e COFINS | CustomObject + CustomTab + ValidationRule | novo | `IBSCBSRate__c` |
| Origem da mercadoria | CustomField | novo | `Product2.GoodsOrigin__c` |
| Produtos ativos sem origem | ListView | novo | `Product2.Active_Without_Origin` |
| Campos de cálculo (16) | CustomField | novo | `SBQQ__QuoteLine__c.*` (seção 4.4) |
| Campos da cotação (9) | CustomField | novo | `SBQQ__Quote__c.*` (seção 4.5) |
| Cotações com aviso | ListView | novo | `SBQQ__Quote__c.IBSCBS_Warning` |
| Editor de linhas | FieldSet (CPQ) | alterado | `SBQQ__QuoteLine__c.SBQQ__LineEditor` |
| Página da cotação | Layout | alterado | `SBQQ__Quote__c-Quote Layout` |
| Layouts de produto | Layout | alterado | `Product2-CPQ Product Layout`, `Product2-Product Layout` |
| Permission sets da demanda | PermissionSet | novo (3) | `PS_Comercial_ImpostosCotacao`, `PS_Fiscal_TabelaImpostos`, `PS_Fiscal_OrigemProduto` |
| Permission set da integração | PermissionSet | alterado | `Protheus` |
| Regras de preço | Registros CPQ | novo (7) | `IBSCBS 01` … `IBSCBS 07` |
| Modelo de documento | Registros CPQ | alterado (QAS/produção); sintético na dev | "Eplast" |
| Scripts de carga | Arquivos na pasta da demanda | novo | `carga/` (seção 7) |
| Fixture de cotação | Script Apex anônimo | novo | `fixtures/cotacao-cpq-ibscbs.apex` |

## 4. Modelo de dados e acesso

Todo objeto e campo novo sai com `description` e `inlineHelpText`. Percentuais do Salesforce guardam 12 para 12%; nas fórmulas das ações, dividir por 100.

### 4.1 `BrazilianState` (GlobalValueSet, novo)
27 valores, API name e rótulo = sigla: AC, AL, AP, AM, BA, CE, DF, ES, GO, MA, MT, MS, MG, PA, PB, PR, PE, PI, RJ, RN, RS, RO, RR, SC, SP, SE, TO. Ordenado.

### 4.2 `ICMSRate__c` (objeto, novo)
Rótulo "Alíquota de ICMS". Name: auto-número `ICMS-{0000}`. Compartilhamento: Leitura pública. Sem relatório, histórico em Rate__c, BaseReduction__c, StartDate__c, EndDate__c (histórico de campo ligado).

| Campo | Tipo | Obrigatório | Valores / observação |
| --- | --- | --- | --- |
| `OriginState__c` | Picklist restrita (`BrazilianState`) | sim | UF da filial |
| `DestinationState__c` | Picklist restrita (`BrazilianState`) | sim | UF de cobrança. Mesmo estado: origem = destino |
| `Rate__c` | Percentual (3,2) | sim | Alíquota final do par; ES × ES = 7 (resposta 7) |
| `BaseReduction__c` | Percentual (3,2) | não | Vazio sem benefício |
| `IsBenefit__c` | Caixa de seleção | — | padrão falso |
| `BenefitDescription__c` | Texto (255) | não | conferência do fiscal |
| `StartDate__c` | Data | sim | início da vigência |
| `EndDate__c` | Data | sim | padrão `DATE(2099,12,31)` (PD-6) |

Validation rule `EndDateAfterStartDate`: `EndDate__c < StartDate__c` → "O fim da vigência não pode ser antes do início." ListView `Current`: `StartDate__c <= TODAY` e `EndDate__c >= TODAY`, colunas origem, destino, alíquota, redução, benefício.

### 4.3 `IBSCBSRate__c` (objeto, novo)
Rótulo "Alíquota de IBS e CBS". Name: auto-número `IBSCBS-{0000}`. Leitura pública. Histórico de campo ligado nas alíquotas.

| Campo | Tipo | Obrigatório | Observação |
| --- | --- | --- | --- |
| `StartDate__c`, `EndDate__c` | Data | sim | fim padrão 31/12/2099 |
| `CBSRate__c` | Percentual (3,4) | sim | 2026: 0,9 |
| `IBSStateRate__c` | Percentual (3,4) | sim | 2026: 0,1 |
| `IBSMunicipalRate__c` | Percentual (3,4) | sim | 2026: 0 |
| `PISRate__c` | Percentual (3,4) | sim, padrão 0 | 2026: valor da Eplast (P-B2); 2027: 0 |
| `COFINSRate__c` | Percentual (3,4) | sim, padrão 0 | idem |
| `PISCOFINSRate__c` | Fórmula percentual (3,4) | — | `PISRate__c + COFINSRate__c` |
| `PISCOFINSIncludesICMS__c` | Caixa de seleção | — | padrão falso = PIS e COFINS sobre o preço sem ICMS (PD-1) |

Validation rule `EndDateAfterStartDate`, igual à 4.2.

### 4.4 `SBQQ__QuoteLine__c` (16 campos novos)

| Campo | Tipo | Preenchido por |
| --- | --- | --- |
| `GoodsOrigin__c` | Fórmula texto: `TEXT(SBQQ__Product__r.GoodsOrigin__c)` | fórmula |
| `ICMSRate__c` | Percentual (3,2) | regras 02 e 03 |
| `ICMSBaseReduction__c` | Percentual (3,2) | regras 02 e 03 |
| `ICMSEffectiveRate__c` | Percentual (3,4) | regras 05/06 |
| `NetPriceExICMS__c` | Moeda (12,6) | regras 05/06 |
| `IBSCBSBase__c` | Moeda (16,2) | regras 05/06 |
| `CBSRate__c`, `IBSStateRate__c`, `IBSMunicipalRate__c`, `PISCOFINSRate__c` | Percentual (3,4) | regra 04 |
| `PISCOFINSIncludesICMS__c` | Caixa de seleção | regra 04 |
| `CBSAmount__c`, `IBSStateAmount__c`, `IBSMunicipalAmount__c`, `IBSAmount__c` | Moeda (16,2) | regras 05/06 |
| `TaxWarning__c` | Texto (255) | regra 07 |

### 4.5 `SBQQ__Quote__c` (9 campos novos)

| Campo | Tipo | Definição |
| --- | --- | --- |
| `DestinationState__c` | Fórmula texto | `UPPER(TRIM(SBQQ__Account__r.BillingState))` |
| `IsInterstateSale__c` | Fórmula caixa de seleção | `AND(NOT(ISBLANK(BranchState__c)), NOT(ISBLANK(DestinationState__c)), BranchState__c <> DestinationState__c)` |
| `TaxReferenceDate__c` | Fórmula data | `DATEVALUE(CreatedDate)` (PD-2) |
| `TotalIBS__c` | Roll-up SUM de `IBSAmount__c` | — |
| `TotalCBS__c` | Roll-up SUM de `CBSAmount__c` | — |
| `TaxWarningLines__c` | Roll-up COUNT de linhas, filtro `TaxWarning__c` diferente de vazio | — |
| `TotalWithIBSCBS__c` | Fórmula moeda (16,2), em branco tratado como em branco | `IF(OR(TaxWarningLines__c > 0, SBQQ__LineItemCount__c = 0), NULL, SBQQ__NetAmount__c + TotalIBS__c + TotalCBS__c)` |
| `TaxWarningMessage__c` | Fórmula texto | `IF(TaxWarningLines__c > 0, TEXT(TaxWarningLines__c) & " linha(s) sem cálculo de IBS e CBS: confira a origem do produto, a UF de cobrança do cliente e as tabelas de alíquotas.", "")` |
| `TaxInformativeNote__c` | Fórmula texto | `IF(TaxReferenceDate__c < DATE(2027,1,1), "Em 2026 os valores de IBS e CBS são apenas informativos.", "")` |

### 4.6 `Product2.GoodsOrigin__c` (novo)
Picklist **restrita**, não obrigatória. API name = dígito; rótulo: `0 - Nacional`, `1 - Estrangeira, importação direta`, `2 - Estrangeira, adquirida no mercado interno`, `3 - Nacional, conteúdo de importação acima de 40% e até 70%`, `4 - Nacional, processo produtivo básico`, `5 - Nacional, conteúdo de importação até 40%`, `6 - Estrangeira, importação direta, sem similar nacional`, `7 - Estrangeira, mercado interno, sem similar nacional`, `8 - Nacional, conteúdo de importação acima de 70%`. Nos dois layouts de produto, somente leitura.

### 4.7 Telas
- `SBQQ__LineEditor`: incluir, depois das colunas de IPI, `ICMSRate__c`, `NetPriceExICMS__c`, `IBSAmount__c`, `CBSAmount__c`, `TaxWarning__c`.
- `Quote Layout`: seção nova "Impostos (informativo)", 2 colunas, somente leitura: `TotalIBS__c`, `TotalCBS__c`, `TotalWithIBSCBS__c`, `TaxWarningLines__c`, `TaxWarningMessage__c`, `TaxInformativeNote__c`.
- ListView `SBQQ__Quote__c.IBSCBS_Warning`: `TaxWarningLines__c > 0`. ListView `Product2.Active_Without_Origin`: `IsActive = true` e `GoodsOrigin__c` vazio.

### 4.8 Acesso

| Permission set | Objetos | Campos | Abas |
| --- | --- | --- | --- |
| `PS_Comercial_ImpostosCotacao` (novo) | `ICMSRate__c`, `IBSCBSRate__c`: leitura | Cotação (9): leitura. Linha (15 gravados): leitura e edição; `GoodsOrigin__c` da linha: leitura. `Product2.GoodsOrigin__c`: leitura. Campos das tabelas: leitura | visíveis |
| `PS_Fiscal_TabelaImpostos` (novo) | as duas tabelas: ler, criar, editar (sem excluir) | todos das tabelas: edição; cotação, linha e origem: leitura | visíveis |
| `PS_Fiscal_OrigemProduto` (novo) | `Product2`: leitura e edição | `Product2.GoodsOrigin__c`: edição | — |
| `Protheus` (alterado) | sem mudança | + `Product2.GoodsOrigin__c`: leitura e edição | — |

Nenhum perfil alterado. Atribuição a pessoas é passo manual (seção 9).

## 5. Lógica e automações

**Gatilho:** cálculo do CPQ (editor de linhas, botão calcular, recálculo em segundo plano depois de DML em linha). Não é automação de salvamento. Todas as regras: `SBQQ__TargetObject__c` = Calculator, `SBQQ__EvaluationEvent__c` = After Calculate, `SBQQ__ConditionsMet__c` = All (salvo onde indicado), `SBQQ__Active__c` = verdadeiro, ordem de avaliação conforme a tabela. "Vazio" na ação = sem valor (null).

| Ordem | Regra | Consulta / condições | Ações (campo da linha ← valor) |
| --- | --- | --- | --- |
| 10 | `IBSCBS 01 - Limpar` | sem condição | os 15 campos gravados ← vazio |
| 20 | `IBSCBS 02 - Buscar ICMS` | objeto de consulta `ICMSRate__c`. Consultas: `OriginState__c` = cotação `BranchState__c`; `DestinationState__c` = cotação `DestinationState__c`; `StartDate__c` ≤ cotação `TaxReferenceDate__c`; `EndDate__c` ≥ cotação `TaxReferenceDate__c` | `ICMSRate__c` ← `Rate__c`; `ICMSBaseReduction__c` ← `BaseReduction__c` |
| 30 | `IBSCBS 03 - ICMS importado` | condição avançada `1 AND 2 AND (3 OR 4 OR 5 OR 6)`: (1) cotação `IsInterstateSale__c` = verdadeiro; (2) linha `ICMSRate__c` diferente de vazio; (3–6) linha `GoodsOrigin__c` = 1 / 2 / 3 / 8 | `ICMSRate__c` ← 4; `ICMSBaseReduction__c` ← 0 |
| 40 | `IBSCBS 04 - Buscar IBS e CBS` | objeto `IBSCBSRate__c`. Consultas: `StartDate__c` ≤ e `EndDate__c` ≥ cotação `TaxReferenceDate__c` | `CBSRate__c`, `IBSStateRate__c`, `IBSMunicipalRate__c`, `PISCOFINSRate__c`, `PISCOFINSIncludesICMS__c` ← campos homônimos |
| 50 | `IBSCBS 05 - Calcular (PIS/COFINS sem ICMS)` | linha `GoodsOrigin__c` ≠ vazio; cotação `DestinationState__c` ≠ vazio; linha `ICMSRate__c` ≠ vazio; linha `CBSRate__c` ≠ vazio; linha `PISCOFINSIncludesICMS__c` = falso | fórmulas abaixo, base S |
| 60 | `IBSCBS 06 - Calcular (PIS/COFINS com ICMS)` | iguais, com `PISCOFINSIncludesICMS__c` = verdadeiro | fórmulas abaixo, base C |
| 70 | `IBSCBS 07 - Aviso` | condições atendidas: **Any**: linha `GoodsOrigin__c` = vazio; cotação `DestinationState__c` = vazio; linha `ICMSRate__c` = vazio; linha `CBSRate__c` = vazio | `TaxWarning__c` ← "IBS e CBS não calculados: falta origem do produto, UF de cobrança do cliente ou alíquota cadastrada para a UF e a data." e os campos de valor (`ICMSEffectiveRate__c`, `NetPriceExICMS__c`, `IBSCBSBase__c`, `CBSAmount__c`, `IBSStateAmount__c`, `IBSMunicipalAmount__c`, `IBSAmount__c`) ← vazio |

Fórmulas das ações (regras 05/06). Escrever cada ação a partir das entradas, sem depender de outra ação da mesma regra. `ef` = `ICMSRate__c/100 * (1 - BLANKVALUE(ICMSBaseReduction__c,0)/100)`; `P` = `SBQQ__ListPrice__c`; `Q` = `SBQQ__Quantity__c`; `pc` = `PISCOFINSRate__c/100`.

| Campo | Fórmula |
| --- | --- |
| `ICMSEffectiveRate__c` | `ef * 100` |
| `NetPriceExICMS__c` | `ROUND(P * (1 - ef), 6)` |
| `IBSCBSBase__c` base S | `ROUND(Q * P * (1 - ef) * (1 - pc), 2)` |
| `IBSCBSBase__c` base C | `ROUND(Q * (P * (1 - ef) - P * pc), 2)` |
| `CBSAmount__c` | `ROUND(<base> * CBSRate__c / 100, 2)` com `<base>` = a expressão da base sem o `ROUND` externo arredondada a 2 casas, igual à gravada |
| `IBSStateAmount__c` | idem com `IBSStateRate__c` |
| `IBSMunicipalAmount__c` | idem com `IBSMunicipalRate__c` |
| `IBSAmount__c` | soma das duas expressões anteriores |

**Primeira hora do build (R2 do design):** confirmar que a fórmula de ação aceita `ROUND` e `BLANKVALUE`, e que a consulta copia o campo fórmula `PISCOFINSRate__c`. Se não: (a) fórmula na linha como fonte (`SBQQ__ValueField__c`); (b) copiar `PISRate__c` e `COFINSRate__c` em dois campos da linha. Nenhum dos dois volta ao gate; registrar no plano de build.

**Erro:** regra não acha dado → regra 07 escreve o aviso e os valores ficam vazios. Nenhuma regra grava zero no lugar de vazio.

**Automação que já roda no mesmo objeto e evento** (salvamento): `QuoteLineCPQFlow` e triggers `SBQQ.QuoteLine*` na linha; roll-ups e `CPQQuoteFlow`, `SBQQ.Quote*` na cotação. Nada novo entra nesses eventos; os roll-ups novos entram no recálculo que já acontece. **Nenhum Flow ou classe ganha versão nova.**

## 6. Integrações

**Hoje:** a TOTVS grava produto pela API REST padrão (`POST /services/data/v60.0/sobjects/Product2/` e `PATCH /services/data/v60.0/sobjects/Product2/ProtheusId__c/<código>`), com o usuário que tem o permission set `Protheus`. Não há código do Salesforce no meio (resposta do Luiz, 09/12).

**Depois:** a mesma chamada leva também `GoodsOrigin__c`. Direção: o Protheus chama o Salesforce. Síncrono, por produto. Nada muda no pedido (`OrderAdapter`).

- **Chave:** `ProtheusId__c` (texto, id externo), como hoje.
- **Campo:** `GoodsOrigin__c`, texto com **um dígito** de `0` a `8` (API name da picklist). Sem descrição, sem zero à esquerda, sem espaço. Produto sem origem: **omitir o campo** ou enviar `null`; nunca `""`.
- **Exemplo (valores fictícios):**

```http
PATCH /services/data/v60.0/sobjects/Product2/ProtheusId__c/TESTE62-0001
Content-Type: application/json

{ "Name": "Produto de teste 62", "IPIRate__c": 9.75, "GoodsOrigin__c": "1" }
```

| Resposta | Significado | O que a TOTVS faz |
| --- | --- | --- |
| 204 (PATCH em produto existente) / 201 (criação) | gravado | nada |
| 400 `INVALID_OR_NULL_FOR_RESTRICTED_PICKLIST` | origem fora de 0–8: **o produto inteiro não é gravado** | registra o erro e corrige o cadastro no Protheus; reenvia |
| 400 `INVALID_FIELD` em `GoodsOrigin__c` | campo ainda não implantado naquela org ou usuário sem permissão | não ligar o envio antes da confirmação do consultor de que o campo está na org |
| 400 `FIELD_CUSTOM_VALIDATION_EXCEPTION` | validation rule de `Product2` (ex.: `ConverterRequiredIfHasQuantity`), já existente hoje | como hoje |

- **Efeito colateral:** o `PATCH` dispara `ProductFlowNewOrUpdated` e os triggers do CPQ como já dispara hoje; o campo novo não entra neles.
- **Plano B (TOTVS não liga a tempo ou não reenvia os produtos existentes):** carga de contingência por arquivo (seção 7.3).
- **Formato a entregar à TOTVS:** nome de API `GoodsOrigin__c`, tipo lista restrita, valores `0`–`8`. A sugestão "texto 20" não foi adotada (design, seção 4).

## 7. Dados: carga, migração e configuração

Deploy leva só a metadata. Tudo abaixo é registro e é repetido em cada org. Scripts na pasta da demanda (`demandas/EPLAST-62/carga/`), idempotentes (conferem antes de gravar, chave natural: par UF × UF + início da vigência; nome da regra), com contagem de lidos, gravados e falhas.

### 7.1 Tabelas de alíquota
| Arquivo | Conteúdo | Dev / QAS | Produção |
| --- | --- | --- | --- |
| `carga/icms-rate.csv` | 81 pares (SP, GO, ES × 27 UFs) pela referência do insumo 5.1 (interna da UF quando origem = destino; SP: 7% para N, NE, CO e ES, 12% para S e SE; GO e ES: 12%), ES × ES = 7 com benefício, vigência 01/12/2026–31/12/2099. **Para teste**, deixar sem linha o par GO × AC (cenário 8) | builder (dev), consultor (QAS) | consultor, só depois de o fiscal conferir (PR-6), com o par GO × AC incluído |
| `carga/ibscbs-rate.csv` | 2026: CBS 0,9, IBS est. 0,1, IBS mun. 0, PIS e COFINS **de teste** (marcados), vigência 01/12/2026–31/12/2026; 2027: vazio até a Eplast definir | idem | 2026 só com PIS e COFINS da Eplast (PR-5); 2027 quando definido (antes de 01/01/2027) |

Alíquotas internas por UF: o arquivo é montado pela tabela vigente que o fiscal confirmar; na dev e na QAS valem os valores de referência, marcados no campo `BenefitDescription__c` como "teste" onde forem suposição.

### 7.2 Configuração do CPQ
`carga/cpq-config.json` (export em árvore, `sf data export tree` com plano): 7 `SBQQ__PriceRule__c`, suas `SBQQ__PriceCondition__c`, `SBQQ__PriceAction__c` e `SBQQ__LookupQuery__c`. Importado pelo builder na dev e pelo consultor na QAS (ativas) e em produção (**inativas**, campo `SBQQ__Active__c` = falso no arquivo de produção). Conferência: `SELECT COUNT() FROM SBQQ__PriceRule__c WHERE Name LIKE 'IBSCBS%'` = 7.

Na dev, além disso (dado de teste, não vai para nenhuma outra org): regra "Calculate IPI (teste EPLAST-62)" On Calculate, preço líquido = preço × (1 + `IPIRate__c`/100), e modelo "Eplast (teste EPLAST-62)".

**Modelo "Eplast" (QAS e produção, pelo consultor, na tela do CPQ):** anotar antes as colunas e o conteúdo atuais; incluir colunas `SBQQ__LineColumn__c` IBS (`IBSAmount__c`) e CBS (`CBSAmount__c`); renomear a coluna "Valor IPI" para "IPI unitário"; no bloco de totais (`SBQQ__TemplateContent__c`), Total (`SBQQ__NetAmount__c`), Total de IBS (`TotalIBS__c`), Total de CBS (`TotalCBS__c`), Total com IBS e CBS (`TotalWithIBSCBS__c`) e a nota (`TaxInformativeNote__c`, sai vazia a partir de 2027).

### 7.3 Origem dos produtos existentes
Fonte principal: a TOTVS reenvia os produtos (seção 6). Contingência (PR-7): arquivo `ProtheusId__c;GoodsOrigin__c` da Eplast → o consultor exporta `Id, ProtheusId__c` dos produtos ativos, cruza e roda **update** (nunca upsert, que criaria produto para código não encontrado) em lotes de 200, com usuário com `PS_Fiscal_OrigemProduto`. Volume: até 988 ativos. Dispara `ProductFlowNewOrUpdated` e triggers do CPQ por lote. Desfazer: update com `GoodsOrigin__c` vazio a partir do mesmo arquivo. Prova na dev: com 200 produtos sintéticos da fixture, nunca sobre os copiados. Conferência: visão `Active_Without_Origin`.

### 7.4 Fixture de teste
`fixtures/cotacao-cpq-ibscbs.apex`, partindo de `conta-oportunidade-ganha.apex`: filiais SP, GO, ES (`Address__StateCode__s`); contas com `BillingState` SP, GO, ES, RJ, BA, MG e uma sem UF, com `TriggerUtility.bypassTrigger`; produtos sintéticos `TESTE62-…` com origens 0 a 8 e vazia, IPI 0, 5 e 9,75, sem saldos de unidade; entradas no catálogo padrão; oportunidade com `Branch__c`; cotação com linhas; parâmetro de número de linhas (150 para o R2). Proprietário: `005bJ00000piKAaQAM`. O builder registra no `fixtures/README.md` se o cálculo roda pelo recálculo em segundo plano depois do DML ou se exige o editor de linhas. Limpeza: script de exclusão dos registros `TESTE62`.

**Desvio de trigger:** só `TriggerUtility.bypassTrigger` na criação de conta de teste (briefing: a `AccountTrigger` enfileira envio ao Protheus).

## 8. Plano de testes

Dado sintético da fixture. Critérios: cenários do insumo (seção 8) e C1–C14 da análise; detalhe da prova em `03-design.md`, seção 6.

| # | Cenário | Esperado | Critério |
| --- | --- | --- | --- |
| 1 | SP → SP e GO → GO, origem 0 | `ICMSRate__c` = interna da tabela | C1 |
| 2 | ES → ES | `ICMSRate__c` = 7, `ICMSEffectiveRate__c` = 7 | C5 |
| 3 | SP → RJ, origem 0 | 12 | C2 |
| 4 | SP → BA, origem 0 | 7 | C2 |
| 5 | GO → SP e ES → SP, origem 0 | 12 | C2 |
| 6 | SP → RJ, origens 1, 2, 3, 8 | 4, redução 0 | C3 |
| 7 | SP → RJ, origens 6, 7 (e 4, 5) | interestadual do par | C4 |
| 8a | Produto sem origem | valores vazios, `TaxWarning__c` preenchido, `TaxWarningLines__c` ≥ 1, `TotalWithIBSCBS__c` vazio | C6 |
| 8b | Conta sem `BillingState` | idem | C6 |
| 8c | GO → AC (par sem linha) | idem, também para produto origem 1 (PD-5) | C6 |
| 9 | IPI 0, 5, 9,75 | `IPIAmount__c`, `Total_sem_IPI__c`, `SBQQ__NetTotal__c`, `SBQQ__NetAmount__c` iguais com as regras IBSCBS ativas e inativas | C10 |
| 10 | Preço de lista alterado e recalculado (aprovação na QAS) | IBS e CBS recalculados; aprovação como hoje | — |
| 11 | Troca de vigência de CBS entre duas cotações | cada uma usa o registro da sua `TaxReferenceDate__c` | C9 |
| 13 | Documento gerado | colunas IBS e CBS, "IPI unitário", 4 totais, nota de 2026 | C7 |
| 14 | Pedido | `OrderAdapter` monta os mesmos campos | C10 |
| 15 | Oportunidade | `Amount` igual com regras ativas e inativas | — |
| 16 | Aritmética: P 100, Q 1, ICMS 12, PIS/COFINS 0 | base 88,00; CBS 0,79; IBS est. 0,09; IBS mun. 0,00; IBS 0,09 | C13 |
| 17 | Exemplos B e C do insumo 5.4 | 93,00 / 0,84 / 0,09 e 96,00 / 0,86 / 0,10; total com IBS e CBS 105,93 e 100,96 | C13 |
| 18 | PIS e COFINS de teste, base sem e com ICMS | base pelas fórmulas S e C | C7 |
| 19 | Duas linhas | `TotalIBS__c`, `TotalCBS__c` somam; `TotalWithIBSCBS__c` = `SBQQ__NetAmount__c` + ambos | C14 |
| 20 | Cotação de 2026 / fórmula com data de 2027 | nota presente / ausente | C7, C8 |
| 21 | Usuário sem `PS_Fiscal_TabelaImpostos` edita `ICMSRate__c` | recusado; leitura ok | C11 |
| 22 | `PATCH` com `GoodsOrigin__c` = "9" | 400 de picklist restrita, nada gravado | C12 |
| 23 | `PATCH` de produto com e sem origem | gravado; `ProductFlowNewOrUpdated` roda como hoje | regressão |
| 24 | Debug log de cotação salva | mesma cadeia de Flows e triggers, sem automação nova | ordem de execução |
| 25 | Cotação com 150 linhas (e com o máximo medido na QAS) | CPU < 7.000 ms no salvamento | CPU |

Cenário 12 (comparação com o Protheus de QA): janeiro, fora desta rodada.

## 9. Implantação e rollback

**QA (esteira + consultor):** (Q1) esteira implanta a metadata na QAS; (Q2) consultor atribui permission sets ao usuário da esteira (PR-3) e designa o usuário de C11 (PR-4); (Q3) consultor carrega tabelas e configuração do CPQ ativas e altera o modelo "Eplast" (PR-1); (Q4) consultor avisa a TOTVS, que liga o envio da origem (PR-2); (Q5) sessão de QA.

**Produção (consultor, janela aprovada pela Eplast, até 22/12):**

| Passo | Como desfazer |
| --- | --- |
| P1 Deploy da metadata (pacote validado na QAS) | Retirar campos de layout, field set e modelo; objetos e campos ficam sem uso (remoção é demanda própria) |
| P2 Atribuir `Protheus` (já atribuído; ganha o campo) e avisar a TOTVS para ligar o envio | TOTVS desliga o envio |
| P3 Carga de `ICMSRate__c` conferida pelo fiscal (PR-6) | Excluir os registros carregados |
| P4 Carga de `IBSCBSRate__c` 2026 com PIS e COFINS da Eplast (PR-5). Sem PR-5, não carregar: cotações mostram aviso | Excluir ou fechar a vigência |
| P5 Atribuir `PS_Comercial_ImpostosCotacao` a quem cota, `PS_Fiscal_TabelaImpostos` ao fiscal e preço, `PS_Fiscal_OrigemProduto` a quem faz a carga; conferir por contagem de `PermissionSetAssignment` | Remover atribuições |
| P6 Origem dos produtos (TOTVS ou contingência 7.3); conferir visão `Active_Without_Origin` | Update com origem vazia pelo mesmo arquivo |
| P7 Importar as 7 regras **inativas**; alterar o modelo "Eplast" anotando o estado anterior | Excluir as regras; voltar colunas e bloco anotados |
| P8 Ativar as 7 regras; conferir `COUNT()` = 7 ativas; calcular uma cotação de teste sem enviar ao cliente | Desativar as 7 regras: as próximas cotações não calculam IBS e CBS |
| P9 Até 04/01: Eplast tira o ICMS da base no Protheus de produção; primeira cotação real conferida com a nota | — |

Ativação de Flow, agente ou classe: não há.

## 10. Responsabilidades, premissas e riscos

**Premissas** (detalhe, evidência e como mudar em `03-design.md`, seção 12):
- [x] PD-1 PIS e COFINS de 2026 como dado; base padrão sem ICMS; sem os números da Eplast, produção mostra aviso (design; regra 4.2 do briefing)
- [x] PD-2 data de referência = data de criação da cotação (insumo 6.1 e cenário 11)
- [x] PD-3 `BillingState` em sigla; nome por extenso cai no aviso (dev sem dado; QA mede na QAS)
- [x] PD-4 total de hoje = `SBQQ__NetAmount__c` (insumo 2.1)
- [x] PD-5 4% do importado só com par cadastrado (regra 9 do insumo)
- [x] PD-6 fim de vigência obrigatório, aberto = 31/12/2099 (consulta do CPQ)
- [x] PD-7 origem: picklist restrita, só o dígito (resposta do Luiz, C12)
- [x] PD-8 usuário da integração = o do permission set `Protheus` (recon §5)
- [x] PD-9 editor de linhas usa `SBQQ__LineEditor` (padrão do CPQ)
- [x] PD-10 2 casas por valor da linha, meio para cima (resposta do Luiz)
- [x] PD-11 nota de 2026 controlada por data (respostas 11 e P11)
- [x] Da análise, ainda válidas: PA-3, PA-5, PA-7, PA-8, PA-9, PA-10, PA-11, PA-12, PA-13, PA-14

**Riscos:**

| Risco | Efeito | Como tratar |
| --- | --- | --- |
| Fórmula cruzada da linha não avaliada pelo CPQ em linha nova | Origem vazia → aviso indevido | Prova na dev; plano B campo gêmeo (design R1) |
| Fórmula de ação sem `ROUND` / consulta sem campo fórmula | Arredondamento ou PIS/COFINS errados | Conferir na 1ª hora; plano B na seção 5 |
| Vigências sobrepostas | Consulta ambígua | Visão `Current`; instrução ao fiscal |
| Origem inválida na API | Produto inteiro recusado | Combinado com a TOTVS (seção 6) |
| `BillingState` por extenso | Aviso em vez de valor | Medir na QAS; `CASE` na fórmula se preciso |
| Vendedor sem `PS_Comercial_ImpostosCotacao` | Linha vazia sem aviso | Passo P5 com conferência |
| Configuração do CPQ não carregada | QA ou produção sem cálculo | Scripts + contagem (P8) |
| Prazo 22/12 | Pouca margem | Fase 1 informativa; correção até 04/01 |
