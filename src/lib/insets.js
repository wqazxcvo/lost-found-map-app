// 화면 가장자리 여백(상태 표시줄·버튼 바 자리)을 알려 줘요.
// 안드로이드에서 아래 버튼 바를 숨기면 일부 폰(삼성 등)이 위쪽 여백을 0으로 알려 줘서
// 앱 글자가 시계·배터리 표시와 겹쳐요. 그래서 상태 표시줄 높이보다 작아지지 않게 막아요.

import { Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function useInsets() {
  const insets = useSafeAreaInsets();
  if (Platform.OS !== 'android') return insets;
  return { ...insets, top: Math.max(insets.top, StatusBar.currentHeight || 24) };
}
