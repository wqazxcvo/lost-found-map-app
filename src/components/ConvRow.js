// 대화 목록의 한 줄: 물건 사진, 상대(주운 분/찾는 분), 마지막 메시지, 안 읽음 점

import { Pressable, StyleSheet, Text, View } from 'react-native';
import { catLabel } from '../catalog';
import { isDone } from '../store/common';
import { timeAgo } from '../util';
import { Tag, Thumb } from './ui';
import { C, R, shadow } from '../theme';

export const otherName = (conv) => (conv.role === 'finder' ? '찾는 분' : '주운 분');

// 대화 나가기 확인 창 (목록에서 꾹 누를 때, 대화 화면 메뉴에서 함께 써요)
export const confirmLeave = (modal, onLeave) =>
  modal({
    icon: 'exit-outline',
    iconColor: C.danger,
    iconBg: C.dangerWeak,
    title: '대화에서 나갈까요?',
    body: '내 대화 목록에서 사라지고, 상대는 더 이상 메시지를 보낼 수 없어요. 되돌릴 수 없어요.',
    actions: [{ label: '취소' }, { label: '나가기', danger: true, onPress: onLeave }],
  });

export default function ConvRow({ conv, onPress, onLongPress }) {
  const done = !conv.item || isDone(conv.item);
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={400} style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]}>
      <Thumb item={conv.item} size={52} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={s.top}>
          <Text style={s.name} numberOfLines={1}>
            {otherName(conv)}
            <Text style={s.what}> · {conv.item ? catLabel(conv.item) : '삭제된 물건'}</Text>
          </Text>
          <Text style={s.when}>{timeAgo(conv.lastAt)}</Text>
        </View>
        <View style={s.top}>
          <Text style={[s.last, conv.unread && s.lastUnread]} numberOfLines={1}>
            {conv.lastText || '아직 메시지가 없어요'}
          </Text>
          {conv.unread ? <View style={s.dot} /> : conv.blocked ? <Tag text="차단됨" /> : conv.otherLeft ? <Tag text="상대가 나감" /> : done ? <Tag text="끝난 대화" /> : null}
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: R, padding: 10, marginBottom: 8, ...shadow },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 15.5, fontWeight: '700', color: C.ink },
  what: { fontWeight: '500', color: C.ink2 },
  when: { fontSize: 12, color: C.muted },
  last: { flex: 1, fontSize: 14, color: C.ink2 },
  lastUnread: { color: C.ink, fontWeight: '600' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.brand },
});
