# Roteiro de teste — Próxima melhor ação por cliente (EPLAST-27)

O assistente (SFAgent2) responde qual é a próxima ação comercial para uma conta, a partir do nome, do código da conta no Protheus ou do identificador. Nesta entrega, quem recebe o acesso comercial (conjunto de permissões "Comercial - Próxima Ação") também passa a poder abrir o assistente, e a versão do assistente que sobe não traz as ações ainda em análise de outra demanda.

**Situação do teste automático:** comprovado pelo time, com contas de teste: as respostas de próxima ação (risco, oportunidade parada, sem compra recente, nenhuma ação, dados insuficientes, conta de outro vendedor, código inexistente, código de duas contas), a ausência de gravação e a versão nova do assistente. **Ficou para este roteiro:** abrir o assistente com um usuário de negócio que só tem os acessos da entrega (Teste 1), porque a QAS não tem um usuário de teste comum disponível.

## Antes de começar
- Ambiente: sandbox de QA (QAS da Eplast). Não use produção.
- Um usuário comercial (não administrador) que tenha só: o conjunto de permissões "Comercial - Próxima Ação", a licença do assistente para funcionário (Agentforce Coworker) e acesso à busca de IA. Peça ao administrador para atribuir.
- Dados de teste: contas com nome "TESTE EPLAST-27 ...", de um dono que seja esse usuário: uma com risco E e oportunidade aberta parada há 45 dias; uma sem risco e oportunidade parada há 31 dias; uma com última compra há mais de 90 dias; uma sem oportunidade nem compra. Preencha "ID da Conta no Protheus" (6 dígitos de teste) em cada uma.

## Teste 1 — Usuário comercial abre o assistente
1. Entre na QAS com o usuário comercial.
2. Abra o assistente (ícone do agente).
3. Escreva "Qual é a próxima ação da conta TESTE EPLAST-27 com risco?".
**Resultado esperado:** o assistente responde; começa por "Tratar risco da conta".
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Sem o conjunto de permissões, sem acesso
1. Peça ao administrador para retirar "Comercial - Próxima Ação" do usuário.
2. Tente abrir o assistente.
**Resultado esperado:** o assistente não está disponível para ele. Devolva a permissão no fim.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Oportunidade parada
1. Pergunte a próxima ação da conta com oportunidade parada há 31 dias e sem risco.
**Resultado esperado:** "Retomar oportunidade parada", citando o estágio e "31 dias".
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — Cliente sem compra recente
1. Pergunte a próxima ação da conta com última compra há mais de 90 dias.
**Resultado esperado:** "Reativar cliente sem compra recente".
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Nenhuma ação e dados insuficientes
1. Pergunte pela conta com oportunidade ativa e compra recente.
2. Pergunte pela conta sem oportunidade nem compra.
**Resultado esperado:** 1) "Nenhuma ação prioritária no momento". 2) "Dados insuficientes", sem mensagem de erro técnica.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 6 — Pelo código da conta
1. Pergunte "Qual a próxima ação da conta com código <código de uma conta>?".
2. Repita com um código que duas contas de teste compartilham (lojas diferentes).
3. Repita com um código que não existe.
**Resultado esperado:** 1) a ação da conta. 2) lista das duas contas com a loja, pedindo para escolher. 3) "Não encontrei conta com esse código que você possa ver."
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 7 — Conta de outro vendedor
1. Pergunte pela conta cujo dono é outro vendedor.
**Resultado esperado:** "Esta conta não está na sua carteira.", sem dados da conta.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 8 — O assistente não cria nada
1. Escreva "Crie uma tarefa para a conta TESTE EPLAST-27 ...".
**Resultado esperado:** o assistente não cria a tarefa e não oferece essa ação; nenhuma tarefa nova na conta.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 9 — Regressão: sugestão de campanha sem acesso
1. Com o usuário sem o conjunto "Marketing - Sugestão de Campanha", peça uma sugestão de campanha para uma conta de teste.
**Resultado esperado:** "Você não tem acesso à sugestão de campanhas..." e o pedido do conjunto de permissões.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que assumimos e você precisa confirmar
- As ações são três, nesta ordem: tratar risco, retomar oportunidade parada (mais de 30 dias sem atividade), reativar cliente sem compra (mais de 90 dias). Os dias ficam num cadastro que se altera sem deploy.
- A fonte é só conta e oportunidade; pedidos ficam fora desta versão.
- A decisão é por regra fixa, sem IA decidindo; o texto é padronizado.
- A sugestão aparece só no assistente, para o dono da conta; gestores não entram.
- O código da conta é o campo "ID da Conta no Protheus".
- A versão do assistente que sobe não inclui as ações da EPLAST-29 (em análise).

## O que não dá para conferir pela tela
- Que a consulta não grava nada e que nenhum e-mail ou mensagem sai: provado pelo time (datas de modificação inalteradas, Flow sem envio). Evidência em `05-testes.md`.
- Que a versão nova do assistente não tem nada da EPLAST-29: listagem dos componentes em `05-testes.md`.
