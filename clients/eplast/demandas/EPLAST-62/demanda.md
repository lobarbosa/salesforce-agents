# IBS e CBS nas cotações do CPQ (reforma tributária)

Mostrar CBS, IBS estadual e IBS municipal separados na cotação do CPQ, com o total com IBS e CBS, seguindo o cálculo do Protheus. Prazo: homologar até 22/12/2026, com tudo em produção.

O texto abaixo é o documento técnico de arquitetura (versão 2, 09/12/2026), com o diagnóstico feito na QAS só por metadata em 04/12 e as respostas da Eplast de 09/12. Os nomes de campo e objeto novos são propostas; o recon e o design confirmam tudo contra a org antes de construir.

## Resumo

A Eplast precisa mostrar **IBS e CBS separados na cotação do CPQ**, como já mostra o IPI, com valores que batam com o que o Protheus calcula no faturamento. O obstáculo é o ICMS: ele vem embutido no preço do catálogo de cada cliente, calculado fora do sistema numa planilha e importado quase todo mês. O Salesforce não conhece a alíquota de ICMS de nenhuma venda, e o IBS e o CBS são calculados sobre o valor **sem ICMS** (e, até 31/12/2026, também sem PIS e COFINS).

A solução é uma tabela de alíquotas de ICMS e uma tabela de alíquotas de CBS, IBS estadual e IBS municipal, as duas editáveis pela própria Eplast e com vigência. Uma regra de preço do CPQ cruza a UF da filial da oportunidade, a UF de cobrança do cliente e a origem do produto (que passa a vir do Protheus), tira os impostos da base e calcula CBS e IBS linha a linha, com um segundo total na cotação. Em 2026 os valores aparecem com o aviso de que são informativos. O pedido ao Protheus não muda.

| Quem | O que faz |
| --- | --- |
| Dev Salesforce (Konecta) | Tabelas de alíquotas, campo de origem no produto e carga inicial, campos e regra de preço do CPQ, totais, sincronização com a cotação padrão, documento da cotação, testes na sandbox de dev e QA |
| Dev Protheus (TOTVS, Luiz) | Incluir a origem da mercadoria na API de produtos, informar o prazo dessa alteração, responder ao item 3 |
| Fiscal e comercial da Eplast (Tatiana e Patrícia) | Conferir a carga da tabela de ICMS (base nacional e o benefício ES × ES), validar os valores, homologar |
| Consultor | Subida em produção até 22/12 e acompanhamento em janeiro |

| Marco | Data |
| --- | --- |
| Homologação pela Eplast e produção funcionando, valores informativos | até 22/12 |
| Valendo, sem PIS e COFINS e com as alíquotas de 2027 | a partir de 01/01/2027 |
| Teste integrado com o Protheus de QA (Patrícia já configurou a base) | janeiro de 2027 |

Status: análise, com as respostas da Eplast de 09/12 incorporadas. Fontes: reunião "Tributário Eplast" de 04/12, respostas da Eplast de 09/12 e metadata da QAS da Eplast, lida em 04/12 sem acesso a registros.

## Respostas da Eplast (09/12)

Numeração da lista de pendências da Eplast (item 11 do anexo dela).

