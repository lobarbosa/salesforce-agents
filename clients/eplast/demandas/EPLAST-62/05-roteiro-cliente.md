# EPLAST-62 · Roteiro de teste: IBS e CBS nas cotações

A cotação do CPQ passa a mostrar, em cada linha, o ICMS aplicado, a base de cálculo e os valores de CBS e IBS (estadual e municipal), e na cotação os totais de CBS, IBS e o total com IBS e CBS. Em 2026 os valores são informativos e aparece um aviso; o total atual da cotação não muda. As alíquotas ficam em tabelas que o fiscal edita, sem precisar de nova versão do sistema.

**Situação do teste automático:** comprovado na QAS: os objetos, campos, permissões, as tabelas de alíquotas e as regras de preço estão carregados, e produto com origem fora de 0 a 8 é recusado. **Não comprovado:** o cálculo. Ao salvar uma cotação pelo editor de linhas, o sistema mostrou o erro "PIS e COFINS sobre preço com ICMS: value not of required type", e nenhum valor de imposto foi gravado. A entrega volta para correção; os Testes 1 a 9 abaixo descrevem o comportamento esperado e devem ser seguidos depois dela.

## Antes de começar
- Ambiente: sandbox QAS da Eplast.
- Perfil: usuário comercial que calcula cotações no CPQ. Para o Teste 8, um usuário comercial sem a permissão de editar as tabelas de alíquotas; para o Teste 7, um usuário com essa permissão (fiscal).
- Dado de teste: crie contas, produtos e cotações com o nome "TESTE EPLAST-62": uma filial e um cliente em SP; outra cotação com cliente em RJ; um produto com Origem 5 (nacional) e outro com Origem 1 (importado); um produto sem origem. Em cada cotação use preço de lista R$ 100,00, quantidade 1. Se o sistema avisar de registro duplicado ao criar contas de teste, confirme que quer salvar mesmo assim.
- O cálculo roda no editor de linhas da cotação: clique em Calculate e depois em Save.

## Teste 1 — Venda dentro do mesmo estado
1. Abra a oportunidade de teste com filial em SP e cliente em SP.
2. Crie a cotação com o produto de origem 5 e abra o editor de linhas.
3. Clique em Calculate e depois em Save.
**Resultado esperado:** o campo ICMS da linha mostra a alíquota interna de SP da tabela; CBS e IBS aparecem calculados sobre o preço sem ICMS; não aparece mensagem de erro ao salvar.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Outro estado, produto nacional
1. Use a filial em SP e o cliente em RJ, com produto de origem 5.
2. No editor de linhas, clique em Calculate e depois em Save.
**Resultado esperado:** o ICMS da linha é a alíquota do par SP para RJ da tabela.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Outro estado, produto importado
1. Na mesma cotação, troque o produto por um de origem 1 (importado); calcule e salve.
**Resultado esperado:** o ICMS da linha é 4%. Com o produto de origem 5, continua a alíquota do par, nunca 4%.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — Dentro do ES
1. Use filial e cliente no ES; calcule e salve.
**Resultado esperado:** o ICMS é o valor cadastrado para o par ES e ES; a linha não tem campo de redução de base.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Dado faltando
1. Use uma cotação com o produto sem origem (ou cliente sem estado de cobrança); calcule e salve.
**Resultado esperado:** os campos de imposto ficam em branco (não zero), e aparece aviso de dado faltando na linha e na cotação. O total com IBS e CBS não aparece como valor calculado.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 6 — Exemplo de R$ 100,00 e totais
1. Use uma cotação de 2026, linha de R$ 100,00, quantidade 1, ICMS 12%, CBS 0,9%, IBS estadual 0,1%, IBS municipal 0% (PIS e COFINS zerados na tabela, só para este teste de conta).
2. Calcule, salve e confira a linha; depois repita com duas linhas e confira a cotação.
**Resultado esperado:** base R$ 88,00; CBS R$ 0,79; IBS estadual R$ 0,09; IBS municipal R$ 0,00. Aviso de valor informativo visível (2026). Total de CBS e de IBS = soma das linhas; total com IBS e CBS = total de hoje + CBS + IBS; o total atual não muda.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 7 — Cotação de 2027 e alteração da tabela
1. Com as alíquotas de 2027 cadastradas na tabela, use uma cotação com data de 2027: calcule e salve.
2. Como fiscal, altere a alíquota de CBS vigente na tabela e crie uma cotação nova.
**Resultado esperado:** em 2027 não aparece o aviso e vale a alíquota de 2027. A cotação nova usa a alíquota alterada; a cotação salva antes não muda.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 8 — Usuário sem permissão de edição
1. Entre como usuário comercial sem a permissão de edição das tabelas; abra a tabela de ICMS.
2. Tente alterar uma alíquota.
**Resultado esperado:** consegue ver as linhas; a alteração é recusada.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 9 — Origem inválida e IPI inalterado
1. No produto de teste, tente gravar Origem da mercadoria fora da lista; confirme que só aceita de 0 a 8.
2. Compare o IPI e o total sem IPI de uma cotação antiga com os da mesma cotação recalculada.
**Resultado esperado:** origem inválida não é aceita (comprovado por nós na QAS); IPI e total atual são iguais antes e depois.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que assumimos e você precisa confirmar
- A origem do produto vem por carga de arquivo ou pela integração, quando a TOTVS passar a enviá-la; produto sem origem fica com aviso e sem cálculo.
- Arredondamento por linha, 2 casas, meio para cima (o Luiz, da TOTVS, confirmou manter a regra atual do Protheus); a comparação centavo a centavo com o Protheus fica para janeiro.
- O pedido enviado ao Protheus não muda; nenhum campo novo é enviado.
- A base parte do preço de lista, sem ICMS (e sem PIS e COFINS em 2026); IBS e CBS não entram no preço líquido.
- A linha mostra alíquota e base do ICMS, não o valor do ICMS.
- Origens 1, 2, 3 e 8 pagam 4% em venda para outro estado; 0, 4, 5, 6 e 7 seguem a tabela do par de estados.
- Cotações salvas antes da implantação não são recalculadas; só ao editar a linha.
- Alíquotas de PIS e COFINS de 2026 (3,65% na tabela hoje) e se incidem sobre o preço com ou sem ICMS ainda aguardam confirmação do fiscal e da TOTVS.
- O texto do aviso de valor informativo é proposto por nós e validado por vocês aqui.

## O que não dá para conferir pela tela
- A comparação linha a linha com o Protheus (janeiro de 2027) e a gravação da origem pela integração da TOTVS.
- A prova estrutural de que só o grupo fiscal edita as tabelas e de que o pacote implantado está completo: está em `05-testes.md` (seção de casos).
