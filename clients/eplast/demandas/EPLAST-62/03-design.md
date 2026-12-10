# EPLAST-62 · Design: IBS e CBS nas cotações do CPQ (fase 1, informativo)

**Cliente:** Eplast · **Etapa:** design (`arquiteto`) · **Data:** 2026-12-09
**Org consultada:** `sbx-eplast-dev` (conectada, conferida com `sf org list`). A QAS (`sbx-eplast-qa`) não estava conectada.
**Base:** `01-analise.md` (gate aprovado em 09/12), decisão do responsável de 09/12 (escopo = `insumo-documento-tecnico-versao-final.md`), respostas do Luiz (TOTVS) de 09/12, `02-recon.md`. Documento de construção: `03-documento-tecnico.md`.

> **Destaque 1 · Modelo de dados (decisão do arquiteto humano):** 2 objetos novos (`ICMSRate__c`, `IBSCBSRate__c`), 1 conjunto global de valores (UF), 1 campo novo em `Product2`, 16 campos novos em `SBQQ__QuoteLine__c` e 9 em `SBQQ__Quote__c`, padrão de compartilhamento "Leitura pública" nos 2 objetos novos. Proposta e alternativas na seção 4. Não altera registro existente.
>
> **Destaque 2 · Estimativa acima da análise:** 54–82 h contra 32–48 h da análise. Cabe nas horas da fase 1 da proposta aprovada (180 h, das quais 124 h são da fase 1 de dezembro). O motivo está na seção 12.
>
> **Sem bloqueio (caso 3).** P-B2 (PIS e COFINS de 2026) continua sem resposta, mas virou dado editável na tabela (PD-1): o build segue; só a carga do registro de 2026 em **produção** espera os números.

---

## 0. Pré-requisitos (fora do build, com dono)

| # | O que precisa existir | Onde | Dono | Até quando |
|---|---|---|---|---|
| PR-1 | Configuração do CPQ carregada (7 regras de preço novas, consultas, ações), tabelas `ICMSRate__c` e `IBSCBSRate__c` com dado de teste, e as mudanças no modelo de documento "Eplast", pelos scripts e roteiro do `03-documento-tecnico.md` seção 7. Registro não viaja no deploy da esteira | QAS | Consultor (Konecta) | Depois do deploy da metadata na QA, antes da sessão de QA |
| PR-2 | TOTVS passa a enviar `GoodsOrigin__c` na API de produtos (4 h, resposta do Luiz) | Protheus de QA → QAS | Luiz (TOTVS), acionado pelo consultor com o nome de API e os valores (seção 6 do documento técnico) | Antes da sessão de QA |
| PR-3 | Atribuição dos permission sets da demanda ao usuário da esteira (Id `005bJ00000piKAaQAM`) na dev e na QAS. Sem a permissão de campo, o cálculo não grava os campos novos | dev e QAS | Consultor. Se o responsável autorizar no gate, o próprio agente atribui ao usuário da esteira, como na EPLAST-27; a regra 6 do briefing pede para não alterar permissão dele | Antes da verificação (dev) e do QA (QAS) |
| PR-4 | Usuário não administrador, perfil comercial, ativo, para o cenário de acesso negado (C11). A dev não tem licença livre (`Salesforce` 14 de 14, recon) e o usuário da esteira é administrador | QAS | Consultor | Antes do QA. Sem ele, C11 fica com prova estrutural e vai para a homologação |
| PR-5 | Alíquotas de PIS e COFINS de 2026 e a base delas, com ou sem ICMS (P-B2) | Eplast e Luiz | Consultor cobra; prazo pedido 11/12 | Antes da carga em **produção**, e não antes do build |
| PR-6 | Valores da tabela de ICMS para produção (base nacional, 81 pares, e ES × ES a 7%) conferidos pelo fiscal | Eplast | Fiscal da Eplast | Antes da implantação em produção |
| PR-7 | Arquivo de contingência com código do Protheus e origem dos produtos que a TOTVS não reenviar | Eplast | Consultor pede à Eplast (PA-11) | Antes da homologação (18/12) |

## 1. Decisão

**Configuração do CPQ, sem Flow e sem Apex.** O cálculo é feito por **regras de preço do CPQ** (registros `SBQQ__PriceRule__c`, `SBQQ__PriceCondition__c`, `SBQQ__PriceAction__c`, `SBQQ__LookupQuery__c`) que buscam as alíquotas em duas tabelas novas (objetos custom editáveis pela Eplast) e gravam os valores em campos novos da linha. Os totais da cotação são **roll-up nativo** (o relacionamento linha → cotação é mestre-detalhe, confirmado: `FieldDefinition` de `SBQQ__QuoteLine__c.SBQQ__Quote__c` = "Detalhes do mestre(Cotação)"). As UFs, a data de referência e o total com IBS e CBS são **campos fórmula**. Tela: field set do editor de linhas e layout da cotação. Documento: modelo do CPQ "Eplast" (registros).

Nenhum Flow, trigger ou classe é criado ou alterado. Nenhuma gravação em `Account`, `Opportunity`, `Order`, `Quote` ou `QuoteLineItem`.

### Por que não outro caminho

| Alternativa | Por que não |
|---|---|
| Só fórmula na linha (sem regra de preço) | Fórmula não consulta tabela sem relacionamento: precisaria de um lookup da linha para `ICMSRate__c` preenchido por automação. E o escopo aprovado pede o valor **gravado** para auditoria contra a nota (insumo 6.4) |
| Flow record-triggered em `SBQQ__QuoteLine__c` | Desce um nível sem ganho: o motor do CPQ já recalcula a linha, e um Flow before-save brigaria com ele (valor recalculado pelo CPQ depois). Somaria uma interview por linha a uma cotação que já tem `QuoteLineCPQFlow` por linha e 4 triggers do CPQ (recon, seção 3): risco de CPU de pai com muitos filhos (SOMOSAGILITY-10). E o editor de linhas não mostraria o valor antes de salvar |
| Apex (plugin de cálculo do CPQ ou trigger) | Código numa org com 10% de cobertura (assessment, achado 2), sem nenhum dos motivos da skill `salesforce-doutrina` para descer a Apex. O insumo aprovado diz "sem Apex" |
| Reaproveitar `SBQQ__TaxCode__c` / `SBQQ__Taxable__c` (nativos do CPQ) | São campos para motor fiscal externo (código de imposto por produto e marca de tributável); não guardam alíquota por UF nem valor por imposto. Ficam como estão, sem uso nesta demanda |
| Custom Metadata Type para as alíquotas | Viajaria no deploy, mas a Eplast precisa editar a alíquota sem implantação (respostas 5 e 7, cenário C9), e o lookup do CPQ consulta objeto. Fica objeto custom, com permission set de edição |

### O que muda em relação ao insumo (e por quê)

| Insumo | Design | Motivo |
|---|---|---|
| 4 regras de preço novas | **7** regras novas | (1) uma regra que **limpa** os campos antes do cálculo: regra de consulta que não acha linha não grava nada, e o valor antigo ficaria na linha (ex.: cliente mudou de UF); (2) o cálculo é dividido em duas regras, uma por base de PIS e COFINS (com ou sem ICMS), porque P-B2 está aberta e a escolha precisa ser dado, não fórmula; (3) o aviso de dado faltando é regra própria, a última |
| `OriginState__c` (fórmula nova na cotação) | **Não cria**: usa `BranchState__c`, que já é a UF da filial (recon) | Regra 3 do briefing: não sobrepor o que existe |
| `IBSRate__c` / `IBSAmount__c` | IBS estadual e municipal **separados** na linha (alíquota e valor), mais `IBSAmount__c` com a soma | Resposta 5 e cenário C13 da análise pedem os dois separados |
| Tabela de IBS e CBS com PIS e COFINS | Mais um campo de base do PIS e COFINS (com ou sem ICMS) | P-B2 pergunta também a ordem; vira dado (PD-1) |
| Relatório de cotações com aviso | **Visão de lista** em `SBQQ__Quote__c` e em `Product2` | Mesmo uso, sem depender de tipo de relatório que o recon não confirmou (achado EPLAST-39 sobre relatório por metadata) |

