/**
 * 티켓 인증 (시안: VerifyIntro, VerifyUpload, VerifyMask, VerifyCheck, VerifyDone, VerifyFail)
 * 안내 → 1/4 캡처 올리기 → 2/4 개인정보 가리기 → 3/4 내용 확인 → 4/4 결과
 */
import { useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Platform, Pressable, useWindowDimensions, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { Text, TextInput } from '../Text';
import * as ImagePicker from 'expo-image-picker';
import {
  ATTENDANCE_GRADE_LABELS,
  describeEventDate,
  type EventDetail,
  type MaskBox,
  type TicketConfirmResult,
  type TicketKind,
} from '@meets/shared';
import { api } from '../api';
import { fitImage, rectFromDrag, ticketResultText, toPickedImage, type PickedImage } from '../ticketFlow';
import { Badge } from '../components';
import { colors, fontSize } from '../theme';
import { Body, Card, ChoiceRow, ErrorText, keepWords, Page, Pill, PrimaryButton, StepHeader, styles, TextButton, Title, TopBar } from '../ui';
import { EventStrip } from './InputFlowScreens';

const shortDate = (iso: string) => {
  const { month, day, weekday } = describeEventDate(iso);
  return `${month}.${day} ${weekday}`;
};

/** 그림 하나와 한 문장: 결과를 알려 주는 화면 위쪽 */
function ResultMark({ mark, warn }: { mark: string; warn?: boolean }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: warn ? colors.warnBg : colors.highlight }}>
      <Text style={{ fontSize: fontSize.display, lineHeight: 36, fontWeight: '900', color: warn ? colors.danger : colors.accent }}>{mark}</Text>
    </View>
  );
}

export function TicketIntroScreen(props: {
  event: EventDetail;
  canPlan: boolean;
  onBack: () => void;
  onStart: (kind: TicketKind) => void;
  onPlan: () => void;
  busy: boolean;
  error: string | null;
}) {
  const [kind, setKind] = useState<TicketKind | 'PLANNED'>(props.event.ticketRequired ? 'TICKET' : 'RESERVATION');
  const start = () => (kind === 'PLANNED' ? props.onPlan() : props.onStart(kind));
  return (
    <Page
      footer={
        <>
          <PrimaryButton label={kind === 'PLANNED' ? "'참석 예정'으로 시작하기" : '인증 시작하기'} onPress={start} loading={props.busy} />
          <TextButton label="나중에 할게요" onPress={props.onBack} />
        </>
      }
    >
      <TopBar label="티켓 인증" onBack={props.onBack} />
      <Title>{'같은 행사에 가는\n사람끼리만 만나요'}</Title>
      <Body>제안을 보내기 전에 **한 번만** 확인할게요.</Body>
      <EventStrip event={props.event} />
      <View style={{ gap: 8 }}>
        <ChoiceRow label="티켓을 예매했어요" selected={kind === 'TICKET'} onPress={() => setKind('TICKET')} />
        <ChoiceRow label="예약했어요 (팝업·박람회)" selected={kind === 'RESERVATION'} onPress={() => setKind('RESERVATION')} />
        {props.canPlan ? <ChoiceRow label="티켓도 예약도 없는 행사예요" selected={kind === 'PLANNED'} onPress={() => setKind('PLANNED')} /> : null}
      </View>
      <Text style={[styles.small, { lineHeight: 18 }, keepWords]}>
        {kind === 'PLANNED' ? "상대에게 '참석 예정'으로 보이고, 인증한 사람보다 뒤에 나와요." : '이름·전화번호·결제 정보는 가리고, 이미지는 확인이 끝나면 지워요.'}
      </Text>
      <ErrorText message={props.error} />
    </Page>
  );
}

