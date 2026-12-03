-- Fila de tarefas das áreas (começa pelo Financeiro): o que os agentes antes criavam como task no
-- ClickUp. Tabelas novas; só acrescenta. Os agentes escrevem pela service key (integrations/filas.py,
-- konecta-agents); o Squad OS lê, muda o andamento e comenta.
CREATE TABLE "fila_tarefas" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "area" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'aberta',
    "prioridade" TEXT NOT NULL DEFAULT 'normal',
    "ref_externa" TEXT,
    "campos" JSONB NOT NULL DEFAULT '{}',
    "responsavel_email" TEXT,
    "vencimento" DATE,
    "criado_por" TEXT NOT NULL DEFAULT '',
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "concluido_em" TIMESTAMP(3),
    "concluido_por_email" TEXT,

    CONSTRAINT "fila_tarefas_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "fila_tarefas_status_valido" CHECK ("status" IN ('aberta', 'em_andamento', 'concluida', 'cancelada')),
    CONSTRAINT "fila_tarefas_prioridade_valida" CHECK ("prioridade" IN ('urgente', 'alta', 'normal', 'baixa'))
);

-- Uma tarefa por (tipo, referência): a mesma venda ou o mesmo mês nunca gera duas (era o defeito das tasks
-- duplicadas do ClickUp). Sem referência, não há trava.
CREATE UNIQUE INDEX "fila_tarefas_tipo_ref_externa_key" ON "fila_tarefas"("tipo", "ref_externa") WHERE "ref_externa" IS NOT NULL;
CREATE INDEX "fila_tarefas_area_status_idx" ON "fila_tarefas"("area", "status");

CREATE TABLE "fila_eventos" (
    "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    "tarefa_id" TEXT NOT NULL,
    "acao" TEXT NOT NULL,
    "por" TEXT NOT NULL,
    "comentario" TEXT NOT NULL DEFAULT '',
    "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fila_eventos_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "fila_eventos_tarefa_id_em_idx" ON "fila_eventos"("tarefa_id", "em");

ALTER TABLE "fila_eventos" ADD CONSTRAINT "fila_eventos_tarefa_id_fkey"
    FOREIGN KEY ("tarefa_id") REFERENCES "fila_tarefas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RLS ligado e nenhuma policy (mesmo padrão do financeiro): o app fala pelo Prisma, os agentes pela
-- service key; a anon key pública não lê nada.
ALTER TABLE "fila_tarefas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fila_eventos" ENABLE ROW LEVEL SECURITY;

-- Trilha só aceita inserção.
CREATE OR REPLACE FUNCTION fila_eventos_imutavel() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'fila_eventos é só inserção (trilha de auditoria)';
END;
$$;

CREATE TRIGGER fila_eventos_sem_alteracao
    BEFORE UPDATE OR DELETE ON "fila_eventos"
    FOR EACH ROW EXECUTE FUNCTION fila_eventos_imutavel();
