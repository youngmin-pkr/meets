import { APPOINTMENT_STATUSES, type ChatAppointmentInfo } from '@meets/shared';
import { chatBadge, chatWhen } from '../src/chatAppointment';

const info: ChatAppointmentInfo = { date: '2026-12-25', startTime: '14:00', endTime: '18:00', meetingSpotName: '입구 안내판', appointmentStatus: 'CONFIRMED' };

describe('채팅에 보이는 약속 정보', () => {
  it('날짜, 요일, 시작과 끝 시간을 함께 보여 준다', () => {
    expect(chatWhen(info)).toBe('12.25 (금) 14:00–18:00');
  });

  it('앞으로 만날 약속은 D-day로 알린다', () => {
    expect(chatBadge(info, '2026-12-24')).toEqual({ label: 'D-1', active: true });
    expect(chatBadge({ ...info, appointmentStatus: 'PENDING_CONFIRM' }, '2026-12-25')).toEqual({ label: 'D-DAY', active: true });
  });

  it('취소되거나 끝난 약속은 D-day를 보여 주지 않는다', () => {
    const labels = Object.fromEntries(APPOINTMENT_STATUSES.map((s) => [s, chatBadge({ ...info, appointmentStatus: s }, '2026-12-24')]));
    expect(labels).toEqual({
      PENDING_CONFIRM: { label: 'D-1', active: true },
      CONFIRMED: { label: 'D-1', active: true },
      IN_PROGRESS: { label: '만남 중', active: true },
      RESCHEDULING: { label: '다시 정하는 중', active: false },
      ON_HOLD: { label: '보류', active: false },
      ENDED: { label: '지난 약속', active: false },
      ENDED_EARLY: { label: '끝난 약속', active: false },
      AUTO_ENDED: { label: '끝난 약속', active: false },
      CANCELLED: { label: '취소된 약속', active: false },
    });
  });
});
