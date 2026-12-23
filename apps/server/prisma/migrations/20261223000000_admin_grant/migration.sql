-- AlterEnum
ALTER TYPE "ApprovalKind" ADD VALUE 'ADMIN_GRANT';

-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "AdminApproval" ADD COLUMN     "payload" JSONB;
