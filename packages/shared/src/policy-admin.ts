/**
 * 운영 콘솔에서 정책 값을 바꿀 때의 규칙 (12-4단계)
 *
 * 처음에는 바꿔도 안전한 값만 열어 둡니다. 서버와 데모가 이 표를 함께 씁니다.
 * 잠긴 값을 열려면 잠긴 이유를 먼저 해결한 뒤 아래에서 range로 바꿉니다.
 */
import { isPolicyKey, type PolicyKey } from './policy';

export type PolicyLockReason = 'LEGAL' | 'SCREEN' | 'RETROACTIVE' | 'LINKED' | 'UNUSED';

export const POLICY_LOCK_LABELS: Record<PolicyLockReason, string> = {
  LEGAL: '법률 검토가 필요해요',
  SCREEN: '앱 화면이나 안내에 지금 값이 그대로 적혀 있어요',
  RETROACTIVE: '이미 있는 약속이나 기록에도 적용돼요',
  LINKED: '다른 값과 서로 맞아야 해요',
  UNUSED: '아직 이 값을 쓰는 기능이 없어요',
};

export interface PolicyMeta {
  label: string;
  unit: string;
  /** 바꿀 수 있는 값의 [최소, 최대] */
  range?: readonly [number, number];
  locked?: PolicyLockReason;
}

const open = (label: string, unit: string, min: number, max: number): PolicyMeta => ({ label, unit, range: [min, max] });
const lock = (label: string, unit: string, locked: PolicyLockReason): PolicyMeta => ({ label, unit, locked });

