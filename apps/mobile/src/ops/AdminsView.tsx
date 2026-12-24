/** 운영자 권한 (12-5단계): 주는 일은 관리자 두 명, 거두는 일은 한 명 */
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text, TextInput } from '../Text';
import {
  ADMIN_GRANT_LABELS,
  ADMIN_PASSWORD_MIN_LENGTH,
  ADMIN_ROLE_LABELS,
  ADMIN_ROLES,
  type AdminAccountItem,
  type AdminAccountsView,
  type AdminRoleName,
} from '@meets/shared';
import { colors } from '../theme';
import { keepWords } from '../ui';
import { opsApi } from './opsApi';
import { Button, messageOf } from './opsUi';

const heading = { fontSize: 15, fontWeight: '900', color: colors.ink } as const;
const small = { fontSize: 12, color: colors.muted } as const;
const body = { fontSize: 13, color: colors.body } as const;
const card = { gap: 8, padding: 14, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white } as const;
const input = { minHeight: 44, paddingHorizontal: 12, borderWidth: 1.5, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.white, fontSize: 14, color: colors.ink } as const;

function Roles(props: { value: AdminRoleName | null; onChange: (r: AdminRoleName) => void; disabled: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {ADMIN_ROLES.map((r) => (
        <Pressable
          key={r}
          onPress={() => props.onChange(r)}
          disabled={props.disabled}
          accessibilityRole="button"
          accessibilityState={{ selected: r === props.value }}
          style={{ height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5, justifyContent: 'center', borderColor: r === props.value ? colors.ink : colors.border, backgroundColor: r === props.value ? colors.ink : colors.white }}
        >
          <Text style={{ fontSize: 13, fontWeight: '700', color: r === props.value ? colors.white : colors.ink }}>{ADMIN_ROLE_LABELS[r]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function AdminsView() {
  const [view, setView] = useState<AdminAccountsView | null>(null);
  /** 고른 계정의 아이디. '' 이면 새 계정 */
  const [selected, setSelected] = useState<string | null>(null);
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRoleName | null>(null);
  const [reason, setReason] = useState('');
  /** 되돌리는 사유는 제안마다 따로 적습니다. */
  const [declineReasons, setDeclineReasons] = useState<Record<string, string>>({});
  const [askingOff, setAskingOff] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    opsApi.adminAccounts().then(setView, (e) => setError(messageOf(e)));
  }, []);

  function clear() {
    setLoginId('');
    setPassword('');
    setRole(null);
    setReason('');
    setAskingOff(false);
  }
  function select(next: string | null) {
    setSelected(next);
    clear();
    setNotice(null);
    setError(null);
  }

  async function run(action: () => Promise<AdminAccountsView>, done: string) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      setView(await action());
      setSelected(null);
      clear();
      setDeclineReasons({});
      setNotice(done);
    } catch (e) {
      setError(messageOf(e));
      await opsApi.adminAccounts().then(setView, () => undefined);
    } finally {
      setBusy(false);
    }
  }
  const proposed = '제안했어요. 다른 관리자가 확정하면 적용돼요.';
  const reasonField = (placeholder: string) => (
    <TextInput value={reason} onChangeText={setReason} placeholder={placeholder} accessibilityLabel="사유" maxLength={300} editable={!busy} style={input} />
  );

  function detail(a: AdminAccountItem) {
    if (a.isMe) return <Text style={[small, keepWords]}>내 계정의 권한은 다른 관리자가 바꿔야 해요.</Text>;
    if (view?.pending.some((p) => p.loginId === a.loginId)) return <Text style={small}>위의 제안을 먼저 처리해 주세요.</Text>;
    const roleLocked = a.role === 'REPORT_MANAGER' && a.openReports > 0;
    return (
      <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1.5, borderTopColor: colors.border }}>
        {a.openReports > 0 ? (
          <Text style={[{ fontSize: 13, fontWeight: '700', color: colors.primary }, keepWords]}>
            처리 중인 신고 {a.openReports}건을 맡고 있어요. {roleLocked ? '역할은 신고를 끝낸 뒤에 바꿀 수 있고, ' : ''}계정을 끄면 다른 담당자가 '신고 처리'에서 넘겨받아야 해요.
          </Text>
        ) : null}
        {a.active ? (
          <>
            <Roles value={role ?? a.role} onChange={setRole} disabled={busy || roleLocked} />
            {reasonField('사유 (기록에 남아요)')}
            <Button label="역할 변경 제안" disabled={busy || roleLocked || !role || role === a.role || !reason.trim()} onPress={() => void run(() => opsApi.proposeAdminGrant({ action: 'ROLE', loginId: a.loginId, role: role!, reason }), proposed)} />
            {askingOff ? (
              <>
                <Text style={[heading, keepWords]}>{a.loginId}의 권한을 지금 바로 거둘까요?</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label="네, 거둘게요" kind="primary" disabled={busy} onPress={() => void run(() => opsApi.deactivateAdmin(a.id, reason), '권한을 거뒀어요.')} />
                  <Button label="아니요" disabled={busy} onPress={() => setAskingOff(false)} />
                </View>
              </>
            ) : (
              <Button label="권한 거두기 (계정 끄기)" kind="danger" disabled={busy || !reason.trim()} onPress={() => setAskingOff(true)} />
            )}
          </>
        ) : (
          <>
            {reasonField('다시 켜는 사유')}
            <Button label="다시 켜기 제안" disabled={busy || !reason.trim()} onPress={() => void run(() => opsApi.proposeAdminGrant({ action: 'REACTIVATE', loginId: a.loginId, reason }), proposed)} />
          </>
        )}
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={{ fontSize: 22, fontWeight: '900', color: colors.ink }}>운영자 권한</Text>
      <Text style={[{ fontSize: 13, color: colors.muted }, keepWords]}>권한을 주는 일은 다른 관리자가 확정해야 적용돼요. 거두는 일은 바로 적용돼요.</Text>
      {notice ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.ink }}>{notice}</Text> : null}
      {error ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>{error}</Text> : null}
      {!view && !error ? <ActivityIndicator color={colors.ink} /> : null}

      {view?.pending.length ? <Text style={heading}>확정을 기다리는 제안</Text> : null}
      {view?.pending.map((p) => (
        <View key={p.approvalId} style={[card, { borderColor: colors.ink }]}>
          <Text style={[heading, keepWords]}>{`${ADMIN_GRANT_LABELS[p.action]}: ${p.loginId} (${ADMIN_ROLE_LABELS[p.role]})`}</Text>
          <Text style={[body, keepWords]}>사유: {p.reason}</Text>
          {p.proposedByMe ? (
            <Text style={small}>내가 한 제안이에요. 다른 관리자가 확정해야 해요.</Text>
          ) : (
            <Button label={`${p.loginId} 확정`} kind="primary" disabled={busy} onPress={() => void run(() => opsApi.confirmAdminGrant(p.approvalId), '확정했어요.')} />
          )}
          <Button label={`${p.loginId} 제안 되돌리기 (아래 사유 필요)`} disabled={busy || !declineReasons[p.approvalId]?.trim()} onPress={() => void run(() => opsApi.declineAdminGrant(p.approvalId, declineReasons[p.approvalId]), '제안을 되돌렸어요.')} />
          <TextInput value={declineReasons[p.approvalId] ?? ''} onChangeText={(t) => setDeclineReasons((all) => ({ ...all, [p.approvalId]: t }))} placeholder="되돌리는 사유" accessibilityLabel={`${p.loginId} 되돌리는 사유`} maxLength={300} editable={!busy} style={input} />
        </View>
      ))}

      {view ? <Text style={heading}>운영자 계정</Text> : null}
      {view?.accounts.map((a) => (
        <View key={a.id} style={[card, a.loginId === selected ? { borderColor: colors.ink } : null]}>
          <Pressable onPress={() => select(a.loginId === selected ? null : a.loginId)} disabled={busy} accessibilityRole="button" accessibilityState={{ expanded: a.loginId === selected }}>
            <Text style={[heading, !a.active && { color: colors.muted }]}>{a.loginId}{a.isMe ? ' (나)' : ''}</Text>
            <Text style={small}>{ADMIN_ROLE_LABELS[a.role]}{a.active ? '' : ' · 꺼짐'}{a.mustChangePassword ? ' · 임시 비밀번호' : ''}</Text>
          </Pressable>
          {a.loginId === selected ? detail(a) : null}
        </View>
      ))}

      {view ? (
        selected === '' ? (
          <View style={[card, { borderColor: colors.ink }]}>
            <Text style={heading}>새 운영자 계정</Text>
            <TextInput value={loginId} onChangeText={setLoginId} placeholder="아이디 (영문·숫자 3~40자)" accessibilityLabel="새 아이디" autoCapitalize="none" autoCorrect={false} maxLength={40} editable={!busy} style={input} />
            <TextInput value={password} onChangeText={setPassword} placeholder={`임시 비밀번호 (${ADMIN_PASSWORD_MIN_LENGTH}자 이상)`} accessibilityLabel="임시 비밀번호" secureTextEntry autoComplete="new-password" editable={!busy} style={input} />
            <Text style={[small, keepWords]}>처음 로그인하면 본인이 새 비밀번호로 바꿔요.</Text>
            <Roles value={role} onChange={setRole} disabled={busy} />
            {reasonField('계정을 만드는 사유')}
            <Button label="새 계정 제안" kind="primary" disabled={busy || !loginId || !password || !role || !reason.trim()} onPress={() => void run(() => opsApi.proposeAdminGrant({ action: 'CREATE', loginId: loginId.trim(), password, role: role!, reason }), proposed)} />
            <Button label="닫기" onPress={() => select(null)} />
          </View>
        ) : (
          <Button label="새 계정 만들기" onPress={() => select('')} />
        )
      ) : null}
    </View>
  );
}
