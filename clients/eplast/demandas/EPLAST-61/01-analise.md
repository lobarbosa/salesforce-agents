# EPLAST-61 — Análise: configuração da integração Protheus + testes

**Cliente:** Eplast · **Tipo (Squad OS):** sustentação · **Etapa:** análise (ba-discovery) · **Data:** 2026-12-04
**Org confirmada via `sf org list`:** `sbx-eplast-dev` (Org Id `00DHa000006vfMLMAY`, status Connected; usuário de conexão omitido do artefato). É a "QA" da Eplast (`eplast--qa`), conforme regra 5 do briefing. Produção não foi acessada.
**Status deste documento:** rascunho para validação humana. Nada aqui foi aprovado.

---

## 0. Perguntas que precisam de resposta antes do design

O texto de entrada (`demandas/EPLAST-61/demanda.md`) tem só o título: **"Configuração integração protheus + testes"**. Não há descrição do problema, do fluxo afetado, do resultado esperado nem do que é "configurar". O status o classifica como sustentação, mas não há sintoma descrito. Por isso a classe da demanda não pode ser fechada (ver seção 1).

Duas perguntas bloqueiam o design. Elas não são de regra de negócio que a org ou o padrão resolvem; são de fato sobre o ambiente e o problema.

- [ ] **P1 (bloqueia o design).** Qual ambiente do Protheus é o `BaseURL__c` atual? Na org, `Protheus__mdt.Credentials.BaseURL__c` aponta para um endereço por IP, porta 8400, em HTTP (sem TLS). A org não diz se é homologação ou produção do ERP, e o código não diz. Se for produção, a dev e a QA gravam no ERP real a cada teste de conta. Dono do lado Eplast: TI do ERP, a confirmar com o responsável pela conta (Leonardo Barbosa). Opções: (a) homologação do ERP para dev e QA; (b) a mesma URL já em uso, com confirmação escrita de que é homologação; (c) outra, indicada por eles.
- [ ] **P2 (bloqueia o design).** Qual é o problema ou o pedido concreto? Opções: (a) a integração de Conta falha (`SendAccountToProtheus` / `UpdateAccountCompanyInfo`) e precisa de reprodução; (b) a integração de Pedido (`SendOrderToProtheus`) ou a leitura de cliente (`GetAccountFromProtheus`) falha; (c) a configuração precisa mudar para um novo ambiente ou credencial; (d) outro. Sem isso não há reprodução, alcance nem severidade, e a demanda não pode seguir para o arquiteto.

Pergunta de menor peso, já decidida como premissa (seção 4): os testes são Apex da cadeia com mock, e a prova em homologação com o ERP fica para a QA quando P1 estiver resolvida.

---

## 1. Resumo do pedido e classe

**Pedido (como recebido):** configurar a integração com o Protheus e testá-la. Título apenas.

**Classe (triagem-sustentacao):** **indefinida até P2.** Não há defeito confirmado: "defeito" exige um comportamento esperado com fonte (entrega anterior, briefing ou resposta escrita), e a única fonte aqui é o título. Se for defeito, a reprodução e o alcance devem vir do consultor; se for mudança de ambiente, é configuração; se for dúvida de uso, pode não haver nada a construir.

**Severidade:** não avaliada. O `contrato.md` não foi lido nesta sessão, e a severidade depende do impacto descrito em P2.

**Desde quando / entrega suspeita:** não informado. Como a integração de Conta roda pela `AccountTrigger` em toda gravação de Conta, qualquer falha ali afeta o trabalho comercial de forma ampla. Isso é hipótese, não fato da demanda.

**Marketing Cloud:** não se aplica. A demanda não toca leads, campanha, público, nutrição nem comunicação. Não há seção de preparação do Sales Cloud para o Marketing Cloud.

---

## 2. Objetivo de negócio

A integração com o ERP Protheus precisa estar configurada de forma correta em cada sandbox da esteira, com teste que prove o comportamento antes de o pacote seguir para a QA. Objetivo mensurável a confirmar em P2: a integração escolhida envia, recebe ou atualiza o dado certo no ambiente certo, e isso é provado por teste.

