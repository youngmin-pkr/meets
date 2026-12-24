/** 겹친 두 동그라미: '겹치는 만큼만 함께'를 나타내는 앱의 그림. 시작 화면과 빈 화면에서 같이 씁니다. */
import { View } from 'react-native';
import { colors } from '../theme';

export function Overlap({ size }: { size: number }) {
  const gap = size * 0.58;
  const circle = { position: 'absolute', top: 0, width: size, height: size, borderRadius: size / 2 } as const;
  return (
    <View style={{ width: size + gap, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[circle, { left: gap, backgroundColor: colors.lilac }]} />
      <View style={[circle, { left: 0, backgroundColor: colors.primary, overflow: 'hidden' }]}>
        <View style={[circle, { left: gap, backgroundColor: colors.highlight }]} />
      </View>
    </View>
  );
}
