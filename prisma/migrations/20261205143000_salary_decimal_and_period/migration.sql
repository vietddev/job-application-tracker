-- CreateEnum
CREATE TYPE "SalaryPeriod" AS ENUM ('HOUR', 'MONTH', 'YEAR');

-- AlterTable
-- Keep every existing salary. INTEGER → DECIMAL(12,2) is a widening cast
-- (150000 becomes 150000.00). USING makes that cast explicit.
ALTER TABLE "Application"
  ALTER COLUMN "salaryMin" TYPE DECIMAL(12,2) USING "salaryMin"::DECIMAL(12,2),
  ALTER COLUMN "salaryMax" TYPE DECIMAL(12,2) USING "salaryMax"::DECIMAL(12,2);

-- Existing applications were stored as yearly amounts.
ALTER TABLE "Application"
  ADD COLUMN "salaryPeriod" "SalaryPeriod" NOT NULL DEFAULT 'YEAR';
