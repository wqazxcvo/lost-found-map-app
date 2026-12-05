// 사진 찍기·고르기, 그리고 작게 줄이기 (가로세로 최대 1200px, JPEG)

import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

async function shrink(asset) {
  const big = Math.max(asset.width || 0, asset.height || 0);
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (big > 1200) {
    if ((asset.width || 0) >= (asset.height || 0)) ctx.resize({ width: 1200 });
    else ctx.resize({ height: 1200 });
  }
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.72, base64: true });
  return { uri: out.uri, base64: out.base64 };
}

// how: 'camera' 또는 'library'. 취소하면 null
export async function pickPhoto(how) {
  if (how === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('카메라 권한을 허용해 주세요');
  }
  const opts = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const res = how === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.length) return null;
  return shrink(res.assets[0]);
}
