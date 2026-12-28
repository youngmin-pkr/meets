import { colors, fontSize, radius, spacing } from '../src/theme';

/** 글자색과 바탕색의 밝기 차이(대비)를 계산합니다. 4.5 이상이면 읽기 편한 기준입니다. (WCAG AA) */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('디자인 기준표', () => {
  it('글자 크기는 5단계이고 모두 12 이상이며 커지는 순서입니다', () => {
    const sizes = Object.values(fontSize);
    expect(sizes).toHaveLength(5);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(12);
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
  });

  it('간격과 둥글기는 커지는 순서입니다', () => {
    const s = Object.values(spacing);
    const r = Object.values(radius);
    expect([...s].sort((a, b) => a - b)).toEqual(s);
    expect([...r].sort((a, b) => a - b)).toEqual(r);
    expect([radius.sm, radius.md, radius.lg]).toEqual([8, 12, 16]);
  });

  it('색은 사용자가 고른 회색 바탕, 검정 버튼, 파란 포인트입니다', () => {
    expect(colors).toMatchObject({ background: '#F5F6F8', primary: '#1A1C20', point: '#5078D8', highlight: '#E4ECFB' });
  });

  it.each([
    ['본문 글자 / 바탕', colors.body, colors.background],
    ['보조 글자 / 바탕', colors.muted, colors.background],
    ['보조 글자 / 회색 칸', colors.muted, colors.soft],
    ['버튼 글자 / 검정 버튼', colors.onPrimary, colors.primary],
    ['흰 글자 / 파란 표시', colors.white, colors.accent],
    ['본문 글자 / 옅은 파란 카드', colors.body, colors.highlight],
    ['파란 글자 / 옅은 파란 카드', colors.accent, colors.highlight],
    ['파란 글자 / 바탕', colors.accent, colors.background],
    ['파란 글자 / 회색 칸', colors.accent, colors.soft],
    ['검정 글자 / 내 말풍선', colors.ink, colors.tint],
    ['검정 글자 / 오류 상자', colors.ink, colors.warnBg],
    ['오류 글자 / 바탕', colors.danger, colors.background],
    ['오류 글자 / 오류 상자', colors.danger, colors.warnBg],
  ])('글자 대비가 4.5 이상입니다: %s', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

// 앱 코드에는 Node 타입이 없어서, 파일을 읽는 데 필요한 것만 알려 줍니다.
declare const require: (name: string) => { readFileSync(path: string, encoding: 'utf8'): string };
declare const __dirname: string;
const { readFileSync } = require('fs');

describe('다듬은 화면은 글자 크기를 기준표에서만 가져옵니다', () => {
  // 기호를 크게 그리는 곳(‹ › ⋯ →)만 숫자를 직접 씁니다.
  const symbols = /backText:|>[›⋯→]</;

  it.each(['ui.tsx', 'screens/ChatScreens.tsx', 'screens/AppointmentScreens.tsx', 'screens/SafetyScreens.tsx', 'screens/CandidateScreens.tsx', 'screens/ProposalScreens.tsx', 'screens/InputFlowScreens.tsx', 'screens/TicketScreens.tsx', 'screens/ReviewScreens.tsx', 'screens/VerifyScreen.tsx', 'screens/ProfileScreen.tsx', 'screens/FandomScreen.tsx', 'screens/ReadyScreen.tsx', 'screens/InfoScreens.tsx'])('%s', (file) => {
    const lines = readFileSync(`${__dirname}/../src/${file}`, 'utf8').split('\n');
    expect(lines.filter((l: string) => /fontSize: *[0-9]|fontSize: [^,}]*\? *[0-9]/.test(l) && !symbols.test(l))).toEqual([]);
  });
});
