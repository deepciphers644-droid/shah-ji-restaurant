/*
  Warnings:

  - You are about to drop the column `legacyData` on the `restaurants` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "restaurant_branches" ADD COLUMN     "legacyData" JSONB;

-- AlterTable
ALTER TABLE "restaurants" DROP COLUMN "legacyData";
