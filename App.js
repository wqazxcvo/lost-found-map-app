// 앱의 시작점: 화면 이동(탭 + 쌓이는 화면), 데이터 불러오기, 알림, 토스트·팝업을 관리해요.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useInsets } from './src/lib/insets';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import * as Notifications from 'expo-notifications';
import { AppCtx } from './src/AppContext';
import { store } from './src/store';
import { pushAvailable, pushStatus, registerPush } from './src/lib/push';
import { applyUpdateNow, downloadUpdateQuietly } from './src/lib/updates';
import { Ionicons } from './src/components/ui';
import { C, shadow } from './src/theme';

import FindScreen from './src/screens/FindScreen';
import FoundScreen from './src/screens/FoundScreen';
import MeScreen from './src/screens/MeScreen';
import ItemScreen from './src/screens/ItemScreen';
import LostScreen from './src/screens/LostScreen';
import LostDoneScreen from './src/screens/LostDoneScreen';
import ClaimScreen from './src/screens/ClaimScreen';
import ReviewScreen from './src/screens/ReviewScreen';
import LoginScreen from './src/screens/LoginScreen';
import PickPlaceScreen from './src/screens/PickPlaceScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import MapScreen from './src/screens/MapScreen';
import PhotoEditScreen from './src/screens/PhotoEditScreen';
import ChatScreen from './src/screens/ChatScreen';
import ChatsScreen from './src/screens/ChatsScreen';
import NoticesScreen from './src/screens/NoticesScreen';
import AllItemsScreen from './src/screens/AllItemsScreen';

const SCREENS = {
  item: ItemScreen,
  lost: LostScreen,
  lostDone: LostDoneScreen,
  claim: ClaimScreen,
  review: ReviewScreen,
  login: LoginScreen,
  pickPlace: PickPlaceScreen,
  found: FoundScreen,
  map: MapScreen,
  photoEdit: PhotoEditScreen,
  chat: ChatScreen,
  chats: ChatsScreen,
  notices: NoticesScreen,
  all: AllItemsScreen,
};

const TABS = [
  { id: 'find', label: '찾기', icon: 'map' },
  { id: 'add', label: '등록하기', icon: 'add-circle' },
  { id: 'me', label: '내 물건', icon: 'person' },
];

// 개발용: 웹 미리보기에서 사진 없이 흐름을 시험할 수 있게 열어 둬요 (설치한 앱에는 없어요)
if (__DEV__ && Platform.OS === 'web') globalThis.__store = store;

