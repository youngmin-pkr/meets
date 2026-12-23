/** 실제 서버의 운영자 주소를 부르는 부분 */
import type { AdminEventDetail, AdminEventListItem, AdminReportChat, AdminReportDetail, AdminReportQueueItem, AdminRoleName, OpsTicketImage, OpsTicketReviewItem, OpsTodayView } from '@meets/shared';
import { ApiError } from '../apiTypes';
import type { OpsBackend } from './opsTypes';

export function createOpsHttpBackend(baseUrl: string): OpsBackend {
  // 운영자 로그인 토큰은 화면이 켜져 있는 동안만 기억합니다.
  let token: string | null = null;

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('NETWORK', '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(data.code ?? 'UNKNOWN', data.message ?? '잠시 후 다시 시도해 주세요.', data.detail);
    return data as T;
  }

  return {
    async login(loginId, password) {
      const r = await call<{ token: string; role: AdminRoleName; mustChangePassword: boolean }>('POST', '/admin/auth/login', { loginId, password });
      token = r.token;
      return { role: r.role, mustChangePassword: r.mustChangePassword };
    },
    async changePassword(currentPassword, newPassword) {
      await call('POST', '/admin/password', { currentPassword, newPassword });
    },
    adminAccounts: () => call('GET', '/admin/admins'),
    proposeAdminGrant: (input) => call('POST', '/admin/admins/grants', input),
    confirmAdminGrant: (approvalId) => call('POST', `/admin/admin-grants/${approvalId}/confirm`),
    declineAdminGrant: (approvalId, reason) => call('POST', `/admin/admin-grants/${approvalId}/decline`, { reason }),
    deactivateAdmin: (id, reason) => call('POST', `/admin/admins/${id}/deactivate`, { reason }),
    logout() {
      token = null;
    },
    today: () => call<OpsTodayView>('GET', '/admin/today'),
    ticketQueue: () => call<OpsTicketReviewItem[]>('GET', '/admin/ticket-reviews'),
    ticketImage: (id, reason) => call<OpsTicketImage>('GET', `/admin/ticket-reviews/${id}/image?reason=${encodeURIComponent(reason)}`),
    async approveTicket(id) {
      await call('POST', `/admin/ticket-reviews/${id}/approve`);
    },
    async rejectTicket(id, reason) {
      await call('POST', `/admin/ticket-reviews/${id}/reject`, { reason });
    },
    async holdTicket(id) {
      await call('POST', `/admin/ticket-reviews/${id}/hold`);
    },
    reportQueue: () => call<AdminReportQueueItem[]>('GET', '/admin/reports'),
    reportDetail: (id) => call<AdminReportDetail>('GET', `/admin/reports/${id}`),
    async claimReport(id) {
      await call('POST', `/admin/reports/${id}/claim`);
    },
    async takeoverReport(id, reason) {
      await call('POST', `/admin/reports/${id}/takeover`, { reason });
    },
    reportChat: (id, reason) => call<AdminReportChat>('POST', `/admin/reports/${id}/chat`, { reason }),
    async resolveReport(id, action, reason) {
      await call('POST', `/admin/reports/${id}/resolve`, { action, reason });
    },
    async proposeSuspension(id, reason) {
      await call('POST', `/admin/reports/${id}/suspension-proposals`, { reason });
    },
    async confirmSuspension(approvalId) {
      await call('POST', `/admin/user-suspensions/${approvalId}/confirm`);
    },
    async declineSuspension(approvalId, reason) {
      await call('POST', `/admin/user-suspensions/${approvalId}/decline`, { reason });
    },
    eventList: () => call<AdminEventListItem[]>('GET', '/admin/events'),
    eventDetail: (id) => call<AdminEventDetail>('GET', `/admin/events/${id}`),
    createEvent: (input) => call<AdminEventDetail>('POST', '/admin/events', input),
    updateEvent: (id, input, confirmed) => call<AdminEventDetail>('PUT', `/admin/events/${id}`, { ...input, confirmed }),
    async startEventReview(id) {
      await call('POST', `/admin/events/${id}/review`);
    },
    async approveEvent(id) {
      await call('POST', `/admin/events/${id}/approve`);
    },
    async rejectEvent(id, reason) {
      await call('POST', `/admin/events/${id}/reject`, { reason });
    },
    async proposeEventCancel(id, reason) {
      await call('POST', `/admin/events/${id}/cancel-proposals`, { reason });
    },
    async confirmEventCancel(approvalId) {
      await call('POST', `/admin/event-cancellations/${approvalId}/confirm`);
    },
    async declineEventCancel(approvalId, reason) {
      await call('POST', `/admin/event-cancellations/${approvalId}/decline`, { reason });
    },
    policies: () => call('GET', '/admin/policies'),
    proposePolicy: (key, value, reason) => call('POST', `/admin/policies/${key}/proposals`, { value, reason }),
    confirmPolicy: (approvalId) => call('POST', `/admin/policy-changes/${approvalId}/confirm`),
    declinePolicy: (approvalId, reason) => call('POST', `/admin/policy-changes/${approvalId}/decline`, { reason }),
  };
}
