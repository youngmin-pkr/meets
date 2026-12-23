import { ADMIN_FUNCTIONS, ADMIN_ROLES, canHandleTask, OPS_TASK_ORDER, opsMenuFor } from '../src';

describe('운영 콘솔 메뉴와 일감 (권한표 기준)', () => {
  test('역할별 메뉴', () => {
    expect(opsMenuFor('REVIEWER')).toEqual(['TODAY', 'TICKETS']);
    expect(opsMenuFor('REPORT_MANAGER')).toEqual(['TODAY', 'REPORTS']);
    expect(opsMenuFor('EVENT_MANAGER')).toEqual(['TODAY', 'EVENTS']);
    expect(opsMenuFor('ADMIN')).toEqual(['TODAY', 'REPORTS', 'TICKETS', 'EVENTS', 'POLICY', 'ADMINS']);
  });

  test('처리 순서는 도움 요청 > 청소년 신고 > 일반 신고 > 인증 검수', () => {
    expect(OPS_TASK_ORDER).toEqual(['HELP', 'TEEN', 'GENERAL', 'TICKET']);
  });

  test('역할별로 처리할 수 있는 일감', () => {
    const handled = (role: (typeof ADMIN_ROLES)[number]) => OPS_TASK_ORDER.filter((k) => canHandleTask(role, k));
    expect(handled('REVIEWER')).toEqual(['TICKET']);
    expect(handled('REPORT_MANAGER')).toEqual(['HELP', 'TEEN', 'GENERAL']);
    expect(handled('EVENT_MANAGER')).toEqual([]);
    expect(handled('ADMIN')).toEqual(['HELP', 'TEEN', 'GENERAL', 'TICKET']);
  });

  test('권한표는 역할 4개 × 기능 10개', () => {
    expect(ADMIN_ROLES).toHaveLength(4);
    expect(ADMIN_FUNCTIONS).toHaveLength(10);
  });
});
