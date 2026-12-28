/** 여러 화면에서 같이 쓰는 버튼·제목 같은 조각 */
import { Children, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type TextStyle,
} from 'react-native';
import { Text } from './Text';
import { splitEmphasis } from './emphasis';
import { colors, fontSize } from './theme';
import { timeOptions } from './timeOptions';

/**
 * 키보드가 화면을 가리는 높이를 알려 줍니다. (키보드가 없으면 0)
 * - 아이폰: 키보드가 올라오기 시작하는 순간에 바로 알려 줘서 입력 칸이 늦게 올라오지 않습니다.
 * - 안드로이드: 키보드가 다 올라온 뒤에 알려 줍니다.
 * - 웹(휴대폰 브라우저): 화면에서 실제로 보이는 영역(visualViewport)의 변화를 읽습니다.
 */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const vv = typeof window !== 'undefined' ? window.visualViewport : null;
      if (!vv) return undefined;
      const update = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
      update();
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
      return () => {
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
      };
    }
    const ios = Platform.OS === 'ios';
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillChangeFrame' : 'keyboardDidShow', (e) => {
        const top = e.endCoordinates.screenY;
        setInset(ios ? Math.max(0, Dimensions.get('screen').height - top) : e.endCoordinates.height);
      }),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setInset(0)),
    ];
    return () => subs.forEach((x) => x.remove());
  }, []);
  return inset;
}

/** 키보드 높이만큼 아래를 비워서, 안쪽 내용(입력 칸·다음 버튼)이 키보드 위로 올라오게 합니다. */
export function KeyboardLift({ children }: { children: ReactNode }) {
  const inset = useKeyboardInset();
  return <View style={{ flex: 1, paddingBottom: inset }}>{children}</View>;
}

