-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "estado" INTEGER;

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "ultimoAcceso" TIMESTAMP(3);
