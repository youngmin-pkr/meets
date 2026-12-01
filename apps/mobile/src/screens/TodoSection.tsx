/**
 * 행사 화면 위쪽의 '할 일' 영역: 지금 갈래요, 일행 동의, 오늘 할 일, 다가오는 약속, 제안 요약, 후기 요청.
 * 약속 탭과 알림 탭이 생기면(3·4번 조각) 이 파일의 카드들을 그쪽으로 옮깁니다.
 */
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  APPOINTMENT_STATUS_LABELS,
  companionsLabel,
  dDayLabel,
  describeRemaining,
  todayInSeoul,
  type AppointmentView,
  type InstantEventView,
  type ProposalView,
} from '@meets/shared';
import { api, type HomeSummary } from '../api';
import { showIntroCard, upcomingAppointments } from '../appointmentMode';
import { needsMark, proposalLine, splitAppointments, summarizeTodos } from '../todoRules';
import { colors } from '../theme';
import { keepWords } from '../ui';
import { Arrow, Badge } from './AppointmentScreens';
import { dateText } from './ProposalScreens';

const todayIso = () => {
  const t = todayInSeoul();
  return `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
};

export type TodoData = {
  proposals: ProposalView[] | null;
  appointments: AppointmentView[];
  summary: HomeSummary | null;
  instant: InstantEventView[];
  error: string | null;
};

/** 할 일 영역과 알림 종, 채팅 안 읽은 수에 필요한 자료를 한 번에 불러옵니다. */
export function useTodoData(): TodoData {
  const [proposals, setProposals] = useState<ProposalView[] | null>(null);
  const [appointments, setAppointments] = useState<AppointmentView[]>([]);
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [instant, setInstant] = useState<InstantEventView[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.listProposals(), api.listAppointments(), api.getHomeSummary()]).then(
      ([p, a, s]) => {
        setProposals(p);
        setAppointments(a);
        setSummary(s);
      },
      (e: Error) => setError(e.message),
    );
  }, []);
  useEffect(() => {
    api.getInstantEvents().then(setInstant, () => undefined);
  }, []);

  return { proposals, appointments, summary, instant, error };
}

/** 인사와 알림 종 (행사 화면 맨 위) */
export function GreetingBar(props: { nickname: string; summary: HomeSummary | null; onNotifications: () => void }) {
  const { summary } = props;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 13, color: colors.muted }}>오늘도 즐거운 행사 되세요</Text>
        <Text style={[{ fontSize: 24, lineHeight: 32, fontWeight: '900', color: colors.ink }, keepWords]}>{`안녕하세요, ${props.nickname}님`}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {summary?.hasVerifiedTicket ? <Badge label="참석 인증" tone="ink" /> : null}
        <Pressable
          onPress={props.onNotifications}
          accessibilityRole="button"
          accessibilityLabel={summary?.unreadNotifications ? `알림, 읽지 않은 알림 ${summary.unreadNotifications}개` : '알림'}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <BellIcon />
          {summary?.unreadNotifications ? (
            <View style={{ position: 'absolute', top: 9, right: 9, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.background }} />
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}

export function TodoSection(props: {
  data: TodoData;
  onReview: (a: AppointmentView) => void;
  onProposals: () => void;
  onAppointment: (a: AppointmentView) => void;
}) {
  const { proposals, appointments } = props.data;
  const { onReview, onProposals, onAppointment } = props;
  const [expanded, setExpanded] = useState(false);
  const today = todayIso();
  const received = proposals?.filter((p) => p.direction === 'RECEIVED' && p.status === 'SENT') ?? [];
  const sent = proposals?.filter((p) => p.direction === 'SENT' && p.status === 'SENT') ?? [];
  const upcoming = upcomingAppointments(appointments);
  const { shown, hidden } = splitAppointments(upcoming, expanded);
  const { pick, more } = summarizeTodos({ proposals, appointments, today });
  const soonest = received.map((p) => p.expiresAt).sort()[0];
  const line = proposalLine(received.length, sent.length);
  const intro = proposals !== null && showIntroCard(proposals, appointments);

  function openPick() {
    if (!pick) return;
    if (pick.kind === 'CONSENT') onProposals();
    else if (pick.kind === 'REVIEW') onReview(pick.appointment);
    else onAppointment(pick.appointment);
  }

  return (
    <>
      {intro ? (
        <View style={{ gap: 6, padding: 16, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted }}>
          <Text style={{ fontSize: 14, fontWeight: '900', color: colors.ink }}>같이 가고, 원하는 만큼만 함께해요</Text>
          <Text style={[{ fontSize: 12, lineHeight: 18, color: colors.body }, keepWords]}>
            아래에서 같이 갈 행사를 골라 일정과 스타일을 알려 주세요. 공개된 장소에서 만나고, 연락처는 주고받지 않아도 돼요.
          </Text>
        </View>
      ) : null}

      {/* 색이 있는 큰 박스는 '지금 해야 할 일' 하나만 */}
      {pick ? (
        <Pressable
          onPress={openPick}
          accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14, backgroundColor: colors.primary }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.white }}>{more > 0 ? `해야 할 일 · 외 ${more}건` : '해야 할 일'}</Text>
            <Text style={[{ fontSize: 15, fontWeight: '900', color: colors.white }, keepWords]}>{pick.title}</Text>
            <Text style={[{ fontSize: 12, color: colors.white }, keepWords]}>{pick.body}</Text>
          </View>
          <Arrow color={colors.white} />
        </Pressable>
      ) : null}

      {/* 약속은 박스 하나 안에 줄로 */}
      {upcoming.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 14, fontWeight: '900', color: colors.ink }}>내 약속</Text>
          <View style={{ borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white }}>
            {shown.map((a, idx) => (
              <Pressable
                key={a.id}
                onPress={() => onAppointment(a)}
                accessibilityRole="button"
                style={{ gap: 4, padding: 14, borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: colors.border }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Text numberOfLines={1} style={[{ flex: 1, fontSize: 15, fontWeight: '900', color: colors.ink }, keepWords]}>{a.event.name}</Text>
                  <Badge label={dDayLabel(a.day.date, today)} />
                </View>
                <Text style={[{ fontSize: 12, color: colors.body }, keepWords]}>
                  {`${dateText(a.day.date)} ${a.day.startTime} · ${companionsLabel(a)} · ${APPOINTMENT_STATUS_LABELS[a.status]}`}
                </Text>
                {needsMark(a, today, pick) ? <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>확인할 일이 있어요</Text> : null}
                {a.unreadMessages ? <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{`안 읽은 메시지 ${a.unreadMessages}개`}</Text> : null}
              </Pressable>
            ))}
            {hidden > 0 || expanded ? (
              <Pressable
                onPress={() => setExpanded(!expanded)}
                accessibilityRole="button"
                style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: colors.border }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>{expanded ? '접기' : `약속 ${hidden}건 더 보기`}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* 제안은 있을 때만, 글자 한 줄 */}
      {line ? (
        <Pressable onPress={onProposals} accessibilityRole="button" style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{line}</Text>
            {soonest ? <Text style={{ fontSize: 12, color: colors.muted }}>{`답하지 않으면 ${describeRemaining(soonest, new Date()).replace(' 남음', '')} 뒤 만료돼요`}</Text> : null}
          </View>
          <Arrow />
        </Pressable>
      ) : null}
    </>
  );
}

function BellIcon() {
  // 종 모양 (글자 대신 도형으로 그려서 어느 기기에서나 같게 보입니다)
  return (
    <View style={{ alignItems: 'center' }} accessibilityElementsHidden importantForAccessibility="no">
      <View style={{ width: 16, height: 15, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 2, borderBottomWidth: 0, borderColor: colors.ink }} />
      <View style={{ width: 22, height: 2, backgroundColor: colors.ink, borderRadius: 1 }} />
      <View style={{ width: 6, height: 3, marginTop: 1, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: colors.ink }} />
    </View>
  );
}