export function Page({ children, footer, tabBar }: { children: ReactNode; footer?: ReactNode; tabBar?: ReactNode }) {
  const inset = useKeyboardInset();
  const open = inset > 0;
  return (
    <View style={[styles.page, { paddingBottom: inset }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {/* 키보드가 열려 있으면 '다음' 버튼이 키보드 바로 위에 붙도록 아래 여백을 줄입니다. */}
      {footer ? <View style={[styles.footer, open && { paddingBottom: 12 }]}>{footer}</View> : null}
      {open ? null : tabBar}
    </View>
  );
}

/** 가로로 넘기는 영역(홈 이미지 등) 안에서 시작한 손동작은 화면 넘기기로 보지 않도록 표시합니다. */
export const swipeGuard = { blocked: false };
export const swipeGuardProps = {
  onTouchStart: () => {
    swipeGuard.blocked = true;
  },
  onTouchEnd: () => {
    swipeGuard.blocked = false;
  },
  onTouchCancel: () => {
    swipeGuard.blocked = false;
  },
};

/** 화면을 옆으로 밀면 다른 화면으로 넘어가게 합니다. (왼쪽으로 밀기=onSwipeLeft, 오른쪽으로 밀기=onSwipeRight) */
export function SwipeNav(props: { onSwipeLeft?: () => void; onSwipeRight?: () => void; children: ReactNode }) {
  const handlers = useRef(props);
  handlers.current = props;
  const pan = useMemo(
    () =>
      PanResponder.create({
        // 세로 스크롤은 그대로 두고, 확실히 가로로 움직일 때만 가져옵니다.
        // 그 방향으로 넘어갈 화면이 없으면 가져오지 않습니다. (티켓 가리기처럼 옆으로 끌어 그리는 화면)
        onMoveShouldSetPanResponderCapture: (_e, g) =>
          !swipeGuard.blocked && !!(g.dx < 0 ? handlers.current.onSwipeLeft : handlers.current.onSwipeRight) && Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_e, g) => {
          const far = Math.abs(g.dx) > 70 || Math.abs(g.vx) > 0.6;
          if (!far || Math.abs(g.dx) < 40 || Math.abs(g.dx) < Math.abs(g.dy) * 2) return;
          if (g.dx < 0) handlers.current.onSwipeLeft?.();
          else handlers.current.onSwipeRight?.();
        },
        onPanResponderTerminationRequest: () => false,
      }),
    [],
  );
  return (
    <View style={{ flex: 1 }} {...pan.panHandlers}>
      {props.children}
    </View>
  );
}

export type Tab = 'HOME' | 'EVENTS' | 'CHATS' | 'ME';

/** 아래쪽 메뉴 (홈·행사·채팅·나) */
export function TabBar(props: { current: Tab; onChange: (t: Tab) => void; chatUnread?: number }) {
  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'HOME', label: '홈' },
    { key: 'EVENTS', label: '행사' },
    { key: 'CHATS', label: '채팅' },
    { key: 'ME', label: '나' },
  ];
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', height: 68, borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: colors.white }}>
      {tabs.map((t) => {
        const on = t.key === props.current;
        const badge = t.key === 'CHATS' && props.chatUnread ? props.chatUnread : 0;
        return (
          <Pressable
            key={t.key}
            onPress={() => props.onChange(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={badge ? `${t.label}, 안 읽은 메시지 ${badge}개` : t.label}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5 }}
          >
            <View>
              <TabIcon tab={t.key} color={on ? colors.accent : colors.muted} />
              {badge ? (
                <View style={{ position: 'absolute', left: 14, top: -6, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: fontSize.caption, lineHeight: 16, fontWeight: '700', color: colors.white }}>{badge > 99 ? '99+' : badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={{ fontSize: fontSize.caption, fontWeight: on ? '700' : '500', color: on ? colors.accent : colors.muted }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 메뉴 그림. 글자 대신 도형으로 그려서 어느 기기에서나 같게 보입니다. */
function TabIcon({ tab, color }: { tab: Tab; color: string }) {
  const line = { borderWidth: 2, borderColor: color } as const;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no" style={{ width: 22, height: 20, alignItems: 'center', justifyContent: 'flex-end' }}>
      {tab === 'HOME' ? (
        <>
          <View style={{ position: 'absolute', top: 3, width: 14, height: 14, borderTopWidth: 2, borderLeftWidth: 2, borderColor: color, borderTopLeftRadius: 3, transform: [{ rotate: '45deg' }] }} />
          <View style={{ width: 14, height: 10, borderWidth: 2, borderTopWidth: 0, borderColor: color, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 }} />
        </>
      ) : tab === 'EVENTS' ? (
        <>
          <View style={[line, { width: 18, height: 17, borderRadius: 4 }]} />
          <View style={{ position: 'absolute', top: 8, width: 18, height: 2, backgroundColor: color }} />
          <View style={{ position: 'absolute', top: 0, left: 6, width: 2, height: 5, backgroundColor: color }} />
          <View style={{ position: 'absolute', top: 0, right: 6, width: 2, height: 5, backgroundColor: color }} />
        </>
      ) : tab === 'CHATS' ? (
        <>
          <View style={[line, { width: 20, height: 16, borderRadius: 8, marginBottom: 3 }]} />
          <View style={{ position: 'absolute', bottom: 0, left: 5, width: 5, height: 5, backgroundColor: color, borderBottomLeftRadius: 5 }} />
        </>
      ) : (
        <>
          <View style={[line, { width: 9, height: 9, borderRadius: 5, marginBottom: 1 }]} />
          <View style={{ width: 18, height: 9, borderWidth: 2, borderBottomWidth: 0, borderColor: color, borderTopLeftRadius: 9, borderTopRightRadius: 9 }} />
        </>
      )}
    </View>
  );
}

export function TopBar({ label, onBack }: { label?: string; onBack?: () => void }) {
  return (
    <View style={styles.topBar}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="이전 화면" style={styles.back}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
      ) : null}
      {label ? <Text style={styles.topLabel}>{label}</Text> : null}
    </View>
  );
}

/** 웹에서 한국어가 단어 중간에서 줄바꿈되지 않도록 합니다. (휴대폰 앱에서는 기본 동작이 이미 같음) */
export const keepWords = (Platform.OS === 'web' ? { wordBreak: 'keep-all' } : {}) as TextStyle;

export function Title({ children }: { children: ReactNode }) {
  return <Text style={[styles.title, keepWords]}>{children}</Text>;
}

/** 설명 글. **별표 두 개**로 감싼 부분은 굵고 진하게 보입니다. */
export function Body({ children }: { children: ReactNode }) {
  return (
    <Text style={[styles.body, keepWords]}>
      {Children.map(children, (c) => (typeof c === 'string' ? splitEmphasis(c).map((p, i) => (p.strong ? <Text key={i} style={styles.strong}>{p.text}</Text> : p.text)) : c))}
    </Text>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function PrimaryButton(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** 옆이나 카드 안에 두는 두 번째 버튼 */
  soft?: boolean;
}) {
  const disabled = props.disabled || props.loading;
  return (
    <Pressable
      onPress={props.onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={[styles.primary, props.soft && { backgroundColor: colors.soft }, disabled && styles.disabled]}
    >
      {props.loading ? (
        <ActivityIndicator color={props.soft ? colors.ink : colors.onPrimary} />
      ) : (
        <Text style={[styles.primaryText, props.soft && { color: colors.ink }]}>{props.label}</Text>
      )}
    </Pressable>
  );
}

export function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.textButton}>
      <Text style={styles.textButtonText}>{label}</Text>
    </Pressable>
  );
}

export function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Text style={styles.error} accessibilityLiveRegion="polite">
      {message}
    </Text>
  );
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 56, gap: 20 },
  footer: { padding: 20, paddingBottom: 36, gap: 8 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  backText: { fontSize: 32, color: colors.ink, lineHeight: 34 },
  topLabel: { fontSize: fontSize.body, fontWeight: '500', color: colors.muted },
  title: { fontSize: fontSize.display, lineHeight: 36, fontWeight: '900', color: colors.ink },
  body: { fontSize: fontSize.body, lineHeight: 22, color: colors.muted },
  strong: { fontWeight: '700', color: colors.ink },
  card: { gap: 10, padding: 16, borderRadius: 16, backgroundColor: colors.white },
  primary: {
    height: 56,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: colors.onPrimary, fontSize: fontSize.emphasis, fontWeight: '700' },
  disabled: { opacity: 0.4 },
  textButton: { height: 44, alignItems: 'center', justifyContent: 'center' },
  textButtonText: { fontSize: fontSize.body, fontWeight: '500', color: colors.body },
  error: { fontSize: fontSize.body, lineHeight: 21, color: colors.danger, fontWeight: '700' },
  input: {
    height: 52,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.white,
    fontSize: fontSize.emphasis,
    color: colors.ink,
  },
  label: { fontSize: fontSize.body, fontWeight: '700', color: colors.ink },
  small: { fontSize: fontSize.caption, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

/** 입력 흐름 위쪽: 이전 버튼 + 진행 막대 + "n / 5" */
export function StepHeader({ step, total, onBack }: { step: number; total: number; onBack?: () => void }) {
  return (
    <View style={[styles.row, { minHeight: 44 }]}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="이전 단계" style={styles.back}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
      ) : null}
      <View style={{ flex: 1, flexDirection: 'row', gap: 4 }} accessibilityLabel={`${total}단계 중 ${step}단계`}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? colors.point : colors.border }} />
        ))}
      </View>
      <Text style={{ fontSize: fontSize.caption, fontWeight: '700', color: colors.muted }}>{`${step} / ${total}`}</Text>
    </View>
  );
}

