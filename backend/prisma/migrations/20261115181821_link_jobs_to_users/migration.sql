-- AlterTable
ALTER TABLE "JobRecord" ADD COLUMN     "userId" INTEGER;

-- CreateIndex
CREATE INDEX "JobRecord_userId_idx" ON "JobRecord"("userId");

-- AddForeignKey
ALTER TABLE "JobRecord" ADD CONSTRAINT "JobRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
