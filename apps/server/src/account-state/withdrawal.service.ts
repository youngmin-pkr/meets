import { Inject, Injectable } from '@nestjs/common';
import { WITHDRAWN_NICKNAME, type WithdrawalPreview } from '@meets/shared';
import { AppointmentsService } from '../appointments/appointments.service';
import { CLOCK, type Clock } from '../common/clock';
import { PartiesService } from '../parties/parties.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProposalStateService } from '../proposals/proposal-state.service';
import { TicketStateService } from '../tickets/ticket-state.service';
import { AccountStateService } from './account-state.service';

/**
 * 계정 탈퇴 (정리문서: 진행 중 약속 정리를 안내한 뒤 탈퇴)
 *
 * 약속·제안·일행은 끝내고, 본인을 알 수 있는 정보와 입력은 지웁니다.
 * 신고·제재 기록, 운영 기록, 채팅, 티켓 중복 확인용 값은 남깁니다.
 * TODO(법률 검토): 남기는 범위와 보관 기간 (정책 값 16·24, 임시 180일). 자동 삭제는 아직 없습니다.
 */
@Injectable()
export class WithdrawalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accountState: AccountStateService,
    private readonly appointments: AppointmentsService,
    private readonly parties: PartiesService,
    private readonly proposals: ProposalStateService,
    private readonly tickets: TicketStateService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  private pendingProposals(userId: string) {
    return { status: { in: ['SENT' as const] }, OR: [{ senderId: userId }, { receiverId: userId }] };
  }

  async preview(userId: string): Promise<WithdrawalPreview> {
    const [appointments, parties, proposals] = await Promise.all([
      this.appointments.countEndable(userId),
      this.parties.activePartyIds(userId),
      this.prisma.proposal.count({ where: this.pendingProposals(userId) }),
    ]);
    return { appointments, parties: parties.length, proposals };
  }

  async withdraw(userId: string) {
    // 일행은 따로 처리됩니다. 먼저 빠져야 중간에 실패해도 다시 시도할 수 있습니다.
    await this.parties.leaveAll(userId);
    const now = this.clock.now();
    await this.prisma.$transaction(async (tx) => {
      // 상태를 먼저 바꿔서 두 번 눌러도 한 번만 처리됩니다.
      await this.accountState.withdraw(tx, userId);

      // 일행이 나를 상대로 동의를 모으는 중인 초안도 함께 취소합니다.
      const pending = await tx.proposal.findMany({
        where: { OR: [this.pendingProposals(userId), { receiverId: userId, status: { in: ['DRAFT'] } }] },
        select: { id: true, status: true },
      });
      for (const p of pending) await this.proposals.transition(tx, p.id, p.status as 'SENT' | 'DRAFT', 'CANCELLED');
      await this.appointments.endForWithdrawal(tx, userId);

      const verifications = await tx.ticketVerification.findMany({ where: { userId }, include: { hashOwner: true } });
      for (const v of verifications) {
        if (!v.hashOwner) {
          await tx.ticketVerification.delete({ where: { id: v.id } }); // 이미지도 함께 지워집니다.
          continue;
        }
        await tx.ticketImage.deleteMany({ where: { verificationId: v.id } });
        // 검수를 기다리던 것은 대기열에서 내립니다.
        if (v.status === 'REVIEW_PENDING' || v.status === 'REVERIFYING') await this.tickets.transition(tx, v.id, v.status, 'FAILED');
      }

      await tx.preference.deleteMany({ where: { userId } });
      await tx.waitRegistration.deleteMany({ where: { userId } });
      await tx.attendancePlan.deleteMany({ where: { userId } });
      await tx.instantPresence.deleteMany({ where: { userId } });
      await tx.shareLink.deleteMany({ where: { creatorId: userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.userFandom.deleteMany({ where: { userId } });
      await tx.userPhoto.deleteMany({ where: { userId } });
      await tx.session.deleteMany({ where: { userId } });
      // 다시 가입할 수 있는지 판단하려고 CI의 해시는 남기고, 생년월일·성별은 지웁니다.
      await tx.identityVerification.updateMany({ where: { userId }, data: { birthDate: null, gender: null } });
      await tx.user.update({
        where: { id: userId },
        data: {
          nickname: WITHDRAWN_NICKNAME,
          nicknameKey: null,
          avatarInitial: WITHDRAWN_NICKNAME.slice(0, 1),
          avatarColor: null,
          fandomPublic: false,
          notificationChoice: null,
          safetyAlertTrusted: false,
          updatedAt: now,
        },
      });
    });
    return { withdrawn: true as const };
  }
}
