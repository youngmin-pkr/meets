/**
 * 운영 콘솔의 행사 관리 화면 (12-3a, 12-3b단계): 목록, 등록, 수정, 제보 검수, 행사 취소(두 명 확인)
 * 권한과 내용 검사는 서버가 다시 합니다.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text, TextInput } from '../Text';
import {
  checkEventInput,
  describeEventDateRange,
  EVENT_INPUT_LIMITS,
  EVENT_STATUS_LABELS,
  EVENT_STATUS_STATES,
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  isAllowed,
  type AdminEventDetail,
  type AdminEventListItem,
  type AdminRoleName,
  type EventInput,
  type EventStatusState,
} from '@meets/shared';
import { ApiError } from '../apiTypes';
import { colors } from '../theme';
import { keepWords } from '../ui';
import { emptyEventForm, formFromEvent, newEventDay, type EventForm } from './eventForm';
import { opsApi } from './opsApi';
import { Button, messageOf } from './opsUi';

const NEW = 'new';
const heading = { fontSize: 13, fontWeight: '900', color: colors.ink, marginTop: 6 } as const;
const small = { fontSize: 12, color: colors.muted } as const;

function Field(props: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; max?: number; width?: number; editable: boolean }) {
  return (
    <View style={{ gap: 4, width: props.width, flexGrow: props.width ? 0 : 1 }}>
      <Text style={small}>{props.label}</Text>
      <TextInput
        value={props.value}
        onChangeText={props.onChange}
        placeholder={props.placeholder}
        maxLength={props.max}
        editable={props.editable}
        accessibilityLabel={props.label}
        autoCapitalize="none"
        autoCorrect={false}
        style={{ height: 40, paddingHorizontal: 10, borderWidth: 1.5, borderColor: colors.border, borderRadius: 8, fontSize: 14, color: colors.ink, backgroundColor: props.editable ? colors.white : colors.background }}
      />
    </View>
  );
}

function Choice(props: { label: string; selected: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: props.selected, disabled: !!props.disabled }}
      style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1.5, borderColor: props.selected ? colors.ink : colors.border, backgroundColor: props.selected ? colors.ink : colors.white, justifyContent: 'center' }}
    >
      <Text style={{ fontSize: 13, fontWeight: '700', color: props.selected ? colors.white : colors.ink }}>{props.label}</Text>
    </Pressable>
  );
}

const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' } as const;

export function EventsView(props: { role: AdminRoleName }) {
  const canPropose = isAllowed(props.role, 'CANCEL_EVENT', 'PROPOSE');
  const canConfirm = isAllowed(props.role, 'CANCEL_EVENT', 'CONFIRM');
  const [items, setItems] = useState<AdminEventListItem[] | null>(null);
  const [filter, setFilter] = useState<EventStatusState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminEventDetail | null>(null);
  const [form, setForm] = useState<EventForm | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  /** 누르기 전에 한 번 더 확인할 취소 제안·확정 */
  const [asking, setAsking] = useState<'PROPOSE' | 'CONFIRM' | null>(null);
  /** 일정 변경 확인을 기다리는 중이면 영향받는 약속 수 */
  const [confirming, setConfirming] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** 마지막으로 고른 행사. 늦게 도착한 다른 행사의 응답은 버립니다. */
  const current = useRef<string | null>(null);

  const load = useCallback(() => {
    opsApi.eventList().then(setItems, (e) => setError(messageOf(e)));
  }, []);
  useEffect(load, [load]);

  function reset(id: string | null) {
    current.current = id;
    setSelected(id);
    setDetail(null);
    setForm(id === NEW ? emptyEventForm() : null);
    setRejectReason('');
    setCancelReason('');
    setAsking(null);
    setConfirming(null);
    setError(null);
    setNotice(null);
  }

  function show(d: AdminEventDetail) {
    current.current = d.id;
    setSelected(d.id);
    setDetail(d);
    setForm(formFromEvent(d));
  }

  async function open(id: string) {
    reset(id);
    try {
      const d = await opsApi.eventDetail(id);
      if (current.current === id) show(d);
    } catch (e) {
      if (current.current === id) setError(messageOf(e));
    }
  }

  async function run(action: () => Promise<void>) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function save(confirmed: boolean) {
    if (!form) return;
    setConfirming(null);
    if (!form.type) {
      setError('유형을 골라 주세요.');
      return;
    }
    const input: EventInput = { ...form, type: form.type };
    const check = checkEventInput(input);
    if (!check.ok) {
      setError(check.message);
      return;
    }
    await run(async () => {
      try {
        const saved = detail ? await opsApi.updateEvent(detail.id, input, confirmed) : await opsApi.createEvent(input);
        show(saved);
        setNotice(detail ? '저장했어요.' : '행사를 등록했어요.');
        load();
      } catch (e) {
        if (e instanceof ApiError && e.code === 'CONFIRM_REQUIRED') {
          setConfirming(Number(e.detail?.affectedAppointments ?? 0));
          return;
        }
        throw e;
      }
    });
  }

  /** 검수 시작·승인·반려 뒤에 목록과 상세를 다시 불러옵니다. */
  const review = (action: () => Promise<void>, done: string) =>
    run(async () => {
      const id = detail!.id;
      await action();
      load();
      const d = await opsApi.eventDetail(id);
      if (current.current === id) show(d);
      setRejectReason('');
      setCancelReason('');
      setAsking(null);
      setNotice(done);
    });

  const cancellable = !!detail && (detail.status === 'REGISTERED' || detail.status === 'CHANGED');

  // 제보됨은 검수를 시작한 뒤에 고치고, 반려·취소된 행사는 고칠 수 없습니다.
  const editable = !detail || detail.status === 'REVIEWING' || detail.status === 'REGISTERED' || detail.status === 'CHANGED';
  const dirty = !!detail && !!form && JSON.stringify(form) !== JSON.stringify(formFromEvent(detail));
  const shown = items?.filter((e) => !filter || e.status === filter);

  /** 칸을 고치면 일정 변경 확인은 다시 받아야 합니다. */
  const edit = (patch: Partial<EventForm>) => {
    setForm((f) => (f ? { ...f, ...patch } : f));
    setConfirming(null);
  };
  const editDay = (i: number, patch: Partial<EventForm['days'][number]>) =>
    edit({ days: form!.days.map((d, n) => (n === i ? { ...d, ...patch } : d)) });
  const editSegment = (i: number, j: number, patch: Partial<EventForm['days'][number]['segments'][number]>) =>
    editDay(i, { segments: form!.days[i].segments.map((s, n) => (n === j ? { ...s, ...patch } : s)) });
  const editSpot = (i: number, patch: Partial<EventForm['meetingSpots'][number]>) =>
    edit({ meetingSpots: form!.meetingSpots.map((s, n) => (n === i ? { ...s, ...patch } : s)) });
  const locked = !editable || busy;

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontSize: 22, fontWeight: '900', color: colors.ink }}>행사 관리</Text>
        <Button label="새 행사 등록" kind="primary" disabled={busy} onPress={() => reset(NEW)} />
      </View>
      <View style={row}>
        <Choice label="전체" selected={!filter} onPress={() => setFilter(null)} />
        {EVENT_STATUS_STATES.map((s) => (
          <Choice key={s} label={EVENT_STATUS_LABELS[s]} selected={filter === s} onPress={() => setFilter(s)} />
        ))}
      </View>
      {notice ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{notice}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>{error}</Text> : null}
      {!items && !error ? <ActivityIndicator color={colors.ink} /> : null}
      {shown && shown.length === 0 ? <Text style={{ fontSize: 14, color: colors.body }}>해당하는 행사가 없어요.</Text> : null}

      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <View style={{ width: 210, flexGrow: 1, gap: 8 }}>
          {shown?.map((e) => (
            <Pressable
              key={e.id}
              onPress={() => void open(e.id)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ selected: e.id === selected }}
              style={{ padding: 14, gap: 3, borderRadius: 12, borderWidth: 1.5, borderColor: e.id === selected ? colors.ink : colors.border, backgroundColor: colors.white }}
            >
              <Text style={{ fontSize: 12, fontWeight: '900', color: colors.muted }}>
                {EVENT_STATUS_LABELS[e.status]}{e.reportCount ? ` · 제보 ${e.reportCount}건` : ''}{e.cancelPending ? ' · 취소 제안' : ''}
              </Text>
              <Text style={[{ fontSize: 14, fontWeight: '900', color: colors.ink }, keepWords]}>{e.name}</Text>
              <Text style={small}>{describeEventDateRange(e.dates) || '날짜 미정'}{e.venue ? ` · ${e.venue}` : ''}</Text>
            </Pressable>
          ))}
        </View>

        {selected && !form && !error ? <ActivityIndicator color={colors.ink} /> : null}
        {form ? (
          <View style={{ width: 420, flexGrow: 3, gap: 10, padding: 16, borderRadius: 14, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.white }}>
            <Text style={{ fontSize: 16, fontWeight: '900', color: colors.ink }}>
              {detail ? `${EVENT_STATUS_LABELS[detail.status]} 행사` : '새 행사'}
            </Text>
            {detail?.statusReason ? <Text style={{ fontSize: 13, color: colors.body }}>사유: {detail.statusReason}</Text> : null}

            {detail && detail.reports.length > 0 ? (
              <View style={{ gap: 4, padding: 12, borderRadius: 10, backgroundColor: colors.background }}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: colors.ink }}>사용자 제보 {detail.reports.length}건</Text>
                {detail.reports.map((r) => (
                  <Text key={r.id} style={[{ fontSize: 12, color: colors.body }, keepWords]}>
                    {[r.name, r.dateText, r.placeText, r.officialUrl].filter(Boolean).join(' · ')}
                  </Text>
                ))}
              </View>
            ) : null}

            {detail?.status === 'REPORTED' ? (
              <Button label="검수 시작" kind="primary" disabled={busy} onPress={() => void review(() => opsApi.startEventReview(detail.id), '검수를 시작했어요.')} />
            ) : (
              <>
                <Field label="행사 이름" value={form.name} onChange={(v) => edit({ name: v })} max={EVENT_INPUT_LIMITS.name} editable={!locked} />
                <Text style={heading}>유형</Text>
                <View style={row}>
                  {EVENT_TYPES.map((t) => (
                    <Choice key={t} label={EVENT_TYPE_LABELS[t]} selected={form.type === t} disabled={locked} onPress={() => edit({ type: t })} />
                  ))}
                </View>
                <Field label="장소" value={form.venue} onChange={(v) => edit({ venue: v })} max={EVENT_INPUT_LIMITS.venue} editable={!locked} />
                <Field label="공식 링크" value={form.officialUrl} onChange={(v) => edit({ officialUrl: v })} placeholder="https://" editable={!locked} />
                <View style={row}>
                  <Choice label="티켓 필요" selected={form.ticketRequired} disabled={locked} onPress={() => edit({ ticketRequired: true })} />
                  <Choice label="무료·예약제" selected={!form.ticketRequired} disabled={locked} onPress={() => edit({ ticketRequired: false })} />
                </View>

                {form.days.map((d, i) => (
                  <View key={i} style={{ gap: 8, paddingTop: 8, borderTopWidth: 1.5, borderTopColor: colors.border }}>
                    <Text style={heading}>날짜 {i + 1}</Text>
                    <View style={row}>
                      <Field label={`날짜 ${i + 1}`} value={d.date} onChange={(v) => editDay(i, { date: v })} placeholder="2027-01-15" width={130} editable={!locked} />
                      <Field label={`날짜 ${i + 1} 시작`} value={d.startTime} onChange={(v) => editDay(i, { startTime: v })} placeholder="11:00" width={100} editable={!locked} />
                      <Field label={`날짜 ${i + 1} 끝`} value={d.endTime} onChange={(v) => editDay(i, { endTime: v })} placeholder="20:00" width={100} editable={!locked} />
                      {editable && form.days.length > 1 ? (
                        <Button label="날짜 빼기" disabled={busy} onPress={() => edit({ days: form.days.filter((_, n) => n !== i) })} />
                      ) : null}
                    </View>
                    {d.segments.map((s, j) => (
                      <View key={j} style={row}>
                        <Field label={`${i + 1}-${j + 1} 구간 이름`} value={s.label} onChange={(v) => editSegment(i, j, { label: v })} max={EVENT_INPUT_LIMITS.segmentLabel} width={160} editable={!locked} />
                        <Field label={`${i + 1}-${j + 1} 시작`} value={s.startTime} onChange={(v) => editSegment(i, j, { startTime: v })} placeholder="14:00" width={90} editable={!locked} />
                        <Field label={`${i + 1}-${j + 1} 끝`} value={s.endTime} onChange={(v) => editSegment(i, j, { endTime: v })} placeholder="16:00" width={90} editable={!locked} />
                        {editable ? <Button label="빼기" disabled={busy} onPress={() => editDay(i, { segments: d.segments.filter((_, n) => n !== j) })} /> : null}
                      </View>
                    ))}
                    {editable ? <Button label="같이 볼 구간 더하기" disabled={busy} onPress={() => editDay(i, { segments: [...d.segments, { label: '', startTime: '', endTime: '' }] })} /> : null}
                  </View>
                ))}
                {editable ? <Button label="날짜 더하기" disabled={busy} onPress={() => edit({ days: [...form.days, newEventDay()] })} /> : null}

                <Text style={heading}>만날 장소 (공개된 곳이 하나 이상 있어야 해요)</Text>
                {form.meetingSpots.map((s, i) => (
                  <View key={i} style={row}>
                    <Field label={`만날 장소 ${i + 1}`} value={s.name} onChange={(v) => editSpot(i, { name: v })} max={EVENT_INPUT_LIMITS.spotName} width={220} editable={!locked} />
                    <Choice label={s.isPublicPlace ? '공개된 곳' : '비공개'} selected={s.isPublicPlace} disabled={locked} onPress={() => editSpot(i, { isPublicPlace: !s.isPublicPlace })} />
                    {editable && form.meetingSpots.length > 1 ? (
                      <Button label="장소 빼기" disabled={busy} onPress={() => edit({ meetingSpots: form.meetingSpots.filter((_, n) => n !== i) })} />
                    ) : null}
                  </View>
                ))}
                {editable ? <Button label="만날 장소 더하기" disabled={busy} onPress={() => edit({ meetingSpots: [...form.meetingSpots, { name: '', isPublicPlace: true }] })} /> : null}

                {confirming !== null ? (
                  <View style={{ gap: 8, padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: colors.primary }}>
                    <Text style={[{ fontSize: 14, fontWeight: '900', color: colors.ink }, keepWords]}>
                      일정이 바뀌어요. 약속 {confirming}건에 영향이 있어요. 저장하면 약속한 사람들에게 안내가 나가요.
                    </Text>
                    <View style={row}>
                      <Button label="네, 저장할게요" kind="primary" disabled={busy} onPress={() => void save(true)} />
                      <Button label="아니요" disabled={busy} onPress={() => setConfirming(null)} />
                    </View>
                  </View>
                ) : editable ? (
                  <Button label={detail ? '저장' : '등록'} kind="primary" disabled={busy || (!!detail && !dirty)} onPress={() => void save(false)} />
                ) : null}

                {cancellable && (detail.pendingCancel || canPropose) ? (
                  <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1.5, borderTopColor: colors.border }}>
                    <Text style={heading}>행사 취소 (두 명 확인)</Text>
                    {dirty ? <Text style={small}>고친 내용을 먼저 저장해 주세요.</Text> : null}
                    {detail.pendingCancel ? (
                      <>
                        <Text style={[{ fontSize: 13, color: colors.body }, keepWords]}>제안 사유: {detail.pendingCancel.reason}</Text>
                        {!canConfirm || detail.pendingCancel.proposedByMe ? (
                          <Text style={[small, keepWords]}>제안한 사람이 아닌 관리자가 확정해야 취소돼요.</Text>
                        ) : null}
                      </>
                    ) : null}
                    {asking ? (
                      <View style={{ gap: 8, padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: colors.primary }}>
                        <Text style={[{ fontSize: 14, fontWeight: '900', color: colors.ink }, keepWords]}>
                          {asking === 'PROPOSE'
                            ? '행사 취소를 제안할까요? 관리자가 확정해야 취소돼요.'
                            : '행사를 취소할까요? 이 행사의 약속이 모두 자동 종료되고, 되돌릴 수 없어요.'}
                        </Text>
                        <View style={row}>
                          <Button
                            label="네, 진행할게요"
                            kind="primary"
                            disabled={busy}
                            onPress={() =>
                              void (asking === 'PROPOSE'
                                ? review(() => opsApi.proposeEventCancel(detail.id, cancelReason), '행사 취소를 제안했어요.')
                                : review(() => opsApi.confirmEventCancel(detail.pendingCancel!.approvalId), '행사를 취소했어요.'))
                            }
                          />
                          <Button label="아니요" disabled={busy} onPress={() => setAsking(null)} />
                        </View>
                      </View>
                    ) : !detail.pendingCancel ? (
                      <>
                        <Field label="취소 사유" value={cancelReason} onChange={setCancelReason} placeholder="주최 측 취소 공지 등" max={300} editable={!busy} />
                        <Button label="행사 취소 제안" kind="danger" disabled={busy || dirty || !cancelReason.trim()} onPress={() => setAsking('PROPOSE')} />
                      </>
                    ) : canConfirm && !detail.pendingCancel.proposedByMe ? (
                      <>
                        <Button label="행사 취소 확정" kind="danger" disabled={busy || dirty} onPress={() => setAsking('CONFIRM')} />
                        <Field label="되돌리는 사유" value={cancelReason} onChange={setCancelReason} placeholder="기록에 남아요" max={300} editable={!busy} />
                        <Button
                          label="취소하지 않고 되돌리기"
                          disabled={busy || dirty || !cancelReason.trim()}
                          onPress={() => void review(() => opsApi.declineEventCancel(detail.pendingCancel!.approvalId, cancelReason), '취소 제안을 되돌렸어요.')}
                        />
                      </>
                    ) : null}
                  </View>
                ) : null}

                {detail?.status === 'REVIEWING' ? (
                  <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1.5, borderTopColor: colors.border }}>
                    <Text style={heading}>제보 검수</Text>
                    {dirty ? <Text style={small}>고친 내용을 먼저 저장하면 승인할 수 있어요.</Text> : null}
                    <Button label="승인" kind="primary" disabled={busy || dirty} onPress={() => void review(() => opsApi.approveEvent(detail.id), '승인해서 등록했어요.')} />
                    <Field label="반려 사유" value={rejectReason} onChange={setRejectReason} placeholder="링크가 없음, 개인 모임 등" max={300} editable={!busy} />
                    <Button label="반려" kind="danger" disabled={busy || !rejectReason.trim()} onPress={() => void review(() => opsApi.rejectEvent(detail.id, rejectReason), '반려했어요.')} />
                  </View>
                ) : null}
              </>
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}
