-- Llave del enlace privado de cada pedido. Los pedidos existentes reciben la suya aquí mismo:
-- el valor por defecto es al azar, así que se calcula una vez por fila.
-- Solo se usa el final de cada UUID (10 dígitos), que es completamente aleatorio.
ALTER TABLE "Pedido" ADD COLUMN "codigoEnlace" TEXT NOT NULL DEFAULT (right(gen_random_uuid()::text, 10) || right(gen_random_uuid()::text, 10));

-- CreateIndex
CREATE UNIQUE INDEX "Pedido_codigoEnlace_key" ON "Pedido"("codigoEnlace");
