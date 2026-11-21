-- AlterTable
ALTER TABLE "Attachment" ADD COLUMN     "objectKey" TEXT,
ALTER COLUMN "data" DROP NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarKey" TEXT;
