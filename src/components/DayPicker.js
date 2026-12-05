// 날짜 고르기: "오늘 · 어제 · 그저께" 빠른 버튼 + "달력에서 고르기"
// 값은 '2026-12-05' 같은 글자(YYYY-MM-DD)로 주고받아요. 앞으로의 날짜는 고를 수 없어요.

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { today } from '../store';
import { Chip, IconBtn, Sheet, Wrap } from './ui';
import { C } from '../theme';

const QUICK = [
  { label: '오늘', off: 0 },
  { label: '어제', off: 1 },
  { label: '그저께', off: 2 },
];
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const p2 = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${p2(m + 1)}-${p2(d)}`;

export default function DayPicker({ value, onChange, allowEmpty }) {
  const [open, setOpen] = useState(false);
  const quick = QUICK.map((q) => ({ ...q, ymd: today(q.off) }));
  const custom = value && !quick.some((q) => q.ymd === value);
  const [, m, d] = custom ? value.split('-').map(Number) : [];

  return (
    <>
      <Wrap>
        {quick.map((q) => (
          <Chip key={q.label} label={q.label} on={value === q.ymd} onPress={() => onChange(allowEmpty && value === q.ymd ? null : q.ymd)} />
        ))}
        <Chip icon="calendar-outline" label={custom ? `${m}월 ${d}일` : '달력에서 고르기'} on={custom} onPress={() => setOpen(true)} />
      </Wrap>
      <Sheet visible={open} title="날짜 고르기" onClose={() => setOpen(false)}>
        <Calendar
          value={value}
          onPick={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}

function Calendar({ value, onPick }) {
  const now = today(0);
  const start = (value || now).split('-').map(Number);
  const [y, setY] = useState(start[0]);
  const [mo, setMo] = useState(start[1] - 1); // 0 = 1월
  const first = new Date(y, mo, 1).getDay();
  const days = new Date(y, mo + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const isThisMonth = ymd(y, mo, 1) >= now.slice(0, 8) + '01';

  const move = (n) => {
    const t = new Date(y, mo + n, 1);
    setY(t.getFullYear());
    setMo(t.getMonth());
  };

  return (
    <View>
      <View style={s.head}>
        <IconBtn icon="chevron-back" label="이전 달" onPress={() => move(-1)} />
        <Text style={s.month}>
          {y}년 {mo + 1}월
        </Text>
        {isThisMonth ? <View style={{ width: 40 }} /> : <IconBtn icon="chevron-forward" label="다음 달" onPress={() => move(1)} />}
      </View>
      <View style={s.row}>
        {WEEK.map((w, i) => (
          <Text key={w} style={[s.week, i === 0 && { color: C.danger }]}>
            {w}
          </Text>
        ))}
      </View>
      <View style={s.grid}>
        {cells.map((day, i) => {
          if (!day) return <View key={'b' + i} style={s.cell} />;
          const v = ymd(y, mo, day);
          const future = v > now;
          const on = v === value;
          return (
            <Pressable key={v} disabled={future} onPress={() => onPick(v)} style={s.cell} accessibilityLabel={`${mo + 1}월 ${day}일`}>
              <View style={[s.dayBox, on && s.dayOn, v === now && !on && s.dayToday]}>
                <Text style={[s.day, future && { color: '#cfd0d8' }, on && { color: '#fff', fontWeight: '800' }]}>{day}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  month: { fontSize: 17, fontWeight: '800', color: C.ink },
  row: { flexDirection: 'row' },
  week: { width: '14.2857%', textAlign: 'center', fontSize: 13, color: C.muted, fontWeight: '600', paddingVertical: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.2857%', height: 46, alignItems: 'center', justifyContent: 'center' },
  dayBox: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: C.brand },
  dayToday: { borderWidth: 1.5, borderColor: C.brand },
  day: { fontSize: 15.5, color: C.ink, fontWeight: '600' },
});
