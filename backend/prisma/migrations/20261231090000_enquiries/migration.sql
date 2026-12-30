-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'CONTACTED', 'TRIAL_BOOKED', 'APPROVED', 'ENROLLED', 'CLOSED');

-- CreateTable
CREATE TABLE "Enquiry" (
    "id" TEXT NOT NULL,
    "playerName" TEXT NOT NULL,
    "age" INTEGER,
    "guardianName" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "message" TEXT,
    "interest" TEXT,
    "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
    "trialAt" TIMESTAMP(3),
    "adminNote" TEXT,
    "planId" TEXT,
    "startsAt" TIMESTAMP(3),
    "inviteHash" TEXT,
    "inviteExpiresAt" TIMESTAMP(3),
    "studentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Enquiry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_inviteHash_key" ON "Enquiry"("inviteHash");

-- CreateIndex
CREATE UNIQUE INDEX "Enquiry_studentId_key" ON "Enquiry"("studentId");

-- CreateIndex
CREATE INDEX "Enquiry_status_createdAt_idx" ON "Enquiry"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Enquiry_phone_createdAt_idx" ON "Enquiry"("phone", "createdAt");

