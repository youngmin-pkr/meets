import { Inject, Injectable } from '@nestjs/common';
import { chatClosesAt, seoulDateTime, type AppointmentStatus } from '@meets/shared';
import { CLOCK, type Clock } from '../common/clock';
import { PolicyService } from '../policy/policy.service';
import { PrismaService } from '../prisma/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 보관 기간이 지난 대화 지우기 (정리문서 정책 값 24). 지운 대화는 되살릴 수 없습니다.
 * - 닫힌 채팅: 닫히고 보관 기간이 지나면 모두
 * - 계속 열려 있는 채팅: 보관 기간이 지난 메시지만
 * - 신고가 처리 중이거나, 처리가 끝난 지 보관 기간이 안 된 약속의 대화는 지우지 않음
 * TODO(법률 검토): 보관 기간(임시 180일)
 */
@Injectable()
export class ChatRetentionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: PolicyService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** 지운 메시지 수를 돌려줍니다. (내용은 어디에도 남기지 않음) */
  async run(): Promise<number> {
    const p = await this.policy.getNumbers(['CHAT_RETENTION_DAYS', 'CHAT_CLOSE_HOURS_AFTER_END']);
    const now = this.clock.now();
    const cutoff = new Date(now.getTime() - p.CHAT_RETENTION_DAYS * DAY_MS);
    const rows = await this.prisma.chatMessage.findMany({ where: { createdAt: { lt: cutoff } }, select: { appointmentId: true }, distinct: ['appointmentId'] });
    let deleted = 0;
    for (const { appointmentId } of rows) {
      // 신고 때문에 남겨야 하는 대화
      const held = await this.prisma.report.count({
        where: { appointmentId, OR: [{ status: { not: { equals: 'CLOSED' } } }, { resolvedAt: { gt: cutoff } }] },
      });
      if (held > 0) continue;
      const a = await this.prisma.appointment.findUniqueOrThrow({ where: { id: appointmentId } });
      const closesAt = chatClosesAt(
        { status: a.status as AppointmentStatus, endsAt: seoulDateTime(a.date, a.endTime), endedAt: a.endedAt, extended: a.chatExtended, endedBySafety: a.endReason === 'SAFETY' },
        { closeHoursAfterEnd: p.CHAT_CLOSE_HOURS_AFTER_END },
      );
      const closed = closesAt !== null && closesAt <= now;
      // 닫힌 지 얼마 안 된 채팅은 오래된 메시지가 있어도 통째로 남깁니다.
      if (closed && closesAt > cutoff) continue;
      const done = await this.prisma.chatMessage.deleteMany({ where: closed ? { appointmentId } : { appointmentId, createdAt: { lt: cutoff } } });
      deleted += done.count;
    }
    return deleted;
  }
}
