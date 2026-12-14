-- Wishlist items and undated imports have no application date yet. Additive: no rows change.
ALTER TABLE "Application" ALTER COLUMN "dateApplied" DROP NOT NULL;
