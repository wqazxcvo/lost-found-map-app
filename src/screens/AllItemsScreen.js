// 등록된 분실물 전체 보기: 품목으로 거르고, "보관 중" / "찾아감"을 나눠서 볼 수 있어요.

import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppContext';
import { CATEGORIES } from '../catalog';
import { filterItems } from '../lib/filter';
import { Chip, Empty, Header, ItemRow } from '../components/ui';
import { C, R } from '../theme';

const CAT_ROW = [{ id: null, label: '전체', icon: 'apps-outline' }, ...CATEGORIES];

export default function AllItemsScreen({ cat: startCat = null }) {
  const { data, nav, refresh } = useApp();
  const [cat, setCat] = useState(startCat);
  const [view, setView] = useState('open'); // 'open' 보관 중 | 'done' 찾아감
  const [refreshing, setRefreshing] = useState(false);

  const openItems = useMemo(() => filterItems(data.items, { cat, keep: 'all' }), [data.items, cat]);
  const doneItems = useMemo(() => filterItems(data.items, { cat, keep: 'all', done: true }), [data.items, cat]);
  const list = view === 'open' ? openItems : doneItems;

  return (
    <View style={{ flex: 1 }}>
      <Header title="등록된 분실물 전체" onBack={nav.back} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cats}>
          {CAT_ROW.map((c) => (
            <Chip key={c.id || 'all'} small icon={c.icon} label={c.label} on={cat === c.id} onPress={() => setCat(c.id)} />
          ))}
        </ScrollView>
        <View style={s.seg}>
          {[
            ['open', '보관 중', openItems.length],
            ['done', '찾아감', doneItems.length],
          ].map(([id, label, n]) => (
            <Text key={id} onPress={() => setView(id)} style={[s.segBtn, view === id && s.segOn]}>
              {label} {n}
            </Text>
          ))}
        </View>
      </View>
      <FlatList
        data={list}
        keyExtractor={(it) => it.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}
        renderItem={({ item }) => <ItemRow item={item} onPress={() => nav.push('item', { id: item.id })} />}
        ListHeaderComponent={<Text style={s.note}>최근 30일 동안 등록된 물건이에요. 새로 등록된 순서예요.</Text>}
        ListEmptyComponent={<Empty icon="file-tray-outline" title={view === 'open' ? '보관 중인 물건이 없어요' : '아직 찾아간 물건이 없어요'} />}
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
      />
    </View>
  );
}

const s = StyleSheet.create({
  cats: { paddingHorizontal: 16, gap: 8, paddingVertical: 4 },
  seg: { flexDirection: 'row', marginHorizontal: 16, marginTop: 10, marginBottom: 6, backgroundColor: C.line, borderRadius: R, padding: 3 },
  segBtn: { flex: 1, textAlign: 'center', paddingVertical: 8, borderRadius: R - 3, fontSize: 14, fontWeight: '600', color: C.ink2, overflow: 'hidden' },
  segOn: { backgroundColor: C.card, color: C.brandInk },
  note: { fontSize: 12.5, color: C.muted, marginBottom: 8 },
});
