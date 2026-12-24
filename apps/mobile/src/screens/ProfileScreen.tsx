/** 프로필: 사진(고르지 않아도 됨)과 별명. 규칙 검사는 서버가 최종으로 하고, 화면은 미리 알려 주기만 합니다. */
import { useState } from 'react';
import { View } from 'react-native';
import { Text, TextInput } from '../Text';
import { avatarInitial, checkNickname, nicknameLength, NICKNAME_PROBLEM_MESSAGES } from '@meets/shared';
import { api, type Me, type SignupConfig } from '../api';
import { pickProfilePhoto, ProfilePhoto } from '../ProfilePhoto';
import { colors } from '../theme';
import type { PickedImage } from '../ticketFlow';
import { ErrorText, Page, PrimaryButton, StepHeader, styles, TextButton, Title } from '../ui';

export function ProfileScreen(props: { config: SignupConfig; me: Me | null; onDone: (me: Me) => void }) {
  const { config, me } = props;
  const colorKeys = Object.keys(config.avatarColors);
  const [nickname, setNickname] = useState(me?.nickname ?? '');
  // 사진이 없을 때 쓰는 색은 자동으로 정합니다.
  const [color] = useState(() => me?.avatarColor ?? colorKeys[Math.floor(Math.random() * colorKeys.length)]);
  const [picked, setPicked] = useState<PickedImage | null>(null);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const limits = { minLength: config.nicknameMinLength, maxLength: config.nicknameMaxLength };
  const check = checkNickname(nickname, limits);
  const hint = nickname && !check.ok ? NICKNAME_PROBLEM_MESSAGES[check.problem] : null;
  const photo = picked?.uri ?? (removed ? null : (me?.photo ?? null));

  async function pick() {
    setError(null);
    try {
      const image = await pickProfilePhoto();
      if (image) setPicked(image);
    } catch (e) {
      setError(e instanceof Error ? e.message : '다시 시도해 주세요.');
    }
  }

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      // 사진을 먼저 저장해야, 사진이 잘못됐을 때 이 화면에 남아 다시 고를 수 있습니다.
      if (picked) await api.setPhoto(picked.base64, picked.mimeType);
      else if (removed && me?.photo) await api.removePhoto();
      props.onDone(await api.updateProfile(nickname, color));
    } catch (e) {
      setError(e instanceof Error ? e.message : '다시 시도해 주세요.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Page footer={<PrimaryButton label="다음" onPress={submit} disabled={!check.ok} loading={loading} />}>
      <StepHeader step={1} total={3} />
      <Title>프로필을 만들어요</Title>

      <View style={{ alignItems: 'center', gap: 4, paddingTop: 12 }}>
        <ProfilePhoto photo={photo} initial={nickname.trim() ? avatarInitial(nickname.trim()) : ''} color={nickname.trim() ? config.avatarColors[color] : colors.border} size={104} onPress={pick} />
        {photo ? (
          <TextButton
            label="사진 지우기"
            onPress={() => {
              setPicked(null);
              setRemoved(true);
            }}
          />
        ) : null}
      </View>

      <View style={{ gap: 8 }}>
        <TextInput value={nickname} onChangeText={setNickname} placeholder="별명" placeholderTextColor={colors.muted} accessibilityLabel="별명" style={styles.input} autoCorrect={false} />
        <Text style={[styles.small, { textAlign: 'right' }]}>{`${nicknameLength(nickname.trim())}/${config.nicknameMaxLength}`}</Text>
        <ErrorText message={error ?? hint} />
      </View>
    </Page>
  );
}
