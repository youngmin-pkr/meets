/**
 * 후기 · 신고 (시안: ReviewStart, ReviewPick, ReviewAgain, ReviewDone, ReviewReport)
 * 후기 내용은 상대에게 보이지 않습니다. 점수 없이 상황 칩만 고릅니다.
 */
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from '../Text';
import {
  POLICY_DEFAULTS,
  REPORT_CATEGORIES,
  REPORT_CATEGORY_CODES,
  REVIEW_AGAIN_CODES,
  REVIEW_AGAIN_LABELS,
  REVIEW_BAD_TAGS,
  REVIEW_BAD_TAG_CODES,
  REVIEW_GOOD_TAGS,
  REVIEW_GOOD_TAG_CODES,
  REVIEW_OVERALL,
  REVIEW_OVERALL_CODES,
  type AppointmentView,
  type ReportCategory,
  type ReviewOverall,
} from '@meets/shared';
import { api } from '../api';
import { infoOfAppointment } from '../chatAppointment';
import { AppointmentInfo, Overlap, ResultMark } from '../components';
import { colors, fontSize } from '../theme';
import { Body, ChoiceRow, ErrorText, keepWords, Page, Pill, PrimaryButton, StepHeader, styles, TextButton, Title, TopBar } from '../ui';
import { reviewDoneView, setAgain, setHideTarget, toggleBad, toggleGood, toReviewInput, uncomfortableReview, type ReviewDraft } from '../reviewFlow';

