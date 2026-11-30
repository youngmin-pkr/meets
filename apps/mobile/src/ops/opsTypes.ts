/** 운영 콘솔이 서버와 주고받는 기능 (서버가 없는 데모에서는 opsDemo가 같은 일을 합니다) */
import type {
  AdminRoleName,
  OpsTicketImage,
  OpsTicketReviewItem,
  OpsTodayView,
  TicketFailReason,
} from '@meets/shared';

export interface OpsBackend {
  login(loginId: string, password: string): Promise<{ role: AdminRoleName }>;
  logout(): void;
  today(): Promise<OpsTodayView>;
  ticketQueue(): Promise<OpsTicketReviewItem[]>;
  /** 가린 이미지 보기 (검수자만, 검수 중에만. 열람은 기록됩니다) */
  ticketImage(id: string, reason: string): Promise<OpsTicketImage>;
  approveTicket(id: string): Promise<void>;
  rejectTicket(id: string, reason: TicketFailReason): Promise<void>;
  holdTicket(id: string): Promise<void>;
}
