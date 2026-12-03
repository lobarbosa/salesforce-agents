-- Juros, multa e desconto no pagamento da conta. Só acrescenta colunas com
-- padrão 0: conta existente fica como estava (valor pago = valor lançado).
ALTER TABLE "contas_pagar" ADD COLUMN IF NOT EXISTS "juros" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "contas_pagar" ADD COLUMN IF NOT EXISTS "multa" DECIMAL(14,2) NOT NULL DEFAULT 0;
ALTER TABLE "contas_pagar" ADD COLUMN IF NOT EXISTS "desconto" DECIMAL(14,2) NOT NULL DEFAULT 0;
