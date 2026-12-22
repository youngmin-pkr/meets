/** 행사 등록·수정 칸의 값 (화면과 분리해서 시험합니다) */
import type { AdminEventDetail, EventInput } from '@meets/shared';

/** 유형은 고르기 전까지 비어 있을 수 있습니다. */
export type EventForm = Omit<EventInput, 'type'> & { type: EventInput['type'] | null };

const emptyDay = () => ({ date: '', startTime: '', endTime: '', segments: [] });

export function emptyEventForm(): EventForm {
  return { name: '', type: null, venue: '', officialUrl: '', ticketRequired: true, days: [emptyDay()], meetingSpots: [{ name: '', isPublicPlace: true }] };
}

export const newEventDay = emptyDay;

/** 서버가 보낸 상세에서 고칠 수 있는 값만 옮깁니다. (서버는 모르는 값이 섞이면 거절합니다) */
export function formFromEvent(e: AdminEventDetail): EventForm {
  return {
    name: e.name,
    type: e.type,
    venue: e.venue ?? '',
    officialUrl: e.officialUrl,
    ticketRequired: e.ticketRequired,
    days: e.days.length
      ? e.days.map((d) => ({
          date: d.date,
          startTime: d.startTime,
          endTime: d.endTime,
          segments: d.segments.map((s) => ({ label: s.label, startTime: s.startTime, endTime: s.endTime })),
        }))
      : [emptyDay()],
    meetingSpots: e.meetingSpots.length
      ? e.meetingSpots.map((s) => ({ name: s.name, isPublicPlace: s.isPublicPlace }))
      : [{ name: '', isPublicPlace: true }],
  };
}
