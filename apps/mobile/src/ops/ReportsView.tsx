/**
 * 운영 콘솔의 신고 처리 화면 (12-2단계)
 * 왼쪽 목록, 오른쪽 상세. 권한은 서버가 다시 검사하고, 여기서 버튼을 숨기는 것은 편의일 뿐입니다.
 * 대화 기록은 다른 신고로 옮기면 화면에서 바로 지웁니다.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text, TextInput } from '../Text';
import {
  APPOINTMENT_STATUS_LABELS,
  formatSeoulShort,
  isAllowed,
  REPORT_PRIORITY_LABELS,
  REPORT_RESOLVE_ACTION_CODES,
  REPORT_RESOLVE_ACTIONS,
  REPORT_STATUS_LABELS,
  type AdminReportChat,
  type AdminReportDetail,
  type AdminReportQueueItem,
  type AdminRoleName,
  type AppointmentStatus,
} from '@meets/shared';
import { colors } from '../theme';
import { keepWords } from '../ui';
import { opsApi } from './opsApi';
import { waitedText } from './opsFormat';
import { Button, messageOf } from './opsUi';

const SIDE_LABELS = { REPORTER: '신고한 사람', TARGET: '신고당한 사람', SYSTEM: '안내' } as const;

/** 누르기 전에 한 번 더 확인할 조치 */
interface Pending {
  question: string;
  run: () => Promise<void>;
}

const line = { fontSize: 13, color: colors.body } as const;
const heading = { fontSize: 13, fontWeight: '900', color: colors.ink, marginTop: 4 } as const;

