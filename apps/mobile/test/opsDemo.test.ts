/**
 * 운영 콘솔 데모 서버가 실제 서버와 같은 권한 규칙으로 동작하는지 확인합니다.
 */
import { ApiError } from '../src/apiTypes';
import { createDemoOpsBackend, DEMO_OPS_PASSWORD } from '../src/ops/opsDemo';
import { waitedText } from '../src/ops/opsFormat';

const NOW = () => new Date('2026-11-07T03:00:00Z');
const LOGIN = { reviewer: 'reviewer', reportMgr: 'report', eventMgr: 'event', admin: 'admin' } as const;

async function loggedIn(who: keyof typeof LOGIN) {
  const ops = createDemoOpsBackend({ now: NOW });
  await ops.login(LOGIN[who], DEMO_OPS_PASSWORD);
  return ops;
}
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as ApiError).code;

describe('로그인', () => {
  test('아이디가 틀려도 비밀번호가 틀려도 같은 안내를 한다', async () => {
    const ops = createDemoOpsBackend({ now: NOW });
    const a = (await ops.login('nobody', DEMO_OPS_PASSWORD).catch((e: unknown) => e)) as ApiError;
    const b = (await ops.login('admin', 'wrong').catch((e: unknown) => e)) as ApiError;
    expect(a.code).toBe('ADMIN_LOGIN_FAILED');
    expect(b.message).toBe(a.message);
  });

  test('로그인 전에는 아무것도 볼 수 없고, 로그아웃하면 다시 막힌다', async () => {
    const ops = createDemoOpsBackend({ now: NOW });
    expect(await codeOf(ops.today())).toBe('UNAUTHORIZED');
    await ops.login('admin', DEMO_OPS_PASSWORD);
    await expect(ops.today()).resolves.toBeDefined();
    ops.logout();
    expect(await codeOf(ops.today())).toBe('UNAUTHORIZED');
  });

  test('역할마다 맞는 역할로 들어간다', async () => {
    const ops = createDemoOpsBackend({ now: NOW });
    expect((await ops.login('reviewer', DEMO_OPS_PASSWORD)).role).toBe('REVIEWER');
    expect((await ops.login('report', DEMO_OPS_PASSWORD)).role).toBe('REPORT_MANAGER');
  });
});

describe('오늘 할 일', () => {
  test.each([
    ['reviewer', ['TICKET']],
    ['reportMgr', ['HELP', 'TEEN', 'GENERAL']],
    ['eventMgr', []],
    ['admin', ['HELP', 'TEEN', 'GENERAL', 'TICKET']],
  ] as const)('%s는 처리할 수 있는 일감만 순서대로 본다', async (who, kinds) => {
    const today = await (await loggedIn(who)).today();
    expect(today.tasks.map((t) => t.kind)).toEqual(kinds);
  });

  test('인증 검수 건수는 목록과 같고, 처리하면 줄어든다', async () => {
    const ops = await loggedIn('reviewer');
    const queue = await ops.ticketQueue();
    expect((await ops.today()).tasks[0].count).toBe(queue.length);
    await ops.approveTicket(queue[0].id);
    expect((await ops.today()).tasks[0].count).toBe(queue.length - 1);
  });
});

describe('인증 검수', () => {
  test('검수 권한이 없는 역할은 목록을 열 수 없다 (신고 담당, 행사 담당)', async () => {
    for (const who of ['reportMgr', 'eventMgr'] as const) {
      expect(await codeOf((await loggedIn(who)).ticketQueue())).toBe('FORBIDDEN');
    }
  });

  test('목록은 중복 의심 → 신고 재검증 → 자동 인식 실패 → 무작위 점검 순서', async () => {
    const queue = await (await loggedIn('reviewer')).ticketQueue();
    expect(queue.map((t) => t.reason)).toEqual(['DUPLICATE_SUSPECT', 'REPORTED', 'LOW_CONFIDENCE', 'RANDOM']);
  });

  test('이미지는 검수자만 볼 수 있다 (관리자도 불가), 열람은 사유와 함께 기록된다', async () => {
    const reviewer = await loggedIn('reviewer');
    const [first] = await reviewer.ticketQueue();
    const image = await reviewer.ticketImage(first.id, '인증 검수');
    expect(image.mimeType).toBe('image/svg+xml');
    expect(reviewer.auditLog().find((r) => r.action === 'TICKET_IMAGE_VIEW')).toMatchObject({ actor: 'reviewer', targetId: first.id, reason: '인증 검수' });

    const admin = await loggedIn('admin');
    expect(await codeOf(admin.ticketImage(first.id, '인증 검수'))).toBe('FORBIDDEN');
    expect(admin.auditLog().some((r) => r.action === 'TICKET_IMAGE_VIEW')).toBe(false);
  });

  test('관리자는 이미지를 못 봐도 승인·반려는 할 수 있다', async () => {
    const admin = await loggedIn('admin');
    const [a, b] = await admin.ticketQueue();
    await admin.approveTicket(a.id);
    await admin.rejectTicket(b.id, 'UNREADABLE');
    expect((await admin.ticketQueue()).map((t) => t.id)).not.toEqual(expect.arrayContaining([a.id, b.id]));
  });

  test('승인·반려하면 목록에서 사라지고 이미지도 더 볼 수 없다', async () => {
    const ops = await loggedIn('reviewer');
    const [t] = await ops.ticketQueue();
    await ops.approveTicket(t.id);
    expect((await ops.ticketQueue()).some((x) => x.id === t.id)).toBe(false);
    expect(await codeOf(ops.ticketImage(t.id, '인증 검수'))).toBe('NOT_FOUND');
    expect(await codeOf(ops.approveTicket(t.id))).toBe('NOT_FOUND');
  });

  test('반려는 이유와 함께 기록되고, 보류는 표시만 남긴다', async () => {
    const ops = await loggedIn('reviewer');
    const [a, b] = await ops.ticketQueue();
    await ops.rejectTicket(a.id, 'WRONG_EVENT');
    await ops.holdTicket(b.id);
    const log = ops.auditLog();
    expect(log.find((r) => r.action === 'TICKET_REJECT')).toMatchObject({ targetId: a.id, reason: 'WRONG_EVENT' });
    expect((await ops.ticketQueue()).find((x) => x.id === b.id)?.held).toBe(true);
  });

  test('기록에는 이미지 내용이 들어 있지 않다', async () => {
    const ops = await loggedIn('reviewer');
    const [t] = await ops.ticketQueue();
    const image = await ops.ticketImage(t.id, '인증 검수');
    expect(JSON.stringify(ops.auditLog())).not.toContain(image.imageBase64);
  });
});

test('기다린 시간 표시', () => {
  const now = new Date('2026-11-07T03:00:00Z');
  const ago = (min: number) => new Date(now.getTime() - min * 60_000).toISOString();
  expect(waitedText(null, now)).toBe('-');
  expect(waitedText(ago(0), now)).toBe('방금');
  expect(waitedText(ago(45), now)).toBe('45분');
  expect(waitedText(ago(180), now)).toBe('3시간');
  expect(waitedText(ago(60 * 50), now)).toBe('2일');
});
