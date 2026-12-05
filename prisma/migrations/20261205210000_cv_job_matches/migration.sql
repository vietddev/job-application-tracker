-- CreateTable
CREATE TABLE "CvJobMatch" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cvFileId" TEXT NOT NULL,
    "jobTitle" TEXT,
    "company" TEXT,
    "jobDescription" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "details" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CvJobMatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CvJobMatch_userId_createdAt_idx" ON "CvJobMatch"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CvJobMatch_cvFileId_idx" ON "CvJobMatch"("cvFileId");

-- AddForeignKey
ALTER TABLE "CvJobMatch" ADD CONSTRAINT "CvJobMatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CvJobMatch" ADD CONSTRAINT "CvJobMatch_cvFileId_fkey" FOREIGN KEY ("cvFileId") REFERENCES "CvFile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
