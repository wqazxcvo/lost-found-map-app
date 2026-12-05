// 폰 알림(푸시) 켜기. 서버(Supabase)가 이 폰의 "알림 주소(token)"로 알림을 보내요.

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const pushAvailable = Platform.OS !== 'web';

export async function pushStatus() {
  if (!pushAvailable) return 'unsupported';
  const { status } = await Notifications.getPermissionsAsync();
  return status; // granted, denied, undetermined
}

// 권한을 묻지 않고, 이미 허용된 경우에만 이 폰의 알림 주소를 돌려줘요 (로그아웃할 때 사용)
export async function currentPushToken() {
  try {
    if (!pushAvailable || !Device.isDevice || (await pushStatus()) !== 'granted') return null;
    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
    return projectId ? (await Notifications.getExpoPushTokenAsync({ projectId })).data : null;
  } catch {
    return null;
  }
}

// 권한을 묻고 알림 주소를 받아요. 실패하면 이유를 담은 오류를 던져요.
export async function registerPush() {
  if (!pushAvailable) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: '분실물 알림',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;
  if (!Device.isDevice) throw new Error('에뮬레이터에서는 폰 알림을 받을 수 없어요');
  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) throw new Error('EAS 프로젝트 설정이 없어요');
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}
