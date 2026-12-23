/**
 * 하루 한 번 알림(후보 도착, 제보한 행사 등록)과 티켓 검수 결과 알림
 */
import type { INestApplication } from '@nestjs/common';
import { DailyAlertsService } from '../src/notifications/daily-alerts.service';
import { adminToken, auth, http, resetDb, startApp, TestClock } from './helpers';
import { fixtures, kst } from './appointment-fixtures';

let app: INestApplication;
let f: ReturnType<typeof fixtures>;
const clock = new TestClock();

beforeAll(async () => {
  app = await startApp(clock, false, () => 0.99);
  f = fixtures(app);
});
beforeEach(async () => {
  clock.current = kst('2026-11-07T12:00:00');
  await resetDb(app);
  await f.prisma.policyValue.create({ data: { key: 'SESSION_TTL_DAYS', value: 365, effectiveFrom: kst('2026-01-01T00:00:00') } });
  await f.prisma.policyValue.create({ data: { key: 'ADMIN_SESSION_TTL_HOURS', value: 24 * 365, effectiveFrom: kst('2026-01-01T00:00:00') } });
});
afterAll(async () => {
  await app.close();
});

const run = (at: string) => {
  clock.current = kst(at);
  return app.get(DailyAlertsService).run();
};
type Note = { kind: string; body: string; eventId: string | null };
const notes = async (token: string, kind: string) =>
  ((await http(app).get('/me/notifications').set(auth(token)).expect(200)).body.items as Note[]).filter((n) => n.kind === kind);

test('알림을 신청하면 저녁 6시에 새 후보가 있을 때만 하루 한 번 알린다', async () => {
  const ev = await f.createEvent();
  const a = await f.member('a');
  await f.ready(a, ev);
  await http(app).post(`/events/${ev.id}/wait-registrations`).set(auth(a.token)).send({ includeImmersionPlus: false }).expect(200);

  await run('2026-11-08T18:00:00'); // 후보 없음
  const b = await f.member('b');
  await f.ready(b, ev);
  await run('2026-11-08T18:30:00'); // 오늘은 이미 확인함
  await run('2026-11-09T12:00:00'); // 알림 시각이 아님
  expect(await notes(a.token, 'CANDIDATES_ARRIVED')).toHaveLength(0);

  await run('2026-11-09T18:00:00');
  await run('2026-11-09T18:01:00');
  await run('2026-11-10T18:00:00'); // 같은 후보로는 다시 알리지 않음
  const got = await notes(a.token, 'CANDIDATES_ARRIVED');
  expect(got).toHaveLength(1);
  expect(got[0]).toMatchObject({ eventId: ev.id });
  expect(got[0].body).toContain('1명');

  const c = await f.member('c');
  await f.ready(c, ev);
  await run('2026-11-11T18:00:00'); // 새 후보가 생기면 다시
  expect(await notes(a.token, 'CANDIDATES_ARRIVED')).toHaveLength(2);

  const d = await f.member('d');
  await f.ready(d, ev);
  await run('2026-12-10T18:00:00'); // 행사 3일 전(12/9)이 지나면 보내지 않음
  expect(await notes(a.token, 'CANDIDATES_ARRIVED')).toHaveLength(2);
});

test('제보한 행사가 등록되면 모아서 한 번 알리고, 이미 등록된 행사를 제보하면 알리지 않는다', async () => {
  const a = await f.member('a');
  const report = (token: string, n: number) =>
    http(app)
      .post('/event-reports')
      .set(auth(token))
      .send({ category: 'PERFORMANCE', name: `제보 행사 ${n}`, officialUrl: `https://example.com/report-${n}` })
      .expect(200);
  await report(a.token, 1);
  await report(a.token, 2);
  await run('2026-11-08T18:00:00');
  expect(await notes(a.token, 'EVENT_REGISTERED')).toHaveLength(0);

  await f.prisma.event.updateMany({ data: { status: 'REGISTERED' } });
  await run('2026-11-09T18:00:00');
  await run('2026-11-10T18:00:00');
  const got = await notes(a.token, 'EVENT_REGISTERED');
  expect(got).toHaveLength(1);
  expect(got[0].body).toContain('외 1개');

  const b = await f.member('b');
  await report(b.token, 1);
  await run('2026-11-11T18:00:00');
  expect(await notes(b.token, 'EVENT_REGISTERED')).toHaveLength(0);
});

test.each(['approve', 'reject'] as const)('티켓 검수 결과를 알린다: %s', async (action) => {
  const ev = await f.createEvent();
  const a = await f.member('a');
  await f.ready(a, ev);
  const v = await f.prisma.ticketVerification.findFirstOrThrow({ where: { userId: a.userId } });
  await f.prisma.ticketVerification.update({ where: { id: v.id }, data: { status: 'REVIEW_PENDING' } });
  const reviewer = await adminToken(app, 'REVIEWER', 'rev1');
  await http(app)
    .post(`/admin/ticket-reviews/${v.id}/${action}`)
    .set(auth(reviewer))
    .send(action === 'reject' ? { reason: 'UNREADABLE' } : {})
    .expect(200);

  const got = await notes(a.token, action === 'approve' ? 'TICKET_VERIFIED' : 'TICKET_FAILED');
  expect(got).toHaveLength(1);
  expect(got[0].eventId).toBe(ev.id);
  if (action === 'reject') expect(got[0].body).toContain('다시 캡처');
});
