/**
 * 앱 전체의 디자인 기준표
 * 글자 크기, 간격, 둥글기, 색을 여기서만 정합니다. 화면 안에 숫자를 직접 쓰지 않고 이 표에서 가져옵니다.
 * (2026-12-01 사용자 확인: 글자 5단계, 둥글기 8/12/16)
 */

/** 시안의 색 */
export const colors = {
  background: '#FAF8F4',
  ink: '#1B1A22',
  primary: '#C93A22',
  lime: '#D7F26B',
  border: '#E3DED5',
  muted: '#6A6670',
  body: '#4A4650',
  white: '#FFFFFF',
  warnBg: '#FBE3DD',
  /** 어두운 바탕(ink) 위에 놓는 보조 글자 */
  onDark: '#D6D3DC',
  /** 오류·위험을 알리는 색 */
  danger: '#C93A22',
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
