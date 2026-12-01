import { badgeFor, badgeText, isTabScreen, MIN_TOUCH, TABS, tabA11yLabel } from '../src/tabs';
import { swipeBackTarget } from '../src/swipeBack';

describe('아래 메뉴 규칙', () => {
  it('메뉴 3개가 정해진 순서로 나온다', () => {
    expect(TABS.map((t) => t.key)).toEqual(['EVENTS', 'CHATS', 'ME']);
    expect(TABS.map((t) => t.label)).toEqual(['행사', '채팅', '나']);
  });

  it('홈 메뉴는 없다 (행사가 첫 화면)', () => {
    expect(TABS.map((t) => t.key as string)).not.toContain('HOME');
    expect(isTabScreen('HOME')).toBe(false);
  });

  it('메뉴마다 이름과 아이콘이 있고 겹치지 않는다', () => {
    expect(new Set(TABS.map((t) => t.key)).size).toBe(TABS.length);
    expect(new Set(TABS.map((t) => t.icon)).size).toBe(TABS.length);
    for (const t of TABS) expect(t.label.length).toBeGreaterThan(0);
  });

  it('숫자 표시: 0·없음은 숨기고, 99 넘으면 99+', () => {
    expect(badgeText(undefined)).toBeNull();
    expect(badgeText(0)).toBeNull();
    expect(badgeText(-3)).toBeNull();
    expect(badgeText(1)).toBe('1');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
  });

  it('화면 읽기 문구에 개수가 들어간다', () => {
    expect(tabA11yLabel('채팅', 3)).toBe('채팅, 안 읽은 메시지 3개');
    expect(tabA11yLabel('채팅', 120)).toBe('채팅, 안 읽은 메시지 99+개');
    expect(tabA11yLabel('행사', 0)).toBe('행사');
  });

  it('안 읽은 수는 채팅 메뉴에만 붙는다', () => {
    expect(badgeFor('CHATS', { chatUnread: 5 })).toBe(5);
    expect(badgeFor('EVENTS', { chatUnread: 5 })).toBe(0);
    expect(badgeFor('ME', { chatUnread: 5 })).toBe(0);
    expect(badgeFor('CHATS', {})).toBe(0);
  });

  it('메뉴 화면 3개만 메뉴 화면으로 본다', () => {
    for (const k of ['EVENTS', 'CHATS', 'ME']) expect(isTabScreen(k)).toBe(true);
    for (const k of ['CHAT', 'SCHEDULE', 'VERIFY', 'TICKET_MASK', 'APPOINTMENT', 'NOTIFICATIONS'])
      expect(isTabScreen(k)).toBe(false);
  });

  it('눌리는 영역은 44 이상', () => {
    expect(MIN_TOUCH).toBeGreaterThanOrEqual(44);
  });

  it('메뉴 화면에서는 밀어서 뒤로 가는 곳이 없다 (메뉴 사이를 밀어 넘기지 않음)', () => {
    for (const t of TABS) expect(swipeBackTarget(t.key, { partyBack: 'ME' })).toBeNull();
  });
});