| # | Resposta | Efeito na solução |
| --- | --- | --- |
| 1 | A filial de faturamento é sempre a filial da oportunidade | Origem da venda = UF da filial da oportunidade |
| 2 | Não há diferença por tipo de operação | Uma regra só, sem variação por tipo de operação |
| 3 | Com o Luiz (TOTVS) | Em aberto |
| 4 | Até 31/12/2026 o PIS e a COFINS saem da base; a partir de 01/01/2027 não existem mais | Base de 2026 sem ICMS, PIS e COFINS; base de 2027 sem ICMS. PIS e COFINS entram na tabela de alíquotas com vigência até 31/12/2026 |
| 5 | Hoje: CBS 0,9%, IBS estadual 0,1%, IBS municipal 0,00%. 2027, em discussão: CBS provável 11,2%, IBS estadual 0,05%, IBS municipal 0,05%. Tabela editável. Sem alíquota diferenciada por produto | IBS dividido em estadual e municipal. Tabela de alíquotas editável pela Eplast, com vigência; nada por produto |
| 6 | Configurar todos os códigos de origem da mercadoria (item 5.2). A TOTVS vai incluir a origem na API de produtos; envio via carga de dados | Campo de origem com os códigos 0 a 8; carga inicial por arquivo e, depois, pela API |
| 7 | Tabela de ICMS pela base nacional; ajuste manual só no ES, com benefício nas vendas ES × ES, com a alíquota direta | A tabela guarda a alíquota final; o benefício do ES é a própria alíquota do par ES × ES, sem campo de redução de base |
| 8 | Com o Luiz: prazo da alteração da API de produtos | Em aberto; define se a carga inicial por arquivo é provisória ou a única fonte até janeiro |
| 9 | Patrícia já configurou a base de QA do Totvs | Teste integrado possível |
| 10 | Teste em janeiro | A comparação linha a linha com o Protheus fica para janeiro; a homologação de dezembro confere o cálculo contra a regra |
| 11 | Em 2026 os valores de IBS e CBS são só informativos; a partir de 2027 pode tirar o aviso | Aviso no documento e na tela da cotação, controlado por data, sem novo deploy em janeiro |
| 12 | Homologar até 22/12, com tudo em produção e funcionando | Prazo de produção: 22/12 |

## Diagnóstico

Feito em 04/12/2026 na `sbx-eplast-qa` (a QAS da Eplast, cópia parcial da produção), só com metadata: objetos, campos, Flows e classes. Nenhum registro foi lido. As regras de preço do CPQ são registros e por isso não foram conferidas.

| Ponto | Como está hoje | Onde |
| --- | --- | --- |
| Origem do preço | Preço de lista por cliente, num catálogo travado por conta, importado quase todo mês. O ICMS já vem dentro do preço | Catálogos de preço; carga feita pela Eplast |
| Cálculo do IPI | Campos fórmula, sem o motor do CPQ: alíquota vem do produto e valor = preço × alíquota | `SBQQ__QuoteLine__c.IPIRate__c`, `IPIAmount__c`, `Total_sem_IPI__c` |
| Cotação padrão | O Flow `QuoteLineCPQFlow` (depois de salvar, ativo) copia cada linha do CPQ: preço líquido vira preço unitário, preço de lista vira valor sem IPI | `QuoteLineItem.UnitPrice`, `QuoteLineItem.AmountNoIPI__c`; total de IPI lido de `Quote.Tax` |
| Origem da venda | A oportunidade tem a filial de faturamento; a cotação do CPQ já expõe a UF da filial | `Opportunity.Branch__c`, `Branch__c.Address__c`, `SBQQ__Quote__c.BranchState__c` |
| Destino da venda | Endereço de cobrança da conta (entrega não é usada) | `Account.BillingAddress` |
| Produto | Alíquota de IPI e código do Protheus. Sem origem da mercadoria, NCM ou classificação tributária | `Product2.IPIRate__c`, `Product2.ProtheusId__c` |
| Entrada de produtos | Nenhum código no Salesforce cria produto: a integração externa grava pelo código do Protheus | `Product2.ProtheusId__c` |
| Pedido ao Protheus | Leva só preço: unitário e total por item sem IPI, valor do pedido e desconto. Nenhum imposto | Classe `OrderAdapter` |
| ICMS, PIS, COFINS, IBS e CBS | Não existe campo, tabela nem cálculo | — |

### Regras de negócio confirmadas

| Regra | Fonte |
| --- | --- |
| Base do IBS e do CBS: valor sem ICMS; em 2026 também sem PIS e COFINS | reunião de 04/12; resposta 4 de 09/12 |
| Origem = UF da filial da oportunidade; destino = endereço de cobrança do cliente | reunião de 04/12; resposta 1 de 09/12 |
| Venda para o mesmo estado: alíquota interna da UF | reunião de 04/12 |
| Produto importado vendido para outro estado: 4% | códigos a confirmar (pergunta 6) |
| Benefício do ES: alíquota direta no par ES × ES | resposta 7 de 09/12 |
| CBS, IBS estadual e IBS municipal sem diferença por produto ou por tipo de operação | respostas 2 e 5 de 09/12 |
| Em 2026 os valores são informativos | resposta 11 de 09/12 |
| O pedido ao Protheus não muda | reunião de 04/12 |

