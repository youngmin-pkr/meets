import { Injectable } from '@nestjs/common';
import { canHandleTask, OPS_TASK_LABELS, OPS_TASK_ORDER, type OpsTaskKind, type OpsTodayView } from '@meets/shared';
import type { ReportStatus, TicketStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminPrincipal } from './admin-auth';
import { AuditService } from './audit.service';

/** 처리를 기다리는 신고 상태 (신고 처리 화면의 대기열과 같음) */
const OPEN_REPORT: ReportStatus[] = ['QUEUED', 'IN_REVIEW', 'SUSPENSION_PROPOSED'];
/** 검수를 기다리는 인증 상태 */
const PENDING_TICKET: TicketStatus[] = ['REVIEW_PENDING', 'REVERIFYING'];

/**
 * 운영 콘솔의 '오늘 할 일'
 * - 내 역할이 처리할 수 있는 일감만, 도움 요청 > 청소년 신고 > 일반 신고 > 인증 검수 순서로 보여 줍니다.
 * - 건수와 가장 오래 기다린 시각만 돌려줍니다. 사람 이름이나 내용은 들어 있지 않습니다.
 * - 열람은 기록합니다.
 */
@Injectable()
export class AdminTodayService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async today(admin: AdminPrincipal): Promise<OpsTodayView> {
    const kinds = OPS_TASK_ORDER.filter((k) => canHandleTask(admin.role, k));
    const tasks = await Promise.all(kinds.map((kind) => this.summarize(kind)));
    await this.audit.record({ actorId: admin.id, action: 'TODAY_VIEW', targetType: 'AdminUser', targetId: admin.id });
    return { role: admin.role, tasks };
  }

  private async summarize(kind: OpsTaskKind) {
    const base = { kind, label: OPS_TASK_LABELS[kind] };
    if (kind === 'TICKET') {
      const where = { status: { in: PENDING_TICKET } };
      const [count, oldest] = await Promise.all([
        this.prisma.ticketVerification.count({ where }),
        this.prisma.ticketVerification.findFirst({ where, orderBy: { updatedAt: 'asc' }, select: { updatedAt: true } }),
      ]);
      return { ...base, count, oldestAt: oldest?.updatedAt.toISOString() ?? null };
    }
    const where = { status: { in: OPEN_REPORT }, priority: kind };
    const [count, oldest] = await Promise.all([
      this.prisma.report.count({ where }),
      this.prisma.report.findFirst({ where, orderBy: { createdAt: 'asc' }, select: { createdAt: true } }),
    ]);
    return { ...base, count, oldestAt: oldest?.createdAt.toISOString() ?? null };
  }
}