const EMPTY = { items: [], myItems: [], myLost: [], myClaims: [], toReview: [], notifs: [], convs: [] };

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {/* 안드로이드 아래 버튼 바(뒤로·홈)를 투명하게: 회색 띠 없이 흰 탭 바가 그 뒤까지 이어져요 */}
      <NavigationBar style="dark" />
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const insets = useInsets();
  const [user, setUser] = useState(undefined); // undefined: 아직 확인 중
  const [data, setData] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('find');
  const [stack, setStack] = useState([]);
  const [toastText, setToastText] = useState('');
  const [dialog, setDialog] = useState(null);
  const [push, setPush] = useState('unsupported');
  const toastTimer = useRef(null);
  const keySeq = useRef(0);

  /* ── 데이터 ── */
  const refresh = useCallback(async () => {
    try {
      const [items, myItems, myLost, myClaims, toReview, notifs, convs] = await Promise.all([
        store.fetchItems(),
        store.fetchMyItems(),
        store.fetchMyLost(),
        store.fetchMyClaims(),
        store.fetchClaimsToReview(),
        store.fetchNotifs(),
        // 서버에 대화 표가 아직 없어도(SQL을 안 돌렸어도) 나머지는 잘 보이게
        store.fetchConversations().catch((e) => (console.warn('대화 불러오기 실패', e), [])),
      ]);
      setData({ items, myItems, myLost, myClaims, toReview, notifs, convs });
    } catch (e) {
      console.warn('불러오기 실패', e);
    } finally {
      setLoaded(true);
    }
  }, []);

  // 새 버전이 올라와 있으면 받아요 (자세한 건 src/lib/updates.js)
  useEffect(() => {
    applyUpdateNow();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && downloadUpdateQuietly());
    return () => sub.remove();
  }, []);

  useEffect(() => {
    store.getUser().then(setUser);
    const off = store.onAuthChange((u) => setUser(u));
    return off;
  }, []);

  useEffect(() => {
    if (user === undefined) return;
    refresh();
    const off = store.subscribe(() => refresh());
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      off();
      sub.remove();
    };
  }, [user, refresh]);

  /* ── 화면 이동 ── */
  const nav = useMemo(
    () => ({
      push: (name, params = {}) => setStack((s) => [...s, { key: ++keySeq.current, name, params }]),
      replace: (name, params = {}) => setStack((s) => [...s.slice(0, -1), { key: ++keySeq.current, name, params }]),
      back: () => setStack((s) => s.slice(0, -1)),
      tab: (t) => {
        setStack([]);
        setTab(t);
      },
    }),
    [],
  );

  const toast = useCallback((msg) => {
    setToastText(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastText(''), 2600);
  }, []);

  // 팝업: { icon, title, body, actions: [{ label, primary, danger, onPress }], vertical }
  const modal = useCallback((d) => setDialog(d), []);

  const requireLogin = useCallback(
    (reason) => {
      if (user) return true;
      nav.push('login', { reason });
      return false;
    },
    [user, nav],
  );

  // 안드로이드 뒤로 가기 버튼
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dialog) {
        setDialog(null);
        return true;
      }
      if (stack.length) {
        nav.back();
        return true;
      }
      if (tab !== 'find') {
        setTab('find');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [dialog, stack, tab, nav]);

  /* ── 폰 알림 ── */
  const enablePush = useCallback(async () => {
    try {
      const token = await registerPush();
      setPush(await pushStatus());
      if (!token) return false;
      await store.savePushToken(token);
      return true;
    } catch (e) {
      toast(e.message || '알림을 켜지 못했어요');
      return false;
    }
  }, [toast]);

  useEffect(() => {
    if (!pushAvailable) return;
    pushStatus().then(setPush);
    if (user) pushStatus().then((s) => s === 'granted' && enablePush());
  }, [user, enablePush]);

  // 알림을 눌러서 앱이 열렸을 때 해당 화면으로
  const openFromNotice = useCallback(
    (d) => {
      if (!d) return;
      if (d.kind === 'message' && d.conv) nav.push('chat', { id: d.conv });
      else if (d.kind === 'claim' && d.claim) nav.push('review', { id: d.claim });
      else if (d.item) nav.push('item', { id: d.item });
    },
    [nav],
  );

  useEffect(() => {
    if (!pushAvailable) return;
    const a = Notifications.addNotificationReceivedListener(() => refresh());
    const b = Notifications.addNotificationResponseReceivedListener((r) => openFromNotice(r.notification.request.content.data));
    Notifications.getLastNotificationResponseAsync().then((r) => r && openFromNotice(r.notification.request.content.data));
    return () => {
      a.remove();
      b.remove();
    };
  }, [refresh, openFromNotice]);

  const unreadChats = data.convs.filter((c) => c.unread).length;
  const unreadNotices = data.notifs.filter((n) => !n.read).length + data.toReview.length; // 홈의 종 버튼 점
  const unread = unreadNotices + unreadChats;

  const ctx = { store, user, data, loaded, refresh, nav, toast, modal, requireLogin, push, enablePush, unread, unreadNotices, unreadChats, tab, top: stack[stack.length - 1] };

  const top = stack[stack.length - 1];
  const Top = top && SCREENS[top.name];

  return (
    <AppCtx.Provider value={ctx}>
      <View style={st.root}>
        {/* 탭 화면들: 지도를 다시 그리지 않도록 계속 켜 둬요 */}
        <View style={{ flex: 1 }}>
          <View style={[st.pane, tab !== 'find' && st.hidden]}>
            <FindScreen />
          </View>
          {tab === 'add' ? (
            <View style={st.pane}>
              <RegisterScreen />
            </View>
          ) : null}
          {tab === 'me' ? (
            <View style={st.pane}>
              <MeScreen />
            </View>
          ) : null}
        </View>

        <View style={[st.tabs, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} style={st.tab} onPress={() => nav.tab(t.id)}>
                <View>
                  <Ionicons name={on ? t.icon : t.icon + '-outline'} size={24} color={on ? C.brand : C.muted} />
                  {t.id === 'me' && unread ? <View style={st.badge} /> : null}
                </View>
                <Text style={[st.tabText, on && { color: C.brand }]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* 쌓이는 화면 (상세, 등록 등) */}
        {stack.map((s) => {
          const Screen = SCREENS[s.name];
          return (
            <View key={s.key} style={[st.layer, s !== top && st.hidden]}>
              <Screen {...s.params} />
            </View>
          );
        })}

        {toastText ? (
          <View pointerEvents="none" style={[st.toast, { bottom: (Top ? 96 : 150) + insets.bottom }]}>
            <Text style={st.toastText}>{toastText}</Text>
          </View>
        ) : null}

        {dialog ? <Dialog d={dialog} close={() => setDialog(null)} /> : null}
      </View>
    </AppCtx.Provider>
  );
}