Achado de segurança, fora do escopo: o usuário e a senha da integração com o Protheus estão em texto aberto no Custom Metadata `Protheus__mdt`, e o endereço usa `http`. Recomendação: trocar a senha, mover para Named Credential e usar `https`. Não ler nem copiar o valor.

## Arquitetura alvo

Fluxo depois da mudança: o Protheus envia a origem da mercadoria junto com o produto (até lá, carga por arquivo). Na cotação do CPQ, uma regra de preço lê a UF da filial da oportunidade, a UF de cobrança do cliente e a origem do produto, consulta a tabela de ICMS e grava a alíquota na linha. Campos fórmula tiram ICMS, PIS e COFINS do preço conforme a data da cotação e calculam CBS, IBS estadual e IBS municipal com as alíquotas da vigência. Os totais sobem para a cotação do CPQ, o Flow de sincronização leva os valores para a cotação padrão e o documento da cotação os mostra, com o aviso de valor informativo em 2026. O pedido segue para o Protheus como hoje.

| Componente | Novo ou alterado | Lado |
| --- | --- | --- |
| Tabela de ICMS (`ICMSRate__c`, nome proposto): UF de origem × UF de destino, alíquota final, vigência | novo | Salesforce |
| Tabela de alíquotas (`TaxRate__c`, nome proposto): CBS, IBS estadual, IBS municipal, PIS e COFINS, com início e fim de vigência, editável pela Eplast | novo | Salesforce |
| Origem da mercadoria em `Product2` (`GoodsOrigin__c`, nome proposto), códigos 0 a 8 | novo | Salesforce |
| Carga inicial da origem dos produtos, por arquivo exportado do Protheus | carga | Salesforce |
| Envio da origem da mercadoria na API de produtos | alterado | Protheus |
| Regra de preço do CPQ com consulta à tabela de ICMS (Price Rule + Lookup Query) | novo | Salesforce |
| Campos da linha do CPQ: alíquota de ICMS, base, alíquotas e valores de CBS, IBS estadual e IBS municipal | novo | Salesforce |
| Totais na cotação do CPQ: CBS, IBS e total com IBS e CBS; aviso de valor informativo | novo | Salesforce |
| Flow `QuoteLineCPQFlow` e campos espelho em `QuoteLineItem` e `Quote` | nova versão do Flow | Salesforce |
| Modelo do documento da cotação | alterado | Salesforce |
| Pedido ao Protheus (`OrderAdapter`) | sem mudança | ambos |

Cálculo por configuração do CPQ, sem Apex, como a Eplast pediu na implantação do CPQ. As alíquotas ficam em objeto, e não em Custom Metadata, porque a Eplast pediu para editá-las sem depender de implantação (resposta 5).

## Contrato de integração (para o time Protheus)

| Hoje | Depois |
| --- | --- |
| Produto chega ao Salesforce com código do Protheus e alíquota de IPI | Produto chega também com a origem da mercadoria (código de 0 a 8, como no cadastro do Protheus) |
| Pedido vai ao Protheus pelo `OrderAdapter`, só com preços | Sem mudança |

- Origem da mercadoria: um dígito de 0 a 8, exatamente o código do cadastro de produto do Protheus. Produto sem origem vai vazio, e a cotação avisa em vez de calcular.
- Gravado pela mesma chamada que hoje grava o produto pelo código do Protheus (`Product2.ProtheusId__c`), por upsert.

Carga inicial por arquivo (para 22/12): a Eplast exporta do Protheus o código e a origem de cada produto ativo, num arquivo com duas colunas. A carga é feita antes da homologação, na QA e em produção. Enquanto a API não enviar a origem, produto novo ou alterado fica sem origem até a próxima carga.

## Construção no Salesforce

