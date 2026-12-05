// 수령 확인 (주운 사람): 내가 올린 사진과 찾아간 분 사진을 비교하고 맞아요 / 아니에요

import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { catById, colorById, josa, placeText } from '../catalog';
import { timeAgo } from '../util';
import { Bottom, Btn, Empty, Header, Ionicons } from '../components/ui';
import { C, R } from '../theme';

export default function ReviewScreen({ id }) {
  const { store, nav, toast, refresh, modal } = useApp();
  const [c, setC] = useState(undefined);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => store.fetchClaim(id).then(setC).catch(() => setC(null)), [id, store]);
  useEffect(() => {
    load();
  }, [load]);

  const decide = async (approve) => {
    setBusy(true);
    try {
      await store.decideClaim(id, approve);
      await refresh();
      await load();
      toast(approve ? '수령 완료로 처리했어요. 고마워요!' : '요청을 거절했어요. 글은 그대로 남아 있어요.');
    } catch (e) {
      toast(e.message || '처리하지 못했어요');
    } finally {
      setBusy(false);
    }
  };

  const confirmNo = () =>
    modal({
      icon: 'close',
      iconColor: C.danger,
      iconBg: C.dangerWeak,
      title: '다른 물건인가요?',
      body: '거절하면 찾아간 분에게 알려 드리고, 글은 지도에 그대로 남아요.',
      actions: [{ label: '취소' }, { label: '거절하기', primary: true, onPress: () => decide(false) }],
    });

  const head = <Header title="수령 확인" onBack={nav.back} />;
  if (c === undefined)
    return (
      <View style={{ flex: 1 }}>
        {head}
        <ActivityIndicator style={{ marginTop: 60 }} color={C.brand} />
      </View>
    );
  if (!c)
    return (
      <View style={{ flex: 1 }}>
        {head}
        <View style={{ padding: 16 }}>
          <Empty title="요청을 찾을 수 없어요" />
        </View>
      </View>
    );

  const it = c.item;
  if (c.status !== 'pending') {
    return (
      <View style={{ flex: 1 }}>
        {head}
        <View style={s.done}>
          <View style={s.doneIco}>
            <Ionicons name={c.status === 'approved' ? 'checkmark' : 'close'} size={30} color={C.brand} />
          </View>
          <Text style={s.doneT}>{c.status === 'approved' ? '수령 완료로 처리했어요' : '요청을 거절했어요'}</Text>
          <Text style={s.doneS}>{c.status === 'approved' ? '주인을 찾아 줘서 고마워요!' : '글은 지도에 그대로 남아 있어요.'}</Text>
        </View>
        <Bottom>
          <Btn kind="ghost" label="돌아가기" onPress={nav.back} />
        </Bottom>
      </View>
    );
  }

  const label = it ? catById(it.category).label : '물건';
  return (
    <View style={{ flex: 1 }}>
      {head}
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <Text style={s.sub}>
          누군가 {josa(label, '을', '를')} 찾아갔다고 알려 왔어요. 내가 올린 물건과 같은가요?
        </Text>
        <View style={s.compare}>
          <View style={s.fig}>
            {it?.photoUrl ? (
              <Image source={{ uri: it.photoUrl }} style={s.cmp} />
            ) : (
              <View style={[s.cmp, { alignItems: 'center', justifyContent: 'center' }]}>
                <Ionicons name="lock-closed-outline" size={40} color={C.muted} />
              </View>
            )}
            <Text style={s.cap}>내가 올린 사진</Text>
          </View>
          <View style={s.fig}>
            {c.photoUrl ? <Image source={{ uri: c.photoUrl }} style={s.cmp} /> : <View style={[s.cmp, { backgroundColor: C.line }]} />}
            <Text style={s.cap}>찾아간 분 사진</Text>
          </View>
        </View>
        {it ? (
          <Text style={s.meta}>
            {label} · {colorById(it.color).label} · {placeText(it)}
            {'\n'}요청 {timeAgo(c.createdAt)}
          </Text>
        ) : null}
      </ScrollView>
      <Bottom>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn kind="ghost" label="아니에요" onPress={confirmNo} disabled={busy} style={{ flex: 1 }} />
          <Btn label="맞아요" onPress={() => decide(true)} loading={busy} style={{ flex: 1 }} />
        </View>
      </Bottom>
    </View>
  );
}

const s = StyleSheet.create({
  sub: { fontSize: 15, color: C.ink2, lineHeight: 22, marginTop: 4 },
  compare: { flexDirection: 'row', gap: 10, marginTop: 18 },
  fig: { flex: 1, alignItems: 'center', gap: 8 },
  cmp: { width: '100%', aspectRatio: 1, borderRadius: R, backgroundColor: '#ececf1' },
  cap: { fontSize: 13.5, color: C.ink2, fontWeight: '600' },
  meta: { fontSize: 14, color: C.muted, textAlign: 'center', marginTop: 16, lineHeight: 21 },
  done: { flex: 1, alignItems: 'center', padding: 32, paddingTop: 60 },
  doneIco: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.brandWeak, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  doneT: { fontSize: 20, fontWeight: '800', color: C.ink },
  doneS: { fontSize: 14.5, color: C.ink2, marginTop: 6 },
});
