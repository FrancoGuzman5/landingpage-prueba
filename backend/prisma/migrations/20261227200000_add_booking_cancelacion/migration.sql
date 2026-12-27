-- AlterTable: motivo que escribe el equipo al cancelar, cuándo pidió
-- cancelar el usuario, y si la quitó de su perfil.
ALTER TABLE "Booking" ADD COLUMN "motivoCancelacion" TEXT;
ALTER TABLE "Booking" ADD COLUMN "cancelacionSolicitadaEn" TIMESTAMP(3);
ALTER TABLE "Booking" ADD COLUMN "ocultaParaUsuario" BOOLEAN NOT NULL DEFAULT false;
