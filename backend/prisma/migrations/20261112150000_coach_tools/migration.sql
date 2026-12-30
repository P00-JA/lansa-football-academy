-- AlterTable
ALTER TABLE "Coach" ADD COLUMN     "categories" "AgeCategory"[] DEFAULT ARRAY[]::"AgeCategory"[];

-- AlterTable
ALTER TABLE "GalleryItem" ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "publicId" TEXT;

-- AlterTable
ALTER TABLE "LeaderboardMark" ADD COLUMN     "note" TEXT;

-- AlterTable
ALTER TABLE "Match" ADD COLUMN     "category" "AgeCategory",
ADD COLUMN     "createdById" TEXT;

-- CreateTable
CREATE TABLE "Attendance" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "present" BOOLEAN NOT NULL,
    "category" "AgeCategory" NOT NULL,
    "markedById" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Attendance_category_date_idx" ON "Attendance"("category", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Attendance_studentId_date_key" ON "Attendance"("studentId", "date");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Reviews move from a 0–100 scale to 0–10.
UPDATE "PerformanceReview" SET "rating" = ROUND("rating" / 10.0) WHERE "rating" > 10;

-- Marks and reviews now record the author's user id; convert any that stored a Coach row id.
UPDATE "LeaderboardMark" m SET "coachId" = c."userId" FROM "Coach" c WHERE m."coachId" = c."id";
UPDATE "PerformanceReview" r SET "coachId" = c."userId" FROM "Coach" c WHERE r."coachId" = c."id";
