/**
 * 계정 탈퇴: 약속·제안·일행 정리, 개인정보 삭제, 재가입 조건
 */
import type { INestApplication } from '@nestjs/common';
import { adminToken, ALL_TERMS, auth, fakeToken, http, resetDb, startApp, TestClock } from './helpers';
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
});
afterAll(async () => {
  await app.close();
});

const get = (t: string, path: string) => http(app).get(path).set(auth(t));
const post = (t: string, path: string, body: object = {}) => http(app).post(path).set(auth(t)).send(body);
const identity = (person: string) => http(app).post('/auth/identity').send({ verificationToken: fakeToken(person, '2000-01-01'), agreedTerms: ALL_TERMS });

test('약속·제안을 끝내고 본인 정보를 지우며, 상대에게는 이유 없이 알린다', async () => {
  const { ev, members } = await f.setup(['a', 'b', 'c']);
  const [a, b, c] = members;
  const appointmentId = await f.appoint(a, b, ev);
  const proposalId = await f.propose(c, a, ev, 1);

  expect((await get(a.token, '/me/withdrawal').expect(200)).body).toEqual({ appointments: 1, parties: 0, proposals: 1 });
  await post(a.token, '/me/withdrawal').expect(200);
  await get(a.token, '/me').expect(401);

  expect((await f.prisma.user.findUniqueOrThrow({ where: { id: a.userId } }))).toMatchObject({ status: 'WITHDRAWN', nickname: '탈퇴한 사용자', nicknameKey: null, avatarColor: null });
  expect(await f.prisma.identityVerification.findUniqueOrThrow({ where: { userId: a.userId } })).toMatchObject({ birthDate: null, gender: null });
  expect(await f.prisma.preference.count({ where: { userId: a.userId } })).toBe(0);
  expect(await f.prisma.notification.count({ where: { userId: a.userId } })).toBe(0);
  expect((await f.prisma.proposal.findUniqueOrThrow({ where: { id: proposalId } })).status).toBe('CANCELLED');
  // 티켓 중복 확인용 값은 남는다
  expect(await f.prisma.ticketHash.count({ where: { verification: { userId: a.userId } } })).toBe(1);

  const theirs = (await get(b.token, `/appointments/${appointmentId}`).expect(200)).body;
  expect(theirs.status).toBe('CANCELLED');
  expect(theirs.counterpart.nickname).toBe('탈퇴한 사용자');
  const note = ((await get(b.token, '/me/notifications').expect(200)).body.items as Array<{ kind: string; body: string }>).find((n) => n.kind === 'APPOINTMENT_CANCELLED')!;
  expect(note.body).not.toContain('탈퇴');
});

test('일행에서 빠지고 남은 사람에게 알린다', async () => {
  const { ev, members } = await f.setup(['a', 'b', 'c']);
  const [a, b, c] = members;
  const party = (await post(a.token, `/events/${ev.id}/party`).expect(201)).body;
  const token = party.invite.url.split('/party-invite/')[1];
  await post(b.token, `/party-invites/${token}/join`).expect(200);
  // 입력을 마친 두 명이면 시작되어 링크가 닫히므로, 셋째는 직접 넣습니다.
  await f.prisma.partyMember.create({ data: { partyId: party.id, eventId: ev.id, userId: c.userId, joinedAt: clock.current } });

  expect((await get(a.token, '/me/withdrawal').expect(200)).body.parties).toBe(1);
  await post(a.token, '/me/withdrawal').expect(200);

  expect(await f.prisma.partyMember.count({ where: { userId: a.userId, active: true } })).toBe(0);
  expect((await f.prisma.party.findUniqueOrThrow({ where: { id: party.id } })).leaderId).toBe(b.userId);
  const kinds = ((await get(b.token, '/me/notifications').expect(200)).body.items as Array<{ kind: string }>).map((n) => n.kind);
  expect(kinds).toContain('PARTY_MEMBER_LEFT');
});

test('신고나 차단을 받은 적이 없으면 새 계정으로 다시 가입하고, 같은 티켓을 다시 쓸 수 있다', async () => {
  const { members } = await f.setup(['a']);
  const [a] = members;
  await post(a.token, '/me/withdrawal').expect(200);

  const res = await identity('a').expect(200);
  expect(res.body).toMatchObject({ outcome: 'SIGNED_UP', nextStep: 'PROFILE' });
  expect((await f.prisma.identityVerification.findMany())[0].userId).not.toBe(a.userId);
  expect(await f.prisma.ticketHash.count()).toBe(0);
});

test.each(['block', 'report'] as const)('%s를 받은 적이 있으면 다시 가입할 수 없다 (탈퇴 뒤에 들어온 것 포함)', async (how) => {
  const { ev, members } = await f.setup(['a', 'b']);
  const [a, b] = members;
  const appointmentId = await f.appoint(a, b, ev);
  await post(a.token, '/me/withdrawal').expect(200);

  if (how === 'block') await post(b.token, "/blocks/from-chat", { appointmentId }).expect(200);
  else await post(b.token, '/reports', { appointmentId, category: 'STALKING', detail: '계속 연락했어요', alsoBlock: false }).expect(201);

  expect((await identity('a').expect(200)).body).toEqual({ outcome: 'ACCOUNT_UNAVAILABLE' });
});

test('정지된 계정은 탈퇴할 수 없고, 정지가 확정되면 일행에서도 빠진다', async () => {
  const { ev, members } = await f.setup(['a', 'b', 'c']);
  const [a, b, c] = members;
  const appointmentId = await f.appoint(a, b, ev);
  const party = (await post(a.token, `/events/${ev.id}/party`).expect(201)).body;
  await post(c.token, `/party-invites/${party.invite.url.split('/party-invite/')[1]}/join`).expect(200);

  const rm = await adminToken(app, 'REPORT_MANAGER', 'rm1');
  const admin = await adminToken(app, 'ADMIN', 'adm1');
  const reportId = (await post(b.token, '/reports', { appointmentId, category: 'STALKING', detail: '계속 연락했어요', alsoBlock: false }).expect(201)).body.id;
  await post(rm, `/admin/reports/${reportId}/claim`).expect(200);
  const approvalId = (await post(rm, `/admin/reports/${reportId}/suspension-proposals`, { reason: '확인한 사유예요' }).expect(201)).body.approvalId;
  await post(admin, `/admin/user-suspensions/${approvalId}/confirm`).expect(200);

  expect(await f.prisma.partyMember.count({ where: { userId: a.userId, active: true } })).toBe(0);
  expect((await f.prisma.party.findUniqueOrThrow({ where: { id: party.id } })).status).toBe('DISBANDED');
  await post(a.token, '/me/withdrawal').expect(401);
  expect((await f.prisma.user.findUniqueOrThrow({ where: { id: a.userId } })).status).toBe('SUSPENDED');
});