/** 고르는 카드 (하나 고르기 또는 여러 개 고르기). 고른 것만 검정 테두리로 바뀝니다. */
export function ChoiceRow(props: { label: string; selected: boolean; onPress: () => void; multi?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole={props.multi ? 'checkbox' : 'radio'}
      accessibilityState={props.multi ? { checked: props.selected } : { selected: props.selected }}
      style={{
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 16,
        borderWidth: 2,
        borderColor: props.selected ? colors.ink : colors.white,
        backgroundColor: colors.white,
      }}
    >
      <Text style={[{ flex: 1, fontSize: fontSize.body, lineHeight: 20, fontWeight: props.selected ? '700' : '500', color: colors.ink }, keepWords]}>{props.label}</Text>
      <View style={{ width: 22, height: 22, borderRadius: props.multi ? 6 : 11, alignItems: 'center', justifyContent: 'center', backgroundColor: props.selected ? colors.ink : colors.soft }}>
        {props.selected ? <Text style={{ fontSize: fontSize.caption, fontWeight: '900', color: colors.white }}>✓</Text> : null}
      </View>
    </Pressable>
  );
}

/** 둥근 칩 버튼 */
export function Pill(props: { label: string; selected: boolean; onPress: () => void; disabled?: boolean; /** 여러 개를 고르는 칩 */ multi?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      disabled={props.disabled}
      accessibilityRole={props.multi ? 'checkbox' : 'button'}
      accessibilityState={{ ...(props.multi ? { checked: props.selected } : { selected: props.selected }), disabled: props.disabled }}
      style={{
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 16,
        borderRadius: 22,
        borderWidth: 1.5,
        borderColor: props.selected ? colors.primary : colors.border,
        backgroundColor: props.selected ? colors.primary : colors.white,
        opacity: props.disabled ? 0.4 : 1,
      }}
    >
      <Text style={{ fontSize: fontSize.body, fontWeight: props.selected ? '700' : '500', color: props.selected ? colors.onPrimary : colors.ink }}>{props.label}</Text>
    </Pressable>
  );
}

