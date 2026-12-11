# EPLAST-62 · Análise: IBS e CBS nas cotações do CPQ (reforma tributária)

**Cliente:** Eplast · **Etapa:** análise (`ba-discovery`) · **Data:** 2026-12-09
**Org consultada:** `sbx-eplast-dev` (a "QA" da Eplast, regra 5 do briefing; Org Id `00DHa000006vfMLMAY`), só metadata e contagens agregadas. Nenhum registro foi lido.
**Fontes:** `demanda.md` (documento técnico v2, 09/12, com as respostas da Eplast de 09/12), `assessment.md` (via RAG), histórico do RAG (EPLAST-26, 30, 33).
**Prazo:** homologar e colocar em produção até **22/12/2026**, 9 dias úteis a partir de hoje.

---

## Perguntas bloqueantes (caso 3, sem resposta que a org ou o padrão dê)

Estas quatro impedem a aprovação do gate enquanto não forem respondidas. Todas são de regra fiscal ou de conteúdo que não está na demanda. O resto da análise está resolvido por premissa (seção 4).

- [ ] **P-B1 · O que é o "item 3" da lista de pendências da Eplast enviada ao TOTVS (Luiz).** A demanda diz "responder ao item 3" e na resposta 3 registra "Com o Luiz (TOTVS)", mas o conteúdo do item não está na demanda. *Dono:* consultor, com a lista de pendências da Eplast (item 11 do anexo). *Opções:* o consultor copia o texto do item.
- [ ] **P-B2 · Alíquotas de PIS e COFINS de 2026 e a ordem de cálculo.** A base de 2026 exclui PIS e COFINS (resposta 4), mas as alíquotas não estão definidas e a ordem (sobre o preço com ou sem ICMS) é a pergunta 3 do TOTVS. Sem as alíquotas, a base de IBS e CBS em 2026 não se calcula. *Dono:* fiscal da Eplast e TOTVS. *Opções:* (a) alíquotas e ordem informadas; (b) a cotação de 2026 avisa e não calcula IBS e CBS até a resposta. A demanda propõe mostrar só com a base sem ICMS, mas isso contradiz a regra confirmada de excluir PIS e COFINS, então não adotamos.
- [ ] **P-B3 · Quais origens de mercadoria pagam os 4% em venda para outro estado.** A demanda propõe origens 1, 2, 3 e 8 com 4%, e 6 e 7 fora, "a confirmar" (pergunta 6). A origem 0, a 4 e a 5 não aparecem em nenhuma regra. Este número muda o imposto mostrado ao cliente. *Dono:* fiscal da Eplast. *Opções:* (a) lista confirmada; (b) lista de origens com 4% como dado editável, para o fiscal ajustar sem deploy, mas a lista inicial ainda precisa ser conferida.
- [ ] **P-B4 · Venda a consumidor final não contribuinte de ICMS (DIFAL).** Pergunta 7 do fiscal da Eplast, sem resposta. Se houver DIFAL, o cálculo muda para esse tipo de cliente. Não há campo na org que indique a condição de contribuinte (confirmar no recon se existe campo de IE ou de contribuinte na Account). *Dono:* fiscal da Eplast. *Opções:* (a) não há DIFAL no escopo; (b) há, e entra no escopo com regra própria.

---

## 1. Contexto de negócio

A Eplast mostra IPI separado na cotação do CPQ, mas não mostra IBS nem CBS. Com a reforma tributária, o cliente precisa ver CBS, IBS estadual e IBS municipal separados, e o total com IBS e CBS, com valores que batam com o que o Protheus calcula no faturamento.

O obstáculo é o ICMS. Ele vem embutido no preço do catálogo de cada cliente, calculado fora do Salesforce e importado quase todo mês. O Salesforce não conhece a alíquota de ICMS de nenhuma venda, e a base de IBS e CBS é o valor sem ICMS.

A demanda não cria uma régua de alíquota de ICMS: ela propõe uma tabela de alíquotas e uma regra de preço do CPQ que cruza UF da filial, UF de cobrança e origem da mercadoria.

## 2. Objetivo

