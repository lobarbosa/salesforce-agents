# SOMOSAGILITY-31 — Roteiro de teste

Nove campos de texto da Proposta de Solução (Cotação, Proposta Acabada e Informações Técnicas Complementares, nas versões 1, 2 e 3) agora são Área de texto longo e aceitam até 32.768 caracteres, em vez de 255. Quem preenche pode colar textos bem maiores; o que já estava gravado continua igual.

**Situação do teste automático:** o time comprovou na QA o tipo dos 9 campos, a gravação de 32.768 caracteres, a recusa de 32.769, o campo vazio e o texto antigo de 255 caracteres. Fica para quem segue este roteiro conferir pela tela: o visual do campo nas páginas e quem enxerga o quê por perfil. Não houve teste de tela pelo time.

## Antes de começar
- Ambiente: sandbox de QA.
- Perfil: o de quem edita Propostas de Solução no dia a dia.
- Dado: uma Oportunidade de teste com Orçamentista preenchido, e nela uma Proposta de Solução de teste (nome com "TESTE"). Use só dados de teste.
- Um texto de teste com mais de 255 caracteres (por exemplo, repita uma frase curta até passar de 300 caracteres).

## Teste 1 — Campo aceita texto longo
1. Abra a Proposta de Solução de teste e clique em Editar.
2. No campo Proposta Acabada 2, cole o texto de mais de 255 caracteres.
3. Clique em Salvar.

**Resultado esperado:** salva sem erro e o texto aparece completo.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Os nove campos aparecem onde apareciam
1. Abra a Proposta de Solução de teste.
2. Procure Cotação, Proposta Acabada e Informações Técnicas Complementares (e as versões 2 e 3).

**Resultado esperado:** cada campo continua na mesma seção e posição de antes, e é editável por este perfil.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Limite de tamanho
1. Edite a proposta e cole em Informações Técnicas Complementares 3 um texto de mais de 32.768 caracteres.
2. Clique em Salvar.

**Resultado esperado:** mensagem de valor grande demais para esse campo; o texto não é gravado.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — Campo vazio
1. Edite a proposta, apague o conteúdo de Cotação e salve.

**Resultado esperado:** salva normalmente, sem exigir o campo.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Perfil sem acesso
1. Com um perfil que não vê esses campos, abra a proposta de teste.

**Resultado esperado:** os campos não aparecem, como antes da mudança.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que não dá para conferir pela tela
O tipo e o tamanho dos 9 campos, a preservação do texto antigo e a recusa acima do limite estão comprovados em `05-testes.md`. Não há relatório ou documento que leia esses campos listado na análise; se houver, confira que mostra o texto completo.
