/** "약속 **3시간 전**까지"처럼 별표 두 개로 감싼 부분을 굵게 보여 주기 위해 나눕니다. */
export function splitEmphasis(text: string): Array<{ text: string; strong: boolean }> {
  return text
    .split(/\*\*(.+?)\*\*/s)
    .map((part, i) => ({ text: part, strong: i % 2 === 1 }))
    .filter((p) => p.text !== '');
}
