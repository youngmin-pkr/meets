import { Inject, Injectable } from '@nestjs/common';
import {
  ADMIN_LOGIN_ID_PATTERN,
  ADMIN_PASSWORD_MIN_LENGTH,
  MIN_ACTIVE_ADMINS,
  type AdminAccountsView,
  type AdminGrantAction,
  type AdminGrantInput,
  type AdminRoleName,
  type ReportStatus,
} from '@meets/shared';
import { AppError } from '../common/app-error';
import { CLOCK, type Clock } from '../common/clock';
import type { Prisma } from '../generated/prisma/client';
import { PolicyService } from '../policy/policy.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminPrincipal } from './admin-auth';
import { APPROVAL } from './approval-status';
import { AuditService } from './audit.service';
import { hashPassword, verifyPassword } from './password';

interface GrantPayload {
  action: AdminGrantAction;
  role: AdminRoleName;
  /** 새 계정만. 확정·되돌림 뒤에는 지웁니다. */
  passwordHash?: string;
}

/** 담당자가 아직 끝내지 않은 신고 (정지 제안은 되돌리면 다시 '처리 중'이 됨) */
const HELD: ReportStatus[] = ['IN_REVIEW', 'SUSPENSION_PROPOSED'];

const invalid = (message: string) => new AppError('ADMIN_ACCOUNT_INVALID', message);

