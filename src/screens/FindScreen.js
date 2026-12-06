// 찾기 (첫 화면): 검색 → 대표 품목 → 지도 → 최근 등록된 분실물.
// 잃어버린 사람이 "찾는 행동"을 가장 먼저 할 수 있게 짰어요. 기간 같은 보조 필터는 필터 버튼 안에 숨겨 둬요.

import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useInsets } from '../lib/insets';
import { useApp } from '../AppContext';
import { CATEGORIES, boxById, catById, josa, matchCategory } from '../catalog';
import { PERIODS } from '../util';
import { KEEPS, filterItems, inBox, mapPins } from '../lib/filter';
import KakaoMap from '../components/KakaoMap';
import { Btn, Chip, Empty, IconBtn, Ionicons, ItemRow, MoreLink, Sheet, Wrap } from '../components/ui';

// 검색창 아래 품목 줄: 맨 앞은 '전체'
const CAT_ROW = [{ id: null, label: '전체', icon: 'apps-outline' }, ...CATEGORIES];
import { C } from '../theme';

const LIMIT = 5; // 처음에 보여 줄 개수

export default function FindScreen() {
  const { data, nav, refresh, unreadNotices, tab } = useApp();
  const insets = useInsets();
  const [visits, setVisits] = useState(0);
  const [text, setText] = useState('');
  const [cat, setCat] = useState(null); // null: 전체, '__none': 목록에 없는 검색어
  const [box, setBox] = useState(null); // 지도에서 고른 보관함
  const [period, setPeriod] = useState('all');
  const [keep, setKeep] = useState('all');
  const [more, setMore] = useState(false);
  const [sheet, setSheet] = useState(null); // 'filter'
  const [scrollOn, setScrollOn] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const scroller = useRef(null);
  const listY = useRef(0);

  const days = PERIODS.find((p) => p.id === period).days;
  const realCat = cat === '__none' ? null : cat;
  const filtered = useMemo(() => filterItems(data.items, { cat: realCat, days, keep }), [data.items, realCat, days, keep]);
  // 목록에 없는 검색어(예: 우산)는 "기타"로 직접 적은 이름에서 찾아봐요
  const q = text.replace(/\s/g, '');
  const etcHits = useMemo(
    () => (cat === '__none' ? filterItems(data.items, { days, keep }).filter((i) => (i.catEtc || '').replace(/\s/g, '').includes(q)) : []),
    [cat, data.items, days, keep, q],
  );
  // 주인이 찾아간 물건은 지우지 않고 목록 맨 아래에 "찾아감"으로 남겨요 (지도에는 안 보여요)
  const doneItems = useMemo(() => filterItems(data.items, { cat: realCat, days, keep, done: true }), [data.items, realCat, days, keep]);
  const openItems = cat === '__none' ? etcHits : box ? inBox(filtered, box) : filtered;
  const doneShown = cat === '__none' ? [] : box ? inBox(doneItems, box) : doneItems;
  const shown = [...openItems, ...doneShown];
  const list = more ? shown : shown.slice(0, LIMIT);

  const mapData = useMemo(() => ({ pins: mapPins(filtered, box), fitKey: 'all-' + visits, interactive: true }), [filtered, box, visits]);

  // 다른 탭에 다녀오면 지도를 다시 보관함 전체에 맞춰요
  useEffect(() => {
    if (tab === 'find') setTimeout(() => setVisits((v) => v + 1), 50);
  }, [tab]);

  const pickCat = (id) => {
    setText('');
    setCat((c) => (c === id ? null : id));
    setBox(null);
    setMore(false);
  };

  const onSearch = (t) => {
    setText(t);
    const c = matchCategory(t.trim());
    setCat(t.trim() ? (c ? c.id : '__none') : null);
    setBox(null);
    setMore(false);
  };

  const toList = () => setTimeout(() => scroller.current?.scrollTo({ y: listY.current - 8, animated: true }), 60);

  const onPin = (id) => {
    if (id.startsWith('item:')) return nav.push('item', { id: id.slice(5) });
    const b = id.slice(4);
    setBox((cur) => (cur === b ? null : b));
    setMore(false);
    toList();
  };

  // 목록에 없는 검색어였으면 '기타'로 그 이름을 미리 채워 줘요
  const goLost = () => nav.push('lost', cat === '__none' ? { cat: 'etc', catEtc: text.trim() } : { cat });

  // 지금 걸려 있는 조건들 (눌러서 하나씩 끌 수 있게)
  const active = [
    box && { key: 'box', label: boxById(box)?.short + ' 보관함', off: () => setBox(null) },
    period !== 'all' && { key: 'period', label: PERIODS.find((p) => p.id === period).label, off: () => setPeriod('all') },
    keep !== 'all' && { key: 'keep', label: keep === 'self' ? '직접 보관' : '보관함', off: () => setKeep('all') },
  ].filter(Boolean);
  const filterCount = (period !== 'all') + (keep !== 'all');

  let title = '최근 등록된 분실물';
  if (cat === '__none') title = '검색 결과';
  else if (realCat || box) title = [box && boxById(box)?.short, realCat && catById(realCat).label].filter(Boolean).join(' · ');

  let body;
  if (cat === '__none' && !shown.length) {
    body = <Empty title={`'${text.trim()}'${josa(text.trim(), '은', '는').slice(text.trim().length)} 품목 목록에 없어요`} sub="위의 품목에서 비슷한 것을 골라 보세요." />;
  } else if (!shown.length) {
    body = (
      <Empty
        icon="file-tray-outline"
        title="아직 등록된 물건이 없어요"
        sub="새로운 분실물이 등록되면 여기에 표시돼요."
        action={
          <Pressable onPress={goLost} hitSlop={8} style={s.emptyLink}>
            <Ionicons name="notifications-outline" size={16} color={C.brand} />
            <Text style={s.emptyLinkText}>들어오면 알림 받기</Text>
          </Pressable>
        }
      />
    );
  } else {
    body = (
      <>
        {list.map((it) => (
          <ItemRow key={it.id} item={it} onPress={() => nav.push('item', { id: it.id })} />
        ))}
        <Pressable onPress={goLost} style={s.lostLink}>
          <Ionicons name="notifications-outline" size={18} color={C.brandInk} />
          <Text style={s.lostLinkText}>내 물건이 없나요? 들어오면 알려 드릴게요</Text>
          <Ionicons name="chevron-forward" size={16} color={C.brandInk} />
        </Pressable>
      </>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={scroller}
        scrollEnabled={scrollOn}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 28 }}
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
        {/* 머리말 */}
        <View style={s.head}>
          <View style={s.logo}>
            <Ionicons name="location" size={22} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.h1}>분실물 지도</Text>
            <Text style={s.sub}>잃어버린 물건을 찾아보세요</Text>
          </View>
          <IconBtn icon="notifications-outline" label="알림" badge={!!unreadNotices} onPress={() => nav.push('notices')} />
        </View>

        {/* 검색 + 필터 버튼 + 품목 */}
        <View style={s.searchCard}>
          <View style={s.search}>
            <Ionicons name="search" size={20} color={C.brand} />
            <TextInput
              value={text}
              onChangeText={onSearch}
              placeholder="어떤 물건을 잃어버리셨나요?"
              placeholderTextColor={C.muted}
              returnKeyType="search"
              onSubmitEditing={toList}
              style={s.searchInput}
            />
            {text ? <IconBtn icon="close-circle" size={20} color={C.muted} label="검색어 지우기" onPress={() => onSearch('')} /> : null}
            <Pressable accessibilityRole="button" accessibilityLabel="필터" onPress={() => setSheet('filter')} style={[s.filterBtn, filterCount > 0 && s.filterBtnOn]}>
              <Ionicons name="options-outline" size={20} color={filterCount ? C.brand : C.ink2} />
              {filterCount ? <Text style={s.filterNum}>{filterCount}</Text> : null}
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.catRow}>
            {CAT_ROW.map((c) => {
              const on = c.id ? realCat === c.id : !realCat && cat !== '__none';
              return (
                <Pressable
                  key={c.id || 'all'}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => (c.id ? pickCat(c.id) : onSearch(''))}
                  style={({ pressed }) => [s.catChip, on && s.catChipOn, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name={c.icon} size={17} color={on ? '#fff' : C.ink2} />
                  <Text style={[s.catChipText, on && { color: '#fff' }]}>{c.short || c.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {active.length ? (
          <View style={s.activeRow}>
            {active.map((a) => (
              <Pressable key={a.key} onPress={a.off} style={s.activeChip} hitSlop={4}>
                <Text style={s.activeText}>{a.label}</Text>
                <Ionicons name="close" size={14} color={C.brandInk} />
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* 주변 분실물 지도 */}
        <View style={s.secHead}>
          <Text style={s.h2}>주변 분실물 지도</Text>
          <MoreLink label="지도 크게 보기" onPress={() => nav.push('map', { cat: realCat, days, keep })} />
        </View>
        {/* 지도를 만지는 동안에는 화면 스크롤을 멈춰요 */}
        <View style={s.mapWrap} onTouchStart={() => setScrollOn(false)} onTouchEnd={() => setScrollOn(true)} onTouchCancel={() => setScrollOn(true)}>
          <KakaoMap data={mapData} onTap={onPin} locate style={{ flex: 1 }} />
        </View>

        {/* 최근 등록된 분실물 */}
        <View onLayout={(e) => (listY.current = e.nativeEvent.layout.y)}>
          <View style={[s.secHead, { marginTop: 26 }]}>
            <Text style={s.h2}>
              {title}
              {openItems.length ? <Text style={{ color: C.brand }}> {openItems.length}</Text> : null}
            </Text>
            {/* 품목만 고른 상태면 "전체 보기" 화면으로, 보관함·검색으로 거른 상태면 그 자리에서 펼쳐요 */}
            {cat !== '__none' && !box && shown.length ? (
              <MoreLink label="전체 보기" onPress={() => nav.push('all', { cat: realCat })} />
            ) : shown.length > LIMIT ? (
              <MoreLink label={more ? '접기' : '더 보기'} onPress={() => setMore((m) => !m)} />
            ) : null}
          </View>
          <View style={{ paddingHorizontal: 16 }}>{body}</View>
        </View>
      </ScrollView>

      {/* 필터 (기간·보관 방법) */}
      <Sheet
        visible={sheet === 'filter'}
        title="필터"
        onClose={() => setSheet(null)}
        footer={
          <View style={s.sheetBtns}>
            <Btn
              kind="ghost"
              label="초기화"
              onPress={() => {
                setPeriod('all');
                setKeep('all');
                onSearch('');
              }}
              style={{ flex: 1 }}
            />
            <Btn label={`${openItems.length}건 보기`} onPress={() => (setSheet(null), toList())} style={{ flex: 2 }} />
          </View>
        }
      >
        <Text style={s.sheetLabel}>품목</Text>
        <Wrap>
          {CAT_ROW.map((c) => (
            <Chip
              key={c.id || 'all'}
              label={c.label}
              on={c.id ? realCat === c.id : !realCat}
              onPress={() => {
                setText('');
                setCat(c.id);
                setBox(null);
                setMore(false);
              }}
            />
          ))}
        </Wrap>
        <Text style={s.sheetLabel}>등록된 날</Text>
        <Wrap>
          {PERIODS.map((p) => (
            <Chip key={p.id} label={p.label} on={period === p.id} onPress={() => setPeriod(p.id)} />
          ))}
        </Wrap>
        <Text style={s.sheetLabel}>보관 방법</Text>
        <Wrap>
          {KEEPS.map((k) => (
            <Chip key={k.id} label={k.label} on={keep === k.id} onPress={() => setKeep(k.id)} />
          ))}
        </Wrap>
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, marginBottom: 14 },
  logo: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 21, fontWeight: '800', color: C.ink },
  sub: { fontSize: 13, color: C.muted, marginTop: 1 },
  searchCard: { marginHorizontal: 16, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.line, paddingBottom: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 54, paddingLeft: 16, paddingRight: 6 },
  catRow: { gap: 8, paddingHorizontal: 12 },
  catChip: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: C.bg },
  catChipOn: { backgroundColor: C.brand },
  catChipText: { fontSize: 14, fontWeight: '600', color: C.ink2 },
  searchInput: { flex: 1, fontSize: 16, color: C.ink, height: '100%' },
  filterBtn: { height: 42, minWidth: 42, paddingHorizontal: 8, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  filterBtnOn: { backgroundColor: C.brandWeak },
  filterNum: { fontSize: 13, fontWeight: '800', color: C.brand },
  activeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginTop: 10 },
  activeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: 32, borderRadius: 16, backgroundColor: C.brandWeak },
  activeText: { fontSize: 13.5, fontWeight: '700', color: C.brandInk },
  secHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 22, marginBottom: 12 },
  h2: { fontSize: 17, fontWeight: '800', color: C.ink },
  tiles: { flexDirection: 'row', paddingHorizontal: 10 },
  tile: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, marginHorizontal: 4, borderRadius: 16 },
  tileOn: { backgroundColor: C.brandWeak },
  tileText: { fontSize: 13.5, color: C.ink, fontWeight: '500' },
  divider: { height: 1, backgroundColor: C.line, marginHorizontal: 16, marginTop: 14 },
  mapWrap: { height: 210, marginHorizontal: 16, borderRadius: 18, overflow: 'hidden', backgroundColor: '#eef0f4' },
  emptyLink: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 14, paddingHorizontal: 14, height: 38, borderRadius: 19, backgroundColor: C.brandWeak },
  emptyLinkText: { fontSize: 14, color: C.brand, fontWeight: '700' },
  lostLink: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, marginTop: 4, borderRadius: 14, backgroundColor: C.brandWeak },
  lostLinkText: { flex: 1, fontSize: 14, color: C.brandInk, fontWeight: '600' },
  sheetLabel: { fontSize: 14.5, fontWeight: '700', color: C.ink2, marginTop: 12, marginBottom: 10 },
  sheetBtns: { flexDirection: 'row', gap: 8, marginTop: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginTop: 4 },
  gridCell: { width: '33.333%', alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: 16 },
});
