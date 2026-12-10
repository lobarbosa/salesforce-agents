# EPLAST-62 · Roteiro de teste: IBS e CBS nas cotações

**O que foi entregue.** A cotação do CPQ passa a calcular, em cada linha, o ICMS (pela tabela de alíquotas por estado), o preço sem ICMS, o IBS (estadual e municipal) e a CBS, e a cotação mostra os totais. Em 2026 os valores são só informativos: o total atual da cotação não muda. Quando falta dado (origem do produto, estado de cobrança do cliente ou alíquota cadastrada), a linha não calcula e a cotação avisa.

**Situação do teste automático:** o time conferiu pela tela do CPQ, na sandbox de QA, com cotações de teste: SP para RJ (repetido nesta rodada como prova de que tudo segue funcionando: 88,00 / 0,79 / 0,09), SP para SP, ES para ES, produto importado (origens 1, 2, 3 e 8), origens 4 a 7, produto sem origem, cliente sem estado, par de estados sem alíquota, alteração de alíquota na tabela e totais com três linhas. Ficaram para quem segue este roteiro, por limite do ambiente de teste e por decisão do responsável de 10/12: a cotação de 2027 (Teste 7, só dá para criar a partir de 01/01/2027, porque a data de referência é a de criação da cotação), o usuário comercial sem permissão de editar a tabela (Teste 8, o time não consegue entrar como outro usuário) e a geração do pedido (Teste 9, dispara o envio ao Protheus). Os Testes 5 e 6 de tela (aviso no documento da cotação e como a pessoa enxerga o aviso) também valem uma conferência visual.

## Antes de começar

- **Ambiente:** a sandbox "QAS" da Eplast (a que aparece como "Sandbox (QAS)" no topo da tela).
- **Perfil:** um usuário comercial (por exemplo, perfil "Comercial - Analista") que já tenha o acesso "Impostos na cotação" (permission set `PS_Comercial_ImpostosCotacao`, nome que o time técnico reconhece). Para o Teste 8, um usuário comercial **sem** o acesso de edição da tabela.
- **Dados de teste:** crie uma conta de teste com o nome "TESTE EPLAST-62 RJ" e o endereço de cobrança no estado RJ, uma oportunidade de teste da filial de São Paulo, e uma cotação para essa oportunidade. Crie um produto de teste com **Origem da mercadoria** = 0 e preço de lista R$ 100,00. Use sempre esses registros de teste.
- **Como calcular:** na cotação, clique em **Edit Lines**, adicione o produto, clique em **Calculate** e depois **Save**. Volte à cotação e confira os campos da linha em **Quote Lines**.

## Teste 1 — Venda de São Paulo para o Rio de Janeiro, produto nacional

1. Abra a cotação de teste (filial de São Paulo, conta com cobrança no RJ).
2. Clique em **Edit Lines**, adicione o produto de teste (origem 0, R$ 100,00, quantidade 1).
3. Clique em **Calculate** e espere terminar; clique em **Save**.
4. Abra a linha da cotação (**Quote Lines**) e leia os campos.

**Resultado esperado:** Alíquota de ICMS (%) = 12; Preço sem ICMS = 88,00; Base de IBS e CBS = 88,00; Valor de CBS = 0,79; Valor de IBS estadual = 0,09; Valor de IBS municipal = 0,00 (ou vazio); Aviso de IBS e CBS vazio. Na cotação: Total de CBS = 0,79; Total de IBS = 0,09; Total com IBS e CBS = 100,88.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Venda dentro do mesmo estado e dentro do Espírito Santo

1. Crie uma cotação com filial de SP e conta com cobrança em SP; adicione o produto de teste, Calculate e Save.
2. Repita com filial do ES e conta do ES.

**Resultado esperado:** SP para SP: Alíquota de ICMS 18; Base 82,00; CBS 0,74; IBS estadual 0,08. ES para ES: Alíquota de ICMS 7; Base 93,00; CBS 0,84; IBS estadual 0,09.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Produto importado para outro estado

1. Crie quatro produtos de teste com Origem da mercadoria 1, 2, 3 e 8 (R$ 100,00 cada).
2. Em uma cotação SP para RJ, adicione os quatro, Calculate e Save.
3. Em outra cotação SP para RJ, adicione produtos com origem 4, 5, 6 e 7, Calculate e Save.

**Resultado esperado:** origens 1, 2, 3 e 8: Alíquota de ICMS = 4; Base = 96,00; CBS 0,86; IBS estadual 0,10 em cada linha. Origens 4, 5, 6 e 7: Alíquota de ICMS = 12 (a da tabela, não 4); Base 88,00.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — Dado faltando: a linha não calcula e avisa

1. Cotação SP para SP com um produto de teste **sem** Origem da mercadoria; Calculate e Save.
2. Cotação com conta de teste **sem estado de cobrança**; Calculate e Save.
3. Cotação de GO para AC (par de estados que não está na tabela); Calculate e Save.

**Resultado esperado:** nos três casos, Base de IBS e CBS, Valor de CBS e Valor de IBS ficam **vazios** (nunca 0,00). O campo Aviso de IBS e CBS da linha diz "IBS e CBS não calculados: falta origem do produto, UF de cobrança do cliente ou alíquota cadastrada para a UF e a data." A cotação mostra a Mensagem de aviso de IBS e CBS ("1 linha(s) sem cálculo de IBS e CBS: confira a origem do produto, a UF de cobrança do cliente e as tabelas de alíquotas.") e o Total com IBS e CBS fica vazio.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Aviso de 2026 e totais da cotação

