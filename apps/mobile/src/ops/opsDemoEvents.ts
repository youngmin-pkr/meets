/**
 * 데모 운영 콘솔의 행사 관리 (서버 AdminEventsService와 같은 규칙)
 * 상태 전이 표와 내용 검사는 @meets/shared의 것을 씁니다. 행사는 모두 지어낸 예시입니다.
 */
import {
  checkEventInput,
  EVENT_TYPE_CATEGORY,
  findEventTransition,
  officialUrlKey,
  POLICY_DEFAULTS,
  scheduleFingerprint,
  type AdminAction,
  type AdminEventDetail,
  type AdminFunction,
  type AdminRoleName,
  type EventCategory,
  type EventInput,
  type EventStatusState,
} from '@meets/shared';
import { ApiError } from '../apiTypes';
import type { OpsBackend } from './opsTypes';

type EventApi = Pick<
  OpsBackend,
  'eventList' | 'eventDetail' | 'createEvent' | 'updateEvent' | 'startEventReview' | 'approveEvent' | 'rejectEvent' | 'proposeEventCancel' | 'confirmEventCancel' | 'declineEventCancel'
>;

interface Deps {
  now: () => Date;
  need: (fn: AdminFunction, action?: AdminAction) => AdminRoleName;
  record: (row: { action: string; targetId?: string; reason?: string }) => void;
  wait: () => Promise<void>;
  me: () => string;
}

interface DemoEvent extends Omit<AdminEventDetail, 'pendingCancel'> {
  cancel: { id: string; reason: string; proposedBy: string } | null;
  category: EventCategory;
  /** 이 행사에 잡힌 약속 수 (일정 변경 확인에 보여 줌) */
  appointments: number;
}

