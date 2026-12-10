# EPLAST-62 · Roteiro de teste: IBS e CBS nas cotações

A cotação do CPQ passa a mostrar, em cada linha, o ICMS aplicado, a base de cálculo e os valores de CBS e IBS (estadual e municipal), mais os totais na cotação. Em 2026 os valores são informativos e aparece um aviso; o total atual da cotação não muda. As alíquotas ficam em tabelas que o fiscal edita, sem precisar de nova versão do sistema.

**Situação do teste automático:** comprovado na QAS: os objetos, campos e permissões existem, e produto com origem fora de 0 a 8 é recusado. **Não comprovado:** o cálculo das cotações, porque a QAS ainda não tem as tabelas de alíquotas nem as regras de preço carregadas (passo do consultor). Os Testes 1 a 9 abaixo ficam para quem seguir o roteiro depois dessa carga.

## Antes de começar
- Ambiente: sandbox QAS da Eplast.
- Perfil: usuário comercial que calcula cotações no CPQ. Para o Teste 8, um usuário comercial sem a permissão de editar as tabelas de alíquotas; para o Teste 7, um usuário com essa permissão (fiscal).
- Pré-requisito: tabelas de ICMS e de IBS/CBS carregadas e as regras de preço ativas (consultor).
- Dado de teste: crie contas, produtos e cotações com o nome "TESTE EPLAST-62": uma filial e um cliente em SP; outra cotação com cliente em RJ; um produto com Origem 5 (nacional) e outro com Origem 1 (importado); um produto sem origem. Em cada cotação use preço de lista R$ 100,00, quantidade 1.

## Teste 1 — Venda dentro do mesmo estado
1. Abra a oportunidade de teste com filial em SP e cliente em SP.
2. Crie a cotação com o produto de origem 5 e abra o editor de linhas; clique em Salvar.
**Resultado esperado:** campo ICMS da linha = alíquota interna de SP da tabela; CBS e IBS calculados sobre o preço sem ICMS.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Outro estado, produto nacional
1. Use a filial em SP e o cliente em RJ, produto de origem 5.
2. Salve a cotação no editor de linhas.
**Resultado esperado:** ICMS da linha = alíquota do par SP para RJ da tabela.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Outro estado, produto importado
1. Mesma cotação, troque o produto por um de origem 1 (importado); salve.
**Resultado esperado:** ICMS da linha = 4%. Com o produto de origem 5, continua a alíquota do par, nunca 4%.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — Dentro do ES
1. Filial e cliente no ES; salve a cotação.
**Resultado esperado:** ICMS = valor cadastrado para o par ES e ES; a linha não tem campo de redução de base.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Dado faltando
1. Cotação com o produto sem origem (ou cliente sem estado); salve.
**Resultado esperado:** campos de imposto em branco (não zero) e aviso de dado faltando na linha e na cotação.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 6 — Exemplo de R$ 100,00 e totais
1. Cotação de 2026, linha de R$ 100,00, quantidade 1, ICMS 12%, CBS 0,9%, IBS estadual 0,1%, IBS municipal 0% (PIS e COFINS zerados na tabela para o teste).
2. Salve e confira a linha; depois repita com duas linhas e confira a cotação.
**Resultado esperado:** base R$ 88,00; CBS R$ 0,79; IBS estadual R$ 0,09; IBS municipal R$ 0,00. Aviso de valor informativo visível (2026). Total de CBS e de IBS = soma das linhas; total com IBS e CBS = CBS + IBS; o total atual sem IPI não muda.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 7 — Cotação de 2027 e alteração da tabela
1. Cotação com data de 2027 e alíquotas de 2027 cadastradas: salve.
2. Como fiscal, altere a alíquota de CBS vigente na tabela; crie uma cotação nova.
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
1. No produto de teste, tente gravar Origem da mercadoria fora da lista (0 a 8). Não existe esse valor na lista; confirme que só aceita 0 a 8.
2. Compare IPI e total sem IPI de uma cotação antiga e da mesma recalculada.
**Resultado esperado:** origem inválida não é aceita (comprovado por nós na QAS); IPI e total atual iguais antes e depois.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que assumimos e você precisa confirmar
- Origem do produto vem por carga de arquivo até a TOTVS enviar pela API; produto sem origem fica com aviso.
- Arredondamento por linha, 2 casas, meio para cima; comparação centavo a centavo com o Protheus fica para janeiro.
- O pedido enviado ao Protheus não muda; nenhum campo novo é enviado.
- A base é o preço líquido (depois do desconto) vezes a quantidade.
- A linha mostra alíquota e base do ICMS, não o valor do ICMS.
- Origens 0, 4 e 5 são tratadas como nacionais; a lista de origens com 4% é dado que o fiscal ajusta.
- Cotações salvas antes da implantação não são recalculadas; só ao editar a linha.
- O modelo (documento) da cotação recebe os campos novos e o aviso por configuração; confirme qual modelo está em uso.
- Não há regra de preço existente que altere preço com base no IPI e conflite com a nova.
- A solução não grava em Conta nem em Oportunidade.
- O texto do aviso de valor informativo é o proposto; a Eplast valida o texto.
- A subida em produção é feita pelo consultor, fora da esteira.

## O que não dá para conferir pela tela
A comparação numérica de regressão do IPI antes e depois, e a carga de 150 linhas numa cotação, são conferidas pelo time técnico; a evidência fica em `05-testes.md` e na verificação da dev (`04-verificacao.md`).
