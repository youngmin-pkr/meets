/**
 * 운영자 권한표 (정리문서 7장) — 역할 4개 × 기능 10개
 *
 * 권한 검사는 서버에서 이 표로만 합니다. (CLAUDE.md 규칙 3)
 * - 관리자도 대화 기록과 인증 원본은 열 수 없습니다.
 * - 두 명 확인 작업은 제안(PROPOSE)과 확정(CONFIRM)을 서로 다른 사람이 합니다.
 */
export type AdminRoleName = 'REVIEWER' | 'REPORT_MANAGER' | 'EVENT_MANAGER' | 'ADMIN';

export type AdminFunction =
  | 'VIEW_TODAY' // 오늘 할 일 보기
  | 'REVIEW_TICKET' // 인증 검수 (승인·반려)
  | 'VIEW_TICKET_IMAGE' // 인증 원본 이미지 보기 (검수 중에만)
  | 'HANDLE_REPORT' // 신고 처리 (청소년·도움 요청 포함)
  | 'VIEW_REPORT_CHAT' // 신고 건의 대화 기록 열람 (사유 기록)
  | 'SUSPEND_USER' // 이용 정지
  | 'MANAGE_EVENT' // 행사 등록·제보 검수·수정
  | 'CANCEL_EVENT' // 행사 취소
  | 'CHANGE_POLICY' // 정책 값 변경
  | 'MANAGE_ADMINS'; // 운영자 권한 부여·회수

/** NONE 불가 · ALLOW 가능 · PROPOSE 제안만 · CONFIRM 확정만 · PROPOSE_AND_CONFIRM 제안·승인(다른 사람끼리) */
export type Access = 'NONE' | 'ALLOW' | 'PROPOSE' | 'CONFIRM' | 'PROPOSE_AND_CONFIRM';

export type AdminAction = 'USE' | 'PROPOSE' | 'CONFIRM';

export const ADMIN_ROLES: AdminRoleName[] = ['REVIEWER', 'REPORT_MANAGER', 'EVENT_MANAGER', 'ADMIN'];

export const PERMISSION_TABLE: Record<AdminFunction, Record<AdminRoleName, Access>> = {
  VIEW_TODAY: { REVIEWER: 'ALLOW', REPORT_MANAGER: 'ALLOW', EVENT_MANAGER: 'ALLOW', ADMIN: 'ALLOW' },
  REVIEW_TICKET: { REVIEWER: 'ALLOW', REPORT_MANAGER: 'NONE', EVENT_MANAGER: 'NONE', ADMIN: 'ALLOW' },
  VIEW_TICKET_IMAGE: { REVIEWER: 'ALLOW', REPORT_MANAGER: 'NONE', EVENT_MANAGER: 'NONE', ADMIN: 'NONE' },
  HANDLE_REPORT: { REVIEWER: 'NONE', REPORT_MANAGER: 'ALLOW', EVENT_MANAGER: 'NONE', ADMIN: 'ALLOW' },
  VIEW_REPORT_CHAT: { REVIEWER: 'NONE', REPORT_MANAGER: 'ALLOW', EVENT_MANAGER: 'NONE', ADMIN: 'NONE' },
  SUSPEND_USER: { REVIEWER: 'NONE', REPORT_MANAGER: 'PROPOSE', EVENT_MANAGER: 'NONE', ADMIN: 'CONFIRM' },
  MANAGE_EVENT: { REVIEWER: 'NONE', REPORT_MANAGER: 'NONE', EVENT_MANAGER: 'ALLOW', ADMIN: 'ALLOW' },
  CANCEL_EVENT: { REVIEWER: 'NONE', REPORT_MANAGER: 'NONE', EVENT_MANAGER: 'PROPOSE', ADMIN: 'CONFIRM' },
  CHANGE_POLICY: { REVIEWER: 'NONE', REPORT_MANAGER: 'NONE', EVENT_MANAGER: 'NONE', ADMIN: 'PROPOSE_AND_CONFIRM' },
  MANAGE_ADMINS: { REVIEWER: 'NONE', REPORT_MANAGER: 'NONE', EVENT_MANAGER: 'NONE', ADMIN: 'PROPOSE_AND_CONFIRM' },
};