Na cotação do CPQ, para cada linha de produto, mostrar a alíquota de ICMS aplicada, a base de cálculo, CBS, IBS estadual e IBS municipal, e os totais de CBS, IBS e total com IBS e CBS. Em 2026, os valores aparecem com o aviso de que são informativos. O pedido enviado ao Protheus não muda.

**Fora do escopo desta análise:** a comparação linha a linha com o Protheus (cenário 10, em janeiro de 2027), a implementação da origem no Protheus (a TOTVS faz) e o achado de segurança do `Protheus__mdt`.

## 3. Regra de negócio

Confirmada pela reunião de 04/12 e pelas respostas de 09/12. Esta seção reproduz a regra da demanda; os pontos sem resposta estão nas perguntas bloqueantes e na seção 4.

**Alíquota de ICMS da venda, nesta ordem:**
1. Mesmo estado (UF da filial da oportunidade = UF de cobrança do cliente): alíquota interna da UF na tabela. No ES × ES, a alíquota do benefício cadastrada no par.
2. Outro estado, produto importado (origem na lista de 4%, hoje propostas 1, 2, 3 e 8): 4%. Pendência P-B3.
3. Outro estado, produto nacional: alíquota interestadual do par na tabela.
4. Sem dado (produto sem origem, cliente sem UF de cobrança, par sem linha): a cotação avisa e não calcula. Nunca mostra valor estimado.

**Base do IBS e do CBS** (ICMS é "por dentro"; PIS e COFINS também até 31/12/2026):
- até 31/12/2026: preço líquido unitário × quantidade, sem ICMS, PIS e COFINS (P-B2 define as alíquotas);
- a partir de 01/01/2027: preço líquido unitário × quantidade, sem ICMS.

**Cálculo:** CBS = base × alíquota de CBS da vigência. IBS = base × (IBS estadual + IBS municipal), mostrados separados. Totais: total atual sem IPI (inalterado), total de CBS, total de IBS, total com IBS e CBS, e o aviso informativo em 2026.

**Regras fixas (sem alteração por produto ou tipo de operação):** alíquotas de CBS, IBS estadual e IBS municipal são iguais para todo produto e toda operação (respostas 2 e 5). A alíquota de cada imposto vem da tabela, editável pela Eplast, com vigência. Hoje: CBS 0,9%, IBS estadual 0,1%, IBS municipal 0,00%. Em 2027 os valores serão definidos pela Eplast.

**Exemplo** (demanda, valores fictícios): preço R$ 100,00, interestadual, produto nacional, ICMS 12%: base R$ 88,00; CBS 0,9% = R$ 0,79; IBS estadual 0,1% = R$ 0,09; IBS municipal 0,00% = R$ 0,00. Este exemplo não inclui PIS e COFINS de 2026, então não serve como caso de teste até P-B2.

**Origem:** a origem da mercadoria chega ao `Product2` pela mesma chamada que grava o produto pelo código do Protheus. Até a TOTVS incluir o campo na API, a carga inicial é feita por arquivo. Produto sem origem fica vazio, e a cotação avisa.

---

## 4. Premissas assumidas (validar na homologação)

Decisões tomadas com evidência, para não bloquear a análise. Cada uma pode ser trocada sem refazer o desenho.

