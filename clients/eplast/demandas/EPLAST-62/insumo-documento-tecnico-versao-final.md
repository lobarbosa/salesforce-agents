# Insumo: documento técnico de arquitetura, versão final (07/12/2026)

Transcrição do PDF "Documento técnico - Eplast IBS e CBS - Versão final.pdf", enviado à Eplast
com a proposta aprovada (180 horas) e devolvido pela Eplast em 09/12/2026 com as respostas às
pendências da seção 11. É o escopo aprovado do projeto "IBS e CBS nas cotações do CPQ".

Registrado na branch por Leonardo Barbosa (via Claude) em 09/12/2026. O exemplo real de cotação
da seção 2.1 do PDF ficou de fora desta transcrição (dado de registro real, LGPD); ficaram só as
conclusões dele. Nomes de objeto e campo novos são os do documento e ainda passam pelo recon.

As respostas da Eplast de 09/12 estão na seção 11 e prevalecem sobre o texto original.

## Resumo

A cotação do CPQ passa a mostrar **IBS e CBS separados por linha**, como já mostra o IPI, além da
**alíquota de ICMS** usada e do **preço sem ICMS**. Os valores seguem a regra do Protheus, para a
cotação bater com a nota fiscal.

O ICMS continua embutido no preço do catálogo de cada cliente. Para tirá-lo do preço, a cotação
consulta uma **tabela de alíquotas de ICMS mantida pela Eplast**, cruzando a UF da filial com a
UF de cobrança do cliente e com a origem do produto. Sobre o preço sem ICMS, calcula IBS e CBS. A
cotação ganha um segundo total, **"Total com IBS e CBS"**, ao lado do total de hoje, que não muda.
O pedido enviado ao Protheus também não muda: o imposto oficial da nota continua no Protheus.

| Quem | O que faz |
| --- | --- |
| Salesforce (Konecta) | Tabelas de alíquotas, campo de origem no produto, campos e regras de preço do CPQ, totais, telas, documento da cotação, testes em QA, roteiro de implantação |
| Protheus (TOTVS) | Enviar a origem da mercadoria na integração de produtos, configurar o ICMS fora da base do IBS e do CBS no Protheus de QA e de produção, confirmar o arredondamento |
| Fiscal e comercial da Eplast | Carga e manutenção das tabelas de alíquotas, confirmação das premissas, validação contra o Protheus, homologação |
| Consultor (Konecta) | Implantação em produção e acompanhamento da primeira cotação real em janeiro |

| Marco | Data |
| --- | --- |
| Confirmação das premissas e pendências (seção 11) | até 09/12/2026 (respondidas em 09/12) |
| Em produção, só informativo (fase 1) | até 22/12/2026, homologação inclusa (resposta 12) |
| Valendo, com o ICMS fora da base no Protheus | a partir de 04/01/2027 |
| Fase 2: origem automática pela integração e segurança da integração | 05/01 a 15/01/2027 (EPLAST-63) |

## 1. Escopo

**Incluído:**
- Tabela de alíquotas de ICMS por UF de origem e UF de destino, editável pela Eplast, com benefícios e vigência.
- Tabela de alíquotas de IBS e CBS por vigência.
- Origem da mercadoria no cadastro de produto, enviada pelo Protheus.
- Cálculo por linha: alíquota de ICMS, preço sem ICMS, base, IBS e CBS.
- Totais de IBS e CBS e o "Total com IBS e CBS" na cotação.
- Novas colunas na edição de linhas, bloco na página da cotação e no documento enviado ao cliente.
- Aviso na cotação quando faltar dado para o cálculo.
- Teste integrado com o Protheus de QA, homologação e implantação.
- Fase 2: envio automático da origem pela integração e segurança da integração com o Protheus.

**Fora do escopo:**
- Cálculo fiscal oficial da nota, que continua no Protheus.
- Mudança na montagem dos catálogos de preço: o ICMS segue embutido no preço importado.
- Mudança no pedido enviado ao Protheus.
- Mudança no IPI, no total de hoje, na aprovação de preço e no valor da oportunidade.
- Cálculo diferente por tipo de operação (remessa, bonificação, amostra, industrialização).
- Diferencial de alíquota (DIFAL) para não contribuinte.
- Regras por regime tributário do cliente.
- Exibição dos novos valores na cotação padrão (espelho).

