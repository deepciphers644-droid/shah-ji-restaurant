-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "legacyData" JSONB;

-- AlterTable
ALTER TABLE "delivery_zones" ADD COLUMN     "legacyData" JSONB;

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "legacyData" JSONB;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "legacyData" JSONB;

-- AlterTable
ALTER TABLE "promotions" ADD COLUMN     "legacyData" JSONB;

-- AlterTable
ALTER TABLE "restaurants" ADD COLUMN     "legacyData" JSONB;

-- AlterTable
ALTER TABLE "riders" ADD COLUMN     "legacyData" JSONB;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "legacyData" JSONB;
