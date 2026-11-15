-- AlterTable
ALTER TABLE "JobRecord" ADD COLUMN     "notes" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "StageDefinition" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "jobId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StageDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageEvent" (
    "id" SERIAL NOT NULL,
    "jobId" INTEGER NOT NULL,
    "stage" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StageEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StageDefinition_jobId_idx" ON "StageDefinition"("jobId");

-- CreateIndex
CREATE UNIQUE INDEX "StageDefinition_jobId_name_key" ON "StageDefinition"("jobId", "name");

-- CreateIndex
CREATE INDEX "StageEvent_jobId_date_idx" ON "StageEvent"("jobId", "date");

-- AddForeignKey
ALTER TABLE "StageDefinition" ADD CONSTRAINT "StageDefinition_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
