import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error';
import { CLOCK, type Clock } from '../common/clock';
import { MatchingService } from '../matching/matching.service';
import { PolicyService } from '../policy/policy.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

const OPEN_EVENT = { status: { in: ['REGISTERED' as const, 'CHANGED' as const] } };

/**
 * 하루 한 번 모아서 보내는 알림 (정리문서 8장): 후보 도착, 제보한 행사 등록 안내
 * 서버가 1분마다 부르고, 정책 값의 시각(한국 시간)에만 일합니다.
 */
@Injectable()
export class DailyAlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: PolicyService,
    private readonly matching: MatchingService,
    private readonly notifications: NotificationsService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async run() {
    const seoul = new Date(this.clock.now().getTime() + 9 * 60 * 60 * 1000);
    if (seoul.getUTCHours() !== (await this.policy.getNumber('WAIT_ALERT_HOUR'))) return;
    await this.candidatesArrived(seoul.toISOString().slice(0, 10));
    await this.eventsRegistered();
  }

  /** 알림을 신청한 사람에게, 아직 알려 주지 않은 후보가 생겼으면 알립니다. (신청한 종료일까지) */
  private async candidatesArrived(today: string) {
    const due = { endsOn: { gte: today }, OR: [{ checkedOn: null }, { checkedOn: { not: today } }] };
    const rows = await this.prisma.waitRegistration.findMany({
      where: { ...due, user: { status: { equals: 'ACTIVE' } }, event: OPEN_EVENT },
      include: { event: { select: { name: true } } },
    });
    for (const w of rows) {
      // 먼저 '오늘 확인함'을 적어서 두 번 보내지 않습니다.
      const claimed = await this.prisma.waitRegistration.updateMany({ where: { ...due, id: w.id }, data: { checkedOn: today } });
      if (claimed.count !== 1) continue;
      const { includeImmersionPlus } = w.conditions as { includeImmersionPlus?: boolean };
      let ids: string[];
      try {
        const found = await this.matching.candidates(w.userId, w.eventId, { immersionPlus: !!includeImmersionPlus });
        ids = found.candidates.map((c) => c.userId);
      } catch (error) {
        if (error instanceof AppError) continue; // 입력을 지우는 등 지금은 후보를 볼 수 없음
        throw error;
      }
      const fresh = ids.filter((id) => !w.notifiedUserIds.includes(id));
      if (fresh.length === 0) continue;
      await this.prisma.$transaction(async (tx) => {
        await this.notifications.notify(tx, w.userId, 'CANDIDATES_ARRIVED', { eventName: w.event.name, count: fresh.length }, { eventId: w.eventId });
        await tx.waitRegistration.update({
          where: { id: w.id },
          data: { notifiedUserIds: [...w.notifiedUserIds, ...fresh], notifiedAt: this.clock.now() },
        });
      });
    }
  }

  /** 제보한 행사가 등록되면 제보자에게 알립니다. 여러 개면 하나로 묶습니다. */
  private async eventsRegistered() {
    const rows = await this.prisma.eventReport.findMany({
      where: { notifiedAt: null, reporter: { status: { equals: 'ACTIVE' } }, event: OPEN_EVENT },
      include: { event: { select: { name: true } } },
      orderBy: { createdAt: 'asc' },
    });
    for (const reporterId of new Set(rows.map((r) => r.reporterId))) {
      const mine = rows.filter((r) => r.reporterId === reporterId);
      await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.eventReport.updateMany({
          where: { id: { in: mine.map((r) => r.id) }, notifiedAt: null },
          data: { notifiedAt: this.clock.now() },
        });
        if (claimed.count === 0) return;
        await this.notifications.notify(tx, reporterId, 'EVENT_REGISTERED', { eventName: mine[0].event.name, count: mine.length }, { eventId: mine[0].eventId });
      });
    }
  }
}
