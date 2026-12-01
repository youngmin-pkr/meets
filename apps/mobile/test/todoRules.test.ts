import type { AppointmentView, ProposalView } from '@meets/shared';
import { needsMark, proposalLine, splitAppointments, summarizeTodos, VISIBLE_APPOINTMENTS } from '../src/todoRules';

const noActions = { confirm: false, reconfirm: false, cancel: false, arrive: false, reportNoShow: false };
const TODAY = '2026-12-12';

function appt(o: Partial<AppointmentView> = {}): AppointmentView {
  return {
    id: 'a1',
    status: 'CONFIRMED',
    counterpart: { userId: 'u2', nickname: '하늘', avatarInitial: '하', avatarColor: '#000' },
    event: { id: 'e1', name: '테스트 콘서트' },
    day: { id: 'd1', date: '2026-12-13', startTime: '14:00' },
    segments: [],
    meetingSpot: { id: 'm1', name: '정문' },
    createdAt: '2026-11-07T03:00:00.000Z',
    startsAt: '2026-12-13T05:00:00.000Z',
    endsAt: '2026-12-13T08:00:00.000Z',
    confirm: { opensAt: '2026-12-12T09:00:00.000Z', deadline: '2026-12-13T02:00:00.000Z', mine: false, theirs: false },
    arrival: { mine: null, theirs: null },
    freeCancelUntil: '2026-12-12T05:00:00.000Z',
    reschedule: null,
    end: null,
    actions: { ...noActions, cancel: true },
    needsAction: false,
    unreadMessages: 0,
    review: { canWrite: false, done: false, deadline: '2026-12-20T08:00:00.000Z', targets: [] },
    companions: [],
    instant: false,
    safety: { canRequestHelp: false, pendingCheck: null },
    ...o,
  } as AppointmentView;
}

const consentProposal = {
  id: 'p1',
  status: 'DRAFT',
  event: { id: 'e1', name: '테스트 페스티벌' },
  counterpart: { nickname: '민트' },
  consent: { needsMyAgreement: true },
} as unknown as ProposalView;

const todoAppt = (id: string, startsAt: string) => appt({ id, startsAt, actions: { ...noActions, confirm: true, cancel: true } });
const reviewAppt = (id: string) =>
  appt({ id, status: 'COMPLETED' as AppointmentView['status'], review: { canWrite: true, done: false, deadline: '', targets: [] } });

describe('가장 급한 할 일 하나 고르기', () => {
  it('할 일이 없으면 아무것도 고르지 않는다', () => {
    expect(summarizeTodos({ proposals: [], appointments: [appt()], today: TODAY })).toEqual({ pick: null, more: 0 });
    expect(summarizeTodos({ proposals: null, appointments: [], today: TODAY })).toEqual({ pick: null, more: 0 });
  });

  it('순서: 일행 동의 → 약속 할 일 → 후기', () => {
    const all = summarizeTodos({ proposals: [consentProposal], appointments: [todoAppt('a1', '2026-12-13T05:00:00.000Z'), reviewAppt('a2')], today: TODAY });
    expect(all.pick?.kind).toBe('CONSENT');
    expect(all.more).toBe(2);

    const noConsent = summarizeTodos({ proposals: [], appointments: [todoAppt('a1', '2026-12-13T05:00:00.000Z'), reviewAppt('a2')], today: TODAY });
    expect(noConsent.pick?.kind).toBe('APPOINTMENT');
    expect(noConsent.more).toBe(1);

    const onlyReview = summarizeTodos({ proposals: [], appointments: [reviewAppt('a2')], today: TODAY });
    expect(onlyReview.pick?.kind).toBe('REVIEW');
    expect(onlyReview.more).toBe(0);
  });

  it('약속 할 일이 여러 개면 가까운 약속이 먼저', () => {
    const r = summarizeTodos({
      proposals: [],
      appointments: [todoAppt('late', '2026-12-20T05:00:00.000Z'), todoAppt('soon', '2026-12-13T05:00:00.000Z')],
      today: TODAY,
    });
    expect(r.pick && 'appointment' in r.pick ? r.pick.appointment.id : null).toBe('soon');
    expect(r.more).toBe(1);
  });

  it('동의가 필요 없는 제안은 할 일로 세지 않는다', () => {
    const noNeed = { ...consentProposal, consent: { needsMyAgreement: false } } as unknown as ProposalView;
    expect(summarizeTodos({ proposals: [noNeed], appointments: [], today: TODAY }).pick).toBeNull();
  });
});

describe('약속 줄 표시', () => {
  it('큰 박스에 이미 나온 약속에는 확인 표시를 또 붙이지 않는다', () => {
    const a = todoAppt('a1', '2026-12-13T05:00:00.000Z');
    const b = todoAppt('a2', '2026-12-14T05:00:00.000Z');
    const { pick } = summarizeTodos({ proposals: [], appointments: [a, b], today: TODAY });
    expect(needsMark(a, TODAY, pick)).toBe(false);
    expect(needsMark(b, TODAY, pick)).toBe(true);
    expect(needsMark(appt({ id: 'a3' }), TODAY, pick)).toBe(false);
  });

  it(`처음에는 ${VISIBLE_APPOINTMENTS}개까지만, 펼치면 전부`, () => {
    const list = [1, 2, 3, 4, 5];
    expect(splitAppointments(list, false)).toEqual({ shown: [1, 2], hidden: 3 });
    expect(splitAppointments(list, true)).toEqual({ shown: list, hidden: 0 });
    expect(splitAppointments([1, 2], false)).toEqual({ shown: [1, 2], hidden: 0 });
    expect(splitAppointments([], false)).toEqual({ shown: [], hidden: 0 });
  });
});

describe('제안 요약 한 줄', () => {
  it('둘 다 0이면 숨기고, 하나라도 있으면 보인다', () => {
    expect(proposalLine(0, 0)).toBeNull();
    expect(proposalLine(1, 0)).toBe('받은 제안 1건 · 보낸 제안 0건');
    expect(proposalLine(0, 2)).toBe('받은 제안 0건 · 보낸 제안 2건');
  });
});