export const ADMIN_FUNCTIONS = Object.keys(PERMISSION_TABLE) as AdminFunction[];

export function isAllowed(role: AdminRoleName, fn: AdminFunction, action: AdminAction): boolean {
  const access = PERMISSION_TABLE[fn][role];
  switch (action) {
    case 'USE':
      return access === 'ALLOW';
    case 'PROPOSE':
      return access === 'PROPOSE' || access === 'PROPOSE_AND_CONFIRM';
    case 'CONFIRM':
      return access === 'CONFIRM' || access === 'PROPOSE_AND_CONFIRM';
  }
}

export const ADMIN_ROLE_LABELS: Record<AdminRoleName, string> = {
  REVIEWER: '검수자',
  REPORT_MANAGER: '신고 담당',
  EVENT_MANAGER: '행사 담당',
  ADMIN: '관리자',
};

// ───── 오늘 할 일 (정리문서 7장: 처리 순서는 도움 요청 > 청소년 신고 > 일반 신고 > 인증 검수) ─────

export type OpsTaskKind = 'HELP' | 'TEEN' | 'GENERAL' | 'TICKET';

/** 처리 순서 */
export const OPS_TASK_ORDER: OpsTaskKind[] = ['HELP', 'TEEN', 'GENERAL', 'TICKET'];

export const OPS_TASK_LABELS: Record<OpsTaskKind, string> = {
  HELP: '도움 요청',
  TEEN: '청소년 신고',
  GENERAL: '일반 신고',
  TICKET: '인증 검수',
};

/** 이 역할이 처리할 수 있는 일감인지 (권한표 기준) */
export function canHandleTask(role: AdminRoleName, kind: OpsTaskKind): boolean {
  return kind === 'TICKET' ? isAllowed(role, 'REVIEW_TICKET', 'USE') : isAllowed(role, 'HANDLE_REPORT', 'USE');
}

export interface OpsTaskItem {
  kind: OpsTaskKind;
  label: string;
  /** 처리 대기 중인 건수 */
  count: number;
  /** 가장 오래 기다린 건의 접수 시각 (없으면 null) */
  oldestAt: string | null;
}

/** 오늘 할 일: 내 역할이 처리할 수 있는 일감만, 처리 순서대로 */
export interface OpsTodayView {
  role: AdminRoleName;
  tasks: OpsTaskItem[];
}

// ───── 화면 왼쪽 메뉴 ─────

export type OpsMenuKey = 'TODAY' | 'REPORTS' | 'TICKETS' | 'EVENTS' | 'POLICY' | 'ADMINS';

/** 이 역할에게 보여 줄 메뉴 (권한표에서 정함. 서버는 따로 한 번 더 검사합니다) */
export function opsMenuFor(role: AdminRoleName): OpsMenuKey[] {
  const menu: OpsMenuKey[] = [];
  if (isAllowed(role, 'VIEW_TODAY', 'USE')) menu.push('TODAY');
  if (isAllowed(role, 'HANDLE_REPORT', 'USE')) menu.push('REPORTS');
  if (isAllowed(role, 'REVIEW_TICKET', 'USE')) menu.push('TICKETS');
  if (isAllowed(role, 'MANAGE_EVENT', 'USE')) menu.push('EVENTS');
  if (isAllowed(role, 'CHANGE_POLICY', 'PROPOSE')) menu.push('POLICY');
  if (isAllowed(role, 'MANAGE_ADMINS', 'PROPOSE')) menu.push('ADMINS');
  return menu;
}

export const OPS_MENU_LABELS: Record<OpsMenuKey, string> = { TODAY: '오늘 할 일', REPORTS: '신고 처리', TICKETS: '인증 검수', EVENTS: '행사 관리', POLICY: '정책 값', ADMINS: '운영자 권한' };

// ───── 인증 검수 화면 ─────

/** 검수 목록 한 줄 (서버 /admin/ticket-reviews 응답) */
export interface OpsTicketReviewItem {
  id: string;
  status: string;
  reason: string | null;
  reasonLabel: string;
  eventName: string;
  admissibleDayIds: string[];
  hasImage: boolean;
  held: boolean;
  createdAt: string;
}

export interface OpsTicketImage {
  mimeType: string;
  imageBase64: string;
}
