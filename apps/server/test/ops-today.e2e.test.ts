/**
 * 12-1단계: 운영 콘솔 '오늘 할 일'
 * - 내 역할이 처리할 수 있는 일감만 보이고, 처리 순서(도움 요청 > 청소년 > 일반 > 인증 검수)를 지킨다.
 */
import { type INestApplication } from '@nestjs/common';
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

async function allRoles() {
  return {
    reviewer: await adminToken(app, 'REVIEWER', 'rev1'),
    reportMgr: await adminToken(app, 'REPORT_MANAGER', 'rm1'),
    eventMgr: await adminToken(app, 'EVENT_MANAGER', 'evm1'),
    admin: await adminToken(app, 'ADMIN', 'adm1'),
  };
}
const today = (token: string) => http(app).get('/admin/today').set(auth(token));
const kindsOf = (body: { tasks: Array<{ kind: string }> }) => body.tasks.map((t) => t.kind);

test('로그인하지 않았거나 일반 사용자는 볼 수 없다', async () => {
  await http(app).get('/admin/today').expect(401);
  const { members } = await f.setup(['a', 'b']);
  await http(app).get('/admin/today').set(auth(members[0].token)).expect(401);
});

test('일감이 없으면 건수는 0이고, 역할마다 처리할 수 있는 일감만 처리 순서대로 보인다', async () => {
  const t = await allRoles();
  const expected: Array<[string, string[]]> = [
    [t.reviewer, ['TICKET']],
    [t.reportMgr, ['HELP', 'TEEN', 'GENERAL']],
    [t.eventMgr, []],
    [t.admin, ['HELP', 'TEEN', 'GENERAL', 'TICKET']],
  ];
  for (const [token, kinds] of expected) {
    const res = await today(token).expect(200);
    expect(kindsOf(res.body)).toEqual(kinds);
    for (const task of res.body.tasks) expect(task).toMatchObject({ count: 0, oldestAt: null });
  }
});

test('대기 중인 인증 검수와 신고 건수를 세고, 끝난 인증은 세지 않는다', async () => {
  const t = await allRoles();
  const { ev, members } = await f.setup(['a', 'b', 'c']);
  const make = (userId: string, status: 'REVIEW_PENDING' | 'REVERIFYING' | 'VERIFIED') =>
    f.prisma.ticketVerification.create({
      data: { userId, eventId: ev.id, kind: 'TICKET', status, admissibleDayIds: [] },
    });
  await make(members[0].userId, 'REVIEW_PENDING');
  await make(members[1].userId, 'REVERIFYING');
  await make(members[2].userId, 'VERIFIED');

  const reviewer = await today(t.reviewer).expect(200);
  expect(reviewer.body.tasks).toEqual([expect.objectContaining({ kind: 'TICKET', label: '인증 검수', count: 2 })]);
  expect(reviewer.body.tasks[0].oldestAt).toEqual(expect.any(String));

  const admin = await today(t.admin).expect(200);
  expect(admin.body.tasks.find((x: { kind: string }) => x.kind === 'TICKET').count).toBe(2);
  expect(admin.body.tasks.find((x: { kind: string }) => x.kind === 'GENERAL').count).toBe(0);
});

test('오늘 할 일에는 사람 이름이나 내용이 들어 있지 않고, 열람은 기록된다', async () => {
  const t = await allRoles();
  const res = await today(t.reportMgr).expect(200);
  expect(Object.keys(res.body).sort()).toEqual(['role', 'tasks']);
  const rows = await f.prisma.auditLog.findMany({ where: { action: 'TODAY_VIEW' } });
  expect(rows).toHaveLength(1);
});
