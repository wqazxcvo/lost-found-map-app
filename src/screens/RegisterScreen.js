// 등록하기 탭: "잃어버렸어요"(분실물)와 "주웠어요"(습득물) 중 하나를 골라요.
// 두 기능을 한 메뉴 안에 넣어서, 첫 화면은 찾는 사람 중심으로 두면서도 주운 사람이 쉽게 등록할 수 있게 했어요.

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { useInsets } from '../lib/insets';
import { Ionicons } from '../components/ui';
import { C } from '../theme';

export default function RegisterScreen() {
  const { nav } = useApp();
  const insets = useInsets();

  return (
    <View style={{ flex: 1, paddingTop: insets.top + 8, paddingHorizontal: 16 }}>
      <Text style={s.h1}>등록하기</Text>
      <Text style={s.sub}>어떤 상황인가요?</Text>

      <View style={s.row}>
        <Choice
          color={C.brand}
          ink={C.brandInk}
          bg={C.brandWeak}
          icon="search"
          title="잃어버렸어요"
          sub="분실물 등록하기"
          desc={'비슷한 물건이 들어오면\n바로 알려 드려요'}
          onPress={() => nav.push('lost', {})}
        />
        <Choice
          color={C.green}
          ink={C.green}
          bg={C.greenWeak}
          icon="hand-left-outline"
          title="주웠어요"
          sub="습득물 등록하기"
          desc={'보관함에 맡기고\n사진만 올려 주세요'}
          onPress={() => nav.push('found', {})}
        />
      </View>
    </View>
  );
}

function Choice({ color, ink, bg, icon, title, sub, desc, onPress }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.card, { backgroundColor: bg }, pressed && { opacity: 0.8 }]}>
      <Ionicons name={icon} size={30} color={color} />
      <Text style={s.cardTitle}>{title}</Text>
      <Text style={[s.cardSub, { color: ink }]}>{sub}</Text>
      <Text style={s.cardDesc}>{desc}</Text>
      <View style={[s.go, { backgroundColor: color }]}>
        <Ionicons name="arrow-forward" size={18} color="#fff" />
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  h1: { fontSize: 22, fontWeight: '800', color: C.ink },
  sub: { fontSize: 14, color: C.muted, marginTop: 4 },
  row: { flexDirection: 'row', gap: 10, marginTop: 22 },
  card: { flex: 1, borderRadius: 20, padding: 18, minHeight: 230 },
  cardTitle: { fontSize: 19, fontWeight: '800', color: C.ink, marginTop: 18 },
  cardSub: { fontSize: 14, fontWeight: '600', marginTop: 6 },
  cardDesc: { fontSize: 13, color: C.ink2, marginTop: 12, lineHeight: 19 },
  go: { position: 'absolute', right: 14, bottom: 14, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
