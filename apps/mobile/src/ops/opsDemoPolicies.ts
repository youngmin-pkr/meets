/** 데모용 정책 값 변경 (서버 AdminPolicyService와 같은 규칙) */
import {
  checkPolicyValue,
  isPolicyKey,
  POLICY_DEFAULTS,
  POLICY_KEYS,
  type AdminAction,
  type AdminFunction,
  type AdminPolicyChange,
  type AdminPolicyView,
  type PolicyKey,
} from '@meets/shared';
import { ApiError } from '../apiTypes';
import type { OpsBackend } from './opsTypes';

type PolicyApi = Pick<OpsBackend, 'policies' | 'proposePolicy' | 'confirmPolicy' | 'declinePolicy'>;

export function createDemoPolicies(deps: {
  now: () => Date;
  need: (fn: AdminFunction, action?: AdminAction) => unknown;
  record: (row: { action: string; targetId?: string; reason?: string }) => unknown;
  wait: () => Promise<void>;
  me: () => string;
}): PolicyApi {
  const { now, need, record, wait, me } = deps;
  const values: Record<PolicyKey, number> = { ...POLICY_DEFAULTS };
  let pending: Array<{ id: string; key: PolicyKey; newValue: number; reason: string; proposedBy: string }> = [];
  const history: AdminPolicyChange[] = [];
  let next = 0;

  const view = (): AdminPolicyView => ({
    items: POLICY_KEYS.map((key) => {
      const p = pending.find((x) => x.key === key);
      return { key, value: values[key], pending: p ? { approvalId: p.id, newValue: p.newValue, reason: p.reason, proposedByMe: p.proposedBy === me() } : null };
    }),
    history: history.map((h) => ({ ...h })),
  });
  const requireReason = (reason: string) => {
    const min = values.ADMIN_REASON_MIN_LENGTH;
    const text = reason.trim();
    if ([...text].length < min) throw new ApiError('REASON_REQUIRED', `사유를 ${min}자 이상 적어 주세요.`);
    return text;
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
    async policies() {
      await wait();
      need('CHANGE_POLICY', 'PROPOSE');
      record({ action: 'POLICY_VIEW' });
      return view();
    },
    async proposePolicy(key, value, reason) {
      await wait();
      need('CHANGE_POLICY', 'PROPOSE');
      const text = requireReason(reason);
      if (!isPolicyKey(key)) throw new ApiError('NOT_FOUND', '없는 정책 값이에요.');
      const problem = checkPolicyValue(key, value, values[key]);
      if (problem) throw new ApiError('POLICY_VALUE_INVALID', problem);
      if (pending.some((x) => x.key === key)) throw new ApiError('APPROVAL_INVALID', '이미 확정을 기다리는 제안이 있어요.');
      pending.push({ id: `pc-${++next}`, key, newValue: value, reason: text, proposedBy: me() });
      record({ action: 'POLICY_CHANGE_PROPOSE', targetId: key, reason: text });
      return view();
    },
    async confirmPolicy(approvalId) {
      await wait();
      need('CHANGE_POLICY', 'CONFIRM');
      const p = load(approvalId);
      if (p.proposedBy === me()) throw new ApiError('APPROVAL_INVALID', '제안한 사람이 직접 확정할 수 없어요.');
      history.unshift({ key: p.key, oldValue: values[p.key], newValue: p.newValue, reason: p.reason, decidedAt: now().toISOString() });
      values[p.key] = p.newValue;
      drop(p.id);
      record({ action: 'POLICY_CHANGE_CONFIRM', targetId: p.key, reason: p.reason });
      return view();
    },
    async declinePolicy(approvalId, reason) {
      await wait();
      need('CHANGE_POLICY', 'CONFIRM');
      const text = requireReason(reason);
      const p = load(approvalId);
      drop(p.id);
      record({ action: 'POLICY_CHANGE_DECLINE', targetId: p.key, reason: text });
      return view();
    },
  };
}
