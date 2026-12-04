# EPLAST-43 - Roteiro de teste: públicos de marketing no CRM

Foi entregue o lado do Salesforce para o Marketing Cloud personalizar e-mails e mensagens: públicos prontos na pasta "MARKETINGCLOUD" de Relatórios, que deixam de fora quem pediu para não receber comunicação e quem já foi convertido. Também foi unificado o conjunto de permissões "PS Marketing Públicos", que agora reúne o acesso necessário para os públicos desta e de outras demandas de marketing. Para quem usa: abrir o relatório e ver a lista de quem pode receber cada tipo de comunicação. O Salesforce não envia e-mail nem mensagem.

**Situação do teste automático:** o time executou na QAS, com dados fictícios, os públicos de prospecção, de segmento Alimentos, de região (SP, ES, Geral e outros) e de celular (leads e contatos): a exclusão de opt-out e de convertidos funcionou, e o filtro de prioridade do público de prospecção também. Ficou para quem segue este roteiro conferir pela tela, com um usuário da Eplast que não seja administrador, a visibilidade da pasta, dos campos e dos itens de pedido, e as contagens dos relatórios com dados reais.

## Antes de começar
- Ambiente: sandbox QAS (`eplast--qas`). Não use produção.
- Perfil: um usuário da Eplast (que não seja administrador) que o time tenha incluído no grupo "Públicos de Marketing" e que tenha recebido o conjunto de permissões "PS Marketing Públicos". Peça isso ao time se não tiver acesso à pasta.
- Dados de teste (crie você mesmo):
  - Lead A: sobrenome "TESTE EPLAST-43 A", empresa "TESTE EPLAST-43", origem "Web", Estado SP, setor "Alimentos", status "Aberto - Não contatado", um celular fictício preenchido (qualquer número inventado), sem opt-out.
  - Lead B: igual ao A, sobrenome "B", com "E-mail: optou por não receber" marcado.
  - Lead C: igual ao A, sobrenome "C", com "Optou por não receber mensagem (celular)" marcado.
  - Lead D: igual ao A, sobrenome "D", sem celular.
  - Lead E: igual ao A, sobrenome "E", convertido em conta e contato (botão Converter).
  - Lead F: igual ao A, sobrenome "F", com status "Fechado - Não convertido".
- Para o teste 1, os leads precisam ter classificação de prioridade (a faixa vem do engajamento devolvido pelo Marketing Cloud, e é preenchida por ele). Se o time não conseguir preencher, pule a parte da faixa e confira só o que está indicado.
- Para ver só os seus leads no relatório, use "Adicionar filtro" > Empresa começa com "TESTE EPLAST-43" (sem salvar o relatório).
- Apague os registros de teste ao terminar.

## Teste 1 — Público de prospecção por origem e prioridade
1. Abra Relatórios e a pasta "MARKETINGCLOUD".
2. Abra "LEADS PROSPECCAO ORIGEM PRIORIDADE".
3. Adicione o filtro de empresa descrito acima e execute.

**Resultado esperado:** só aparecem leads abertos (não contatado ou contatado), sem opt-out de e-mail e com prioridade calculada, agrupados por origem e prioridade. O Lead B (opt-out de e-mail), o Lead E (convertido) e o Lead F (fechado) não aparecem. Um lead sem prioridade calculada ("Não classificado") também fica de fora. Os Leads A e C aparecem (o opt-out de celular só vale para mensagem).
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 2 — Opt-out de e-mail e de celular fora dos públicos de segmento
1. Na pasta "MARKETINGCLOUD", abra "LEADS SEGMENTO ALIMENTOS".
2. Adicione o filtro de empresa e execute.

**Resultado esperado:** aparecem os Leads A, D e F. Não aparecem o B (opt-out de e-mail), o C (opt-out de celular) nem o E (convertido). O F aparece porque a Eplast mantém um público próprio para "Fechado - Não convertido" (veja as premissas).
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 3 — Público por região
1. Na pasta, abra "LEADS - SP" (por Estado).
2. Adicione o filtro de empresa e execute.

**Resultado esperado:** aparecem os Leads A, D e F (Estado SP). Não aparecem B, C nem E.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 4 — Público de mensagem para leads
1. Na pasta, abra "MSG LEADS CELULAR APTOS".
2. Adicione o filtro de empresa e execute.

**Resultado esperado:** aparecem os Leads A, B e F (o B só pediu para não receber e-mail). Não aparecem o C (opt-out de celular), o D (sem celular) nem o E (convertido).
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 5 — Público de mensagem para contatos
1. Crie dois contatos de teste: "TESTE EPLAST-43 Contato 1" com celular e sem opt-out; "TESTE EPLAST-43 Contato 2" com celular e "Optou por não receber mensagem (celular)" marcado.
2. Abra "MSG CONTATOS CELULAR APTOS" e filtre o nome do contato começando com "TESTE EPLAST-43".

**Resultado esperado:** aparece o Contato 1 (e o contato gerado na conversão do Lead E, que tem celular). O Contato 2 não aparece.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 6 — Campos legíveis, sem erro
1. Com o usuário que recebeu "PS Marketing Públicos", abra cada relatório dos testes 1 a 5.