- [x] **PA-1 · Carga da origem enquanto a API não envia.** *Pergunta:* a carga por arquivo é provisória ou a única fonte até janeiro? (Perguntas 2 e 8 do TOTVS.) *Decisão:* a carga por arquivo é a fonte até a TOTVS publicar a origem na API; o design não depende do prazo da API. *Evidência:* resposta 8 da Eplast ("em aberto") e a demanda ("até lá, carga por arquivo"). *Como mudar:* quando a API chegar, a carga vira integração; a regra não muda.
- [x] **PA-2 · Arredondamento.** *Pergunta:* arredondamento por item ou no total, e com quantas casas (pergunta 4, TOTVS). *Decisão:* por linha, 2 casas, arredondamento padrão da plataforma (meio para cima). *Evidência:* padrão do CPQ e do Salesforce; a comparação centavo a centavo com o Protheus fica para janeiro (resposta 10). *Como mudar:* se o Protheus arredondar diferente, o ajuste é só no cálculo da linha, sem mudar o modelo.
- [x] **PA-3 · Pedido ao Protheus em janeiro.** *Pergunta:* a inclusão de IBS e CBS muda algum campo obrigatório do pedido recebido pela API? (Pergunta 5, TOTVS.) *Decisão:* o pedido segue como hoje (`OrderAdapter`, só preços); o Salesforce não envia campo novo. *Evidência:* reunião de 04/12 ("o pedido ao Protheus não muda") e diagnóstico (o `OrderAdapter` não leva imposto hoje). *Como mudar:* se a TOTVS exigir campo, vira demanda própria; a regra do cálculo não muda.
- [x] **PA-4 · Base sobre preço líquido.** *Pergunta:* a base é o preço de lista ou o preço líquido (após desconto)? *Decisão:* preço líquido unitário × quantidade, o mesmo preço que o pedido leva ao Protheus. *Evidência:* a demanda já sincroniza o preço líquido como preço unitário da cotação padrão, e o `OrderAdapter` leva preço unitário por item. *Como mudar:* trocar o campo-fonte da base no design.
- [x] **PA-5 · Valor de ICMS na linha.** *Pergunta:* a linha mostra o valor de ICMS ou só a alíquota e a base? *Decisão:* a linha mostra alíquota de ICMS e base; o valor de ICMS não é exibido, porque o preço do catálogo já o contém. *Evidência:* a demanda lista "alíquota de ICMS, base, alíquotas e valores de CBS, IBS estadual e IBS municipal" como campos da linha. *Como mudar:* um campo de valor de ICMS a mais no design.
- [x] **PA-6 · Origens 0, 4 e 5.** *Pergunta:* como tratar os códigos de origem que a demanda não cita. *Decisão:* tratados como nacionais (interestadual da tabela), nunca como importados. Fica dentro de P-B3, que confirma a lista de 4%. *Evidência:* o código de origem é o padrão fiscal do cadastro de produto do Protheus (0 a 8), e a demanda já usa a distinção nacional × importado. *Como mudar:* a lista de origens com 4% é dado, então o fiscal ajusta sem deploy.
- [x] **PA-7 · Cotações que já existem.** *Pergunta:* as cotações salvas antes da implantação são recalculadas? *Decisão:* não. A regra vale para cotações calculadas a partir da implantação; cotações antigas não mudam sozinhas e são recalculadas só ao editar a linha. *Evidência:* a demanda fala em "cotação nova" (cenário 8) e a prática do squad não altera dado já gravado sem pedido. *Como mudar:* uma carga de recálculo, com esforço próprio.
- [x] **PA-8 · Documento da cotação (modelo).** *Pergunta:* qual modelo o cliente recebe e quem o altera (pergunta 9, TI). *Decisão:* o design parte do modelo que a Eplast usa hoje e acrescenta os campos novos e o aviso; a alteração do modelo é feita por configuração, não por Apex. *Evidência:* na dev não há `SBQQ__QuoteTemplate__c` lido (consulta sem retorno legível, ver seção 5); a demanda diz que o modelo "é alterado" no escopo. *Como mudar:* o design confirma qual modelo está em uso no recon, na QAS.
- [x] **PA-9 · Regras de preço existentes.** *Pergunta:* quantas regras de preço do CPQ estão ativas e alguma altera preço com base no IPI (pergunta 10, TI). *Decisão:* a regra nova é a única que mexe no ICMS; o recon lista as regras ativas da QAS antes do design e o design define a ordem de execução. *Evidência:* a consulta de regras na dev não retornou registros legíveis (seção 5), então a resposta depende da QAS. *Como mudar:* se houver regra conflitante, o design a reordena ou a ajusta.
- [x] **PA-10 · Quem preenche `Quote.Tax`.** *Pergunta:* quem alimenta o total de IPI (pergunta 11, TI). *Decisão:* a solução não muda o preenchimento de `Quote.Tax` e não lê esse campo para o novo cálculo. *Evidência:* `Quote.Tax` existe como campo padrão (moeda 16,2) e só alimenta o IPI, que não muda. *Como mudar:* não se aplica ao escopo.
- [x] **PA-11 · Arquivo de origem.** *Pergunta:* quem exporta do Protheus o arquivo de código e origem, e até quando (pergunta 8, fiscal). *Decisão:* o consultor pede o arquivo à Eplast já, com entrega antes da homologação de 18/12; produto sem origem fica com aviso até a carga. *Evidência:* a demanda registra o risco e a ação ("pedir o arquivo já"). *Como mudar:* o responsável pela exportação é confirmado na homologação.
- [x] **PA-12 · Escopo de escrita.** *Pergunta:* a solução escreve em Account ou Opportunity? *Decisão:* não. Account é lida só em `BillingAddress`, e Opportunity é lida só em `Branch__c`. *Evidência:* a demanda diz que a solução lê esses campos. *Como mudar:* qualquer escrita nesses objetos volta ao gate de design, porque toca a integração do Protheus pela `AccountTrigger` e a automação concorrente de Opportunity.
- [x] **PA-13 · Texto do aviso.** *Pergunta:* quem escreve o texto do aviso de valor informativo? *Decisão:* texto em português, fixo, proposto pelo design e validado pela Eplast na homologação. *Evidência:* a demanda não traz texto. *Como mudar:* texto é configuração (rótulo ou campo de texto), sem deploy.
- [x] **PA-14 · Subida em produção.** *Pergunta:* quem executa a subida em produção (a esteira não faz). *Decisão:* a subida é passo humano do consultor, declarado na demanda, fora da esteira. *Evidência:* guardrail 1 do squad e a seção "Implantação em produção" da demanda. *Como mudar:* não se aplica.