## 2. Como funciona hoje

| Ponto | Como está hoje | Onde |
| --- | --- | --- |
| Origem do preço | Preço de lista por cliente, num catálogo travado por conta e importado quase todo mês. O ICMS já vem dentro do preço | Catálogos de preço; carga feita pela Eplast |
| Cálculo do IPI | A alíquota vem do produto. A regra de preço do CPQ "Calculate IPI" soma o IPI ao preço líquido. Campos fórmula mostram o valor do IPI e o total sem IPI | `IPIRate__c`, `IPIAmount__c`, `Total_sem_IPI__c` |
| Regras de preço do CPQ | Três regras ativas: duas de conversão de unidade de medida e a do IPI. Nenhuma trata de ICMS | Configuração do CPQ |
| Origem da venda | A oportunidade tem a filial de faturamento, e a cotação do CPQ já mostra a UF dessa filial | `Opportunity.Branch__c`, `SBQQ__Quote__c.BranchState__c` |
| Destino da venda | Endereço de cobrança da conta | `Account.BillingState` |
| Produto | Tem a alíquota de IPI e o código do Protheus. Não tem origem da mercadoria | `Product2` |
| Documento ao cliente | Modelo do CPQ "Eplast", com as colunas Produto, Quantidade, Unidade, 2ª quantidade, 2ª unidade, Valor unitário, Valor IPI e Valor total | Configuração do CPQ |
| Pedido ao Protheus | Leva só preços: filiais, UF do cliente, preço unitário e total por item sem IPI, valor do pedido e desconto. Nenhum imposto | Classe `OrderAdapter` |

### 2.1 O que o exemplo real de linha mostrou (sem os valores)

Numa linha de cotação da QAS: o preço de lista (`SBQQ__ListPrice__c`) tem o ICMS embutido e não
tem IPI; o valor do IPI por unidade fica em `IPIAmount__c`; o preço líquido (`SBQQ__NetPrice__c`)
é o preço de lista com IPI; o total sem IPI (`SBQQ__ListTotal__c`) é o que vai para o Protheus; o
total da linha com IPI (`SBQQ__NetTotal__c`) é o que o cliente vê. Por isso:

- o preço sem ICMS parte do **preço de lista**, que não tem IPI;
- o "Total com IBS e CBS" é o **total de hoje (que já inclui o IPI) somado ao IBS e ao CBS**;
- IBS e CBS ficam em campos próprios e **não entram no preço líquido**: o valor da oportunidade e os painéis da Central Comercial não mudam.

### 2.2 Filiais

| Filial | Código no Protheus | Cidade | UF |
| --- | --- | --- | --- |
| EPLAST MATRIZ | 0107 | Itupeva | SP |
| FILIAL SJRP | 0101 | São José do Rio Preto | SP |
| EPLAST INDUSTRIA | 0801 | São José do Rio Preto | SP |
| FILIAL ES | 0108 | Serra | ES |
| FILIAL GO | 0104 | Aparecida de Goiânia | GO |

Três UFs de origem (SP, GO e ES) × 27 UFs de destino = 81 combinações na tabela de ICMS, mais os benefícios.

## 3. Regras de negócio adotadas

