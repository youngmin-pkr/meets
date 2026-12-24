/**
 * 프로필 사진: 올리기, 바꾸기, 지우기
 */
import type { INestApplication } from '@nestjs/common';
import sharp from 'sharp';
import { PrismaService } from '../src/prisma/prisma.service';
import { auth, http, resetDb, signUpAdult, startApp, TestClock } from './helpers';

let app: INestApplication;
let prisma: PrismaService;
const clock = new TestClock();

beforeAll(async () => {
  app = await startApp(clock);
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  clock.current = new Date('2026-11-07T03:00:00Z');
  await resetDb(app);
});
afterAll(async () => {
  await app.close();
});

const picture = (width = 900, height = 600) => sharp({ create: { width, height, channels: 3, background: '#3366aa' } });
const put = (token: string, imageBase64: string, mimeType = 'image/jpeg') => http(app).put('/me/photo').set(auth(token)).send({ imageBase64, mimeType });

test('사진은 정사각형으로 줄이고 숨은 정보를 지워 저장하며, 바꾸고 지울 수 있다', async () => {
  const token = await signUpAdult(app, 'p1');
  expect((await http(app).get('/me').set(auth(token)).expect(200)).body.photo).toBeNull();

  const withInfo = await picture().withExif({ IFD0: { Make: 'SecretPhone' } }).jpeg().toBuffer();
  const res = await put(token, withInfo.toString('base64')).expect(200);
  expect(res.body.photo).toMatch(/^data:image\/jpeg;base64,/);
  const saved = await prisma.userPhoto.findFirstOrThrow();
  const meta = await sharp(Buffer.from(saved.data)).metadata();
  expect([meta.width, meta.height, meta.exif]).toEqual([320, 320, undefined]);

  await put(token, (await picture().png().toBuffer()).toString('base64'), 'image/png').expect(200);
  expect(await prisma.userPhoto.count()).toBe(1);

  expect((await http(app).delete('/me/photo').set(auth(token)).expect(200)).body.photo).toBeNull();
  expect(await prisma.userPhoto.count()).toBe(0);
});

test('사진이 아니거나 너무 크거나 로그인하지 않았으면 막는다', async () => {
  const token = await signUpAdult(app, 'p1');
  const ok = (await picture().jpeg().toBuffer()).toString('base64');
  expect((await put(token, Buffer.from('not an image').toString('base64')).expect(400)).body.code).toBe('IMAGE_INVALID');
  await put(token, ok, 'image/gif').expect(400);
  await http(app).put('/me/photo').send({ imageBase64: ok, mimeType: 'image/jpeg' }).expect(401);
  await prisma.policyValue.create({ data: { key: 'PROFILE_PHOTO_MAX_MB', value: 0.001, effectiveFrom: new Date('2026-01-01T00:00:00Z') } });
  expect((await put(token, ok)).body.code).toBe('IMAGE_TOO_LARGE');
  expect(await prisma.userPhoto.count()).toBe(0);
});

test('탈퇴하면 사진도 지운다', async () => {
  const token = await signUpAdult(app, 'p1');
  await put(token, (await picture().jpeg().toBuffer()).toString('base64')).expect(200);
  await http(app).post('/me/withdrawal').set(auth(token)).expect(200);
  expect(await prisma.userPhoto.count()).toBe(0);
});
