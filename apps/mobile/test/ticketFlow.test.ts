import { fitImage, ticketResultText, rectFromDrag, toPickedImage } from '../src/ticketFlow';

describe('끌어서 가릴 영역 만들기', () => {
  const size = { width: 200, height: 100 };

  test('끈 영역을 이미지 크기에 대한 비율로 바꾼다', () => {
    expect(rectFromDrag({ x: 20, y: 10 }, { x: 120, y: 60 }, size)).toEqual({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 });
  });

  test('거꾸로 끌어도 같은 영역', () => {
    expect(rectFromDrag({ x: 120, y: 60 }, { x: 20, y: 10 }, size)).toEqual({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 });
  });

  test('이미지 밖으로 끌면 이미지 안으로 자른다', () => {
    expect(rectFromDrag({ x: 150, y: 50 }, { x: 400, y: 300 }, size)).toEqual({ x: 0.75, y: 0.5, w: 0.25, h: 0.5 });
  });

  test('톡 친 정도의 아주 작은 영역은 무시한다', () => {
    expect(rectFromDrag({ x: 10, y: 10 }, { x: 11, y: 11 }, size)).toBeNull();
  });
});

describe('고른 사진에서 데이터 꺼내기', () => {
  test('휴대폰: base64와 형식을 그대로 쓴다', () => {
    expect(toPickedImage({ uri: 'file://a.jpg', width: 10, height: 20, base64: 'AAA', mimeType: 'image/jpeg' })).toMatchObject({
      base64: 'AAA',
      mimeType: 'image/jpeg',
    });
  });

  test('웹: data: 주소에서 꺼낸다', () => {
    expect(toPickedImage({ uri: 'data:image/png;base64,BBB', width: 1, height: 1 })).toMatchObject({ base64: 'BBB', mimeType: 'image/png' });
  });

  test('데이터가 없으면 null', () => {
    expect(toPickedImage({ uri: 'file://a.jpg', width: 1, height: 1 })).toBeNull();
  });
});

describe('티켓 인증 결과 글', () => {
  const checks = { sameEvent: true, notPast: true, notUsedElsewhere: true };

  it('인증이 끝나면 바로 제안할 수 있다고 알리고, 이미지를 지웠다고 알린다', () => {
    const t = ticketResultText({ status: 'VERIFIED', failReason: null, checks });
    expect(t.body).toContain('제안을 보낼 수 있어요');
    expect(t.note).toContain('이미지는 지웠어요');
  });

  it('확인 중이면 이유에 따라 다르게 알리고, 인증이 끝났다고 하지 않는다', () => {
    const normal = ticketResultText({ status: 'REVIEW_PENDING', failReason: null, checks });
    const used = ticketResultText({ status: 'REVIEW_PENDING', failReason: null, checks: { ...checks, notUsedElsewhere: false } });
    expect(normal.body).toContain('하루 안에');
    expect(used.body).toContain('같은 예매번호');
    for (const t of [normal, used]) expect(t.title + t.body).not.toMatch(/끝났어요|보낼 수 있어요/);
  });

  it('실패하면 이유를 제목으로 보여 준다', () => {
    expect(ticketResultText({ status: 'FAILED', failReason: 'WRONG_EVENT', checks }).title).toBe('고른 행사와 달라요');
    expect(ticketResultText({ status: 'FAILED', failReason: null, checks }).title).toBe('확인하지 못했어요');
  });
});

describe('가리기 화면의 캡처 크기', () => {
  it('세로로 긴 캡처도 비율 그대로 칸 안에 전부 들어온다', () => {
    expect(fitImage({ width: 1080, height: 2160 }, { width: 320, height: 400 })).toEqual({ width: 200, height: 400 });
  });
  it('가로로 넓은 캡처는 너비에 맞춘다', () => {
    expect(fitImage({ width: 800, height: 400 }, { width: 320, height: 400 })).toEqual({ width: 320, height: 160 });
  });
});