| # | Regra | Fonte |
| --- | --- | --- |
| 1 | IBS e CBS são calculados sobre o valor sem ICMS (e, até 31/12/2026, também sem PIS e COFINS: resposta 4) | Reunião de 04/12; resposta de 09/12 |
| 2 | A origem do ICMS é a UF da filial da oportunidade (filial de faturamento) | Reunião de 04/12; confirmado (resposta 1) |
| 3 | O destino é a UF do endereço de cobrança do cliente | Reunião de 04/12 |
| 4 | Venda para o mesmo estado: alíquota interna da UF | Reunião de 04/12 |
| 5 | Produto importado vendido para outro estado: 4% (origens 1, 2, 3 e 8) | Regra geral do ICMS; confirmado (resposta 6) |
| 6 | ES → ES tem benefício: a alíquota efetiva é 7%, e não 17%. Outros benefícios a Eplast cadastra na tabela | Reunião de 04/12; alíquota direta na tabela (resposta 7) |
| 7 | IBS e CBS calculados como venda de mercadoria, a operação apresentada ao cliente na cotação | Confirmado: sem diferença por tipo de operação (resposta 2) |
| 8 | Alíquotas de IBS e CBS iguais para todos os produtos, mudando por vigência | Confirmado (resposta 5) |
| 9 | Faltando dado (produto sem origem, cliente sem UF, combinação sem alíquota), a cotação avisa e não mostra IBS e CBS | Premissa da solução |
| 10 | Em 2026 os valores são informativos; a cobrança começa em 2027 | Reunião de 04/12; resposta 11 |
| 11 | O ICMS continua embutido no preço do catálogo, e o pedido ao Protheus não muda | Reunião de 04/12 |

## 4. Arquitetura

Caminho dos dados: o Protheus envia o produto com a origem da mercadoria (0 a 8). Na cotação do
CPQ, com a UF da filial (origem), a UF de cobrança (destino) e o preço de lista com ICMS, as novas
regras de preço buscam a alíquota de ICMS na tabela, aplicam os 4% do importado, buscam as
alíquotas de IBS e CBS da vigência e calculam preço sem ICMS, IBS e CBS por linha (a regra do IPI
não muda). Os totais da cotação somam total de hoje + IBS + CBS. A tela de linhas e o documento ao
cliente mostram os novos valores. O pedido segue pelo `OrderAdapter`, sem mudança; o Protheus
calcula o imposto oficial da nota, com o ICMS fora da base a partir de janeiro.

| Componente | Situação | Lado | Fase |
| --- | --- | --- | --- |
| Tabela de alíquotas de ICMS | novo | Salesforce | 1 |
| Tabela de alíquotas de IBS e CBS por vigência | novo | Salesforce | 1 |
| Origem da mercadoria no produto | novo | Salesforce | 1 (carga por arquivo, se preciso) |
| Envio da origem na integração de produtos | alterado | Protheus | 1 ou 2 |
| Regras de preço do CPQ (4 novas) | novo | Salesforce | 1 |
| Campos na linha e na cotação do CPQ | novo | Salesforce | 1 |
| Edição de linhas, página da cotação e documento "Eplast" | alterado | Salesforce | 1 |
| Cálculo do ICMS fora da base do IBS e do CBS | alterado | Protheus | QA já configurado (resposta 9); produção até 04/01 |
| Credencial e endereço seguro da integração com o Protheus | alterado | ambos | 2 |
| Regra do IPI, total de hoje, aprovação de preço, valor da oportunidade, pedido ao Protheus | sem mudança | — | — |

## 5. Regra de cálculo

### 5.1 Alíquota de ICMS da venda, nesta ordem

1. **Mesmo estado** (UF da filial = UF de cobrança do cliente): alíquota interna da tabela.
2. **Outro estado, produto importado** (origens 1, 2, 3 e 8): 4%.
3. **Outro estado, produto nacional** (e origens 6 e 7): interestadual da tabela para o par origem × destino.
4. **Benefício fiscal:** se a tabela tiver benefício para o par (hoje, ES → ES), ele vale acima dos passos anteriores. Pela resposta 7, cadastrado como **alíquota direta** (7%) na linha ES × ES.
5. **Dado faltando:** a cotação mostra um aviso e não calcula IBS e CBS.

Referência: 12% entre estados, em geral; 7% quando a origem é Sul ou Sudeste (exceto ES) e o
destino é Norte, Nordeste, Centro-Oeste ou ES; 4% para importados. SP vende a 7% para Norte,
Nordeste, Centro-Oeste e ES, e a 12% para Sul e Sudeste; GO e ES vendem a 12% para qualquer
estado. A carga da tabela usa as alíquotas e os benefícios informados pelo fiscal da Eplast.

### 5.2 Origem da mercadoria (todos os códigos configurados: resposta 6)

