-- Safe Multi-Seller Data Isolation Migration
-- Preserves all existing records, drops no tables, deletes no rows.

-- 1. Add seller_id columns (nullable for safe legacy handling) & is_published on products
ALTER TABLE "main_categories" ADD COLUMN IF NOT EXISTS "seller_id" INTEGER;
ALTER TABLE "subcategories" ADD COLUMN IF NOT EXISTS "seller_id" INTEGER;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seller_id" INTEGER;
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "is_published" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "business_profile" ADD COLUMN IF NOT EXISTS "seller_id" INTEGER;

-- 2. Replace global category_name unique constraint with composite (seller_id, category_name)
ALTER TABLE "main_categories" DROP CONSTRAINT IF EXISTS "main_categories_category_name_key";
DROP INDEX IF EXISTS "main_categories_category_name_key";
CREATE UNIQUE INDEX IF NOT EXISTS "main_categories_seller_id_category_name_key" ON "main_categories"("seller_id", "category_name");

-- 3. Add indexes for fast seller-scoped queries
CREATE INDEX IF NOT EXISTS "main_categories_seller_id_idx" ON "main_categories"("seller_id");
CREATE INDEX IF NOT EXISTS "subcategories_seller_id_idx" ON "subcategories"("seller_id");
CREATE INDEX IF NOT EXISTS "subcategories_category_id_idx" ON "subcategories"("category_id");
CREATE INDEX IF NOT EXISTS "products_seller_id_idx" ON "products"("seller_id");
CREATE INDEX IF NOT EXISTS "products_is_published_idx" ON "products"("is_published");
CREATE UNIQUE INDEX IF NOT EXISTS "business_profile_seller_id_key" ON "business_profile"("seller_id");

-- 4. Add Foreign Key constraints safely (if not already present)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'main_categories_seller_id_fkey') THEN
    ALTER TABLE "main_categories"
      ADD CONSTRAINT "main_categories_seller_id_fkey"
      FOREIGN KEY ("seller_id") REFERENCES "user_registration"("id")
      ON DELETE NO ACTION ON UPDATE NO ACTION;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'subcategories_seller_id_fkey') THEN
    ALTER TABLE "subcategories"
      ADD CONSTRAINT "subcategories_seller_id_fkey"
      FOREIGN KEY ("seller_id") REFERENCES "user_registration"("id")
      ON DELETE NO ACTION ON UPDATE NO ACTION;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_seller_id_fkey') THEN
    ALTER TABLE "products"
      ADD CONSTRAINT "products_seller_id_fkey"
      FOREIGN KEY ("seller_id") REFERENCES "user_registration"("id")
      ON DELETE NO ACTION ON UPDATE NO ACTION;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'business_profile_seller_id_fkey') THEN
    ALTER TABLE "business_profile"
      ADD CONSTRAINT "business_profile_seller_id_fkey"
      FOREIGN KEY ("seller_id") REFERENCES "user_registration"("id")
      ON DELETE NO ACTION ON UPDATE NO ACTION;
  END IF;
END $$;

-- 5. Safe backfill of Product.seller_id ONLY from verified numeric created_by matching an active seller user_registration row
UPDATE "products" p
SET "seller_id" = CAST(p."created_by" AS INTEGER)
FROM "user_registration" u
WHERE p."seller_id" IS NULL
  AND p."created_by" ~ '^[0-9]+$'
  AND CAST(p."created_by" AS INTEGER) = u."id"
  AND LOWER(COALESCE(u."customer_type", '')) = 'seller';