/** 운영자 계정 관리 (관리자). targetId는 대상의 로그인 아이디입니다. */
@Injectable()
export class AdminAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: PolicyService,
    private readonly audit: AuditService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async view(adminId: string): Promise<AdminAccountsView> {
    await this.audit.record({ actorId: adminId, action: 'ADMIN_ACCOUNT_VIEW', targetType: 'AdminUser' });
    return this.load(adminId);
  }

  private async load(adminId: string): Promise<AdminAccountsView> {
    const [users, approvals, open] = await Promise.all([
      this.prisma.adminUser.findMany({ orderBy: [{ active: 'desc' }, { createdAt: 'asc' }] }),
      this.prisma.adminApproval.findMany({ where: { kind: 'ADMIN_GRANT', status: APPROVAL.PENDING }, orderBy: { createdAt: 'asc' } }),
      this.prisma.report.groupBy({ by: ['assigneeId'], where: { status: { in: HELD } }, _count: true }),
    ]);
    const openBy = new Map(open.map((o) => [o.assigneeId, o._count]));
    return {
      accounts: users.map((u) => ({
        id: u.id,
        loginId: u.loginId,
        role: u.role,
        active: u.active,
        mustChangePassword: u.mustChangePassword,
        isMe: u.id === adminId,
        openReports: openBy.get(u.id) ?? 0,
      })),
      pending: approvals.map((a) => {
        const p = a.payload as unknown as GrantPayload;
        return { approvalId: a.id, action: p.action, loginId: a.targetId, role: p.role, reason: a.reason, proposedByMe: a.proposedById === adminId };
      }),
    };
  }

  private async requireReason(reason: string) {
    const min = await this.policy.getNumber('ADMIN_REASON_MIN_LENGTH');
    const text = reason.trim();
    if ([...text].length < min) throw new AppError('REASON_REQUIRED', `사유를 ${min}자 이상 적어 주세요.`, { min });
    return text;
  }

  /** 계정을 바꾸는 작업은 한 번에 하나씩 합니다. (동시에 처리해 관리자가 모자라지는 것을 막음) */
  private locked<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('admin-accounts'))`;
      return work(tx);
    });
  }

  /** 관리자를 끄거나 다른 역할로 바꿔도 쓸 수 있는 관리자가 남는지 */
  private async keepEnoughAdmins(tx: Prisma.TransactionClient, target: { id: string; role: string }) {
    if (target.role !== 'ADMIN') return;
    const others = await tx.adminUser.count({ where: { role: 'ADMIN', active: true, mustChangePassword: false, id: { not: target.id } } });
    if (others < MIN_ACTIVE_ADMINS) throw invalid(`관리자가 ${MIN_ACTIVE_ADMINS}명보다 적어져요. 다른 관리자를 먼저 추가해 주세요.`);
  }

  /** 지금 상태에서 이 일을 할 수 있는지. 제안할 때와 확정할 때 모두 검사합니다. */
  private async check(tx: Prisma.TransactionClient, adminId: string, loginId: string, p: GrantPayload) {
    const target = await tx.adminUser.findUnique({ where: { loginId } });
    if (p.action === 'CREATE') {
      if (target) throw invalid('이미 있는 아이디예요.');
      return null;
    }
    if (!target) throw new AppError('NOT_FOUND', '운영자를 찾을 수 없어요.');
    if (target.id === adminId) throw invalid('내 계정의 권한은 다른 관리자가 바꿔야 해요.');
    if (p.action === 'REACTIVATE') {
      if (target.active) throw invalid('이미 켜져 있는 계정이에요.');
    } else {
      if (!target.active) throw invalid('꺼진 계정이에요. 먼저 다시 켜 주세요.');
      if (target.role === p.role) throw invalid('지금 역할과 같아요.');
      await this.keepEnoughAdmins(tx, target);
      // 신고를 든 채 역할이 바뀌면 대화를 못 보는데 넘겨받을 수도 없는 신고가 생길 수 있어서 막습니다.
      if (target.role === 'REPORT_MANAGER' && (await tx.report.count({ where: { assigneeId: target.id, status: { in: HELD } } })) > 0) {
        throw invalid('처리 중인 신고가 있는 신고 담당은 역할을 바꿀 수 없어요. 신고를 먼저 끝내 주세요.');
      }
    }
    return target;
  }

  async propose(adminId: string, input: AdminGrantInput) {
    const reason = await this.requireReason(input.reason);
    const { action, loginId } = input;
    if (!ADMIN_LOGIN_ID_PATTERN.test(loginId)) throw invalid('아이디는 영문·숫자 3~40자로 정해 주세요.');
    let passwordHash: string | undefined;
    if (action === 'CREATE') {
      if ((input.password ?? '').length < ADMIN_PASSWORD_MIN_LENGTH) {
        throw new AppError('PASSWORD_INVALID', `임시 비밀번호는 ${ADMIN_PASSWORD_MIN_LENGTH}자 이상이어야 해요.`);
      }
      passwordHash = await hashPassword(input.password!);
    }
    await this.locked(async (tx) => {
      let role = input.role;
      if (action === 'REACTIVATE') role = (await tx.adminUser.findUnique({ where: { loginId } }))?.role;
      if (!role && action !== 'REACTIVATE') throw invalid('역할을 골라 주세요.');
      const payload: GrantPayload = { action, role: role!, ...(passwordHash ? { passwordHash } : {}) };
      await this.check(tx, adminId, loginId, payload);
      const exists = await tx.adminApproval.findFirst({ where: { kind: 'ADMIN_GRANT', targetId: loginId, status: APPROVAL.PENDING } });
      if (exists) throw new AppError('APPROVAL_INVALID', '이 계정에는 이미 확정을 기다리는 제안이 있어요.');
      await tx.adminApproval.create({
        data: { kind: 'ADMIN_GRANT', targetId: loginId, reason, proposedById: adminId, payload: payload as unknown as Prisma.InputJsonValue },
      });
      await this.audit.record(
        { actorId: adminId, action: 'ADMIN_GRANT_PROPOSE', targetType: 'AdminUser', targetId: loginId, reason: `${action} ${role}: ${reason}` },
        tx,
      );
    });
    return this.load(adminId);
  }

  private async pendingGrant(tx: Prisma.TransactionClient, approvalId: string) {
    const a = await tx.adminApproval.findUnique({ where: { id: approvalId } });
    if (!a || a.kind !== 'ADMIN_GRANT') throw new AppError('NOT_FOUND', '제안을 찾을 수 없어요.');
    if (a.status !== APPROVAL.PENDING) throw new AppError('APPROVAL_INVALID', '이미 처리된 제안이에요.');
    return { approval: a, payload: a.payload as unknown as GrantPayload };
  }

  /** 제안을 끝내면서 비밀번호 해시를 지웁니다. */
  private async close(tx: Prisma.TransactionClient, approvalId: string, p: GrantPayload, outcome: 'CONFIRMED' | 'REJECTED', adminId: string) {
    await tx.adminApproval.update({
      where: { id: approvalId },
      data: { status: APPROVAL[outcome], confirmedById: adminId, decidedAt: this.clock.now(), payload: { action: p.action, role: p.role } },
    });
  }

  async confirm(adminId: string, approvalId: string) {
    await this.locked(async (tx) => {
      const { approval, payload } = await this.pendingGrant(tx, approvalId);
      if (approval.proposedById === adminId) throw new AppError('APPROVAL_INVALID', '제안한 사람이 직접 확정할 수 없어요.');
      const proposer = await tx.adminUser.findUnique({ where: { id: approval.proposedById } });
      if (!proposer?.active || proposer.role !== 'ADMIN') {
        throw new AppError('APPROVAL_INVALID', '제안한 사람이 지금은 관리자가 아니에요. 되돌려 주세요.');
      }
      const loginId = approval.targetId;
      const target = await this.check(tx, adminId, loginId, payload);
      if (payload.action === 'CREATE') {
        await tx.adminUser.create({ data: { loginId, role: payload.role, passwordHash: payload.passwordHash!, mustChangePassword: true } });
      } else {
        await tx.adminSession.deleteMany({ where: { adminId: target!.id } });
        await tx.adminUser.update({ where: { id: target!.id }, data: payload.action === 'ROLE' ? { role: payload.role } : { active: true } });
      }
      await this.close(tx, approvalId, payload, 'CONFIRMED', adminId);
      await this.audit.record(
        { actorId: adminId, action: 'ADMIN_GRANT_CONFIRM', targetType: 'AdminUser', targetId: loginId, reason: `${payload.action} ${payload.role}: ${approval.reason}` },
        tx,
      );
    });
    return this.load(adminId);
  }

  async decline(adminId: string, approvalId: string, reason: string) {
    const text = await this.requireReason(reason);
    await this.locked(async (tx) => {
      const { approval, payload } = await this.pendingGrant(tx, approvalId);
      await this.close(tx, approvalId, payload, 'REJECTED', adminId);
      await this.audit.record({ actorId: adminId, action: 'ADMIN_GRANT_DECLINE', targetType: 'AdminUser', targetId: approval.targetId, reason: text }, tx);
    });
    return this.load(adminId);
  }

  /** 권한 거두기: 관리자 한 명이 바로. 로그인도 즉시 풀립니다. */
  async deactivate(adminId: string, targetId: string, reason: string) {
    const text = await this.requireReason(reason);
    await this.locked(async (tx) => {
      const target = await tx.adminUser.findUnique({ where: { id: targetId } });
      if (!target) throw new AppError('NOT_FOUND', '운영자를 찾을 수 없어요.');
      if (target.id === adminId) throw invalid('내 계정은 내가 끌 수 없어요.');
      if (!target.active) throw invalid('이미 꺼진 계정이에요.');
      await this.keepEnoughAdmins(tx, target);
      await tx.adminUser.update({ where: { id: targetId }, data: { active: false } });
      await tx.adminSession.deleteMany({ where: { adminId: targetId } });
      const pending = await tx.adminApproval.findMany({ where: { kind: 'ADMIN_GRANT', targetId: target.loginId, status: APPROVAL.PENDING } });
      for (const a of pending) await this.close(tx, a.id, a.payload as unknown as GrantPayload, 'REJECTED', adminId);
      await this.audit.record({ actorId: adminId, action: 'ADMIN_DEACTIVATE', targetType: 'AdminUser', targetId: target.loginId, reason: text }, tx);
    });
    return this.load(adminId);
  }

  /** 내 비밀번호 바꾸기. 다른 곳의 로그인은 풀립니다. */
  async changePassword(admin: AdminPrincipal, currentPassword: string, newPassword: string) {
    const user = await this.prisma.adminUser.findUniqueOrThrow({ where: { id: admin.id } });
    if (!(await verifyPassword(currentPassword, user.passwordHash))) throw new AppError('PASSWORD_INVALID', '지금 비밀번호가 틀렸어요.');
    if (newPassword.length < ADMIN_PASSWORD_MIN_LENGTH) throw new AppError('PASSWORD_INVALID', `새 비밀번호는 ${ADMIN_PASSWORD_MIN_LENGTH}자 이상이어야 해요.`);
    if (newPassword === currentPassword) throw new AppError('PASSWORD_INVALID', '지금과 다른 비밀번호를 정해 주세요.');
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.adminUser.update({ where: { id: admin.id }, data: { passwordHash, mustChangePassword: false } });
      await tx.adminSession.deleteMany({ where: { adminId: admin.id, id: { not: admin.sessionId } } });
      await this.audit.record({ actorId: admin.id, action: 'ADMIN_PASSWORD_CHANGE', targetType: 'AdminUser', targetId: user.loginId }, tx);
    });
  }
}