| Código | Descrição | Interestadual a 4%? |
| --- | --- | --- |
| 0 | Nacional | Não |
| 1 | Estrangeira, importação direta | Sim |
| 2 | Estrangeira, adquirida no mercado interno | Sim |
| 3 | Nacional, com conteúdo de importação acima de 40% e até 70% | Sim |
| 4 | Nacional, produzida conforme processo produtivo básico | Não |
| 5 | Nacional, com conteúdo de importação de até 40% | Não |
| 6 | Estrangeira, importação direta, sem similar nacional | Não |
| 7 | Estrangeira, adquirida no mercado interno, sem similar nacional | Não |
| 8 | Nacional, com conteúdo de importação acima de 70% | Sim |

### 5.3 Fórmulas

O ICMS é "por dentro": o preço de lista já o contém.

- alíquota efetiva = alíquota de ICMS × (1 − redução de base)
- preço sem ICMS = preço de lista × (1 − alíquota efetiva)
- base IBS/CBS = preço sem ICMS × quantidade (até 31/12/2026, também sem PIS e COFINS: resposta 4; alíquotas e ordem de cálculo pendentes)
- CBS = base × alíquota de CBS da vigência
- IBS = base × alíquota de IBS da vigência (IBS estadual 0,1% e IBS municipal 0,00% em 2026: resposta 5)
- total com IBS e CBS = total de hoje (com IPI) + total de IBS + total de CBS

O preço de lista é o preço sem IPI, inclusive quando a vendedora altera o preço com aprovação. O
arredondamento segue a regra do Protheus (item 3, com o Luiz).

### 5.4 Exemplos (valores fictícios, quantidade 1, CBS 0,9% e IBS 0,1%, arredondamento por linha em 2 casas)

| Item | A. SP → RJ, nacional, IPI 9,75% | B. ES → ES, benefício, IPI 5% | C. SP → MG, importado (origem 1), sem IPI |
| --- | --- | --- | --- |
| Preço de lista (com ICMS) | R$ 100,00 | R$ 100,00 | R$ 100,00 |
| Alíquota efetiva de ICMS | 12% | 7% | 4% (regra do importado) |
| Preço sem ICMS | R$ 88,00 | R$ 93,00 | R$ 96,00 |
| CBS (0,9%) | R$ 0,79 | R$ 0,84 | R$ 0,86 |
| IBS (0,1%) | R$ 0,09 | R$ 0,09 | R$ 0,10 |
| IPI (como hoje) | R$ 9,75 | R$ 5,00 | R$ 0,00 |
| Total de hoje (com IPI) | R$ 109,75 | R$ 105,00 | R$ 100,00 |
| Total com IBS e CBS | R$ 110,63 | R$ 105,93 | R$ 100,96 |

## 6. Construção no Salesforce

Tudo é construído e testado primeiro na dev e depois na QA, ligada ao Protheus de QA. Nada direto
em produção. Cálculo por configuração do CPQ, sem Apex. Nomes em inglês, no padrão da org.

### 6.1 Tabela de alíquotas de ICMS (`ICMSRate__c`)

Uma linha por par UF de origem × UF de destino (dentro do estado, origem = destino). Mudança de
alíquota fecha a vigência antiga e cria linha nova.

| Campo | Tipo | Observação |
| --- | --- | --- |
| UF de origem | Lista de opções | UF da filial |
| UF de destino | Lista de opções | UF de cobrança do cliente |
| Alíquota de ICMS | Percentual | Interna ou interestadual; no ES × ES, a alíquota direta do benefício (resposta 7) |
| Redução de base | Percentual | Vazio quando não há benefício |
| Benefício | Caixa de seleção | Identifica as exceções |
| Descrição do benefício | Texto | Para conferência do fiscal |
| Início e fim da vigência | Data | A consulta usa a data da cotação |

Acesso: permission set de edição para fiscal e preço; leitura para os perfis comerciais. Nenhum
perfil existente é alterado. Carga inicial: 81 linhas, base nacional (resposta 7).

### 6.2 Tabela de alíquotas de IBS e CBS (`IBSCBSRate__c`)

Início e fim da vigência, alíquota de CBS e alíquota de IBS. Pelas respostas 4 e 5: IBS estadual
e IBS municipal separados, e PIS e COFINS de 2026 (vigência até 31/12/2026). A Eplast atualiza as
alíquotas sem nova implantação.

