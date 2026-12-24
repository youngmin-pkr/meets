/** 웹용 프리텐다드: 자주 쓰는 글자만 담은 작은 파일이라 빨리 열립니다. 없는 글자는 기기 글꼴로 보입니다. */
import { FontDisplay, type FontFamilyDefinition } from 'expo-font';

export const FONT_FAMILY = 'Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

const display = FontDisplay.SWAP;
export const FONTS: FontFamilyDefinition[] = [
  {
    fontFamily: 'Pretendard',
    fontDefinitions: [
      { path: require('../assets/fonts/Pretendard-Regular.subset.woff2'), weight: 400, display },
      { path: require('../assets/fonts/Pretendard-Medium.subset.woff2'), weight: 500, display },
      { path: require('../assets/fonts/Pretendard-Bold.subset.woff2'), weight: 700, display },
      { path: require('../assets/fonts/Pretendard-ExtraBold.subset.woff2'), weight: 900, display },
    ],
  },
];
