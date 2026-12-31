-- Cuántas veces se abrió la cotización, además de cuántas siguieron a WhatsApp. Lo anterior queda en 0: no se medía.
ALTER TABLE "ClicCotizar" ADD COLUMN "abiertas" INTEGER NOT NULL DEFAULT 0;