---

## 3. O que está na org e no repositório (confirmado)

Confirmado via `sf` na `sbx-eplast-dev`, só metadata e contagens:

- **Custom metadata `Protheus__mdt` com registro `Credentials`**: 1 registro. Campos lidos: `BaseURL__c`. Campos `User__c` e `Password__c` existem (não foram lidos: são credenciais).
- **Classes Apex da cadeia presentes na org** (Tooling API): `ProtheusRequest` (v59), `ProtheusAPI` (v59), `SendAccountToProtheus` (v59), `UpdateAccountCompanyInfo` (v58), `AccountTriggerHelper` (v58), `TriggerUtility` (v59), `TestSendAccountToProtheus` (v59), `TestUpdateAccountCompanyInfo` (v61).
- **`IntegrationLog__c`**: 208 registros na dev (contagem agregada; o conteúdo não foi lido). Há histórico de chamadas nesta org, o que reforça P1.
- **Anomalia a conferir no recon:** a org devolveu duas linhas para o nome de classe `TriggerUtility` (uma como `triggerUtility`, API 46, e outra como `TriggerUtility`, API 59). Não consegui explicar isso só pela consulta; o recon confirma antes de qualquer uso.

Lido no repositório (`clients/eplast/force-app/main/default/classes/`), não reconferido na org linha a linha:

- `ProtheusRequest.cls`: monta a chamada com `BaseURL__c` do `Protheus__mdt` e autenticação Basic com usuário e senha de `Protheus__mdt` (`User__c`, `Password__c`). Timeout de 120 s. A senha fica em texto no custom metadata.
- `UpdateAccountCompanyInfo.execute` grava a conta e chama `SendAccountToProtheus.execute` na mesma transação. Defeito já registrado no briefing da conta; não é desta demanda.

---

## 4. Premissas assumidas (validar na homologação)

Decisões tomadas com evidência da org, do código ou do padrão, conforme a regra 4 do briefing. Cada uma diz a pergunta, a decisão, a evidência e como mudar.

- [x] **PA-1. Testes não fazem chamada real ao Protheus.** Pergunta: os testes podem chamar o ERP? Decisão: não. Testes Apex usam `HttpCalloutMock` e as fixtures usam `TriggerUtility.bypassTrigger`. Evidência: o repositório já tem `MockProtheusSendClientSuccessResponse` e `MockGetClientFromProtheusResponseBody`; o `05-testes.md` da EPLAST-29 registra que o bypass evitou o callout; padrão da skill de testes com callout. Como mudar: se a Eplast quiser teste contra o ERP, vira etapa de homologação com janela, combinada com a TI do ERP, depois de P1.
- [x] **PA-2. O defeito de `UpdateAccountCompanyInfo` não é corrigido nesta demanda.** Pergunta: a demanda inclui o defeito? Decisão: não, a menos que P2 aponte para ele. Evidência: briefing da Eplast ("não corrija sem demanda"). Como mudar: se entrar no escopo, a correção vira classe nova (`UpdateAccountCompanyInfoV2`, com `<Classe>Test`) e a troca de quem chama é passo separado, porque a classe está em uso pela trigger (doutrina `salesforce-doutrina`, "alterar o que já existe").
- [x] **PA-3. Dado de teste: conta com nome que começa por TESTE, CNPJ fictício com dígito verificador válido, criada com `TriggerUtility.bypassTrigger`, e apagada ao final.** Evidência: autorização do responsável registrada no card da EPLAST-28 (consultada via RAG). Como mudar: nova autorização do responsável.
- [x] **PA-4. O build vai para `sbx-eplast-dev`; a QA recebe o pacote pela esteira.** Evidência: regra 5 do briefing e tabela de ambientes. Como mudar: não se aplica.
- [x] **PA-5. Credencial continua em `Protheus__mdt` (`User__c`, `Password__c`), sem migração para Named Credential nesta demanda.** Pergunta: migrar a credencial? Decisão: não mexer no mecanismo atual, para não ampliar o escopo. Evidência: o código atual (`ProtheusRequest.cls`) já funciona com esse mecanismo; trocá-lo sem pedido amplia o escopo. A skill `salesforce-doutrina` prefere configuração nativa, e isso fica para o arquiteto avaliar. Como mudar: o arquiteto avalia Named Credential no design; a migração vira item de escopo com a decisão do cliente. Risco registrado na seção 6.
- [x] **PA-6. Classes da cadeia são reaproveitadas, não recriadas.** Pergunta: é preciso criar integração nova? Decisão: não. Evidência: as classes listadas na seção 3 estão na org (regra 3 do briefing). Como mudar: se P2 pedir uma integração que não existe, o design diz o que cria.
- [x] **PA-7. Cobertura Apex mínima de 85% por classe da cadeia tocada.** Evidência: convenção do `CLAUDE.md` do squad. Como mudar: não se aplica.

