/**
 * 홈: 인사 → 검색 → 오늘 할 일 → 내 약속 → 곧 열리는 행사
 * 무엇을 어떤 순서와 색으로 보일지는 src/homeLayout.ts의 규칙을 따릅니다.
 */
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../Text';
import {
  APPOINTMENT_STATUS_LABELS,
  companionsLabel,
  dDayLabel,
  describeRemaining,
  formatSeoulShort,
  todayInSeoul,
  type AppointmentView,
  type EventCategory,
  type EventSummary,
  type InstantEventView,
  type ProposalView,
} from '@meets/shared';
import { api, type HomeSummary } from '../api';
import { todoText, upcomingAppointments } from '../appointmentMode';
import { ActionCard, Badge, ErrorBanner, ListCard, ListRow, LoadingBlock, SearchBar, SectionHeader, TicketCard } from '../components';
import { buildHomeTasks, proposalSummary, splitHomeTasks, type HomeTask } from '../homeLayout';
import { colors, fontSize, fontWeight, spacing } from '../theme';
import { keepWords, Page, TabBar, TextButton, type Tab } from '../ui';
import { HomeSlider } from './HomeSlider';
import { dateText } from './ProposalScreens';

const todayIso = () => {
  const t = todayInSeoul();
  return `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
};

const timeOf = (iso: string) => formatSeoulShort(iso).split(' ').pop() ?? '';

/** 가입을 마친 사람의 첫 화면 */
export function HomeScreen(props: {
  nickname: string;
  onFindEvents: (category?: EventCategory) => void;
  /** 검색창을 누르면 행사 탭의 검색으로 */
  onSearch: () => void;
  onOpenEvent: (e: EventSummary) => void;
  /** 후기를 남길 수 있는 만남 하나를 골라 후기 시작 화면으로 */
  onReview: (a: AppointmentView) => void;
  onProposals: () => void;
  onAppointment: (a: AppointmentView) => void;
  onNotifications: () => void;
  /** 오늘 열리는 행사에서 '지금 갈래요' */
  onInstant: (eventId: string) => void;
  onTab: (t: Tab) => void;
}) {
  const [proposals, setProposals] = useState<ProposalView[] | null>(null);
  const [appointments, setAppointments] = useState<AppointmentView[]>([]);
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [instant, setInstant] = useState<InstantEventView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setError(null);
    Promise.all([api.listProposals(), api.listAppointments(), api.getHomeSummary(), api.listEvents({})]).then(
      ([p, a, s, list]) => {
        setProposals(p);
        setAppointments(a);
        setSummary(s);
        // 행사 목록은 날짜 순서로 옵니다.
        setEvents(list);
      },
      (e: Error) => setError(e.message),
    );
  }, [reload]);
  useEffect(() => {
    api.getInstantEvents().then(setInstant, () => undefined);
  }, []);

  const today = todayIso();
  const received = proposals?.filter((p) => p.direction === 'RECEIVED' && p.status === 'SENT') ?? [];
  const sent = proposals?.filter((p) => p.direction === 'SENT' && p.status === 'SENT') ?? [];
  const upcoming = upcomingAppointments(appointments);
  const soonest = received.map((p) => p.expiresAt).sort()[0];
  const chatUnread = appointments.reduce((n, a) => n + a.unreadMessages, 0);
  const reviewable = appointments.filter((a) => a.review.canWrite);

  // 오늘 할 일: 카드 글은 여기서 만들고, 순서와 색은 homeLayout이 정합니다.
  const consents = (proposals ?? []).filter((p) => p.status === 'DRAFT' && p.consent?.needsMyAgreement);
  const tasks = buildHomeTasks([
    ...consents.map((p) => ({
      kind: 'CONSENT' as const,
      id: p.id,
      title: '일행 제안에 동의해 주세요',
      body: `${p.event.name} · ${p.counterpart.nickname}님에게`,
    })),
    ...upcoming.flatMap((a) => {
      const text = todoText(a, today);
      return text ? [{ kind: 'APPOINTMENT' as const, id: a.id, title: text.title, body: text.body }] : [];
    }),
    ...instant.map((i) => ({
      kind: 'INSTANT' as const,
      id: i.event.id,
      title: i.active ? '행사장에 있다고 알렸어요' : `${i.event.name}에 지금 있나요?`,
      body: '같이 갈 사람을 지금 바로 찾아봐요',
    })),
  ]);
  const { shown, hiddenCount } = splitHomeTasks(tasks, expanded);
  const proposalRow = proposalSummary(received.length, sent.length);

  function openTask(t: HomeTask) {
    if (t.kind === 'INSTANT') return props.onInstant(t.id);
    if (t.kind === 'CONSENT') return props.onProposals();
    const a = appointments.find((x) => x.id === t.id);
    if (a) props.onAppointment(a);
  }

  return (
    <Page tabBar={<TabBar current="HOME" onChange={props.onTab} chatUnread={chatUnread} />}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[{ fontSize: fontSize.title, lineHeight: 30, fontWeight: fontWeight.bold, color: colors.ink }, keepWords]}>
            {`안녕하세요, ${props.nickname}님\n${tasks.length > 0 ? `오늘 할 일이 ${tasks.length}개 있어요` : '어떤 행사에 가세요?'}`}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          {summary?.hasVerifiedTicket ? <Badge label="참석 인증" tone="soft" /> : null}
          <Pressable
            onPress={props.onNotifications}
            accessibilityRole="button"
            accessibilityLabel={summary?.unreadNotifications ? `알림, 읽지 않은 알림 ${summary.unreadNotifications}개` : '알림'}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <BellIcon />
            {summary?.unreadNotifications ? (
              <View style={{ position: 'absolute', top: 9, right: 9, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.highlightLine, borderWidth: 2, borderColor: colors.background }} />
            ) : null}
          </Pressable>
        </View>
      </View>

      <SearchBar placeholder="행사·장소 검색" onPress={props.onSearch} />

      <ErrorBanner message={error} onRetry={() => setReload((n) => n + 1)} />
      {proposals === null && !error ? <LoadingBlock /> : null}

      {tasks.length > 0 ? (
        <View style={{ gap: spacing.md }}>
          {shown.map((t) => (
            <ActionCard key={`${t.kind}-${t.id}`} tone={t.tone} eyebrow={t.eyebrow} title={t.title} body={t.body} onPress={() => openTask(t)} />
          ))}
          {hiddenCount > 0 ? <TextButton label={`${hiddenCount}개 더 보기`} onPress={() => setExpanded(true)} /> : null}
        </View>
      ) : null}

      {upcoming.length > 0 || proposals !== null || reviewable.length > 0 ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="내 약속" />
          {upcoming.slice(0, 1).map((a) => (
            <Pressable key={a.id} onPress={() => props.onAppointment(a)} accessibilityRole="button" accessibilityLabel={`${a.event.name}, ${dateText(a.day.date)}, ${companionsLabel(a)}. 약속 보기`}>
              <TicketCard
                title={a.event.name}
                date={`${dateText(a.day.date)} · ${APPOINTMENT_STATUS_LABELS[a.status]}`}
                badge={<Badge label={dDayLabel(a.day.date, today)} tone="highlight" />}
                startTime={timeOf(a.startsAt)}
                endTime={timeOf(a.endsAt)}
                place={a.meetingSpot.name}
                segments={a.segments.map((s) => s.label).join(', ') || '행사 시간 중'}
                people={`${companionsLabel(a)}과 함께`}
                footer={a.unreadMessages ? <Badge label={`새 메시지 ${a.unreadMessages}`} tone="soft" /> : undefined}
              />
            </Pressable>
          ))}

          <ListCard>
            {upcoming.slice(1).map((a) => (
              <ListRow
                key={a.id}
                title={a.event.name}
                body={`${dateText(a.day.date)} ${timeOf(a.startsAt)} · ${companionsLabel(a)}${a.unreadMessages ? ` · 새 메시지 ${a.unreadMessages}` : ''}`}
                marked={a.unreadMessages > 0}
                onPress={() => props.onAppointment(a)}
              />
            ))}
            {proposals !== null ? (
              <ListRow
                title={proposalRow.title}
                body={soonest ? `답하지 않으면 ${describeRemaining(soonest, new Date()).replace(' 남음', '')} 뒤 만료돼요` : undefined}
                marked={proposalRow.marked}
                onPress={props.onProposals}
              />
            ) : null}
            {reviewable.length > 0 ? (
              <ListRow title="후기를 남겨 주세요" body={`지난 만남 ${reviewable.length}건`} onPress={() => props.onReview(reviewable[0])} />
            ) : null}
          </ListCard>
        </View>
      ) : null}

      <View style={{ gap: spacing.md }}>
        <SectionHeader title="곧 열리는 행사" actionLabel="전체 보기" onAction={() => props.onFindEvents()} />
        {events.length > 0 ? <HomeSlider events={events.slice(0, 4)} onOpenEvent={props.onOpenEvent} /> : null}
      </View>
    </Page>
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
