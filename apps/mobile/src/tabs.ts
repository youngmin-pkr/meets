/**
 * 아래쪽 메뉴의 규칙을 한 곳에 모읍니다.
 * 메뉴의 이름·순서·아이콘을 바꿀 때는 이 파일의 TABS만 고치면 됩니다.
 * (화면 이동 자체는 App.tsx의 goTab이 맡습니다.)
 */

export type Tab = 'HOME' | 'EVENTS' | 'CHATS' | 'ME';

export type TabIconName = 'home' | 'calendar' | 'chat' | 'person';

export type TabDef = { key: Tab; label: string; icon: TabIconName };

/** 아래 메뉴의 순서. 이 순서대로 왼쪽부터 놓입니다. */
export const TABS: readonly TabDef[] = [
  { key: 'HOME', label: '홈', icon: 'home' },
  { key: 'EVENTS', label: '행사', icon: 'calendar' },
  { key: 'CHATS', label: '채팅', icon: 'chat' },
  { key: 'ME', label: '나', icon: 'person' },
];

/** 안 읽은 수 같은 숫자 표시. 0이면 숨기고, 99를 넘으면 '99+'로 줄입니다. */
export function badgeText(count: number | undefined): string | null {
  if (!count || count <= 0) return null;
  return count > 99 ? '99+' : String(count);
}

/** 화면 읽기 도구(스크린 리더)가 읽을 문구. 숫자가 있으면 개수를 함께 알려 줍니다. */
export function tabA11yLabel(label: string, count: number | undefined): string {
  const text = badgeText(count);
  return text ? `${label}, 안 읽은 메시지 ${text}개` : label;
}

/** 이 화면이 아래 메뉴 4개 중 하나인지 */
export function isTabScreen(screen: string): screen is Tab {
  return TABS.some((t) => t.key === screen);
}

/** 어느 메뉴에 숫자를 보일지. 지금은 채팅만 안 읽은 메시지 수를 보여 줍니다. */
export function badgeFor(tab: Tab, counts: { chatUnread?: number }): number {
  return tab === 'CHATS' ? (counts.chatUnread ?? 0) : 0;
}

/** 눌러서 반응하는 영역의 최소 크기(접근성 기준 44) */
export const MIN_TOUCH = 44;
