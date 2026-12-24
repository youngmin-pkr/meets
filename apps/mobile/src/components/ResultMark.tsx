import { View } from 'react-native';
import { Text } from '../Text';
import { colors, fontSize } from '../theme';

/** 그림 하나와 한 문장: 결과를 알려 주는 화면 위쪽 */
export function ResultMark({ mark, warn }: { mark: string; warn?: boolean }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: warn ? colors.warnBg : colors.highlight }}>
      <Text style={{ fontSize: fontSize.display, lineHeight: 36, fontWeight: '900', color: warn ? colors.danger : colors.accent }}>{mark}</Text>
    </View>
  );
}
