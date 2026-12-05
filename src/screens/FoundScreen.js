// 주웠어요 (습득물 등록): 사진 → 품목 → 색상 → 언제·어디서 → 어디에 두었는지

import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../AppContext';
import { BOXES, CATEGORIES, COLORS, catLabel, colorLabel, isPrivate, placeText } from '../catalog';
import { today } from '../store';
import { pleaseChoose } from '../util';
import PhotoField from '../components/PhotoField';
import LoginCard from '../components/LoginCard';
import PlacePicker from '../components/PlacePicker';
import DayPicker from '../components/DayPicker';
import { Bottom, Btn, Chip, Field, Header, Input, Ionicons, Note, Wrap } from '../components/ui';
import { C } from '../theme';

const blank = () => ({ photo: null, category: null, catEtc: '', color: null, colorEtc: '', day: today(0), place: null, placeLabel: '', keeping: 'box', boxId: null, handover: '', memo: '' });

export default function FoundScreen() {
  const { user, store, nav, modal, toast, refresh } = useApp();
  const [f, setF] = useState(blank);
  const [scrollOn, setScrollOn] = useState(true);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch) => {
    setF((x) => ({ ...x, ...patch }));
    setErr('');
  };

  useEffect(() => {
    AsyncStorage.getItem('lf-last-box').then((b) => b && setF((x) => ({ ...x, boxId: x.boxId || b })));
  }, []);

  const priv = isPrivate(f.category);

  const missing = () => {
    const m = [];
    if (!priv && !f.photo) m.push('사진');
    if (!f.category) m.push('품목');
    if (!f.color) m.push('색상');
    if (f.keeping === 'box' && !f.boxId) m.push('보관함');
    return m;
  };

  const submit = async () => {
    const m = missing();
    if (m.length) return setErr(pleaseChoose(m));
    if (f.keeping === 'self' && !f.handover.trim()) return setErr('어떻게 전해 줄지 적어 주세요.');
    setBusy(true);
    try {
      const d = {
        category: f.category,
        catEtc: f.category === 'etc' ? f.catEtc.trim() : '',
        color: f.color,
        colorEtc: f.color === 'etc' ? f.colorEtc.trim() : '',
        keeping: f.keeping,
        boxId: f.keeping === 'box' ? f.boxId : null,
        handover: f.keeping === 'self' ? f.handover.trim() : '',
        memo: priv ? '' : f.memo.trim(),
        foundOn: f.day || today(0),
        foundLat: f.place?.lat ?? null,
        foundLng: f.place?.lng ?? null,
        foundLabel: f.placeLabel.trim(),
      };
      await store.addItem(d, priv ? null : f.photo);
      if (d.boxId) AsyncStorage.setItem('lf-last-box', d.boxId);
      await refresh();
      setF({ ...blank(), boxId: d.boxId || f.boxId });
      modal({
        icon: 'checkmark',
        title: '등록 완료!',
        body: `주워 주셔서 고마워요. 이 물건을 찾는 분에게 바로 알려 드릴게요.\n\n${catLabel(d)} (${colorLabel(d)}) · ${placeText(d)}`,
        actions: [{ label: '확인', primary: true, onPress: () => nav.tab('find') }],
      });
    } catch (e) {
      console.warn(e);
      toast(e.message?.includes('로그인') ? e.message : '등록하지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <View style={{ flex: 1 }}>
        <Header title="습득물 등록" onBack={nav.back} />
        <View style={{ padding: 16 }}>
          <LoginCard title="한동대 학생만 등록할 수 있어요" sub={'장난 글을 막기 위해 학교 이메일로 한 번만 확인해요.\n물건 검색은 로그인 없이 할 수 있어요.'} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="습득물 등록" onBack={nav.back} />
      <ScrollView scrollEnabled={scrollOn} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 24 }}>
        <Text style={s.sub}>보관함에 맡긴 뒤 30초면 끝나요.</Text>

        {!priv ? (
          <Field title="사진">
            <PhotoField photo={f.photo} onChange={(photo) => set({ photo })} />
            <Text style={s.hint}>
              {f.category === 'wallet' ? '신분증·카드 번호가 보이지 않게 찍어 주세요.' : '이름·학번·얼굴이 사진에 나오지 않게 찍어 주세요.'}
            </Text>
          </Field>
        ) : (
          <Note text="개인정보 보호를 위해 이 품목은 사진과 메모를 받지 않아요." />
        )}

        <Field title="품목">
          <Wrap>
            {CATEGORIES.map((c) => (
              <Chip key={c.id} label={c.label} on={f.category === c.id} onPress={() => set({ category: c.id })} />
            ))}
          </Wrap>
          {f.category === 'etc' ? (
            <Input value={f.catEtc} onChangeText={(catEtc) => set({ catEtc })} maxLength={20} placeholder="어떤 물건인가요? 예: 우산, 안경" style={{ marginTop: 10 }} autoFocus />
          ) : null}
        </Field>

        <Field title="색상">
          <Wrap>
            {COLORS.map((c) => (
              <Chip key={c.id} label={c.label} dot={c.id} on={f.color === c.id} onPress={() => set({ color: c.id })} />
            ))}
          </Wrap>
          {f.color === 'etc' ? (
            <Input value={f.colorEtc} onChangeText={(colorEtc) => set({ colorEtc })} maxLength={12} placeholder="어떤 색인가요? 예: 하늘색, 분홍" style={{ marginTop: 10 }} autoFocus />
          ) : null}
        </Field>

        <Field title="언제 주웠나요">
          <DayPicker value={f.day} onChange={(day) => set({ day })} />
        </Field>

        <Field title="어디서 주웠나요" optional>
          <PlacePicker what="주운 곳" value={f.place} onChange={(place) => set({ place })} onLock={(on) => setScrollOn(!on)} />
          <Input value={f.placeLabel} onChangeText={(placeLabel) => set({ placeLabel })} maxLength={40} placeholder="예: 오석관 2층 열람실 창가" style={{ marginTop: 8 }} />
        </Field>

        <Field title="지금 물건은 어디 있나요">
          <View style={s.seg}>
            {[
              { id: 'box', label: '보관함에 맡겼어요' },
              { id: 'self', label: '제가 가지고 있어요' },
            ].map((o) => (
              <Pressable key={o.id} onPress={() => set({ keeping: o.id })} style={[s.segBtn, f.keeping === o.id && s.segOn]}>
                <Text style={[s.segText, f.keeping === o.id && s.segTextOn]}>{o.label}</Text>
              </Pressable>
            ))}
          </View>
          {f.keeping === 'box' ? (
            <View style={{ gap: 8, marginTop: 10 }}>
              {BOXES.map((b) => {
                const on = f.boxId === b.id;
                return (
                  <Pressable key={b.id} onPress={() => set({ boxId: b.id })} style={[s.box, on && s.boxOn]}>
                    <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? C.brand : C.muted} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.boxName}>{b.short}</Text>
                      <Text style={s.boxSub}>{b.name}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <>
              <Input
                value={f.handover}
                onChangeText={(handover) => set({ handover })}
                multiline
                maxLength={100}
                placeholder="어떻게 전해 줄지 적어 주세요. 예: 평일 오후 5시 이후 현동홀 1층에서 전달"
                style={{ marginTop: 10 }}
              />
              <Note kind="warn" icon="information-circle-outline" text="가능하면 보관함에 맡겨 주세요. 직접 전달할 땐 사람이 많은 곳에서 만나요." />
            </>
          )}
        </Field>

        {!priv ? (
          <Field title="특징 메모" optional>
            <Input value={f.memo} onChangeText={(memo) => set({ memo })} multiline maxLength={80} placeholder="예: 카드 2장 들어 있음, 스티커 붙어 있음" />
          </Field>
        ) : null}
      </ScrollView>
      <Bottom style={{ paddingBottom: 12 }}>
        {err ? <Text style={s.err}>{err}</Text> : null}
        <Btn label="등록하기" onPress={submit} loading={busy} off={missing().length > 0} />
      </Bottom>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  h1: { fontSize: 22, fontWeight: '800', color: C.ink },
  sub: { fontSize: 14, color: C.muted, marginTop: 4 },
  hint: { fontSize: 13, color: C.ink2, marginTop: 8 },
  err: { color: C.danger, fontSize: 14, fontWeight: '600', marginBottom: 8, textAlign: 'center' },
  placeBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, height: 50 },
  placeText: { flex: 1, fontSize: 15, color: C.brandInk, fontWeight: '600' },
  seg: { flexDirection: 'row', backgroundColor: '#ebebf1', borderRadius: 12, padding: 4 },
  segBtn: { flex: 1, height: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, elevation: 1 },
  segText: { fontSize: 14.5, color: C.ink2, fontWeight: '600' },
  segTextOn: { color: C.ink, fontWeight: '800' },
  box: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1.5, borderColor: C.line, padding: 13 },
  boxOn: { borderColor: C.brand, backgroundColor: '#faf8ff' },
  boxName: { fontSize: 15.5, fontWeight: '700', color: C.ink },
  boxSub: { fontSize: 13, color: C.muted, marginTop: 1 },
});
