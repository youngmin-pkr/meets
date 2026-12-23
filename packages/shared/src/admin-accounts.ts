/**
 * 운영자 계정 관리 (12-5단계). 서버와 데모가 함께 씁니다.
 *
 * 권한을 주는 일(만들기·역할 바꾸기·다시 켜기)은 관리자 두 명이 확인하고,
 * 권한을 거두는 일(계정 끄기)은 급할 수 있어서 한 명이 바로 합니다.
 */
import type { AdminRoleName } from './ops';

export const ADMIN_PASSWORD_MIN_LENGTH = 10;
export const ADMIN_PASSWORD_MAX_LENGTH = 200;
export const ADMIN_LOGIN_ID_PATTERN = /^[A-Za-z0-9_-]{3,40}$/;
/** 두 명 확인이 막히지 않도록 남아 있어야 하는 관리자 수 */
export const MIN_ACTIVE_ADMINS = 2;

export type AdminGrantAction = 'CREATE' | 'ROLE' | 'REACTIVATE';
export const ADMIN_GRANT_ACTIONS: AdminGrantAction[] = ['CREATE', 'ROLE', 'REACTIVATE'];
export const ADMIN_GRANT_LABELS: Record<AdminGrantAction, string> = { CREATE: '새 계정', ROLE: '역할 바꾸기', REACTIVATE: '다시 켜기' };

export interface AdminGrantInput {
  action: AdminGrantAction;
  loginId: string;
  /** 새 계정과 역할 바꾸기에서만 */
  role?: AdminRoleName;
  /** 새 계정의 임시 비밀번호. 처음 로그인하면 바꿔야 합니다. */
  password?: string;
  reason: string;
}

export interface AdminAccountItem {
  id: string;
  loginId: string;
  role: AdminRoleName;
  active: boolean;
  /** 임시 비밀번호를 아직 안 바꿈 */
  mustChangePassword: boolean;
  isMe: boolean;
  /** 이 계정이 맡아 아직 끝내지 않은 신고 수 (있으면 신고 담당은 역할을 바꿀 수 없음) */
  openReports: number;
}

export interface AdminGrantItem {
  approvalId: string;
  action: AdminGrantAction;
  loginId: string;
  role: AdminRoleName;
  reason: string;
  proposedByMe: boolean;
}

export interface AdminAccountsView {
  accounts: AdminAccountItem[];
  pending: AdminGrantItem[];
}
