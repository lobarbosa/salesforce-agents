-- Pedidos de "Atualizar agora": o Squad OS grava, o runner da VM atende. Tabela nova.
CREATE TABLE "pedidos_atualizacao" (
    "id" TEXT NOT NULL,
    "agente" TEXT NOT NULL,
    "pedido_por_email" TEXT NOT NULL,
    "pedido_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "iniciado_em" TIMESTAMP(3),
    "atendido_em" TIMESTAMP(3),
    "resultado" TEXT,
    "detalhe" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "pedidos_atualizacao_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "pedidos_atualizacao_agente_pedido_em_idx" ON "pedidos_atualizacao"("agente", "pedido_em");

-- Mesmo padrão das outras tabelas do financeiro: RLS ligado e nenhuma policy
-- (o app fala pelo Prisma, a VM pela service key; a anon key não lê nada).
ALTER TABLE "pedidos_atualizacao" ENABLE ROW LEVEL SECURITY;
