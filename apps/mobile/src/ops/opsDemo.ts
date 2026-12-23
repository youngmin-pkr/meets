/**
 * 서버 없이 동작하는 운영 콘솔용 가짜 서버 (GitHub Pages 데모)
 * - 서버와 같은 권한표(@meets/shared)를 씁니다. 권한이 없으면 서버처럼 거절합니다.
 * - 열람과 처리는 기록에 남깁니다. (기록에는 사유만 있고 이미지나 개인정보는 없습니다)
 */
import {
  ADMIN_PASSWORD_MIN_LENGTH,
  canHandleTask,
  isAllowed,
  OPS_TASK_LABELS,
  OPS_TASK_ORDER,
  TICKET_REVIEW_REASON_LABELS,
  TICKET_REVIEW_REASON_ORDER,
  type AdminAction,
  type AdminFunction,
  type AdminRoleName,
  type OpsTaskKind,
  type OpsTicketImage,
  type OpsTicketReviewItem,
  type OpsTodayView,
  type TicketFailReason,
  type TicketReviewReason,
} from '@meets/shared';
import { ApiError } from '../apiTypes';
import { createDemoAccounts, type DemoAccount } from './opsDemoAccounts';
import { createDemoEvents } from './opsDemoEvents';
import { createDemoPolicies } from './opsDemoPolicies';
import { createDemoReports } from './opsDemoReports';
import type { OpsBackend } from './opsTypes';

/** 데모에서 쓸 수 있는 운영자 계정. 두 명 확인을 해 볼 수 있게 관리자는 둘입니다. */
export const DEMO_OPS_PASSWORD = 'demo-pass';
export const DEMO_OPS_ACCOUNTS: Array<{ loginId: string; role: AdminRoleName; label?: string }> = [
  { loginId: 'reviewer', role: 'REVIEWER' },
  { loginId: 'report', role: 'REPORT_MANAGER' },
  { loginId: 'event', role: 'EVENT_MANAGER' },
  { loginId: 'admin', role: 'ADMIN' },
  { loginId: 'admin2', role: 'ADMIN', label: '관리자 2' },
];

export interface OpsAuditRow {
  actor: string;
  action: string;
  targetId?: string;
  reason?: string;
}

export interface OpsDemoBackend extends OpsBackend {
  /** 기록 (시험·확인용) */
  auditLog(): OpsAuditRow[];
}

/** 이미지 대신 보여 줄 가려진 티켓 그림 (예매번호·이름은 가려져 있음) */
const MOCK_TICKET_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="240"><rect width="360" height="240" fill="#ffffff"/>' +
  '<rect x="20" y="20" width="320" height="40" fill="#1B1A22"/><rect x="20" y="80" width="200" height="16" fill="#E3DED5"/>' +
  '<rect x="20" y="110" width="260" height="16" fill="#E3DED5"/><rect x="20" y="150" width="180" height="26" fill="#000000"/>' +
  '<rect x="20" y="190" width="120" height="16" fill="#E3DED5"/></svg>';

interface DemoTicket extends OpsTicketReviewItem {
  hasImage: boolean;
}

