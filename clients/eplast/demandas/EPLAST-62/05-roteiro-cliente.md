# EPLAST-62 · Roteiro de teste: IBS e CBS nas cotações

Foi entregue o cálculo de ICMS, CBS e IBS nas linhas da cotação do CPQ (a tela de edição de linhas da cotação), com tabelas de alíquotas editáveis e a origem da mercadoria no produto. Para quem vende, a linha da cotação passa a mostrar as alíquotas e os valores de CBS e IBS, a cotação mostra os totais e, em 2026, um aviso de que os valores são informativos. O total e o IPI de hoje não mudam.

**Situação do teste automático:** o pacote e as tabelas estão na QAS, mas o cálculo pela tela ainda não foi comprovado. As regras de cálculo da QAS ainda estão na versão antiga e precisam ser recarregadas pelo consultor; até lá, o cálculo pode mostrar erro ao salvar. Faça os Testes 1 a 9 só depois dessa recarga. Já comprovado: o objeto das tabelas, os campos novos e o bloqueio de origem fora de 0 a 8 na carga.

## Antes de começar

- Ambiente: sandbox QAS da Eplast.
- Perfil: vendedor com acesso ao CPQ e permissão "Comercial Impostos Cotação". Para o Teste 10, um vendedor sem permissão de editar as tabelas.
- Dados de teste (nunca use cliente real): crie 1 filial, 1 conta com endereço de cobrança em SP, 1 conta com endereço de cobrança no RJ, 1 produto com Origem da mercadoria 1 e 1 produto com origem 2, preço de lista R$ 100,00, e uma oportunidade com a filial. Nomeie tudo com "TESTE EPLAST-62".
- Confirme com o consultor que as regras de cálculo foram recarregadas.

## Teste 1 — Venda dentro do mesmo estado
1. Abra a oportunidade de teste com filial em SP e cliente em SP.
2. Crie uma cotação com 1 linha do produto de teste, quantidade 1.
3. Abra o editor de linhas, clique em Calculate e depois em Save.

**Resultado esperado:** a linha mostra a alíquota interna de SP da tabela de ICMS; CBS e IBS calculados; sem erro ao salvar.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Venda para outro estado, produto nacional
1. Use filial SP e cliente RJ, produto de origem nacional (por exemplo 1... conforme a tabela de origens).
2. Calcule e salve.

**Resultado esperado:** a alíquota é a do par SP para RJ da tabela.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Produto importado para outro estado
1. Use filial SP, cliente RJ e produto de origem importada (por exemplo 2).
2. Calcule e salve.

**Resultado esperado:** alíquota de ICMS 4%.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — Origem fora da lista de importados
1. Repita o Teste 3 com um produto de origem 0.
2. Calcule e salve.

**Resultado esperado:** alíquota do par da tabela, não 4%.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Venda dentro do Espírito Santo
1. Use filial ES e cliente ES.
2. Calcule e salve.

**Resultado esperado:** alíquota do par ES para ES da tabela; a linha não tem campo de redução de base.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 6 — Dado faltando
1. Use um produto sem Origem da mercadoria (ou cliente sem estado de cobrança).
2. Calcule e salve.

**Resultado esperado:** campos de IBS e CBS vazios (não zero), aviso de dado faltando na cotação, total com IBS e CBS não exibido como calculado.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 7 — Cotação de 2026 e aviso informativo
1. Use uma cotação com data de 2026 (vigência da tabela: 01/12 a 31/12/2026).
2. Calcule e salve; abra também o documento da cotação.

**Resultado esperado:** o aviso de valor informativo aparece na tela e no documento; base sem ICMS, PIS e COFINS.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 8 — Cotação de 2027
1. Peça ao fiscal para cadastrar a alíquota de 2027 na tabela.
2. Use uma cotação com data de 2027, calcule e salve.

**Resultado esperado:** alíquotas de 2027 usadas e nenhum aviso informativo.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 9 — Alíquota alterada na tabela e totais
1. Com usuário do fiscal, altere a alíquota de CBS da vigência atual.
2. Crie uma cotação nova com duas linhas e calcule.
3. Confira os totais; abra uma cotação antiga.

**Resultado esperado:** a cotação nova usa a alíquota alterada; total de CBS é a soma das linhas; total de IBS é a soma de IBS estadual e municipal; o total sem IPI e o IPI não mudam; a cotação antiga continua igual. Exemplo de conferência: preço R$ 100,00, ICMS 12%, base R$ 88,00, CBS R$ 0,79, IBS estadual R$ 0,09 (com PIS e COFINS zerados na tabela).
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 10 — Vendedor sem permissão não altera a tabela
1. Entre com um vendedor sem a permissão de edição das tabelas.
2. Abra a aba de tabela de ICMS e tente alterar uma linha.

**Resultado esperado:** consegue ver as linhas, mas a alteração é recusada.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 11 — Origem inválida e regressão
1. Tente gravar um produto com Origem da mercadoria 9.
2. Gere um pedido de uma cotação calculada e compare IPI e totais com uma cotação anterior.

**Resultado esperado:** a origem 9 é recusada; IPI, total sem IPI e pedido iguais aos de antes.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que assumimos e você precisa confirmar
- A origem do produto vem por carga de arquivo até a TOTVS publicá-la na API.
- Arredondamento por linha, com 2 casas, meio para cima.
- O pedido ao Protheus segue como hoje; IBS e CBS não vão no pedido.
- A base é o preço líquido (depois do desconto) vezes a quantidade.
- A linha mostra alíquota de ICMS e base, não o valor de ICMS.
- Origens 0, 4 e 5 são tratadas como nacionais (nunca 4%); confirme a lista de 4%.
- Cotações salvas antes da implantação não são recalculadas.
- O modelo do documento da cotação parte do atual, com os campos novos e o aviso.
- O texto do aviso informativo é proposto pela equipe; valide a redação.
- A subida em produção é feita por uma pessoa do consultor, fora da esteira.

## O que não dá para conferir pela tela
O que o time técnico comprovou (estrutura, acesso por permissão, carga de origem) está em `05-testes.md`. A recarga das regras de cálculo na QAS é feita pelo consultor. Os valores das tabelas de ICMS e as alíquotas de 2027 são conferidos pelo fiscal.