### 6.3 Origem da mercadoria no produto (`Product2.GoodsOrigin__c`)

Lista de 0 a 8, preenchida pela integração de produtos (seção 7). Leitura para todos os perfis que
veem o produto; edição só para o usuário da integração e administradores.

### 6.4 Campos novos na linha (`SBQQ__QuoteLine__c`)

| Campo | API | Tipo | Como é preenchido |
| --- | --- | --- | --- |
| Alíquota de ICMS | `ICMSRate__c` | Percentual | Regra 4 (tabela) ou regra 5 (4% do importado) |
| Redução de base | `ICMSBaseReduction__c` | Percentual | Regra 4 |
| Alíquota efetiva | `ICMSEffectiveRate__c` | Percentual | Regra 7 |
| Preço sem ICMS | `NetPriceExICMS__c` | Moeda, 6 casas | Regra 7 |
| Base de IBS e CBS | `IBSCBSBase__c` | Moeda | Regra 7 |
| Alíquotas | `CBSRate__c`, `IBSRate__c` | Percentual | Regra 6 (vigência) |
| Valores | `CBSAmount__c`, `IBSAmount__c` | Moeda | Regra 7 |
| Aviso | `TaxWarning__c` | Texto | Regra 7, quando falta dado |

Os valores são gravados pelas regras de preço, não por fórmula: os totais somam e cada valor fica
registrado para auditoria contra a nota.

### 6.5 Campos novos na cotação (`SBQQ__Quote__c`)

| Campo | API | Tipo | Como é preenchido |
| --- | --- | --- | --- |
| UF de origem | `OriginState__c` | Fórmula | UF da filial da oportunidade (reaproveita `BranchState__c`) |
| UF de destino | `DestinationState__c` | Fórmula | UF de cobrança da conta, em maiúsculas |
| Total de IBS | `TotalIBS__c` | Roll-up | Soma do IBS das linhas |
| Total de CBS | `TotalCBS__c` | Roll-up | Soma do CBS das linhas |
| Total com IBS e CBS | `TotalWithIBSCBS__c` | Fórmula | Total de hoje + IBS + CBS |
| Linhas com aviso | `TaxWarningLines__c` | Roll-up | Linhas sem cálculo; acima de zero, a página mostra alerta |

### 6.6 Regras de preço

As três atuais continuam iguais; as quatro novas rodam depois delas.

| Ordem | Regra | Situação | O que faz |
| --- | --- | --- | --- |
| 1–2 | Conversão de unidades | sem mudança | Converte entre a 1ª e a 2ª unidade |
| 3 | Calculate IPI | sem mudança | Preço líquido = preço × (1 + IPI) |
| 4 | Buscar alíquota de ICMS | nova | Consulta a tabela de ICMS por UF de origem, UF de destino e data da cotação; grava alíquota e redução de base |
| 5 | ICMS do importado | nova | Outro estado com origem 1, 2, 3 ou 8: grava 4% e zera a redução |
| 6 | Buscar alíquotas de IBS e CBS | nova | Consulta a tabela de IBS e CBS pela data da cotação |
| 7 | Calcular IBS e CBS | nova | Alíquota efetiva, preço sem ICMS, base, IBS e CBS; preenche o aviso quando falta dado |

### 6.7 Telas e documento da cotação

- **Edição de linhas:** colunas Alíquota ICMS, Preço sem ICMS, IBS e CBS, ao lado de Valor IPI e Total; aviso na linha quando falta dado.
- **Página da cotação:** bloco "Impostos (informativo)" com total de IBS, total de CBS, total com IBS e CBS e o alerta de linhas sem cálculo.
- **Documento "Eplast":** colunas IBS e CBS por linha; bloco de totais com Total (como hoje), Total de IBS, Total de CBS e Total com IBS e CBS. Em 2026, nota de que os valores de IBS e CBS são apenas informativos (resposta 11); sai a partir de 2027.
- **Coluna "Valor IPI" do documento:** passa a se chamar "IPI unitário".

### 6.8 O que não muda

