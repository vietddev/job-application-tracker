-- AiUsage and KeywordCache belonged to the removed AI features. Both were empty when this was written.
-- Refuse to drop either one if it has gained rows since: the migration fails instead of losing data.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "AiUsage") THEN
    RAISE EXCEPTION 'AiUsage has rows; not dropping it';
  END IF;
  IF EXISTS (SELECT 1 FROM "KeywordCache") THEN
    RAISE EXCEPTION 'KeywordCache has rows; not dropping it';
  END IF;
END $$;

DROP TABLE "AiUsage";
DROP TABLE "KeywordCache";

-- Basic login rate limiting.
CREATE TABLE "LoginAttempt" (
    "id" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LoginAttempt_keyHash_createdAt_idx" ON "LoginAttempt"("keyHash", "createdAt");
CREATE INDEX "LoginAttempt_createdAt_idx" ON "LoginAttempt"("createdAt");
