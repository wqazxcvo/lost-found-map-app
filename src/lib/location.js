// 내 위치(위도·경도) 알아내기. 처음 한 번은 폰이 "위치 권한을 줄까요?" 하고 물어봐요.

import * as Location from 'expo-location';

export async function getMyLocation() {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') throw new Error('위치 권한이 꺼져 있어요. 폰 설정에서 위치 권한을 허용해 주세요.');
  if (!(await Location.hasServicesEnabledAsync().catch(() => true))) throw new Error('폰의 위치(GPS)가 꺼져 있어요. 켜고 다시 눌러 주세요.');
  try {
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: p.coords.latitude, lng: p.coords.longitude };
  } catch {
    // 실내 등에서 새 위치를 못 받으면 마지막으로 알던 위치라도 써요
    const last = await Location.getLastKnownPositionAsync().catch(() => null);
    if (last) return { lat: last.coords.latitude, lng: last.coords.longitude };
    throw new Error('지금 위치를 찾지 못했어요. 잠시 뒤 다시 눌러 주세요.');
  }
}
