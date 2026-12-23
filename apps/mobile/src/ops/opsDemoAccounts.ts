/** 데모용 운영자 계정 (서버 AdminAccountsService와 같은 규칙) */
import {
  ADMIN_LOGIN_ID_PATTERN,
  ADMIN_PASSWORD_MIN_LENGTH,
  MIN_ACTIVE_ADMINS,
  POLICY_DEFAULTS,
  type AdminAccountsView,
  type AdminAction,
  type AdminFunction,
  type AdminGrantAction,
  type AdminRoleName,
} from '@meets/shared';
import { ApiError } from '../apiTypes';
import type { OpsBackend } from './opsTypes';

export interface DemoAccount {
  loginId: string;
  role: AdminRoleName;
  password: string;
  active: boolean;
  mustChangePassword: boolean;
}

type AccountApi = Pick<OpsBackend, 'adminAccounts' | 'proposeAdminGrant' | 'confirmAdminGrant' | 'declineAdminGrant' | 'deactivateAdmin'>;

interface Pending {
  id: string;
  action: AdminGrantAction;
  loginId: string;
  role: AdminRoleName;
  password?: string;
  reason: string;
  proposedBy: string;
}

const invalid = (message: string) => new ApiError('ADMIN_ACCOUNT_INVALID', message);