## 2. Componentes

Item a item: o que reaproveita e o que cria. "(novo)" = não existe na org (confirmado pelo recon em `EntityDefinition` e `describe`). Nomes novos são propostos, no padrão em inglês da org.

### 2.1 Reaproveitado sem alteração (confirmado na dev)

| Componente | Uso |
|---|---|
| `SBQQ__Quote__c.BranchState__c` (fórmula, UF da filial) | UF de origem |
| `SBQQ__Quote__c.SBQQ__Account__c`, `SBQQ__NetAmount__c` (roll-up SUM), `SBQQ__LineItemCount__c` (roll-up COUNT) | Conta da cotação; total de hoje; contagem de linhas |
| `SBQQ__QuoteLine__c.SBQQ__ListPrice__c`, `SBQQ__Quantity__c`, `SBQQ__Product__c` | Preço de lista (com ICMS, sem IPI), quantidade, produto |
| `SBQQ__QuoteLine__c.IPIRate__c`, `IPIAmount__c`, `Total_sem_IPI__c`; regra "Calculate IPI" (QAS) | Sem mudança (regressão, cenário 9) |
| `Account.BillingState` (texto 80) | UF de destino, só leitura |
| `Product2.ProtheusId__c` (texto 255, id externo) | Chave da integração e da carga de contingência |
| Permission set `Protheus` | Recebe edição do campo de origem (único com edição explícita de campos de `Product2` atribuído a usuário de perfil de integração, recon seção 5) |
| Field set `SBQQ__LineEditor` (CPQ), layout `Quote Layout` (o único de `SBQQ__Quote__c`, usado pela página `Cota_o_P_gina_de_registro2` via `force:detailPanel`), layouts `CPQ Product Layout` e `Product Layout` | Recebem os campos novos (alterados) |

### 2.2 Criado

| Componente | Tipo | API name (proposto) |
|---|---|---|
| Conjunto global de valores das UFs (27 siglas) | GlobalValueSet (novo; nenhum de UF na org) | `BrazilianState` |
| Tabela de alíquotas de ICMS | Objeto custom (novo) + aba + visão de lista | `ICMSRate__c` |
| Tabela de alíquotas de IBS, CBS, PIS e COFINS por vigência | Objeto custom (novo) + aba | `IBSCBSRate__c` |
| Origem da mercadoria | Picklist restrita em `Product2` (novo) | `Product2.GoodsOrigin__c` |
| 16 campos de cálculo na linha (15 gravados, 1 fórmula) | Campos em `SBQQ__QuoteLine__c` (novos) | seção 4 do documento técnico |
| 9 campos na cotação (3 roll-ups, 6 fórmulas) | Campos em `SBQQ__Quote__c` (novos) | idem |
| Permission set de leitura e cálculo (comercial) | PermissionSet (novo) | `PS_Comercial_ImpostosCotacao` |
| Permission set de manutenção das tabelas (fiscal e preço) | PermissionSet (novo) | `PS_Fiscal_TabelaImpostos` |
| Permission set de edição da origem (administrador que faz carga de contingência) | PermissionSet (novo) | `PS_Fiscal_OrigemProduto` |
| Visões de lista: cotações com aviso; produtos ativos sem origem; alíquotas de ICMS vigentes | ListView (novas) | `SBQQ__Quote__c.IBSCBS_Warning`, `Product2.Active_Without_Origin`, `ICMSRate__c.Current` |
| Validation rules de vigência (fim ≥ início) | ValidationRule (novas) | `ICMSRate__c.EndDateAfterStartDate`, `IBSCBSRate__c.EndDateAfterStartDate` |
| 7 regras de preço, com condições, ações e consultas | **Registros** do CPQ (não metadata) | `IBSCBS 01` a `IBSCBS 07` |
| Colunas e bloco de totais no modelo "Eplast" | **Registros** do CPQ (`SBQQ__LineColumn__c`, `SBQQ__TemplateContent__c`) | seção 7 do documento técnico |
| Fixture de cotação do CPQ | Script `fixtures/cotacao-cpq-ibscbs.apex` (novo) | dado de teste |

### 2.3 Não muda (e é prova de regressão)
`QuoteLineCPQFlow`, `DeleteLineItemCPQFlow`, `CPQQuoteFlow`, `Quote_AfterUpdate_SyncToCPQ`, `QuoteLineItemFlowCreatedOrUpdated`, `ProductFlowNewOrUpdated`, triggers `SBQQ.*`, `OpportunityTrigger`, `AccountTrigger`, `OrderAdapter`, regras de conversão de unidade e "Calculate IPI", catálogos de preço, `Quote.Tax`, `Opportunity.TaxAnalysis__c` (caixa de seleção "Análise Fiscal", sem relação com o cálculo). Sem espelho na cotação padrão (insumo 6.8).

## 3. Ordem de execução e automação concorrente

**As regras de preço rodam no motor de cálculo do CPQ, antes de a linha ser gravada; não são automação de salvamento.** Ficam no evento **"After Calculate"**, com ordem de avaliação 10 a 70, de propósito: rodam depois de todas as regras "On Calculate" (conversão de unidade e IPI), qualquer que seja a ordem numérica delas na QAS, que não foi lida (PA-9). Elas não alteram preço, então não mexem no IPI, no preço líquido nem no total de hoje.

Ao salvar, a sequência é a de hoje, mais nada:

1. Gravação das linhas (campos novos vão no mesmo DML) → triggers `SBQQ.QuoteLineBefore/After` → validation rules da linha (nomes no recon; fórmulas não lidas, nenhuma cita campo novo porque eles não existem) → `QuoteLineCPQFlow` (after save, por linha; não lê campo novo).
2. Roll-up no pai: `SBQQ__Quote__c` já tem roll-ups nativos (`SBQQ__NetAmount__c`, `SBQQ__LineItemCount__c` e outros), então **já é regravado hoje** a cada gravação de linha. Os 3 roll-ups novos entram no mesmo recálculo: não há gravação a mais do pai, nem disparo a mais de `CPQQuoteFlow` ou de `QuoteBefore/After`.
3. `Opportunity` não é regravada pela solução: IBS e CBS não entram no preço líquido (insumo 2.1), então o valor da oportunidade e a sincronização não mudam.

**Risco de ordem de execução: nenhum componente novo concorre no mesmo objeto e evento.** O único acoplamento é com as 3 regras de preço atuais, resolvido pelo evento "After Calculate". Prova: debug log de uma cotação salva na dev mostrando a mesma cadeia de automações antes e depois (cenário R1 do plano de prova).

## 4. Modelo de dados e acesso (para o arquiteto humano)

| Decisão | Recomendada | Alternativa considerada |
|---|---|---|
| Tabelas de alíquota | 2 objetos custom, sem relacionamento com nada (são tabela de consulta do CPQ) | Custom Metadata (não editável sem deploy; seção 1) |
| UF nas tabelas | Picklist restrita no conjunto global `BrazilianState` | Texto livre: aceitaria "Sp" ou "São Paulo" e a consulta não acharia |
| Origem no produto | Picklist **restrita**, valores `0` a `8` (API name = o dígito; rótulo "0 - Nacional" etc., tabela 5.2) | Texto 20 (sugestão da TOTVS): aceitaria qualquer valor e C12 não se cumpriria. Custo da restrita: valor fora da lista recusa a chamada inteira do produto (seção 9, R4) |
| Valores da linha | Campos gravados pela regra de preço | Fórmula (não consulta tabela; e o valor tem de ficar como foi calculado, para auditoria) |
| Totais | Roll-up nativo (mestre-detalhe confirmado). 6 roll-ups custom hoje na cotação + 3 = 9, abaixo do limite de 25 | Variável de resumo do CPQ (mais registros de configuração, sem ganho) |
| Compartilhamento dos objetos novos | **Leitura pública** (tabela de referência, sem dado pessoal). Edição só por permission set | Privado: obrigaria regra de compartilhamento para o cálculo de cada vendedor ler a tabela |
| Registros existentes | Campo novo nasce vazio. Produtos: origem chega pela TOTVS (ou carga de contingência, 988 ativos). Cotações antigas não são recalculadas (PA-7) | Carga de recálculo (fora do escopo) |
| Dado pessoal | Nenhum campo novo guarda dado pessoal | — |

