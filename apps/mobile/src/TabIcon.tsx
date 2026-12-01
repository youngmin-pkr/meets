/** 아래 메뉴 아이콘. 별도 아이콘 꾸러미 없이 도형으로 그립니다. */
import { View } from 'react-native';
import type { TabIconName } from './tabs';

const S = 24;

export function TabIcon({ name, color }: { name: TabIconName; color: string }) {
  const line = 2;
  return (
    <View style={{ width: S, height: S, alignItems: 'center', justifyContent: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === 'home' ? (
        <>
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: 11,
              borderRightWidth: 11,
              borderBottomWidth: 9,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderBottomColor: color,
            }}
          />
          <View style={{ width: 16, height: 10, backgroundColor: color, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />
        </>
      ) : null}
      {name === 'calendar' ? (
        <View style={{ width: 20, height: 20, borderWidth: line, borderColor: color, borderRadius: 4, overflow: 'hidden' }}>
          <View style={{ height: 6, backgroundColor: color }} />
        </View>
      ) : null}
      {name === 'chat' ? (
        <>
          <View style={{ width: 22, height: 16, borderRadius: 7, borderWidth: line, borderColor: color }} />
          <View style={{ position: 'absolute', bottom: 2, left: 6, width: 6, height: 6, backgroundColor: color, transform: [{ rotate: '45deg' }] }} />
        </>
      ) : null}
      {name === 'person' ? (
        <>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }} />
          <View style={{ marginTop: 2, width: 18, height: 9, borderTopLeftRadius: 9, borderTopRightRadius: 9, backgroundColor: color }} />
        </>
      ) : null}
    </View>
  );
}
