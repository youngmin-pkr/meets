/** 작은 알약 모양 표시 (D-day, 참석 인증, 템포 일치 등) */
import { View } from 'react-native';
import { Text } from '../Text';
import { colors, fontSize, fontWeight, radius } from '../theme';

export type BadgeTone = 'red' | 'ink' | 'lime' | 'line' | 'warn';

const TONES: Record<BadgeTone, { bg: string; fg: string; border?: string }> = {
  red: { bg: colors.primary, fg: colors.white },
  ink: { bg: colors.ink, fg: colors.lime },
  lime: { bg: colors.lime, fg: colors.ink },
  line: { bg: colors.white, fg: colors.ink, border: colors.ink },
  warn: { bg: colors.warnBg, fg: colors.ink },
};

export function Badge({ label, tone = 'red' }: { label: string; tone?: BadgeTone }) {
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
        borderWidth: t.border ? 1.5 : 0,
        borderColor: t.border,
      }}
    >
      <Text style={{ fontSize: fontSize.caption, fontWeight: fontWeight.medium, color: t.fg }}>{label}</Text>
    </View>
  );
}