**Quem vê o quê**

| Permission set | Concede | Quem recebe (atribuição manual, consultor) |
|---|---|---|
| `PS_Comercial_ImpostosCotacao` (novo) | Leitura de `ICMSRate__c` e `IBSCBSRate__c` (o cálculo consulta como o usuário); leitura dos campos novos da cotação e de `Product2.GoodsOrigin__c`; **leitura e edição** dos campos gravados da linha (o CPQ grava como o usuário que calcula; sem edição o valor não é salvo). Abas visíveis | Quem cota no CPQ |
| `PS_Fiscal_TabelaImpostos` (novo) | Ler, criar e editar (sem excluir) as duas tabelas; leitura dos campos novos | Fiscal e preço da Eplast |
| `PS_Fiscal_OrigemProduto` (novo) | Edição de `Product2.GoodsOrigin__c` | Administrador que roda a carga de contingência |
| `Protheus` (existente, alterado) | + edição de `Product2.GoodsOrigin__c` | Já atribuído ao usuário da integração (1 usuário, perfil de integração; PD-8) |

Nenhum perfil é alterado (assessment, achados 7 e 8). **Sem o permission set**: o vendedor não vê as colunas novas no editor nem o bloco na página (campo sem permissão some do layout); o cálculo dele **não grava** IBS e CBS, e a linha fica vazia sem aviso. Por isso a atribuição a quem cota é passo obrigatório da implantação, com conferência (seção 10, passo P5).

Edição manual dos campos gravados pela linha (permitida pelo `PS_Comercial_ImpostosCotacao`): é sobrescrita no próximo cálculo pela regra 01 (limpa) e seguintes. Os campos entram no editor de linhas só para leitura do valor; o builder os marca como somente leitura no field set quando o CPQ permitir, senão vale a sobrescrita.

## 5. Regra de cálculo nas regras de preço

Todas no evento "After Calculate", ativas, nesta ordem. Fórmulas e condições exatas no documento técnico, seção 5.

| Ordem | Regra | Condição | O que grava na linha |
|---|---|---|---|
| 10 | `IBSCBS 01 - Limpar` | sempre | todos os campos de cálculo vazios (nunca zero) |
| 20 | `IBSCBS 02 - Buscar ICMS` | consulta em `ICMSRate__c`: UF origem = `BranchState__c`, UF destino = `DestinationState__c`, início ≤ data de referência ≤ fim | alíquota e redução de base do par |
| 30 | `IBSCBS 03 - ICMS importado` | venda interestadual **e** par achado **e** origem em 1, 2, 3 ou 8 (condições editáveis) | alíquota 4%, redução 0 |
| 40 | `IBSCBS 04 - Buscar IBS e CBS` | consulta em `IBSCBSRate__c` pela data de referência | alíquotas CBS, IBS estadual, IBS municipal, PIS+COFINS e a base do PIS e COFINS |
| 50 | `IBSCBS 05 - Calcular (PIS e COFINS sobre preço sem ICMS)` | origem, UF destino, alíquota ICMS e alíquota CBS preenchidas, base sem ICMS | alíquota efetiva, preço sem ICMS, base, valores |
| 60 | `IBSCBS 06 - Calcular (PIS e COFINS sobre preço com ICMS)` | idem, base com ICMS | idem |
| 70 | `IBSCBS 07 - Aviso` | origem vazia **ou** UF destino vazia **ou** alíquota ICMS vazia **ou** alíquota CBS vazia | texto do aviso; valores ficam vazios |

Fórmulas (P = preço de lista; Q = quantidade; percentuais em fração):
- efetiva = ICMS × (1 − redução)
- preço sem ICMS = P × (1 − efetiva), 6 casas
- base (PIS e COFINS sem ICMS) = Q × preço sem ICMS × (1 − PIS e COFINS), 2 casas
- base (PIS e COFINS com ICMS) = Q × (preço sem ICMS − P × PIS e COFINS), 2 casas
- CBS = base × CBS; IBS estadual = base × IBS est.; IBS municipal = base × IBS mun.; cada um em 2 casas, meio para cima (P-B1 respondida: 2 casas); IBS = estadual + municipal.
- Cotação: total com IBS e CBS = `SBQQ__NetAmount__c` + total IBS + total CBS, **vazio se houver linha com aviso**.

A partir de 2027 o registro de vigência tem PIS e COFINS 0, e a base vira Q × preço sem ICMS, sem mudança de configuração. Conferência com os exemplos do insumo 5.4 (PIS e COFINS 0): A 88,00 / 0,79 / 0,09; B 93,00 / 0,84 / 0,09; C 96,00 / 0,86 / 0,10.

## 6. Plano de prova por critério

Cenários do insumo (seção 8, os que a decisão de 09/12 manda provar) cruzados com os critérios C1–C14 da análise. Dado sintético da fixture nova (seção 7). "Calcular" = salvar a cotação pelo editor de linhas (navegador) ou pelo recálculo em segundo plano do CPQ após inserir linhas pela API; o builder registra na fixture qual dos dois funciona na dev.

