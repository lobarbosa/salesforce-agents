# EPLAST-62 · Roteiro de teste: IBS e CBS nas cotações

**O que foi entregue.** Na cotação do CPQ, cada linha passa a mostrar a alíquota de ICMS aplicada, a base de cálculo, a CBS, o IBS estadual e o IBS municipal. A cotação mostra os totais de CBS, de IBS e o total com IBS e CBS, e, em 2026, o aviso de que os valores são apenas informativos. O pedido enviado ao Protheus não muda. Os valores vêm de duas tabelas que a Eplast mantém (alíquotas de ICMS por estado e alíquotas de IBS e CBS por vigência) e da origem da mercadoria, cadastrada em cada produto.

**Situação do teste automático:** o time testou na sandbox de QA (QAS) e comprovou que a busca das alíquotas funciona (ICMS 12% de SP para RJ, 18% dentro de SP, 4% para produto importado de origem 1, 2, 3 ou 8, CBS 0,9%) e que a origem 9 é recusada no produto. **Ainda não está comprovado, e por isso este roteiro pode reprovar até a correção:** o valor da base e da CBS/IBS saiu errado no teste (base 99,88 em vez de 88,00 no exemplo), e produto sem origem foi calculado em vez de avisar. Esses dois pontos voltam ao time técnico antes da homologação. Também ficaram para quem segue este roteiro: o teste de usuário sem permissão (não há usuário comercial ativo indicado na QAS), a cotação de 2027 (a tabela só tem 2026), a tela e o documento da cotação. Use este roteiro depois que o time avisar que a correção está na QAS.

## Antes de começar

- **Ambiente:** sandbox QAS da Eplast (`eplast--qas`).
- **Perfil:** vendedor (comercial) com o acesso aos impostos da cotação; para o Teste 9, um usuário comercial **sem** o acesso de edição das tabelas de impostos.
- **Dados de teste (crie com o nome começando por "TESTE EPLAST-62"):**
  - uma filial em SP, uma conta de cliente com endereço de cobrança em RJ e uma oportunidade nessa filial;
  - produtos de teste com preço de lista R$ 100,00 e origem 0, 1 e sem origem;
  - uma cotação por teste, com uma linha de quantidade 1.
- Para ver os valores de impostos no editor de linhas, abra a cotação, clique em **Edit Lines**, clique em **Calculate** e depois em **Save**.
- Alíquotas de 2026 cadastradas: CBS 0,9%, IBS estadual 0,1%, IBS municipal 0,00%, PIS e COFINS 0 (provisório, até a Eplast e a TOTVS definirem).

## Teste 1 — Venda para outro estado, produto nacional

1. Abra a cotação de teste da filial SP, cliente RJ, produto de origem 0, preço R$ 100,00.
2. Clique em **Edit Lines**, depois em **Calculate** e em **Save**.
3. Abra a linha na cotação e olhe os campos de impostos.

**Resultado esperado:** alíquota de ICMS 12%; base sem ICMS R$ 88,00; CBS R$ 0,79; IBS estadual R$ 0,09; IBS municipal R$ 0,00; sem aviso de dado faltando.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Venda dentro do mesmo estado

1. Use uma cotação de filial SP, cliente SP, produto de origem 0, preço R$ 100,00.
2. **Edit Lines**, **Calculate**, **Save**.

**Resultado esperado:** alíquota de ICMS 18% (a interna de SP da tabela); base R$ 82,00; CBS R$ 0,74; IBS estadual R$ 0,08; IBS municipal R$ 0,00.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Produto importado para outro estado paga 4%

1. Use uma cotação de filial SP, cliente RJ, com quatro linhas, produtos de origem 1, 2, 3 e 8.
2. **Edit Lines**, **Calculate**, **Save**.

**Resultado esperado:** as quatro linhas com ICMS 4%; base R$ 96,00 em cada; CBS R$ 0,86; IBS estadual R$ 0,10.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — Origem fora da lista de 4% não recebe 4%

1. Use uma cotação de filial SP, cliente RJ, com produtos de origem 0, 4, 5, 6 e 7.
2. **Edit Lines**, **Calculate**, **Save**.

**Resultado esperado:** ICMS 12% (o do par SP e RJ da tabela) em todas as linhas, e não 4%.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Venda dentro do ES

1. Use uma cotação de filial ES, cliente ES, produto de origem 0.
2. **Edit Lines**, **Calculate**, **Save**.

**Resultado esperado:** alíquota de ICMS igual à cadastrada para o par ES e ES na tabela (benefício do ES, 7% na carga de teste); a linha não mostra campo de redução de base.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 6 — Dado faltando: avisa e não calcula

Faça três cotações: (a) produto **sem origem**, venda dentro de SP; (b) cliente **sem estado** no endereço de cobrança; (c) filial GO e cliente AC (par que não existe na tabela). Em cada uma: **Edit Lines**, **Calculate**, **Save**.

