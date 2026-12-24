/** 글자와 입력 칸. 앱 글꼴(프리텐다드)이 항상 적용되도록 화면에서는 react-native 대신 여기 것을 씁니다. */
import { Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from 'react-native';
import { FONT_FAMILY } from './fonts';

const font = { fontFamily: FONT_FAMILY };

export function Text(props: TextProps) {
  return <RNText {...props} style={[font, props.style]} />;
}

export function TextInput(props: TextInputProps) {
  return <RNTextInput {...props} style={[font, props.style]} />;
}
