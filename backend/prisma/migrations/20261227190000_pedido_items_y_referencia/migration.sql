-- Qué lleva cada pedido, una fila por cosa. Los pedidos existentes no tienen filas: siguen
-- mostrando su descripción escrita a mano. No modifica ni borra datos.
CREATE TABLE "PedidoItem" (
    "id" SERIAL NOT NULL,
    "pedidoId" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "tipo" "TipoProducto" NOT NULL,
    "cantidad" DECIMAL(6,2),
    "sabor" TEXT,
    "detalle" TEXT,

    CONSTRAINT "PedidoItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PedidoItem_pedidoId_idx" ON "PedidoItem"("pedidoId");

-- AddForeignKey
ALTER TABLE "PedidoItem" ADD CONSTRAINT "PedidoItem_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Para reconocer al cliente ("la esposa de Juan"). Solo la ve el negocio.
ALTER TABLE "Cliente" ADD COLUMN "referencia" TEXT;

-- Igual que las demás tablas: sin políticas, nadie entra por la API de Supabase.
ALTER TABLE "PedidoItem" ENABLE ROW LEVEL SECURITY;
