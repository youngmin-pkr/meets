/** 앱 글꼴: 프리텐다드. 휴대폰 앱은 전체 글자가 든 파일을 씁니다. (웹은 fonts.web.ts) */
import type { FontFamilyDefinition } from 'expo-font';

export const FONT_FAMILY = 'Pretendard';

export const FONTS: FontFamilyDefinition[] = [
  {
    fontFamily: 'Pretendard',
    fontDefinitions: [
      { path: require('../assets/fonts/Pretendard-Regular.otf'), weight: 400 },
      { path: require('../assets/fonts/Pretendard-Medium.otf'), weight: 500 },
      { path: require('../assets/fonts/Pretendard-Bold.otf'), weight: 700 },
      { path: require('../assets/fonts/Pretendard-ExtraBold.otf'), weight: 900 },
    ],
  },
];
