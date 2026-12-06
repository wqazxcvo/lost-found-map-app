// 여러 화면에서 같이 쓰는 작은 부품들 (버튼, 칩, 머리말, 빈 화면 등)

import { useState } from 'react';
import { ActivityIndicator, Dimensions, Image, Modal, Platform, StatusBar, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useInsets } from '../lib/insets';
import Ionicons from '@expo/vector-icons/Ionicons';
import { C, R, shadow } from '../theme';
import { catLabel, colorById, colorLabel, isPrivate, placeText } from '../catalog';
import { timeAgo } from '../util';
import { isDone } from '../store/common';

export { Ionicons };

export function Btn({ label, icon, onPress, kind = 'primary', disabled, loading, style, small, off }) {
  const k = S['btn_' + kind] || S.btn_primary;
  const t = S['btnText_' + kind] || S.btnText_primary;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={disabled || loading ? undefined : onPress}
      style={({ pressed }) => [S.btn, small && S.btnSmall, k, (disabled || off) && S.btnOff, pressed && { opacity: 0.85 }, style]}
    >
      {loading ? (
        <ActivityIndicator color={kind === 'primary' ? '#fff' : C.brand} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 19} color={t.color} /> : null}
          {label ? <Text style={[S.btnText, small && { fontSize: 14 }, t]}>{label}</Text> : null}
        </>
      )}
    </Pressable>
  );
}

export function IconBtn({ icon, onPress, label, color = C.ink, badge, size = 24 }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={({ pressed }) => [S.iconBtn, pressed && { backgroundColor: C.line }]}>
      <Ionicons name={icon} size={size} color={color} />
      {badge ? <View style={S.badgeDot} /> : null}
    </Pressable>
  );
}

