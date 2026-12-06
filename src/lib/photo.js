// 사진 찍기·고르기, 자르기, 그리고 작게 줄이기 (가로세로 최대 1200px, JPEG)

import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export const MAX_SIDE = 1200;

// 사진 파일을 (필요하면 잘라서) 최대 1200px JPEG로 줄여요.
// crop: 원본 사진 픽셀 기준 { originX, originY, width, height } (없으면 전체)
export async function shrink(asset, crop) {
  const w = crop ? crop.width : asset.width || 0;
  const h = crop ? crop.height : asset.height || 0;
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (crop) ctx.crop(crop);
  if (Math.max(w, h) > MAX_SIDE) {
    if (w >= h) ctx.resize({ width: MAX_SIDE });
    else ctx.resize({ height: MAX_SIDE });
  }
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.72, base64: true });
  return { uri: out.uri, base64: out.base64, width: out.width, height: out.height };
}

// 사진을 찍거나 골라서 원본 그대로 돌려줘요 (편집 화면에서 다듬어요). 취소하면 null
// how: 'camera' 또는 'library'
export async function pickRaw(how) {
  if (how === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('카메라 권한을 허용해 주세요');
  }
  const opts = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const res = how === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}

// 편집 없이 바로 줄여서 쓰기
export async function pickPhoto(how) {
  const a = await pickRaw(how);
  return a ? shrink(a) : null;
}