1. **Tabela de ICMS:** objeto novo, uma linha por par UF de origem × UF de destino (mesmo estado: origem = destino); UF de origem e de destino (lista), alíquota final (percentual), início e fim da vigência. Carga inicial com a base nacional das alíquotas internas e interestaduais; a Eplast confere e ajusta a linha ES × ES. Permission set de edição para fiscal e preço; leitura para os perfis comerciais. Nenhum perfil alterado.
2. **Tabela de alíquotas:** objeto novo, uma linha por imposto e vigência (CBS, IBS estadual, IBS municipal, PIS, COFINS). Carga inicial: CBS 0,9%, IBS estadual 0,1% e IBS municipal 0,00% até 31/12/2026; PIS e COFINS até 31/12/2026 (alíquotas a confirmar); as de 2027 quando definidas, a partir de 01/01/2027.
3. **Origem da mercadoria:** campo novo em `Product2`, lista de 0 a 8. Carga inicial por arquivo; depois, API de produtos. Edição só para o usuário da integração e administradores.
4. **Campos do CPQ:** em `SBQQ__QuoteLine__c`, alíquota de ICMS (gravada pela regra), base, alíquotas e valores de CBS, IBS estadual e IBS municipal. Em `SBQQ__Quote__c`, totais de CBS e IBS, total com IBS e CBS e o aviso informativo, ligado enquanto a data da cotação for de 2026.
5. **Regra de preço:** Price Rule com Lookup Query na tabela de ICMS pelas três chaves; com dado faltando, grava vazio e a cotação avisa. Alíquotas de CBS, IBS, PIS e COFINS lidas pela data da cotação.
6. **Totais, sincronização e documento:** roll-up ou variável de resumo do CPQ; nova versão do Flow `QuoteLineCPQFlow` levando os valores para campos espelho em `QuoteLineItem` e `Quote`; documento da cotação com CBS e IBS por linha, os dois totais e o aviso em 2026.

Não muda: o pedido ao Protheus (`OrderAdapter`), o cálculo do IPI, o total de hoje e a importação mensal dos catálogos de preço.

## Regra de cálculo

Alíquota de ICMS da venda, nesta ordem:
1. Mesmo estado (UF da filial da oportunidade = UF de cobrança do cliente): alíquota interna da tabela. No ES × ES, a alíquota do benefício cadastrada na linha.
2. Outro estado, produto importado: 4%. Pela regra geral, origens 1, 2, 3 e 8; 6 e 7 (importado sem similar nacional) fora dos 4%. A confirmar na pergunta 6.
3. Outro estado, produto nacional: interestadual da tabela para o par.
4. Sem dado (produto sem origem, cliente sem UF de cobrança, par sem linha): a cotação avisa e não calcula. Nunca mostra valor estimado.

Base do IBS e do CBS (ICMS, PIS e COFINS são "por dentro"):
- até 31/12/2026: preço × quantidade, sem ICMS, PIS e COFINS;
- a partir de 01/01/2027: preço × quantidade, sem ICMS.
A ordem exata em 2026 (PIS e COFINS sobre o preço com ou sem ICMS) e as alíquotas de PIS e COFINS são a pergunta 3.

CBS = base × alíquota de CBS da vigência. IBS = base × (IBS estadual + IBS municipal), mostrados separados. Totais: total de hoje, total de CBS, total de IBS, total com IBS e CBS e o aviso informativo em 2026.

Exemplo ilustrativo (valores fictícios, base sem PIS e COFINS, alíquotas de 2026): preço R$ 100,00, interestadual, produto nacional, ICMS 12%: base R$ 88,00; CBS 0,9% = R$ 0,79; IBS estadual 0,1% = R$ 0,09; IBS municipal 0,00% = R$ 0,00. O arredondamento tem de seguir o do Protheus (pergunta 4).

## Testes, implantação e rollback

| # | Cenário | Esperado |
| --- | --- | --- |
| 1 | Filial e cliente na mesma UF | Alíquota interna da UF |
| 2 | Outro estado, produto nacional, uma UF de cada região | Interestadual da tabela |
| 3 | Outro estado, produto importado (origens 1, 2, 3 e 8) | 4% |
| 4 | Outro estado, importado sem similar (origens 6 e 7) | Interestadual, não 4% |
| 5 | Venda ES × ES | Alíquota do benefício, cadastrada na linha |
| 6 | Produto sem origem, cliente sem UF, par sem linha na tabela | Aviso na cotação, sem IBS e CBS |
| 7 | Cotação de 2026 e cotação com data de 2027 | 2026: base sem ICMS, PIS e COFINS, aviso informativo. 2027: base sem ICMS, alíquotas de 2027, sem aviso |
| 8 | Alteração de alíquota na tabela pela Eplast | Cotação nova usa a alíquota nova, sem deploy |
| 9 | Regressão | IPI, total de hoje, aprovação de preço e envio do pedido sem mudança |
| 10 | Mesma venda montada no Protheus de QA (janeiro) | Valores iguais linha a linha, centavos incluídos |

