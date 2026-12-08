-- Faturamento previsto por contrato ASSINADO (08/12/2026, CEO): quando o financeiro registra o contrato assinado
-- na tarefa da fila, as parcelas (valor e vencimento do contrato) entram aqui e o fluxo de caixa dos agentes
-- (integrations/nfse.py, konecta-agents) passa a contá-las até a nota correspondente sair. Tabela nova.
CREATE TABLE "faturamento_previsto" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "opp_id" TEXT NOT NULL,
    "tarefa_id" TEXT,
    "cliente" TEXT NOT NULL DEFAULT '',
    "tomador" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "valor" DECIMAL(14,2) NOT NULL,
    "vencimento" DATE NOT NULL,
    "assinado_em" DATE NOT NULL,
    "origem" TEXT NOT NULL DEFAULT 'squad',
    "registrado_por_email" TEXT NOT NULL,
    "registrado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelado_em" TIMESTAMP(3),
    "cancelado_por_email" TEXT,
    "cancelamento_motivo" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "faturamento_previsto_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "faturamento_previsto_valor_positivo" CHECK ("valor" > 0),
    CONSTRAINT "faturamento_previsto_numero_valido" CHECK ("numero" >= 1 AND "numero" <= "total")
);

-- Uma parcela ativa por (oportunidade, número): registrar de novo o mesmo contrato não duplica. Desfazer marca
-- cancelado_em e a linha fica como histórico (o índice só vale para as ativas).
CREATE UNIQUE INDEX "faturamento_previsto_opp_numero_ativa_key" ON "faturamento_previsto"("opp_id", "numero") WHERE "cancelado_em" IS NULL;
CREATE INDEX "faturamento_previsto_vencimento_ativa_idx" ON "faturamento_previsto"("vencimento") WHERE "cancelado_em" IS NULL;
CREATE INDEX "faturamento_previsto_tarefa_id_idx" ON "faturamento_previsto"("tarefa_id");

ALTER TABLE "faturamento_previsto" ADD CONSTRAINT "faturamento_previsto_tarefa_id_fkey"
    FOREIGN KEY ("tarefa_id") REFERENCES "fila_tarefas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS ligado e nenhuma policy (mesmo padrão do financeiro): o app fala pelo Prisma, os agentes pela service key.
ALTER TABLE "faturamento_previsto" ENABLE ROW LEVEL SECURITY;
