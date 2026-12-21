-- CreateTable
CREATE TABLE "app_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "adminProfile" JSONB NOT NULL,
    "restaurantInfo" JSONB NOT NULL,
    "notifications" JSONB NOT NULL,
    "general" JSONB NOT NULL,
    "account" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_metadata" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "version" INTEGER NOT NULL,
    "adminSetupClaimed" BOOLEAN NOT NULL,
    "nextOrderSeq" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_metadata_pkey" PRIMARY KEY ("id")
);
