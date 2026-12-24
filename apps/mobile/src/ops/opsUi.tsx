/** 운영 콘솔 화면이 함께 쓰는 조각 */
import { Pressable } from 'react-native';
import { Text } from '../Text';
import { colors } from '../theme';

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : '잠시 후 다시 시도해 주세요.');

export function Button(props: { label: string; onPress: () => void; kind?: 'primary' | 'plain' | 'danger'; disabled?: boolean }) {
  const kind = props.kind ?? 'plain';
  const bg = kind === 'primary' ? colors.primary : colors.white;
  const fg = kind === 'primary' ? colors.white : kind === 'danger' ? colors.primary : colors.ink;
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!props.disabled }}
      style={{ height: 44, paddingHorizontal: 18, borderRadius: 10, borderWidth: 1.5, borderColor: kind === 'primary' ? colors.primary : colors.border, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: props.disabled ? 0.4 : 1 }}
    >
      <Text style={{ fontSize: 14, fontWeight: '700', color: fg }}>{props.label}</Text>
    </Pressable>
  );
}
