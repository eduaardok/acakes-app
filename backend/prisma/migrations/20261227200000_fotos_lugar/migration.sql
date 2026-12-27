-- Fotos del lugar de retiro. Van en la base y no en Storage porque el bucket es público:
-- solo se entregan a quien tiene el enlace de un pedido por retirar.
CREATE TABLE "FotoLugar" (
    "id" SERIAL NOT NULL,
    "datos" BYTEA NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FotoLugar_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "FotoLugar" ENABLE ROW LEVEL SECURITY;
