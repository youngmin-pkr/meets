import { ApiError } from '../src/apiTypes';
import { createDemoOpsBackend, DEMO_OPS_PASSWORD } from '../src/ops/opsDemo';

const codeOf = (p: Promise<unknown>) => p.then(() => 'OK', (e: unknown) => (e as ApiError).code);
const KEY = 'REPORT_RESTRICT_DAYS';

test('관리자 둘이서 제안하고 확정한다', async () => {
  const ops = createDemoOpsBackend();
  await ops.login('event', DEMO_OPS_PASSWORD);
  expect(await codeOf(ops.policies())).toBe('FORBIDDEN');
  await ops.login('admin', DEMO_OPS_PASSWORD);
  const id = (await ops.proposePolicy(KEY, 10, '제한 기간을 늘려요')).items.find((i) => i.key === KEY)!.pending!.approvalId;
  expect(await codeOf(ops.confirmPolicy(id))).toBe('APPROVAL_INVALID');
  await ops.login('admin2', DEMO_OPS_PASSWORD);
  const done = await ops.confirmPolicy(id);
  expect(done.items.find((i) => i.key === KEY)).toMatchObject({ value: 10, pending: null });
  expect(done.history).toMatchObject([{ oldValue: 7, newValue: 10 }]);
});

test('되돌리기, 잠긴 값, 범위 밖 값', async () => {
  const ops = createDemoOpsBackend();
  await ops.login('admin', DEMO_OPS_PASSWORD);
  expect(await codeOf(ops.proposePolicy('ADULT_MIN_AGE', 19, '나이를 바꿔요'))).toBe('POLICY_VALUE_INVALID');
  expect(await codeOf(ops.proposePolicy(KEY, 91, '너무 긴 기간'))).toBe('POLICY_VALUE_INVALID');
  const id = (await ops.proposePolicy(KEY, 10, '제한 기간을 늘려요')).items.find((i) => i.key === KEY)!.pending!.approvalId;
  expect(await codeOf(ops.declinePolicy(id, '짧음'))).toBe('REASON_REQUIRED');
  const after = await ops.declinePolicy(id, '지금 값이 적당해요');
  expect(after.items.find((i) => i.key === KEY)).toMatchObject({ value: 7, pending: null });
});