export function TicketUploadScreen(props: {
  event: EventDetail;
  picked: PickedImage | null;
  onPick: (img: PickedImage) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  async function pick() {
    setError(null);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.8 });
    if (result.canceled || !result.assets?.[0]) return;
    const img = toPickedImage(result.assets[0]);
    if (!img) setError('이미지를 읽지 못했어요. 다른 사진을 골라 주세요.');
    else props.onPick(img);
  }
  return (
    <Page footer={<PrimaryButton label="다음" onPress={props.onNext} disabled={!props.picked} />}>
      <StepHeader step={1} total={4} onBack={props.onBack} />
      <Title>{'예매 내역을\n올려 주세요'}</Title>
      <Body>**행사명·날짜·예매번호**가 보이게 캡처해 주세요.</Body>
      <Pressable
        onPress={pick}
        accessibilityRole="button"
        accessibilityLabel={props.picked ? '다른 사진 고르기' : '사진에서 고르기'}
        style={{ alignItems: 'center', justifyContent: 'center', gap: 14, minHeight: 300, padding: 16, borderRadius: 20, backgroundColor: colors.white }}
      >
        {props.picked ? (
          <Image source={{ uri: props.picked.uri }} style={{ width: '100%', height: 300 }} resizeMode="contain" accessibilityLabel="고른 캡처" />
        ) : (
          <View style={{ width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.highlight }}>
            <Text style={{ fontSize: fontSize.display, lineHeight: 36, fontWeight: '500', color: colors.accent }}>＋</Text>
          </View>
        )}
        <Text style={{ fontSize: fontSize.emphasis, fontWeight: '700', color: props.picked ? colors.accent : colors.ink }}>{props.picked ? '다른 사진 고르기' : '사진에서 고르기'}</Text>
      </Pressable>
      <Text style={[styles.small, { textAlign: 'center' }, keepWords]}>이름과 전화번호는 다음 화면에서 가려요.</Text>
      <ErrorText message={error} />
    </Page>
  );
}

/** 웹에서 가릴 곳을 그리는 동안 화면이 같이 움직이지 않게 합니다. (휴대폰 앱에서는 PanResponder가 막음) */
const noTouchScroll = (Platform.OS === 'web' ? { touchAction: 'none' } : {}) as ViewStyle;

const MASK_MIN_HEIGHT = 280;
const MASK_OTHER_HEIGHT = 460;

