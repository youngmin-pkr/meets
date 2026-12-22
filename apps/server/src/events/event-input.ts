/**
 * 운영자가 보낸 행사 정보의 내용 검사 (형식 검사는 DTO가 먼저 합니다)
 * 검사 규칙은 @meets/shared에 있고 데모 서버도 같은 것을 씁니다.
 */
import { checkEventInput, EVENT_TYPE_CATEGORY } from '@meets/shared';
import { AppError } from '../common/app-error';
import type { EventInputDto } from './events.dto';

export { scheduleFingerprint } from '@meets/shared';

export function validateEventInput(input: EventInputDto): { urlKey: string } {
  const r = checkEventInput(input);
  if (!r.ok) throw new AppError('EVENT_INVALID', r.message, { field: r.field });
  return { urlKey: r.urlKey };
}

export function categoryOf(input: EventInputDto) {
  return EVENT_TYPE_CATEGORY[input.type];
}