O pedido ao Protheus (`OrderAdapter`); a regra do IPI, o total de hoje, o preço líquido e o valor
da oportunidade; a aprovação de preço e os Flows de sincronização com a cotação padrão; a
importação mensal dos catálogos de preço.

## 7. Integração com o Protheus

| Hoje | Depois |
| --- | --- |
| O produto chega com o código do Protheus e a alíquota de IPI | Chega também com a origem da mercadoria (0 a 8) |
| O pedido vai ao Protheus só com preços | Sem mudança |
| O Protheus calcula IBS e CBS com o ICMS dentro da base | Com o ICMS fora da base, a partir de janeiro |
| Credencial em texto aberto no Salesforce e endereço http | Named Credential e https (fase 2, EPLAST-63) |

- Origem: um dígito de 0 a 8; produto sem origem vai vazio e a cotação avisa. Gravado pela mesma chamada que grava o produto pelo código do Protheus (`Product2.ProtheusId__c`).
- Carga inicial: a origem de todos os produtos ativos antes da primeira cotação calculada. Enquanto a integração não enviar o campo, carga por arquivo exportado do Protheus (respostas 6 e 8). Na fase 2 a integração substitui o arquivo.
- Segurança (fase 2): trocar a senha, Named Credential e https; depende da TOTVS habilitar https.

## 8. Testes (dev e QA, dados fictícios)

| # | Cenário | Esperado |
| --- | --- | --- |
| 1 | Filial e cliente na mesma UF (SP → SP, GO → GO) | Alíquota interna da UF |
| 2 | ES → ES (benefício) | Alíquota efetiva de 7% |
| 3 | SP → UF do Sul ou do Sudeste, produto nacional | 12% |
| 4 | SP → UF do Norte, Nordeste, Centro-Oeste ou ES, produto nacional | 7% |
| 5 | GO → outra UF e ES → outra UF, produto nacional | Interestadual da tabela |
| 6 | Outro estado, produto importado (origens 1, 2, 3 e 8) | 4% |
| 7 | Outro estado, importado sem similar (origens 6 e 7) | Interestadual da tabela |
| 8 | Produto sem origem; cliente sem UF; par sem linha na tabela | Aviso; sem IBS e CBS |
| 9 | Produtos com IPI de 0%, 5% e 9,75% | IPI igual ao de hoje; IBS e CBS sobre o preço sem ICMS |
| 10 | Vendedora altera o preço e a cotação vai para aprovação | Aprovação como hoje; IBS e CBS recalculados |
| 11 | Cotações antes e depois de uma troca de alíquota | Cada uma usa a alíquota da sua data |
| 12 | Mesma venda montada no Protheus de QA | Valores iguais linha a linha (teste em janeiro: resposta 10) |
| 13 | Documento da cotação gerado | Colunas IBS e CBS, dois totais e nota informativa |
| 14 | Pedido enviado ao Protheus | Mensagem idêntica à de hoje |
| 15 | Valor da oportunidade e Central Comercial | Sem mudança |

## 9. Implantação, rollback e monitoramento

Parte da solução é metadata (campos, objetos, permissões, telas) e parte é configuração do CPQ em
registros (regras de preço, consultas, modelo do documento). Ordem em produção: deploy da metadata;
carga das tabelas conferida pela Eplast; carga da origem dos produtos; carga da configuração do CPQ
(4 regras, consultas, modelo "Eplast" alterado); conferência numa cotação de teste sem enviar ao
cliente; em produção informativo até 22/12; a Eplast tira o ICMS da base no Protheus de produção
até 04/01; conferência da primeira cotação real contra a primeira nota. A implantação é feita por
uma pessoa da Konecta, em janela aprovada pela Eplast.

| Componente | Como desfazer |
| --- | --- |
| Regras de preço novas | Desativar as 4 regras: as linhas deixam de calcular IBS e CBS |
| Campos novos | Retirar das telas e do documento |
| Documento da cotação | Voltar às colunas e ao bloco de totais anteriores |
| Tabelas e origem do produto | Ficam: sem as regras ativas, não afetam nada |

Monitoramento: relatório de cotações com aviso de dado faltando; na primeira semana de janeiro,
amostra de cotações faturadas comparada com a nota do Protheus.