---

## 5. Critérios de aceite (provisórios até P1 e P2)

Os critérios abaixo valem para o que é certo em qualquer resposta de P2. Os que dependem de P2 estão na seção 5.2 e não são testáveis ainda.

### 5.1 Independentes de P2

- [ ] **AC-1 (ambiente).** Dado que a org é a `sbx-eplast-dev`, quando a integração monta a chamada, então o host usado é o do `Protheus__mdt.Credentials.BaseURL__c` decidido em P1, e não o de outra sandbox. Prova: leitura da metadata por `sf` (só `BaseURL__c`, sem senha), comparada com a decisão de P1.
- [ ] **AC-2 (sem callout real no teste).** Dado uma execução das classes de teste da cadeia, quando roda, então nenhuma requisição sai para o host real e o teste usa `HttpCalloutMock`. Prova: execução de teste Apex na dev, com saída da cobertura por classe.
- [ ] **AC-3 (regra de disparo, caso positivo).** Dado uma Conta de teste cujo CNPJ (`CompanyDocument__c`) não mudou, quando é gravada, então `SendAccountToProtheus` é enfileirado uma vez e `UpdateAccountCompanyInfo` não é. Prova: teste Apex com `Test.startTest`, conferindo a fila por `AsyncApexJob` ou pelo número de chamadas simuladas.
- [ ] **AC-4 (regra de disparo, caso negativo).** Dado uma Conta de teste cujo CNPJ mudou, quando é gravada, então `UpdateAccountCompanyInfo` é enfileirado e `SendAccountToProtheus` não é enfileirado diretamente pela mesma gravação. Prova: teste Apex, como AC-3.
- [ ] **AC-5 (lote).** Dado 51 Contas de teste gravadas numa transação, quando a integração roda, então a transação não falha com "Too many queueable jobs added to the queue". Prova: teste Apex em lote. Se falhar, é risco conhecido (seção 6) e não reprova a demanda sozinho, mas entra no design. Ver seção 8 para o que faz a faixa subir.
- [ ] **AC-6 (credencial fora dos artefatos).** Dado os artefatos da demanda (`01` a `06`, roteiros e evidências), quando pesquisados pelo valor da senha lido no build (sem gravá-lo em lugar nenhum), então nenhum contém a senha. Prova: busca textual nos artefatos antes do gate de build.
- [ ] **AC-7 (cobertura).** Dado cada classe da cadeia tocada pela demanda, quando a suíte roda, então a cobertura é de no mínimo 85% e existe `<Classe>Test` para cada uma. Prova: `ApexCodeCoverageAggregate` da dev.
- [ ] **AC-8 (negativo de escopo).** Dado o diff da demanda, quando conferido, então `UpdateAccountCompanyInfo.execute` não foi alterado, salvo se P2 pedir a correção (PA-2). Prova: diff no repositório.

### 5.2 Dependentes de P2 (ainda não testáveis)

- [ ] Critérios do defeito ou da configuração pedida: não escritos. O quarto elemento (resultado observável) depende de saber o que deve acontecer. Ver P2.
- [ ] Critérios de regressão do que já funciona no mesmo fluxo: lista a fechar após P2.

