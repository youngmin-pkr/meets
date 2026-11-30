/** 운영 화면의 표시용 글 */

/** 접수 후 얼마나 기다렸는지 ("방금", "3시간", "2일") */
export function waitedText(iso: string | null, now: Date): string {
  if (!iso) return '-';
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}시간`;
  return `${Math.floor(hours / 24)}일`;
}