1. Em uma cotação de teste com três linhas calculadas (produtos com IPI 0, 5% e 9,75%), abra a cotação.
2. Leia a Nota informativa de IBS e CBS, os totais e o total atual.
3. Gere o documento da cotação (**Generate Document**) e procure o aviso.

**Resultado esperado:** Nota informativa = "Em 2026 os valores de IBS e CBS são apenas informativos."; Total de CBS = soma da CBS das linhas; Total de IBS = soma do IBS estadual e municipal; Total com IBS e CBS = valor da cotação (314,75) + CBS + IBS (317,39 no exemplo de três linhas R$ 100,00); o valor da cotação (314,75) e o IPI das linhas (0; 5,00; 9,75) não mudam. O aviso aparece também no documento da cotação.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 6 — Alterar uma alíquota vale só para cotação nova

1. Abra **Alíquotas de ICMS** e cadastre (com o usuário do fiscal) um registro de teste, por exemplo UF de origem GO, UF de destino AC, Alíquota 9, vigência 01/01/2026 a 31/12/2026.
2. Crie uma cotação nova GO para AC com o produto de teste; Calculate e Save.
3. Abra uma cotação GO para AC feita antes (que ficou com aviso) e confira que não mudou.
4. Apague o registro de teste.

**Resultado esperado:** a cotação nova usa ICMS 9, Base 91,00 e CBS 0,82; a antiga continua como estava.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 7 — Cotação de 2027 (a conferir depois de 01/01/2027)

Pré-requisito: a alíquota de 2027 já está cadastrada na aba **Alíquotas de IBS e CBS** (vigência 01/01/2027 a 31/12/2027: CBS 10,4%; IBS estadual 0,05%; IBS municipal 0,05%; PIS e COFINS zerados, confirmado pela Eplast em 10/12). Só dá para conferir a partir de 01/01/2027.

1. Crie uma cotação de teste em 2027 (SP para RJ, produto de teste de R$ 100,00); Calculate e Save.

**Resultado esperado:** Base de IBS e CBS = 88,00; Valor de CBS = 9,15; Valor de IBS estadual = 0,04; Valor de IBS municipal = 0,04; Total com IBS e CBS da cotação = 109,23; a Nota informativa de IBS e CBS fica vazia (o aviso de "apenas informativos" não aparece).

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 8 — Usuário comercial lê a tabela mas não edita

1. Entre com um usuário comercial que **não** tem o acesso de edição das tabelas (por exemplo, o usuário comercial indicado para o teste, depois de receber o acesso "Impostos na cotação").
2. Abra a aba **Alíquotas de ICMS** e abra um registro de teste.
3. Tente editar a Alíquota (%) e salvar.

**Resultado esperado:** o registro abre para leitura; ao editar, a plataforma recusa (sem permissão).

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 9 — Pedido gerado a partir da cotação

1. Com a cotação de teste calculada (Teste 1), gere o pedido como é feito hoje.
2. Compare os campos do pedido (preços, IPI, totais) com os de uma cotação equivalente feita antes desta entrega.

**Resultado esperado:** o pedido sai igual ao de antes, sem campo novo de IBS e CBS.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que assumimos e você precisa confirmar

- **Origem da mercadoria por arquivo:** enquanto o sistema da TOTVS não enviar a origem, ela é carregada por arquivo e é a única fonte.
- **Arredondamento:** por linha, com 2 casas (meio para cima). A comparação centavo a centavo com o Protheus fica para janeiro.
- **Pedido para o Protheus:** segue como hoje; o Salesforce não envia IBS nem CBS.
- **Base de cálculo:** preço líquido da linha vezes a quantidade, sem ICMS. PIS e COFINS ficam fora da conta em 2026, conforme a direção da Eplast de 10/12.
- **Cotações que já existem:** não são recalculadas sozinhas; só a cotação nova, ou uma cotação recalculada pelo vendedor, ganha IBS e CBS.
- **Texto do aviso e documento da cotação:** o texto de "apenas informativos" e a posição no documento devem ser aprovados por você.
- **Alíquotas de 2027:** CBS 10,4%, IBS estadual 0,05%, IBS municipal 0,05%, PIS e COFINS zerados e base igual ao preço sem ICMS, conforme resposta da Eplast de 10/12 (definitivas). Confirme.
- **Valores da tabela de ICMS (inclusive o benefício do ES para o ES, 7%) e das alíquotas de dezembro:** conferidos pelo fiscal; se os valores de dezembro de 2026 são aceitos como informativos fica para a homologação.
- **Subida em produção:** as regras entram desligadas e são ligadas depois de uma cotação de teste.

## O que não dá para conferir pela tela

- Carga das tabelas e das regras do CPQ, e conferência de campo a campo das 46 ações de preço: evidência em `05-testes.md` (consultas na sandbox de QA).
- Que a origem 9 é recusada na carga do produto: provado por Apex na rodada anterior, em `05-testes.md`.
- Os Testes 7, 8 e 9 são a prova da homologação (decisão do responsável de 10/12): a esteira não consegue simular a data de 2027, entrar como outro usuário nem gerar pedido sem acionar o Protheus. A prova estrutural do Teste 8 (permissão comercial só lê, fiscal lê e edita) está em `05-testes.md`.
- Comparação com a nota fiscal em janeiro: depende de dado real da Eplast.
