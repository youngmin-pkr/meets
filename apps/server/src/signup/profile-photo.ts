/**
 * 프로필 사진 처리: 가운데를 정사각형으로 잘라 작게 줄이고, 사진 속 숨은 정보(위치·기기 정보)를 지웁니다.
 * 고른 원본은 메모리에서만 다루고 저장하지 않습니다.
 */
import sharp from 'sharp';
import { AppError } from '../common/app-error';

/** 저장하는 크기(가로·세로 점 수). 화면에서 가장 크게 보이는 크기의 약 2~3배 */
const SIDE = 320;

export async function toProfilePhoto(base64: string, maxMb: number): Promise<Buffer> {
  const original = Buffer.from(base64, 'base64');
  if (original.length === 0) throw new AppError('IMAGE_INVALID', '사진을 다시 골라 주세요.');
  if (original.length > maxMb * 1024 * 1024) throw new AppError('IMAGE_TOO_LARGE', `사진은 ${maxMb}MB까지 올릴 수 있어요.`);
  try {
    // rotate(): 회전 정보를 적용합니다. withMetadata()를 쓰지 않으므로 나머지 정보는 모두 빠집니다.
    return await sharp(original).rotate().resize(SIDE, SIDE, { fit: 'cover' }).jpeg({ quality: 80 }).toBuffer();
  } catch {
    throw new AppError('IMAGE_INVALID', '사진을 읽지 못했어요. 다른 사진을 골라 주세요.');
  }
}
