/**
 * 12-5단계: 운영자 권한 (주는 일은 두 명 확인, 거두는 일은 한 명)
 */
import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { adminToken, auth, http, resetDb, startApp, TestClock } from './helpers';

let app: INestApplication;
let prisma: PrismaService;

beforeAll(async () => {
  app = await startApp(new TestClock());
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  await resetDb(app);
});
afterAll(async () => {
  await app.close();
});

const PW = 'test-password-123';
const TEMP = 'temp-password-1';
const NEW = 'my-own-password-1';
const admins = async () => [await adminToken(app, 'ADMIN', 'boss'), await adminToken(app, 'ADMIN', 'boss2')];
const idOf = async (loginId: string) => (await prisma.adminUser.findUniqueOrThrow({ where: { loginId } })).id;
const grant = (token: string, body: Record<string, unknown>) =>
  http(app).post('/admin/admins/grants').set(auth(token)).send({ reason: '새 담당자 합류', ...body });
const createBody = { action: 'CREATE', loginId: 'newbie', role: 'REVIEWER', password: TEMP };
const confirm = (token: string, id: string) => http(app).post(`/admin/admin-grants/${id}/confirm`).set(auth(token));
const decline = (token: string, id: string) => http(app).post(`/admin/admin-grants/${id}/decline`).set(auth(token)).send({ reason: '필요 없는 계정' });
const deactivate = (token: string, id: string) => http(app).post(`/admin/admins/${id}/deactivate`).set(auth(token)).send({ reason: '담당 업무 종료' });
const login = (loginId: string, password: string) => http(app).post('/admin/auth/login').send({ loginId, password });
const approve = async (a: string, b: string, body: Record<string, unknown>) => {
  const res = await grant(a, body).expect(201);
  await confirm(b, res.body.pending[0].approvalId).expect(200);
};

test('관리자만 계정을 보고 바꿀 수 있다', async () => {
  for (const role of ['REVIEWER', 'REPORT_MANAGER', 'EVENT_MANAGER'] as const) {
    const token = await adminToken(app, role, role.toLowerCase());
    await http(app).get('/admin/admins').set(auth(token)).expect(403);
    await grant(token, createBody).expect(403);
    await deactivate(token, await idOf(role.toLowerCase())).expect(403);
  }
});

test('새 계정은 다른 관리자가 확정해야 생기고, 처음에는 비밀번호부터 바꿔야 한다', async () => {
  const [a, b] = await admins();
  const res = await grant(a, createBody).expect(201);
  expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  const id = res.body.pending[0].approvalId;
  await login('newbie', TEMP).expect(401);
  expect((await confirm(a, id).expect(409)).body.code).toBe('APPROVAL_INVALID');
  await confirm(b, id).expect(200);
  // 처리된 제안에는 비밀번호 해시가 남지 않습니다.
  expect((await prisma.adminApproval.findUniqueOrThrow({ where: { id } })).payload).toEqual({ action: 'CREATE', role: 'REVIEWER' });

  const first = await login('newbie', TEMP).expect(200);
  expect(first.body.mustChangePassword).toBe(true);
  const other = (await login('newbie', TEMP).expect(200)).body.token;
  const token = first.body.token;
  expect((await http(app).get('/admin/today').set(auth(token)).expect(403)).body.code).toBe('PASSWORD_CHANGE_REQUIRED');
  const change = (currentPassword: string, newPassword: string) =>
    http(app).post('/admin/password').set(auth(token)).send({ currentPassword, newPassword });
  await change('wrong-password', NEW).expect(400);
  await change(TEMP, 'short').expect(400);
  await change(TEMP, TEMP).expect(400);
  await change(TEMP, NEW).expect(200);
  await http(app).get('/admin/today').set(auth(token)).expect(200);
  await http(app).get('/admin/today').set(auth(other)).expect(401);
  await login('newbie', TEMP).expect(401);
  await login('newbie', NEW).expect(200);

  const logs = await prisma.auditLog.findMany();
  expect(logs.map((l) => l.action)).toEqual(expect.arrayContaining(['ADMIN_GRANT_PROPOSE', 'ADMIN_GRANT_CONFIRM', 'ADMIN_PASSWORD_CHANGE']));
  expect(JSON.stringify(logs)).not.toContain(TEMP);
  expect(JSON.stringify(logs)).not.toContain(NEW);
});