---

## 5. Diagnóstico na org (só metadata e contagem)

Confirmado em `sbx-eplast-dev`:

- **Campos que já existem e a demanda usa:** `SBQQ__QuoteLine__c.IPIRate__c`, `IPIAmount__c`, `Total_sem_IPI__c`; `SBQQ__Quote__c.BranchState__c`, `BranchCity__c`, `BranchAddressRoad__c`; `Opportunity.Branch__c`; `Quote.Tax` (padrão, moeda 16,2).
- **Campos que a demanda propõe e não existem (confirmado: novos):** `Product2.GoodsOrigin__c` (não há campo de origem em `Product2`); objetos `ICMSRate__c`, `TaxRate__c`, `GoodsOrigin__c`, não encontrados em `EntityDefinition`.
- **Campos CPQ de imposto já existentes:** `SBQQ__QuoteLine__c.SBQQ__TaxCode__c` e `SBQQ__Taxable__c`, `Product2.SBQQ__TaxCode__c` e `SBQQ__Taxable__c`. São campos nativos do CPQ, não usados pela demanda. O design decide se reaproveita ou deixa de lado (regra 3).
- **Campo de análise tributária em Opportunity:** `Opportunity.TaxAnalysis__c` existe. O propósito não foi lido. O recon confere se ele já guarda parte do cálculo.
- **Flow `QuoteLineCPQFlow`:** ativo, com uma versão (ativa = última). A nova versão é a única forma de alterar a sincronização da linha.
- **Automação concorrente na cotação (não coberta pelo assessment):** triggers do CPQ `QuoteLineBefore`, `QuoteLineAfter`, `QuoteBefore`, `QuoteAfter` (namespace `SBQQ`, todos ativos); Flows ativos `Quote_AfterUpdate_SyncToCPQ` (RecordAfterSave), `QuoteLineItemFlowCreatedOrUpdated` (RecordAfterSave), `CPQQuoteFlow` (RecordAfterSave) e o platform event `EventQuoteLineItemUpdated`. **Risco:** a nova versão de `QuoteLineCPQFlow` e a sincronização para `QuoteLineItem` e `Quote` podem sobrepor esses Flows. A ordem de execução é o primeiro item do design (pergunta técnica da demanda).
- **Automação em Opportunity (assessment, achado 1):** trigger custom `OpportunityTrigger` e triggers do CPQ `OpportunityBefore`/`OpportunityAfter`, mais os Flows `Oportunidade_Industria` e `OpportunityFlow`. A demanda só lê `Branch__c`, então o risco fica baixo, desde que a PA-12 se mantenha.
- **Regras de preço do CPQ (`SBQQ__PriceRule__c`):** a consulta na dev não retornou registros legíveis, e não afirmamos que não há regras. Fica para o recon na QAS (PA-9).
- **Modelo de cotação (`SBQQ__QuoteTemplate__c`):** consulta sem retorno legível na dev. Fica para o recon (PA-8).
- **Contagens de linhas de cotação e de produtos ativos:** a consulta de agregado não retornou valor legível nesta leitura. Não usamos esses números na análise.

