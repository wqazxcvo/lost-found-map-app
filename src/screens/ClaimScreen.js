// 찾아갔어요: 찾아간 물건을 손에 들고 찍은 사진을 보내면, 올린 분이 확인해요.

import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { catById, isPrivate, josa } from '../catalog';
import PhotoField from '../components/PhotoField';
import { Bottom, Btn, Empty, Field, Header, Note } from '../components/ui';
import { C } from '../theme';

export default function ClaimScreen({ id }) {
  const { store, nav, modal, toast, refresh } = useApp();
  const [it, setIt] = useState(undefined);
  const [photo, setPhoto] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    store.fetchItem(id).then(setIt).catch(() => setIt(null));
  }, [id, store]);

  if (!it)
    return (
      <View style={{ flex: 1 }}>
        <Header title="찾아갔어요" onBack={nav.back} />
        {it === null ? (
          <View style={{ padding: 16 }}>
            <Empty title="물건을 찾을 수 없어요" />
          </View>
        ) : null}
      </View>
    );

  const label = catById(it.category).label;

  const send = async () => {
    if (!photo) return setErr('찾아간 물건 사진을 올려 주세요.');
    setBusy(true);
    try {
      await store.createClaim(it, photo);
      await refresh();
      modal({
        icon: 'paper-plane-outline',
        title: '확인 요청을 보냈어요',
        body: '글을 올린 분이 사진을 확인하면 수령 완료돼요.\n7일 동안 답이 없으면 자동으로 완료돼요.',
        actions: [{ label: '확인', primary: true, onPress: () => nav.back() }],
      });
    } catch (e) {
      toast(e.message || '보내지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="찾아갔어요" onBack={nav.back} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <Text style={s.sub}>찾아간 {josa(label, '을', '를')} 손에 들고 사진을 찍어 주세요. 글을 올린 분이 확인하면 완료돼요.</Text>
        <Field title="찾아간 물건 사진">
          <PhotoField
            photo={photo}
            onChange={(p) => {
              setPhoto(p);
              setErr('');
            }}
          />
        </Field>
        <Note
          icon="eye-off-outline"
          text={
            isPrivate(it.category)
              ? '이 사진은 글을 올린 분에게만 보여요. 이름·번호는 손가락으로 가려 주세요.'
              : '이 사진은 글을 올린 분에게만 보여요.'
          }
        />
      </ScrollView>
      <Bottom>
        {err ? <Text style={s.err}>{err}</Text> : null}
        <Btn label="확인 요청 보내기" onPress={send} loading={busy} off={!photo} />
      </Bottom>
    </View>
  );
}

const s = StyleSheet.create({
  sub: { fontSize: 14.5, color: C.ink2, lineHeight: 21, marginTop: 4 },
  err: { color: C.danger, fontSize: 14, fontWeight: '600', marginBottom: 8, textAlign: 'center' },
});
