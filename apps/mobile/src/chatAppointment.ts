/**
 * 채팅에서 '어떤 약속인지'를 보여 주는 글 (화면 코드와 분리해서 테스트합니다)
 */
import { dDayLabel, describeEventDate, formatSeoulShort, todayInSeoul, type AppointmentStatus, type AppointmentView, type ChatAppointmentInfo } from '@meets/shared';

/** 오늘 날짜 (한국 기준, 2026-12-25) */
export const todayIso = () => {
  const t = todayInSeoul();
  return `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
};

/** 12.25 (금) 14:00–18:00 */
export function chatWhen(c: ChatAppointmentInfo): string {
  const { month, day, weekday } = describeEventDate(c.date);
  return `${month}.${day} (${weekday}) ${c.startTime}–${c.endTime}`;
}

const STATE_LABELS: Partial<Record<AppointmentStatus, string>> = {
  IN_PROGRESS: '만남 중',
  RESCHEDULING: '다시 정하는 중',
  ON_HOLD: '보류',
  ENDED: '지난 약속',
  ENDED_EARLY: '끝난 약속',
  AUTO_ENDED: '끝난 약속',
  CANCELLED: '취소된 약속',
};

/** 오른쪽 위 표시. 앞으로 만날 약속은 D-day, 나머지는 지금 상태를 알립니다. active면 파란 표시입니다. */
export function chatBadge(c: ChatAppointmentInfo, today: string): { label: string; active: boolean } {
  const state = STATE_LABELS[c.appointmentStatus];
  return { label: state ?? dDayLabel(c.date, today), active: !state || c.appointmentStatus === 'IN_PROGRESS' };
}

/** 약속 화면에서 받은 약속을 채팅과 같은 모양의 정보로 바꿉니다. */
export function infoOfAppointment(a: AppointmentView): ChatAppointmentInfo & { event: AppointmentView['event'] } {
  return {
    event: a.event,
    date: a.day.date,
    startTime: a.day.startTime,
    endTime: formatSeoulShort(a.endsAt).split(' ').pop() ?? '',
    meetingSpotName: a.meetingSpot.name,
    appointmentStatus: a.status,
  };
}
