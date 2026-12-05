// "폰 알림 켜기" 카드. 이미 켜져 있으면 아무것도 안 보여요.
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { Btn, Ionicons } from './ui';
import { C, R } from '../theme';

export default function PushCard() {
  const { push, enablePush, toast } = useApp();
  if (push === 'granted') return null;

  if (push === 'unsupported')
    return (
      <View style={[s.card, s.muted]}>
        <Ionicons name="notifications-outline" size={22} color={C.ink2} />
        <View style={{ flex: 1 }}>
          <Text style={s.t}>폰 알림은 설치한 앱에서 받을 수 있어요</Text>
          <Text style={s.b}>알림은 이 화면에서도 볼 수 있어요.</Text>
        </View>
      </View>
    );

  if (push === 'denied')
    return (
      <View style={[s.card, s.muted]}>
        <Ionicons name="notifications-off-outline" size={22} color={C.ink2} />
        <View style={{ flex: 1 }}>
          <Text style={s.t}>폰 알림이 꺼져 있어요</Text>
          <Text style={s.b}>설정 → 애플리케이션 → 분실물 지도 → 알림을 켜 주세요.</Text>
        </View>
        <Btn small kind="ghost" label="설정" onPress={() => Linking.openSettings()} />
      </View>
    );

  return (
    <View style={s.card}>
      <Ionicons name="notifications" size={22} color={C.brand} />
      <View style={{ flex: 1 }}>
        <Text style={s.t}>폰 알림 켜기</Text>
        <Text style={s.b}>앱을 닫아 두어도 비슷한 물건이 들어오면 알려 드려요.</Text>
      </View>
      <Btn small label="켜기" onPress={async () => (await enablePush()) && toast('폰 알림을 켰어요')} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.brandWeak, borderRadius: R, padding: 14, marginTop: 14 },
  muted: { backgroundColor: '#efeff3' },
  t: { fontSize: 15, fontWeight: '800', color: C.ink },
  b: { fontSize: 13, color: C.ink2, marginTop: 2, lineHeight: 18 },
});
