/** 정책 값 (12-4단계): 관리자 두 명이 확인해 바꿉니다. 잠긴 값은 이유와 함께 보여 주기만 합니다. */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text, TextInput } from '../Text';
import { POLICY_LOCK_LABELS, POLICY_META, type AdminPolicyItem, type AdminPolicyView, type PolicyKey } from '@meets/shared';
import { colors } from '../theme';
import { keepWords } from '../ui';
import { opsApi } from './opsApi';
import { Button, messageOf } from './opsUi';

const heading = { fontSize: 15, fontWeight: '900', color: colors.ink } as const;
const small = { fontSize: 12, color: colors.muted } as const;
const input = { minHeight: 44, paddingHorizontal: 12, borderWidth: 1.5, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.white, fontSize: 14, color: colors.ink } as const;

const shown = (key: PolicyKey, value: number) => `${value}${POLICY_META[key].unit}`;

export function PolicyView() {
  const [view, setView] = useState<AdminPolicyView | null>(null);
  const [selected, setSelected] = useState<PolicyKey | null>(null);
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [showLocked, setShowLocked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    opsApi.policies().then(setView, (e) => setError(messageOf(e)));
  }, []);

  function select(key: PolicyKey | null) {
    setSelected(key);
    setValue('');
    setReason('');
    setNotice(null);
    setError(null);
  }

  async function run(action: () => Promise<AdminPolicyView>, done: string) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      setView(await action());
      setSelected(null);
      setValue('');
      setReason('');
      setNotice(done);
    } catch (e) {
      setError(messageOf(e));
      // 다른 관리자가 먼저 처리했을 수 있어서 다시 읽습니다.
      await opsApi.policies().then(setView, () => undefined);
    } finally {
      setBusy(false);
    }
  }

  // 확정을 기다리는 값을 위로
  const open = (view?.items.filter((i) => POLICY_META[i.key].range) ?? []).sort((a, b) => Number(!!b.pending) - Number(!!a.pending));
  const locked = view?.items.filter((i) => POLICY_META[i.key].locked) ?? [];

  function detail(item: AdminPolicyItem) {
    const range = POLICY_META[item.key].range!;
    const p = item.pending;
    return (
      <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1.5, borderTopColor: colors.border }}>
        {p ? (
          <>
            <Text style={[{ fontSize: 13, color: colors.body }, keepWords]}>제안 이유: {p.reason}</Text>
            {p.proposedByMe ? <Text style={[small, keepWords]}>내가 한 제안이에요. 다른 관리자가 확정해야 적용돼요.</Text> : null}
            {!p.proposedByMe ? (
              <Button label={`확정: ${shown(item.key, item.value)} → ${shown(item.key, p.newValue)}`} kind="primary" disabled={busy} onPress={() => void run(() => opsApi.confirmPolicy(p.approvalId), '새 값을 적용했어요.')} />
            ) : null}
            <TextInput value={reason} onChangeText={setReason} placeholder="되돌리는 이유 (기록에 남아요)" accessibilityLabel="되돌리는 이유" maxLength={300} editable={!busy} style={input} />
            <Button label="적용하지 않고 되돌리기" disabled={busy || !reason.trim()} onPress={() => void run(() => opsApi.declinePolicy(p.approvalId, reason), '제안을 되돌렸어요.')} />
          </>
        ) : (
          <>
            <Text style={small}>{`${range[0]}~${range[1]}${POLICY_META[item.key].unit} 사이`}</Text>
            <TextInput value={value} onChangeText={setValue} placeholder="새 값" accessibilityLabel="새 값" inputMode="numeric" maxLength={4} editable={!busy} style={input} />
            <TextInput value={reason} onChangeText={setReason} placeholder="바꾸는 이유 (기록에 남아요)" accessibilityLabel="바꾸는 이유" maxLength={300} editable={!busy} style={input} />
            <Button label="변경 제안" kind="primary" disabled={busy || !/^\d+$/.test(value) || !reason.trim()} onPress={() => void run(() => opsApi.proposePolicy(item.key, Number(value), reason), '변경을 제안했어요. 다른 관리자의 확정을 기다려요.')} />
          </>
        )}
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.ink }}>정책 값</Text>
      <Text style={[{ fontSize: 13, color: colors.muted }, keepWords]}>제안한 사람과 다른 관리자가 확정해야 적용돼요. 확정한 뒤에 새로 생기는 일부터 쓰여요.</Text>
      {notice ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{notice}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>{error}</Text> : null}
      {!view && !error ? <ActivityIndicator color={colors.ink} /> : null}

      {open.map((item) => (
        <View key={item.key} style={{ gap: 8, padding: 14, borderRadius: 12, borderWidth: 1.5, borderColor: item.key === selected ? colors.ink : colors.border, backgroundColor: colors.white }}>
          <Pressable onPress={() => select(item.key === selected ? null : item.key)} disabled={busy} accessibilityRole="button" accessibilityState={{ expanded: item.key === selected }} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[{ fontSize: 14, fontWeight: '700', color: colors.ink }, keepWords]}>{POLICY_META[item.key].label}</Text>
              {item.pending ? <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>확정 대기: {shown(item.key, item.pending.newValue)}</Text> : null}
            </View>
            <Text style={{ fontSize: 18, fontWeight: '900', color: colors.ink }}>{shown(item.key, item.value)}</Text>
          </Pressable>
          {item.key === selected ? detail(item) : null}
        </View>
      ))}

      {view ? (
        <>
          <Text style={heading}>변경 이력</Text>
          {view.history.length === 0 ? <Text style={small}>아직 바꾼 값이 없어요.</Text> : null}
          {view.history.map((h) => (
            <Text key={`${h.key}-${h.decidedAt}`} style={[{ fontSize: 13, color: colors.body }, keepWords]}>
              {new Date(h.decidedAt).toLocaleDateString('ko-KR')} · {POLICY_META[h.key].label} {shown(h.key, h.oldValue)} → {shown(h.key, h.newValue)} · {h.reason}
            </Text>
          ))}
          <Button label={showLocked ? '잠긴 값 접기' : `잠긴 값 보기 (${locked.length}개)`} onPress={() => setShowLocked(!showLocked)} />
          {showLocked
            ? locked.map((item) => (
                <View key={item.key} style={{ flexDirection: 'row', gap: 12, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[{ fontSize: 13, color: colors.ink }, keepWords]}>{POLICY_META[item.key].label}</Text>
                    <Text style={[small, keepWords]}>{POLICY_LOCK_LABELS[POLICY_META[item.key].locked!]}</Text>
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>{shown(item.key, item.value)}</Text>
                </View>
              ))
            : null}
        </>
      ) : null}
    </View>
  );
}
