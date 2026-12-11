**Resultado do build:** bloqueado

# 04 — Plano de build: SOMOSAGILITY-20 (renovações automáticas)

**Org conectada:** `sbx-somos-agility-dev` (sandbox, status Connected). Nada foi construído, nenhum deploy feito.
**Branch:** `feature/SOMOSAGILITY-20`.

## Por que o build está bloqueado

O `03-design.md` (sha `1e05fbdfb58cdc3b`, inalterado desde a aprovação anterior) declara
bloqueio de build nos pontos 6.1 (gatilho) e 6.3 (elegibilidade). As respostas do cliente no
card (2026-12-01) **não confirmam a premissa do design** e abrem um desenho diferente:

| Ponto | Premissa do design | Resposta do cliente | Conflito |
|---|---|---|---|
| 6.1 Gatilho | Flow **agendado** diário sobre HVR, `Pr_ximo_Vencimento__c = HOJE + N` | "O disparo deve estar vinculado à **aprovação de uma DSA**" | Gatilho por evento de aprovação, não por data. "DSA" não aparece no design, no recon nem na análise. Objeto, campo e status de aprovação não identificados. |
| 6.3 Elegibilidade | Filtro por HVR mais recente + classe/tipo (a definir) | "Registro mais recente do HVR, **criação de novo contrato** e **alteração de data de vencimento de contrato**" | Três eventos distintos, dois deles sobre `Contract` (record-triggered, não agendado). Muda o objeto e o tipo do Flow. |

Construir o Flow agendado sobre HVR seria improvisar fora do design aprovado. O gate de design
foi aprovado de novo em 2026-12-08 (`3b236a42`), mas sem revisão do design às respostas, e o
próprio `gates.md` registra `03-documento-tecnico.md` **ausente em disco** nessa aprovação.

## O que falta e quem responde

1. **Arquiteto (reescrever o design):** incorporar as respostas do cliente. Definir se o
   Flow vira record-triggered (after save) e em quais objetos (provavelmente `Contract` e/ou o
   objeto da DSA), com critério de entrada explícito.
2. **Cliente / Renovações (Vanessa):** o que é "DSA" nesta org? Qual objeto e qual campo/status
   indicam "aprovada"? (Não confirmado via `sf`; não assumi nenhum objeto.) A aprovação da DSA é
   condição conjunta ou alternativa aos eventos de contrato/HVR?
3. **Cliente:** "criação de novo contrato" e "alteração de data de vencimento" criam nova
   oportunidade ou atualizam a existente? Como evitar duplicidade quando os três eventos
   ocorrerem para o mesmo ciclo (o vínculo `Oportunidade_cadastrada_de_Renova_o__c` está no HVR,
   não no Contract; Opportunity só tem lookup para Contract em `N_Contrato_a_ser_Renovado_1__c`).
4. **Arquiteto:** gerar `03-documento-tecnico.md` (ausente; exigido pela esteira).
5. **Pendentes do design 6.2/6.4/6.5/6.6:** seguem como premissas; o novo desenho deve
   reconfirmá-las.

## Riscos da org a tratar quando o build for liberado (assessment vermelho)

Um Flow record-triggered novo em `Contract` ou na Opportunity cairia em objeto congestionado
(31 automações ativas em Opportunity, 24 no RecordAfterSave create/update, ordem imprevisível;
Apex 40%). O novo design precisa declarar a ordem de execução pretendida (Flow Trigger
Explorer / trigger order) e a justificativa. Também permanecem os riscos R1 (trigger gerenciado
`InserirOportunidade`) e R2 (cascata HVR → Asset) do design.

## Componentes criados

Nenhum.

## Análise estática

Não executada: sem arquivos criados.
