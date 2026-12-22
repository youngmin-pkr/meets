/**
 * 12-4단계: 정책 값 변경 (두 명 확인)
 */
import type { INestApplication } from '@nestjs/common';
import { PolicyService } from '../src/policy/policy.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { adminToken, auth, http, resetDb, startApp, TestClock } from './helpers';

let app: INestApplication;
let prisma: PrismaService;
const clock = new TestClock();

beforeAll(async () => {
  app = await startApp(clock);
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  await resetDb(app);
});
afterAll(async () => {
  await app.close();
});

const current = (key: 'REPORT_RESTRICT_DAYS') => app.get(PolicyService).getNumber(key);
const admins = async () => [await adminToken(app, 'ADMIN', 'boss'), await adminToken(app, 'ADMIN', 'boss2')];
const propose = (token: string, value: unknown, key = 'REPORT_RESTRICT_DAYS', reason = '제한 기간을 늘려요') =>
  http(app).post(`/admin/policies/${key}/proposals`).set(auth(token)).send({ value, reason });
const itemOf = (body: { items: { key: string; value: number; pending: { approvalId: string } | null }[] }) =>
  body.items.find((i) => i.key === 'REPORT_RESTRICT_DAYS')!;
const confirm = (token: string, id: string) => http(app).post(`/admin/policy-changes/${id}/confirm`).set(auth(token));
const decline = (token: string, id: string, reason: string) => http(app).post(`/admin/policy-changes/${id}/decline`).set(auth(token)).send({ reason });

test('관리자만 볼 수 있고 바꿀 수 있다', async () => {
  for (const role of ['REVIEWER', 'REPORT_MANAGER', 'EVENT_MANAGER'] as const) {
    const token = await adminToken(app, role, role.toLowerCase());
    await http(app).get('/admin/policies').set(auth(token)).expect(403);
    await propose(token, 10).expect(403);
  }
  await http(app).get('/admin/policies').expect(401);
});

test('다른 관리자가 확정해야 새 값이 적용되고, 이력과 기록이 남는다', async () => {
  const [a, b] = await admins();
  const id = itemOf((await propose(a, 10).expect(201)).body).pending!.approvalId;
  expect(await current('REPORT_RESTRICT_DAYS')).toBe(7);
  expect((await confirm(a, id).expect(409)).body.code).toBe('APPROVAL_INVALID');

  const done = (await confirm(b, id).expect(200)).body;
  expect(itemOf(done)).toMatchObject({ value: 10, pending: null });
  expect(done.history).toMatchObject([{ key: 'REPORT_RESTRICT_DAYS', oldValue: 7, newValue: 10 }]);
  expect(await current('REPORT_RESTRICT_DAYS')).toBe(10);
  await confirm(b, id).expect(409);
  await decline(b, id, '이미 확정된 제안').expect(409);

  const actions = (await prisma.auditLog.findMany()).map((l) => l.action);
  expect(actions).toEqual(expect.arrayContaining(['POLICY_CHANGE_PROPOSE', 'POLICY_CHANGE_CONFIRM']));
});

test('같은 시각에 두 번 바꿔도 마지막 값이 쓰인다', async () => {
  const [a, b] = await admins();
  for (const value of [10, 20]) {
    const id = itemOf((await propose(a, value).expect(201)).body).pending!.approvalId;
    await confirm(b, id).expect(200);
  }
  expect(await current('REPORT_RESTRICT_DAYS')).toBe(20);
});

test('되돌리면 값은 그대로이고 새로 제안할 수 있다', async () => {
  const [a, b] = await admins();
  const id = itemOf((await propose(a, 10).expect(201)).body).pending!.approvalId;
  await propose(b, 20).expect(409);
  expect((await decline(b, id, '짧음').expect(400)).body.code).toBe('REASON_REQUIRED');
  expect(itemOf((await decline(b, id, '지금 값이 적당해요').expect(200)).body).pending).toBeNull();
  expect(await current('REPORT_RESTRICT_DAYS')).toBe(7);
  await confirm(b, id).expect(409);
  await propose(b, 20).expect(201);
});

test('범위를 벗어난 값, 같은 값, 잠긴 값, 없는 값, 짧은 사유는 거절한다', async () => {
  const [a] = await admins();
  for (const value of [0, 91, 7]) expect((await propose(a, value).expect(400)).body.code).toBe('POLICY_VALUE_INVALID');
  await propose(a, 1.5).expect(400);
  await propose(a, '10').expect(400);
  expect((await propose(a, 19, 'ADULT_MIN_AGE').expect(400)).body.code).toBe('POLICY_VALUE_INVALID');
  await propose(a, 1, 'NO_SUCH_KEY').expect(404);
  expect((await propose(a, 10, 'REPORT_RESTRICT_DAYS', '짧음').expect(400)).body.code).toBe('REASON_REQUIRED');
  expect(await prisma.adminApproval.count()).toBe(0);
});
