/** 검색 칸: 홈에서는 누르면 행사 탭으로 가는 모양(SearchBar), 행사 탭에서는 직접 입력하는 칸(SearchInput) */
import { Pressable, View } from 'react-native';
import { Text, TextInput } from '../Text';
import { colors, fontSize, radius, spacing } from '../theme';

function SearchIcon() {
  // 글자 대신 도형으로 그려서 어느 기기에서나 같게 보입니다.
  return (
    <View accessibilityElementsHidden importantForAccessibility="no" style={{ width: 16, height: 16 }}>
      <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.muted }} />
      <View style={{ position: 'absolute', right: 0, bottom: 1, width: 6, height: 2, backgroundColor: colors.muted, transform: [{ rotate: '45deg' }] }} />
    </View>
  );
}

const box = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.md,
  height: 52,
  paddingHorizontal: spacing.lg,
  borderRadius: radius.md,
  borderWidth: 1.5,
  borderColor: colors.border,
  backgroundColor: colors.white,
} as const;

export function SearchBar(props: { placeholder: string; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} accessibilityRole="search" accessibilityLabel={props.placeholder} style={box}>
      <SearchIcon />
      <Text style={{ fontSize: fontSize.body, color: colors.muted }}>{props.placeholder}</Text>
    </Pressable>
  );
}

export function SearchInput(props: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  accessibilityLabel: string;
}) {
  return (
    <View style={box}>
      <SearchIcon />
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        autoFocus={props.autoFocus}
        placeholder={props.placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={props.accessibilityLabel}
        style={[{ flex: 1, height: 48, fontSize: fontSize.emphasis, color: colors.ink }, { outlineStyle: 'none' } as object]}
      />
      {props.value ? (
        <Pressable
          onPress={() => props.onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="검색어 지우기"
          hitSlop={8}
          style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.border }}
        >
          <Text style={{ fontSize: fontSize.caption, fontWeight: '900', color: colors.body }}>✕</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
