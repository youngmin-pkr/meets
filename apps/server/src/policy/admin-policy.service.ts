import { Inject, Injectable } from '@nestjs/common';
import { checkPolicyValue, isPolicyKey, POLICY_KEYS, type AdminPolicyView, type PolicyKey } from '@meets/shared';
import { APPROVAL } from '../admin/approval-status';
import { AuditService } from '../admin/audit.service';
import { AppError } from '../common/app-error';
import { CLOCK, type Clock } from '../common/clock';
import { PrismaService } from '../prisma/prisma.service';
import { PolicyService } from './policy.service';

/**
 * 정책 값 변경 (관리자, 두 명 확인)
 * 제안 → 다른 관리자가 확정하면 그때부터 적용. 확정하지 않고 되돌릴 수도 있습니다.
 */
@Injectable()
export class AdminPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: PolicyService,
    private readonly audit: AuditService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async view(adminId: string): Promise<AdminPolicyView> {
    await this.audit.record({ actorId: adminId, action: 'POLICY_VIEW', targetType: 'PolicyValue' });
    return this.load(adminId);
  }

  private async load(adminId: string): Promise<AdminPolicyView> {
    const values = await this.policy.getNumbers([...POLICY_KEYS]);
    const approvals = await this.prisma.adminApproval.findMany({
      where: { kind: 'POLICY_CHANGE', status: { in: [APPROVAL.PENDING, APPROVAL.CONFIRMED] } },
      orderBy: { decidedAt: 'desc' },
    });
    const pending = new Map(approvals.filter((a) => a.status === APPROVAL.PENDING).map((a) => [a.targetId, a]));
    return {
      items: POLICY_KEYS.map((key) => {
        const p = pending.get(key);
        return {
          key,
          value: values[key],
          pending: p ? { approvalId: p.id, newValue: p.newValue!, reason: p.reason, proposedByMe: p.proposedById === adminId } : null,
        };
      }),
      history: approvals
        .filter((a) => a.status === APPROVAL.CONFIRMED)
        .map((a) => ({ key: a.targetId as PolicyKey, oldValue: a.oldValue!, newValue: a.newValue!, reason: a.reason, decidedAt: a.decidedAt!.toISOString() })),
    };
  }

  private async requireReason(reason: string) {
    const min = await this.policy.getNumber('ADMIN_REASON_MIN_LENGTH');
    const text = reason.trim();
    if ([...text].length < min) throw new AppError('REASON_REQUIRED', `사유를 ${min}자 이상 적어 주세요.`, { min });
    return text;
  }

  async propose(adminId: string, key: string, value: number, reason: string) {
    const text = await this.requireReason(reason);
    if (!isPolicyKey(key)) throw new AppError('NOT_FOUND', '없는 정책 값이에요.');
    const current = await this.policy.getNumber(key);
    const problem = checkPolicyValue(key, value, current);
    if (problem) throw new AppError('POLICY_VALUE_INVALID', problem);
    await this.prisma.$transaction(async (tx) => {
      // 같은 값에 대한 제안이 동시에 두 개 생기지 않게 잠급니다.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
      const exists = await tx.adminApproval.findFirst({ where: { kind: 'POLICY_CHANGE', targetId: key, status: APPROVAL.PENDING } });
      if (exists) throw new AppError('APPROVAL_INVALID', '이미 확정을 기다리는 제안이 있어요.');
      await tx.adminApproval.create({
        data: { kind: 'POLICY_CHANGE', targetId: key, oldValue: current, newValue: value, reason: text, proposedById: adminId },
      });
      await this.audit.record(
        { actorId: adminId, action: 'POLICY_CHANGE_PROPOSE', targetType: 'PolicyValue', targetId: key, reason: `${current} → ${value}: ${text}` },
        tx,
      );
    });
    return this.load(adminId);
  }

  private async pendingChange(approvalId: string) {
    const approval = await this.prisma.adminApproval.findUnique({ where: { id: approvalId } });
    if (!approval || approval.kind !== 'POLICY_CHANGE') throw new AppError('NOT_FOUND', '변경 제안을 찾을 수 없어요.');
    if (approval.status !== APPROVAL.PENDING) throw new AppError('APPROVAL_INVALID', '이미 처리된 제안이에요.');
    return approval;
  }

  async confirm(adminId: string, approvalId: string) {
    const a = await this.pendingChange(approvalId);
    if (a.proposedById === adminId) throw new AppError('APPROVAL_INVALID', '제안한 사람이 직접 확정할 수 없어요.');
    const key = a.targetId as PolicyKey;
    const problem = checkPolicyValue(key, a.newValue!, await this.policy.getNumber(key));
    if (problem) throw new AppError('POLICY_VALUE_INVALID', problem);
    await this.prisma.$transaction(async (tx) => {
      const done = await tx.adminApproval.updateMany({
        where: { id: approvalId, status: APPROVAL.PENDING },
        data: { status: APPROVAL.CONFIRMED, confirmedById: adminId, decidedAt: this.clock.now() },
      });
      if (done.count !== 1) throw new AppError('APPROVAL_INVALID', '이미 처리된 제안이에요.');
      await tx.policyValue.create({ data: { key, value: a.newValue!, effectiveFrom: this.clock.now() } });
      await this.audit.record(
        { actorId: adminId, action: 'POLICY_CHANGE_CONFIRM', targetType: 'PolicyValue', targetId: key, reason: `${a.oldValue} → ${a.newValue}: ${a.reason}` },
        tx,
      );
    });
    return this.load(adminId);
  }

  async decline(adminId: string, approvalId: string, reason: string) {
    const text = await this.requireReason(reason);
    const a = await this.pendingChange(approvalId);
    await this.prisma.$transaction(async (tx) => {
      const done = await tx.adminApproval.updateMany({
        where: { id: approvalId, status: APPROVAL.PENDING },
        data: { status: APPROVAL.REJECTED, confirmedById: adminId, decidedAt: this.clock.now() },
      });
      if (done.count !== 1) throw new AppError('APPROVAL_INVALID', '이미 처리된 제안이에요.');
      await this.audit.record({ actorId: adminId, action: 'POLICY_CHANGE_DECLINE', targetType: 'PolicyValue', targetId: a.targetId, reason: text }, tx);
    });
    return this.load(adminId);
  }
}
