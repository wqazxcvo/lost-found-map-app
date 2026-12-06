// 알림 화면: 홈의 종 모양 버튼을 누르면 열려요. 확인 요청과 받은 알림만 모아서 보여 줘요.

import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { catLabel } from '../catalog';
import { timeAgo } from '../util';
import LoginCard from '../components/LoginCard';
import { Empty, Header, IconBtn, Ionicons, Section, Tag } from '../components/ui';
import { C, R, shadow } from '../theme';

export const NOTI_ICON = { match: 'sparkles-outline', claim: 'hand-left-outline', approved: 'checkmark-circle-outline', rejected: 'close-circle-outline' };

export default function NoticesScreen() {
  const { user, data, store, nav, refresh, toast } = useApp();
  const [refreshing, setRefreshing] = useState(false);

  if (!user)
    return (
      <View style={{ flex: 1 }}>
        <Header title="알림" onBack={nav.back} />
        <View style={{ padding: 16 }}>
          <LoginCard title="로그인하고 알림 받기" sub={'잃어버린 물건을 등록해 두면\n비슷한 물건이 들어올 때 바로 알려 드려요.'} />
        </View>
      </View>
    );

  const open = (n) => {
    if (!n.read)
      store
        .markRead(n.id)
        .then(refresh)
        .catch(() => {});
    if (n.kind === 'claim' && n.claimId) nav.push('review', { id: n.claimId });
    else if (n.itemId) nav.push('item', { id: n.itemId });
  };
  const remove = (n) => async () => {
    try {
      await store.deleteNotif(n.id);
      refresh();
    } catch (e) {
      toast(e.message || '지우지 못했어요');
    }
  };
  const readAll = async () => {
    try {
      await Promise.all(data.notifs.filter((n) => !n.read).map((n) => store.markRead(n.id)));
      refresh();
    } catch (e) {
      toast(e.message || '처리하지 못했어요');
    }
  };
  const unreadCount = data.notifs.filter((n) => !n.read).length;

  return (
    <View style={{ flex: 1 }}>
      <Header title="알림" onBack={nav.back} right={unreadCount ? <IconBtn icon="checkmark-done-outline" label="모두 읽음" color={C.ink2} onPress={readAll} /> : null} />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await refresh();
              setRefreshing(false);
            }}
          />
        }
      >
        {data.toReview.length ? (
          <Section title="확인 요청" count={data.toReview.length}>
            {data.toReview.map((c) => (
              <Pressable key={c.id} style={[s.card, s.alert]} onPress={() => nav.push('review', { id: c.id })}>
                <View style={[s.ico, { backgroundColor: C.warnWeak }]}>
                  <Ionicons name="hand-left-outline" size={22} color={C.warn} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.t}>{catLabel(c.item)} 수령 확인 요청</Text>
                  <Text style={s.b}>찾아간 분의 사진을 확인해 주세요 · {timeAgo(c.createdAt)}</Text>
                </View>
                <Tag text="확인하기" kind="warn" />
              </Pressable>
            ))}
          </Section>
        ) : null}

        <Section title="받은 알림" count={unreadCount || undefined}>
          {data.notifs.length ? (
            data.notifs.map((n) => (
              <Pressable key={n.id} style={[s.card, !n.read && s.unread]} onPress={() => open(n)}>
                <View style={s.ico}>
                  <Ionicons name={NOTI_ICON[n.kind] || 'notifications-outline'} size={21} color={C.brand} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.t}>{n.title}</Text>
                  <Text style={s.b}>{n.body}</Text>
                  <Text style={s.when}>{timeAgo(n.createdAt)}</Text>
                </View>
                <IconBtn icon="close" size={18} color={C.muted} label="알림 지우기" onPress={remove(n)} />
              </Pressable>
            ))
          ) : (
            <Empty icon="notifications-off-outline" title="아직 받은 알림이 없어요" sub={'"찾고 있는 물건"을 등록해 두면\n비슷한 물건이 들어올 때 알려 드려요.'} />
          )}
        </Section>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: R, padding: 12, marginBottom: 8, ...shadow },
  alert: { borderWidth: 1.5, borderColor: '#f5d3a8' },
  unread: { backgroundColor: '#faf8ff', borderWidth: 1.5, borderColor: '#ddd3fb' },
  ico: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.brandWeak, alignItems: 'center', justifyContent: 'center' },
  t: { fontSize: 15, fontWeight: '700', color: C.ink },
  b: { fontSize: 13.5, color: C.ink2, marginTop: 1 },
  when: { fontSize: 12, color: C.muted, marginTop: 2 },
});