export const POLICY_META: Record<PolicyKey, PolicyMeta> = {
  MATCH_TEMPO_MAX_GAP: open('매칭: 템포 차이 허용', '단계', 0, 3),
  MATCH_FEW_CANDIDATES: open("매칭: '후보가 적다'로 보는 기준", '명', 1, 20),
  INSTANT_MIN_WAITING: open('즉석 동행: 후보가 열리는 최소 대기 인원', '명', 3, 30),
  INSTANT_MIN_OVERLAP_MINUTES: open('즉석 동행: 최소로 겹쳐야 하는 시간', '분', 15, 60),
  TICKET_REVIEW_SAMPLE_PERCENT: open('티켓 인증: 무작위 검수 비율', '%', 5, 100),
  WAIT_ALERT_END_DAYS_BEFORE: open('후보 알림 신청: 행사 며칠 전까지', '일', 1, 14),
  PROPOSAL_EVENT_CUTOFF_HOURS: open('제안: 행사 몇 시간 전까지 유효', '시간', 1, 72),
  NOTIFY_QUIET_START_HOUR: open('방해 금지 시작 시각', '시', 20, 23),
  NOTIFY_QUIET_END_HOUR: open('방해 금지 끝 시각', '시', 6, 10),
  WAIT_ALERT_HOUR: open('후보 도착·행사 등록 알림 시각', '시', 8, 21),
  REPORT_RESTRICT_DAYS: open('신고 조치: 기능 제한 기간', '일', 1, 90),
  PARTY_INVITE_EXPIRE_HOURS: open('일행 초대 링크 유효 시간', '시간', 1, 168),
  PARTY_INPUT_REMIND_HOURS: open('일행 입력 재촉: 합류 몇 시간 뒤', '시간', 1, 72),
  SESSION_TTL_DAYS: open('사용자 로그인 유지 기간', '일', 1, 90),
  ADMIN_SESSION_TTL_HOURS: open('운영자 로그인 유지 시간', '시간', 1, 24),

  ADULT_MIN_AGE: lock('성인으로 보는 최소 나이', '세', 'LEGAL'),
  SIGNUP_MIN_AGE: lock('가입할 수 있는 최소 나이', '세', 'LEGAL'),
  CHAT_RETENTION_DAYS: lock('대화 기록 보관 기간', '일', 'LEGAL'),
  ADMIN_REASON_MIN_LENGTH: lock('운영자 사유 최소 글자 수', '자', 'SCREEN'),

  NICKNAME_MIN_LENGTH: lock('별명 최소 글자 수', '자', 'LINKED'),
  NICKNAME_MAX_LENGTH: lock('별명 최대 글자 수', '자', 'LINKED'),
  FANDOM_MAX_COUNT: lock('고를 수 있는 팬덤 수', '개', 'SCREEN'),
  MATCH_IMMERSION_MAX_GAP: lock('매칭: 몰입도 차이 허용', '단계', 'LINKED'),
  MATCH_IMMERSION_RELAXED_GAP: lock('매칭: 넓힌 몰입도 차이', '단계', 'LINKED'),
  MATCH_MIN_OVERLAP_MINUTES: lock('매칭: 최소로 겹치는 시간', '분', 'LINKED'),
  MATCH_SHORT_OVERLAP_MINUTES: lock('매칭: 줄인 겹침 시간', '분', 'LINKED'),
  TICKET_IMAGE_MAX_MB: lock('티켓 이미지 최대 크기', 'MB', 'SCREEN'),
  PROFILE_PHOTO_MAX_MB: lock('프로필 사진 최대 크기', 'MB', 'SCREEN'),
  TICKET_REVIEW_TARGET_HOURS: lock('인증 검수 처리 목표', '시간', 'UNUSED'),
  PARTY_MIN_SIZE: lock('일행 최소 인원', '명', 'SCREEN'),
  PARTY_MAX_SIZE: lock('일행 최대 인원', '명', 'SCREEN'),
  PROPOSAL_EXPIRE_HOURS: lock('제안 만료', '시간', 'SCREEN'),
  PROPOSAL_PLANNED_MAX_SEGMENTS: lock("'참석 예정'이 고를 수 있는 구간 수", '개', 'SCREEN'),
  APPOINTMENT_DAY_BEFORE_HOUR: lock('전날 확인 시각', '시', 'SCREEN'),
  APPOINTMENT_CONFIRM_DEADLINE_HOURS: lock('전날 확인 마감: 약속 몇 시간 전', '시간', 'SCREEN'),
  APPOINTMENT_CONFIRM_REMINDER_HOURS: lock('재촉 알림: 마감 몇 시간 전', '시간', 'SCREEN'),
  APPOINTMENT_FREE_CANCEL_HOURS: lock('무료 취소 기한', '시간', 'SCREEN'),
  APPOINTMENT_NO_SHOW_WAIT_MINUTES: lock('노쇼 판단 대기', '분', 'SCREEN'),
  APPOINTMENT_SOON_MINUTES: lock("'곧 약속' 알림: 약속 몇 분 전", '분', 'SCREEN'),
  APPOINTMENT_ARRIVAL_OPEN_MINUTES: lock("'도착했어요' 누를 수 있는 때", '분', 'SCREEN'),
  CHAT_CLOSE_HOURS_AFTER_END: lock('채팅 닫힘: 만남 끝 몇 시간 뒤', '시간', 'SCREEN'),
  CHAT_MESSAGE_MAX_LENGTH: lock('채팅 한 번에 보낼 글자 수', '자', 'SCREEN'),
  REPORT_DETAIL_MAX_LENGTH: lock('신고 자세한 내용 글자 수', '자', 'SCREEN'),
  SAFETY_CHECK_INTERVAL_MINUTES: lock('안전 확인 간격', '분', 'SCREEN'),
  INSTANT_END_HOUR: lock('즉석 동행: 만남 마감 시각', '시', 'SCREEN'),
  INSTANT_PRESENCE_MINUTES: lock('즉석 동행: 켜 둔 시간', '분', 'SCREEN'),
  INSTANT_WINDOW_MINUTES: lock('즉석 동행: 몇 분 안의 만남', '분', 'SCREEN'),
  INSTANT_PROPOSAL_EXPIRE_MINUTES: lock('즉석 제안 만료', '분', 'SCREEN'),
  INSTANT_START_DELAY_MINUTES: lock('즉석 약속: 수락 몇 분 뒤 시작', '분', 'SCREEN'),
  INSTANT_FREE_CANCEL_MINUTES: lock('즉석 약속: 무료 취소 시간', '분', 'SCREEN'),
  REVIEW_WINDOW_DAYS: lock('후기 남길 수 있는 기간', '일', 'RETROACTIVE'),
  SHARE_LINK_EXPIRE_HOURS_AFTER_END: lock('공유 링크 만료: 약속 끝 몇 시간 뒤', '시간', 'RETROACTIVE'),
  SAFETY_CHECK_MAX_COUNT: lock('안전 확인 최대 횟수', '번', 'RETROACTIVE'),
  SAFETY_CHECK_REASK_MINUTES: lock('안전 확인: 다시 묻기까지', '분', 'RETROACTIVE'),
  RESCHEDULE_DEADLINE_HOURS: lock('행사 변경 후 다시 정하기 기한', '시간', 'RETROACTIVE'),
  RESCHEDULE_EVENT_CUTOFF_HOURS: lock('다시 정하기: 행사 몇 시간 전까지', '시간', 'RETROACTIVE'),
  TRUST_UP_REVIEW_COUNT: lock('신뢰 4단계에 필요한 후기 수', '건', 'RETROACTIVE'),
  TRUST_DOWN_WINDOW_DAYS: lock('신뢰 하락: 살펴보는 기간', '일', 'RETROACTIVE'),
  TRUST_DOWN_COUNT: lock('신뢰 하락: 기준 횟수', '회', 'RETROACTIVE'),
};

/** 새 값을 제안할 수 있는지 검사합니다. 문제가 없으면 null, 있으면 안내 문장 */
export function checkPolicyValue(key: string, value: number, current: number): string | null {
  if (!isPolicyKey(key)) return '없는 정책 값이에요.';
  const { range, unit } = POLICY_META[key];
  if (!range) return '지금은 바꿀 수 없는 값이에요.';
  if (!Number.isInteger(value) || value < range[0] || value > range[1]) return `${range[0]}~${range[1]}${unit} 사이의 정수로 적어 주세요.`;
  if (value === current) return '지금 값과 같아요.';
  return null;
}

export interface AdminPolicyItem {
  key: PolicyKey;
  value: number;
  pending: { approvalId: string; newValue: number; reason: string; proposedByMe: boolean } | null;
}

export interface AdminPolicyChange {
  key: PolicyKey;
  oldValue: number;
  newValue: number;
  reason: string;
  decidedAt: string;
}

export interface AdminPolicyView {
  items: AdminPolicyItem[];
  /** 확정된 변경 (최근 것부터) */
  history: AdminPolicyChange[];
}
