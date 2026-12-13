-- Pago del pedido: monto abonado hasta ahora (0 = sin abono, igual al precio = pagado).
ALTER TABLE "Pedido" ADD COLUMN "abono" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- Los pedidos que ya se entregaron se consideran pagados completos.
UPDATE "Pedido" SET "abono" = "precio" WHERE "estado" = 'ENTREGADO';
