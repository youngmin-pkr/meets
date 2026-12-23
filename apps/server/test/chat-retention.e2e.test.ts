/**
 * 보관 기간(180일)이 지난 대화 지우기
 */
import type { INestApplication } from '@nestjs/common';
import { ChatRetentionService } from '../src/chat/chat-retention.service';
import { auth, http, resetDb, startApp, TestClock } from './helpers';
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
});
afterAll(async () => {
  await app.close();
});

const DAY = 24 * 60 * 60 * 1000;
const END = kst('2026-12-13T12:00:00'); // 약속이 취소된 것으로 둘 시각
const run = (daysAfterEnd: number) => {
  clock.current = new Date(END.getTime() + daysAfterEnd * DAY);
  return app.get(ChatRetentionService).run();
};

/** 메시지 두 개(오래된 것, 나중 것)가 있는 약속 */
async function chat() {
  const { ev, members } = await f.setup(['a', 'b']);
  const [a, b] = members;
  const appointmentId = await f.appoint(a, b, ev);
  await f.prisma.chatMessage.deleteMany({ where: { appointmentId } });
  for (const [body, createdAt] of [
    ['처음', kst('2026-11-08T12:00:00')],
    ['나중', new Date(END.getTime() - 1000)],
  ] as const) {
    await f.prisma.chatMessage.create({ data: { appointmentId, senderId: a.userId, kind: 'TEXT', body, createdAt } });
  }
  return { a, b, appointmentId };
}
const cancelled = (id: string) => f.prisma.appointment.update({ where: { id }, data: { status: 'CANCELLED', endedAt: END } });
const bodies = async (appointmentId: string) =>
  (await f.prisma.chatMessage.findMany({ where: { appointmentId }, orderBy: { createdAt: 'asc' } })).map((m) => m.body);

test('닫힌 채팅은 닫히고 180일이 지나면 모두 지운다', async () => {
  const { appointmentId } = await chat();
  await cancelled(appointmentId);
  expect(await run(179)).toBe(0); // '처음'은 180일이 넘었지만 닫힌 지 얼마 안 됨
  expect(await bodies(appointmentId)).toEqual(['처음', '나중']);
  expect(await run(181)).toBe(2);
  expect(await bodies(appointmentId)).toEqual([]);
});

test('계속 열려 있는 채팅은 180일이 지난 메시지만 지운다', async () => {
  const { appointmentId } = await chat();
  await f.prisma.appointment.update({ where: { id: appointmentId }, data: { status: 'ENDED', chatExtended: true } });
  expect(await run(100)).toBe(0);
  expect(await run(160)).toBe(1);
  expect(await bodies(appointmentId)).toEqual(['나중']);
});

test('신고가 처리 중이면 남기고, 처리가 끝나고 180일이 지나면 지운다', async () => {
  const { a, b, appointmentId } = await chat();
  await http(app)
    .post('/reports')
    .set(auth(b.token))
    .send({ appointmentId, category: 'STALKING', detail: '계속 연락했어요', alsoBlock: false })
    .expect(201);
  await cancelled(appointmentId);
  await f.prisma.chatMessage.deleteMany({ where: { appointmentId, kind: 'SYSTEM' } });
  expect(await run(400)).toBe(0);

  await f.prisma.report.updateMany({ where: { targetId: a.userId }, data: { status: 'CLOSED', resolvedAt: new Date(END.getTime() + 300 * DAY) } });
  expect(await run(400)).toBe(0); // 처리한 지 100일
  expect(await run(481)).toBe(2);
});

test('채팅 화면에 보관 기간을 알려 준다', async () => {
  const { a, appointmentId } = await chat();
  const res = await http(app).get(`/appointments/${appointmentId}/chat`).set(auth(a.token)).expect(200);
  expect(res.body.retentionDays).toBe(180);
});