| # | Cenário (insumo / análise) | Como se prova na dev (verificador) | Como se prova na QA (QA) | O que precisa existir |
|---|---|---|---|---|
| 1 | SP→SP e GO→GO: alíquota interna (C1) | Cotação calculada; `SELECT ICMSRate__c, ICMSEffectiveRate__c FROM SBQQ__QuoteLine__c WHERE SBQQ__Quote__c=<teste>` | Mesma consulta + captura do editor de linhas | Filiais SP e GO; contas com UF SP e GO; pares internos na tabela; produto com origem 0 |
| 2 | ES→ES: 7% (C5) | idem, efetiva = 7 e redução vazia | idem | Filial ES; par ES × ES = 7, benefício marcado |
| 3 | SP→Sul/Sudeste nacional: 12% (C2) | idem, destino RJ | idem | par SP × RJ = 12 |
| 4 | SP→N/NE/CO/ES nacional: 7% (C2) | idem, destino BA | idem | par SP × BA = 7 |
| 5 | GO e ES→outra UF: interestadual (C2) | idem | idem | pares GO × SP, ES × SP = 12 |
| 6 | Interestadual, origens 1, 2, 3 e 8: 4% (C3) | 4 linhas, uma por origem | idem | 4 produtos de teste com essas origens |
| 7 | Interestadual, origens 6 e 7: tabela, não 4% (C4, negativo) | 2 linhas, alíquota = do par | idem | 2 produtos origem 6 e 7 |
| 8 | Sem origem; conta sem UF; par sem linha (C6, negativo) | 3 cotações: campos de valor nulos (não zero), `TaxWarning__c` preenchido, `TaxWarningLines__c` > 0, `TotalWithIBSCBS__c` nulo | idem + captura do bloco da página | Produto sem origem; conta sem `BillingState`; par sem linha (ex.: GO × AC não carregado) |
| 9 | IPI 0%, 5% e 9,75%: IPI igual ao de hoje (C10) | `IPIAmount__c`, `Total_sem_IPI__c`, `SBQQ__NetTotal__c` iguais com as 7 regras ativas e inativas na mesma cotação | idem, sobre a regra "Calculate IPI" real | Na dev, regra de IPI sintética equivalente (dado de teste); na QAS, a real |
| 10 | Preço alterado com aprovação: IBS e CBS recalculados | Alterar preço de lista na linha e recalcular; valores novos | Fluxo de aprovação real na QAS | Na dev não há aprovação de preço configurada (não confirmado): prova só o recálculo; a aprovação é na QA |
| 11 | Antes e depois de troca de alíquota (C9) | Cotação A criada; fechar vigência e criar registro novo com outra CBS; cotação B criada depois: B usa a nova; A, recalculada, mantém a da sua data de referência | idem | Dois registros de `IBSCBSRate__c` com vigências seguidas. **Limite:** a data de referência é a de criação; para não esperar um dia, o teste usa vigência que começa hoje e a cotação A é comparada pelo registro anterior fechado ontem |
| 12 | Comparação com o Protheus de QA | — | — | **Fora desta prova: janeiro** (resposta 10) |
| 13 | Documento gerado: colunas IBS e CBS, dois totais, nota de 2026 (C7) | Modelo sintético na dev com os mesmos campos de mesclagem: PDF gerado mostra os valores e a nota | Modelo "Eplast" real, PDF gerado e capturado | PR-1 na QAS |
| 14 | Pedido ao Protheus igual (C10) | Leitura: `OrderAdapter` não lê campo novo (grep do retrieve) e nenhum componente de `Order` mudou | Pedido gerado de cotação de teste: campos montados pelo `OrderAdapter` iguais aos de antes (comparação de log, sem chamar o Protheus de produção) | Integração da QAS apontando para o Protheus de QA |
| 15 | Valor da oportunidade sem mudança | `Opportunity.Amount` igual com as regras ativas e inativas | idem | — |
| C7/C8 | Nota informativa em 2026 e ausente em 2027 | `TaxInformativeNote__c` preenchido para cotação de 2026; para 2027, prova pela fórmula com data simulada (não dá para criar registro com data futura) | idem | — |
| C11 | Sem permission set de edição, não altera a tabela; lê (negativo) | Estrutural: `ObjectPermissions` dos 3 permission sets novos | Usuário de PR-4 tenta editar `ICMSRate__c`: recusado; lê: ok | PR-4; senão vai para a homologação |
| C12 | Origem fora de 0–8 recusada (negativo) | `PATCH` pela API REST num produto de teste com `GoodsOrigin__c` = "9": erro de picklist restrita, nada gravado | idem, e a TOTVS confere do lado dela | Produto de teste com `ProtheusId__c` sintético |
| C13 | Aritmética do exemplo (88,00 / 0,79 / 0,09 / 0,00) | Linha de R$ 100, Q 1, ICMS 12%, PIS e COFINS 0 | idem | Registro de vigência com PIS e COFINS 0 (teste) |
| C14 | Totais somam as linhas; total de hoje não muda | 2 linhas; roll-ups e fórmula conferidos | idem | — |
| R1 | Ordem de execução: mesma cadeia de automações | Debug log de 1 cotação salva com as regras ativas e inativas; listar Flows e triggers executados | — | — |
| R2 | CPU de pai com muitos filhos | Cotação de teste com **150 linhas** calculada e salva; CPU e SOQL do log; teto 70% de 10.000 ms | Medir a maior cotação real: `SELECT MAX(SBQQ__LineItemCount__c) FROM SBQQ__Quote__c` (agregado) e repetir com esse número | Fixture com N linhas |
| R3 | Integração de produto continua gravando | `PATCH` de produto de teste com e sem `GoodsOrigin__c`; `ProductFlowNewOrUpdated` roda como hoje | Produto enviado pela TOTVS chega com origem (PR-2) | PR-2 |

**O que só o cliente confere** (vai ao roteiro do cliente): valores da tabela de ICMS e dos benefícios (fiscal), texto da nota e layout do documento, valores informativos de dezembro, alíquotas de 2027 quando definidas, e a comparação com a nota em janeiro.

## 7. Pré-condições de ambiente

- **Dado de teste (dev e QAS):** fixture nova `fixtures/cotacao-cpq-ibscbs.apex`, a partir de `conta-oportunidade-ganha.apex` (filial, conta, oportunidade): filiais com `Address__StateCode__s` SP, GO e ES; contas com `BillingState` em sigla (e uma sem), criadas com `TriggerUtility.bypassTrigger` (briefing: a `AccountTrigger` enfileira envio ao Protheus); produtos sintéticos com `ProtheusId__c` "TESTE62-…", sem saldos de unidade (validation rule `ConverterRequiredIfHasQuantity` exige conversor se houver saldo, fórmula lida), com IPI 0, 5 e 9,75 e origens 0 a 8 e vazia; entradas no catálogo padrão; registros de teste das duas tabelas; cotação e linhas. Proprietário: usuário de teste `005bJ00000piKAaQAM` (ativo, administrador, recon). Nada sobre registro copiado da produção.
- **Dev sem configuração do CPQ** (recon, seção 0): o builder cria na dev as 7 regras e uma regra "Calculate IPI" sintética, equivalente à descrita no insumo, marcada como teste, e um modelo de documento sintético. A QAS tem as 3 regras e o modelo reais (segundo o insumo; não conferido).
- **Diferença dev × QA:** validation rules, Flows e triggers da QAS não foram comparados (recon 6.2). O QA confere na abertura da sessão a lista de Flows ativos em `SBQQ__QuoteLine__c`, `SBQQ__Quote__c` e `Product2` contra a seção 3 do recon.
- **Formato de `BillingState` na QAS (PD-3):** o QA roda na abertura `SELECT BillingState, COUNT(Id) FROM Account GROUP BY BillingState` (agregado, sem registro) e registra só se os valores são siglas ou nomes.
- **Permissão de quem calcula:** PR-3.
- **Nada a desligar:** a demanda não substitui automação.

## 8. Versões e ativação

- **Flows, agentes, classes:** nenhum alterado; nenhuma versão nova. `00-preflight.md`: nenhuma outra demanda nos mesmos componentes.
- **Regras de preço (registros):** na dev, criadas ativas pelo builder depois da metadata. Na QAS, carregadas **ativas** pelo consultor (PR-1). Em produção, carregadas **inativas** e ativadas pelo consultor depois da conferência numa cotação de teste (passo P7 do documento técnico). Desfazer: desativar as 7 (`SBQQ__Active__c` = falso); os campos ficam vazios nas próximas cotações.
- **Modelo "Eplast":** alteração em registro, feita na QAS e em produção pelo consultor com o roteiro do documento técnico; o estado anterior das colunas é anotado antes (rollback).
- **Ordem com a EPLAST-63:** esta primeiro. A 63 parte do campo `GoodsOrigin__c` e do permission set `Protheus` como ficarem aqui.

## 9. Riscos técnicos

