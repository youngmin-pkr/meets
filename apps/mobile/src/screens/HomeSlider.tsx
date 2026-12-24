/**
 * 홈의 곧 열리는 행사 넘기는 이미지 (서비스 안내 카드는 2026-12-22 사용자 요청으로 뺌)
 */
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '../Text';
import { describeEventDateRange, type EventSummary } from '@meets/shared';
import { EventArt } from '../EventArt';
import { colors, fontSize } from '../theme';
import { swipeGuardProps } from '../ui';

const HEIGHT = 196;

export function HomeSlider(props: { events: EventSummary[]; onOpenEvent: (e: EventSummary) => void }) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const count = props.events.length;

  function go(i: number) {
    setIndex(i);
    scroll.current?.scrollTo({ x: i * width, animated: true });
  }

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: 10 }}>
      <View style={{ height: HEIGHT, borderRadius: 18, overflow: 'hidden' }} {...swipeGuardProps}>
        {width > 0 ? (
          <ScrollView
            ref={scroll}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={32}
            onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {props.events.map((e) => (
              <Pressable
                key={e.id}
                onPress={() => props.onOpenEvent(e)}
                accessibilityRole="button"
                accessibilityLabel={`곧 열리는 행사: ${e.name}, ${describeEventDateRange(e.days.map((d) => d.date))}, ${e.venue}`}
                style={{ width, height: HEIGHT }}
              >
                <EventArt event={e} width={width} height={HEIGHT - 78} radius={0} showDate />
                <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingTop: 12, backgroundColor: colors.ink, gap: 2 }}>
                  <Text style={{ fontSize: fontSize.caption, fontWeight: '900', color: colors.lime }}>곧 열리는 행사</Text>
                  <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: '900', color: colors.white }}>{e.name}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 12, color: colors.white }}>{`${describeEventDateRange(e.days.map((d) => d.date))} · ${e.venue}`}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
        {Array.from({ length: count }, (_, i) => (
          <Pressable
            key={i}
            onPress={() => go(i)}
            accessibilityRole="button"
            accessibilityLabel={`${count}장 중 ${i + 1}번째 보기`}
            accessibilityState={{ selected: i === index }}
            hitSlop={8}
            style={{ width: i === index ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === index ? colors.ink : colors.border }}
          />
        ))}
      </View>
    </View>
  );
}
