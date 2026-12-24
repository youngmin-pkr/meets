/**
 * 앱 전체의 디자인 기준표
 * 글자 크기, 간격, 둥글기, 색을 여기서만 정합니다. 화면 안에 숫자를 직접 쓰지 않고 이 표에서 가져옵니다.
 * (2026-12-01 사용자 확인: 글자 5단계, 둥글기 8/12/16)
 */

/**
 * 색 (2026-12-24 사용자 확인: 레퍼런스 C '예약 화면'의 색감)
 * 바탕은 옅은 회색, 카드는 흰색, 버튼은 검정. 색은 차분한 파랑 하나만 포인트로 씁니다.
 */
export const colors = {
  background: '#F5F6F8',
  ink: '#1A1C20',
  /** 버튼과 고른 것. 위에 놓는 글자는 onPrimary */
  primary: '#1A1C20',
  onPrimary: '#FFFFFF',
  /** 파란 글자와 숫자 표시 (흰 바탕에서 잘 읽히는 진한 파랑) */
  accent: '#3A64BA',
  /** 진행 막대·점·얇은 선에 쓰는 파랑 */
  point: '#5078D8',
  /** 지금 해야 할 일 하나, 눈여겨볼 표시의 옅은 파란 바탕 */
  highlight: '#E4ECFB',
  /** 조용한 칸과 두 번째 버튼 */
  soft: '#EAECF0',
  /** 그림·내 말풍선에 쓰는 연한 파랑 */
  tint: '#C9D8F5',
  border: '#E3E5EA',
  muted: '#646871',
  body: '#474A52',
  white: '#FFFFFF',
  /** 오류·위험을 알리는 상자와 글자 */
  warnBg: '#FCEBE9',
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
