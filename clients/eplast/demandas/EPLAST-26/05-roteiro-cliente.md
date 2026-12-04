# EPLAST-26 — Roteiro de teste: prioridade de leads e oportunidades

**O que foi entregue.** Leads e oportunidades mostram, numa seção "Prioridade", um **Score de prioridade** (0 a 100) e uma **Faixa de prioridade** (AA, A, B, C, D ou "Não classificado"). O score indica prioridade comercial, não a chance de fechar. Nesta rodada, a página e o formulário da Oportunidade também voltaram a trazer a ação e a aba "Rascunho IA" que outras entregas tinham acrescentado.

**Situação do teste automático:** o time comprovou na sandbox QAS, com registros de teste, os valores dos Testes 1 a 5 por consulta (Lead Alto 15, Médio 10, Baixo 5, vazio 0 "Não classificado"; Oportunidade 0 e depois 10) e, pela configuração lida na própria sandbox, que a ação e a aba "Rascunho IA" estão na Oportunidade. **Não foi comprovado pela tela**: o navegador automático não carregou a página. Por isso os Testes 6 e 7 e a leitura por usuário comercial (Testes 1 e 2) ficam para quem segue este roteiro.

## Antes de começar
- **Ambiente:** sandbox QAS da Eplast.
- **Perfil:** usuário comercial com o conjunto de permissões "Score de prioridade". Para ver o engajamento do Lead (Teste 1), também o acesso de marketing ao campo de engajamento. Para o Teste 7, uma vez com e outra sem a permissão "Rascunho IA comercial".
- **Dados de teste (não use registros reais):**
  - 4 Leads com Empresa "TESTE EPLAST-26", Status "Contatado", Setor "Alimentos", Origem "Campanha". Engajamento: Lead 1 = Alto; Lead 2 = Médio; Lead 3 = Baixo; Lead 4 = vazio (se o campo não puder ser editado à mão, peça ao time).
  - 1 Oportunidade do tipo "Indústria" numa Conta de teste, fase "Qualificação", sem Próximo passo.

## Teste 1 — Lead: score e faixa por engajamento
1. Abra o Lead 1, aba Detalhes, seção "Prioridade".
2. Repita nos Leads 2, 3 e 4.

**Resultado esperado:** Lead 1: 15 e D. Lead 2: 10 e D. Lead 3: 5 e D. Lead 4: 0 e "Não classificado".
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Oportunidade: score muda ao preencher o Próximo passo
1. Abra a Oportunidade de teste, seção "Prioridade" (a seção aparece na página e no formulário).
2. Edite, preencha "Próximo passo" com "Ligar" e salve.
3. Veja a seção "Prioridade" de novo.

**Resultado esperado:** antes: 0 e D. Depois: 10 e D.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Oportunidade encerrada
1. Altere a fase da Oportunidade de teste para "Fechado/Perdido" e salve.

**Resultado esperado:** Score 0 e Faixa "Não classificado".
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — Campos somente leitura
1. Na Oportunidade de teste, clique em "Editar" e procure "Score de prioridade" e "Faixa de prioridade". Repita no Lead 1.

**Resultado esperado:** os campos aparecem só para leitura ou não aparecem no formulário.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Listas de prioridade
1. Em Leads, abra a lista "Leads Abertos Prioridade"; em Oportunidades, "Oportunidades Abertas Prioridade" e "Oportunidades Prioridade Alta".

**Resultado esperado:** as listas abrem sem erro; as abertas mostram Score e Faixa (e Próximo passo e Última atividade nas oportunidades); "Prioridade Alta" só traz faixas AA e A (pode estar vazia). Não registre dados reais.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 6 — Ação "Rascunho IA" no formulário da Oportunidade
1. Abra a Oportunidade de teste.
2. Procure, entre os botões do topo da página, a ação de rascunho de texto com IA (EPLAST-41).

**Resultado esperado:** a ação aparece junto das demais, e a seção "Prioridade" continua na página.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 7 — Aba "Rascunho IA" na página da Oportunidade
1. Com um usuário que tem a permissão "Rascunho IA comercial", abra a Oportunidade de teste.
2. Procure a aba "Rascunho IA" e abra-a.
3. Repita com um usuário sem essa permissão.

**Resultado esperado:** com a permissão, a aba aparece e mostra a tela do rascunho comercial; sem a permissão, a aba não aparece. Em ambos os casos o score e a faixa continuam visíveis.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 8 — Regressão: criar e alterar Oportunidade
1. Crie uma Oportunidade de teste nova e altere Valor e Data de fechamento.

**Resultado esperado:** salva sem erro (exceto validações que já existiam, como a de catálogo de preços).
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que assumimos e você precisa confirmar
- O score é uma regra com pesos de 0 a 100, recalculada sempre que o registro é aberto; não usa o campo "Previsão Einstein" (não foi alterado nem aposentado).
- O score vale só para Leads e Oportunidades e não é enviado a outro sistema.
- Lead convertido conta como conversão; Oportunidade ganha é a que está em "Fechado/Ganho".
- Os pontos ficam num registro de configuração editável sem deploy. Lead: engajamento Alto 15, Médio 10, Baixo 5, "Sem engajamento" 0. Oportunidade: descoberta concluída 10, orçamento confirmado 10, fase a partir de "Cotação" 5, atividade nos últimos 30 dias 10, Próximo passo preenchido 10. Confirme se os pesos fazem sentido.
- Lead sem informação de engajamento fica "Não classificado"; Oportunidade encerrada também.
- A faixa usa os mesmos nomes (AA a D) da classificação atual, mas não grava nela.
- Risco e inadimplência não entram no score.
- Quem opera o Marketing Cloud precisa trocar filtros antigos ("Alta", "Média", "Baixa") pelas faixas novas.

## O que não dá para conferir pela tela
Taxa de ganho por faixa (só depois do go-live), faixas AA a B com os pesos atuais (o máximo hoje é 15 no Lead e 45 na Oportunidade) e "Fechado/Ganho" (exige filial e pagamento). Evidências em `05-testes.md`.
