/**
 * 데모 운영 콘솔의 신고 처리 (서버 AdminReportsService와 같은 규칙)
 * - 권한표, 신고 상태 전이 표, 정책 값은 @meets/shared의 것을 씁니다.
 * - 신고와 사람은 모두 지어낸 예시입니다. 실제 정지·알림은 일어나지 않고 신고 상태만 바뀝니다.
 */
import {
  POLICY_DEFAULTS,
  REPORT_CATEGORY_LABELS,
  REPORT_PRIORITY_ORDER,
  REPORT_RESOLVE_ACTIONS,
  reportTransition,
  type AdminAction,
  type AdminFunction,
  type AdminReportDetail,
  type AdminReportQueueItem,
  type AdminRoleName,
  type ReportCategoryAll,
  type ReportOutcome,
  type ReportPriority,
  type ReportStatus,
} from '@meets/shared';
import { ApiError } from '../apiTypes';
import type { OpsBackend } from './opsTypes';

type ReportApi = Pick<
  OpsBackend,
  'reportQueue' | 'reportDetail' | 'claimReport' | 'takeoverReport' | 'reportChat' | 'resolveReport' | 'proposeSuspension' | 'confirmSuspension' | 'declineSuspension'
>;

interface Deps {
  now: () => Date;
  need: (fn: AdminFunction, action?: AdminAction) => AdminRoleName;
  record: (row: { action: string; targetId?: string; reason?: string }) => void;
  wait: () => Promise<void>;
  me: () => string;
  /** 그 계정이 지금 신고를 처리할 수 있는지 */
  canHandle: (loginId: string) => boolean;
}

interface DemoReport {
  id: string;
  status: ReportStatus;
  priority: ReportPriority;
  category: ReportCategoryAll;
  eventName: string;
  createdAt: string;
  assignee: string | null;
  detail: string | null;
  appointment: AdminReportDetail['appointment'];
  reporter: AdminReportDetail['reporter'];
  target: AdminReportDetail['target'];
  past: AdminReportDetail['targetPastReports'];
  approval: { id: string; proposedBy: string; reason: string } | null;
  outcome: ReportOutcome | null;
}