export function createDemoOpsBackend(options: { now?: () => Date } = {}): OpsDemoBackend {
  const now = options.now ?? (() => new Date());
  const hoursAgo = (h: number) => new Date(now().getTime() - h * 3600_000).toISOString();

  let role: AdminRoleName | null = null;
  let actor = '';
  const accounts: DemoAccount[] = DEMO_OPS_ACCOUNTS.map((a) => ({ loginId: a.loginId, role: a.role, password: DEMO_OPS_PASSWORD, active: true, mustChangePassword: false }));
  const current = () => accounts.find((a) => a.loginId === actor);
  const audit: OpsAuditRow[] = [];

  const tickets: DemoTicket[] = [
    ['t1', 'RANDOM', '행사 A 콘서트', 30],
    ['t2', 'DUPLICATE_SUSPECT', '행사 A 콘서트', 20],
    ['t3', 'LOW_CONFIDENCE', '행사 B 팝업스토어', 10],
    ['t4', 'REPORTED', '행사 B 팝업스토어', 4],
  ].map(([id, reason, eventName, ago]) => ({
    id: id as string,
    status: 'REVIEW_PENDING',
    reason: reason as TicketReviewReason,
    reasonLabel: TICKET_REVIEW_REASON_LABELS[reason as TicketReviewReason],
    eventName: eventName as string,
    admissibleDayIds: [],
    hasImage: true,
    held: false,
    createdAt: hoursAgo(ago as number),
  }));

  function need(fn: AdminFunction, action: AdminAction = 'USE'): AdminRoleName {
    if (!role) throw new ApiError('UNAUTHORIZED', '운영자 로그인이 필요해요.');
    if (current()?.mustChangePassword) throw new ApiError('PASSWORD_CHANGE_REQUIRED', '임시 비밀번호를 먼저 바꿔 주세요.');
    if (!isAllowed(role, fn, action)) throw new ApiError('FORBIDDEN', '권한이 없어요.');
    return role;
  }
  const record = (row: Omit<OpsAuditRow, 'actor'>) => audit.push({ actor, ...row });
  const pending = (id: string) => {
    const t = tickets.find((x) => x.id === id);
    if (!t) throw new ApiError('NOT_FOUND', '검수할 인증을 찾을 수 없어요.');
    return t;
  };
  const remove = (id: string) => tickets.splice(tickets.findIndex((x) => x.id === id), 1);
  const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

  const canHandle = (loginId: string) => {
    const a = accounts.find((x) => x.loginId === loginId);
    return !!a && a.active && isAllowed(a.role, 'HANDLE_REPORT', 'USE');
  };
  const reports = createDemoReports({ now, need, record, wait, me: () => actor, canHandle });

  const events = createDemoEvents({ now, need, record, wait, me: () => actor });

  const policies = createDemoPolicies({ now, need, record, wait, me: () => actor });

  const admins = createDemoAccounts({ accounts, need, record, wait, me: () => actor, openReports: reports.openCount });

  return {
    ...admins,
    ...policies,
    ...events,
    ...reports.api,
    async login(loginId, password) {
      await wait();
      const account = accounts.find((a) => a.loginId === loginId);
      // 아이디가 없을 때와 비밀번호가 틀릴 때 같은 안내를 보여 줍니다.
      if (!account || !account.active || password !== account.password) {
        throw new ApiError('ADMIN_LOGIN_FAILED', '아이디 또는 비밀번호가 틀렸어요.');
      }
      role = account.role;
      actor = account.loginId;
      record({ action: 'ADMIN_LOGIN' });
      return { role: account.role, mustChangePassword: account.mustChangePassword };
    },
    async changePassword(currentPassword, newPassword) {
      await wait();
      const account = current();
      if (!role || !account) throw new ApiError('UNAUTHORIZED', '운영자 로그인이 필요해요.');
      if (currentPassword !== account.password) throw new ApiError('PASSWORD_INVALID', '지금 비밀번호가 틀렸어요.');
      if (newPassword.length < ADMIN_PASSWORD_MIN_LENGTH) throw new ApiError('PASSWORD_INVALID', `새 비밀번호는 ${ADMIN_PASSWORD_MIN_LENGTH}자 이상이어야 해요.`);
      if (newPassword === currentPassword) throw new ApiError('PASSWORD_INVALID', '지금과 다른 비밀번호를 정해 주세요.');
      account.password = newPassword;
      account.mustChangePassword = false;
      record({ action: 'ADMIN_PASSWORD_CHANGE' });
    },
    logout() {
      role = null;
    },
    async today(): Promise<OpsTodayView> {
      await wait();
      const r = need('VIEW_TODAY');
      record({ action: 'TODAY_VIEW' });
      const tasks = OPS_TASK_ORDER.filter((k) => canHandleTask(r, k)).map((kind) => {
        if (kind === 'TICKET') {
          const sorted = [...tickets].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return { kind, label: OPS_TASK_LABELS[kind], count: tickets.length, oldestAt: sorted[0]?.createdAt ?? null };
        }
        return { kind, label: OPS_TASK_LABELS[kind], ...reports.summary(kind) };
      });
      return { role: r, tasks };
    },
    async ticketQueue() {
      await wait();
      need('REVIEW_TICKET');
      record({ action: 'TICKET_QUEUE_VIEW' });
      const rank = (reason: string | null) => {
        const i = TICKET_REVIEW_REASON_ORDER.indexOf(reason as TicketReviewReason);
        return i < 0 ? TICKET_REVIEW_REASON_ORDER.length : i;
      };
      return [...tickets].sort((a, b) => rank(a.reason) - rank(b.reason) || a.createdAt.localeCompare(b.createdAt)).map((t) => ({ ...t }));
    },
    async ticketImage(id, reason): Promise<OpsTicketImage> {
      await wait();
      need('VIEW_TICKET_IMAGE');
      const t = pending(id);
      if (!t.hasImage) throw new ApiError('NOT_FOUND', '볼 수 있는 이미지가 없어요.');
      record({ action: 'TICKET_IMAGE_VIEW', targetId: id, reason });
      return { mimeType: 'image/svg+xml', imageBase64: btoa(MOCK_TICKET_SVG) };
    },
    async approveTicket(id) {
      await wait();
      need('REVIEW_TICKET');
      pending(id);
      remove(id); // 승인하면 가린 이미지는 바로 지웁니다.
      record({ action: 'TICKET_APPROVE', targetId: id });
    },
    async rejectTicket(id, reason: TicketFailReason) {
      await wait();
      need('REVIEW_TICKET');
      pending(id);
      remove(id);
      record({ action: 'TICKET_REJECT', targetId: id, reason });
    },
    async holdTicket(id) {
      await wait();
      need('REVIEW_TICKET');
      pending(id).held = true;
      record({ action: 'TICKET_HOLD', targetId: id });
    },
    auditLog: () => audit.map((r) => ({ ...r })),
  };
}
