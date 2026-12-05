-- AlterTable
ALTER TABLE "Application" ADD COLUMN "cvFileId" TEXT;

-- CreateTable
CREATE TABLE "CvFile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "originalFilename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "extractedText" TEXT NOT NULL,
    "sections" JSONB NOT NULL,
    "issues" JSONB NOT NULL,
    "overallScore" INTEGER,
    "overallDetails" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CvFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CvFile_userId_idx" ON "CvFile"("userId");

-- CreateIndex
CREATE INDEX "Application_cvFileId_idx" ON "Application"("cvFileId");

-- AddForeignKey
ALTER TABLE "CvFile" ADD CONSTRAINT "CvFile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_cvFileId_fkey" FOREIGN KEY ("cvFileId") REFERENCES "CvFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
