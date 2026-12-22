/**
 * 데모 운영 콘솔의 신고 처리가 서버와 같은 권한·상태 규칙으로 동작하는지 확인합니다.
 */
import { ADMIN_ROLES, opsMenuFor } from '@meets/shared';
import { ApiError } from '../src/apiTypes';
import { createDemoOpsBackend, DEMO_OPS_PASSWORD, type OpsDemoBackend } from '../src/ops/opsDemo';

const NOW = () => new Date('2026-12-22T03:00:00Z');
const REASON = '확인한 내용을 적어요';
const codeOf = async (p: Promise<unknown>) => ((await p.catch((e: unknown) => e)) as ApiError).code;

async function as(who: 'reviewer' | 'report' | 'event' | 'admin', ops: OpsDemoBackend = createDemoOpsBackend({ now: NOW })) {
  await ops.login(who, DEMO_OPS_PASSWORD);
  return ops;
}

test('신고 처리 메뉴는 신고 담당과 관리자에게만 보인다', () => {
  expect(ADMIN_ROLES.filter((r) => opsMenuFor(r).includes('REPORTS'))).toEqual(['REPORT_MANAGER', 'ADMIN']);
});

test('검수자와 행사 담당은 신고를 열 수 없다', async () => {
  for (const who of ['reviewer', 'event'] as const) {
    const ops = await as(who);
    expect(await codeOf(ops.reportQueue())).toBe('FORBIDDEN');
    expect(await codeOf(ops.reportDetail('r1'))).toBe('FORBIDDEN');
    expect(await codeOf(ops.claimReport('r1'))).toBe('FORBIDDEN');
  }
});

test('도움 요청이 가장 앞이고 같은 순위는 오래된 것 먼저, 목록에 이름·내용이 없다', async () => {
  const list = await (await as('report')).reportQueue();
  expect(list.map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r4']);
  expect(JSON.stringify(list)).not.toMatch(/예시|따라왔어요/);
});

test('담당한 사람만, 처리 중일 때만 조치할 수 있다', async () => {
  const ops = await as('report');
  expect(await codeOf(ops.resolveReport('r1', 'WARN', REASON))).toBe('REPORT_STATE');
  await ops.claimReport('r1');
  expect(await codeOf(ops.claimReport('r1'))).toBe('REPORT_STATE');
  await as('admin', ops);
  expect(await codeOf(ops.resolveReport('r1', 'WARN', REASON))).toBe('FORBIDDEN');
});

test('대화 기록은 담당자인 신고 담당만, 사유를 적어야 열리고 기록에 내용은 남지 않는다', async () => {
  const ops = await as('report');
  await ops.claimReport('r1');
  expect(await codeOf(ops.reportChat('r1', '짧음'))).toBe('REASON_REQUIRED');
  const chat = await ops.reportChat('r1', REASON);
  expect(chat.messages.length).toBeGreaterThan(0);
  expect(ops.auditLog().filter((a) => a.action === 'REPORT_CHAT_VIEW')).toEqual([{ actor: 'report', action: 'REPORT_CHAT_VIEW', targetId: 'r1', reason: REASON }]);
  expect(JSON.stringify(ops.auditLog())).not.toContain(chat.messages[1].body);

  await as('admin', ops);
  await ops.claimReport('r2');
  expect(await codeOf(ops.reportChat('r2', REASON))).toBe('FORBIDDEN');
});

test('조치하면 목록과 오늘 할 일에서 빠지고 다시 조치할 수 없다', async () => {
  const ops = await as('report');
  await ops.claimReport('r1');
  await ops.resolveReport('r1', 'NO_ACTION', REASON);
  expect((await ops.reportQueue()).map((r) => r.id)).not.toContain('r1');
  expect((await ops.today()).tasks[0]).toMatchObject({ kind: 'HELP', count: 0, oldestAt: null });
  expect(await codeOf(ops.resolveReport('r1', 'WARN', REASON))).toBe('REPORT_STATE');
});

test('이용 정지는 신고 담당이 제안하고 관리자가 확정한다', async () => {
  const ops = await as('report');
  await ops.claimReport('r3');
  await ops.proposeSuspension('r3', REASON);
  const approvalId = (await ops.reportDetail('r3')).pendingSuspension!.approvalId;
  expect(await codeOf(ops.confirmSuspension(approvalId))).toBe('FORBIDDEN');

  await as('admin', ops);
  expect((await ops.reportDetail('r3')).pendingSuspension).toEqual({ approvalId, proposedByMe: false, reason: REASON });
  expect(await codeOf(ops.proposeSuspension('r3', REASON))).toBe('FORBIDDEN');
  await ops.confirmSuspension(approvalId);
  expect((await ops.reportDetail('r3'))).toMatchObject({ status: 'CLOSED', outcome: 'SUSPEND', pendingSuspension: null });
  expect(await codeOf(ops.confirmSuspension(approvalId))).toBe('APPROVAL_INVALID');
});

test('관리자가 되돌리면 처리 중으로 돌아가고 담당자가 다른 조치를 고를 수 있다', async () => {
  const ops = await as('admin');
  expect(await codeOf(ops.declineSuspension('ap-r4', '짧음'))).toBe('REASON_REQUIRED');
  await ops.declineSuspension('ap-r4', REASON);
  expect((await ops.reportDetail('r4')).status).toBe('IN_REVIEW');
  await as('report', ops);
  await ops.resolveReport('r4', 'WARN', REASON);
  expect((await ops.reportDetail('r4')).outcome).toBe('WARN');
});
