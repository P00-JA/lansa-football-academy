-- AlterTable
ALTER TABLE "FeePayment" ADD COLUMN     "claimRejectedRef" TEXT,
ADD COLUMN     "startedMembership" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "leftAt" TIMESTAMP(3),
ADD COLUMN     "squadKeptFor" "AgeCategory";

