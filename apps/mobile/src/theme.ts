/**
 * 앱 전체의 디자인 기준표
 * 글자 크기, 간격, 둥글기, 색을 여기서만 정합니다. 화면 안에 숫자를 직접 쓰지 않고 이 표에서 가져옵니다.
 * (2026-12-01 사용자 확인: 글자 5단계, 둥글기 8/12/16)
 */

/**
 * 색 (2026-12-24 사용자 확인: 레퍼런스 A1 '마보'의 색감)
 * 바탕은 연보라, 카드는 흰색. 진한 색으로 큰 면을 채우지 않습니다.
 */
export const colors = {
  background: '#F4F4FC',
  ink: '#1E2126',
  /** 버튼을 채우는 민트. 위에 놓는 글자는 onPrimary */
  primary: '#7FD1C7',
  onPrimary: '#1E2126',
  /** 민트 계열 글자·얇은 표시 (흰 바탕에서 잘 읽히는 진한 색) */
  accent: '#1F6F66',
  /** 고른 것, 지금 해야 할 일 하나 */
  highlight: '#F9E29C',
  highlightLine: '#E9C250',
  /** 고르지 않은 카드, 조용한 표시 */
  soft: '#E8E7F4',
  /** 그림·내 말풍선에 쓰는 조금 더 진한 연보라 */
  lilac: '#CFCFF1',
  border: '#E4E3F0',
  muted: '#676777',
  body: '#4A4B58',
  white: '#FFFFFF',
  /** 오류·위험을 알리는 상자와 글자 */
  warnBg: '#FCE9E6',
  danger: '#B93A32',
};

/** 글자 크기: 5단계. 이보다 작은 글자는 쓰지 않습니다. */
export const fontSize = {
  /** 보조 설명, 시각, 뱃지 */
  caption: 12,
  /** 본문 */
  body: 14,
  /** 강조 문장, 버튼 */
  emphasis: 16,
  /** 화면 안의 제목 */
  title: 22,
  /** 화면 맨 위 큰 제목 */
  display: 28,
} as const;

/** 글자 굵기: 가장 굵은 900은 제목과 버튼에만 씁니다. */
export const fontWeight = {
  regular: '400',
  medium: '700',
  bold: '900',
} as const;

/** 간격 */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

/** 모서리 둥글기 */
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