export function createDemoReports(deps: Deps) {
  const { now, need, record, wait, me, canHandle } = deps;
  const hoursAgo = (h: number) => new Date(now().getTime() - h * 3600_000).toISOString();
  /** 한국 시간의 날짜와 시각 */
  const seoul = (h: number) => new Date(now().getTime() - (h - 9) * 3600_000).toISOString();

  function seed(id: string, o: Partial<DemoReport> & { category: ReportCategoryAll; ago: number; names: [string, string] }): DemoReport {
    const { ago, names, ...rest } = o;
    return {
      id,
      status: 'QUEUED',
      priority: 'GENERAL',
      eventName: '행사 A 콘서트',
      createdAt: hoursAgo(ago),
      assignee: null,
      detail: null,
      // 신고 두 시간 전에 시작해 한 시간 만난 약속
      appointment: { id: `${id}-appt`, date: seoul(ago + 2).slice(0, 10), startTime: seoul(ago + 2).slice(11, 16), endTime: seoul(ago + 1).slice(11, 16), status: 'ENDED' },
      reporter: { nickname: names[0], ageClass: 'ADULT', arrivedAt: hoursAgo(ago + 2) },
      target: { nickname: names[1], ageClass: 'ADULT', arrivedAt: hoursAgo(ago + 2) },
      past: { total: 0, upheld: 0 },
      approval: null,
      outcome: null,
      ...rest,
    };
  }

  const reports: DemoReport[] = [
    seed('r1', { category: 'HELP_REQUEST', priority: 'HELP', ago: 1, names: ['예시 하나', '예시 둘'] }),
    seed('r2', {
      category: 'NO_SHOW',
      ago: 26,
      names: ['예시 셋', '예시 넷'],
      eventName: '행사 B 팝업스토어',
      target: { nickname: '예시 넷', ageClass: 'ADULT', arrivedAt: null },
    }),
    seed('r3', { category: 'STALKING', ago: 20, names: ['예시 다섯', '예시 여섯'], detail: '헤어진 뒤에도 계속 따라왔어요.', past: { total: 2, upheld: 1 } }),
    seed('r4', {
      category: 'THREATENING',
      ago: 8,
      names: ['예시 일곱', '예시 여덟'],
      detail: '거절하니 위협적인 말을 했어요.',
      past: { total: 3, upheld: 2 },
      status: 'SUSPENSION_PROPOSED',
      assignee: 'report',
      approval: { id: 'ap-r4', proposedBy: 'report', reason: '위협이 반복해서 확인됐어요' },
    }),
  ];

  const load = (id: string) => {
    const r = reports.find((x) => x.id === id);
    if (!r) throw new ApiError('NOT_FOUND', '신고를 찾을 수 없어요.');
    return r;
  };
  /** 전이 표에 있는 변경만 허용합니다. 두 명 확인 전이는 제안한 사람과 다른 사람이어야 합니다. */
  function move(r: DemoReport, from: ReportStatus, to: ReportStatus, proposedBy?: string) {
    const t = reportTransition(from, to);
    if (!t) throw new ApiError('INVALID_TRANSITION', '허용되지 않는 상태 변경이에요.');
    if (r.status !== from) throw new ApiError('REPORT_STATE', '신고 상태가 이미 바뀌었어요. 목록을 다시 확인해 주세요.');
    if (t.twoPerson && (!proposedBy || proposedBy === me())) throw new ApiError('APPROVAL_INVALID', '제안한 사람이 직접 확정할 수 없어요.');
    r.status = to;
  }
  function requireReason(reason: string): string {
    const min = POLICY_DEFAULTS.ADMIN_REASON_MIN_LENGTH;
    const text = reason.trim();
    if ([...text].length < min) throw new ApiError('REASON_REQUIRED', `사유를 ${min}자 이상 적어 주세요.`);
    return text;
  }
  function assertMine(r: DemoReport) {
    if (r.status !== 'IN_REVIEW') throw new ApiError('REPORT_STATE', '처리 중인 신고에서만 할 수 있어요.');
    if (r.assignee !== me()) throw new ApiError('FORBIDDEN', '다른 담당자가 처리 중인 신고예요.');
  }
  const pendingSuspension = (approvalId: string) => {
    const r = reports.find((x) => x.approval?.id === approvalId);
    if (!r || r.status !== 'SUSPENSION_PROPOSED') throw new ApiError('APPROVAL_INVALID', '이미 처리된 제안이에요.');
    return r;
  };

  const orphaned = (r: DemoReport) => r.status === 'IN_REVIEW' && r.assignee !== null && !canHandle(r.assignee);

  const item = (r: DemoReport): AdminReportQueueItem => ({
    id: r.id,
    status: r.status,
    priority: r.priority,
    category: r.category,
    categoryLabel: REPORT_CATEGORY_LABELS[r.category],
    eventName: r.eventName,
    createdAt: r.createdAt,
    assigned: r.assignee !== null,
    assignedToMe: r.assignee === me(),
    orphaned: orphaned(r),
  });
  const open = () => reports.filter((r) => r.status !== 'CLOSED').sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const api: ReportApi = {
    async reportQueue() {
      await wait();
      need('HANDLE_REPORT');
      record({ action: 'REPORT_QUEUE_VIEW' });
      const rank = (p: ReportPriority) => REPORT_PRIORITY_ORDER.indexOf(p);
      return open()
        .sort((a, b) => rank(a.priority) - rank(b.priority))
        .map(item);
    },
    async reportDetail(id) {
      await wait();
      need('HANDLE_REPORT');
      const r = load(id);
      record({ action: 'REPORT_VIEW', targetId: id });
      const pending = r.status === 'SUSPENSION_PROPOSED' ? r.approval : null;
      return {
        ...item(r),
        detail: r.detail,
        appointment: { ...r.appointment },
        reporter: { ...r.reporter },
        target: { ...r.target },
        targetPastReports: { ...r.past },
        pendingSuspension: pending ? { approvalId: pending.id, proposedByMe: pending.proposedBy === me(), reason: pending.reason } : null,
        outcome: r.outcome,
      };
    },
    async claimReport(id) {
      await wait();
      need('HANDLE_REPORT');
      const r = load(id);
      move(r, 'QUEUED', 'IN_REVIEW');
      r.assignee = me();
      record({ action: 'REPORT_CLAIM', targetId: id });
    },
    async takeoverReport(id, reason) {
      await wait();
      need('HANDLE_REPORT');
      const text = requireReason(reason);
      const r = load(id);
      if (!orphaned(r)) throw new ApiError('REPORT_STATE', '담당자가 없어 멈춘 신고만 넘겨받을 수 있어요.');
      record({ action: 'REPORT_TAKEOVER', targetId: id, reason: `이전 담당자 ${r.assignee}: ${text}` });
      r.assignee = me();
    },
    async reportChat(id, reason) {
      await wait();
      need('VIEW_REPORT_CHAT');
      const text = requireReason(reason);
      const r = load(id);
      assertMine(r);
      record({ action: 'REPORT_CHAT_VIEW', targetId: id, reason: text });
      const at = (min: number) => new Date(new Date(r.createdAt).getTime() - min * 60_000).toISOString();
      return {
        reportId: id,
        messages: [
          { seq: 1, side: 'SYSTEM', body: '약속이 확정됐어요.', createdAt: at(180), contactDetected: false },
          { seq: 2, side: 'REPORTER', body: '(예시) 입구 앞에서 만나요.', createdAt: at(150), contactDetected: false },
          { seq: 3, side: 'TARGET', body: '(예시) 끝나고 따로 연락해도 돼요?', createdAt: at(90), contactDetected: false },
        ],
      };
    },
    async resolveReport(id, action, reason) {
      await wait();
      need('HANDLE_REPORT');
      const text = requireReason(reason);
      const r = load(id);
      assertMine(r);
      if (!(action in REPORT_RESOLVE_ACTIONS)) throw new ApiError('VALIDATION', '고를 수 없는 조치예요.');
      move(r, 'IN_REVIEW', 'CLOSED');
      r.outcome = action;
      record({ action: `REPORT_${action}`, targetId: id, reason: text });
    },
    async proposeSuspension(id, reason) {
      await wait();
      need('SUSPEND_USER', 'PROPOSE');
      const text = requireReason(reason);
      const r = load(id);
      assertMine(r);
      move(r, 'IN_REVIEW', 'SUSPENSION_PROPOSED');
      r.approval = { id: `ap-${id}`, proposedBy: me(), reason: text };
      record({ action: 'USER_SUSPEND_PROPOSE', targetId: id, reason: text });
    },
    async confirmSuspension(approvalId) {
      await wait();
      need('SUSPEND_USER', 'CONFIRM');
      const r = pendingSuspension(approvalId);
      move(r, 'SUSPENSION_PROPOSED', 'CONFIRMED', r.approval?.proposedBy);
      move(r, 'CONFIRMED', 'CLOSED');
      r.outcome = 'SUSPEND';
      record({ action: 'USER_SUSPEND_CONFIRM', targetId: r.id, reason: r.approval?.reason });
    },
    async declineSuspension(approvalId, reason) {
      await wait();
      need('SUSPEND_USER', 'CONFIRM');
      const text = requireReason(reason);
      const r = pendingSuspension(approvalId);
      move(r, 'SUSPENSION_PROPOSED', 'IN_REVIEW');
      r.approval = null;
      record({ action: 'USER_SUSPEND_DECLINE', targetId: r.id, reason: text });
    },
  };

  return {
    openCount: (loginId: string) => reports.filter((r) => r.assignee === loginId && (r.status === 'IN_REVIEW' || r.status === 'SUSPENSION_PROPOSED')).length,
    api,
    /** '오늘 할 일'에 보여 줄 건수와 가장 오래 기다린 시각 */
    summary(priority: ReportPriority) {
      const list = open().filter((r) => r.priority === priority);
      return { count: list.length, oldestAt: list[0]?.createdAt ?? null };
    },
  };
}
