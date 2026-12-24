/**
 * 홈의 '오늘 할 일'을 어떤 순서와 색으로 보여 줄지 정하는 규칙 (화면 코드와 분리해서 테스트합니다)
 * - 급한 순서: 일행 제안 동의 > 약속 할 일 > 즉석 제안
 * - 눈에 띄는 파란 카드는 한 번에 하나만 씁니다. (2026-12-01 사용자 확인, 색은 2026-12-24 변경)
 */

export type HomeTaskKind = 'CONSENT' | 'APPOINTMENT' | 'INSTANT';
export type HomeTaskTone = 'highlight' | 'soft' | 'plain';

export interface HomeTaskSource {
  kind: HomeTaskKind;
  id: string;
  title: string;
  body: string;
}

export interface HomeTask extends HomeTaskSource {
  tone: HomeTaskTone;
  /** 카드 위쪽 작은 글자 (즉석 제안만 있습니다) */
  eyebrow?: string;
}

/** 처음부터 보이는 카드 수. 나머지는 '더 보기'로 접어 둡니다. */
export const HOME_TASKS_SHOWN = 2;

const PRIORITY: Record<HomeTaskKind, number> = { CONSENT: 0, APPOINTMENT: 1, INSTANT: 2 };

/** 같은 종류 안에서는 들어온 순서를 지킵니다. */
export function buildHomeTasks(sources: HomeTaskSource[]): HomeTask[] {
  const sorted = sources
    .map((s, i) => ({ s, i }))
    .sort((a, b) => PRIORITY[a.s.kind] - PRIORITY[b.s.kind] || a.i - b.i)
    .map((x) => x.s);
  return sorted.map((s, index) => {
    if (s.kind === 'INSTANT') return { ...s, tone: 'soft' as const, eyebrow: '지금 갈래요' };
    // 해야 하는 일 중 가장 급한 하나만 옅은 파랑, 나머지는 흰 바탕
    const firstRequired = sorted.findIndex((x) => x.kind !== 'INSTANT') === index;
    return { ...s, tone: firstRequired ? ('highlight' as const) : ('plain' as const) };
  });
}

export function splitHomeTasks(tasks: HomeTask[], expanded: boolean): { shown: HomeTask[]; hiddenCount: number } {
  if (expanded || tasks.length <= HOME_TASKS_SHOWN) return { shown: tasks, hiddenCount: 0 };
  return { shown: tasks.slice(0, HOME_TASKS_SHOWN), hiddenCount: tasks.length - HOME_TASKS_SHOWN };
}

/** '받은 제안·보낸 제안' 줄: 답해야 할 제안이 있을 때만 점으로 알립니다 */
export function proposalSummary(received: number, sent: number): { marked: boolean; title: string } {
  return { marked: received > 0, title: `받은 제안 ${received}건 · 보낸 제안 ${sent}건` };
}