| # | Risco | Severidade | Tratamento |
|---|---|---|---|
| R1 | A fórmula da linha `GoodsOrigin__c` (lê `SBQQ__Product__r`) não ser avaliada pelo motor do CPQ numa linha nova ainda não salva | Média | É o padrão de `IPIRate__c`, que a regra de IPI já usa (insumo 2). O verificador prova com linha nova no editor; se falhar, o builder troca por campo gêmeo do CPQ (texto com o mesmo nome em `Product2` e na linha) e volta ao gate só se precisar de carga |
| R2 | A fórmula da ação de preço não aceitar `ROUND` ou a consulta não copiar campo fórmula (`PISCOFINSRate__c`) | Média | Builder confere na primeira hora do build. Plano B sem volta ao gate: campo fórmula na linha como fonte da ação (`SBQQ__ValueField__c`), e PIS e COFINS copiados em dois campos |
| R3 | Sobreposição de vigência na tabela (duas linhas vigentes para o mesmo par) | Média | Validation rule só cobre fim ≥ início; sobreposição entre registros não se valida sem automação. Visão de lista "vigentes" para o fiscal e instrução no roteiro. Se virar problema, demanda própria |
| R4 | Picklist restrita: valor de origem inválido faz a TOTVS ter o produto inteiro recusado | Média | Códigos vêm da tabela fiscal do Protheus (0–8). Combinar com a TOTVS: enviar o dígito ou omitir o campo, nunca texto vazio nem descrição (seção 6 do documento técnico) |
| R5 | `BillingState` gravado por extenso ou com erro: cálculo não acha o par | Média | Sem valor errado: cai no aviso (C6). QA mede o formato na QAS (seção 7). Se houver nomes, PD-3 diz como mudar |
| R6 | Usuário sem `PS_Comercial_ImpostosCotacao` calcula e a linha fica vazia **sem** aviso | Alta | Passo P5 da implantação com conferência por contagem de atribuições; visão de lista de cotações com aviso não pega esse caso, então o consultor confere uma cotação de cada vendedor-chave na primeira semana |
| R7 | CPU de cotação grande | Baixa | Nenhuma automação nova de salvamento; o custo novo está no motor do CPQ (2 consultas por cálculo, não por linha). Medido no R2 do plano de prova |
| R8 | Configuração do CPQ não viaja no deploy: QAS ou produção sem as regras | Alta | Scripts de carga versionados na pasta da demanda; PR-1; conferência por contagem no passo P8 |
| R9 | Prazo de 22/12 | Alta | Fase 1 é informativa; correção até 04/01 sem efeito na cobrança (insumo 12) |

## 10. Assessment: riscos que tocam a demanda

| Achado | Como o design trata |
|---|---|
| 1 · Automação concorrente em Account, Opportunity e Order | Nenhuma gravação nesses objetos. Sem componente novo em evento de salvamento (seção 3) |
| Cotação (não coberta pelo assessment, levantada no recon) | Seção 3: regras no motor do CPQ, roll-ups no mesmo recálculo de hoje |
| 2 e 5 · Cobertura Apex de 10%, nome de classe de teste | Sem Apex |
| 4 · Campos sem descrição | Todo campo e objeto novo sai com descrição e texto de ajuda |
| 6 · Alias de dev com "qa" | Resolvido pela regra 5 do briefing |
| 7 e 8 · Perfis duplicados | Só permission set; nenhum perfil alterado |
| 9 e 10 · Apex em API antiga, `OrderTrigger` duplicado | Não se aplica: nada em Apex nem em `Order` |

## 11. O que NÃO será feito
- Comparação linha a linha com o Protheus (cenário 12, janeiro) e qualquer ajuste dela.
- Segurança da integração (Named Credential, https, senha do `Protheus__mdt`): EPLAST-63.
- DIFAL, regime tributário, cálculo por tipo de operação.
- Espelho na cotação padrão, mudança no pedido, no IPI, no total de hoje, na aprovação de preço, no valor da oportunidade e na importação dos catálogos.
- Recalcular cotações já salvas (PA-7).
- Validação de sobreposição de vigência entre registros (R3).
- Relatório e painel (fica a visão de lista).
- Implantação em produção: passo do consultor (PA-14).
- **Preparação do Sales Cloud para o Marketing Cloud:** não se aplica. A demanda não toca lead, campanha, público nem comunicação (recon, seção 1).

## 12. Premissas assumidas (validar na homologação)

Herdadas da análise e ainda válidas: PA-3 (pedido não muda), PA-5 (linha não mostra valor de ICMS), PA-7 (cotação antiga não recalcula sozinha), PA-8 (modelo "Eplast" alterado por configuração), PA-9 (3 regras na QAS, nenhuma de ICMS), PA-10 (`Quote.Tax` intocado), PA-11 (arquivo de contingência), PA-12 (sem escrita em Account e Opportunity), PA-13 (texto do aviso, agora com a redação da resposta P11), PA-14 (produção pelo consultor). Superadas: PA-1 e PA-6 (resposta do Luiz e resposta 6), PA-2 (confirmada pelo Luiz: 2 casas), PA-4 (o insumo 2.1 define a base sobre o preço de lista).

Novas do design:

- [x] **PD-1 · PIS e COFINS de 2026 (P-B2).** *Pergunta:* alíquotas e se incidem sobre o preço com ou sem ICMS. *Decisão:* viram dado no registro de vigência de 2026 de `IBSCBSRate__c` (`PISRate__c`, `COFINSRate__c`, `PISCOFINSIncludesICMS__c`, padrão desmarcado = sobre o preço sem ICMS). Na dev e na QAS o teste usa valores marcados como teste. Em **produção**, o registro de 2026 só é carregado com os números da Eplast; até lá a cotação mostra o aviso (regra 9 do insumo: sem dado, não calcula), nunca um valor com PIS e COFINS chutados. *Evidência:* padrão "a opção mais fácil de mudar" (regra 4.2 do briefing); a exclusão do ICMS da base do PIS e da COFINS é a regra federal vigente desde o julgamento do STF de 2017 (RE 574.706), por isso é o padrão. *Como mudar:* editar o registro de vigência, sem deploy.
- [x] **PD-2 · Data de referência da cotação.** *Pergunta:* "data da cotação" é a de criação, a de início ou a do cálculo? *Decisão:* data de criação (`TaxReferenceDate__c` = `DATEVALUE(CreatedDate)`). Cotação criada em dezembro e recalculada em janeiro mantém as alíquotas e a nota de 2026. *Evidência:* insumo 6.1 ("a consulta usa a data da cotação") e cenário 11 ("cada uma usa a alíquota da sua data"); `SBQQ__StartDate__c` existe, mas não há sinal na org de que a Eplast o preencha. *Como mudar:* trocar a fórmula de `TaxReferenceDate__c` (por `TODAY()` ou `SBQQ__StartDate__c`), um campo, sem mexer nas regras.
- [x] **PD-3 · Formato de `BillingState`.** *Pergunta:* sigla ou nome? *Decisão:* sigla. `DestinationState__c` = `UPPER(TRIM(SBQQ__Account__r.BillingState))`. Valor por extenso não acha par e cai no aviso, sem valor errado. *Evidência:* a dev não tem conta com UF (recon); a filial já usa código de UF (`Address__StateCode__s`). *Como mudar:* incluir na fórmula um `CASE` de nome para sigla; o QA mede o formato na QAS antes.
- [x] **PD-4 · "Total de hoje".** *Pergunta:* qual campo é o total com IPI que o cliente vê? *Decisão:* `SBQQ__NetAmount__c` (soma de `SBQQ__NetTotal__c`, que tem IPI, insumo 2.1). *Evidência:* insumo 2.1 e exemplos 5.4. *Como mudar:* trocar o campo na fórmula de `TotalWithIBSCBS__c`.
- [x] **PD-5 · Importado sem par na tabela.** *Decisão:* os 4% só valem se o par existir; sem par, aviso. *Evidência:* regra 9 do insumo e proteção contra UF digitada errado (seria "outro estado" e levaria 4%). *Como mudar:* tirar a condição "par achado" da regra 03.
- [x] **PD-6 · Vigência sem fim.** *Decisão:* fim obrigatório; vigência aberta usa 31/12/2099. *Evidência:* a consulta do CPQ compara datas e não trata vazio. *Como mudar:* não se aplica.
- [x] **PD-7 · Origem como picklist restrita, só o dígito.** *Decisão:* valores `0`–`8`; a TOTVS envia o dígito ou omite o campo. *Evidência:* resposta do Luiz ("só o dígito"), critério C12. *Como mudar:* tirar a restrição (perde C12).
- [x] **PD-8 · Usuário da integração.** *Pergunta:* qual usuário grava `Product2`? *Decisão:* o do permission set `Protheus` (1 usuário, perfil de integração, recon). Se a TOTVS usar outro, o consultor atribui `PS_Fiscal_OrigemProduto` a ele. *Evidência:* recon seção 5. *Como mudar:* atribuição, sem deploy.
- [x] **PD-9 · Editor de linhas.** *Decisão:* a Eplast usa o field set `SBQQ__LineEditor`. *Evidência:* é o field set padrão do editor do CPQ e existe na org. *Como mudar:* incluir os campos no field set que a QAS usar.
- [x] **PD-10 · Arredondamento.** *Decisão:* cada valor da linha em 2 casas, meio para cima; IBS = estadual + municipal arredondados. *Evidência:* resposta do Luiz (2 casas). *Como mudar:* só nas fórmulas das ações (janeiro, cenário 12).
- [x] **PD-11 · Nota de 2026 por data.** *Decisão:* `TaxInformativeNote__c` traz o texto quando a data de referência é anterior a 01/01/2027, e some depois, sem deploy em janeiro. *Evidência:* respostas 11 e P11. *Como mudar:* texto e data na fórmula (deploy).

