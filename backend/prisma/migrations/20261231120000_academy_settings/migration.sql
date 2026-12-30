-- AlterTable
ALTER TABLE "FeePayment" ADD COLUMN     "claimedAt" TIMESTAMP(3),
ADD COLUMN     "claimedRef" TEXT;

-- CreateTable
CREATE TABLE "AcademySettings" (
    "id" TEXT NOT NULL,
    "phone" TEXT,
    "whatsapp" TEXT,
    "instagram" TEXT,
    "waGroup4to9" TEXT,
    "waGroup10to15" TEXT,
    "waGroup16to18" TEXT,
    "waGroup19plus" TEXT,
    "upiId" TEXT,
    "upiName" TEXT,
    "upiQr" TEXT,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AcademySettings_pkey" PRIMARY KEY ("id")
);

