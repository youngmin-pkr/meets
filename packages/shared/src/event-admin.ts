/**
 * 운영 콘솔의 행사 관리 규칙 (정리문서 5장 "행사", 7장 권한표)
 * 서버와 데모 서버가 같은 상태 전이 표와 같은 내용 검사를 씁니다.
 */
import { parseCalendarDate } from './age';
import { officialUrlKey, type EventCategory, type EventType } from './events';

export type EventStatusState = 'REPORTED' | 'REVIEWING' | 'REGISTERED' | 'REJECTED' | 'CHANGED' | 'CANCELLED';

export const EVENT_STATUS_STATES: EventStatusState[] = ['REPORTED', 'REVIEWING', 'REGISTERED', 'REJECTED', 'CHANGED', 'CANCELLED'];

export const EVENT_STATUS_LABELS: Record<EventStatusState, string> = {
  REPORTED: '제보됨',
  REVIEWING: '검수 중',
  REGISTERED: '등록',
  REJECTED: '반려',
  CHANGED: '변경됨',
  CANCELLED: '취소',
};

export interface EventTransition {
  from: EventStatusState;
  to: EventStatusState;
  condition: string;
  requiresTwoPersonApproval?: boolean;
}

/** 표에 있는 전이만 허용합니다. 운영자가 직접 등록한 행사는 처음부터 '등록'입니다. (전이가 아니라 생성) */
export const EVENT_TRANSITIONS: EventTransition[] = [
  { from: 'REPORTED', to: 'REVIEWING', condition: '공식 링크가 있어야 함' },
  { from: 'REVIEWING', to: 'REGISTERED', condition: '운영팀이 승인. 같은 행사 제보는 하나로 합침' },
  { from: 'REVIEWING', to: 'REJECTED', condition: '링크가 없거나 개인 모임' },
  { from: 'REGISTERED', to: 'CHANGED', condition: '수정 저장 전 확인을 거친 뒤, 약속한 모든 사람에게 안내하고 약속은 다시 정하기가 됨' },
  // 사용자 결정(2026-11-07): 일정이 한 번 바뀐 행사도 다시 바꾸거나 취소할 수 있음
  { from: 'CHANGED', to: 'CHANGED', condition: '수정 저장 전 확인을 거친 뒤, 약속한 모든 사람에게 안내하고 약속은 다시 정하기가 됨' },
  { from: 'CHANGED', to: 'CANCELLED', condition: '운영자 2명이 확인. 약속은 자동 종료되고 후기 요청은 보내지 않음', requiresTwoPersonApproval: true },
  { from: 'REGISTERED', to: 'CANCELLED', condition: '운영자 2명이 확인. 약속은 자동 종료되고 후기 요청은 보내지 않음', requiresTwoPersonApproval: true },
];

export function findEventTransition(from: EventStatusState, to: EventStatusState) {
  return EVENT_TRANSITIONS.find((t) => t.from === from && t.to === to);
}

export interface EventDayInput {
  date: string;
  startTime: string;
  endTime: string;
  segments: Array<{ label: string; startTime: string; endTime: string }>;
}

/** 운영자가 행사를 등록·수정할 때 보내는 값 */
export interface EventInput {
  name: string;
  type: EventType;
  venue: string;
  officialUrl: string;
  ticketRequired: boolean;
  days: EventDayInput[];
  meetingSpots: Array<{ name: string; isPublicPlace: boolean }>;
}

/** 글자 수·개수 제한 (서버의 형식 검사와 같은 값) */
export const EVENT_INPUT_LIMITS = { name: 80, venue: 60, segmentLabel: 40, spotName: 60, days: 31, segments: 20, spots: 30 } as const;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export type EventInputCheck = { ok: true; urlKey: string } | { ok: false; field: string; message: string };