/** 아래에서 올라오는 창. 화면을 바꾸지 않고 한 가지만 묻거나 고르게 할 때 씁니다. */
export function BottomSheet(props: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}>
        <Pressable style={{ flex: 1 }} onPress={props.onClose} accessibilityLabel="닫기" />
        <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingTop: 28, paddingBottom: 36, gap: 16 }}>
          {props.children}
        </View>
      </View>
    </Modal>
  );
}

const ROW = 44;
const ROWS_SHOWN = 5;
/**
 * 시간 고르기: 칸을 누르면 아래에서 메뉴가 올라오고, 시간을 위아래로 밀어서 고릅니다. (30분 단위)
 */
export function TimeField(props: { label: string; value: string; min: string; max: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const options = useMemo(() => timeOptions(props.min, props.max, props.value), [props.min, props.max, props.value]);
  const [picked, setPicked] = useState(props.value);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  function show() {
    setPicked(props.value);
    setOpen(true);
  }
  function moveTo(t: string, animated: boolean) {
    scroll.current?.scrollTo({ y: options.indexOf(t) * ROW, animated });
  }
  function confirm() {
    props.onChange(picked);
    setOpen(false);
  }

  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={{ fontSize: fontSize.body, fontWeight: '700', color: colors.body }}>{props.label}</Text>
      <Pressable
        onPress={show}
        accessibilityRole="button"
        accessibilityLabel={`${props.label} ${props.value}, 눌러서 바꾸기`}
        style={{ height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 }}
      >
        <Text style={{ fontSize: fontSize.emphasis, fontWeight: '700', color: colors.ink }}>{props.value}</Text>
        <Text style={{ fontSize: fontSize.caption, color: colors.muted }}>▾</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} accessibilityLabel="닫기" />
          <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center', backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 16, paddingBottom: 28, gap: 12 }}>
            <Text style={{ textAlign: 'center', fontSize: fontSize.emphasis, fontWeight: '900', color: colors.ink }}>{props.label}</Text>
            <View style={{ height: ROW * ROWS_SHOWN }}>
              {/* 가운데 선택 띠 */}
              <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, top: ROW * 2, height: ROW, borderRadius: 12, backgroundColor: colors.background }} />
              <ScrollView
                ref={scroll}
                showsVerticalScrollIndicator={false}
                snapToInterval={ROW}
                decelerationRate="fast"
                scrollEventThrottle={16}
                contentContainerStyle={{ paddingVertical: ROW * 2 }}
                contentOffset={{ x: 0, y: Math.max(0, options.indexOf(props.value)) * ROW }}
                onLayout={() => moveTo(picked, false)}
                onScroll={(e) => {
                  const i = Math.min(options.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / ROW)));
                  setPicked(options[i]);
                }}
              >
                {options.map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => {
                      setPicked(t);
                      moveTo(t, true);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: t === picked }}
                    style={{ height: ROW, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text style={{ fontSize: t === picked ? fontSize.title : fontSize.emphasis, fontWeight: t === picked ? '900' : '500', color: t === picked ? colors.ink : colors.muted }}>{t}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
            <View style={{ paddingHorizontal: 20 }}>
              <PrimaryButton label={`${picked} 로 정하기`} onPress={confirm} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