**Assessment, riscos que tocam esta demanda:**
- Automação concorrente: Opportunity (achado 1) e Quote (não coberta, descrita acima). Mapear antes do design.
- Cobertura Apex de 10% (achado 2): a solução proposta não tem Apex. Se o design precisar de Apex, a classe de teste dedicada e 85% por classe entram no escopo.
- Campos custom sem descrição (achado 4): todo campo novo sai com `Description` preenchida.
- Perfis comerciais duplicados (achado 7): a permissão da tabela ICMS é por permission set, não por perfil. Nenhum perfil alterado.
- Sandboxes com nome "qa" na dev (achado 6): resolvido pela regra 5 do briefing.

---

## 6. Critérios de aceite

Cada critério tem perfil, estado de partida, ação e resultado observável. Os cenários 1 a 9 da demanda são cobertos na homologação de dezembro; o cenário 10 é de janeiro. Todos os critérios são testáveis na sandbox de dev (verificador) e de QA (QA).

```gherkin
Funcionalidade: IBS e CBS na cotação do CPQ

  Cenário: C1 - venda dentro do mesmo estado usa a alíquota interna
    Dado que a oportunidade tem filial na UF X
    E o cliente tem endereço de cobrança na UF X
    E o produto tem origem válida (0 a 8)
    Quando o vendedor salva a cotação do CPQ
    Então a linha grava a alíquota interna da UF X da tabela de ICMS
    E CBS e IBS são calculados sobre o preço líquido sem ICMS

  Cenário: C2 - venda para outro estado de produto nacional usa a alíquota interestadual do par
    Dado que a filial está na UF X e o cliente está na UF Y, com X diferente de Y
    E o produto tem origem nacional (fora da lista de 4%)
    Quando o vendedor salva a cotação
    Então a alíquota de ICMS gravada na linha é a do par (X, Y) da tabela

  Cenário: C3 - venda de produto importado para outro estado usa 4%
    Dado que a filial está na UF X e o cliente está na UF Y, com X diferente de Y
    E o produto tem origem na lista de importados confirmada (P-B3)
    Quando o vendedor salva a cotação
    Então a alíquota de ICMS gravada na linha é 4%

  Cenário: C4 - origem fora da lista de importados não recebe 4%
    Dado que o produto tem origem fora da lista de importados confirmada (P-B3)
    E a venda é para outro estado
    Quando o vendedor salva a cotação
    Então a alíquota gravada é a interestadual do par, e não 4%

  Cenário: C5 - venda dentro do ES usa o benefício cadastrado no par ES × ES
    Dado que a filial e o cliente estão no ES
    Quando o vendedor salva a cotação
    Então a alíquota gravada é a do par ES × ES cadastrado na tabela
    E não há campo de redução de base na linha

  Cenário: C6 - dado faltando não calcula e avisa
    Dado uma cotação em que falta origem no produto, ou UF de cobrança no cliente, ou o par UF × UF não existe na tabela
    Quando o vendedor salva a cotação
    Então os campos de IBS e CBS da linha ficam vazios, nunca zero
    E a cotação mostra o aviso de dado faltando
    E o total com IBS e CBS não é exibido como valor calculado

  Cenário: C7 - cotação de 2026 usa base sem ICMS, PIS e COFINS, com aviso informativo
    Dado uma cotação com data de 2026
    Quando a linha é calculada
    Então a base é o preço líquido sem ICMS, PIS e COFINS
    E o aviso de valor informativo aparece na tela e no documento da cotação
    (Alíquotas de PIS e COFINS dependem de P-B2.)

  Cenário: C8 - cotação de 2027 usa base sem ICMS, alíquotas de 2027 e sem aviso
    Dado uma cotação com data de 2027 e alíquotas de 2027 cadastradas na tabela
    Quando a linha é calculada
    Então a base é o preço líquido sem ICMS
    E CBS e IBS usam as alíquotas com vigência em 2027
    E o aviso informativo não aparece

  Cenário: C9 - alíquota alterada na tabela vale para cotação nova, sem deploy
    Dado que um usuário com permissão de edição altera a alíquota de CBS de vigência atual na tabela
    Quando um vendedor cria uma cotação nova depois da alteração
    Então a cotação usa a alíquota alterada
    E a cotação salva antes da alteração não muda (PA-7)

  Cenário: C10 - regressão do IPI, total atual e pedido
    Dado uma cotação calculada antes da mudança e a mesma cotação recalculada depois, com os mesmos dados
    Quando as duas são comparadas
    Então IPIAmount__c, Total_sem_IPI__c e o total atual são iguais
    E o pedido gerado a partir da cotação leva os mesmos campos ao Protheus (PA-3)

  Cenário: C11 - perfil sem permissão de edição não altera a tabela
    Dado um usuário comercial sem o permission set de edição da tabela de ICMS e de alíquotas
    Quando ele tenta alterar uma linha da tabela
    Então a alteração é recusada pela plataforma
    E ele consegue ler as linhas

  Cenário: C12 - produto com origem fora de 0 a 8 não é aceito na carga
    Dado a carga de origem com um valor fora de 0 a 8
    Quando a carga é executada
    Então o registro não grava a origem inválida
    E o erro aparece para quem carregou

  Cenário: C13 - cálculo de IBS e CBS confere com o exemplo da regra
    Dado a linha com preço R$ 100,00, quantidade 1, ICMS 12% e alíquotas de 2026 (CBS 0,9%, IBS estadual 0,1%, IBS municipal 0,00%)
    E com PIS e COFINS de 2026 zerados na tabela, para o teste de aritmética
    Quando a linha é calculada
    Então a base é R$ 88,00, CBS é R$ 0,79, IBS estadual é R$ 0,09 e IBS municipal é R$ 0,00
    (O teste com alíquotas reais de PIS e COFINS depende de P-B2.)

  Cenário: C14 - total com IBS e CBS soma os itens e não altera o total atual
    Dado uma cotação com duas linhas calculadas
    Quando a cotação é salva
    Então o total de CBS é a soma das linhas de CBS, o total de IBS é a soma de IBS estadual e municipal
    E o total com IBS e CBS é a soma de CBS e IBS
    E o total atual sem IPI não muda
```

