-- Qué parte de la foto se ve en la tarjeta del catálogo (0 a 100). Las existentes quedan centradas, como hasta ahora.
ALTER TABLE "ProductoImagen" ADD COLUMN "encuadre" INTEGER NOT NULL DEFAULT 50;
