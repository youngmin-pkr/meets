/** 작은 알약 모양 표시 (D-day, 참석 인증, 템포 일치 등) */
import { View } from 'react-native';
import { Text } from '../Text';
import { colors, fontSize, fontWeight, radius } from '../theme';

export type BadgeTone = 'primary' | 'soft' | 'highlight' | 'line' | 'warn';

const TONES: Record<BadgeTone, { bg: string; fg: string }> = {
  primary: { bg: colors.primary, fg: colors.onPrimary },
  soft: { bg: colors.soft, fg: colors.ink },
  highlight: { bg: colors.highlight, fg: colors.ink },
  line: { bg: colors.background, fg: colors.body },
  warn: { bg: colors.warnBg, fg: colors.ink },
};

export function Badge({ label, tone = 'primary' }: { label: string; tone?: BadgeTone }) {
  const t = TONES[tone];
  return (
    <View
      style={{
        minHeight: 24,
        justifyContent: 'center',
        paddingHorizontal: 10,
        paddingVertical: 2,
        borderRadius: radius.pill,
        backgroundColor: t.bg,
      }}
    >
      <Text style={{ fontSize: fontSize.caption, fontWeight: fontWeight.medium, color: t.fg }}>{label}</Text>
    </View>
  );
}
