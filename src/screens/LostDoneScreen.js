// 알림 등록 완료: 이미 올라온 비슷한 물건을 바로 보여 주고, 폰 알림을 켜게 해요.

import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { catLabel, colorLabel, josa } from '../catalog';
import { isVisible } from '../store';
import PushCard from '../components/PushCard';
import { Bottom, Btn, Header, Ionicons, ItemRow, Section } from '../components/ui';
import { C } from '../theme';

export default function LostDoneScreen({ category, color, anyColor, catEtc, colorEtc }) {
  const { data, nav } = useApp();
  const similar = data.items.filter((i) => isVisible(i) && i.category === category && (anyColor || i.color === color));
  const o = { category, color, catEtc, colorEtc };
  const what = anyColor ? catLabel(o) : `${colorLabel(o)} ${catLabel(o)}`;

  return (
    <View style={{ flex: 1 }}>
      <Header title="알림 받기" onBack={nav.back} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <View style={s.hero}>
          <View style={s.ico}>
            <Ionicons name="checkmark" size={30} color={C.brand} />
          </View>
          <Text style={s.t}>등록했어요</Text>
          <Text style={s.b}>{josa(what, '이', '가')} 들어오면 알려 드릴게요.</Text>
        </View>
        <PushCard />
        <Section title={similar.length ? `이미 올라온 비슷한 물건 ${similar.length}건` : '아직 비슷한 물건이 없어요'}>
          {similar.length ? (
            similar.map((it) => <ItemRow key={it.id} item={it} onPress={() => nav.push('item', { id: it.id })} />)
          ) : (
            <Text style={s.none}>들어오면 바로 알려 드릴게요.</Text>
          )}
        </Section>
      </ScrollView>
      <Bottom>
        <Btn kind="ghost" label="지도로 돌아가기" onPress={() => nav.tab('find')} />
      </Bottom>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 16, paddingBottom: 4 },
  ico: { width: 62, height: 62, borderRadius: 31, backgroundColor: C.brandWeak, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  t: { fontSize: 21, fontWeight: '800', color: C.ink },
  b: { fontSize: 15, color: C.ink2, marginTop: 6 },
  none: { fontSize: 14, color: C.muted, textAlign: 'center', paddingVertical: 12 },
});
