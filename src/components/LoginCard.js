// 로그인이 필요한 곳에 보여 주는 안내 카드
import { StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { Btn, Ionicons } from './ui';
import { C, R, shadow } from '../theme';

export default function LoginCard({ title, sub }) {
  const { nav } = useApp();
  return (
    <View style={s.card}>
      <View style={s.ico}>
        <Ionicons name="school-outline" size={26} color={C.brand} />
      </View>
      <Text style={s.t}>{title}</Text>
      <Text style={s.s}>{sub}</Text>
      <Btn label="한동대 이메일로 시작하기" onPress={() => nav.push('login', {})} style={{ alignSelf: 'stretch', marginTop: 18 }} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R, padding: 22, alignItems: 'center', ...shadow },
  ico: { width: 54, height: 54, borderRadius: 27, backgroundColor: C.brandWeak, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  t: { fontSize: 17.5, fontWeight: '800', color: C.ink, textAlign: 'center' },
  s: { fontSize: 14, color: C.ink2, textAlign: 'center', marginTop: 6, lineHeight: 21 },
});
