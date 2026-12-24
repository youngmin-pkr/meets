/**
 * 운영 콘솔 (데스크톱 화면, 최대 960 폭)
 * 12-1단계: 운영자 로그인, 역할별 메뉴, 오늘 할 일, 인증 검수
 * 12-2단계: 신고 처리 (ReportsView.tsx)
 * 12-3단계: 행사 관리 (EventsView.tsx)
 * 12-4단계: 정책 값 (PolicyView.tsx)
 * 12-5단계: 운영자 권한 (AdminsView.tsx)
 * 권한은 서버가 다시 검사합니다. 여기서 메뉴를 숨기는 것은 편의일 뿐입니다.
 */
import { useFonts } from 'expo-font';
import { FONTS } from '../fonts';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StatusBar, View } from 'react-native';
import { Text, TextInput } from '../Text';
import {
  ADMIN_PASSWORD_MIN_LENGTH,
  ADMIN_ROLE_LABELS,
  isAllowed,
  OPS_MENU_LABELS,
  opsMenuFor,
  TICKET_FAIL_MESSAGES,
  type AdminRoleName,
  type OpsMenuKey,
  type OpsTaskItem,
  type OpsTicketImage,
  type OpsTicketReviewItem,
  type TicketFailReason,
} from '@meets/shared';
import { IS_DEMO } from '../api';
import { colors } from '../theme';
import { keepWords } from '../ui';
import { AdminsView } from './AdminsView';
import { EventsView } from './EventsView';
import { PolicyView } from './PolicyView';
import { opsApi } from './opsApi';
import { DEMO_OPS_ACCOUNTS, DEMO_OPS_PASSWORD } from './opsDemo';
import { waitedText } from './opsFormat';
import { Button, messageOf } from './opsUi';
import { ReportsView } from './ReportsView';

const FAIL_REASONS: TicketFailReason[] = ['UNREADABLE', 'WRONG_EVENT', 'DUPLICATE', 'OTHER'];

const inputStyle = { height: 48, paddingHorizontal: 14, borderWidth: 1.5, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.white, fontSize: 15, color: colors.ink } as const;