### 5.3 O que só o cliente confere na homologação

- Que o registro chega ao Protheus de homologação com os dados que o time espera (conta, CNPJ, campos exigidos).
- Que a mensagem de erro que a equipe recebe quando a integração falha é a que ela entende.
- Que a conta de teste não aparece para usuários reais (depende de P1 e do que a QA roda).

---

## 6. Riscos do assessment e de segurança que tocam a demanda

Mapeamento da ordem de execução entre `AccountTrigger`, Flows e CPQ não foi feito nesta análise. O arquiteto faz esse mapeamento antes do desenho, porque a demanda toca Account.

- **Fila por conta (AccountTrigger).** Cada Conta gravada enfileira um job (`SendAccountToProtheus` ou `UpdateAccountCompanyInfo`). Mais de 50 contas numa transação estouram "Too many queueable jobs" (EPLAST-47). Impacto: AC-5. Solução nova não grava em massa em Account.
- **Defeito de `UpdateAccountCompanyInfo`.** Grava a conta e chama o envio na mesma transação; o envio falha sempre que a conta tem os campos exigidos pelo Protheus, e gera e-mail de exceção. Não corrigir sem demanda (PA-2). Impacto: se P2 for um problema de envio de Conta, este é o primeiro suspeito.
- **Cobertura Apex baixa (assessment: 10%).** A cadeia Protheus tinha classes sem teste identificável pelo nome, segundo o assessment. Na org há `TestSendAccountToProtheus` e `TestUpdateAccountCompanyInfo`, mas a cobertura atual não foi reconferida. Impacto: AC-7 exige medição, não suposição.
- **Credencial em texto e HTTP.** `Password__c` em custom metadata legível por quem tem acesso à metadata, e a chamada ao ERP usa HTTP sem TLS, com Basic auth. Impacto: decisão de segurança para o arquiteto (PA-5). Não é pergunta de regra de negócio.
- **Ambiente do ERP (P1).** Se o `BaseURL__c` for produção, qualquer teste de conta na dev grava no ERP real. Impacto: bloqueio de P1.
- **Classes da cadeia em API 58 e 59.** Abaixo da 67, o Apex roda em modo de sistema por padrão. Subir a versão muda o comportamento (skill `salesforce-doutrina`). Não é objeto desta análise; o arquiteto registra se houver mudança.
- **Validation rules de Order e colisão de nome `OrderTrigger` com o do CPQ.** Impacto apenas se a demanda envolver Pedido (P2, opção b). Registrado para não ser esquecido.

---

## 7. Pendências que não podem ser resolvidas sem o cliente

Já estão na seção 0 (P1 e P2). Não há outras.

---

## 8. Estimativa de esforço

**Estimativa de esforço:** 14–24 h

Trabalho humano: configurar e conferir o `BaseURL__c` e a credencial nas duas sandboxes, escrever e revisar as classes de teste da cadeia com mock e cobertura de 85%, revisar o PR, montar o roteiro de homologação e acompanhar a QA.

Premissas que mais pesam (o que faz a faixa estourar):

- Escopo é configuração de ambiente mais testes da cadeia de Conta. Se entrar a cadeia de Pedido (`SendOrderToProtheus`, `OrderAdapter`), a faixa sobe.
- Se P2 apontar para o defeito de `UpdateAccountCompanyInfo`, entra a correção como classe nova (V2) com teste, e a faixa sobe.
- Se P1 mostrar que a URL é produção e a Eplast pedir homologação de ERP, entra a coordenação com a TI do ERP e a janela, fora desta faixa.
- Migração para Named Credential (PA-5) não está na faixa. Se o arquiteto a recomendar e o cliente aceitar, a faixa sobe.

A faixa é larga porque P2 não foi respondida. Resposta a P2 que defina o fluxo estreita a faixa. A relação máximo/mínimo é de cerca de 1,7, dentro do limite de 2 da skill `estimar-esforco`, mas a faixa depende de P2 e não deve ser estreitada antes dela.

---

Análise pronta. Preciso da sua validação antes de acionar o arquiteto.