**Critérios negativos por regra** (exigidos pelo squad): C4 (importado não-listado não recebe 4%), C6 (dado faltando não grava zero), C9 (cotação antiga não muda), C11 (perfil sem permissão não altera a tabela), C12 (origem inválida é recusada).

**Cenário de Flow:** a nova versão de `QuoteLineCPQFlow` não pode sobrepor a sincronização de `Quote_AfterUpdate_SyncToCPQ` ou `QuoteLineItemFlowCreatedOrUpdated`. O verificador prova isso com um debug log na sandbox de dev, mostrando a ordem de execução de uma cotação salva.

---

## 7. O que o cliente confere na homologação

Itens que a sandbox não prova (o QA leva ao roteiro do cliente):

- O texto do aviso informativo e o layout do documento da cotação, para o cliente que recebe o documento.
- Os valores da tabela de ICMS (base nacional e o benefício ES × ES), conferidos pelo fiscal, que é diferente de provar a regra.
- As alíquotas de 2027 quando definidas, antes de 01/01/2027.
- Se os valores de dezembro são aceitos como informativos (resposta 11 da Eplast).

---

## 8. O que a demanda NÃO diz

Lacunas que a análise encontrou, além das quatro perguntas bloqueantes e das premissas:

1. Conteúdo do item 3 da lista de pendências da Eplast (P-B1).
2. Tratamento das origens 0, 4 e 5 (PA-6).
3. Base sobre preço de lista ou líquido (PA-4), que muda o valor de cada linha.
4. Se a linha mostra valor de ICMS (PA-5).
5. Cotações já salvas: recalculam ou não (PA-7).
6. Texto e idioma do aviso (PA-13).
7. Quem executa a subida em produção e em que janela (PA-14). A esteira não entrega em produção.
8. Ordem de execução entre a nova versão de `QuoteLineCPQFlow` e os outros Flows e triggers de cotação (mapeada na seção 5; falta medir no design).
9. Como se mantém a tabela de alíquotas depois de 2027 e quem responde por ela (Eplast, pela resposta 5, mas sem nome de responsável).
10. Se a Eplast quer `SBQQ__TaxCode__c` e `SBQQ__Taxable__c` reaproveitados ou ignorados (campos nativos do CPQ que já existem).
11. Se a origem do produto é também usada pela importação mensal dos catálogos de preço (a demanda diz que não muda, então premissa: não).

