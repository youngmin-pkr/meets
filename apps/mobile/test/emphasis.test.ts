import { splitEmphasis } from '../src/emphasis';

// 앱 코드에는 Node 타입이 없어서, 파일을 읽는 데 필요한 것만 알려 줍니다.
declare const require: (name: string) => {
  readdirSync(path: string, options: { recursive: true }): string[];
  readFileSync(path: string, encoding: 'utf8'): string;
};
declare const __dirname: string;
const { readdirSync, readFileSync } = require('fs');

test('별표로 감싼 부분만 굵게 나눈다', () => {
  expect(splitEmphasis('약속 **3시간 전**까지')).toEqual([
    { text: '약속 ', strong: false },
    { text: '3시간 전', strong: true },
    { text: '까지', strong: false },
  ]);
  expect(splitEmphasis('그대로')).toEqual([{ text: '그대로', strong: false }]);
  expect(splitEmphasis('**끝이 없음')).toEqual([{ text: '**끝이 없음', strong: false }]);
});

test('모든 화면이 앱 글꼴이 적용된 글자를 쓴다 (react-native의 Text를 직접 쓰지 않음)', () => {
  const src = `${__dirname}/../src`;
  const files = readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.tsx') && f !== 'Text.tsx');
  const direct = files.filter((f) => /import \{[^}]*\bText(Input)?\b[^}]*\} from 'react-native'/.test(readFileSync(`${src}/${f}`, 'utf8')));
  expect(files.length).toBeGreaterThan(20);
  expect(direct).toEqual([]);
});
