/** 구역 제목과, 눌러서 이동하는 카드 */
import { Pressable, View } from 'react-native';
import { Text } from '../Text';
import { colors, fontSize, fontWeight, radius, spacing } from '../theme';
import { keepWords } from '../ui';

export function SectionHeader(props: { title: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 }}>
      <Text accessibilityRole="header" style={{ fontSize: fontSize.emphasis, fontWeight: fontWeight.bold, color: colors.ink }}>{props.title}</Text>
      {props.actionLabel && props.onAction ? (
        <Pressable onPress={props.onAction} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ fontSize: fontSize.body, fontWeight: fontWeight.medium, color: colors.primary }}>{props.actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export type ActionCardTone = 'primary' | 'ink' | 'lime' | 'plain' | 'dashed';

const TONES: Record<ActionCardTone, { bg: string; eyebrow: string; title: string; body: string; border?: string; dashed?: boolean }> = {
  primary: { bg: colors.primary, eyebrow: colors.white, title: colors.white, body: colors.white },
  ink: { bg: colors.ink, eyebrow: colors.lime, title: colors.white, body: colors.onDark },
  lime: { bg: colors.lime, eyebrow: colors.ink, title: colors.ink, body: colors.body },
  plain: { bg: colors.white, eyebrow: colors.muted, title: colors.ink, body: colors.body, border: colors.border },
  dashed: { bg: colors.background, eyebrow: colors.muted, title: colors.ink, body: colors.body, border: colors.muted, dashed: true },
};

/** 제목·설명과 오른쪽 `›`가 있는 카드. 카드 전체가 눌립니다. */
export function ActionCard(props: { tone: ActionCardTone; title: string; body?: string; eyebrow?: string; onPress: () => void }) {
  const t = TONES[props.tone];
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={[props.eyebrow, props.title, props.body].filter(Boolean).join('. ')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.lg,
        borderRadius: radius.md,
        backgroundColor: t.bg,
        borderWidth: t.border ? 1.5 : 0,
        borderColor: t.border,
        borderStyle: t.dashed ? 'dashed' : 'solid',
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        {props.eyebrow ? <Text style={{ fontSize: fontSize.caption, fontWeight: fontWeight.medium, color: t.eyebrow }}>{props.eyebrow}</Text> : null}
        <Text style={[{ fontSize: fontSize.emphasis, lineHeight: 22, fontWeight: fontWeight.bold, color: t.title }, keepWords]}>{props.title}</Text>
        {props.body ? <Text style={[{ fontSize: fontSize.body, lineHeight: 20, color: t.body }, keepWords]}>{props.body}</Text> : null}
      </View>
      <Text accessibilityElementsHidden importantForAccessibility="no" style={{ fontSize: 20, color: t.title }}>›</Text>
    </Pressable>
  );
}