## 13. Estimativa

**Estimativa de esforço:** 54–82 h

Mudou em relação à análise (32–48 h) porque: o recon mostrou que **a dev não tem nenhuma configuração do CPQ** (0 regras, 0 modelos, 0 cotações), então build e verificação recriam regra de IPI sintética, modelo e uma fixture de cotação que não existe; a configuração do CPQ é **registro** e precisa de script de carga repetido em QAS e produção; o cálculo saiu com 7 regras, não 4 (limpeza, base de PIS e COFINS como dado, aviso); IBS estadual e municipal separados somam campos; a origem pela API entrou na fase 1 (resposta do Luiz). Fica dentro das 124 h da fase 1 da proposta aprovada. Por componente, sem demanda parecida no histórico (RAG sem CPQ fiscal):

| Item | Horas |
|---|---|
| Modelo de dados: 2 objetos, conjunto de UFs, origem, 26 campos, layouts, field set, abas, visões de lista | 10–14 |
| Permission sets (3 novos, `Protheus`) e conferência de acesso | 3–4 |
| 7 regras de preço, condições, consultas e ações, com testes na dev | 10–14 |
| Scripts de carga (tabelas, configuração do CPQ) e carga de contingência da origem | 6–9 |
| Modelo de documento (sintético na dev; roteiro do "Eplast") | 4–6 |
| Fixture de cotação do CPQ | 3–5 |
| Verificação e QA (17 cenários + R1–R3) e roteiro do cliente | 8–13 |
| Alinhamento com a TOTVS e acompanhamento da homologação | 4–8 |
| Revisão do PR e do design | 2–3 |
| Implantação em produção e conferência (consultor) | 4–6 |

Premissas que mais pesam:
- vale se a fórmula de ação do CPQ aceitar `ROUND` e a fórmula cruzada da linha for avaliada pelo motor (R1, R2); senão +4 h;
- vale com PR-1 a PR-4 feitos no prazo; cada um atrasado é uma rodada de QA perdida;
- não inclui a comparação de janeiro com o Protheus nem a fase 2 (EPLAST-63);
- o máximo inclui uma volta do QA e o ajuste de PIS e COFINS quando P-B2 chegar.

---

Design pronto. **Gate bloqueante** — preciso do aceite do arquiteto humano para liberar o build.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): permissão do usuário da esteira na dev para a verificação

**Achado:** a verificação de 09/12 saiu inconclusiva porque o usuário da esteira na `sbx-eplast-dev` (`005bJ00000piKAaQAM`) não tem `PS_Comercial_ImpostosCotacao` e não enxerga os campos novos. Nenhum caso executado falhou; o cálculo não foi exercitado (origem: ambiente).

**Decisão (autorizada pelo responsável em 10/12):** na reverificação, o verificador **atribui `PS_Comercial_ImpostosCotacao` ao usuário da esteira só na `sbx-eplast-dev`**, roda os casos e **remove a atribuição ao final**, registrando no `04-verificacao.md` o antes e o depois (`PermissionSetAssignment`). Só esse permission set, só esse usuário, só na dev; nada na QAS, nenhum outro usuário, perfil ou permission set. Antes dos casos, o verificador também preenche `IsBenefit__c` e `BenefitDescription__c` no par ES × ES de `ICMSRate__c` (dado de configuração da demanda, para o cenário C5).

**O que a verificação prova:** os cenários 1 a 11 e 13 a 15, R1 a R3, C7, C8 e C11 a C14 do plano de prova (seção 6), e os 6 pontos de configuração do CPQ listados no `04-verificacao.md`. O C11 negativo (usuário sem permissão de edição na tabela) continua dependendo do usuário não administrador (PR-4) e pode ficar como não executado.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): licença do CPQ para o usuário da esteira na dev

**Achado:** na rodada 2 da verificação, o motor de cálculo do CPQ recusou o usuário da esteira (`SBSecurityException`: sem leitura em `SBQQ__PriceRule__c.SBQQ__ConditionsMet__c`), também com as regras da demanda desligadas. O usuário é administrador sem licença do pacote CPQ e sem permission set do CPQ. Origem: ambiente.

**Decisão (autorizada pelo responsável em 10/12):** na reverificação, só na `sbx-eplast-dev` e só para o usuário da esteira (`005bJ00000piKAaQAM`), o verificador:

1. Confere se há licença do pacote CPQ (namespace `SBQQ`) sobrando (`PackageLicense`: `AllowedLicenses` − `UsedLicenses` > 0, ou `AllowedLicenses` = −1). **Se não houver, não tira licença de ninguém:** registra como não executado e para.
2. Atribui a licença do pacote (`UserPackageLicense`), o permission set `SteelBrickCPQUser` e o `PS_Comercial_ImpostosCotacao`.
3. Roda os casos de cálculo (seção 6) e os 6 pontos de configuração do CPQ.
4. **Remove ao final** as três atribuições e registra no `04-verificacao.md` o antes e o depois de cada uma.

Nada na QAS, nenhum outro usuário, perfil ou permission set. Se `SteelBrickCPQUser` não bastar para o cálculo, o verificador registra o erro exato e para, sem escalar para o permission set de administrador do CPQ.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): licença do CPQ atribuída por pessoa na dev

O responsável liberou uma licença `Salesforce CPQ License` na `sbx-eplast-dev` e a atribuiu ao usuário da esteira (`005bJ00000piKAaQAM`), com o permission set `SteelBrickCPQUser` (passo 2 orientado em 10/12). Isso substitui o item 1 e parte do item 2 da decisão anterior sobre a licença:

- O verificador **confere** que o usuário da esteira tem a licença do CPQ e o `SteelBrickCPQUser` (registra no `04-verificacao.md`). Se faltar algum, registra e para, sem tirar licença de ninguém.
- **Não remove** a licença do CPQ nem o `SteelBrickCPQUser` ao final: ficam com o usuário da esteira durante a verificação e o QA, por decisão do responsável.
- Continua atribuindo `PS_Comercial_ImpostosCotacao` e a licença do pacote `SBQQ` (`UserPackageLicense`) só para a verificação, e remove os dois ao final, como antes.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): permissões do CPQ para o cálculo e teste pela tela

**Achado:** com a licença do CPQ e o `SteelBrickCPQUser`, o job do calculador (`QueueableCalculatorService`) continua falhando com `SBSecurityException`; o log mostra o CPQ consultando o grupo de sessão `CPQIntegrationUserPermSetGroup`, não atribuído ao usuário da esteira.

**Decisão (autorizada pelo responsável em 10/12), só na `sbx-eplast-dev` e só no usuário da esteira (`005bJ00000piKAaQAM`):**

