/**
 * 행사 상태 전이 표 (정리문서 5장 "행사"). 표 자체는 @meets/shared에 있습니다.
 * 행사 상태는 이 표로만 바꿀 수 있습니다. (CLAUDE.md 규칙 2) 표에 없는 전이는 모두 거절합니다.
 */
import { findEventTransition, type EventStatusState } from '@meets/shared';
import { AppError } from '../common/app-error';

export { EVENT_STATUS_STATES, EVENT_TRANSITIONS, findEventTransition, type EventStatusState } from '@meets/shared';

export function assertEventTransition(
  from: EventStatusState,
  to: EventStatusState,
  approval?: { proposedBy: string; confirmedBy: string },
): void {
  const t = findEventTransition(from, to);
  if (!t) {
    throw new AppError('INVALID_TRANSITION', `행사 상태를 ${from}에서 ${to}(으)로 바꿀 수 없어요.`);
  }
  if (t.requiresTwoPersonApproval) {
    if (!approval?.proposedBy || !approval?.confirmedBy) {
      throw new AppError('INVALID_TRANSITION', '제안한 사람과 확정한 사람이 모두 필요해요.');
    }
    if (approval.proposedBy === approval.confirmedBy) {
      throw new AppError('INVALID_TRANSITION', '제안한 사람이 직접 확정할 수 없어요.');
    }
  }
}