## 10. Cronograma e esforço (180 h)

| Etapa | Atividades | Dias | Horas |
| --- | --- | --- | --- |
| 1. Alinhamento | Premissas e pendências, desenho final | 1,5 | 12 |
| 2. Construção | Tabelas, origem no produto, campos e totais, 4 regras de preço, telas, documento, teste automatizado da integração | 7,25 | 58 |
| 3. Testes internos | Cenários 1 a 11 e 13 a 15 | 2,25 | 18 |
| 4. Teste integrado | Cenário 12 contra o Protheus de QA, ajuste de arredondamento | 4,25 | 34 |
| 5. Homologação | Validação pela Eplast e correções | 3 | 24 |
| 6. Implantação | Deploy, carga das tabelas e da configuração do CPQ, conferência | 1,5 | 12 |
| 7. Fase 2 | Origem automática e segurança da integração (EPLAST-63) | 2,75 | 22 |
| **Total** | | **22,5** | **180** |

## 11. Pendências de confirmação, com as respostas da Eplast (09/12/2026)

| # | Pendência | Resposta da Eplast |
| --- | --- | --- |
| P1 | A origem do ICMS é a filial da oportunidade, mesmo quando outra filial despacha? | Sim, a filial de faturamento é sempre a filial da oportunidade |
| P2 | Cálculo como venda de mercadoria em todas as cotações? | Não há diferença por tipo de operação |
| P3 | Arredondamento do Protheus: por item ou no total, e com quantas casas? | **Em aberto, com o Luiz (TOTVS)** |
| P4 | A base do IBS e do CBS exclui só o ICMS? | Até 31/12/2026 tira também PIS e COFINS da base; a partir de 01/01/2027 não existem mais PIS e COFINS. **Alíquotas de PIS e COFINS e a ordem de cálculo em aberto** |
| P5 | Alíquotas de IBS e CBS de 2026 e 2027; há alíquota por produto? | Hoje CBS 0,9%, IBS estadual 0,1%, IBS municipal 0,00%. 2027 em discussão (CBS provável 11,2%, IBS estadual 0,05%, IBS municipal 0,05%). Tabela editável. Sem alíquota por produto |
| P6 | Códigos de origem e os 4% para 1, 2, 3 e 8 | Deixar configurados todos os códigos da tabela 5.2. A TOTVS vai incluir a origem na API de produtos; até lá, carga de dados |
| P7 | Tabela de ICMS e forma do benefício do ES | Base nacional; ajuste manual só no ES × ES, com alíquota direta |
| P8 | A integração de produtos vai enviar a origem? Em quanto tempo? | **Prazo em aberto, com o Luiz** |
| P9 | ICMS fora da base no Protheus de QA | Patrícia já configurou na base de QA |
| P10 | O pedido atual continua aceito pela API do Protheus em janeiro? | Teste em janeiro |
| P11 | Texto da nota informativa no documento | Informar que em 2026 os valores de IBS e CBS são apenas informativos; a partir de 2027 pode tirar |
| P12 | Quem homologa no lugar da Tatiana no Ano-Novo | Homologar até 22/12, com tudo em produção e funcionando |

As perguntas em aberto (P3, P8 e as alíquotas de PIS e COFINS de P4) foram enviadas à Eplast e ao
Luiz em 09/12, com prazo até 11/12.

## 12. Riscos

| Risco | Efeito | Como tratar |
| --- | --- | --- |
| Origem do produto não chegar do Protheus a tempo | Cotação sem cálculo para produtos sem origem | Carga por arquivo exportado do Protheus |
| Arredondamento diferente do Protheus | Centavos divergentes entre cotação e nota | P3 antes da construção e cenário 12 |
| PIS e COFINS de 2026 sem resposta | Base dos valores informativos de dezembro errada | Pergunta enviada em 09/12; prazo 11/12 |
| Implantação perto do Natal | Pouca margem para correção | Fase 1 só informativa: até 04/01 dá para corrigir sem impacto na cobrança |
| Tatiana fora na semana do Ano-Novo | Conferência de 04/01 sem a dona do processo | Paty e a assistente acompanham desde o início |