1. O verificador atribui o `CPQIntegrationUserPermSetGroup` e, se for de sessão, ativa-o na sessão que roda o cálculo (`SessionPermSetActivation`). Se o cálculo ainda falhar, atribui também o permission set de administrador do CPQ (`SteelBrickCPQAdmin`), que usa a licença já atribuída.
2. Roda os casos de cálculo e os 6 pontos de configuração.
3. Ao final, remove o que atribuiu nesta rodada (o grupo, a ativação de sessão, o `SteelBrickCPQAdmin` se usado, o `PS_Comercial_ImpostosCotacao`) e registra o antes e o depois. A licença do CPQ e o `SteelBrickCPQUser` ficam (decisão anterior).
4. **Se o cálculo ainda não rodar, não limpa a fixture:** deixa as cotações `TESTE EPLAST-62` na dev para o teste pela tela (roteiro com o responsável) e lista no `04-verificacao.md` o nome e o número de cada cotação. A limpeza fica para depois do teste pela tela (`fixtures/cotacao-cpq-ibscbs-limpar.apex`).

## Decisão do responsável (10/12/2026, Leonardo Barbosa): nova verificação depois de atribuição feita por pessoa

O responsável fez uma nova atribuição de acesso na `sbx-eplast-dev` e pediu outra rodada. Nesta rodada o verificador:

1. **Antes de tudo, registra o estado atual** do usuário da esteira (`005bJ00000piKAaQAM`): licenças de permission set, permission sets, grupos e licença do pacote `SBQQ`. **Não remove nada que já esteja atribuído ao começar a rodada**: foi feito por pessoa.
2. **Reaproveita a fixture que ficou na dev** (cotações Q-09568 a Q-09581, contas `TESTE EPLAST-62*`); não roda o script de criação de novo.
3. Tenta o cálculo com o mesmo procedimento da rodada 3. Se ainda falhar, registra o erro e mantém a fixture para o teste pela tela.
4. Só remove ao final o que ele mesmo atribuir nesta rodada.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): espelhar o acesso de quem calcula cotações

**Varredura (10/12, só leitura, dev e QAS, contagens e nomes de permission set):** os usuários ativos que têm a licença do CPQ e calculam cotações têm `SteelBrickCPQUser`, **`SalesforceCPQUserAccess`** e `SteelBrickCPQCustomerUser` (4 de 4 na QAS; 4 de 5 na dev). O usuário da esteira na dev tem só `SteelBrickCPQUser`. Na dev, os 21 jobs `QueueableCalculatorService` dos últimos 7 dias falharam, todos do usuário da esteira. Na QAS sobra 1 licença `Salesforce CPQ License` (5 de 4 usadas); o usuário da esteira lá não tem licença nem permission set do CPQ. A QAS tem as 3 regras atuais e o modelo "Eplast"; os objetos da EPLAST-62 ainda não estão lá.

**Decisão (autorizada pelo responsável em 10/12: "atribuir o que for necessário para o teste"), só na `sbx-eplast-dev` e só no usuário da esteira:**

1. O verificador atribui `SalesforceCPQUserAccess` (o permission set que falta em relação a quem calcula) e roda o cálculo. Se ainda falhar, atribui também `SteelBrickCPQCustomerUser` e tenta de novo.
2. **Os dois ficam atribuídos ao final**, como a licença e o `SteelBrickCPQUser`: espelham o acesso de quem calcula e serão os mesmos no QA. Registrar o antes e o depois.
3. Reaproveita a fixture que está na dev (Q-09568 a Q-09581). Com o cálculo funcionando, prova os casos e limpa a fixture ao final.
4. Nada além disso: nenhum outro permission set, perfil ou usuário; nada na QAS.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): aprovar o build com a verificação inconclusiva e provar o cálculo no QA pela tela

**Achado:** sete rodadas de verificação na dev mostraram que o cálculo do CPQ pela API (job `QueueableCalculatorService`) falha para qualquer combinação de acesso, mesmo com o acesso idêntico ao de quem calcula cotações. Na QAS não houve nenhum cálculo em segundo plano em 7 dias: os usuários calculam pela tela (editor de linhas). Nenhum caso executado falhou por construção.

**Decisão:** o gate de build é aprovado com a verificação inconclusiva. O QA prova o cálculo **pela tela**, com `qa_browser_*`, abrindo cada cotação de teste no editor de linhas do CPQ, calculando e salvando, e conferindo os valores esperados da seção 6 e do roteiro (preço 100, ICMS de teste, CBS 0,9%, IBS estadual 0,1%, PIS e COFINS de teste).

**Acesso na QAS:** o responsável atribuiu ao usuário da esteira (`005bJ00000piKAaQAM`) a licença `Salesforce CPQ License` e os permission sets `SteelBrickCPQUser`, `SalesforceCPQUserAccess` e `SteelBrickCPQCustomerUser` (10/12). O QA confere isso na abertura e não altera.

**Pré-requisitos que dependem de pessoa (PR-1 e PR-3):** a configuração do CPQ (`carga/cpq-config.apex`), as tabelas (`carga/tabelas-aliquotas.apex`), o `PS_Comercial_ImpostosCotacao` no usuário da esteira e o modelo "Eplast" são feitos pelo consultor depois do deploy na QAS. Se o QA abrir antes disso, registra a falta como `**Origem:** ambiente` e para, sem carregar nada e sem atribuir permissão.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): QA da correção da regra 06

A correção da rodada 2 do QA (`IBSCBS 06`, condição sobre o campo de texto `PISCOFINSBase__c`) muda metadata e registro. O deploy da esteira leva só a metadata; as regras da QAS continuam na versão antiga até o consultor apagar as 7 regras `IBSCBS 0%` e rodar de novo `carga/cpq-config.apex` (o script pula regra que já existe pelo nome).

**Na abertura da próxima sessão de QA,** antes de calcular, o QA confere na QAS se a condição 5 das regras `IBSCBS 05` e `IBSCBS 06` usa `PISCOFINSBase__c` (`SELECT SBQQ__Rule__r.Name, SBQQ__Field__c FROM SBQQ__PriceCondition__c WHERE SBQQ__Rule__r.Name LIKE 'IBSCBS 0%' AND SBQQ__Index__c = 5`) e se `IBSCBSRate__c.PISCOFINSBase__c` está preenchido. **Se ainda for a versão antiga, registra como `**Origem:** ambiente` (regras não recarregadas) e para**, sem repetir o cálculo nem apontar defeito de construção. Só com as regras novas carregadas ele calcula pela tela e julga a correção.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): sem PIS e COFINS na base em 2026

**Direção da Eplast (Patrícia, 10/12):** retirar PIS e COFINS da conta em 2026. A base de IBS e CBS passa a ser o **preço sem ICMS** desde já, em 2026 e em 2027. Fecha P-B2, PR-5 e PD-1.

**O que muda (só dado, sem metadata nova):**

1. `carga/tabelas-aliquotas.apex`: o registro de 2026 de `IBSCBSRate__c` sai com `PISRate__c = 0` e `COFINSRate__c = 0`; a base do PIS e COFINS fica no padrão (sem ICMS). Vale para dev, QAS e produção.
2. `carga/cpq-config.apex`: `IBSCBS 06 - Calcular (PIS e COFINS sobre preço com ICMS)` é carregada **inativa**; a `IBSCBS 05` faz a conta para toda linha. Os campos e as 7 regras continuam no pacote, para religar sem deploy se a regra fiscal mudar.
3. **Valores esperados do QA e do roteiro:** base = Q × preço sem ICMS, CBS 0,9%, IBS estadual 0,1%. Linha de R$ 100, Q 1: SP→RJ (12%) 88,00 / 0,79 / 0,09; SP→SP (18%, interna de teste) 82,00 / 0,74 / 0,08; ES→ES (7%) 93,00 / 0,84 / 0,09; importado (4%) 96,00 / 0,86 / 0,10. Toda referência a "PIS e COFINS de teste" nas decisões anteriores fica substituída por PIS e COFINS 0.
4. **QAS:** o consultor apaga as 7 regras `IBSCBS 0%`, roda o `cpq-config.apex` novo e zera `PISRate__c` e `COFINSRate__c` do registro de 2026 de `IBSCBSRate__c` (criado pela carga da esteira). O QA confere na abertura, além da condição 5, que a `IBSCBS 06` está inativa e que PIS e COFINS do registro de 2026 são 0; se não, registra `**Origem:** ambiente` e para.
5. A regra 06 inativa deixa de ser julgada no QA: o caso de base com ICMS sai do roteiro.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): rodada 5 do QA, teto de voltas atingido

