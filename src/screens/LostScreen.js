// 알림 받기 (분실 등록): 품목·색상이 같은 물건이 올라오면 알려 줘요.

import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { CATEGORIES, COLORS } from '../catalog';
import { today } from '../store';
import { DAY_CHOICES, pleaseChoose } from '../util';
import LoginCard from '../components/LoginCard';
import { Bottom, Btn, Chip, Field, Header, Input, Note, Wrap } from '../components/ui';
import { C } from '../theme';

export default function LostScreen({ cat }) {
  const { user, store, nav, toast, refresh } = useApp();
  const [f, setF] = useState({ category: cat && cat !== '__none' ? cat : null, color: null, anyColor: false, place: '', day: null, memo: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p) => {
    setF((x) => ({ ...x, ...p }));
    setErr('');
  };

  if (!user)
    return (
      <View style={{ flex: 1 }}>
        <Header title="분실물 등록" onBack={nav.back} />
        <View style={{ padding: 16 }}>
          <LoginCard title="알림을 받으려면 로그인해 주세요" sub={'학교 이메일로 한 번만 확인하면,\n비슷한 물건이 들어올 때 바로 알려 드려요.'} />
        </View>
      </View>
    );

  const missing = [!f.category && '품목', !f.color && !f.anyColor && '색상'].filter(Boolean);

  const submit = async () => {
    if (missing.length) return setErr(pleaseChoose(missing));
    setBusy(true);
    try {
      const d = {
        category: f.category,
        color: f.color || 'etc',
        anyColor: f.anyColor || !f.color,
        place: f.place.trim(),
        lostOn: f.day === null ? null : today(f.day),
        memo: f.memo.trim(),
      };
      await store.addLost(d);
      await refresh();
      nav.replace('lostDone', { category: d.category, color: d.color, anyColor: d.anyColor });
    } catch (e) {
      toast(e.message || '등록하지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="분실물 등록" onBack={nav.back} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <Text style={s.sub}>품목과 색상이 같은 물건이 들어오면 바로 알려 드려요.</Text>
        <Field title="품목">
          <Wrap>
            {CATEGORIES.map((c) => (
              <Chip key={c.id} label={c.label} on={f.category === c.id} onPress={() => set({ category: c.id })} />
            ))}
          </Wrap>
        </Field>
        <Field title="색상">
          <Wrap>
            {COLORS.map((c) => (
              <Chip key={c.id} label={c.label} dot={c.id} on={f.color === c.id} onPress={() => set({ color: c.id })} />
            ))}
          </Wrap>
          <Pressable style={s.toggle} onPress={() => set({ anyColor: !f.anyColor })}>
            <View style={{ flex: 1 }}>
              <Text style={s.toggleT}>색이 달라도 알려 주세요</Text>
              <Text style={s.toggleS}>색이 애매하면 켜 두세요. 품목만 같아도 알려 드려요.</Text>
            </View>
            <Switch value={f.anyColor} onValueChange={(anyColor) => set({ anyColor })} trackColor={{ true: C.brand }} thumbColor="#fff" />
          </Pressable>
        </Field>
        <Field title="잃어버린 곳" optional>
          <Input value={f.place} onChangeText={(place) => set({ place })} maxLength={40} placeholder="예: 오석관 2층 열람실" />
        </Field>
        <Field title="잃어버린 날" optional>
          <Wrap>
            {DAY_CHOICES.map((d) => (
              <Chip key={d.id} label={d.label} on={f.day === d.id} onPress={() => set({ day: f.day === d.id ? null : d.id })} />
            ))}
          </Wrap>
        </Field>
        <Field title="특징 메모" optional>
          <Input value={f.memo} onChangeText={(memo) => set({ memo })} multiline maxLength={80} placeholder="나만 보이는 메모예요" />
        </Field>
        <Note text="분실 등록 내용은 다른 사람에게 보이지 않아요." />
      </ScrollView>
      <Bottom>
        {err ? <Text style={s.err}>{err}</Text> : null}
        <Btn icon="notifications-outline" label="알림 받기" onPress={submit} loading={busy} off={missing.length > 0} />
      </Bottom>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  sub: { fontSize: 14.5, color: C.ink2, marginTop: 4 },
  err: { color: C.danger, fontSize: 14, fontWeight: '600', marginBottom: 8, textAlign: 'center' },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 12, marginTop: 10 },
  toggleT: { fontSize: 15, fontWeight: '700', color: C.ink },
  toggleS: { fontSize: 12.5, color: C.muted, marginTop: 2 },
});