/** 어땠어요? */
export function ReviewStartScreen(props: {
  appointment: AppointmentView;
  onChoose: (overall: ReviewOverall) => void;
  onLater: () => void;
}) {
  const a = props.appointment;
  return (
    <Page>
      <View style={[styles.row, { justifyContent: 'space-between', minHeight: 44 }]}>
        <Text style={styles.topLabel}>만남 후기</Text>
        <Pressable onPress={props.onLater} accessibilityRole="button" accessibilityLabel="나중에 할게요, 후기 닫기" style={{ width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: fontSize.title, color: colors.ink }}>✕</Text>
        </Pressable>
      </View>
      <Title>{`${a.counterpart.nickname}님과의 만남\n어땠어요?`}</Title>
      <View style={{ gap: 14, padding: 16, borderRadius: 16, backgroundColor: colors.white }}>
        <AppointmentInfo c={infoOfAppointment(a)} />
      </View>
      <View style={{ gap: 8 }}>
        {REVIEW_OVERALL_CODES.map((code) => {
          const warn = code === 'UNCOMFORTABLE';
          return (
            <Pressable
              key={code}
              onPress={() => props.onChoose(code)}
              accessibilityRole="button"
              style={[styles.row, { minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, backgroundColor: warn ? colors.warnBg : colors.white }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: fontSize.emphasis, fontWeight: '700', color: warn ? colors.danger : colors.ink }}>{REVIEW_OVERALL[code].label}</Text>
                <Text style={[{ fontSize: fontSize.caption, color: colors.body }, keepWords]}>{REVIEW_OVERALL[code].hint}</Text>
              </View>
              <Text accessibilityElementsHidden importantForAccessibility="no" style={{ fontSize: 20, color: warn ? colors.danger : colors.muted }}>›</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.small, { textAlign: 'center' }, keepWords]}>상대에게는 보이지 않아요.</Text>
    </Page>
  );
}

/** 어떤 점이 기억에 남아요? (칩, 건너뛰어도 돼요) */
export function ReviewPickScreen(props: {
  draft: ReviewDraft;
  onChange: (d: ReviewDraft) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const d = props.draft;
  return (
    <Page footer={<PrimaryButton label="다음" onPress={props.onNext} />}>
      <StepHeader step={1} total={2} onBack={props.onBack} />
      <View style={{ gap: 8 }}>
        <Title>{'어떤 점이\n기억에 남아요?'}</Title>
        <Body>**모두** 골라 주세요. 없으면 건너뛰어도 돼요.</Body>
      </View>
      <View style={{ gap: 10 }}>
        <Text style={styles.label}>좋았던 점</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {REVIEW_GOOD_TAG_CODES.map((t) => (
            <Pill multi key={t} label={REVIEW_GOOD_TAGS[t]} selected={d.goodTags.includes(t)} onPress={() => props.onChange(toggleGood(d, t))} />
          ))}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <Text style={styles.label}>아쉬웠던 점</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {REVIEW_BAD_TAG_CODES.map((t) => (
            <Pill multi key={t} label={REVIEW_BAD_TAGS[t]} selected={d.badTags.includes(t)} onPress={() => props.onChange(toggleBad(d, t))} />
          ))}
        </View>
      </View>
      <Text style={[styles.small, keepWords]}>다음 추천에 반영하고, 상대에게는 보이지 않아요.</Text>
    </Page>
  );
}

/** 또 같이 가고 싶어요? */
export function ReviewAgainScreen(props: {
  appointment: AppointmentView;
  draft: ReviewDraft;
  onChange: (d: ReviewDraft) => void;
  onBack: () => void;
  onSent: (result: { mutual: boolean; wantsAgain: boolean }) => void;
}) {
  const nick = `${props.appointment.counterpart.nickname}님`;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = props.draft;

  async function send() {
    const input = toReviewInput(d);
    if (!input) return;
    setError(null);
    setBusy(true);
    try {
      // 후기는 한 사람씩 따로 남깁니다. (이 화면의 appointment.counterpart가 후기 대상)
      const r = await api.submitReview(props.appointment.id, { ...input, targetId: props.appointment.counterpart.userId });
      props.onSent({ mutual: r.mutual, wantsAgain: input.again === 'YES' });
    } catch (e) {
      setError(e instanceof Error ? e.message : '다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page footer={<PrimaryButton label="후기 보내기" onPress={send} loading={busy} />}>
      <StepHeader step={2} total={2} onBack={props.onBack} />
      <View style={{ gap: 8 }}>
        <Title>{`${nick}과\n또 같이 가고 싶어요?`}</Title>
        <Body>**둘 다 '네'일 때만** 서로 알려요. 한쪽만 고르면 상대는 몰라요.</Body>
      </View>
      <View style={{ gap: 8 }}>
        {REVIEW_AGAIN_CODES.map((c) => (
          <ChoiceRow key={c} label={REVIEW_AGAIN_LABELS[c]} selected={d.again === c} onPress={() => props.onChange(setAgain(d, c))} />
        ))}
      </View>
      <View style={{ gap: 8 }}>
        <ChoiceRow multi label={`${nick}을 추천에서 빼 주세요`} selected={d.hideTarget} onPress={() => props.onChange(setHideTarget(d, !d.hideTarget))} />
        {d.hideTarget ? <Text style={[styles.small, keepWords]}>차단과 같아요. 서로 보이지 않고, 상대에게 알림이 가지 않아요.</Text> : null}
      </View>
      <ErrorText message={error} />
    </Page>
  );
}

/** 후기를 보냈어요 / 신고를 접수했어요 */
export function ReviewDoneScreen(props: {
  appointment: AppointmentView;
  result: { mutual: boolean; wantsAgain: boolean; reported: boolean };
  onTrust: () => void;
  onEvents: () => void;
  /** 여러 명이 만난 약속에서 아직 후기를 남기지 않은 다음 사람 */
  nextTarget?: string | null;
  onNext?: () => void;
}) {
  const view = reviewDoneView({
    nick: `${props.appointment.counterpart.nickname}님`,
    mutual: props.result.mutual,
    wantsAgain: props.result.wantsAgain,
    reported: props.result.reported,
    group: props.appointment.companions.length > 1,
    nextTarget: props.onNext ? (props.nextTarget ?? null) : null,
  });
  const go = { NEXT: () => props.onNext?.(), TRUST: props.onTrust, EVENTS: props.onEvents };
  return (
    <Page
      footer={
        <>
          <PrimaryButton label={view.main.label} onPress={go[view.main.to]} />
          {view.sub ? <TextButton label={view.sub.label} onPress={go[view.sub.to]} /> : null}
        </>
      }
    >
      <View style={{ gap: 20, paddingTop: 68 }}>
        {props.result.mutual ? <Overlap size={88} /> : <ResultMark mark="✓" />}
        <Title>{view.title}</Title>
        <Body>{view.body}</Body>
      </View>
    </Page>
  );
}

/** 불편했어요 → 신고 / 채팅 규칙의 '이 대화 신고하기' / 차단한 사람의 '신고하고 싶어요' */
export function ReportScreen(props: {
  appointment: AppointmentView;
  /** 후기에서 넘어왔으면, 신고와 함께 '불편했어요' 후기도 남깁니다 */
  fromReview: boolean;
  onBack: () => void;
  onSent: (r: { blocked: boolean }) => void;
}) {
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [detail, setDetail] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** 여러 명이 만난 약속에서 신고할 사람 (후기에서 넘어왔으면 후기 대상이 정해져 있음) */
  const group = !props.fromReview && props.appointment.companions.length > 1;
  const [targetId, setTargetId] = useState<string | null>(null);
  const target = group ? props.appointment.companions.find((c) => c.userId === targetId) : props.appointment.counterpart;
  const nick = `${target?.nickname ?? ''}님`;

  async function submit() {
    if (!category || !target) return;
    setError(null);
    setBusy(true);
    try {
      const r = await api.sendReport({ appointmentId: props.appointment.id, category, detail: detail.trim() || undefined, alsoBlock, ...(group || props.fromReview ? { targetId: target.userId } : {}) });
      // 후기에서 왔으면 '불편했어요' 후기도 함께 남깁니다. (이미 남겼거나 기간이 지났으면 신고만 접수)
      if (props.fromReview) await api.submitReview(props.appointment.id, { ...uncomfortableReview(), targetId: target.userId }).catch(() => undefined);
      props.onSent({ blocked: r.blocked });
    } catch (e) {
      setError(e instanceof Error ? e.message : '다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page footer={<PrimaryButton label="신고 접수하기" onPress={submit} disabled={!category || !target} loading={busy} />}>
      <TopBar label="신고" onBack={props.onBack} />
      <View style={{ gap: 8 }}>
        <Title>{'어떤 일이\n있었나요?'}</Title>
        <Body>신고하신 분의 정보는 **상대에게 공개되지 않아요.**</Body>
      </View>
      <View style={{ padding: 14, borderRadius: 14, backgroundColor: colors.warnBg }}>
        <Text style={[{ fontSize: fontSize.body, lineHeight: 21, fontWeight: '700', color: colors.danger }, keepWords]}>지금 위험하다면 먼저 112에 연락해 주세요.</Text>
      </View>
      {group ? (
        <View style={{ gap: 10 }}>
          <Text style={styles.label}>누구에 대한 신고인가요?</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {props.appointment.companions.map((c) => (
              <Pill key={c.userId} label={`${c.nickname}님`} selected={c.userId === targetId} onPress={() => setTargetId(c.userId)} />
            ))}
          </View>
        </View>
      ) : null}
      <View style={{ gap: 8 }}>
        {REPORT_CATEGORY_CODES.map((c) => (
          <ChoiceRow key={c} label={REPORT_CATEGORIES[c]} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </View>
      <View style={{ gap: 10 }}>
        <Text style={styles.label}>자세한 내용 (선택)</Text>
        <TextInput
          value={detail}
          onChangeText={setDetail}
          placeholder="기억나는 대로 적어 주세요"
          accessibilityLabel="자세한 내용"
          multiline
          maxLength={POLICY_DEFAULTS.REPORT_DETAIL_MAX_LENGTH}
          style={{ minHeight: 96, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white, fontSize: fontSize.body, lineHeight: 21, color: colors.ink, textAlignVertical: 'top' }}
        />
      </View>
      <ChoiceRow multi label={target ? `${nick}을 차단할게요 (서로 보이지 않아요)` : '차단할게요 (서로 보이지 않아요)'} selected={alsoBlock} onPress={() => setAlsoBlock(!alsoBlock)} />
      <ErrorText message={error} />
    </Page>
  );
}
