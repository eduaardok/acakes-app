-- CreateTable
CREATE TABLE "SystemStatus" (
    "clave" TEXT NOT NULL,
    "valor" TEXT,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemStatus_pkey" PRIMARY KEY ("clave")
);

