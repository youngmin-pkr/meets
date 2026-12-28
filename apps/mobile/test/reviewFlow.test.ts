import { checkReviewInput } from '@meets/shared';
import {
  chooseOverall,
  defaultAgain,
  initialReviewDraft,
  reviewDoneView,
  setAgain,
  setHideTarget,
  toggleBad,
  toggleGood,
  toReviewInput,
  uncomfortableReview,
} from '../src/reviewFlow';

describe('후기 흐름', () => {
  test('어땠는지를 고르면 처음 선택이 정해지고, 불편했어요는 신고로 넘어간다', () => {
    expect(defaultAgain('GREAT')).toBe('YES');
    expect(defaultAgain('OK')).toBe('MAYBE');
    expect(defaultAgain('POOR')).toBe('NO');
    const great = chooseOverall(initialReviewDraft(), 'GREAT');
    expect(great).toMatchObject({ next: 'REVIEW_PICK', draft: { overall: 'GREAT', again: 'YES' } });
    expect(chooseOverall(initialReviewDraft(), 'UNCOMFORTABLE').next).toBe('REPORT');
  });

  test('다시 고르면 앞에서 골랐던 칩과 선택이 초기화된다', () => {
    let d = chooseOverall(initialReviewDraft(), 'GREAT').draft;
    d = toggleGood(d, 'PUNCTUAL');
    d = toggleBad(d, 'LATE');
    expect(d).toMatchObject({ goodTags: ['PUNCTUAL'], badTags: ['LATE'] });
    d = toggleGood(d, 'PUNCTUAL');
    expect(d.goodTags).toEqual([]);
    d = setHideTarget(d, true);
    d = chooseOverall(d, 'POOR').draft;
    expect(d).toMatchObject({ overall: 'POOR', again: 'NO', badTags: [], goodTags: [], hideTarget: false });
  });

  test("'추천에서 빼기'를 켜면 아니요로 바뀌고, 다른 답을 고르면 풀린다", () => {
    let d = chooseOverall(initialReviewDraft(), 'GREAT').draft;
    d = setHideTarget(d, true);
    expect(d).toMatchObject({ hideTarget: true, again: 'NO' });
    d = setAgain(d, 'YES');
    expect(d).toMatchObject({ hideTarget: false, again: 'YES' });
    expect(setHideTarget(d, false).again).toBe('YES');
  });

  test('서버에 보내는 모양은 공통 규칙 검사를 통과한다', () => {
    expect(toReviewInput(initialReviewDraft())).toBeNull();
    let d = chooseOverall(initialReviewDraft(), 'OK').draft;
    d = toggleGood(d, 'CONSIDERATE');
    const input = toReviewInput(d)!;
    expect(input).toEqual({ overall: 'OK', goodTags: ['CONSIDERATE'], badTags: [], again: 'MAYBE', hideTarget: false });
    expect(checkReviewInput(input)).toBeNull();
    expect(checkReviewInput(uncomfortableReview())).toBeNull();
  });
});

describe('후기를 보낸 뒤 화면', () => {
  const base = { nick: '지우님', mutual: false, wantsAgain: false, reported: false, group: false, nextTarget: null };

  test('서로 원할 때만 서로 원했다고 알린다', () => {
    expect(reviewDoneView({ ...base, mutual: true }).title).toContain('서로 또 같이');
    const one = reviewDoneView({ ...base, wantsAgain: true });
    expect(one.title).toBe('후기를 보냈어요');
    expect(one.body).toBe('지우님도 또 같이 가고 싶어 하면 알려 드릴게요.');
  });

  test("'네'를 고르지 않은 사람에게는 상대 소식을 알려 준다고 하지 않는다", () => {
    expect(reviewDoneView(base).body).toBe('남겨 주신 내용은 다음 추천에 반영할게요.');
  });

  test('여러 명이 만난 약속에서는 채팅이 계속 열린다고 하지 않는다', () => {
    expect(reviewDoneView({ ...base, mutual: true }).body).toContain('채팅도 계속');
    expect(reviewDoneView({ ...base, mutual: true, group: true }).body).not.toContain('채팅');
  });

  test('후기를 남길 사람이 더 있으면 그 버튼이 가장 크다', () => {
    expect(reviewDoneView({ ...base, nextTarget: '하늘' }).main).toEqual({ label: '하늘님 후기도 남기기', to: 'NEXT' });
    expect(reviewDoneView({ ...base, reported: true, nextTarget: '하늘' }).main.to).toBe('NEXT');
  });

  test('신고한 뒤에는 또 같이 가자는 말이나 신뢰 단계를 보여 주지 않는다', () => {
    const v = reviewDoneView({ ...base, reported: true });
    expect(v.title).toBe('신고를 접수했어요');
    expect(v.body).toContain('상대에게 공개되지 않아요');
    expect(v.body).not.toContain('또 같이');
    expect(v.sub).toBeNull();
  });
});
