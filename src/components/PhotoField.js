// 사진 칸: 누르면 "사진 찍기 / 앨범에서 고르기"를 물어보고, 고른 사진을 보여 줘요.
// edit을 켜면 고른 사진을 바로 넣지 않고 사진 편집 화면(자르기·모자이크)을 거쳐요.

import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { pickPhoto, pickRaw } from '../lib/photo';
import { Ionicons } from './ui';
import { C } from '../theme';

export default function PhotoField({ photo, onChange, label = '사진 찍기 · 고르기', edit = false }) {
  const { modal, toast, nav } = useApp();
  const [busy, setBusy] = useState(false);

  const take = async (how) => {
    setBusy(true);
    try {
      if (edit) {
        const a = await pickRaw(how);
        if (a) nav.push('photoEdit', { asset: a, onDone: onChange });
      } else {
        const p = await pickPhoto(how);
        if (p) onChange(p);
      }
    } catch (e) {
      toast(e.message || '사진을 불러오지 못했어요');
    } finally {
      setBusy(false);
    }
  };

  const ask = () =>
    modal({
      icon: 'camera-outline',
      title: '사진 올리기',
      vertical: true,
      actions: [{ label: '사진 찍기', primary: true, onPress: () => take('camera') }, { label: '앨범에서 고르기', onPress: () => take('library') }, { label: '취소' }],
    });

  // 사진이 있으면 칸을 사진 모양(가로세로 비율) 그대로 맞춰서 옆에 검은 여백이 안 생기게 해요
  const [boxW, setBoxW] = useState(0);
  const ratio = photo?.width && photo?.height ? photo.width / photo.height : null;
  let size = null;
  if (photo && ratio && boxW) {
    const h = Math.min(boxW / ratio, 420);
    size = { width: h * ratio, height: h, alignSelf: 'center' };
  }

  return (
    <View onLayout={(e) => setBoxW(e.nativeEvent.layout.width)}>
      <Pressable onPress={busy ? undefined : ask} style={[s.box, photo && s.has, size]} accessibilityRole="button" accessibilityLabel={label}>
        {busy ? (
          <ActivityIndicator color={C.brand} />
        ) : photo ? (
          <>
            <Image source={{ uri: photo.uri }} style={s.img} />
            <View style={s.change}>
              <Text style={s.changeText}>다시 고르기</Text>
            </View>
          </>
        ) : (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Ionicons name="camera-outline" size={30} color={C.brand} />
            <Text style={s.label}>{label}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    height: 180,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#c9bff3',
    backgroundColor: C.brandWeak,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  has: { borderStyle: 'solid', borderColor: C.line, backgroundColor: C.card },
  img: { width: '100%', height: '100%', resizeMode: 'cover' },
  label: { fontSize: 15, fontWeight: '700', color: C.brandInk },
  change: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  changeText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