/** 임시 비밀번호로 처음 로그인하면, 바꾸기 전에는 다른 화면을 열 수 없습니다. */
function PasswordChangeView(props: { onDone: () => void; onCancel: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (next !== again) return setError('새 비밀번호 두 칸이 서로 달라요.');
    setBusy(true);
    try {
      await opsApi.changePassword(current, next);
      props.onDone();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <View style={{ width: '100%', maxWidth: 380, gap: 14 }}>
        <Text style={{ fontSize: 22, fontWeight: '900', color: colors.ink }}>비밀번호 바꾸기</Text>
        <Text style={[{ fontSize: 13, color: colors.muted }, keepWords]}>임시 비밀번호는 만든 사람도 알아요. 나만 아는 비밀번호({ADMIN_PASSWORD_MIN_LENGTH}자 이상)로 바꿔 주세요.</Text>
        <TextInput value={current} onChangeText={setCurrent} placeholder="임시 비밀번호" accessibilityLabel="지금 비밀번호" secureTextEntry style={inputStyle} />
        <TextInput value={next} onChangeText={setNext} placeholder="새 비밀번호" accessibilityLabel="새 비밀번호" secureTextEntry autoComplete="new-password" style={inputStyle} />
        <TextInput value={again} onChangeText={setAgain} placeholder="새 비밀번호 한 번 더" accessibilityLabel="새 비밀번호 확인" secureTextEntry autoComplete="new-password" style={inputStyle} />
        {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>{error}</Text> : null}
        <Button label="바꾸기" kind="primary" onPress={() => void submit()} disabled={busy || !current || !next || !again} />
        <Button label="로그아웃" onPress={props.onCancel} />
      </View>
    </View>
  );
}

function LoginView(props: { onLoggedIn: (role: AdminRoleName, mustChangePassword: boolean) => void }) {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const r = await opsApi.login(loginId.trim(), password);
      props.onLoggedIn(r.role, r.mustChangePassword);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const input = inputStyle;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <View style={{ width: '100%', maxWidth: 380, gap: 14 }}>
        <Text style={{ fontSize: 26, fontWeight: '900', color: colors.ink }}>운영 콘솔</Text>
        <Text style={[{ fontSize: 13, color: colors.muted }, keepWords]}>운영자 계정으로 로그인해 주세요.</Text>
        <TextInput value={loginId} onChangeText={setLoginId} placeholder="아이디" accessibilityLabel="운영자 아이디" autoCapitalize="none" autoCorrect={false} style={input} />
        <TextInput value={password} onChangeText={setPassword} placeholder="비밀번호" accessibilityLabel="운영자 비밀번호" secureTextEntry onSubmitEditing={() => void submit()} style={input} />
        {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>{error}</Text> : null}
        <Button label={busy ? '확인하는 중…' : '로그인'} kind="primary" onPress={() => void submit()} disabled={busy || !loginId || !password} />
        {IS_DEMO ? (
          <View style={{ gap: 8, padding: 14, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.muted, backgroundColor: colors.white }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.ink }}>역할을 골라 들어가 볼 수 있어요</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DEMO_OPS_ACCOUNTS.map((a) => (
                <Pressable
                  key={a.loginId}
                  onPress={() => {
                    setLoginId(a.loginId);
                    setPassword(DEMO_OPS_PASSWORD);
                  }}
                  accessibilityRole="button"
                  style={{ paddingHorizontal: 12, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{a.label ?? ADMIN_ROLE_LABELS[a.role]}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function TodayView(props: { role: AdminRoleName; onOpenTickets: () => void; onOpenReports: () => void }) {
  const [tasks, setTasks] = useState<OpsTaskItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    opsApi.today().then((r) => setTasks(r.tasks), (e) => setError(messageOf(e)));
  }, []);
  const now = new Date();
  return (
    <View style={{ gap: 16 }}>
      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.ink }}>오늘 할 일</Text>
      <Text style={[{ fontSize: 13, color: colors.muted }, keepWords]}>도움 요청 → 청소년 신고 → 일반 신고 → 인증 검수 순서로 처리해 주세요.</Text>
      {error ? <Text style={{ color: colors.primary, fontWeight: '700' }}>{error}</Text> : null}
      {!tasks && !error ? <ActivityIndicator color={colors.ink} /> : null}
      {tasks && tasks.length === 0 ? (
        <Text style={[{ fontSize: 14, color: colors.body }, keepWords]}>{isAllowed(props.role, 'MANAGE_EVENT', 'USE') ? '오늘 할 일에 쌓이는 일감은 없어요. 행사는 왼쪽의 행사 관리에서 다뤄요.' : '이 역할이 처리할 일감은 없어요. 필요한 기능은 관리자에게 요청해 주세요.'}</Text>
      ) : null}
      {tasks?.map((t, i) => (
        <View key={t.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 14, borderWidth: 1.5, borderColor: t.count > 0 ? colors.ink : colors.border, backgroundColor: colors.white }}>
          <Text style={{ width: 28, fontSize: 18, fontWeight: '900', color: colors.muted }}>{i + 1}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: colors.ink }}>{t.label}</Text>
            <Text style={{ fontSize: 12, color: colors.muted }}>
              {t.count > 0 ? `가장 오래 기다린 건: ${waitedText(t.oldestAt, now)} 전` : '기다리는 건이 없어요'}
            </Text>
          </View>
          <Text style={{ fontSize: 24, fontWeight: '900', color: t.count > 0 ? colors.primary : colors.muted }}>{t.count}건</Text>
          {t.kind === 'TICKET' ? (
            <Button label="검수하러 가기" onPress={props.onOpenTickets} disabled={t.count === 0} />
          ) : (
            <Button label="처리하러 가기" onPress={props.onOpenReports} disabled={t.count === 0} />
          )}
        </View>
      ))}
    </View>
  );
}

