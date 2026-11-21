/*
  Warnings:

  - You are about to drop the column `data` on the `Attachment` table. All the data in the column will be lost.
  - You are about to drop the column `avatarData` on the `User` table. All the data in the column will be lost.
  - Made the column `objectKey` on table `Attachment` required. This step will fail if there are existing NULL values in that column.

*/

BEGIN;

-- Delete old attachments stored in PostgreSQL.
DELETE FROM "Attachment"
WHERE "objectKey" IS NULL;

-- Clear old profile picture information.
UPDATE "User"
SET "avatarMime" = NULL
WHERE "avatarKey" IS NULL;

-- AlterTable
ALTER TABLE "Attachment" DROP COLUMN "data",
ALTER COLUMN "objectKey" SET NOT NULL;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "avatarData";

COMMIT;