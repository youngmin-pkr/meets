/** 불러오는 중 · 비어 있음 · 오류를 모든 화면에서 같은 모양으로 보여 주는 조각 */
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '../Text';
import { colors, fontSize, fontWeight, radius, spacing } from '../theme';
import { keepWords, PrimaryButton } from '../ui';

/** 불러오는 중: 빙글 도는 표시와 짧은 문장 */
export function LoadingBlock({ text = '불러오는 중이에요…' }: { text?: string }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={text}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg }}
    >
      <ActivityIndicator color={colors.ink} />
      <Text style={{ fontSize: fontSize.body, color: colors.muted }}>{text}</Text>
    </View>
  );
}

/** 비어 있을 때: 안내 문장과, 필요하면 다음에 할 일 버튼 */
export function EmptyState(props: { text: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View
      style={{
        gap: spacing.md,
        alignItems: 'center',
        padding: spacing.xxl,
        borderRadius: radius.lg,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: colors.border,
      }}
    >
      <Text style={[{ fontSize: fontSize.body, lineHeight: 22, color: colors.body, textAlign: 'center' }, keepWords]}>{props.text}</Text>
      {props.actionLabel && props.onAction ? (
        <View style={{ alignSelf: 'stretch' }}>
          <PrimaryButton label={props.actionLabel} onPress={props.onAction} dark />
        </View>
      ) : null}
    </View>
  );
}

/** 오류: 눈에 띄는 상자. 다시 시도할 수 있으면 버튼을 같이 보여 줍니다. */
export function ErrorBanner(props: { message: string | null; onRetry?: () => void }) {
  if (!props.message) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        gap: spacing.sm,
        padding: spacing.lg,
        borderRadius: radius.md,
        backgroundColor: colors.warnBg,
        borderWidth: 1.5,
        borderColor: colors.danger,
      }}
    >
      <Text style={[{ fontSize: fontSize.body, lineHeight: 21, fontWeight: fontWeight.medium, color: colors.ink }, keepWords]}>{props.message}</Text>
      {props.onRetry ? (
        <Pressable onPress={props.onRetry} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ fontSize: fontSize.body, fontWeight: fontWeight.bold, color: colors.danger }}>다시 시도</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