**Resultado esperado:** nenhuma mensagem de campo sem acesso; aparecem origem, setor, celular, opt-out de e-mail, opt-out de celular e código do país do celular.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 7 — Itens de pedido visíveis para quem tem o conjunto de permissões
1. Com o mesmo usuário (não administrador), abra Relatórios e a pasta "MARKETINGCLOUD".
2. Abra "PRODUTO - CONTAS POR PRODUTO COMPRADO" (demanda de produtos comprados).

**Resultado esperado:** o relatório abre e lista contas por produto comprado, sem mensagem de falta de acesso. Se aparecer erro de acesso a itens de pedido, anote o texto: o time técnico precisa saber (a leitura de itens de pedido está no conjunto de permissões, mas a org não a mostra de forma separada).
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 8 — Quem não tem o conjunto de permissões não vê a pasta
1. Entre com um usuário da Eplast que NÃO esteja no grupo "Públicos de Marketing" nem tenha o conjunto "PS Marketing Públicos".
2. Procure a pasta "MARKETINGCLOUD" em Relatórios.

**Resultado esperado:** o usuário não consegue abrir os relatórios de públicos desta pasta.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## Teste 9 — Contagem dos públicos existentes
1. Abra 3 relatórios de lead da pasta (por exemplo, por Estado ou por setor) e anote a contagem.
2. Crie um relatório de leads convertidos com o mesmo filtro (ou use a lista de leads, filtrando "Convertido" = Verdadeiro) e compare.

**Resultado esperado:** nenhum lead convertido e nenhum lead com opt-out de e-mail ou de celular aparece nesses relatórios.
- [ ] Conforme
- [ ] Não conforme — o que apareceu:

## O que assumimos e você precisa confirmar
- **Conteúdo de e-mail e mensagem:** é montado no Marketing Cloud, não no Salesforce.
- **Segmentos:** os relatórios que já existiam na pasta valem como segmentos de e-mail; foram somados dois públicos de celular (leads e contatos) e um de prospecção por origem e prioridade. Confirme se falta algum segmento ou se algum pode sair.
- **Opt-out:** e-mail usa "optou por não receber e-mail"; mensagem usa "optou por não receber mensagem (celular)". Nos relatórios de lead por segmento e região, os dois opt-outs são excluídos (união com a demanda de prioridade).
- **WhatsApp:** sem público nem campo de opt-out. Se usar, vai para a demanda de LGPD (EPLAST-34).
- **Retorno de envio:** continua gravado onde o conector do Marketing Cloud já grava; nenhum campo novo nesta demanda.
- **Sem campanhas do Salesforce na primeira versão:** o público é relatório, não campanha.
- **Assistente (SFAgent2):** não faz parte desta entrega.
- **Lead convertido:** sai de todos os públicos de lead (passa a ser comunicado como contato). Lead "Fechado - Não convertido" continua nos públicos de segmento e região, pois a Eplast mantém um público próprio para ele; no público de prospecção por origem e prioridade ele sai, porque só leads abertos entram. Confirme se ele deve receber comunicação.
- **Prospecção:** existem dois relatórios parecidos, "LEADS PROSPECCAO PRIORIDADE" (da demanda de prioridade, inclui lead sem classificação e fechado) e "LEADS PROSPECCAO ORIGEM PRIORIDADE" (agrupa por origem e prioridade, só abertos e classificados). Confirme se os dois ficam ou se um pode sair.
- **Público de mensagem é único por objeto:** um para leads e um para contatos, recortados pelas colunas, não um por segmento.
- **Origem:** o agrupamento do público de prospecção usa o campo "Origem do lead".
- **Quem vê os públicos:** só quem a Eplast incluir no grupo "Públicos de Marketing" e no conjunto "PS Marketing Públicos"; nada foi atribuído a ninguém.
- **Conjunto de permissões unificado:** o "PS Marketing Públicos" passa a reunir o que as demandas de produtos comprados, prioridade, nutrição e públicos precisam. Confirme que um conjunto só atende a todos os usuários de marketing.
- **Relatório "LEADS - GERAL" (nome técnico "LEADS OlB")** tem uma janela fixa de datas de criação (01/10/2025 a 22/01/2026); não foi alterada.
- **Relatórios com nome técnico estranho ("Cpia de…") e duplicados** não foram corrigidos.

## Passos de quem opera o Marketing Cloud (fora desta entrega)
- Conectar e configurar o Marketing Cloud Connect e criar os públicos lá a partir dos relatórios.
- Compor conteúdo, personalização, jornada e envio.
- Aplicar a regra de consentimento do Marketing Cloud, se houver.
- Avisar-se de que os relatórios de lead agora excluem convertidos e opt-out de celular (as contagens caem).
- Incluir usuários no grupo "Públicos de Marketing" e no conjunto de permissões.

## O que não dá para conferir pela tela
Ausência de envio de e-mail/mensagem no CRM e de automação nova em Conta, Oportunidade e Pedido: comprovada pelo time em `05-testes.md` (casos T13 e T14). Presença de cada filtro nos relatórios e dos campos no conjunto de permissões: casos T10 e T11.