export function Chip({ label, on, onPress, dot, small, icon, iconSet: Icon = Ionicons }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} style={[S.chip, small && S.chipSmall, on && S.chipOn]}>
      {dot !== undefined ? <ColorDot id={dot} /> : null}
      {icon ? <Icon name={icon} size={small ? 15 : 17} color={on ? '#fff' : C.brand} /> : null}
      <Text style={[S.chipText, small && { fontSize: 13 }, on && S.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function ColorDot({ id, size = 14 }) {
  const sw = colorById(id).swatch;
  if (!sw)
    return (
      <View style={[S.dot, { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', flexDirection: 'row' }]}>
        {['#f06292', '#ffd54f', '#4fc3f7', '#81c784'].map((c) => (
          <View key={c} style={{ flex: 1, backgroundColor: c }} />
        ))}
      </View>
    );
  return <View style={[S.dot, { width: size, height: size, borderRadius: size / 2, backgroundColor: sw }]} />;
}

// 화면 맨 위: 뒤로 버튼 + 제목
export function Header({ title, onBack, right }) {
  const insets = useInsets();
  return (
    <View style={[S.header, { paddingTop: insets.top + 6 }]}>
      {onBack ? <IconBtn icon="chevron-back" label="뒤로" onPress={onBack} /> : <View style={{ width: 40 }} />}
      <Text style={S.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      {right || <View style={{ width: 40 }} />}
    </View>
  );
}

export function Field({ title, optional, children, style }) {
  return (
    <View style={[S.field, style]}>
      <Text style={S.fieldTitle}>
        {title}
        {optional ? <Text style={S.optional}> 선택</Text> : null}
      </Text>
      {children}
    </View>
  );
}

export function Input(props) {
  return <TextInput placeholderTextColor={C.muted} {...props} style={[S.input, props.multiline && { minHeight: 72, textAlignVertical: 'top' }, props.style]} />;
}

export function Wrap({ children, style }) {
  return <View style={[S.wrap, style]}>{children}</View>;
}

export function HScroll({ children }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={S.hscroll}>
      {children}
    </ScrollView>
  );
}

export function Tag({ text, kind }) {
  const bg = kind === 'warn' ? C.warnWeak : kind === 'brand' ? C.brandWeak : kind === 'danger' ? C.dangerWeak : C.line;
  const fg = kind === 'warn' ? C.warn : kind === 'brand' ? C.brandInk : kind === 'danger' ? C.danger : C.ink2;
  return (
    <View style={[S.tag, { backgroundColor: bg }]}>
      <Text style={[S.tagText, { color: fg }]}>{text}</Text>
    </View>
  );
}

export function Note({ icon = 'lock-closed-outline', text, kind }) {
  const warn = kind === 'warn';
  return (
    <View style={[S.note, warn && { backgroundColor: C.warnWeak }]}>
      <Ionicons name={icon} size={18} color={warn ? C.warn : C.brandInk} />
      <Text style={[S.noteText, warn && { color: C.warn }]}>{text}</Text>
    </View>
  );
}

export function Thumb({ item, size = 64, style }) {
  if (item?.photoUrl) return <Image source={{ uri: item.photoUrl }} style={[{ width: size, height: size, borderRadius: 12, backgroundColor: C.line }, style]} />;
  return (
    <View style={[S.thumbPh, { width: size, height: size }, style]}>
      <Ionicons name={item && isPrivate(item.category) ? 'lock-closed-outline' : 'cube-outline'} size={size * 0.38} color={C.muted} />
    </View>
  );
}

export function ItemRow({ item, onPress, right }) {
  const done = isDone(item);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [S.row, done && S.rowDone, pressed && { opacity: 0.8 }]}>
      <Thumb item={item} />
      <View style={S.rowMain}>
        <View style={S.rowTitle}>
          <Text style={S.rowStrong}>{catLabel(item)}</Text>
          <ColorDot id={item.color} size={12} />
          <Text style={S.rowColor}>{colorLabel(item)}</Text>
        </View>
        <Text style={S.rowWhere} numberOfLines={1}>
          {placeText(item)}
        </Text>
        <Text style={S.rowWhen}>{timeAgo(item.createdAt)}</Text>
      </View>
      {right !== undefined ? right : done ? <Tag text="찾아감" /> : item.pendingClaimAt ? <Tag text="수령 확인 중" kind="warn" /> : null}
    </Pressable>
  );
}

export function Empty({ icon = 'search-outline', title, sub, action }) {
  return (
    <View style={S.empty}>
      <View style={S.emptyIco}>
        <Ionicons name={icon} size={26} color={C.brand} />
      </View>
      <Text style={S.emptyT}>{title}</Text>
      {sub ? <Text style={S.emptyS}>{sub}</Text> : null}
      {action || null}
    </View>
  );
}

export function Section({ title, count, children, right }) {
  return (
    <View style={S.section}>
      <View style={S.sectionHead}>
        <Text style={S.sectionTitle}>
          {title}
          {count ? <Text style={{ color: C.brand }}> {count}</Text> : null}
        </Text>
        {right || null}
      </View>
      {children}
    </View>
  );
}

// 화면 아래 고정 버튼 자리
export function Bottom({ children, style }) {
  const insets = useInsets();
  return <View style={[S.bottom, { paddingBottom: Math.max(insets.bottom, 12) + 4 }, style]}>{children}</View>;
}

// 아래에서 올라오는 선택 창 (필터, 전체 품목 등)
export function Sheet({ visible, title, onClose, children, footer }) {
  const insets = useInsets();
  // 창이 아래 버튼 바 뒤까지 그려지는 폰에서는 버튼 바 높이만큼 띄워요
  const navBar = Platform.OS === 'android' ? Math.max(0, Dimensions.get('screen').height - Dimensions.get('window').height - (StatusBar.currentHeight || 0)) : 0;
  const bottom = Math.max(insets.bottom, navBar, 12);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={S.sheetDim} onPress={onClose}>
        <Pressable style={[S.sheet, { paddingBottom: bottom + 8 }]} onPress={() => {}}>
          <View style={S.sheetGrip} />
          <View style={S.sheetHead}>
            <Text style={S.sheetTitle}>{title}</Text>
            <IconBtn icon="close" label="닫기" onPress={onClose} />
          </View>
          <ScrollView style={{ maxHeight: 460 }} contentContainerStyle={{ paddingBottom: 8 }}>
            {children}
          </ScrollView>
          {footer || null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// 누르면 아래에서 목록이 올라와서 하나 고르는 칸 (품목, 색상 등)
// options: [{ id, label, icon? }], dot: true면 왼쪽에 색 점을 그려요
export function Select({ title, placeholder, options, value, onChange, dot }) {
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.id === value);
  const lead = (o, on) => (dot ? <ColorDot id={o.id} size={18} /> : o.icon ? <Ionicons name={o.icon} size={20} color={on ? C.brand : C.ink2} /> : null);
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={({ pressed }) => [S.select, pressed && { opacity: 0.8 }]}>
        {cur ? lead(cur) : null}
        <Text style={[S.selectText, !cur && { color: C.muted, fontWeight: '500' }]}>{cur ? cur.label : placeholder}</Text>
        <Ionicons name="chevron-down" size={18} color={C.muted} />
      </Pressable>
      <Sheet visible={open} title={title} onClose={() => setOpen(false)}>
        <View style={S.optionGrid}>
          {options.map((o) => {
            const on = o.id === value;
            return (
              <Pressable
                key={o.id}
                onPress={() => {
                  onChange(o.id);
                  setOpen(false);
                }}
                style={({ pressed }) => [S.option, on && S.optionOn, pressed && { opacity: 0.7 }]}
              >
                {lead(o, on)}
                <Text style={[S.optionText, on && { color: C.brandInk, fontWeight: '700' }]}>{o.label}</Text>
                {on ? <Ionicons name="checkmark" size={20} color={C.brand} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}

// 섹션 오른쪽의 "전체 보기 →" 같은 작은 링크
export function MoreLink({ label, onPress }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} style={S.more}>
      <Text style={S.moreText}>{label}</Text>
      <Ionicons name="arrow-forward" size={15} color={C.brand} />
    </Pressable>
  );
}

export const S = StyleSheet.create({
  sheetDim: { flex: 1, backgroundColor: 'rgba(15,15,25,0.4)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 8, width: '100%', maxWidth: 520, alignSelf: 'center' },
  sheetGrip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: C.line, marginBottom: 6 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: C.ink },
  more: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  moreText: { fontSize: 14, color: C.brand, fontWeight: '600' },
  btn: { height: 52, borderRadius: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnSmall: { height: 38, borderRadius: 11, paddingHorizontal: 12 },
  btn_primary: { backgroundColor: C.brand },
  btn_ghost: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  btn_soft: { backgroundColor: C.brandWeak },
  btn_danger: { backgroundColor: C.card, borderWidth: 1, borderColor: '#f3c9c9' },
  btnText: { fontSize: 16, fontWeight: '700' },
  btnText_primary: { color: '#fff' },
  btnText_ghost: { color: C.ink },
  btnText_soft: { color: C.brandInk },
  btnText_danger: { color: C.danger },
  btnOff: { opacity: 0.45 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badgeDot: { position: 'absolute', top: 8, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: C.danger, borderWidth: 2, borderColor: '#fff' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  chipSmall: { height: 32, paddingHorizontal: 11 },
  chipOn: { backgroundColor: C.ink, borderColor: C.ink },
  chipText: { fontSize: 14.5, color: C.ink2, fontWeight: '600' },
  chipTextOn: { color: '#fff' },
  dot: { borderWidth: 1, borderColor: 'rgba(0,0,0,0.12)' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6, backgroundColor: C.bg },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: C.ink },
  field: { marginTop: 22 },
  fieldTitle: { fontSize: 15, fontWeight: '700', color: C.ink, marginBottom: 10 },
  optional: { fontSize: 13, fontWeight: '500', color: C.muted },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15.5, color: C.ink },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  selectText: { flex: 1, fontSize: 15.5, fontWeight: '600', color: C.ink },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '48.5%', height: 54, paddingHorizontal: 12, borderRadius: 12, backgroundColor: C.bg },
  optionOn: { backgroundColor: C.brandWeak },
  optionText: { flex: 1, fontSize: 15.5, color: C.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hscroll: { gap: 8, paddingHorizontal: 16 },
  tag: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, alignSelf: 'center' },
  tagText: { fontSize: 12.5, fontWeight: '700' },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: C.brandWeak, borderRadius: 12, padding: 12, marginTop: 14 },
  noteText: { flex: 1, fontSize: 13.5, lineHeight: 20, color: C.brandInk },
  thumbPh: { borderRadius: 12, backgroundColor: '#eeeef3', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: R, padding: 10, marginBottom: 8, ...shadow },
  rowDone: { opacity: 0.55 },
  rowMain: { flex: 1, gap: 1 },
  rowTitle: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowStrong: { fontSize: 16, fontWeight: '700', color: C.ink, marginRight: 2 },
  rowColor: { fontSize: 13.5, color: C.ink2 },
  rowWhere: { fontSize: 13.5, color: C.ink2 },
  rowWhen: { fontSize: 12.5, color: C.muted },
  empty: { alignItems: 'center', backgroundColor: C.card, borderRadius: R, paddingVertical: 28, paddingHorizontal: 20, ...shadow },
  emptyIco: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.brandWeak, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyT: { fontSize: 16.5, fontWeight: '700', color: C.ink, textAlign: 'center' },
  emptyS: { fontSize: 14, color: C.ink2, textAlign: 'center', marginTop: 6, lineHeight: 21 },
  section: { marginTop: 22 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: C.ink },
  bottom: { paddingHorizontal: 16, paddingTop: 10, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line },
});
