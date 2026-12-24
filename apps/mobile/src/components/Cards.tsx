/** 구역 제목과, 눌러서 이동하는 카드 */
import { Children, type ReactNode } from 'react';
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
          <Text style={{ fontSize: fontSize.body, fontWeight: fontWeight.medium, color: colors.accent }}>{props.actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export type ActionCardTone = 'highlight' | 'soft' | 'plain';

const TONES: Record<ActionCardTone, string> = { highlight: colors.highlight, soft: colors.soft, plain: colors.white };

/** 제목·설명과 오른쪽 `›`가 있는 카드. 카드 전체가 눌립니다. */
export function ActionCard(props: { tone: ActionCardTone; title: string; body?: string; eyebrow?: string; onPress: () => void }) {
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
        borderRadius: radius.lg,
        backgroundColor: TONES[props.tone],
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        {props.eyebrow ? <Text style={{ fontSize: fontSize.caption, fontWeight: fontWeight.medium, color: colors.accent }}>{props.eyebrow}</Text> : null}
        <Text style={[{ fontSize: fontSize.emphasis, lineHeight: 22, fontWeight: fontWeight.bold, color: colors.ink }, keepWords]}>{props.title}</Text>
        {props.body ? <Text style={[{ fontSize: fontSize.body, lineHeight: 20, color: colors.body }, keepWords]}>{props.body}</Text> : null}
      </View>
      <Text accessibilityElementsHidden importantForAccessibility="no" style={{ fontSize: 20, color: colors.ink }}>›</Text>
    </Pressable>
  );
}

/** 흰 카드 하나에 여러 줄을 담는 목록. 줄 사이에만 얇은 선이 있습니다. */
export function ListCard({ children }: { children: ReactNode }) {
  const rows = Children.toArray(children);
  return (
    <View style={{ borderRadius: radius.lg, backgroundColor: colors.white, paddingHorizontal: spacing.lg }}>
      {rows.map((r, i) => (
        <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>{r}</View>
      ))}
    </View>
  );
}

/** ListCard 안의 한 줄: 제목 + 설명 + `›`. marked면 노란 점으로 알립니다. */
export function ListRow(props: { title: string; body?: string; marked?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64, paddingVertical: spacing.md }}>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[{ fontSize: fontSize.body, fontWeight: fontWeight.medium, color: colors.ink }, keepWords]}>{props.title}</Text>
          {props.marked ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.highlightLine }} /> : null}
        </View>
        {props.body ? <Text style={[{ fontSize: fontSize.caption, lineHeight: 17, color: colors.muted }, keepWords]}>{props.body}</Text> : null}
      </View>
      <Text accessibilityElementsHidden importantForAccessibility="no" style={{ fontSize: 20, color: colors.muted }}>›</Text>
    </Pressable>
  );
}
