/** 프로필 동그라미. 누르면 갤러리에서 사진을 고릅니다. 사진이 없으면 첫 글자와 색으로 보여 줍니다. */
import * as ImagePicker from 'expo-image-picker';
import { Image, Pressable, View } from 'react-native';
import { Text } from './Text';
import { toPickedImage, type PickedImage } from './ticketFlow';
import { colors } from './theme';

/** 갤러리에서 사진 한 장 고르기. 고르지 않고 닫으면 null */
export async function pickProfilePhoto(): Promise<PickedImage | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], base64: true, quality: 0.7 });
  if (result.canceled || !result.assets?.[0]) return null;
  const image = toPickedImage(result.assets[0]);
  if (!image) throw new Error('사진을 읽지 못했어요. 다른 사진을 골라 주세요.');
  return image;
}

export function ProfilePhoto(props: { photo: string | null; initial: string; color: string; size: number; onPress: () => void }) {
  const { size } = props;
  const badge = Math.max(24, Math.round(size * 0.3));
  return (
    <Pressable onPress={props.onPress} accessibilityRole="button" accessibilityLabel={props.photo ? '프로필 사진 바꾸기' : '프로필 사진 고르기'} style={{ width: size, height: size }}>
      <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: props.color, alignItems: 'center', justifyContent: 'center' }}>
        {props.photo ? (
          <Image source={{ uri: props.photo }} style={{ width: size, height: size }} resizeMode="cover" />
        ) : (
          <Text style={{ fontSize: size * 0.4, fontWeight: '900', color: colors.white }}>{props.initial}</Text>
        )}
      </View>
      {/* 사진기 표시 */}
      <View style={{ position: 'absolute', right: -2, bottom: -2, width: badge, height: badge, borderRadius: badge / 2, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', top: badge * 0.24, width: badge * 0.2, height: badge * 0.1, backgroundColor: colors.ink, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
        <View style={{ width: badge * 0.48, height: badge * 0.34, marginTop: badge * 0.06, borderRadius: badge * 0.08, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: badge * 0.18, height: badge * 0.18, borderRadius: badge, backgroundColor: colors.white }} />
        </View>
      </View>
    </Pressable>
  );
}
