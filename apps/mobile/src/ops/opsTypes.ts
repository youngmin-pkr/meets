/** 운영 콘솔이 서버와 주고받는 기능 (서버가 없는 데모에서는 opsDemo가 같은 일을 합니다) */
import type {
  AdminEventDetail,
  AdminAccountsView,
  AdminEventListItem,
  AdminGrantInput,
  AdminPolicyView,
  AdminReportChat,
  AdminReportDetail,
  AdminReportQueueItem,
  AdminRoleName,
  EventInput,
  OpsTicketImage,
  OpsTicketReviewItem,
  OpsTodayView,
  ReportResolveAction,
  TicketFailReason,
} from '@meets/shared';

export interface OpsBackend {
  login(loginId: string, password: string): Promise<{ role: AdminRoleName; mustChangePassword: boolean }>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  adminAccounts(): Promise<AdminAccountsView>;
  proposeAdminGrant(input: AdminGrantInput): Promise<AdminAccountsView>;
  confirmAdminGrant(approvalId: string): Promise<AdminAccountsView>;
  declineAdminGrant(approvalId: string, reason: string): Promise<AdminAccountsView>;
  deactivateAdmin(id: string, reason: string): Promise<AdminAccountsView>;
  logout(): void;
  today(): Promise<OpsTodayView>;
  ticketQueue(): Promise<OpsTicketReviewItem[]>;
  /** 가린 이미지 보기 (검수자만, 검수 중에만. 열람은 기록됩니다) */
  ticketImage(id: string, reason: string): Promise<OpsTicketImage>;
  approveTicket(id: string): Promise<void>;
  rejectTicket(id: string, reason: TicketFailReason): Promise<void>;
  holdTicket(id: string): Promise<void>;
  reportQueue(): Promise<AdminReportQueueItem[]>;
  reportDetail(id: string): Promise<AdminReportDetail>;
  claimReport(id: string): Promise<void>;
  takeoverReport(id: string, reason: string): Promise<void>;
  /** 대화 기록 열람 (담당자인 신고 담당만, 사유 필요. 열 때마다 기록됩니다) */
  reportChat(id: string, reason: string): Promise<AdminReportChat>;
  resolveReport(id: string, action: ReportResolveAction, reason: string): Promise<void>;
  proposeSuspension(id: string, reason: string): Promise<void>;
  confirmSuspension(approvalId: string): Promise<void>;
  declineSuspension(approvalId: string, reason: string): Promise<void>;
  eventList(): Promise<AdminEventListItem[]>;
  eventDetail(id: string): Promise<AdminEventDetail>;
  createEvent(input: EventInput): Promise<AdminEventDetail>;
  /** 등록된 행사의 일정이 바뀌면 CONFIRM_REQUIRED 오류가 나고, confirmed=true로 다시 보내면 저장됩니다. */
  updateEvent(id: string, input: EventInput, confirmed: boolean): Promise<AdminEventDetail>;
  startEventReview(id: string): Promise<void>;
  approveEvent(id: string): Promise<void>;
  rejectEvent(id: string, reason: string): Promise<void>;
  proposeEventCancel(id: string, reason: string): Promise<void>;
  confirmEventCancel(approvalId: string): Promise<void>;
  declineEventCancel(approvalId: string, reason: string): Promise<void>;
  policies(): Promise<AdminPolicyView>;
  proposePolicy(key: string, value: number, reason: string): Promise<AdminPolicyView>;
  confirmPolicy(approvalId: string): Promise<AdminPolicyView>;
  declinePolicy(approvalId: string, reason: string): Promise<AdminPolicyView>;
}