**Achado (`05-testes-rodada-5.md`):** a correção dos operadores de vigência funcionou: a busca acha o ICMS (12 em SP-RJ, 18 em SP-SP, 4% para importado) e a CBS 0,9. Restam dois defeitos de construção, os dois nos registros de configuração do CPQ (`carga/cpq-config.apex`), sem mudança de desenho:

1. **Percentual dividido por 100 duas vezes.** Base 99,88 em vez de 88,00 e CBS 0,01 em vez de 0,79. O CPQ entrega à fórmula da ação um campo Percentual já como fração (12% = 0,12) e grava o resultado num campo Percentual multiplicado por 100. **Correção:** retirar o `/ 100` de toda referência a campo do tipo Percentual nas fórmulas (`EF`, `PC`, ação 1 de `ICMSEffectiveRate__c` e CBS/IBS das regras 05 e 06). Antes, conferir o tipo de cada campo da linha na org (`ICMSRate__c`, `ICMSBaseReduction__c`, `CBSRate__c`, `IBSStateRate__c`, `IBSMunicipalRate__c`, `PISCOFINSRate__c`, `ICMSEffectiveRate__c`): Percentual sem `/ 100`; Número continua com `/ 100`. Registrar a tabela de tipos no plano de build. Conferência aritmética esperada: SP-RJ 88,00 / 0,79 / 0,09; SP-SP 82,00 / 0,74 / 0,08; importado 96,00 / 0,86 / 0,10.
2. **Produto sem origem é calculado sem aviso** (SP para SP). A condição `GoodsOrigin__c` "not equals" vazio da regra 05 e a "equals" vazio da regra 07 não se comportaram como esperado. **Correção:** o builder confere o tipo de `GoodsOrigin__c` na linha (picklist, texto ou fórmula do produto) e como o CPQ compara valor vazio nesse tipo, e troca a condição por uma que o CPQ avalie (por exemplo, condição por fórmula `ISBLANK`/`LEN`, ou um campo auxiliar de texto preenchido na linha). Vale para as regras 05, 06 (inativa) e 07, e, se necessário, para as 02 e 03, de modo que linha sem origem fique sem valores e com o aviso.

**Decisão:** volta ao build com essas duas correções, nada além. A dev não calcula o CPQ pela API (decisão anterior): o builder prova a aritmética das fórmulas à parte (mesma expressão avaliada em Apex anônimo com os valores de teste, sem registro real) e registra o limite na verificação. Ao terminar, o plano de build informa a recarga na QAS (apagar as 7 regras `IBSCBS 0%` e rodar `carga/cpq-config.apex`), que o consultor faz antes do QA.

**Pendências de ambiente que seguem:** C11 (usuário comercial ativo sem `PS_Fiscal_TabelaImpostos`, consultor indica) e C8 (vigência de 2027, fiscal da Eplast ou teste fora da vigência).

## Decisão do responsável (10/12/2026, Leonardo Barbosa): usuários para o C11 e vigência de 2027 (C8)

**C11 (usuário comercial sem permissão de edição das tabelas):** o responsável indicou, nesta ordem, os usuários da QAS Ana Pereira (`005bJ000004gGVxQAM`), Francis Viana (`005bJ00000IHk7LQAT`), Matheus Oliveira (`005bJ00000F1pMVQAZ`) e Patrícia Silva (`005bJ00000AEZRjQAP`). O QA usa o primeiro que estiver **ativo** e **sem** `PS_Fiscal_TabelaImpostos` (conferir por `PermissionSetAssignment`, só contagem e nome do permission set). Ele entra como esse usuário pelo "Login como" do administrador, se a org permitir ao usuário da esteira, tenta editar um registro de teste de `ICMSRate__c` criado pela carga (esperado: recusado) e lê o registro (esperado: ok). Não altera permissão de ninguém e não abre nenhum outro registro. Se o "Login como" não estiver disponível, registra `**Origem:** ambiente` com a prova estrutural e o C11 vai para a homologação com o usuário indicado.

**C8 (vigência de 2027):** pedido à Eplast em 10/12 (alíquotas, vigência e confirmação de PIS e COFINS zerados em 2027). Até a resposta, o QA prova a parte que não depende do dado: cotação com data de referência fora da vigência de 2026 cai no aviso de dado faltando, e a nota informativa só aparece em 2026 (fórmula). O registro de 2027 é carregado pelo consultor quando o fiscal responder.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): alíquotas de 2027 confirmadas pela Eplast

**Resposta da Eplast (Patrícia, 10/12, aprovadas em 09/12, definitivas):** vigência de 01/01/2027 a 31/12/2027; CBS 10,4%; IBS estadual 0,05%; IBS municipal 0,05%; PIS e COFINS extintos (0), base = preço sem ICMS.

- `carga/tabelas-aliquotas.apex` passa a criar também o registro de 2027 (idempotente pela data de início). Vale para produção.
- QAS: registro de 2027 carregado pelo consultor em 10/12 (script avulso equivalente).
- **Valores esperados em 2027** (linha de R$ 100, SP→RJ, ICMS 12%): base 88,00; CBS 9,15; IBS estadual 0,04; IBS municipal 0,04; IBS 0,08; total com IBS e CBS 109,23; sem a nota informativa de 2026.
- Só dado: nenhuma mudança de metadata ou regra.

## Decisão do responsável (10/12/2026, Leonardo Barbosa): rodada 6 do QA, seguir para a homologação com C8, C10 e C11 fora da prova da esteira

**Achado (`05-testes-rodada-6.md`):** nenhuma falha de construção. Todo o cálculo foi provado pela tela na QAS (C1 a C7, C9, C10 na parte da cotação, C12 a C14). Ficaram sem prova, por limite do ambiente e não da construção:

- **C8 (2027):** a data de referência é a de criação da cotação e não há como criar cotação com data futura. A vigência de 2027 já está carregada na QAS (10/12). Prova: na virada (a partir de 01/01/2027), pelo consultor, com os valores esperados da decisão "alíquotas de 2027".
- **C10 (pedido gerado):** gerar o pedido dispara o Protheus. Prova: roteiro do cliente (Teste 9), na homologação.
- **C11 (usuário comercial sem edição):** a ferramenta não alcança o "Login como". A prova estrutural passou (PS comercial lê e não edita; PS fiscal lê e edita). Prova pela tela: na homologação, com o usuário comercial.

**Decisão:** os três passam a ser provas da homologação, não da esteira. O próximo QA **não repete os cálculos da rodada 6**: confere que regras, ações e tabelas são as mesmas da rodada 6 (contagens, fórmulas da regra 05 sem `/ 100`, 06 inativa, `SEM_ORIGEM` nas condições, 2 registros de `IBSCBSRate__c` com 2026 e 2027), recalcula **uma** cotação de teste (SP→RJ, 88,00 / 0,79 / 0,09) como prova de vida, reaproveita as evidências da rodada 6, registra C8, C10 e C11 como "provados na homologação" (sem `### FALHA`) e dá o veredito.

**Em paralelo à homologação**, um desenvolvedor Salesforce da Konecta valida a implementação na QAS a partir de um documento técnico do que foi construído. O que ele achar volta como correção pela esteira.
