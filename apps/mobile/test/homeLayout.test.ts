import {
  buildHomeTasks,
  HOME_TASKS_SHOWN,
  proposalSummary,
  splitHomeTasks,
  type HomeTaskKind,
  type HomeTaskSource,
} from '../src/homeLayout';

const src = (kind: HomeTaskKind, id: string): HomeTaskSource => ({ kind, id, title: `${kind}-${id}`, body: '' });
const yellows = (list: Array<{ tone: string }>) => list.filter((t) => t.tone === 'highlight').length;

describe('홈 오늘 할 일 정렬과 색', () => {
  it('할 일이 없으면 빈 목록입니다', () => {
    expect(buildHomeTasks([])).toEqual([]);
  });

  it('급한 순서: 일행 동의 > 약속 할 일 > 즉석 제안', () => {
    const tasks = buildHomeTasks([src('INSTANT', 'i1'), src('APPOINTMENT', 'a1'), src('CONSENT', 'c1')]);
    expect(tasks.map((t) => t.kind)).toEqual(['CONSENT', 'APPOINTMENT', 'INSTANT']);
  });

  it('같은 종류 안에서는 들어온 순서를 지킵니다', () => {
    const tasks = buildHomeTasks([src('APPOINTMENT', 'a2'), src('APPOINTMENT', 'a1'), src('APPOINTMENT', 'a3')]);
    expect(tasks.map((t) => t.id)).toEqual(['a2', 'a1', 'a3']);
  });

  it('노란 카드는 가장 급한 하나뿐이고 나머지 할 일은 흰 바탕입니다', () => {
    const tasks = buildHomeTasks([src('CONSENT', 'c1'), src('APPOINTMENT', 'a1'), src('APPOINTMENT', 'a2')]);
    expect(tasks.map((t) => t.tone)).toEqual(['highlight', 'plain', 'plain']);
  });

  it.each([1, 2, 5, 9])('할 일이 %i개여도 노란 카드는 하나 이하입니다', (n) => {
    const kinds: HomeTaskKind[] = ['CONSENT', 'APPOINTMENT', 'INSTANT'];
    const tasks = buildHomeTasks(Array.from({ length: n }, (_, i) => src(kinds[i % 3], `x${i}`)));
    expect(yellows(tasks)).toBeLessThanOrEqual(1);
  });

  it('즉석 제안은 선택 사항이라 노랑이 아닌 연보라이고, 위 안내 글자가 붙습니다', () => {
    const [t] = buildHomeTasks([src('INSTANT', 'i1')]);
    expect(t.tone).toBe('soft');
    expect(t.eyebrow).toBe('지금 갈래요');
  });

  it('해야 할 일이 있으면 즉석 제안이 앞에 와도 노랑은 해야 할 일에 붙습니다', () => {
    const tasks = buildHomeTasks([src('INSTANT', 'i1'), src('APPOINTMENT', 'a1')]);
    expect(tasks.find((t) => t.kind === 'APPOINTMENT')?.tone).toBe('highlight');
    expect(tasks.find((t) => t.kind === 'INSTANT')?.tone).toBe('soft');
  });
});

describe('홈 카드 접기', () => {
  const four = buildHomeTasks([src('CONSENT', 'c1'), src('APPOINTMENT', 'a1'), src('APPOINTMENT', 'a2'), src('INSTANT', 'i1')]);

  it('기본으로 처음 몇 장만 보이고 나머지 수를 알려 줍니다', () => {
    const r = splitHomeTasks(four, false);
    expect(r.shown).toHaveLength(HOME_TASKS_SHOWN);
    expect(r.hiddenCount).toBe(four.length - HOME_TASKS_SHOWN);
  });

  it('펼치면 모두 보입니다', () => {
    const r = splitHomeTasks(four, true);
    expect(r.shown).toHaveLength(four.length);
    expect(r.hiddenCount).toBe(0);
  });

  it('보일 수 있는 수 이하면 접지 않습니다', () => {
    const two = four.slice(0, HOME_TASKS_SHOWN);
    expect(splitHomeTasks(two, false)).toEqual({ shown: two, hiddenCount: 0 });
  });
});

describe('받은·보낸 제안 줄', () => {
  it('받은 제안이 있을 때만 점으로 알립니다', () => {
    expect(proposalSummary(2, 1)).toEqual({ marked: true, title: '받은 제안 2건 · 보낸 제안 1건' });
    expect(proposalSummary(0, 3).marked).toBe(false);
  });
});
