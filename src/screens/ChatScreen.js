// 개인 메시지: 물건 글 하나에 대한 1:1 대화
// 서로에게는 "주운 분" / "찾는 분"으로만 보여요. 물건을 찾아가면 기록만 남고 새 메시지는 못 보내요.

import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp } from '../AppContext';
import { catLabel, colorLabel, placeShort } from '../catalog';
import { isDone } from '../store/common';
import { pickPhoto } from '../lib/photo';
import { useInsets } from '../lib/insets';
import { confirmLeave, otherName } from '../components/ConvRow';
import { Empty, Header, IconBtn, Ionicons, Tag, Thumb } from '../components/ui';
import { C } from '../theme';

const hhmm = (t) => {
  const d = new Date(t);
  const h = d.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const dayKey = (t) => new Date(t).toDateString();
const dayText = (t) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

export default function ChatScreen({ id }) {
  const { store, user, nav, modal, toast, refresh, top } = useApp();
  const insets = useInsets();
  const [conv, setConv] = useState(undefined);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState(null);
  const [sending, setSending] = useState(false);
  const [viewer, setViewer] = useState(null);
  const shown = top?.name === 'chat' && top?.params?.id === id; // 지금 이 대화가 화면 맨 위에 있는지

  const load = useCallback(async () => {
    try {
      const [c, m] = await Promise.all([store.fetchConversation(id), store.fetchMessages(id)]);
      setConv(c);
      setMsgs(m);
    } catch (e) {
      setConv((c) => (c === undefined ? null : c));
      toast(e.message || '대화를 불러오지 못했어요');
    }
  }, [id, store, toast]);

  // 처음 열 때 + 새 메시지가 올 때마다 다시 불러와요
  useEffect(() => {
    load();
    return store.subscribeConversation(id, load);
  }, [id, store, load]);

  // 보고 있는 동안 온 메시지는 읽음으로
  const lastId = msgs.length ? msgs[msgs.length - 1].id : null;
  useEffect(() => {
    if (!shown || !conv) return;
    store
      .readConversation(id)
      .then(refresh)
      .catch(() => {});
  }, [shown, lastId, conv?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!conv)
    return (
      <View style={{ flex: 1 }}>
        <Header title="메시지" onBack={nav.back} />
        {conv === null ? (
          <View style={{ padding: 16 }}>
            <Empty icon="chatbubbles-outline" title="대화를 찾을 수 없어요" sub="물건 글이 삭제되었을 수 있어요." />
          </View>
        ) : null}
      </View>
    );

  const it = conv.item;
  const closed = !it || isDone(it);
  const locked = closed || conv.blocked || conv.otherLeft;

  const send = async () => {
    const body = text.trim();
    if ((!body && !photo) || sending) return;
    setSending(true);
    try {
      await store.sendMessage(id, body, photo);
      setText('');
      setPhoto(null);
      await load();
      refresh();
    } catch (e) {
      toast(e.message || '보내지 못했어요. 인터넷 연결을 확인해 주세요.');
      load();
    } finally {
      setSending(false);
    }
  };

  const attach = () =>
    modal({
      icon: 'image-outline',
      title: '사진 보내기',
      body: '물건의 특징이 보이게 찍어 주세요. 얼굴·학번은 나오지 않게 해 주세요.',
      vertical: true,
      actions: [
        { label: '사진 찍기', primary: true, onPress: () => pick('camera') },
        { label: '앨범에서 고르기', onPress: () => pick('library') },
        { label: '취소', danger: true },
      ],
    });
  const pick = async (how) => {
    try {
      const p = await pickPhoto(how);
      if (p) setPhoto(p);
    } catch (e) {
      toast(e.message || '사진을 가져오지 못했어요');
    }
  };

  const block = (reason) => async () => {
    try {
      await store.blockConversation(id, reason);
      toast(reason ? '신고하고 차단했어요' : '차단했어요');
      await load();
      refresh();
    } catch (e) {
      toast(e.message || '처리하지 못했어요');
    }
  };
  const leave = () =>
    confirmLeave(modal, async () => {
      try {
        await store.leaveConversation(id);
        toast('대화에서 나갔어요');
        await refresh();
        nav.back();
      } catch (e) {
        toast(e.message || '나가지 못했어요');
      }
    });
  const menu = () =>
    modal({
      icon: 'shield-outline',
      title: '이 대화를 어떻게 할까요?',
      body: '차단하면 두 사람 모두 더 이상 메시지를 보낼 수 없어요. 대화 기록은 남아요.',
      vertical: true,
      actions: [
        { label: '불쾌한 메시지 신고하고 차단', onPress: block('불쾌한 메시지') },
        { label: '개인정보를 요구해요 · 신고하고 차단', onPress: block('개인정보 요구') },
        { label: '그냥 차단만 하기', onPress: block(null) },
        { label: '대화 나가기', onPress: () => setTimeout(leave, 250) },
        { label: '취소', danger: true },
      ],
    });

  // 아래에서 위로 쌓이는 목록 (새 메시지가 맨 아래)
  const rows = [...msgs].reverse();

  const renderMsg = ({ item: m, index }) => {
    const mine = m.sender === user?.id;
    const older = rows[index + 1]; // 바로 위(더 예전) 메시지
    const newDay = !older || dayKey(older.createdAt) !== dayKey(m.createdAt);
    return (
      <View>
        {newDay ? <Text style={s.day}>{dayText(m.createdAt)}</Text> : null}
        <View style={[s.line, mine ? s.lineMine : null]}>
          {mine ? <Text style={s.time}>{hhmm(m.createdAt)}</Text> : null}
          <View style={[s.bubble, mine ? s.bubbleMine : s.bubbleOther, m.photoUrl && !m.body && s.bubblePhoto]}>
            {m.photoUrl ? (
              <Pressable onPress={() => setViewer(m.photoUrl)}>
                <Image source={{ uri: m.photoUrl }} style={s.photo} />
              </Pressable>
            ) : m.photoPath ? (
              <View style={[s.photo, s.photoMissing]}>
                <Ionicons name="image-outline" size={28} color={C.muted} />
              </View>
            ) : null}
            {m.body ? <Text style={[s.body, mine && { color: '#fff' }, m.photoUrl && { marginTop: 6 }]}>{m.body}</Text> : null}
          </View>
          {!mine ? <Text style={s.time}>{hhmm(m.createdAt)}</Text> : null}
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Header title={otherName(conv)} onBack={nav.back} right={<IconBtn icon="ellipsis-vertical" label="신고·차단" color={C.ink2} onPress={menu} />} />

      {/* 어떤 물건 이야기인지 */}
      <Pressable style={s.item} onPress={() => it && nav.push('item', { id: it.id })}>
        <Thumb item={it} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={s.itemT} numberOfLines={1}>
            {it ? `${catLabel(it)} · ${colorLabel(it)}` : '삭제된 물건'}
          </Text>
          {it ? <Text style={s.itemS}>{placeShort(it)}</Text> : null}
        </View>
        {it ? closed ? <Tag text="찾아감" /> : <Tag text="보관 중" kind="brand" /> : null}
        {it ? <Ionicons name="chevron-forward" size={18} color={C.muted} /> : null}
      </Pressable>

      <FlatList
        inverted
        data={rows}
        keyExtractor={(m) => m.id}
        renderItem={renderMsg}
        contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12 }}
        keyboardShouldPersistTaps="handled"
        ListFooterComponent={
          <View style={s.safety}>
            <Ionicons name="shield-checkmark-outline" size={16} color={C.brandInk} />
            <Text style={s.safetyT}>
              상대에게 나는 "{conv.role === 'finder' ? '주운 분' : '찾는 분'}"으로만 보여요. 학번·전화번호 같은 개인정보는 보내지 말고, 직접 만날 때는 사람이 많은 곳에서 만나요.
            </Text>
          </View>
        }
      />

      {locked ? (
        <View style={[s.locked, { paddingBottom: Math.max(insets.bottom, 10) + 6 }]}>
          <Ionicons name={conv.blocked ? 'ban-outline' : conv.otherLeft ? 'exit-outline' : 'checkmark-circle-outline'} size={18} color={C.muted} />
          <Text style={s.lockedT}>
            {conv.otherLeft && !conv.blocked
              ? '상대가 대화를 나갔어요. 기록만 볼 수 있어요.'
              : conv.blocked
                ? conv.blockedByMe
                  ? '내가 차단한 대화예요. 기록만 볼 수 있어요.'
                  : '상대가 대화를 끝냈어요. 기록만 볼 수 있어요.'
                : '물건을 찾아가서 대화가 끝났어요. 기록은 남아 있어요.'}
          </Text>
        </View>
      ) : (
        <View style={[s.composer, { paddingBottom: Math.max(insets.bottom, 8) + 4 }]}>
          {photo ? (
            <View style={s.pending}>
              <Image source={{ uri: photo.uri }} style={s.pendingImg} />
              <Text style={s.pendingT}>사진 1장을 함께 보내요</Text>
              <IconBtn icon="close" size={18} color={C.muted} label="사진 빼기" onPress={() => setPhoto(null)} />
            </View>
          ) : null}
          <View style={s.inputRow}>
            <IconBtn icon="camera-outline" label="사진 보내기" color={C.ink2} onPress={attach} />
            <TextInput value={text} onChangeText={setText} placeholder="메시지를 적어 주세요" placeholderTextColor={C.muted} multiline maxLength={1000} style={s.input} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="보내기"
              onPress={send}
              disabled={sending || (!text.trim() && !photo)}
              style={[s.send, (sending || (!text.trim() && !photo)) && { opacity: 0.4 }]}
            >
              <Ionicons name="arrow-up" size={20} color="#fff" />
            </Pressable>
          </View>
        </View>
      )}

      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)} statusBarTranslucent>
        <Pressable style={s.viewer} onPress={() => setViewer(null)}>
          {viewer ? <Image source={{ uri: viewer }} style={{ width: '100%', height: '80%' }} resizeMode="contain" /> : null}
          <Text style={s.viewerT}>누르면 닫혀요</Text>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, padding: 8, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  itemT: { fontSize: 15, fontWeight: '700', color: C.ink },
  itemS: { fontSize: 13, color: C.ink2, marginTop: 1 },
  safety: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: C.brandWeak, borderRadius: 12, padding: 11, marginBottom: 14 },
  safetyT: { flex: 1, fontSize: 13, lineHeight: 19, color: C.brandInk },
  day: { alignSelf: 'center', fontSize: 12, color: C.muted, marginVertical: 10 },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginVertical: 3, justifyContent: 'flex-start' },
  lineMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '76%', borderRadius: 18, paddingHorizontal: 13, paddingVertical: 9 },
  bubbleMine: { backgroundColor: C.brand, borderBottomRightRadius: 6 },
  bubbleOther: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderBottomLeftRadius: 6 },
  bubblePhoto: { padding: 4 },
  body: { fontSize: 15.5, lineHeight: 21, color: C.ink },
  time: { fontSize: 11, color: C.muted, marginBottom: 2 },
  photo: { width: 200, height: 200, borderRadius: 14, backgroundColor: C.line },
  photoMissing: { alignItems: 'center', justifyContent: 'center' },
  locked: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: C.line,
    backgroundColor: C.bg,
  },
  lockedT: { fontSize: 13.5, color: C.ink2, flexShrink: 1 },
  composer: { borderTopWidth: 1, borderTopColor: C.line, backgroundColor: '#fff', paddingTop: 6, paddingHorizontal: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  input: { flex: 1, minHeight: 40, maxHeight: 120, borderRadius: 20, backgroundColor: C.bg, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 9, fontSize: 15.5, color: C.ink },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center', marginRight: 2 },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingBottom: 6 },
  pendingImg: { width: 44, height: 44, borderRadius: 8 },
  pendingT: { flex: 1, fontSize: 13.5, color: C.ink2 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  viewerT: { color: 'rgba(255,255,255,0.6)', fontSize: 13, marginTop: 14 },
});