function Dialog({ d, close }) {
  return (
    <Pressable style={st.dim} onPress={d.dismissable === false ? undefined : close}>
      <Pressable style={st.card} onPress={() => {}}>
        {d.icon ? (
          <View style={[st.cardIco, d.iconColor && { backgroundColor: d.iconBg }]}>
            <Ionicons name={d.icon} size={26} color={d.iconColor || C.brand} />
          </View>
        ) : null}
        <Text style={st.cardTitle}>{d.title}</Text>
        {d.body ? <Text style={st.cardBody}>{d.body}</Text> : null}
        <View style={[st.cardActions, d.vertical && { flexDirection: 'column' }]}>
          {d.actions.map((a, i) => (
            <Pressable
              key={i}
              onPress={() => {
                close();
                a.onPress?.();
              }}
              style={({ pressed }) => [st.cardBtn, a.primary ? st.cardBtnPrimary : st.cardBtnGhost, d.vertical && { flex: 0 }, pressed && { opacity: 0.85 }]}
            >
              <Text style={[st.cardBtnText, a.primary ? { color: '#fff' } : { color: a.danger ? C.danger : C.ink }]}>{a.label}</Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Pressable>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, ...(Platform.OS === 'web' ? { maxWidth: 520, width: '100%', alignSelf: 'center' } : null) },
  hidden: { display: 'none' },
  pane: { flex: 1 },
  layer: { ...StyleSheet.absoluteFill, backgroundColor: C.bg, zIndex: 10 },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  tabText: { fontSize: 12, color: C.muted, fontWeight: '600' },
  badge: { position: 'absolute', top: -1, right: -4, width: 9, height: 9, borderRadius: 5, backgroundColor: C.danger, borderWidth: 2, borderColor: '#fff' },
  toast: { position: 'absolute', left: 24, right: 24, alignItems: 'center', zIndex: 50 },
  toastText: {
    backgroundColor: 'rgba(23,23,28,0.92)',
    color: '#fff',
    fontSize: 14.5,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
    overflow: 'hidden',
    textAlign: 'center',
  },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15,15,25,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 60 },
  card: { width: '100%', maxWidth: 380, backgroundColor: '#fff', borderRadius: 22, padding: 22, alignItems: 'center', ...shadow },
  cardIco: { width: 54, height: 54, borderRadius: 27, backgroundColor: C.brandWeak, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  cardTitle: { fontSize: 18.5, fontWeight: '800', color: C.ink, textAlign: 'center' },
  cardBody: { fontSize: 14.5, color: C.ink2, textAlign: 'center', marginTop: 8, lineHeight: 21 },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 20, alignSelf: 'stretch' },
  cardBtn: { flex: 1, height: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  cardBtnPrimary: { backgroundColor: C.brand },
  cardBtnGhost: { backgroundColor: '#f2f2f6' },
  cardBtnText: { fontSize: 15.5, fontWeight: '700' },
});