/** 손가락(마우스)으로 끌어서 가릴 곳에 검은 네모를 그립니다. */
export function TicketMaskScreen(props: {
  picked: PickedImage;
  masks: MaskBox[];
  onChange: (m: MaskBox[]) => void;
  onBack: () => void;
  onNext: () => void;
  busy: boolean;
  error: string | null;
}) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [draft, setDraft] = useState<MaskBox | null>(null);
  // 스크롤하지 않아도 캡처 전체가 보이게 합니다. (제목·버튼이 차지하는 만큼을 뺀 높이)
  const maxHeight = Math.max(MASK_MIN_HEIGHT, useWindowDimensions().height - MASK_OTHER_HEIGHT);
  const start = useRef<{ x: number; y: number } | null>(null);
  const masksRef = useRef(props.masks);
  masksRef.current = props.masks;

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        // 끄는 중에는 화면 넘기기나 스크롤이 손가락을 가져가지 못하게 합니다.
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          start.current = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
        },
        onPanResponderMove: (_e, g) => {
          if (!start.current || !size) return;
          setDraft(rectFromDrag(start.current, { x: start.current.x + g.dx, y: start.current.y + g.dy }, size));
        },
        onPanResponderRelease: (_e, g) => {
          if (start.current && size) {
            const rect = rectFromDrag(start.current, { x: start.current.x + g.dx, y: start.current.y + g.dy }, size);
            if (rect) props.onChange([...masksRef.current, rect]);
          }
          start.current = null;
          setDraft(null);
        },
      }),
    [size, props],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    setSize(fitImage(props.picked, { width: e.nativeEvent.layout.width, height: maxHeight }));
  };
  const box = (m: MaskBox, key: string, faded = false) =>
    size ? (
      <View
        key={key}
        pointerEvents="none"
        style={{ position: 'absolute', left: m.x * size.width, top: m.y * size.height, width: m.w * size.width, height: m.h * size.height, backgroundColor: faded ? 'rgba(26,28,32,0.6)' : colors.ink }}
      />
    ) : null;

  return (
    <Page footer={<PrimaryButton label="이대로 올리기" onPress={props.onNext} loading={props.busy} />}>
      <StepHeader step={2} total={4} onBack={props.onBack} />
      <Title>{'개인정보를\n가려 주세요'}</Title>
      <Body>**이름·전화번호·결제 정보** 위를 손가락으로 끌어 주세요.</Body>
      <View onLayout={onLayout} style={{ width: '100%', alignItems: 'center' }}>
        {size ? (
          <View {...responder.panHandlers} style={[{ width: size.width, height: size.height, borderRadius: 12, overflow: 'hidden' }, noTouchScroll]} accessibilityLabel="캡처 이미지. 끌어서 가릴 곳을 표시해요">
            <Image source={{ uri: props.picked.uri }} style={{ width: size.width, height: size.height }} />
            {props.masks.map((m, i) => box(m, `m${i}`))}
            {draft ? box(draft, 'draft', true) : null}
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {props.masks.map((_, i) => (
          <Pill key={i} label={`가린 곳 ${i + 1} ✕`} selected={false} onPress={() => props.onChange(props.masks.filter((__, j) => j !== i))} />
        ))}
        {props.masks.length === 0 ? <Text style={styles.small}>아직 가린 곳이 없어요.</Text> : null}
      </View>
      <Text style={[styles.small, { lineHeight: 18 }, keepWords]}>원본과 사진 속 위치 정보는 저장하지 않아요. 가린 이미지도 확인이 끝나면 지워요.</Text>
      <ErrorText message={props.error} />
    </Page>
  );
}

export function TicketCheckScreen(props: {
  event: EventDetail;
  onBack: () => void;
  onSubmit: (reservationNumber: string, admissibleDayIds: string[]) => void;
  busy: boolean;
  error: string | null;
}) {
  const multi = props.event.days.length > 1;
  const [number, setNumber] = useState('');
  const [days, setDays] = useState<string[]>(multi ? [] : [props.event.days[0].id]);
  const ready = number.replace(/[\s-]/g, '').length >= 4 && days.length > 0;
  return (
    <Page
      footer={
        <>
          <PrimaryButton label="인증 요청하기" onPress={() => props.onSubmit(number, days)} disabled={!ready} loading={props.busy} />
          <TextButton label="사진 다시 올리기" onPress={props.onBack} />
        </>
      }
    >
      <StepHeader step={3} total={4} onBack={props.onBack} />
      <Title>{'예매번호를\n적어 주세요'}</Title>
      <Body>캡처에 보이는 것과 **똑같이** 적어 주세요.</Body>
      <EventStrip event={props.event} />
      <TextInput value={number} onChangeText={setNumber} placeholder="예: T1234-5678" accessibilityLabel="예매번호" autoCapitalize="characters" autoCorrect={false} style={styles.input} />
      {multi ? (
        <View style={{ gap: 10 }}>
          <Text style={styles.label}>입장할 수 있는 날</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {props.event.days.map((d) => {
              const on = days.includes(d.id);
              return <Pill key={d.id} label={shortDate(d.date)} selected={on} onPress={() => setDays(on ? days.filter((x) => x !== d.id) : [...days, d.id])} />;
            })}
          </View>
          <Text style={[styles.small, keepWords]}>고른 날에만 후보가 열려요. 전 일정권이면 모두 골라 주세요.</Text>
        </View>
      ) : null}
      <Text style={[styles.small, { lineHeight: 18 }, keepWords]}>보통 바로 끝나요. 가끔 운영팀이 한 번 더 확인하면 하루쯤 걸려요.</Text>
      <ErrorText message={props.error} />
    </Page>
  );
}

export function TicketResultScreen(props: {
  event: EventDetail;
  nickname: string;
  result: TicketConfirmResult;
  canPlan: boolean;
  onDone: () => void;
  onRetry: () => void;
  onPlan: () => void;
}) {
  const text = ticketResultText(props.result);
  if (props.result.status !== 'FAILED') {
    const verified = props.result.status === 'VERIFIED';
    return (
      <Page footer={<PrimaryButton label={verified ? '후보 보고 제안하기' : '후보 둘러보기'} onPress={props.onDone} />}>
        <StepHeader step={4} total={4} />
        <View style={{ gap: 20, paddingTop: 24 }}>
          <ResultMark mark={verified ? '✓' : '···'} />
          <Title>{text.title}</Title>
          <Body>{text.body}</Body>
        </View>
        {verified ? (
          <Card>
            <Text style={styles.small}>상대에게는 이렇게 보여요</Text>
            <View style={[styles.row, { flexWrap: 'wrap', gap: 8 }]}>
              <Text style={{ fontSize: fontSize.emphasis, fontWeight: '700', color: colors.ink }}>{props.nickname}</Text>
              <Badge label={`✓ ${ATTENDANCE_GRADE_LABELS.VERIFIED}`} tone="highlight" />
            </View>
          </Card>
        ) : null}
        <Text style={[styles.small, { lineHeight: 18 }, keepWords]}>{text.note}</Text>
      </Page>
    );
  }
  return (
    <Page
      footer={
        <>
          <PrimaryButton label="다시 올리기" onPress={props.onRetry} />
          {props.canPlan ? <TextButton label="티켓 없이 '참석 예정'으로 시작하기" onPress={props.onPlan} /> : null}
        </>
      }
    >
      <TopBar label="티켓 인증" onBack={props.onDone} />
      <View style={{ gap: 20, paddingTop: 24 }}>
        <ResultMark mark="!" warn />
        <Title>{text.title}</Title>
        <Body>{text.body}</Body>
      </View>
    </Page>
  );
}
