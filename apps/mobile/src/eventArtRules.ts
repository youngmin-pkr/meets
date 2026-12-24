/** 행사 그림 카드의 색과 도형을 고르는 규칙 (화면 코드와 분리해서 테스트합니다) */
import type { EventType } from '@meets/shared';
import { colors } from './theme';

export interface Palette {
  bg: string;
  shape: string;
  accent: string;
  text: string;
}

/** 행사 종류별 색 (기준표의 연한 색만 사용, 글자는 모두 검정) */
export const EVENT_ART_PALETTES: Record<EventType, Palette> = {
  CONCERT: { bg: colors.lilac, shape: colors.highlight, accent: colors.white, text: colors.ink },
  FESTIVAL: { bg: colors.primary, shape: colors.highlight, accent: colors.white, text: colors.ink },
  EXHIBITION: { bg: colors.highlight, shape: colors.white, accent: colors.lilac, text: colors.ink },
  POPUP: { bg: colors.soft, shape: colors.primary, accent: colors.highlight, text: colors.ink },
  EXPO: { bg: colors.white, shape: colors.lilac, accent: colors.primary, text: colors.ink },
};

/** 행사 이름으로 도형 배치를 고릅니다. (같은 행사는 항상 같은 그림, 어느 기기에서나 같음) */
export function artVariant(key: string): number {
  let h = 2166136261;
  for (const ch of key) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h % 3;
}

