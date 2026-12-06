// 물건 상세: 사진, 정보, 작은 지도, 찾아가는 방법, 찾아갔어요 · 신고 · 공유

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { REPORT_REASONS, boxById, catLabel, colorLabel, isPrivate, placeText } from '../catalog';
import { isVisible } from '../store';
import { dateText, dayText, timeAgo } from '../util';
import KakaoMap from '../components/KakaoMap';
import { Bottom, Btn, ColorDot, Empty, Header, IconBtn, Ionicons, Tag } from '../components/ui';
import { C, R, shadow } from '../theme';

export default function ItemScreen({ id }) {
  const { store, user, data, nav, modal, toast, refresh, requireLogin } = useApp();
  const [it, setIt] = useState(undefined);

  const load = useCallback(
    () =>
      store
        .fetchItem(id)
        .then(setIt)
        .catch(() => setIt(null)),
    [id, store],
  );
  useEffect(() => {
    load();
  }, [load, data]);

  const box = it && it.keeping !== 'self' ? boxById(it.boxId) : null;
  const miniMap = useMemo(() => {
    if (!it) return null;
    const pins = [];
    if (box) pins.push({ id: 'box', kind: 'box', lat: box.lat, lng: box.lng, label: box.short, selected: true });
    if (it.foundLat) pins.push({ id: 'found', kind: 'dot', lat: it.foundLat, lng: it.foundLng, label: '주운 곳' });
    if (!pins.length) return null;
    return pins.length === 1 ? { pins, fitKey: it.id, center: pins[0], level: 2 } : { pins, fitKey: it.id };
  }, [it, box]);

  if (it === undefined)
    return (
      <View style={{ flex: 1 }}>
        <Header title="물건 정보" onBack={nav.back} />
        <ActivityIndicator style={{ marginTop: 60 }} color={C.brand} />
      </View>
    );
  if (!it)
    return (
      <View style={{ flex: 1 }}>
        <Header title="물건 정보" onBack={nav.back} />
        <View style={{ padding: 16 }}>
          <Empty title="삭제되었거나 없는 물건이에요" />
        </View>
      </View>
    );

  const mine = user && it.owner === user.id;
  const myClaim = data.myClaims.find((c) => c.itemId === it.id && c.status === 'pending');
  const gone = !isVisible(it);
  const cat = catLabel(it);

  const share = () => Share.share({ message: `[분실물 지도] ${cat}(${colorLabel(it)}) · ${placeText(it)}에 있어요. 혹시 네 거야?` }).catch(() => {});

  const report = () => {
    if (!requireLogin('신고하려면 로그인이 필요해요')) return;
    modal({
      icon: 'flag-outline',
      title: '어떤 문제가 있나요?',
      body: '신고가 3번 쌓이면 목록에서 숨겨져요.',
      vertical: true,
      actions: [
        ...REPORT_REASONS.map((r) => ({
          label: r,
          onPress: async () => {
            try {
              await store.reportItem(it.id, r);
              toast('신고했어요. 알려 주셔서 고마워요.');
              refresh();
            } catch (e) {
              toast(e.message || '신고하지 못했어요');
            }
          },
        })),
        { label: '취소', danger: true },
      ],
    });
  };

  const del = () =>
    modal({
      icon: 'trash-outline',
      iconColor: C.danger,
      iconBg: C.dangerWeak,
      title: '이 글을 삭제할까요?',
      body: '삭제하면 지도와 목록에서 사라지고 되돌릴 수 없어요.',
      actions: [
        { label: '취소' },
        {
          label: '삭제',
          primary: true,
          onPress: async () => {
            try {
              await store.deleteItem(it);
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

  // 개인 메시지: 이미 대화가 있으면 그 대화로, 없으면 새로 만들어요
  const myConv = data.convs.find((c) => c.itemId === it.id && c.role === 'asker');
  const itemConvs = data.convs.filter((c) => c.itemId === it.id && c.role === 'finder');
  const message = async () => {
    if (!requireLogin('메시지를 보내려면 로그인이 필요해요')) return;
    if (myConv) return nav.push('chat', { id: myConv.id });
    try {
      const cid = await store.startConversation(it.id);
      refresh();
      nav.push('chat', { id: cid });
    } catch (e) {
      toast(e.message || '대화를 열지 못했어요');
    }
  };
  const openItemChats = () => (itemConvs.length === 1 ? nav.push('chat', { id: itemConvs[0].id }) : nav.push('chats', { itemId: it.id }));

  const claim = () => {
    if (!requireLogin('찾아갔다고 알리려면 로그인이 필요해요')) return;
    nav.push('claim', { id: it.id });
  };

  return (
    <View style={{ flex: 1 }}>
      <Header title="물건 정보" onBack={nav.back} right={!mine ? <IconBtn icon="flag-outline" label="신고" color={C.ink2} onPress={report} /> : null} />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={s.hero}>
          {it.photoUrl ? (
            <Image source={{ uri: it.photoUrl }} style={{ width: '100%', height: '100%', resizeMode: 'contain' }} />
          ) : (
            <View style={{ alignItems: 'center', gap: 8 }}>
              <Ionicons name={isPrivate(it.category) ? 'lock-closed-outline' : 'cube-outline'} size={40} color={C.muted} />
              <Text style={s.heroText}>{isPrivate(it.category) ? '개인정보 보호를 위해\n사진을 공개하지 않아요' : '사진 없음'}</Text>
            </View>
          )}
        </View>

        <View style={s.body}>
          <View style={s.titleRow}>
            <Text style={s.h2}>{cat}</Text>
            {gone ? (
              <Tag text="수령 완료" />
            ) : it.pendingClaimAt ? (
              <Tag text="수령 확인 중" kind="warn" />
            ) : (
              <Tag text={it.keeping === 'self' ? '직접 보관 중' : '보관 중'} kind="brand" />
            )}
          </View>

          <View style={s.facts}>
            <Fact k="색상">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ColorDot id={it.color} />
                <Text style={s.v}>{colorLabel(it)}</Text>
              </View>
            </Fact>
            {box ? (
              <>
                <Fact k="보관함" v={box.name} strong />
                <Fact k="운영 시간" v={box.hours} />
              </>
            ) : (
              <>
                <Fact k="보관" v="주운 분이 직접 가지고 있어요" strong />
                {it.handover ? <Fact k="전달 방법" v={it.handover} /> : null}
              </>
            )}
            <Fact k="주운 날" v={dayText(it.foundOn)} />
            {it.foundLabel ? <Fact k="주운 곳" v={it.foundLabel} /> : null}
            <Fact k="등록" v={`${dateText(it.createdAt)} · ${timeAgo(it.createdAt)}`} />
            {it.memo ? <Fact k="특징" v={it.memo} /> : null}
          </View>

          {miniMap ? (
            <View style={s.mini}>
              <KakaoMap data={miniMap} style={{ flex: 1 }} />
            </View>
          ) : null}
          {box && it.foundLat ? <Text style={s.legend}>보라색: 보관함 · 주황 점: 주운 곳</Text> : null}

          <View style={s.howto}>
            <Text style={s.howtoT}>찾아가는 방법</Text>
            <Text style={s.howtoB}>
              {(box ? `${box.name}에 가서 학생증을 보여 주고 찾아가세요.` : '위의 전달 방법대로 주운 분을 만나 받아 가세요. 만날 시간·장소는 아래 "메시지"로 정할 수 있어요.') +
                (mine
                  ? '\n\n내가 올린 글이에요. 주인이 화면 아래 "찾아갔어요" 버튼을 누르면 알림이 와요. "내 물건"에서 사진을 보고 확인해 주시면 글이 정리돼요.'
                  : gone
                    ? ''
                    : myClaim
                      ? '\n\n찾아갔다고 알려 주셨어요. 올린 분이 확인하면 글이 정리돼요.'
                      : ' 찾은 뒤 화면 맨 아래 "찾아갔어요" 버튼을 눌러 알려 주시면 글이 정리돼요.')}
            </Text>
          </View>
        </View>
      </ScrollView>

      <Bottom>
        {mine ? (
          <View style={s.row}>
            <Text style={s.mineNote}>내가 올린 물건이에요</Text>
            {itemConvs.length ? <Btn kind="soft" icon="chatbubbles-outline" label={`메시지 ${itemConvs.length}`} onPress={openItemChats} small style={{ height: 46 }} /> : null}
            <Btn kind="danger" icon="trash-outline" label="글 삭제" onPress={del} small style={{ height: 46 }} />
          </View>
        ) : gone ? (
          myConv ? (
            <Btn kind="ghost" icon="chatbubbles-outline" label="대화 기록 보기" onPress={message} />
          ) : (
            <Btn label="이미 정리된 물건이에요" disabled />
          )
        ) : (
          <View style={s.row}>
            <Btn kind="ghost" icon="share-social-outline" onPress={share} style={{ width: 56, paddingHorizontal: 0 }} />
            <Btn kind="soft" icon="chatbubble-ellipses-outline" label="메시지" onPress={message} style={{ paddingHorizontal: 14 }} />
            {myClaim ? <Btn kind="soft" icon="checkmark" label="확인 요청 보냄" disabled style={{ flex: 1 }} /> : <Btn label="찾아갔어요" onPress={claim} style={{ flex: 1 }} />}
          </View>
        )}
      </Bottom>
    </View>
  );
}

function Fact({ k, v, strong, children }) {
  return (
    <View style={s.fact}>
      <Text style={s.k}>{k}</Text>
      <View style={{ flex: 1 }}>{children || <Text style={[s.v, strong && { fontWeight: '700' }]}>{v}</Text>}</View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { height: 260, backgroundColor: '#ececf1', alignItems: 'center', justifyContent: 'center' },
  heroText: { fontSize: 14, color: C.muted, textAlign: 'center', lineHeight: 20 },
  body: { padding: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  h2: { fontSize: 24, fontWeight: '800', color: C.ink },
  facts: { backgroundColor: C.card, borderRadius: R, paddingHorizontal: 16, paddingVertical: 6, ...shadow },
  fact: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f3f3f6', gap: 12 },
  k: { width: 68, fontSize: 14, color: C.muted },
  v: { fontSize: 15, color: C.ink, lineHeight: 21 },
  mini: { height: 170, borderRadius: R, overflow: 'hidden', marginTop: 14 },
  legend: { fontSize: 12.5, color: C.muted, marginTop: 6 },
  howto: { backgroundColor: C.brandWeak, borderRadius: R, padding: 16, marginTop: 14 },
  howtoT: { fontSize: 15, fontWeight: '800', color: C.brandInk, marginBottom: 4 },
  howtoB: { fontSize: 14, color: C.brandInk, lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mineNote: { flex: 1, fontSize: 14.5, color: C.ink2 },
});
