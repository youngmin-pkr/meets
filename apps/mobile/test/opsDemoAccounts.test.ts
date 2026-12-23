import { ApiError } from '../src/apiTypes';
import { createDemoOpsBackend, DEMO_OPS_PASSWORD } from '../src/ops/opsDemo';

const codeOf = (p: Promise<unknown>) => p.then(() => 'OK', (e: unknown) => (e as ApiError).code);
const create = { action: 'CREATE', loginId: 'newbie', role: 'REVIEWER', password: 'temp-password-1', reason: '새 담당자 합류' } as const;

test('두 명 확인으로 만들고, 처음에는 비밀번호를 바꿔야 한다', async () => {
  const ops = createDemoOpsBackend();
  await ops.login('admin', DEMO_OPS_PASSWORD);
  const id = (await ops.proposeAdminGrant(create)).pending[0].approvalId;
  expect(await codeOf(ops.confirmAdminGrant(id))).toBe('APPROVAL_INVALID');
  await ops.login('admin2', DEMO_OPS_PASSWORD);
  await ops.confirmAdminGrant(id);
  expect((await ops.login('newbie', 'temp-password-1')).mustChangePassword).toBe(true);
  expect(await codeOf(ops.today())).toBe('PASSWORD_CHANGE_REQUIRED');
  await ops.changePassword('temp-password-1', 'my-own-password-1');
  expect(await codeOf(ops.today())).toBe('OK');
  expect(await codeOf(ops.adminAccounts())).toBe('FORBIDDEN');
});

test('끄기는 바로, 관리자 2명은 지킨다', async () => {
  const ops = createDemoOpsBackend();
  await ops.login('admin', DEMO_OPS_PASSWORD);
  expect(await codeOf(ops.deactivateAdmin('admin2', '담당 업무 종료'))).toBe('ADMIN_ACCOUNT_INVALID');
  expect(await codeOf(ops.deactivateAdmin('admin', '담당 업무 종료'))).toBe('ADMIN_ACCOUNT_INVALID');
  await ops.deactivateAdmin('reviewer', '담당 업무 종료');
  expect(await codeOf(ops.login('reviewer', DEMO_OPS_PASSWORD))).toBe('ADMIN_LOGIN_FAILED');
});

test('담당자 계정이 꺼진 신고만 넘겨받는다', async () => {
  const ops = createDemoOpsBackend();
  await ops.login('report', DEMO_OPS_PASSWORD);
  const target = (await ops.reportQueue()).find((r) => r.status === 'QUEUED')!;
  await ops.claimReport(target.id);
  await ops.login('admin', DEMO_OPS_PASSWORD);
  const held = (await ops.reportQueue()).find((r) => r.id === target.id)!;
  expect(held.orphaned).toBe(false);
  expect(await codeOf(ops.takeoverReport(held.id, '담당자 부재 확인'))).toBe('REPORT_STATE');
  await ops.deactivateAdmin('report', '담당 업무 종료');
  expect((await ops.reportQueue()).find((r) => r.id === held.id)!.orphaned).toBe(true);
  await ops.takeoverReport(held.id, '담당자 부재 확인');
  expect(await ops.reportDetail(held.id)).toMatchObject({ assignedToMe: true, orphaned: false, status: 'IN_REVIEW' });
});

test('신고를 든 신고 담당은 역할을 바꿀 수 없다', async () => {
  const ops = createDemoOpsBackend();
  await ops.login('admin', DEMO_OPS_PASSWORD);
  // 데모에는 report가 정지를 제안한 신고가 하나 있습니다.
  expect(await codeOf(ops.proposeAdminGrant({ action: 'ROLE', loginId: 'report', role: 'ADMIN', reason: '관리자로 옮겨요' }))).toBe('ADMIN_ACCOUNT_INVALID');
});
