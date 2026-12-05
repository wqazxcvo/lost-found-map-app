// 주운 곳 고르기: 지도를 눌러 빨간 점을 찍어요.

import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { BOXES } from '../catalog';
import KakaoMap, { boxPins } from '../components/KakaoMap';
import { Bottom, Btn, Header, Ionicons } from '../components/ui';
import { C } from '../theme';

export default function PickPlaceScreen({ initial, onPick }) {
  const { nav } = useApp();
  const [pick, setPick] = useState(initial || null);
  const data = useMemo(() => ({ pins: boxPins(BOXES, {}, null, false), fitKey: 'pick', interactive: true, pickable: true, pick }), [pick]);

  return (
    <View style={{ flex: 1 }}>
      <Header title="주운 곳 고르기" onBack={nav.back} />
      <View style={s.tip}>
        <Ionicons name="hand-left-outline" size={18} color={C.brandInk} />
        <Text style={s.tipText}>지도에서 물건을 주운 곳을 눌러 주세요.</Text>
      </View>
      <KakaoMap data={data} onPick={setPick} style={{ flex: 1 }} />
      <Bottom>
        <Btn
          label={pick ? '이 위치로 할게요' : '지도를 눌러 위치를 골라 주세요'}
          off={!pick}
          onPress={() => {
            if (!pick) return;
            onPick?.(pick);
            nav.back();
          }}
        />
      </Bottom>
    </View>
  );
}

const s = StyleSheet.create({
  tip: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginBottom: 10, padding: 12, borderRadius: 12, backgroundColor: C.brandWeak },
  tipText: { fontSize: 14, color: C.brandInk, fontWeight: '600' },
});