export function checkEventInput(input: EventInput): EventInputCheck {
  const bad = (field: string, message: string) => ({ ok: false as const, field, message });
  const L = EVENT_INPUT_LIMITS;
  const fits = (text: string, max: number) => text.trim() !== '' && text.length <= max;

  if (!fits(input.name, L.name)) return bad('name', `행사 이름을 ${L.name}자 안으로 적어 주세요.`);
  if (!fits(input.venue, L.venue)) return bad('venue', `장소를 ${L.venue}자 안으로 적어 주세요.`);
  const urlKey = officialUrlKey(input.officialUrl);
  if (!urlKey) return bad('officialUrl', '공식 링크가 올바르지 않아요.');
  if (input.days.length === 0 || input.days.length > L.days) return bad('days', `날짜를 1개 이상 ${L.days}개 이하로 넣어 주세요.`);

  const dates = new Set<string>();
  for (const day of input.days) {
    if (!parseCalendarDate(day.date)) return bad('days.date', '없는 날짜가 있어요.');
    if (dates.has(day.date)) return bad('days.date', '같은 날짜가 두 번 있어요.');
    dates.add(day.date);
    const times = [day, ...day.segments].flatMap((t) => [t.startTime, t.endTime]);
    if (times.some((t) => !TIME.test(t))) return bad('days.time', '시각은 14:00처럼 적어 주세요.');
    if (day.startTime >= day.endTime) return bad('days.time', '시작 시각이 끝 시각보다 앞이어야 해요.');
    if (day.segments.length > L.segments) return bad('days.segments', `구간은 하루에 ${L.segments}개까지예요.`);
    for (const seg of day.segments) {
      if (!fits(seg.label, L.segmentLabel)) return bad('days.segments', '구간 이름을 적어 주세요.');
      if (seg.startTime >= seg.endTime || seg.startTime < day.startTime || seg.endTime > day.endTime) {
        return bad('days.segments', '같이 볼 구간은 그날 행사 시간 안이어야 해요.');
      }
    }
  }
  if (input.meetingSpots.length > L.spots) return bad('meetingSpots', `만날 장소는 ${L.spots}개까지예요.`);
  if (input.meetingSpots.some((s) => !fits(s.name, L.spotName))) return bad('meetingSpots', '만날 장소 이름을 적어 주세요.');
  // 만날 장소는 공개된 곳이어야 합니다. (정리문서 2장 안전 조건)
  if (!input.meetingSpots.some((s) => s.isPublicPlace)) return bad('meetingSpots', '공개된 만날 장소가 하나 이상 있어야 해요.');
  return { ok: true, urlKey };
}

/** 일정(날짜·시간·구간)을 비교할 수 있는 글로 바꿉니다. */
export function scheduleFingerprint(days: EventDayInput[]): string {
  return JSON.stringify(
    [...days]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => [d.date, d.startTime, d.endTime, d.segments.map((s) => [s.label, s.startTime, s.endTime])]),
  );
}

/** 운영 콘솔의 행사 목록 한 줄 (서버 GET /admin/events) */
export interface AdminEventListItem {
  id: string;
  name: string;
  status: EventStatusState;
  category: EventCategory;
  type: EventType | null;
  venue: string | null;
  dates: string[];
  reportCount: number;
  /** 확정을 기다리는 취소 제안이 있는지 */
  cancelPending: boolean;
}

/** 운영 콘솔의 행사 상세 (서버 GET /admin/events/:id에서 화면이 쓰는 값) */
export interface AdminEventDetail {
  id: string;
  name: string;
  status: EventStatusState;
  statusReason: string | null;
  type: EventType | null;
  venue: string | null;
  officialUrl: string;
  ticketRequired: boolean;
  days: EventDayInput[];
  meetingSpots: Array<{ name: string; isPublicPlace: boolean }>;
  /** 확정을 기다리는 취소 제안. reason: 행사 담당이 적은 사유 */
  pendingCancel: { approvalId: string; reason: string; proposedByMe: boolean } | null;
  /** 사용자 제보 내용. 제보자 정보는 들어 있지 않습니다. */
  reports: Array<{ id: string; name: string; dateText: string | null; placeText: string | null; officialUrl: string; createdAt: string }>;
}