**Resultado esperado:** nas três, os campos de CBS, IBS e base ficam **vazios** (nunca zero), a linha mostra o aviso "IBS e CBS não calculados: falta origem do produto, UF de cobrança do cliente ou alíquota cadastrada para a UF e a data", a cotação mostra o aviso de linhas sem cálculo, e o total com IBS e CBS não aparece como valor.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 7 — Aviso informativo e total (cotação de 2026)

1. Abra a cotação do Teste 1, com duas linhas (acrescente uma segunda de R$ 100,00).
2. Na página da cotação, veja o bloco "Impostos (informativo)".
3. Clique em **Generate Document** e abra o documento "Eplast".

**Resultado esperado:** na tela, total de CBS, total de IBS e total com IBS e CBS (o total de hoje, que já inclui o IPI, mais IBS e CBS) iguais à soma das linhas; o total atual sem IPI não muda; a frase "Em 2026 os valores de IBS e CBS são apenas informativos." aparece na tela e no documento, junto com IBS, CBS e os dois totais.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 8 — Cotação de 2027 e alíquota alterada

1. Com o acesso de fiscal, abra a lista de alíquotas de IBS e CBS e cadastre uma vigência de 2027 (de 01/01/2027 a 31/12/2027) com as alíquotas que a Eplast definir.
2. Crie uma cotação nova com data em 2027 e calcule.
3. Em outra cotação nova de 2026, altere antes a CBS de 2026 de 0,9% para 1,0%, calcule, e confira uma cotação de 2026 salva antes da alteração.

**Resultado esperado:** a cotação de 2027 usa as alíquotas de 2027 e **não** mostra o aviso informativo; a cotação nova usa a alíquota alterada, sem nenhuma implantação; a cotação salva antes não muda sozinha.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 9 — Usuário sem permissão não altera as tabelas

1. Entre com um usuário comercial sem o acesso de edição das tabelas.
2. Abra a lista de alíquotas de ICMS e tente alterar uma linha.

**Resultado esperado:** o usuário consegue ver as linhas e a plataforma recusa a alteração.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 10 — Origem inválida e produtos sem origem

1. Abra um produto de teste, clique em editar e tente escolher a origem 9 (ou digitar fora da lista).
2. Abra a lista "Produtos ativos sem origem".

**Resultado esperado:** a origem aceita só os valores 0 a 8; o produto de teste sem origem aparece na lista.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 11 — Nada do que já existia mudou

1. Em uma cotação com produto de IPI 5%, confira o valor do IPI, o "Total sem IPI" e o total da cotação antes e depois de calcular.
2. Gere um pedido a partir dessa cotação.

**Resultado esperado:** IPI, "Total sem IPI" e total atual iguais aos de antes; o pedido leva os mesmos campos de sempre ao Protheus.

- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que assumimos e você precisa confirmar

Decisões tomadas para a entrega não ficar parada. Diga se concorda ou se quer mudar:

- **Arredondamento:** cada linha arredondada em 2 casas, como o Protheus faz hoje (confirmado pelo Luiz da TOTVS); a comparação centavo a centavo é em janeiro.
- **Base de cálculo:** preço líquido unitário × quantidade, sem ICMS (e, em 2026, sem PIS e COFINS). A alíquota de PIS e COFINS de 2026 ainda não foi definida: na QAS está em 0, de forma provisória.
- **Origens 0, 4, 5, 6 e 7:** tratadas como nacionais (seguem a tabela de ICMS); só 1, 2, 3 e 8 pagam 4% em venda para outro estado.
- **A linha mostra a alíquota de ICMS e a base, não o valor do ICMS**, porque o preço do catálogo já o contém.
- **Cotações antigas não são recalculadas.** Só mudam quando alguém edita e calcula a linha de novo.
- **Texto do aviso informativo:** "Em 2026 os valores de IBS e CBS são apenas informativos." Pode ser trocado por configuração.
- **Origem do produto:** até a TOTVS enviar o dado pela integração, a origem vem de arquivo da Eplast.
- **Valores da tabela de ICMS** (alíquota nacional por par de estados e o benefício do ES) precisam ser conferidos pelo fiscal antes de ir para produção.
- **Venda a consumidor final não contribuinte (DIFAL)** está fora desta entrega.
- **Modelo do documento da cotação:** foi acrescentado ao modelo "Eplast" que vocês usam hoje.

## O que não dá para conferir pela tela

- Comparação dos valores com o faturamento do Protheus (janeiro de 2027) e o envio da origem pela TOTVS.
- Comportamento com cotações de muitas linhas: o time técnico mede e registra em `05-testes.md`.
- A recusa de origem 9 e a leitura das tabelas por usuário sem permissão têm prova estrutural no relatório técnico (`05-testes.md`, casos C12 e C11).
