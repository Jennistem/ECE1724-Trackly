-- CreateTable
CREATE TABLE "JobRecord" (
    "id" SERIAL NOT NULL,
    "company" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "location" TEXT,
    "industry" TEXT,
    "category" TEXT,
    "salary" TEXT,
    "deadline" DATE,
    "applicationUrl" TEXT,
    "description" TEXT,
    "stage" TEXT NOT NULL DEFAULT 'Planned',

    CONSTRAINT "JobRecord_pkey" PRIMARY KEY ("id")
);