test('되돌리면 계정이 생기지 않고, 같은 아이디는 제안이 겹치지 않는다', async () => {
  const [a, b] = await admins();
  const id = (await grant(a, createBody).expect(201)).body.pending[0].approvalId;
  await grant(b, createBody).expect(409);
  await decline(b, id).expect(200);
  await confirm(b, id).expect(409);
  expect(await prisma.adminUser.count({ where: { loginId: 'newbie' } })).toBe(0);
  expect((await prisma.adminApproval.findUniqueOrThrow({ where: { id } })).payload).not.toHaveProperty('passwordHash');
});

test('잘못된 입력은 거절한다', async () => {
  const [a] = await admins();
  expect((await grant(a, { ...createBody, password: 'short' }).expect(400)).body.code).toBe('PASSWORD_INVALID');
  await grant(a, { ...createBody, loginId: '한글아이디' }).expect(409);
  await grant(a, { ...createBody, loginId: 'boss2' }).expect(409);
  await grant(a, { ...createBody, role: 'OWNER' }).expect(400);
  await grant(a, { action: 'CREATE', loginId: 'newbie', password: TEMP }).expect(409);
  expect((await grant(a, { ...createBody, reason: '짧음' }).expect(400)).body.code).toBe('REASON_REQUIRED');
  await grant(a, { action: 'ROLE', loginId: 'boss', role: 'REVIEWER' }).expect(409);
  await grant(a, { action: 'ROLE', loginId: 'nobody', role: 'REVIEWER' }).expect(404);
  expect(await prisma.adminApproval.count()).toBe(0);
});

test('역할 바꾸기와 다시 켜기는 두 명, 끄기는 한 명이 바로 하고 로그인이 풀린다', async () => {
  const [a, b] = await admins();
  const staff = await adminToken(app, 'REVIEWER', 'staff');
  const staffId = await idOf('staff');

  await approve(a, b, { action: 'ROLE', loginId: 'staff', role: 'EVENT_MANAGER' });
  await http(app).get('/admin/events').set(auth(staff)).expect(401);
  const again = (await login('staff', PW).expect(200)).body.token;
  await http(app).get('/admin/events').set(auth(again)).expect(200);

  await deactivate(a, staffId).expect(200);
  await http(app).get('/admin/events').set(auth(again)).expect(401);
  await login('staff', PW).expect(401);
  await deactivate(a, staffId).expect(409);

  await approve(a, b, { action: 'REACTIVATE', loginId: 'staff' });
  await login('staff', PW).expect(200);
  await http(app).get('/admin/events').set(auth(again)).expect(401);
});

test('관리자는 2명 아래로 줄일 수 없고, 자기 계정은 끌 수 없다', async () => {
  const [a, b] = await admins();
  await deactivate(a, await idOf('boss')).expect(409);
  await deactivate(a, await idOf('boss2')).expect(409);
  await grant(a, { action: 'ROLE', loginId: 'boss2', role: 'REVIEWER' }).expect(409);

  // 비밀번호를 아직 안 바꾼 관리자는 수에 넣지 않습니다.
  await approve(a, b, { action: 'CREATE', loginId: 'boss3', role: 'ADMIN', password: TEMP });
  await deactivate(a, await idOf('boss2')).expect(409);
  await prisma.adminUser.update({ where: { loginId: 'boss3' }, data: { mustChangePassword: false } });
  await deactivate(a, await idOf('boss2')).expect(200);
  await http(app).get('/admin/admins').set(auth(b)).expect(401);
});

test('제안한 사람의 계정이 꺼지면 확정할 수 없다. 자기 역할 제안은 자기가 확정할 수 없다', async () => {
  const [a, b] = await admins();
  const c = await adminToken(app, 'ADMIN', 'boss3');
  const self = (await grant(a, { action: 'ROLE', loginId: 'boss2', role: 'REVIEWER' }).expect(201)).body.pending[0].approvalId;
  await confirm(b, self).expect(409);
  await decline(c, self).expect(200);

  const id = (await grant(a, createBody).expect(201)).body.pending[0].approvalId;
  await adminToken(app, 'ADMIN', 'boss4');
  await deactivate(c, await idOf('boss')).expect(200);
  expect((await confirm(b, id).expect(409)).body.code).toBe('APPROVAL_INVALID');
});
