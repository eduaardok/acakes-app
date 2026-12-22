-- CreateTable
CREATE TABLE "ClicCotizar" (
    "dia" TEXT NOT NULL,
    "productoId" INTEGER NOT NULL,
    "cantidad" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ClicCotizar_pkey" PRIMARY KEY ("dia","productoId")
);

-- CreateTable
CREATE TABLE "FechaLlena" (
    "dia" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FechaLlena_pkey" PRIMARY KEY ("dia")
);
