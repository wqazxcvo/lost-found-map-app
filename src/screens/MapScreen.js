// 지도 크게 보기: 보관함을 누르면 그 보관함에 있는 물건이 아래에 떠요.

import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { boxById, catById } from '../catalog';
import { filterItems, inBox, mapPins } from '../lib/filter';
import { useInsets } from '../lib/insets';
import KakaoMap from '../components/KakaoMap';
import { Header, IconBtn, Ionicons, ItemRow } from '../components/ui';
import { C, shadow } from '../theme';

export default function MapScreen({ cat, days, keep = 'all' }) {
  const { data, nav } = useApp();
  const insets = useInsets();
  const [box, setBox] = useState(null);

  const filtered = useMemo(() => filterItems(data.items, { cat, days, keep }), [data.items, cat, days, keep]);
  const mapData = useMemo(() => ({ pins: mapPins(filtered, box), fitKey: 'big', interactive: true }), [filtered, box]);
  const here = box ? inBox(filtered, box) : [];
  const b = box && boxById(box);

  const onPin = (id) => {
    if (id.startsWith('item:')) return nav.push('item', { id: id.slice(5) });
    const picked = id.slice(4);
    setBox((cur) => (cur === picked ? null : picked));
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title={cat ? `분실물 지도 · ${catById(cat).label}` : '분실물 지도'} onBack={nav.back} />
      {/* 지도가 아래 버튼 바(뒤로·홈) 뒤로 숨지 않게 그 높이만큼 띄워요 */}
      <View style={{ flex: 1, paddingBottom: insets.bottom, backgroundColor: '#fff' }}>
        <KakaoMap data={mapData} onTap={onPin} locate locateStyle={{ right: 12, bottom: 16 }} style={{ flex: 1 }} />

        {!b ? (
          <View style={[s.hint, { top: 12 }]} pointerEvents="none">
            <Ionicons name="hand-left-outline" size={16} color={C.ink2} />
            <Text style={s.hintText}>보관함을 누르면 그 안의 물건을 보여 드려요</Text>
          </View>
        ) : (
          <View style={[s.panel, { bottom: insets.bottom, paddingBottom: 12 }]}>
            <View style={s.panelHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.panelTitle}>
                  {b.short} 보관함 <Text style={{ color: C.brand }}>{here.length}건</Text>
                </Text>
                <Text style={s.panelSub}>
                  {b.floor} {b.spot} · 운영 시간 {b.hours}
                </Text>
              </View>
              <IconBtn icon="close" label="닫기" onPress={() => setBox(null)} />
            </View>
            <ScrollView style={{ maxHeight: 300 }}>
              {here.length ? (
                here.map((it) => <ItemRow key={it.id} item={it} onPress={() => nav.push('item', { id: it.id })} />)
              ) : (
                <Text style={s.none}>이 보관함에는 아직 등록된 물건이 없어요.</Text>
              )}
            </ScrollView>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hint: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 38, borderRadius: 19, backgroundColor: '#fff', ...shadow },
  hintText: { fontSize: 13.5, color: C.ink2, fontWeight: '600' },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 14, ...shadow },
  panelHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  panelTitle: { fontSize: 17, fontWeight: '800', color: C.ink },
  panelSub: { fontSize: 13, color: C.muted, marginTop: 2 },
  none: { fontSize: 14, color: C.ink2, textAlign: 'center', paddingVertical: 18 },
});
