/**
 * 데모 운영 콘솔의 행사 관리가 서버와 같은 규칙으로 동작하는지 확인합니다.
 */
import { ADMIN_ROLES, opsMenuFor, type EventInput } from '@meets/shared';
import { ApiError } from '../src/apiTypes';
import { emptyEventForm, formFromEvent } from '../src/ops/eventForm';
import { createDemoOpsBackend, DEMO_OPS_PASSWORD } from '../src/ops/opsDemo';

const NOW = () => new Date('2026-12-22T03:00:00Z');
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as ApiError).code;

async function as(who: 'reviewer' | 'report' | 'event' | 'admin') {
  const ops = createDemoOpsBackend({ now: NOW });
  await ops.login(who, DEMO_OPS_PASSWORD);
  return ops;
}

const input = (over: Partial<EventInput> = {}): EventInput => ({
  name: '새 예시 행사',
  type: 'CONCERT',
  venue: '예시 홀',
  officialUrl: 'https://example.com/new',
  ticketRequired: true,
  days: [{ date: '2027-02-01', startTime: '11:00', endTime: '20:00', segments: [] }],
  meetingSpots: [{ name: '정문 앞', isPublicPlace: true }],
  ...over,
});

test('행사 관리 메뉴는 행사 담당과 관리자에게만 보인다', () => {
  expect(ADMIN_ROLES.filter((r) => opsMenuFor(r).includes('EVENTS'))).toEqual(['EVENT_MANAGER', 'ADMIN']);
});

test('검수자와 신고 담당은 행사를 다룰 수 없다', async () => {
  for (const who of ['reviewer', 'report'] as const) {
    const ops = await as(who);
    expect(await codeOf(ops.eventList())).toBe('FORBIDDEN');
    expect(await codeOf(ops.createEvent(input()))).toBe('FORBIDDEN');
    expect(await codeOf(ops.approveEvent('e2'))).toBe('FORBIDDEN');
  }
});

test('등록하면 목록에 생기고, 같은 공식 링크는 거절한다', async () => {
  const ops = await as('event');
  const created = await ops.createEvent(input());
  expect(created.status).toBe('REGISTERED');
  expect((await ops.eventList())[0].id).toBe(created.id);
  expect(await codeOf(ops.createEvent(input({ officialUrl: 'https://www.example.com/new/' })))).toBe('EVENT_DUPLICATE');
});

test('공개된 만날 장소가 없으면 저장할 수 없다', async () => {
  const ops = await as('event');
  expect(await codeOf(ops.createEvent(input({ meetingSpots: [{ name: '뒷골목', isPublicPlace: false }] })))).toBe('EVENT_INVALID');
});

test('일정을 바꾸면 확인을 받고, 확인하면 변경됨이 된다', async () => {
  const ops = await as('event');
  const form = formFromEvent(await ops.eventDetail('e3'));
  const moved: EventInput = { ...form, type: form.type!, days: form.days.map((d) => ({ ...d, endTime: '21:00' })) };
  const error = (await ops.updateEvent('e3', moved, false).catch((e: unknown) => e)) as ApiError;
  expect(error.code).toBe('CONFIRM_REQUIRED');
  expect(error.detail).toEqual({ affectedAppointments: 2 });
  expect((await ops.eventDetail('e3')).status).toBe('REGISTERED');
  expect((await ops.updateEvent('e3', moved, true)).status).toBe('CHANGED');
});

test('이름만 고치면 확인 없이 저장하고 상태는 그대로', async () => {
  const ops = await as('event');
  const form = formFromEvent(await ops.eventDetail('e3'));
  const saved = await ops.updateEvent('e3', { ...form, type: form.type!, name: '행사 A 앙코르' }, false);
  expect(saved).toMatchObject({ status: 'REGISTERED', name: '행사 A 앙코르' });
});

test('제보 검수: 검수 시작 → 내용을 채워 승인. 순서를 건너뛸 수 없다', async () => {
  const ops = await as('event');
  expect(await codeOf(ops.approveEvent('e1'))).toBe('EVENT_INCOMPLETE');
  await ops.startEventReview('e1');
  expect(await codeOf(ops.startEventReview('e1'))).toBe('INVALID_TRANSITION');
  await ops.updateEvent('e1', input({ officialUrl: 'https://example.com/popup' }), false);
  await ops.approveEvent('e1');
  expect((await ops.eventDetail('e1')).status).toBe('REGISTERED');
  expect(await codeOf(ops.rejectEvent('e1', '개인 모임'))).toBe('INVALID_TRANSITION');
});

test('반려는 사유가 필요하고, 반려한 행사는 고칠 수 없다', async () => {
  const ops = await as('admin');
  expect(await codeOf(ops.rejectEvent('e2', '  '))).toBe('REASON_REQUIRED');
  await ops.rejectEvent('e2', '개인 모임');
  expect(await ops.eventDetail('e2')).toMatchObject({ status: 'REJECTED', statusReason: '개인 모임' });
  expect(await codeOf(ops.updateEvent('e2', input(), false))).toBe('EVENT_CLOSED');
});

test('새 행사 칸은 유형이 비어 있고, 상세에서 옮긴 값에는 서버가 모르는 값이 없다', async () => {
  expect(emptyEventForm().type).toBeNull();
  const form = formFromEvent(await (await as('event')).eventDetail('e3'));
  expect(Object.keys(form).sort()).toEqual(['days', 'meetingSpots', 'name', 'officialUrl', 'ticketRequired', 'type', 'venue']);
});

test('취소는 행사 담당이 제안하고 관리자가 확정한다', async () => {
  const ops = await as('event');
  await ops.proposeEventCancel('e3', '주최 측 취소 공지');
  expect(await codeOf(ops.proposeEventCancel('e3', '또 제안'))).toBe('APPROVAL_INVALID');
  const pending = (await ops.eventDetail('e3')).pendingCancel!;
  expect(await codeOf(ops.confirmEventCancel(pending.approvalId))).toBe('FORBIDDEN');

  await ops.login('admin', DEMO_OPS_PASSWORD);
  expect((await ops.eventList()).find((e) => e.id === 'e3')?.cancelPending).toBe(true);
  expect(await codeOf(ops.proposeEventCancel('e3', '관리자 제안'))).toBe('FORBIDDEN');
  await ops.confirmEventCancel(pending.approvalId);
  expect(await ops.eventDetail('e3')).toMatchObject({ status: 'CANCELLED', pendingCancel: null });
  expect(await codeOf(ops.confirmEventCancel(pending.approvalId))).toBe('APPROVAL_INVALID');
});

test('되돌리면 행사는 그대로이고 새로 제안할 수 있다. 사유가 필요하다', async () => {
  const ops = await as('admin');
  expect(await codeOf(ops.declineEventCancel('cx-e4', '짧음'))).toBe('REASON_REQUIRED');
  await ops.declineEventCancel('cx-e4', '공지를 확인할 수 없음');
  expect(await ops.eventDetail('e4')).toMatchObject({ status: 'CHANGED', pendingCancel: null });
  await ops.login('event', DEMO_OPS_PASSWORD);
  await ops.proposeEventCancel('e4', '다시 확인한 공지');
  expect((await ops.eventDetail('e4')).pendingCancel?.proposedByMe).toBe(true);
});

test('검수 중인 행사는 취소를 제안할 수 없다', async () => {
  expect(await codeOf((await as('event')).proposeEventCancel('e2', '취소 공지'))).toBe('INVALID_TRANSITION');
});
