-- 후보 도착·행사 등록·티켓 검수 결과 알림
ALTER TYPE "NotificationKind" ADD VALUE 'CANDIDATES_ARRIVED';
ALTER TYPE "NotificationKind" ADD VALUE 'EVENT_REGISTERED';
ALTER TYPE "NotificationKind" ADD VALUE 'TICKET_VERIFIED';
ALTER TYPE "NotificationKind" ADD VALUE 'TICKET_FAILED';

ALTER TABLE "Notification" ADD COLUMN "eventId" TEXT;

ALTER TABLE "WaitRegistration" ADD COLUMN "checkedOn" TEXT;
ALTER TABLE "WaitRegistration" ADD COLUMN "notifiedUserIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