---

## 9. Riscos com o prazo

- O prazo de 22/12 tem 9 dias úteis, com análise, design, build, QA e homologação. As quatro perguntas bloqueantes são o principal risco: sem P-B2 e P-B3, a cotação de dezembro não pode mostrar valor de IBS e CBS sem aviso.
- A carga da origem depende da Eplast (PA-11) e da TOTVS (PA-1). Sem origem, o produto avisa e não calcula.
- Segurança, fora do escopo: o usuário e a senha da integração com o Protheus estão em texto aberto no Custom Metadata `Protheus__mdt`, e o endereço usa `http`. A demanda recomenda trocar a senha e mover para Named Credential. Não lemos nem copiamos o valor. Registrar como demanda própria.

---

## 10. Complexidade e estimativa

**Complexidade:** G. Duas tabelas novas com vigência, dez campos novos no CPQ, regra de preço com Lookup Query, nova versão de Flow sobre uma cotação com quatro automações no mesmo evento, cálculo fiscal com datas, carga inicial e integração com o Protheus, em 9 dias úteis.

**Estimativa de esforço:** 32–48 h

Premissas que mais pesam na faixa:
- Sem Apex: o cálculo é por configuração do CPQ e por Flow (vale se o design não precisar de classe nova).
- As quatro perguntas bloqueantes (P-B1 a P-B4) são respondidas antes do build. Sem elas, a faixa sobe e o prazo de 22/12 não se sustenta.
- A carga inicial da origem é feita por arquivo, com a Eplast entregando até a homologação de 18/12 (PA-11).
- A comparação com o Protheus fica para janeiro e não entra nesta faixa.
- O mínimo considera zero volta do QA. O máximo inclui uma volta e o ajuste da regra de origem depois de P-B3.
- Subida em produção fica fora da faixa (passo do consultor).

Não há entrega parecida no histórico do RAG com estimativa de CPQ fiscal: a faixa é por componente. A estimativa do design refina e explica a diferença.

---

Análise pronta. Preciso da sua validação antes de acionar o arquiteto. A demanda não deve ir ao design sem as respostas de P-B1 a P-B4, porque o cálculo de PIS e COFINS de 2026 e a lista de origens com 4% mudam a arquitetura da tabela de alíquotas e a regra de preço.

## Decisão do responsável (09/12/2026, Leonardo Barbosa): escopo é a versão final do documento técnico

**Achado:** esta análise partiu do texto da demanda, que transcreve uma versão anterior do documento técnico (04/12, revista em 09/12). O escopo aprovado pela Eplast, com a proposta de 180 horas, é a **versão final de 07/12**, transcrita em `insumo-documento-tecnico-versao-final.md` nesta pasta, com as respostas da Eplast de 09/12 na seção 11. As respostas 1 a 12 da Eplast são as pendências P1 a P12 dessa versão.

