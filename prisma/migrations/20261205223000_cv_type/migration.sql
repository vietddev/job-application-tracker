-- CreateEnum
CREATE TYPE "CvType" AS ENUM ('TECH', 'REGULAR');

-- AlterTable
-- Existing rows stay TECH. New uploads detect the type, and the CV page can switch it.
ALTER TABLE "CvFile" ADD COLUMN "cvType" "CvType" NOT NULL DEFAULT 'TECH';
