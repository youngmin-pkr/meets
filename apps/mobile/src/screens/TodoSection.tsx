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
import { showIntroCard, todoText, upcomingAppointments } from '../appointmentMode';
import { colors } from '../theme';
import { keepWords, styles } from '../ui';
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
  onInstant: (eventId: string) => void;
}) {
  const { proposals, appointments, instant } = props.data;
  const { onReview, onProposals, onAppointment, onInstant } = props;
  const today = todayIso();
  const received = proposals?.filter((p) => p.direction === 'RECEIVED' && p.status === 'SENT') ?? [];
  const sent = proposals?.filter((p) => p.direction === 'SENT' && p.status === 'SENT') ?? [];
  const upcoming = upcomingAppointments(appointments);
  const todos = upcoming.map((a) => ({ a, text: todoText(a, today) })).filter((x) => x.text);
  const soonest = received.map((p) => p.expiresAt).sort()[0];
  const reviewable = appointments.filter((a) => a.review.canWrite);
  const intro = proposals !== null && showIntroCard(proposals, appointments);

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
      {instant.map((i) => (
        <Pressable
          key={`instant-${i.event.id}`}
          onPress={() => onInstant(i.event.id)}
          accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14, backgroundColor: colors.ink }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.lime }}>지금 갈래요</Text>
            <Text style={[{ fontSize: 15, fontWeight: '900', color: colors.white }, keepWords]}>{i.active ? '행사장에 있다고 알렸어요' : `${i.event.name}에 지금 있나요?`}</Text>
            <Text style={[{ fontSize: 12, color: colors.white }, keepWords]}>같이 갈 사람을 지금 바로 찾아봐요</Text>
          </View>
          <Arrow color={colors.white} />
        </Pressable>
      ))}

      {(proposals ?? [])
        .filter((p) => p.status === 'DRAFT' && p.consent?.needsMyAgreement)
        .map((p) => (
          <Pressable
            key={`consent-${p.id}`}
            onPress={onProposals}
            accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14, backgroundColor: colors.primary }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.white }}>오늘 할 일</Text>
              <Text style={[{ fontSize: 15, fontWeight: '900', color: colors.white }, keepWords]}>일행 제안에 동의해 주세요</Text>
              <Text style={[{ fontSize: 12, color: colors.white }, keepWords]}>{`${p.event.name} · ${p.counterpart.nickname}님에게`}</Text>
            </View>
            <Arrow color={colors.white} />
          </Pressable>
        ))}

      {todos.map(({ a, text }) => (
        <Pressable
          key={`todo-${a.id}`}
          onPress={() => onAppointment(a)}
          accessibilityRole="button"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14, backgroundColor: colors.primary }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.white }}>오늘 할 일</Text>
            <Text style={[{ fontSize: 15, fontWeight: '900', color: colors.white }, keepWords]}>{text!.title}</Text>
            <Text style={[{ fontSize: 12, color: colors.white }, keepWords]}>{text!.body}</Text>
          </View>
          <Arrow color={colors.white} />
        </Pressable>
      ))}

      {upcoming.map((a) => (
        <Pressable
          key={a.id}
          onPress={() => onAppointment(a)}
          accessibilityRole="button"
          style={{ gap: 8, padding: 16, borderRadius: 16, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.white }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.muted }}>{`다가오는 약속 · ${APPOINTMENT_STATUS_LABELS[a.status]}`}</Text>
            <Badge label={dDayLabel(a.day.date, today)} />
          </View>
          <Text style={[{ fontSize: 16, fontWeight: '900', color: colors.ink }, keepWords]}>{a.event.name}</Text>
          <Text style={[{ fontSize: 13, color: colors.body }, keepWords]}>
            {`${dateText(a.day.date)} ${a.day.startTime} · ${a.segments.map((s) => s.label).join(', ') || '행사 시간'} · ${companionsLabel(a)}`}
          </Text>
          {a.unreadMessages ? (
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>{`안 읽은 메시지 ${a.unreadMessages}개`}</Text>
          ) : null}
        </Pressable>
      ))}

      <Pressable
        onPress={onProposals}
        accessibilityRole="button"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14, backgroundColor: received.length ? colors.lime : colors.white, borderWidth: received.length ? 0 : 1.5, borderColor: colors.border }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 14, fontWeight: '900', color: colors.ink }}>{`받은 제안 ${received.length}건 · 보낸 제안 ${sent.length}건`}</Text>
          <Text style={[{ fontSize: 12, color: colors.body }, keepWords]}>
            {soonest ? `답하지 않으면 ${describeRemaining(soonest, new Date()).replace(' 남음', '')} 뒤 만료돼요` : '제안을 주고받으면 여기에 보여요'}
          </Text>
        </View>
        <Arrow />
      </Pressable>

      {reviewable.length > 0 ? (
        <Pressable
          onPress={() => onReview(reviewable[0])}
          accessibilityRole="button"
          style={[styles.row, { padding: 16, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted }]}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>후기를 남겨 주세요</Text>
            <Text style={[{ fontSize: 12, color: colors.muted }, keepWords]}>{`지난 만남 ${reviewable.length}건 · 점수 없이 상황만 골라요`}</Text>
          </View>
          <Arrow color={colors.muted} />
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