O cenário 10 fica para janeiro. A homologação de dezembro confere os cenários 1 a 9 contra a regra.

Implantação em produção (consultor): tabelas com carga inicial conferida pela Eplast; carga da origem dos produtos; deploy dos campos, regra e documento; ativação da nova versão do Flow; até 22/12 em produção com o aviso informativo; antes de 01/01, cadastrar as alíquotas de 2027 e fechar PIS e COFINS em 31/12/2026 (o aviso some pela data); janeiro, teste integrado e conferência da primeira cotação real contra a primeira nota.

Rollback: desativar a regra de preço; tirar os campos novos do layout e do documento; voltar o modelo do documento; reativar a versão anterior do Flow; tabelas e origem do produto ficam (sem a regra, não afetam nada).

## Perguntas em aberto

TOTVS (Luiz):
1. Item 3 da lista da Eplast.
2. Prazo da API de produtos com a origem (item 8). Até lá, carga por arquivo.
3. PIS e COFINS em 2026: alíquotas e se incidem sobre o preço com ou sem ICMS.
4. Arredondamento: por item ou no total da nota, e com quantas casas.
5. Pedido em janeiro: a inclusão do IBS e do CBS muda algum campo obrigatório do pedido recebido pela API?

Fiscal da Eplast:
6. Os 4% valem para as origens 1, 2, 3 e 8 e não para 6 e 7?
7. Há venda a consumidor final não contribuinte de ICMS (DIFAL)?
8. Quem exporta do Protheus o arquivo com código e origem dos produtos ativos, e até quando?

TI da Eplast:
9. Qual modelo de documento da cotação o cliente recebe (PDF da cotação padrão ou modelo do CPQ), e quem pode alterá-lo?
10. Quantas regras de preço do CPQ estão ativas e alguma altera o preço com base no IPI? (lista de nomes, sem valores)
11. Quem preenche hoje `Quote.Tax`, que alimenta o total de IPI?

## Pontos técnicos a validar no design

- A Lookup Query do CPQ consegue cruzar as três chaves e gravar a alíquota num campo customizado da linha? Em que evento de cálculo a regra roda?
- Como a linha lê a alíquota de CBS, IBS, PIS e COFINS da vigência da data da cotação (segunda Lookup Query ou campo gravado na cotação)?
- Base, CBS e IBS por fórmula ou por ação da regra (valor gravado, mais fácil de auditar)?
- A UF da filial e a de cobrança chegam à linha por fórmula da cotação ou precisam ser gravadas antes do cálculo?
- Totais por roll-up na cotação do CPQ ou variável de resumo?
- O Flow `QuoteLineCPQFlow` é o único caminho até a cotação padrão? Há risco de ordem de execução com os triggers do CPQ?
- Onde fica o modelo do PDF da cotação e se ele entra em metadata ou é configuração manual.

## Premissas e riscos

Premissas: o pedido ao Protheus não muda; a Eplast mantém as tabelas de alíquotas; o cálculo é feito pela configuração do CPQ, sem Apex; em dezembro os valores são informativos e a comparação com o Protheus fica para janeiro.

| Risco | Efeito | Como tratar |
| --- | --- | --- |
| Prazo de 22/12, cerca de 9 dias úteis, com análise, design, build, QA e homologação | Não chegar a produção até 22/12 | Gates aprovados no mesmo dia; homologação marcada para 18/12 |
| Arquivo de origem dos produtos não chegar a tempo | Cotação sem cálculo para os produtos sem origem | Pedir o arquivo à Eplast já (pergunta 8) |
| PIS e COFINS de 2026 sem resposta | Valores informativos de dezembro com base errada | Pergunta 3 antes do build; se não vier, mostrar só com base sem ICMS e registrar a diferença |
| Arredondamento diferente do Protheus | Centavos divergentes entre cotação e nota | Pergunta 4 e cenário 10 em janeiro |
| Regras de preço do CPQ existentes não conferidas | Conflito com a regra nova | Pergunta 10 e recon antes do design |
| Alíquotas de 2027 definidas em cima da hora | Cotação de janeiro com alíquota provisória | A tabela editável permite trocar sem deploy |
