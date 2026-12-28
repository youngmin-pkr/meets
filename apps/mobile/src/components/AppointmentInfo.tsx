/** 어떤 행사에서 언제, 어디서 만나는지. 채팅 목록·대화창·후기에서 똑같이 보입니다. */
import type { ChatAppointmentInfo } from '@meets/shared';
import { View } from 'react-native';
import { Text } from '../Text';
import { chatBadge, chatWhen, todayIso } from '../chatAppointment';
import { colors, fontSize } from '../theme';
import { Badge } from './Badge';

export function AppointmentInfo({ c }: { c: ChatAppointmentInfo & { event: { name: string } } }) {
  const badge = chatBadge(c, todayIso());
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: fontSize.emphasis, fontWeight: '700', color: badge.active ? colors.accent : colors.muted }}>{chatWhen(c)}</Text>
        <Badge label={badge.label} tone={badge.active ? 'highlight' : 'soft'} />
      </View>
      <Text numberOfLines={1} style={{ fontSize: fontSize.emphasis, fontWeight: '900', color: colors.ink }}>{c.event.name}</Text>
      <Text numberOfLines={1} style={{ fontSize: fontSize.body, color: colors.body }}>{c.meetingSpotName}</Text>
    </View>
  );
}