**Decisão:** o recon, o design e o documento técnico da demanda seguem `insumo-documento-tecnico-versao-final.md`. Onde ele diverge do texto da demanda, vale ele. As divergências que mudam o desenho:

- **Valores gravados pelas regras de preço**, não por fórmula (seção 6.4): 4 regras novas depois das 3 atuais (conversão de unidades e IPI), na ordem da seção 6.6.
- **Total com IBS e CBS = total de hoje, que já inclui o IPI, + IBS + CBS**; o preço sem ICMS parte do preço de lista, sem IPI; IBS e CBS não entram no preço líquido (seção 2.1).
- **Sem espelho na cotação padrão:** os Flows de sincronização com a cotação padrão não mudam (seções 1 e 6.8).
- **Telas e documento:** colunas na edição de linhas, bloco "Impostos (informativo)" na página da cotação e documento "Eplast" com IBS, CBS, os dois totais e a nota informativa de 2026 (seção 6.7).
- **Duas fases:** esta demanda é a fase 1 (produção até 22/12). A fase 2 (origem automática pela integração e segurança da integração) é a EPLAST-63.

**Perguntas bloqueantes desta análise:**

- **P-B1 (item 3):** é a pendência P3, o arredondamento do Protheus. Enviada ao Luiz em 09/12, prazo 11/12. Até a resposta, vale a premissa PA-2 (por linha, 2 casas), e o cenário 12 confere em janeiro.
- **P-B2 (PIS e COFINS de 2026):** continua aberta. Enviada à Eplast e ao Luiz em 09/12, prazo 11/12.
- **P-B3 (origens com 4%):** resolvida pela resposta 6: todos os códigos da tabela 5.2 configurados; 4% para as origens 1, 2, 3 e 8; 0, 4, 5, 6 e 7 seguem a tabela.
- **P-B4 (DIFAL):** resolvida: fora do escopo na versão final (seção 1).

**O que a verificação e o QA provam:** os 15 cenários da seção 8 do insumo. O cenário 12 (comparação com o Protheus de QA) fica para janeiro, pela resposta 10.

## Respostas do Luiz (TOTVS), 09/12/2026

- **Item 3 (arredondamento):** manter a regra atual do Protheus, 2 casas decimais. Fecha **P-B1** e confirma a premissa PA-2 (por linha, 2 casas). O cenário 12, em janeiro, confere se o Protheus arredonda por item ou no total; se divergir, o ajuste fica só no cálculo da linha.
- **Item 8 (origem pela API de produtos):** a TOTVS grava o produto pela API REST padrão do Salesforce: `POST /services/data/v60.0/sobjects/Product2/` para criar e `PATCH /services/data/v60.0/sobjects/Product2/ProtheusId__c/<código>` para alterar (upsert pela chave externa). Não há código do Salesforce no meio: basta o campo novo existir em `Product2` e o usuário da integração ter permissão de edição nele. A TOTVS leva **4 horas** para passar a enviar o campo, já com os testes de integração, depois que o campo existir.

**Efeito no desenho:**

1. A origem pela integração **cabe na fase 1**: o campo e a permissão do usuário da integração saem no build desta demanda, e a TOTVS liga o envio na QAS antes do QA. A carga por arquivo vira contingência e serve só para os produtos que já existem, se a TOTVS não reenviar todos.
2. **Formato do campo:** a TOTVS sugeriu texto de 20 posições. O design decide entre lista de opções restrita com os valores `0` a `8` (rejeita valor fora da tabela 5.2) e texto. Nos dois casos a TOTVS envia só o dígito do código, sem a descrição. O formato fechado vai para a TOTVS junto com o nome da API do campo.
3. **Usuário da integração:** o recon identifica qual usuário grava `Product2` e qual permission set dá a ele a edição do campo novo. Nenhum perfil é alterado.
4. A EPLAST-63 (fase 2) fica com a segurança da integração (Named Credential e https) e os ajustes de janeiro.

**Ainda em aberto:** P-B2 (alíquotas de PIS e COFINS de 2026 e se incidem sobre o preço com ou sem ICMS), com a Eplast e o Luiz, prazo 11/12.
