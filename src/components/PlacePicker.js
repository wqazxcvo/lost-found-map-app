// 등록 화면 안에 들어가는 "장소 고르기" 지도.
// 지도를 누르면 빨간 핀이 찍히고, 오른쪽 위 버튼을 누르면 지금 내 위치에 핀이 찍혀요.

import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { BOXES } from '../catalog';
import KakaoMap, { boxPins } from './KakaoMap';
import { Ionicons } from './ui';
import { C } from '../theme';

// value: { lat, lng } | null, onChange(위치|null)
// onLock(true/false): 지도를 만지는 동안 바깥 화면 스크롤을 멈추게 해요
export default function PlacePicker({ value, onChange, onLock, what = '주운 곳', height = 220 }) {
  const { nav } = useApp();
  // 처음 열 때 이미 고른 곳이 있으면 그곳을 가운데로
  const firstCenter = useMemo(() => value, []); // eslint-disable-line react-hooks/exhaustive-deps
  const data = useMemo(
    () => ({ pins: boxPins(BOXES, {}, null, false), fitKey: 'pick', center: firstCenter || undefined, interactive: true, pickable: true, pick: value }),
    [value, firstCenter],
  );

  return (
    <View>
      <View
        style={[s.map, { height }]}
        onTouchStart={() => onLock?.(true)}
        onTouchEnd={() => onLock?.(false)}
        onTouchCancel={() => onLock?.(false)}
      >
        <KakaoMap data={data} onPick={onChange} onLocate={onChange} locate style={{ flex: 1 }} />
      </View>
      <View style={s.bar}>
        <Ionicons name={value ? 'location' : 'hand-left-outline'} size={16} color={value ? C.danger : C.ink2} />
        <Text style={s.barText} numberOfLines={1}>
          {value ? `${what}에 핀을 찍었어요` : `지도를 눌러 ${what}에 핀을 찍어 주세요`}
        </Text>
        {value ? (
          <Pressable hitSlop={8} onPress={() => onChange(null)}>
            <Text style={s.link}>지우기</Text>
          </Pressable>
        ) : null}
        <Pressable hitSlop={8} onPress={() => nav.push('pickPlace', { initial: value, what, onPick: onChange })}>
          <Text style={s.link}>크게 보기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  map: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#eef0f4', borderWidth: 1, borderColor: C.line },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, paddingHorizontal: 2 },
  barText: { flex: 1, fontSize: 13.5, color: C.ink2, fontWeight: '600' },
  link: { fontSize: 13.5, color: C.brand, fontWeight: '700', marginLeft: 8 },
});