function TicketsView(props: { role: AdminRoleName }) {
  const [items, setItems] = useState<OpsTicketReviewItem[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [image, setImage] = useState<OpsTicketImage | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canSeeImage = isAllowed(props.role, 'VIEW_TICKET_IMAGE', 'USE');

  const load = useCallback(() => {
    opsApi.ticketQueue().then(setItems, (e) => setError(messageOf(e)));
  }, []);
  useEffect(load, [load]);

  function select(id: string) {
    setSelected(id);
    setImage(null); // 이미지는 화면에 오래 남기지 않습니다.
    setRejecting(false);
    setError(null);
    setNotice(null);
  }

  async function run(action: () => Promise<void>, done: string) {
    setError(null);
    setBusy(true);
    try {
      await action();
      setNotice(done);
      setSelected(null);
      setImage(null);
      setRejecting(false);
      load();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function showImage(id: string) {
    setError(null);
    setBusy(true);
    try {
      setImage(await opsApi.ticketImage(id, '인증 검수'));
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const current = items?.find((i) => i.id === selected) ?? null;
  const now = new Date();
  return (
    <View style={{ gap: 16 }}>
      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.ink }}>인증 검수</Text>
      <Text style={[{ fontSize: 13, color: colors.muted }, keepWords]}>
        중복 의심 → 신고 재검증 → 자동 인식 실패 → 무작위 점검 순서예요. 승인·반려하면 가린 이미지는 바로 지워져요.
      </Text>
      {notice ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{notice}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>{error}</Text> : null}
      {!items && !error ? <ActivityIndicator color={colors.ink} /> : null}
      {items && items.length === 0 ? <Text style={{ fontSize: 14, color: colors.body }}>검수할 인증이 없어요.</Text> : null}

      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 280, gap: 8 }}>
          {items?.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => select(t.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: t.id === selected }}
              style={{ padding: 14, gap: 3, borderRadius: 12, borderWidth: 1.5, borderColor: t.id === selected ? colors.ink : colors.border, backgroundColor: colors.white }}
            >
              <Text style={{ fontSize: 14, fontWeight: '900', color: colors.ink }}>{t.reasonLabel || '검수 대기'}{t.held ? ' · 보류' : ''}</Text>
              <Text style={{ fontSize: 12, color: colors.muted }}>{t.eventName} · {waitedText(t.createdAt, now)} 기다림</Text>
            </Pressable>
          ))}
        </View>

        {current ? (
          <View style={{ flex: 1, minWidth: 320, gap: 12, padding: 16, borderRadius: 14, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.white }}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: colors.ink }}>{current.eventName}</Text>
            <Text style={{ fontSize: 13, color: colors.body }}>검수 이유: {current.reasonLabel || '검수 대기'}</Text>
            {canSeeImage ? (
              image ? (
                <Image
                  source={{ uri: `data:${image.mimeType};base64,${image.imageBase64}` }}
                  accessibilityLabel="가린 티켓 이미지"
                  style={{ width: '100%', height: 240, backgroundColor: colors.background }}
                  resizeMode="contain"
                />
              ) : (
                <Button label="가린 이미지 보기 (열람이 기록돼요)" onPress={() => void showImage(current.id)} disabled={busy || !current.hasImage} />
              )
            ) : (
              <Text style={[{ fontSize: 12, color: colors.muted }, keepWords]}>이 역할은 인증 원본 이미지를 볼 수 없어요. 이미지 확인은 검수자가 해요.</Text>
            )}
            {rejecting ? (
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>반려 이유를 골라 주세요 (사용자에게 안내돼요)</Text>
                {FAIL_REASONS.map((r) => (
                  <Button key={r} label={TICKET_FAIL_MESSAGES[r].title} kind="danger" disabled={busy} onPress={() => void run(() => opsApi.rejectTicket(current.id, r), '반려했어요.')} />
                ))}
                <Button label="취소" onPress={() => setRejecting(false)} />
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Button label="승인" kind="primary" disabled={busy} onPress={() => void run(() => opsApi.approveTicket(current.id), '승인했어요. 가린 이미지는 지웠어요.')} />
                <Button label="반려" kind="danger" disabled={busy} onPress={() => setRejecting(true)} />
                <Button label="보류" disabled={busy} onPress={() => void run(() => opsApi.holdTicket(current.id), '보류로 표시했어요.')} />
              </View>
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export default function OpsApp() {
  useFonts(FONTS);
  const [role, setRole] = useState<AdminRoleName | null>(null);
  const [menu, setMenu] = useState<OpsMenuKey>('TODAY');
  const [changing, setChanging] = useState(false);

  function logout() {
    setChanging(false);
    opsApi.logout();
    setRole(null);
    setMenu('TODAY');
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar barStyle="dark-content" />
      {!role ? (
        <LoginView
          onLoggedIn={(r, mustChange) => {
            setChanging(mustChange);
            setRole(r);
          }}
        />
      ) : changing ? (
        <PasswordChangeView onDone={() => setChanging(false)} onCancel={logout} />
      ) : (
        <View style={{ flex: 1, flexDirection: 'row', width: '100%', maxWidth: 960, minHeight: 720, alignSelf: 'center' }}>
          <View style={{ width: 200, padding: 16, gap: 8, borderRightWidth: 1.5, borderRightColor: colors.border, backgroundColor: colors.white }}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: colors.ink }}>운영 콘솔</Text>
            <Text style={{ fontSize: 12, color: colors.muted, marginBottom: 12 }}>{ADMIN_ROLE_LABELS[role]}</Text>
            {opsMenuFor(role).map((m) => (
              <Pressable
                key={m}
                onPress={() => setMenu(m)}
                accessibilityRole="button"
                accessibilityState={{ selected: m === menu }}
                style={{ height: 40, paddingHorizontal: 12, borderRadius: 10, justifyContent: 'center', backgroundColor: m === menu ? colors.ink : 'transparent' }}
              >
                <Text style={{ fontSize: 14, fontWeight: '700', color: m === menu ? colors.white : colors.ink }}>{OPS_MENU_LABELS[m]}</Text>
              </Pressable>
            ))}
            <View style={{ flex: 1 }} />
            <Button label="로그아웃" onPress={logout} />
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24 }}>
            {menu === 'TODAY' ? <TodayView role={role} onOpenTickets={() => setMenu('TICKETS')} onOpenReports={() => setMenu('REPORTS')} /> : null}
            {menu === 'REPORTS' ? <ReportsView role={role} /> : null}
            {menu === 'TICKETS' ? <TicketsView role={role} /> : null}
            {menu === 'EVENTS' ? <EventsView role={role} /> : null}
            {menu === 'POLICY' ? <PolicyView /> : null}
            {menu === 'ADMINS' ? <AdminsView /> : null}
          </ScrollView>
        </View>
      )}
    </View>
  );
}