export function createDemoEvents(deps: Deps): EventApi {
  const { now, need, record, wait, me } = deps;
  const dateAfter = (d: number) => new Date(now().getTime() + d * 86_400_000).toISOString().slice(0, 10);
  const day = (after: number) => ({ date: dateAfter(after), startTime: '11:00', endTime: '20:00', segments: [{ label: '오후 입장', startTime: '14:00', endTime: '16:00' }] });
  const spots = [{ name: '정문 안내 데스크 앞', isPublicPlace: true }];
  const report = (id: string, name: string, url: string) => ({ id, name, dateText: '다음 달 첫째 주', placeText: '예시 거리', officialUrl: url, createdAt: now().toISOString() });

  const events: DemoEvent[] = [
    {
      id: 'e1', name: '예시 제보 팝업', status: 'REPORTED', statusReason: null, category: 'EXHIBITION', type: null, venue: null,
      officialUrl: 'https://example.com/popup', ticketRequired: true, days: [], meetingSpots: [],
      reports: [report('rp1', '예시 제보 팝업', 'https://example.com/popup')], appointments: 0, cancel: null,
    },
    {
      id: 'e2', name: '예시 검수 중 전시', status: 'REVIEWING', statusReason: null, category: 'EXHIBITION', type: null, venue: null,
      officialUrl: 'https://example.com/expo', ticketRequired: true, days: [], meetingSpots: [],
      reports: [report('rp2', '예시 검수 중 전시', 'https://example.com/expo')], appointments: 0, cancel: null,
    },
    {
      id: 'e3', name: '행사 A 콘서트', status: 'REGISTERED', statusReason: null, category: 'PERFORMANCE', type: 'CONCERT', venue: '예시 아레나',
      officialUrl: 'https://example.com/concert', ticketRequired: true, days: [day(10)], meetingSpots: spots, reports: [], appointments: 2, cancel: null,
    },
    {
      id: 'e4', name: '행사 B 팝업스토어', status: 'CHANGED', statusReason: null, category: 'EXHIBITION', type: 'POPUP', venue: '예시 백화점 1층',
      officialUrl: 'https://example.com/store', ticketRequired: false, days: [day(14), day(15)], meetingSpots: spots, reports: [], appointments: 0,
      cancel: { id: 'cx-e4', reason: '주최 측이 취소를 공지했어요', proposedBy: 'event' },
    },
  ];
  let next = events.length;
  let proposals = 0;
  const pendingCancel = (approvalId: string) => {
    const e = events.find((x) => x.cancel?.id === approvalId);
    if (!e) throw new ApiError('APPROVAL_INVALID', '이미 처리된 제안이에요.');
    return e;
  };

  const load = (id: string) => {
    const e = events.find((x) => x.id === id);
    if (!e) throw new ApiError('NOT_FOUND', '행사를 찾을 수 없어요.');
    return e;
  };
  function move(e: DemoEvent, to: EventStatusState, reason: string | null = null) {
    if (!findEventTransition(e.status, to)) throw new ApiError('INVALID_TRANSITION', '허용되지 않는 상태 변경이에요.');
    e.status = to;
    e.statusReason = reason;
  }
  /** 같은 공식 링크의 행사는 하나만 */
  function check(input: EventInput, selfId?: string) {
    const r = checkEventInput(input);
    if (!r.ok) throw new ApiError('EVENT_INVALID', r.message);
    if (events.some((e) => e.id !== selfId && officialUrlKey(e.officialUrl) === r.urlKey)) {
      throw new ApiError('EVENT_DUPLICATE', '같은 공식 링크의 행사가 이미 있어요.');
    }
  }
  const view = (e: DemoEvent): AdminEventDetail => {
    const { category: _category, appointments: _appointments, cancel, ...detail } = e;
    const pendingCancel = cancel ? { approvalId: cancel.id, reason: cancel.reason, proposedByMe: cancel.proposedBy === me() } : null;
    return JSON.parse(JSON.stringify({ ...detail, pendingCancel })) as AdminEventDetail;
  };
  const values = (input: EventInput) => ({
    ...(JSON.parse(JSON.stringify(input)) as EventInput),
    name: input.name.trim(),
    venue: input.venue.trim(),
    officialUrl: input.officialUrl.trim(),
    category: EVENT_TYPE_CATEGORY[input.type],
  });

  return {
    async eventList() {
      await wait();
      need('MANAGE_EVENT');
      record({ action: 'EVENT_LIST_VIEW' });
      // 새로 만든 것이 위로
      return [...events].reverse().map((e) => ({
        id: e.id, name: e.name, status: e.status, category: e.category, type: e.type, venue: e.venue,
        dates: e.days.map((d) => d.date), reportCount: e.reports.length, cancelPending: !!e.cancel,
      }));
    },
    async eventDetail(id) {
      await wait();
      need('MANAGE_EVENT');
      const e = load(id);
      record({ action: 'EVENT_VIEW', targetId: id });
      return view(e);
    },
    async createEvent(input) {
      await wait();
      need('MANAGE_EVENT');
      check(input);
      const e: DemoEvent = { ...values(input), id: `e${++next}`, status: 'REGISTERED', statusReason: null, reports: [], appointments: 0, cancel: null };
      events.push(e);
      record({ action: 'EVENT_CREATE', targetId: e.id });
      return view(e);
    },
    async updateEvent(id, input, confirmed) {
      await wait();
      need('MANAGE_EVENT');
      check(input, id);
      const e = load(id);
      if (e.status === 'REJECTED' || e.status === 'CANCELLED') throw new ApiError('EVENT_CLOSED', '반려되었거나 취소된 행사는 고칠 수 없어요.');
      const scheduleChanged = e.days.length > 0 && scheduleFingerprint(e.days) !== scheduleFingerprint(input.days);
      const needsChangedState = scheduleChanged && (e.status === 'REGISTERED' || e.status === 'CHANGED');
      if (needsChangedState && !confirmed) {
        throw new ApiError('CONFIRM_REQUIRED', '일정이 바뀌어요. 약속한 사람들에게 안내가 나가요. 저장할까요?', { affectedAppointments: e.appointments });
      }
      if (needsChangedState) move(e, 'CHANGED');
      Object.assign(e, values(input));
      record({ action: needsChangedState ? 'EVENT_SCHEDULE_CHANGE' : 'EVENT_UPDATE', targetId: id });
      return view(e);
    },
    async startEventReview(id) {
      await wait();
      need('MANAGE_EVENT');
      move(load(id), 'REVIEWING');
      record({ action: 'EVENT_REVIEW_START', targetId: id });
    },
    async approveEvent(id) {
      await wait();
      need('MANAGE_EVENT');
      const e = load(id);
      if (!e.type || !e.venue || e.days.length === 0 || !e.meetingSpots.some((s) => s.isPublicPlace)) {
        throw new ApiError('EVENT_INCOMPLETE', '유형, 장소, 날짜, 공개된 만날 장소를 먼저 채워 주세요.');
      }
      move(e, 'REGISTERED');
      record({ action: 'EVENT_APPROVE', targetId: id });
    },
    async rejectEvent(id, reason) {
      await wait();
      need('MANAGE_EVENT');
      const text = reason.trim();
      if (!text) throw new ApiError('REASON_REQUIRED', '반려 사유를 적어 주세요.');
      move(load(id), 'REJECTED', text);
      record({ action: 'EVENT_REJECT', targetId: id, reason: text });
    },
    async proposeEventCancel(id, reason) {
      await wait();
      need('CANCEL_EVENT', 'PROPOSE');
      const text = reason.trim();
      if (!text) throw new ApiError('REASON_REQUIRED', '취소 사유를 적어 주세요.');
      const e = load(id);
      if (e.status !== 'REGISTERED' && e.status !== 'CHANGED') throw new ApiError('INVALID_TRANSITION', '등록된 행사만 취소할 수 있어요.');
      if (e.cancel) throw new ApiError('APPROVAL_INVALID', '이미 취소 제안이 있어요.');
      e.cancel = { id: `cx-${id}-${++proposals}`, reason: text, proposedBy: me() };
      record({ action: 'EVENT_CANCEL_PROPOSE', targetId: id, reason: text });
    },
    async confirmEventCancel(approvalId) {
      await wait();
      need('CANCEL_EVENT', 'CONFIRM');
      const e = pendingCancel(approvalId);
      const { proposedBy, reason } = e.cancel!;
      if (proposedBy === me()) throw new ApiError('INVALID_TRANSITION', '제안한 사람이 직접 확정할 수 없어요.');
      move(e, 'CANCELLED', reason);
      e.cancel = null;
      record({ action: 'EVENT_CANCEL_CONFIRM', targetId: e.id, reason });
    },
    async declineEventCancel(approvalId, reason) {
      await wait();
      need('CANCEL_EVENT', 'CONFIRM');
      const min = POLICY_DEFAULTS.ADMIN_REASON_MIN_LENGTH;
      const text = reason.trim();
      if ([...text].length < min) throw new ApiError('REASON_REQUIRED', `사유를 ${min}자 이상 적어 주세요.`);
      const e = pendingCancel(approvalId);
      e.cancel = null; // 행사 상태는 바뀌지 않습니다.
      record({ action: 'EVENT_CANCEL_DECLINE', targetId: e.id, reason: text });
    },
  };
}
