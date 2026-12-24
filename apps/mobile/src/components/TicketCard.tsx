/** 약속을 티켓처럼 보여 주는 카드와, 지금 어느 단계인지 보여 주는 줄 (2026-12-24 사용자 확인: 레퍼런스 C1·C2) */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '../Text';
import { colors, fontSize, radius, spacing } from '../theme';
import { keepWords } from '../ui';

const NOTCH = 16;

/** 날짜 → 시간 두 줄 → 점선 → 장소·상대. 양옆이 살짝 파여 있어 티켓처럼 보입니다. */
export function TicketCard(props: {
  title: string;
  date: string;
  badge?: ReactNode;
  startTime: string;
  endTime: string;
  /** 시작 시간 옆 설명 (만나는 장소) */
  place: string;
  /** 끝나는 시간 옆 설명 (함께하는 구간) */
  segments: string;
  people: string;
  footer?: ReactNode;
}) {
  const time = (t: string, text: string, first: boolean) => (
    <View style={{ flexDirection: 'row', gap: spacing.md }}>
      <View style={{ alignItems: 'center', width: 12 }}>
        <View style={{ width: 10, height: 10, marginTop: 6, borderRadius: 5, borderWidth: 2, borderColor: first ? colors.accent : colors.highlightLine, backgroundColor: first ? colors.white : colors.highlight }} />
        {first ? <View style={{ flex: 1, width: 2, marginTop: 2, marginBottom: -4, backgroundColor: colors.border }} /> : null}
      </View>
      <Text style={{ width: 50, fontSize: fontSize.emphasis, lineHeight: 22, fontWeight: '900', color: colors.ink }}>{t}</Text>
      <Text style={[{ flex: 1, fontSize: fontSize.body, lineHeight: 22, paddingBottom: first ? spacing.md : 0, color: colors.body }, keepWords]}>{text}</Text>
    </View>
  );
  const notch = { position: 'absolute', top: -NOTCH / 2, width: NOTCH, height: NOTCH, borderRadius: NOTCH / 2, backgroundColor: colors.background } as const;
  return (
    <View style={{ borderRadius: radius.lg, backgroundColor: colors.white }}>
      <View style={{ padding: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: fontSize.body, fontWeight: '500', color: colors.muted }}>{props.date}</Text>
          {props.badge}
        </View>
        <Text style={[{ fontSize: fontSize.emphasis, lineHeight: 23, fontWeight: '900', color: colors.ink }, keepWords]}>{props.title}</Text>
        <View>
          {time(props.startTime, props.place, true)}
          {time(props.endTime, props.segments, false)}
        </View>
      </View>
      <View style={{ height: 1, marginHorizontal: NOTCH, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border }} />
      <View>
        <View style={[notch, { left: -NOTCH / 2 }]} />
        <View style={[notch, { right: -NOTCH / 2 }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.lg }}>
          <Text style={[{ flex: 1, fontSize: fontSize.body, fontWeight: '700', color: colors.ink }, keepWords]}>{props.people}</Text>
          {props.footer}
        </View>
      </View>
    </View>
  );
}

/** 진행 단계: 지난 단계는 민트, 지금 단계는 굵게 */
export function ProgressSteps(props: { labels: readonly string[]; current: number }) {
  return (
    <View accessible accessibilityLabel={`${props.labels.length}단계 중 ${props.current + 1}단계, ${props.labels[props.current]}`} style={{ flexDirection: 'row', gap: spacing.sm }}>
      {props.labels.map((label, i) => (
        <View key={label} style={{ flex: 1, gap: 6 }}>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= props.current ? colors.primary : colors.soft }} />
          <Text style={{ fontSize: fontSize.caption, fontWeight: i === props.current ? '700' : '500', color: i === props.current ? colors.accent : colors.muted }}>{label}</Text>
        </View>
      ))}
    </View>
  );
}
