// 자동 업데이트 (EAS Update)
// 화면·문구처럼 앱 코드만 바뀐 수정은 APK를 다시 설치하지 않아도 받아져요.
// - 앱을 켤 때: 새 버전이 있으면 받아서 바로 다시 시작해요 (켜자마자라 쓰던 내용이 없어요)
// - 다른 앱에 갔다가 돌아올 때: 몰래 받아만 두고, 다음에 앱을 켤 때 적용돼요
// 새 부품(네이티브 모듈)이 들어간 수정은 여전히 APK를 새로 설치해야 해요.

import * as Updates from 'expo-updates';

const enabled = () => !__DEV__ && Updates.isEnabled;

export async function applyUpdateNow() {
  if (!enabled()) return;
  try {
    const r = await Updates.checkForUpdateAsync();
    if (!r.isAvailable) return;
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
  } catch (e) {
    console.warn('업데이트 확인 실패', e);
  }
}

export async function downloadUpdateQuietly() {
  if (!enabled()) return;
  try {
    const r = await Updates.checkForUpdateAsync();
    if (r.isAvailable) await Updates.fetchUpdateAsync();
  } catch (e) {
    console.warn('업데이트 받기 실패', e);
  }
}
