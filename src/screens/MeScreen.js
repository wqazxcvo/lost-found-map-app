// 내 물건: 확인 요청, 알림, 찾고 있는 물건, 내가 올린 물건, 계정

import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useInsets } from '../lib/insets';
import { useApp } from '../AppContext';
import { catLabel, colorLabel } from '../catalog';
import { isDone, isVisible } from '../store';
import { timeAgo } from '../util';
import { currentPushToken } from '../lib/push';
import LoginCard from '../components/LoginCard';
import PushCard from '../components/PushCard';
import ConvRow, { confirmLeave } from '../components/ConvRow';
import { Btn, ColorDot, IconBtn, Ionicons, ItemRow, Section, Tag } from '../components/ui';
import { C, R, shadow } from '../theme';

const NOTI_ICON = { match: 'sparkles-outline', claim: 'hand-left-outline', approved: 'checkmark-circle-outline', rejected: 'close-circle-outline' };

export default function MeScreen() {
  const { user, data, store, nav, refresh, toast, modal } = useApp();
  const insets = useInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [foundNow, setFoundNow] = useState({}); // 스위치를 누른 즉시 바뀌어 보이게 (서버 응답 전)

  if (!user)
    return (
      <View style={{ flex: 1, paddingTop: insets.top + 8, paddingHorizontal: 16 }}>
        <Text style={s.h1}>내 물건</Text>
        <View style={{ height: 20 }} />
        <LoginCard title="로그인하고 알림 받기" sub={'잃어버린 물건을 등록해 두면\n비슷한 물건이 들어올 때 바로 알려 드려요.'} />
      </View>
    );

  // 찾고 있는 물건: 아직 못 찾은 것을 위에, "찾았어요"를 켠 것은 아래에 흐리게 (기록은 남겨요)
  const isFound = (l) => (l.id in foundNow ? foundNow[l.id] : l.status === 'closed');
  const lost = [...data.myLost.filter((l) => !isFound(l)), ...data.myLost.filter(isFound)];
  const toggleFound = async (l, found) => {
    setFoundNow((m) => ({ ...m, [l.id]: found }));
    try {
      await store.setLostFound(l.id, found);
      toast(found ? '찾으셨다니 다행이에요! 알림을 껐어요.' : '다시 알림을 받을게요');
      await refresh();
    } catch (e) {
      toast(e.message || '바꾸지 못했어요');
    }
    setFoundNow((m) => {
      const n = { ...m };
      delete n[l.id];
      return n;
    });
  };
  const act = (fn, msg) => async () => {
    try {
      await fn();
      if (msg) toast(msg);
      refresh();
    } catch (e) {
      toast(e.message || '처리하지 못했어요');
    }
  };

  const openNotif = (n) => {
    if (!n.read)
      store
        .markRead(n.id)
        .then(refresh)
        .catch(() => {});
    if (n.kind === 'claim' && n.claimId) nav.push('review', { id: n.claimId });
    else if (n.itemId) nav.push('item', { id: n.itemId });
  };

  const logout = () =>
    modal({
      icon: 'log-out-outline',
      title: '로그아웃할까요?',
      body: '로그아웃하면 이 폰으로 알림이 오지 않아요.',
      actions: [
        { label: '취소' },
        {
          label: '로그아웃',
          primary: true,
          onPress: act(async () => {
            const t = await currentPushToken();
            if (t) await store.forgetPushToken(t);
            await store.signOut();
          }, '로그아웃했어요'),
        },
      ],
    });

  // 대화를 꾹 누르면 나가기
  const leaveChat = (c) =>
    confirmLeave(
      modal,
      act(() => store.leaveConversation(c.id), '대화에서 나갔어요'),
    );

  // 회원 탈퇴: 한 번 설명하고, 한 번 더 물어본 뒤 지워요
  const withdraw = () =>
    modal({
      icon: 'person-remove-outline',
      iconColor: C.danger,
      iconBg: C.dangerWeak,
      title: '회원 탈퇴할까요?',
      body: '탈퇴하면 아래 기록이 모두 지워지고 되돌릴 수 없어요.\n\n· 내가 올린 물건 글과 사진\n· 찾고 있는 물건 등록\n· 확인 요청 · 알림\n· 주고받은 메시지 (상대 화면에서도 사라져요)\n\n같은 학교 메일로 다시 가입할 수는 있어요.',
      actions: [{ label: '취소' }, { label: '다음', primary: true, onPress: () => setTimeout(confirmWithdraw, 250) }],
    });
  const confirmWithdraw = () =>
    modal({
      icon: 'warning-outline',
      iconColor: C.danger,
      iconBg: C.dangerWeak,
      title: '정말 탈퇴할까요?',
      body: `${user.email} 계정과 기록을 지금 지워요.`,
      actions: [
        { label: '취소' },
        {
          label: '탈퇴하기',
          danger: true,
          onPress: act(async () => {
            const t = await currentPushToken();
            if (t) await store.forgetPushToken(t).catch(() => {});
            await store.deleteAccount();
          }, '탈퇴했어요. 그동안 고마웠어요.'),
        },
      ],
    });

  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 32 }}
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
      <Text style={s.h1}>내 물건</Text>
      <PushCard />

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

      <Section title="대화" count={data.convs.filter((c) => c.unread).length || undefined}>
        {data.convs.length ? (
          <>
            {data.convs.map((c) => (
              <ConvRow key={c.id} conv={c} onPress={() => nav.push('chat', { id: c.id })} onLongPress={() => leaveChat(c)} />
            ))}
            <Text style={s.hint}>대화를 꾹 누르면 나갈 수 있어요</Text>
          </>
        ) : (
          <Text style={s.none}>아직 대화가 없어요. 물건 글에서 "메시지"를 눌러 시작할 수 있어요.</Text>
        )}
      </Section>

      <Section title="알림">
        {data.notifs.length ? (
          data.notifs.map((n) => (
            <Pressable key={n.id} style={[s.card, !n.read && s.unread]} onPress={() => openNotif(n)}>
              <View style={s.ico}>
                <Ionicons name={NOTI_ICON[n.kind] || 'notifications-outline'} size={21} color={C.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.t}>{n.title}</Text>
                <Text style={s.b}>{n.body}</Text>
                <Text style={s.when}>{timeAgo(n.createdAt)}</Text>
              </View>
              <IconBtn icon="close" size={18} color={C.muted} label="알림 지우기" onPress={act(() => store.deleteNotif(n.id))} />
            </Pressable>
          ))
        ) : (
          <Text style={s.none}>아직 받은 알림이 없어요.</Text>
        )}
      </Section>

      <Section title="찾고 있는 물건">
        {lost.length ? (
          lost.map((l) => (
            <Pressable key={l.id} onPress={() => nav.push('lost', { id: l.id })} style={({ pressed }) => [s.card, isFound(l) && s.found, pressed && { opacity: 0.8 }]}>
              <View style={s.ico}>
                <Ionicons name={isFound(l) ? 'checkmark-circle-outline' : 'notifications-outline'} size={21} color={C.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <Text style={s.t}>{catLabel(l)}</Text>
                  {l.anyColor ? (
                    <Text style={s.b}>· 색 무관</Text>
                  ) : (
                    <>
                      <ColorDot id={l.color} size={12} />
                      <Text style={s.b}>{colorLabel(l)}</Text>
                    </>
                  )}
                </View>
                <Text style={s.b}>{isFound(l) ? '찾음 · 알림 꺼짐' : l.place || (l.lostLat ? '지도에 표시한 곳' : '알림 받는 중')}</Text>
                <Text style={s.when}>{timeAgo(l.createdAt)} 등록</Text>
              </View>
              <View style={s.toggle}>
                <Switch value={isFound(l)} onValueChange={(v) => toggleFound(l, v)} trackColor={{ true: C.brand }} thumbColor="#fff" />
                <Text style={[s.toggleT, isFound(l) && { color: C.brand }]}>찾았어요</Text>
              </View>
            </Pressable>
          ))
        ) : (
          <Text style={s.none}>등록한 물건이 없어요.</Text>
        )}
        <Btn kind="soft" icon="add" label="새로 알림 받기" onPress={() => nav.push('lost', {})} style={{ marginTop: 4 }} />
      </Section>

      <Section title="내가 올린 물건">
        {data.myItems.length ? (
          // 아직 보관 중인 물건을 위에, 찾아간·정리된 물건은 아래에 (기록은 그대로 남아요)
          [...data.myItems.filter((it) => isVisible(it)), ...data.myItems.filter((it) => !isVisible(it))].map((it) => (
            <ItemRow
              key={it.id}
              item={it}
              onPress={() => nav.push('item', { id: it.id })}
              right={
                isVisible(it) ? it.pendingClaimAt ? <Tag text="수령 확인 중" kind="warn" /> : <Tag text="보관 중" kind="brand" /> : <Tag text={isDone(it) ? '찾아감' : '정리됨'} />
              }
            />
          ))
        ) : (
          <Text style={s.none}>올린 물건이 없어요.</Text>
        )}
      </Section>

      <Section title="계정">
        <View style={s.card}>
          <View style={s.ico}>
            <Ionicons name="school-outline" size={21} color={C.brand} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.t} numberOfLines={1}>
              {user.email}
            </Text>
            <Text style={s.b}>{store.mode === 'local' ? '체험 모드 · 이 폰에만 저장돼요' : '한동대 학생 인증 완료'}</Text>
          </View>
          <Btn small kind="ghost" label="로그아웃" onPress={logout} />
        </View>
        <Pressable onPress={withdraw} hitSlop={8} style={s.withdraw}>
          <Text style={s.withdrawT}>회원 탈퇴</Text>
        </Pressable>
      </Section>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h1: { fontSize: 22, fontWeight: '800', color: C.ink },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: R, padding: 12, marginBottom: 8, ...shadow },
  alert: { borderWidth: 1.5, borderColor: '#f5d3a8' },
  unread: { backgroundColor: '#faf8ff', borderWidth: 1.5, borderColor: '#ddd3fb' },
  ico: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.brandWeak, alignItems: 'center', justifyContent: 'center' },
  t: { fontSize: 15, fontWeight: '700', color: C.ink },
  b: { fontSize: 13.5, color: C.ink2, marginTop: 1 },
  when: { fontSize: 12, color: C.muted, marginTop: 2 },
  found: { opacity: 0.6 },
  hint: { fontSize: 12, color: C.muted, textAlign: 'center', marginTop: 2 },
  toggle: { alignItems: 'center', gap: 2 },
  toggleT: { fontSize: 11.5, fontWeight: '600', color: C.muted },
  withdraw: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 12, marginTop: 4 },
  withdrawT: { fontSize: 13, color: C.muted, textDecorationLine: 'underline' },
  none: { fontSize: 14, color: C.muted, paddingVertical: 10, textAlign: 'center' },
});
