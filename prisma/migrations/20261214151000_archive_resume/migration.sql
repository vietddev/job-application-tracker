BEGIN;

-- Retire the unused builder without losing existing content or application links.
-- Leave fresh deployments free of legacy tables. Existing user deletion still cascades.
LOCK TABLE "Application", "Resume" IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Resume") THEN
    CREATE SCHEMA harbor_archive;
    ALTER TABLE "Resume" SET SCHEMA harbor_archive;
    CREATE TABLE harbor_archive."ApplicationResume" (
      "applicationId" TEXT PRIMARY KEY REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      "resumeId" TEXT NOT NULL REFERENCES harbor_archive."Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );
    INSERT INTO harbor_archive."ApplicationResume"
      SELECT "id", "resumeId" FROM "Application" WHERE "resumeId" IS NOT NULL;
    ALTER TABLE "Application" DROP COLUMN "resumeId";
  ELSE
    ALTER TABLE "Application" DROP COLUMN "resumeId";
    DROP TABLE "Resume";
  END IF;
END $$;

COMMIT;
