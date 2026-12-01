/**
 * 행사 화면 위쪽 '할 일' 영역의 규칙 (화면과 분리해서 테스트합니다).
 * - 색이 있는 큰 박스는 '지금 해야 할 일' 하나만 보여 줍니다.
 * - 약속은 처음에 2개까지만 보이고, 나머지는 '더 보기'로 펼칩니다.
 * - 제안은 하나도 없으면 숨기고, 있으면 글자 한 줄로만 보여 줍니다.
 */
import type { AppointmentView, ProposalView } from '@meets/shared';
import { todoText, upcomingAppointments } from './appointmentMode';

/** 처음에 보이는 약속 수. 정책 값이 아니라 화면에 보이는 개수입니다. */
export const VISIBLE_APPOINTMENTS = 2;

export type TodoPick =
  | { kind: 'CONSENT'; proposal: ProposalView; title: string; body: string }
  | { kind: 'APPOINTMENT'; appointment: AppointmentView; title: string; body: string }
  | { kind: 'REVIEW'; appointment: AppointmentView; title: string; body: string };

export type TodoSummary = {
  /** 가장 급한 할 일 하나 (없으면 null) */
  pick: TodoPick | null;
  /** 그 밖에 남은 할 일 수 */
  more: number;
};

/**
 * 가장 급한 할 일 고르기. 순서: 일행 동의 요청 → 약속 할 일(가까운 약속 먼저) → 후기.
 * 약속에 딸린 할 일은 그 약속 줄에서도 작은 표시로 보입니다.
 */
export function summarizeTodos(input: {
  proposals: readonly ProposalView[] | null;
  appointments: readonly AppointmentView[];
  today: string;
}): TodoSummary {
  const consents = (input.proposals ?? []).filter((p) => p.status === 'DRAFT' && p.consent?.needsMyAgreement);
  const apptTodos = upcomingAppointments([...input.appointments])
    .map((a) => ({ a, text: todoText(a, input.today) }))
    .filter((x): x is { a: AppointmentView; text: { title: string; body: string } } => x.text !== null);
  const reviewable = input.appointments.filter((a) => a.review.canWrite);

  const total = consents.length + apptTodos.length + reviewable.length;
  let pick: TodoPick | null = null;
  if (consents[0]) {
    const p = consents[0];
    pick = { kind: 'CONSENT', proposal: p, title: '일행 제안에 동의해 주세요', body: `${p.event.name} · ${p.counterpart.nickname}님에게` };
  } else if (apptTodos[0]) {
    pick = { kind: 'APPOINTMENT', appointment: apptTodos[0].a, ...apptTodos[0].text };
  } else if (reviewable[0]) {
    pick = {
      kind: 'REVIEW',
      appointment: reviewable[0],
      title: '후기를 남겨 주세요',
      body: `지난 만남 ${reviewable.length}건 · 점수 없이 상황만 골라요`,
    };
  }
  return { pick, more: pick ? total - 1 : 0 };
}

/** 약속 줄에 '확인 필요' 표시를 붙일지 (큰 박스에 이미 나온 약속은 제외) */
export function needsMark(a: AppointmentView, today: string, pick: TodoPick | null): boolean {
  if (pick?.kind === 'APPOINTMENT' && pick.appointment.id === a.id) return false;
  return todoText(a, today) !== null;
}

/** 처음 보이는 약속과 숨겨진 약속 수 */
export function splitAppointments<T>(list: readonly T[], expanded: boolean): { shown: T[]; hidden: number } {
  if (expanded || list.length <= VISIBLE_APPOINTMENTS) return { shown: [...list], hidden: 0 };
  return { shown: list.slice(0, VISIBLE_APPOINTMENTS), hidden: list.length - VISIBLE_APPOINTMENTS };
}

/** 제안 요약 한 줄. 받은 제안도 보낸 제안도 없으면 null (아예 숨김) */
export function proposalLine(received: number, sent: number): string | null {
  if (received <= 0 && sent <= 0) return null;
  return `받은 제안 ${received}건 · 보낸 제안 ${sent}건`;
}
