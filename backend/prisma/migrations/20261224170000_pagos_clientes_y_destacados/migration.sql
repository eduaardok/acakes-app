-- CreateEnum
CREATE TYPE "MetodoPago" AS ENUM ('EFECTIVO', 'TRANSFERENCIA');

-- AlterTable
ALTER TABLE "Pedido" ADD COLUMN     "estadoAntesDeEntregar" "EstadoPedido";

-- AlterTable
ALTER TABLE "Producto" ADD COLUMN     "destacado" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "destacadoEn" TIMESTAMP(3),
ADD COLUMN     "destacadoHasta" TEXT;

-- Nombre en minúsculas y sin tildes, para buscar y ordenar. La calcula la propia base:
-- no puede quedar desactualizada aunque el nombre se cambie por SQL.
ALTER TABLE "Cliente" ADD COLUMN "nombreBusqueda" TEXT GENERATED ALWAYS AS (
    lower(translate(btrim("nombre"), 'ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç', 'AAAAAEEEEIIIIOOOOOUUUUNCaaaaaeeeeiiiiooooouuuunc'))
) STORED;

-- CreateTable
CREATE TABLE "CuentaCobro" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CuentaCobro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pago" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "monto" DECIMAL(10,2) NOT NULL,
    "metodo" "MetodoPago",
    "cuentaId" INTEGER,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CuentaCobro_nombre_key" ON "CuentaCobro"("nombre");

-- CreateIndex
CREATE INDEX "Pago_pedidoId_idx" ON "Pago"("pedidoId");

-- CreateIndex
CREATE INDEX "Pago_cuentaId_idx" ON "Pago"("cuentaId");

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pago" ADD CONSTRAINT "Pago_cuentaId_fkey" FOREIGN KEY ("cuentaId") REFERENCES "CuentaCobro"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Lo ya abonado pasa a un pago "sin detalle" (metodo NULL): no se sabe cómo se hizo.
INSERT INTO "Pago" ("pedidoId", "monto", "creadoEn")
SELECT "id", "abono", "creadoEn" FROM "Pedido" WHERE "abono" > 0;

-- Supabase expone las tablas de "public" por su API: sin políticas, nadie entra por ahí.
-- El servidor no se ve afectado porque se conecta como dueño de las tablas.
ALTER TABLE "CuentaCobro" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Pago" ENABLE ROW LEVEL SECURITY;