export function createDemoAccounts(deps: {
  accounts: DemoAccount[];
  need: (fn: AdminFunction, action?: AdminAction) => unknown;
  record: (row: { action: string; targetId?: string; reason?: string }) => unknown;
  wait: () => Promise<void>;
  me: () => string;
  openReports: (loginId: string) => number;
}): AccountApi {
  const { accounts, need, record, wait, me, openReports } = deps;
  let pending: Pending[] = [];
  let next = 0;
  const find = (loginId: string) => accounts.find((a) => a.loginId === loginId);

  const view = (): AdminAccountsView => ({
    accounts: [...accounts]
      .sort((a, b) => Number(b.active) - Number(a.active))
      .map((a) => ({ id: a.loginId, loginId: a.loginId, role: a.role, active: a.active, mustChangePassword: a.mustChangePassword, isMe: a.loginId === me(), openReports: openReports(a.loginId) })),
    pending: pending.map((p) => ({ approvalId: p.id, action: p.action, loginId: p.loginId, role: p.role, reason: p.reason, proposedByMe: p.proposedBy === me() })),
  });
  const requireReason = (reason: string) => {
    const min = POLICY_DEFAULTS.ADMIN_REASON_MIN_LENGTH;
    const text = reason.trim();
    if ([...text].length < min) throw new ApiError('REASON_REQUIRED', `사유를 ${min}자 이상 적어 주세요.`);
    return text;
  };
  const keepEnoughAdmins = (target: DemoAccount) => {
    if (target.role !== 'ADMIN') return;
    const others = accounts.filter((a) => a !== target && a.role === 'ADMIN' && a.active && !a.mustChangePassword).length;
    if (others < MIN_ACTIVE_ADMINS) throw invalid(`관리자가 ${MIN_ACTIVE_ADMINS}명보다 적어져요. 다른 관리자를 먼저 추가해 주세요.`);
  };
  const check = (p: { action: AdminGrantAction; loginId: string; role: AdminRoleName }) => {
    const target = find(p.loginId);
    if (p.action === 'CREATE') {
      if (target) throw invalid('이미 있는 아이디예요.');
      return;
    }
    if (!target) throw new ApiError('NOT_FOUND', '운영자를 찾을 수 없어요.');
    if (p.loginId === me()) throw invalid('내 계정의 권한은 다른 관리자가 바꿔야 해요.');
    if (p.action === 'REACTIVATE') {
      if (target.active) throw invalid('이미 켜져 있는 계정이에요.');
    } else {
      if (!target.active) throw invalid('꺼진 계정이에요. 먼저 다시 켜 주세요.');
      if (target.role === p.role) throw invalid('지금 역할과 같아요.');
      keepEnoughAdmins(target);
      if (target.role === 'REPORT_MANAGER' && openReports(target.loginId) > 0) {
        throw invalid('처리 중인 신고가 있는 신고 담당은 역할을 바꿀 수 없어요. 신고를 먼저 끝내 주세요.');
      }
    }
  };
  const load = (approvalId: string) => {
    const p = pending.find((x) => x.id === approvalId);
    if (!p) throw new ApiError('APPROVAL_INVALID', '이미 처리된 제안이에요.');
    return p;
  };
  const drop = (id: string) => {
    pending = pending.filter((x) => x.id !== id);
  };

  return {
    async adminAccounts() {
      await wait();
      need('MANAGE_ADMINS', 'PROPOSE');
      record({ action: 'ADMIN_ACCOUNT_VIEW' });
      return view();
    },
    async proposeAdminGrant(input) {
      await wait();
      need('MANAGE_ADMINS', 'PROPOSE');
      const reason = requireReason(input.reason);
      const { action, loginId, password } = input;
      if (!ADMIN_LOGIN_ID_PATTERN.test(loginId)) throw invalid('아이디는 영문·숫자 3~40자로 정해 주세요.');
      if (action === 'CREATE' && (password ?? '').length < ADMIN_PASSWORD_MIN_LENGTH) {
        throw new ApiError('PASSWORD_INVALID', `임시 비밀번호는 ${ADMIN_PASSWORD_MIN_LENGTH}자 이상이어야 해요.`);
      }
      const role = action === 'REACTIVATE' ? find(loginId)?.role : input.role;
      if (!role && action !== 'REACTIVATE') throw invalid('역할을 골라 주세요.');
      check({ action, loginId, role: role! });
      if (pending.some((p) => p.loginId === loginId)) throw new ApiError('APPROVAL_INVALID', '이 계정에는 이미 확정을 기다리는 제안이 있어요.');
      pending.push({ id: `ag-${++next}`, action, loginId, role: role!, password, reason, proposedBy: me() });
      record({ action: 'ADMIN_GRANT_PROPOSE', targetId: loginId, reason });
      return view();
    },
    async confirmAdminGrant(approvalId) {
      await wait();
      need('MANAGE_ADMINS', 'CONFIRM');
      const p = load(approvalId);
      if (p.proposedBy === me()) throw new ApiError('APPROVAL_INVALID', '제안한 사람이 직접 확정할 수 없어요.');
      const proposer = find(p.proposedBy);
      if (!proposer?.active || proposer.role !== 'ADMIN') throw new ApiError('APPROVAL_INVALID', '제안한 사람이 지금은 관리자가 아니에요. 되돌려 주세요.');
      check(p);
      if (p.action === 'CREATE') accounts.push({ loginId: p.loginId, role: p.role, password: p.password!, active: true, mustChangePassword: true });
      else if (p.action === 'ROLE') find(p.loginId)!.role = p.role;
      else find(p.loginId)!.active = true;
      drop(p.id);
      record({ action: 'ADMIN_GRANT_CONFIRM', targetId: p.loginId, reason: p.reason });
      return view();
    },
    async declineAdminGrant(approvalId, reason) {
      await wait();
      need('MANAGE_ADMINS', 'CONFIRM');
      const text = requireReason(reason);
      const p = load(approvalId);
      drop(p.id);
      record({ action: 'ADMIN_GRANT_DECLINE', targetId: p.loginId, reason: text });
      return view();
    },
    async deactivateAdmin(id, reason) {
      await wait();
      need('MANAGE_ADMINS', 'PROPOSE');
      const text = requireReason(reason);
      const target = find(id);
      if (!target) throw new ApiError('NOT_FOUND', '운영자를 찾을 수 없어요.');
      if (id === me()) throw invalid('내 계정은 내가 끌 수 없어요.');
      if (!target.active) throw invalid('이미 꺼진 계정이에요.');
      keepEnoughAdmins(target);
      target.active = false;
      pending = pending.filter((p) => p.loginId !== id);
      record({ action: 'ADMIN_DEACTIVATE', targetId: id, reason: text });
      return view();
    },
  };
}
