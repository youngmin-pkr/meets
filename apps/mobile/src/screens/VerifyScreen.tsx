/**
 * 약관 동의 + 휴대폰 본인 확인
 *
 * 순서: 안내 → 약관 동의(아래에서 올라오는 창) → 본인 확인
 * 지금은 업체가 정해지지 않아 마지막 단계에 '테스트용 본인 확인' 화면이 나옵니다.
 * 업체가 정해지면 이 화면 대신 업체 화면을 띄우고, 받은 결과 토큰을 서버로 보냅니다.
 * 나이는 화면에서 판단하지 않고 서버가 정합니다.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from '../Text';
import { todayInSeoul, type IdentityResult } from '@meets/shared';
import { api, ApiError, IS_DEMO, type SignupConfig } from '../api';
import { describeIsoDate, parseBirthInput } from '../birthInput';
import { allRequiredChecked } from '../signupFlow';
import { colors, fontSize } from '../theme';
import { Body, BottomSheet, ErrorText, Page, Pill, PrimaryButton, styles, Title, TopBar } from '../ui';

export function VerifyScreen(props: {
  config: SignupConfig;
  mode: 'signup' | 'login';
  onBack: () => void;
  onResult: (result: IdentityResult) => void;
}) {
  const { config } = props;
  // 동의는 사용자가 직접 체크해야 하므로 처음에는 모두 비어 있습니다.
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [needTerms, setNeedTerms] = useState(props.mode === 'signup');
  const [sheet, setSheet] = useState(false);
  const [step, setStep] = useState<'INTRO' | 'TEST'>('INTRO');
  // 데모에서는 바로 눌러 볼 수 있게 예시를 채워 둡니다.
  const [testPerson, setTestPerson] = useState(IS_DEMO ? 'tester1' : '');
  const [testBirth, setTestBirth] = useState(IS_DEMO ? '000501' : '');
  const [testGender, setTestGender] = useState<'F' | 'M'>('F');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const termsOk = !needTerms || allRequiredChecked(config.terms, checked);
  const allChecked = config.terms.every((t) => checked[t.code]);
  const birthIso = parseBirthInput(testBirth, todayInSeoul().year);
  const testOk = /^[A-Za-z0-9_-]{1,40}$/.test(testPerson) && birthIso !== null;

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const token = `fake:${testPerson}:${birthIso}:${testGender}`;
      const agreed = needTerms
        ? config.terms.filter((t) => checked[t.code]).map((t) => ({ code: t.code, version: t.version }))
        : [];
      props.onResult(await api.verifyIdentity(token, agreed));
    } catch (e) {
      if (e instanceof ApiError && e.code === 'TERMS_REQUIRED') {
        // 처음 가입하는 사람이 '이미 계정이 있어요'로 들어온 경우
        setNeedTerms(true);
        setSheet(true);
      } else {
        setError(e instanceof Error ? e.message : '다시 시도해 주세요.');
      }
    } finally {
      setLoading(false);
    }
  }

  if (step === 'TEST') {
    return (
      <Page footer={<PrimaryButton label="확인" onPress={submit} disabled={!testOk} loading={loading} />}>
        <TopBar label="테스트용 본인 확인" onBack={() => setStep('INTRO')} />
        <Body>실제 서비스에서는 이 화면 대신 본인 확인 업체의 창이 열려요.</Body>
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>생년월일</Text>
          <TextInput value={testBirth} onChangeText={setTestBirth} placeholder="예: 000501" placeholderTextColor={colors.muted} keyboardType="number-pad" maxLength={10} accessibilityLabel="생년월일" style={styles.input} />
          <Text style={styles.small}>{birthIso ? describeIsoDate(birthIso) : testBirth ? '생년월일을 다시 확인해 주세요' : '6자리나 8자리 숫자'}</Text>
        </View>
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>성별</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pill label="여성" selected={testGender === 'F'} onPress={() => setTestGender('F')} />
            <Pill label="남성" selected={testGender === 'M'} onPress={() => setTestGender('M')} />
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Text style={styles.label}>테스트 번호 (같은 번호는 같은 사람)</Text>
          <TextInput value={testPerson} onChangeText={setTestPerson} placeholder="예: tester1" placeholderTextColor={colors.muted} autoCapitalize="none" accessibilityLabel="테스트 번호" style={styles.input} />
        </View>
        <ErrorText message={error} />
        {termsSheet()}
      </Page>
    );
  }

  return (
    <Page footer={<PrimaryButton label="휴대폰으로 본인 확인" onPress={() => (termsOk ? setStep('TEST') : setSheet(true))} />}>
      <TopBar onBack={props.onBack} />
      <Title>{'안전한 만남을 위해\n본인 확인을 할게요'}</Title>
      <Body>나이대만 확인해요. **이름은 공개되지 않아요.**</Body>
      {termsSheet()}
    </Page>
  );

  function termsSheet() {
    return (
      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <Text style={{ fontSize: fontSize.title, fontWeight: '900', color: colors.ink }}>약관에 동의해 주세요</Text>
        <View>
          <Check
            bold
            label="모두 동의"
            checked={allChecked}
            onPress={() => setChecked(Object.fromEntries(config.terms.map((t) => [t.code, !allChecked])))}
          />
          {config.terms.map((t) => (
            <Check key={t.code} label={`${t.title} ${t.required ? '(필수)' : '(선택)'}`} checked={checked[t.code] === true} onPress={() => setChecked((c) => ({ ...c, [t.code]: !c[t.code] }))} />
          ))}
        </View>
        <PrimaryButton
          label="동의하고 계속"
          disabled={!termsOk}
          onPress={() => {
            setSheet(false);
            // 이미 본인 확인까지 넣었다면(기존 계정으로 들어온 경우) 이어서 가입합니다.
            if (step === 'TEST') void submit();
            else setStep('TEST');
          }}
        />
      </BottomSheet>
    );
  }
}

function Check(props: { label: string; checked: boolean; bold?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={props.onPress} accessibilityRole="checkbox" accessibilityLabel={props.label} accessibilityState={{ checked: props.checked }} style={[styles.row, { minHeight: 48 }]}>
      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: props.checked ? colors.primary : colors.border }}>
        <Text style={{ fontSize: fontSize.body, fontWeight: '900', color: props.checked ? colors.onPrimary : colors.white }}>✓</Text>
      </View>
      <Text style={{ fontSize: props.bold ? fontSize.emphasis : fontSize.body, fontWeight: props.bold ? '700' : '400', color: colors.ink }}>{props.label}</Text>
    </Pressable>
  );
}