export function ReportsView(props: { role: AdminRoleName }) {
  const [items, setItems] = useState<AdminReportQueueItem[] | null>(null);
  const [detail, setDetail] = useState<AdminReportDetail | null>(null);
  const [chat, setChat] = useState<AdminReportChat | null>(null);
  const [reason, setReason] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** 마지막으로 고른 신고. 늦게 도착한 다른 신고의 응답은 버립니다. */
  const selected = useRef<string | null>(null);

  const canChat = isAllowed(props.role, 'VIEW_REPORT_CHAT', 'USE');
  const canPropose = isAllowed(props.role, 'SUSPEND_USER', 'PROPOSE');
  const canConfirm = isAllowed(props.role, 'SUSPEND_USER', 'CONFIRM');

  const load = useCallback(() => {
    opsApi.reportQueue().then(setItems, (e) => setError(messageOf(e)));
  }, []);
  useEffect(load, [load]);

  async function open(id: string) {
    selected.current = id;
    setDetail(null);
    setChat(null);
    setReason('');
    setPending(null);
    setError(null);
    setNotice(null);
    try {
      const d = await opsApi.reportDetail(id);
      if (selected.current === id) setDetail(d);
    } catch (e) {
      if (selected.current === id) setError(messageOf(e));
    }
  }

  /** 조치를 실행하고 목록과 상세를 다시 불러옵니다. 종결되면 상세를 닫습니다. */
  async function run(id: string, action: () => Promise<void>, done: string, closes = false) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await action();
      load();
      if (closes) {
        selected.current = null;
        setDetail(null);
        setChat(null);
      } else {
        const d = await opsApi.reportDetail(id);
        if (selected.current === id) setDetail(d);
      }
      setReason('');
      setNotice(done);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setPending(null);
      setBusy(false);
    }
  }

  async function showChat(id: string) {
    setError(null);
    setBusy(true);
    try {
      const c = await opsApi.reportChat(id, reason);
      if (selected.current !== id) return;
      setChat(c);
      setReason(''); // 대화를 본 사유가 다음 조치의 사유로 그대로 쓰이지 않게 비웁니다.
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  const now = new Date();
  const d = detail;
  const mine = !!d && d.status === 'IN_REVIEW' && d.assignedToMe;
  const arrived = (at: string | null) => (at ? `${formatSeoulShort(at)} 도착` : '도착 기록 없음');

  const reasonInput = (
    <TextInput
      value={reason}
      onChangeText={setReason}
      placeholder="사유를 적어 주세요 (기록에 남아요)"
      accessibilityLabel="처리 사유"
      maxLength={300}
      style={{ minHeight: 44, paddingHorizontal: 12, borderWidth: 1.5, borderColor: colors.border, borderRadius: 10, fontSize: 14, color: colors.ink }}
    />
  );

  return (
    <View style={{ gap: 16 }}>
      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.ink }}>신고 처리</Text>
      <Text style={[{ fontSize: 13, color: colors.muted }, keepWords]}>도움 요청 → 청소년 → 일반 순서이고, 같으면 오래 기다린 건이 먼저예요.</Text>
      {notice ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{notice}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>{error}</Text> : null}
      {!items && !error ? <ActivityIndicator color={colors.ink} /> : null}
      {items && items.length === 0 ? <Text style={{ fontSize: 14, color: colors.body }}>처리할 신고가 없어요.</Text> : null}

      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <View style={{ width: 250, flexGrow: 1, gap: 8 }}>
          {items?.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => void open(r.id)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ selected: r.id === d?.id }}
              style={{ padding: 14, gap: 3, borderRadius: 12, borderWidth: 1.5, borderColor: r.id === d?.id ? colors.ink : colors.border, backgroundColor: colors.white }}
            >
              <Text style={{ fontSize: 12, fontWeight: '900', color: r.priority === 'GENERAL' ? colors.muted : colors.primary }}>
                {REPORT_PRIORITY_LABELS[r.priority]} · {REPORT_STATUS_LABELS[r.status]}
                {r.assignedToMe ? ' · 내 담당' : ''}
                {r.orphaned ? ' · 담당자 없음' : ''}
              </Text>
              <Text style={[{ fontSize: 14, fontWeight: '900', color: colors.ink }, keepWords]}>{r.categoryLabel}</Text>
              <Text style={{ fontSize: 12, color: colors.muted }}>{r.eventName} · {waitedText(r.createdAt, now)} 기다림</Text>
            </Pressable>
          ))}
        </View>

        {d ? (
          <View style={{ width: 340, flexGrow: 2, gap: 10, padding: 16, borderRadius: 14, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.white }}>
            <Text style={[{ fontSize: 16, fontWeight: '900', color: colors.ink }, keepWords]}>{d.categoryLabel}</Text>
            <Text style={line}>상태: {REPORT_STATUS_LABELS[d.status]}{d.orphaned ? ' · 담당자 없음' : d.assigned && !d.assignedToMe ? ' · 다른 담당자' : ''}</Text>
            <Text style={[line, keepWords]}>{d.detail ?? '적은 내용이 없어요.'}</Text>

            <Text style={heading}>약속</Text>
            <Text style={line}>
              {d.eventName} · {d.appointment.date} {d.appointment.startTime}~{d.appointment.endTime} ·{' '}
              {APPOINTMENT_STATUS_LABELS[d.appointment.status as AppointmentStatus]}
            </Text>
            <Text style={line}>신고한 사람: {d.reporter.nickname} · {arrived(d.reporter.arrivedAt)}</Text>
            <Text style={line}>신고당한 사람: {d.target.nickname} · {arrived(d.target.arrivedAt)}</Text>
            <Text style={line}>상대의 지난 신고 {d.targetPastReports.total}건 (사실로 확인 {d.targetPastReports.upheld}건)</Text>

            {d.status === 'QUEUED' ? (
              <Button label="내가 담당하기" kind="primary" disabled={busy} onPress={() => void run(d.id, () => opsApi.claimReport(d.id), '담당자로 지정됐어요.')} />
            ) : null}

            {d.orphaned ? (
              <View style={{ gap: 8 }}>
                <Text style={[line, keepWords]}>담당자의 계정이 꺼졌거나 신고 처리 권한이 없어졌어요. 넘겨받아야 이어서 처리할 수 있어요.</Text>
                {reasonInput}
                <Button label="넘겨받기" kind="primary" disabled={busy || !reason.trim()} onPress={() => void run(d.id, () => opsApi.takeoverReport(d.id, reason), '내 담당으로 넘겨받았어요.')} />
              </View>
            ) : null}

            {mine && canChat ? (
              <>
                <Text style={heading}>대화 기록</Text>
                {chat ? (
                  <View style={{ gap: 6, padding: 12, borderRadius: 10, backgroundColor: colors.background }}>
                    {chat.messages.length === 0 ? <Text style={line}>나눈 대화가 없어요.</Text> : null}
                    {chat.messages.map((m) => (
                      <Text key={m.seq} style={[line, keepWords]}>
                        {formatSeoulShort(m.createdAt)} · {SIDE_LABELS[m.side]}: {m.body}
                        {m.contactDetected ? ' (연락처 감지)' : ''}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}
            {d.status === 'IN_REVIEW' && !canChat ? (
              <Text style={[{ fontSize: 12, color: colors.muted }, keepWords]}>이 역할은 대화 기록을 볼 수 없어요. 대화 확인은 신고 담당이 해요.</Text>
            ) : null}

            {d.pendingSuspension ? (
              <>
                <Text style={heading}>이용 정지 제안</Text>
                <Text style={[line, keepWords]}>제안 사유: {d.pendingSuspension.reason}</Text>
                {!canConfirm || d.pendingSuspension.proposedByMe ? (
                  <Text style={[{ fontSize: 12, color: colors.muted }, keepWords]}>제안한 사람이 아닌 관리자가 확정해야 정지돼요.</Text>
                ) : null}
              </>
            ) : null}

            {pending ? (
              <View style={{ gap: 8, padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: colors.primary }}>
                <Text style={[{ fontSize: 14, fontWeight: '900', color: colors.ink }, keepWords]}>{pending.question}</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label="네, 진행할게요" kind="primary" disabled={busy} onPress={() => void pending.run()} />
                  <Button label="아니요" disabled={busy} onPress={() => setPending(null)} />
                </View>
              </View>
            ) : mine ? (
              <View style={{ gap: 8 }}>
                <Text style={heading}>조치</Text>
                {reasonInput}
                {canChat ? <Button label="대화 기록 보기 (열람이 기록돼요)" disabled={busy || !reason.trim()} onPress={() => void showChat(d.id)} /> : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {REPORT_RESOLVE_ACTION_CODES.map((a) => (
                    <Button
                      key={a}
                      label={REPORT_RESOLVE_ACTIONS[a].label}
                      disabled={busy || !reason.trim()}
                      onPress={() =>
                        setPending({
                          question: `'${REPORT_RESOLVE_ACTIONS[a].label}'(으)로 종결할까요? 되돌릴 수 없어요.`,
                          run: () => run(d.id, () => opsApi.resolveReport(d.id, a, reason), '조치하고 종결했어요.', true),
                        })
                      }
                    />
                  ))}
                  {canPropose ? (
                    <Button
                      label="이용 정지 제안"
                      kind="danger"
                      disabled={busy || !reason.trim()}
                      onPress={() =>
                        setPending({
                          question: '이용 정지를 제안할까요? 다른 관리자가 확정해야 정지돼요.',
                          run: () => run(d.id, () => opsApi.proposeSuspension(d.id, reason), '이용 정지를 제안했어요.'),
                        })
                      }
                    />
                  ) : null}
                </View>
              </View>
            ) : d.pendingSuspension && canConfirm && !d.pendingSuspension.proposedByMe ? (
              <View style={{ gap: 8 }}>
                <Button
                  label="정지 확정"
                  kind="danger"
                  disabled={busy}
                  onPress={() => {
                    const approvalId = d.pendingSuspension!.approvalId;
                    setPending({
                      question: '이용을 정지할까요? 로그인이 풀리고 진행 중인 약속이 끝나요.',
                      run: () => run(d.id, () => opsApi.confirmSuspension(approvalId), '이용을 정지하고 신고를 종결했어요.', true),
                    });
                  }}
                />
                {reasonInput}
                <Button
                  label="정지하지 않고 되돌리기"
                  disabled={busy || !reason.trim()}
                  onPress={() => void run(d.id, () => opsApi.declineSuspension(d.pendingSuspension!.approvalId, reason), '정지 제안을 되돌렸어요.')}
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}
