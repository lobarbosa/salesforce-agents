# EPLAST-35 — Roteiro de teste: distribuição de Leads por região, rodízio e dono da conta

Foi entregue a distribuição automática de Leads: o Lead novo vai para a fila da região (pelo Estado), a fila "Leads RJ/ES" passa a existir, e, se a fila tem vendedores, o Lead é entregue a um deles em rodízio. Se o CNPJ do Lead já pertence a uma conta de um único dono, o Lead vai para esse dono. Para quem usa, muda que o Lead deixa de ficar parado na fila quando há vendedores nela.

**Situação do teste automático:** o time comprovou na sandbox de homologação (QAS): região, rodízio entre dois vendedores (RJ e ES na mesma fila), fila sem vendedores, dono da conta pelo CNPJ, caixa desmarcada, lote de 200 Leads sem erro (16% do limite de tempo) e a seção "Prioridade" no Lead. Ficaram para quem segue este roteiro: criar Lead pela tela por um vendedor, transferência manual, e o que depende de login de outros perfis.

## Antes de começar
- Ambiente: sandbox de homologação (QAS, `eplast--qas`). Nunca em produção.
- Perfil: administrador ou vendedor que crie Leads.
- Só dados de teste: nome "TESTE EPLAST-35 ...", empresa "TESTE EPLAST-35". Sem telefone, e-mail ou CPF reais.
- Para os testes 2 e 3, peça a um administrador que coloque dois usuários de teste como membros da fila "Leads RJ/ES" (Configuração > Filas). Ao final, remova-os.
- Para o teste 4, crie uma conta "TESTE EPLAST-35 CONTA" com CNPJ de teste (14 dígitos, por exemplo 99000000000300) e você como proprietário.

## Teste 1 — Lead de uma região sem vendedores fica na fila
1. Abra Leads e clique em Novo.
2. Confira que a caixa "Atribuir usando regra ativa" está marcada.
3. Preencha Sobrenome "TESTE EPLAST-35 SP", Empresa "TESTE EPLAST-35", Estado "SP". Salve.

**Resultado esperado:** o Proprietário é "Leads SP" (fila sem vendedores).
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Rio de Janeiro e Espírito Santo vão para a fila nova e viram vendedor
1. Com dois vendedores na fila "Leads RJ/ES", crie um Lead com Estado "RJ".
2. Crie outro com Estado "ES", outro com "RJ" e outro com "ES".

**Resultado esperado:** nenhum fica com "Leads RJ" nem "Leads ES". Cada Proprietário é um dos dois vendedores, alternando entre eles.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Desmarcar a caixa mantém o Lead com você
1. Em Novo Lead, desmarque "Atribuir usando regra ativa".
2. Preencha "TESTE EPLAST-35 MEU", Empresa "TESTE EPLAST-35", Estado "RJ". Salve.

**Resultado esperado:** o Proprietário é você.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — CNPJ de uma conta existente leva o Lead ao dono da conta
1. Crie um Lead com Estado "RS" (cuja fila não é a sua) e CNPJ "99.000.000/0003-00" (com pontos), caixa marcada.

**Resultado esperado:** o Proprietário é o dono da conta "TESTE EPLAST-35 CONTA", e não a fila "Leads Sul (PR, SC, RS)". Com CNPJ sem conta, o Lead vai para a fila do Estado.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Transferir o Lead para uma fila regional
1. Abra o Lead do Teste 3 e use Alterar proprietário para a fila "Leads RJ/ES".

**Resultado esperado:** o Lead passa a um dos vendedores da fila. Transferir para uma fila sem vendedores deixa o Lead na fila.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 6 — Seção Prioridade no Lead
1. Abra um Lead de teste e role até o fim dos detalhes.

**Resultado esperado:** existe a seção "Prioridade", com os campos Pontuação e Faixa só para leitura.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que assumimos e você precisa confirmar
- **Casamento com a conta só pelo CNPJ**, com ou sem pontuação. Só vale quando há exatamente uma conta com esse CNPJ. Se não for assim, avise e desligamos a regra.
- **O rodízio é aproximado:** a vez é pelo número do Lead dividido pelo número de vendedores. Em volume equilibra (no teste, 35 e 35); mas, se os Leads chegarem alternando regiões em ritmo fixo, um vendedor pode receber todos (no teste, 20 de 20). Dá para trocar a fórmula.
- **Dono de conta inativo** é ignorado, e o Lead vai ao rodízio.
- **Transferir manualmente para uma fila regional redistribui** sempre. Para deixar um Lead parado numa fila, use "Leads Triagem", que não tem rodízio.
- **Se a distribuição falhar**, o Lead fica na fila e o salvamento não é desfeito.
- **Lead anterior ao campo de sequência** (sem número) não entra no rodízio, mas o dono da conta ainda vale.
- **Elegível é membro direto da fila**, usuário ativo e do tipo Standard.
- **Interruptor geral** no ar: pode ser desligado pelo administrador sem novo deploy.
- Fila "Leads RJ/ES" substitui "Leads RJ" e "Leads ES", que continuam existindo.

## O que não dá para conferir pela tela
Carga de lote, consumo de limites e a conferência de dados criados e apagados estão em `05-testes.md`. A criação de Lead por usuário de integração (EPLAST-38) e perfis sem leitura de Lead não foram exercitadas.
