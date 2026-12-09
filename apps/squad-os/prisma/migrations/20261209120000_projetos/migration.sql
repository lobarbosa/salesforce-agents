-- Projetos vendidos à parte do contrato principal do cliente. Tabela nova e uma coluna
-- opcional em demandas; só acrescenta, nada existente muda.
CREATE TABLE "projetos" (
    "id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "escopo" TEXT NOT NULL DEFAULT '',
    "inicio_em" TIMESTAMP(3),
    "fim_previsto_em" TIMESTAMP(3),
    "horas_contratadas" INTEGER NOT NULL DEFAULT 0,
    "encerrado_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projetos_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "projetos_client_id_idx" ON "projetos"("client_id");

ALTER TABLE "projetos" ADD CONSTRAINT "projetos_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "demandas" ADD COLUMN "projeto_id" TEXT;

CREATE INDEX "demandas_projeto_id_idx" ON "demandas"("projeto_id");

ALTER TABLE "demandas" ADD CONSTRAINT "demandas_projeto_id_fkey" FOREIGN KEY ("projeto_id") REFERENCES "projetos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
