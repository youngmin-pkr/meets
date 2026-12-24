/** 준비 완료. 알림 권한은 여기서 한 번만 묻습니다. */
import { useState } from 'react';
import { View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { api, IS_DEMO, type Me } from '../api';
import { Overlap } from '../components';
import { Body, ErrorText, Page, PrimaryButton, StepHeader, TextButton, Title } from '../ui';

export function ReadyScreen(props: { me: Me; onDone: (me: Me) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function choose(wantsNotifications: boolean) {
    setError(null);
    setLoading(true);
    try {
      let granted = false;
      if (wantsNotifications && IS_DEMO) {
        // 데모에서는 브라우저 알림 권한을 실제로 묻지 않습니다.
        granted = true;
      } else if (wantsNotifications) {
        const result = await Notifications.requestPermissionsAsync();
        granted = result.granted;
      }
      props.onDone(await api.setNotificationChoice(granted));
    } catch (e) {
      setError(e instanceof Error ? e.message : '다시 시도해 주세요.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Page
      footer={
        <>
          <PrimaryButton label="알림 켜기" onPress={() => choose(true)} loading={loading} />
          <TextButton label="나중에" onPress={() => !loading && choose(false)} />
        </>
      }
    >
      <StepHeader step={3} total={3} />
      <Title>{`${props.me.nickname ?? ''}님,\n알림을 켜 둘까요?`}</Title>
      <Body>**제안이 오거나 약속이 다가올 때만** 알려 드려요.</Body>
      <View style={{ alignItems: 'center', paddingTop: 48 }}>
        <Overlap size={110} />
      </View>
      <ErrorText message={error} />
    </Page>
  );
}
