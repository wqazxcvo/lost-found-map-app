// 대화 목록 (내가 올린 물건 하나에 여러 사람이 말을 걸었을 때)

import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { catLabel } from '../catalog';
import ConvRow, { confirmLeave } from '../components/ConvRow';
import { Empty, Header } from '../components/ui';
import { C } from '../theme';

export default function ChatsScreen({ itemId }) {
  const { data, nav, store, modal, toast, refresh } = useApp();
  // 꾹 누르면 대화 나가기
  const leaveChat = (c) =>
    confirmLeave(modal, async () => {
      try {
        await store.leaveConversation(c.id);
        toast('대화에서 나갔어요');
        refresh();
      } catch (e) {
        toast(e.message || '나가지 못했어요');
      }
    });
  const convs = data.convs.filter((c) => !itemId || c.itemId === itemId);
  const item = itemId && (data.myItems.find((i) => i.id === itemId) || data.items.find((i) => i.id === itemId));

  return (
    <View style={{ flex: 1 }}>
      <Header title={item ? `${catLabel(item)} 대화` : '대화'} onBack={nav.back} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        <Text style={s.sub}>이 물건에 대해 말을 건 분들이에요. 상대에게 나는 "주운 분"으로만 보여요. 꾹 누르면 대화에서 나갈 수 있어요.</Text>
        {convs.length ? (
          convs.map((c) => <ConvRow key={c.id} conv={c} onPress={() => nav.push('chat', { id: c.id })} onLongPress={() => leaveChat(c)} />)
        ) : (
          <Empty icon="chatbubbles-outline" title="아직 대화가 없어요" />
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  sub: { fontSize: 14, color: C.ink2, marginTop: 4, marginBottom: 14, lineHeight: 20 },
});
