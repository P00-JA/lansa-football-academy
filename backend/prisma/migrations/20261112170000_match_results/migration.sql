-- CreateEnum
CREATE TYPE "MatchStatus" AS ENUM ('SCHEDULED', 'LIVE', 'FINISHED');

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "isHome" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "motmStudentId" TEXT,
ADD COLUMN     "ourScore" INTEGER,
ADD COLUMN     "status" "MatchStatus" NOT NULL DEFAULT 'SCHEDULED',
ADD COLUMN     "summary" TEXT,
ADD COLUMN     "theirScore" INTEGER;

-- CreateTable
CREATE TABLE "MatchGoal" (
    "id" TEXT NOT NULL,
    "matchId" TEXT NOT NULL,
    "studentId" TEXT,
    "name" TEXT NOT NULL,
    "minute" INTEGER,
    "penalty" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MatchGoal_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "MatchGoal" ADD CONSTRAINT "MatchGoal_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

