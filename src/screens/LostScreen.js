// 알림 받기 (분실 등록): 품목·색상이 같은 물건이 올라오면 알려 줘요.

import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { CATEGORIES, COLORS } from '../catalog';
import { pleaseChoose } from '../util';
import LoginCard from '../components/LoginCard';
import PlacePicker from '../components/PlacePicker';
import DayPicker from '../components/DayPicker';
import { Bottom, Btn, Field, Header, Input, Select, Note } from '../components/ui';
import { C } from '../theme';

// id 가 있으면 이미 등록한 물건을 고치는 화면이에요 (수정 · 삭제)
export default function LostScreen({ cat, catEtc = '', id }) {
  const { user, data, store, nav, toast, refresh, modal } = useApp();
  const editing = id ? data.myLost.find((l) => l.id === id) : null;
  const [f, setF] = useState(() =>
    editing
      ? {
          category: editing.category,
          catEtc: editing.catEtc || '',
          color: editing.anyColor && editing.color === 'etc' && !editing.colorEtc ? null : editing.color,
          colorEtc: editing.colorEtc || '',
          anyColor: !!editing.anyColor,
          pin: editing.lostLat != null ? { lat: editing.lostLat, lng: editing.lostLng } : null,
          place: editing.place || '',
          day: editing.lostOn || null,
          memo: editing.memo || '',
        }
      : { category: cat && cat !== '__none' ? cat : null, catEtc, color: null, colorEtc: '', anyColor: false, pin: null, place: '', day: null, memo: '' },
  );
  const [scrollOn, setScrollOn] = useState(true);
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
        catEtc: f.category === 'etc' ? f.catEtc.trim() : '',
        color: f.color || 'etc',
        colorEtc: f.color === 'etc' ? f.colorEtc.trim() : '',
        anyColor: f.anyColor || !f.color,
        place: f.place.trim(),
        lostLat: f.pin?.lat ?? null,
        lostLng: f.pin?.lng ?? null,
        lostOn: f.day,
        memo: f.memo.trim(),
      };
      if (id) {
        await store.updateLost(id, d);
        await refresh();
        toast('수정되었어요');
        nav.back();
        return;
      }
      await store.addLost(d);
      await refresh();
      nav.replace('lostDone', { category: d.category, color: d.color, anyColor: d.anyColor, catEtc: d.catEtc, colorEtc: d.colorEtc });
    } catch (e) {
      toast(e.message || '등록하지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const del = () =>
    modal({
      icon: 'trash-outline',
      iconColor: C.danger,
      iconBg: C.dangerWeak,
      title: '이 등록을 삭제할까요?',
      body: '삭제하면 이 물건에 대한 알림을 더 받지 않고, 되돌릴 수 없어요.',
      actions: [
        { label: '취소' },
        {
          label: '삭제',
          primary: true,
          onPress: async () => {
            try {
              await store.deleteLost(id);
              await refresh();
              toast('삭제했어요');
              nav.back();
            } catch (e) {
              toast(e.message || '삭제하지 못했어요');
            }
          },
        },
      ],
    });

  if (id && !editing)
    return (
      <View style={{ flex: 1 }}>
        <Header title="찾고 있는 물건" onBack={nav.back} />
        <View style={{ padding: 16 }}>
          <Note text="삭제되었거나 없는 등록이에요." />
        </View>
      </View>
    );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={id ? '찾고 있는 물건 고치기' : '분실물 등록'} onBack={nav.back} />
      <ScrollView scrollEnabled={scrollOn} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <Text style={s.sub}>품목과 색상이 같은 물건이 들어오면 바로 알려 드려요.</Text>
        <Field title="품목">
          <Select title="품목 고르기" placeholder="품목을 골라 주세요" options={CATEGORIES} value={f.category} onChange={(category) => set({ category })} />
          {f.category === 'etc' ? (
            <Input value={f.catEtc} onChangeText={(catEtc) => set({ catEtc })} maxLength={20} placeholder="어떤 물건인가요? 예: 우산, 안경" style={{ marginTop: 10 }} autoFocus />
          ) : null}
        </Field>
        <Field title="색상">
          <Select dot title="색상 고르기" placeholder="색상을 골라 주세요" options={COLORS} value={f.color} onChange={(color) => set({ color })} />
          {f.color === 'etc' ? (
            <Input
              value={f.colorEtc}
              onChangeText={(colorEtc) => set({ colorEtc })}
              maxLength={12}
              placeholder="어떤 색인가요? 예: 하늘색, 분홍"
              style={{ marginTop: 10 }}
              autoFocus
            />
          ) : null}
          <Pressable style={s.toggle} onPress={() => set({ anyColor: !f.anyColor })}>
            <View style={{ flex: 1 }}>
              <Text style={s.toggleT}>색이 달라도 알려 주세요</Text>
              <Text style={s.toggleS}>색이 애매하면 켜 두세요. 품목만 같아도 알려 드려요.</Text>
            </View>
            <Switch value={f.anyColor} onValueChange={(anyColor) => set({ anyColor })} trackColor={{ true: C.brand }} thumbColor="#fff" />
          </Pressable>
        </Field>
        <Field title="잃어버린 곳" optional>
          <PlacePicker what="잃어버린 곳" value={f.pin} onChange={(pin) => set({ pin })} onLock={(on) => setScrollOn(!on)} />
          <Input value={f.place} onChangeText={(place) => set({ place })} maxLength={40} placeholder="자세히 적어도 좋아요. 예: 오석관 2층 열람실" style={{ marginTop: 8 }} />
        </Field>
        <Field title="잃어버린 날" optional>
          <DayPicker value={f.day} onChange={(day) => set({ day })} allowEmpty />
        </Field>
        <Field title="특징 메모" optional>
          <Input value={f.memo} onChangeText={(memo) => set({ memo })} multiline maxLength={80} placeholder="나만 보이는 메모예요" />
        </Field>
        <Note text="분실 등록 내용은 다른 사람에게 보이지 않아요." />
      </ScrollView>
      <Bottom>
        {err ? <Text style={s.err}>{err}</Text> : null}
        {id ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn kind="danger" icon="trash-outline" label="삭제" onPress={del} style={{ paddingHorizontal: 18 }} />
            <Btn icon="checkmark" label="저장" onPress={submit} loading={busy} off={missing.length > 0} style={{ flex: 1 }} />
          </View>
        ) : (
          <Btn icon="notifications-outline" label="알림 받기" onPress={submit} loading={busy} off={missing.length > 0} />
        )}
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
