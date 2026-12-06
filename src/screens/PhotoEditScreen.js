// 사진 편집: 고른 사진을 바로 올리지 않고, 먼저 자르고(크기 고르기) 가릴 곳을 모자이크한 뒤 "완료"를 눌러야 넣어요.
// - 자르기: 비율(자유·1:1·4:3·3:4)을 고르고, 모서리를 끌면 크기가, 가운데를 끌면 위치가 바뀌어요.
// - 모자이크: 손가락으로 문지른 칸이 모자이크돼요. 두 손가락으로 벌리면 확대, 왼쪽 막대로 붓 굵기 조절.
// 모자이크가 있으면 화면에 보이는 결과를 그대로 사진으로 찍어서(react-native-view-shot) 저장해요.

import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useApp } from '../AppContext';
import { useInsets } from '../lib/insets';
import { MAX_SIDE, shrink } from '../lib/photo';
import { Btn, Chip, Header, Ionicons } from '../components/ui';
import { C } from '../theme';

const RATIOS = [
  { id: 'free', label: '자유', r: null },
  { id: '1:1', label: '1:1', r: 1 },
  { id: '4:3', label: '4:3', r: 4 / 3 },
  { id: '3:4', label: '3:4', r: 3 / 4 },
];
const COLS = 32; // 모자이크 칸: 가로로 몇 칸
const MIN = 60; // 자르기 틀 최소 크기
const GRAB = 34; // 모서리를 잡았다고 볼 거리
const ZOOM = 24; // 모자이크 칸을 한 색으로 채우려고 작은 사진을 몇 배로 늘릴지
const MAX_Z = 5; // 최대 확대 배율
const BRUSH_MIN = 5; // 붓 반지름 (화면 기준, 가장 가늘게)
const BRUSH_MAX = 42; // 붓 반지름 (가장 굵게)
const SLIDER_H = 220; // 굵기 막대 길이

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

export default function PhotoEditScreen({ asset, onDone }) {
  const { nav, toast } = useApp();
  const insets = useInsets();
  const [mode, setMode] = useState('crop'); // 'crop' | 'mosaic'
  const [area, setArea] = useState(null); // 사진을 놓는 칸의 크기
  const [ratio, setRatio] = useState('free');
  const [crop, setCrop] = useState(null); // 화면 위 사진 기준 { x, y, w, h }
  const [cells, setCells] = useState({}); // 모자이크한 칸들 { 'c,r': true }
  const [erase, setErase] = useState(false);
  const [brushV, setBrushV] = useState(0.45); // 붓 굵기 0(가늘게)~1(굵게)
  const [sizing, setSizing] = useState(false); // 굵기 막대를 움직이는 중 (미리보기 동그라미)
  const [view, setView] = useState({ z: 1, tx: 0, ty: 0 }); // 확대 배율과 옮긴 거리
  const [small, setSmall] = useState(null); // 아주 작게 줄인 사진 (모자이크 무늬)
  const [saving, setSaving] = useState(false);
  const canvas = useRef(null);
  const origin = useRef({ x: 0, y: 0 });
  const shot = useRef(null);
  const cellsRef = useRef(cells);
  cellsRef.current = cells;

  const iw = asset.width || 1;
  const ih = asset.height || 1;
  const rows = Math.max(1, Math.round((ih / iw) * COLS));
  const fit = area ? Math.min(area.w / iw, area.h / ih) : 0;
  const dw = iw * fit;
  const dh = ih * fit;
  const ox = area ? (area.w - dw) / 2 : 0;
  const oy = area ? (area.h - dh) / 2 : 0;
  const cw = dw / COLS;
  const ch = dh / rows;
  const brush = BRUSH_MIN + brushV * (BRUSH_MAX - BRUSH_MIN);

  // 모자이크 무늬: 사진을 가로 COLS칸으로 아주 작게 줄여 두고, 칸마다 크게 늘려 보여 줘요
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const img = await ImageManipulator.manipulate(asset.uri).resize({ width: COLS, height: rows }).renderAsync();
        const out = await img.saveAsync({ format: SaveFormat.PNG });
        if (!off) setSmall(out.uri);
      } catch {
        // 무늬를 못 만들면 회색 칸으로 가려요
      }
    })();
    return () => {
      off = true;
    };
  }, [asset.uri, rows]);

  // 처음엔 사진 전체
  useEffect(() => {
    if (area && !crop) setCrop({ x: 0, y: 0, w: dw, h: dh });
  }, [area, crop, dw, dh]);

  const pickRatio = (id) => {
    setRatio(id);
    const r = RATIOS.find((x) => x.id === id).r;
    if (!r) return setCrop({ x: 0, y: 0, w: dw, h: dh });
    let w = dw;
    let h = w / r;
    if (h > dh) {
      h = dh;
      w = h * r;
    }
    setCrop({ x: (dw - w) / 2, y: (dh - h) / 2, w, h });
  };

  // 확대했을 때 사진 밖으로 너무 밀려나지 않게
  const fixView = (z, tx, ty) => {
    const zz = clamp(z, 1, MAX_Z);
    const mx = ((zz - 1) * dw) / 2;
    const my = ((zz - 1) * dh) / 2;
    return { z: zz, tx: clamp(tx, -mx, mx), ty: clamp(ty, -my, my) };
  };
  const zoomBy = (k) => setView((v) => fixView(v.z * k, (v.tx * clamp(v.z * k, 1, MAX_Z)) / v.z, (v.ty * clamp(v.z * k, 1, MAX_Z)) / v.z));

  const switchMode = (m) => {
    setMode(m);
    if (m === 'crop') setView({ z: 1, tx: 0, ty: 0 });
  };

  // 손가락 움직임은 최신 값을 봐야 해서 ref에 담아 둬요
  const live = useRef({});
  live.current = { mode, crop, dw, dh, cw, ch, ox, oy, rows, erase, ratio, view, brush, fixView };
  const drag = useRef(null);

  // 화면(캔버스) 위 점 → 확대 전 사진 위 점
  const toPhoto = (sx, sy) => {
    const L = live.current;
    const { z, tx, ty } = L.view;
    return { x: (sx - L.ox - L.dw / 2 - tx) / z + L.dw / 2, y: (sy - L.oy - L.dh / 2 - ty) / z + L.dh / 2 };
  };
  const touchesOf = (e) => {
    const t = e.nativeEvent.touches && e.nativeEvent.touches.length ? e.nativeEvent.touches : [e.nativeEvent];
    return Array.from(t).map((p) => ({ x: p.pageX - origin.current.x, y: p.pageY - origin.current.y }));
  };

  // 붓 동그라미 안에 걸리는 칸을 모두 칠해요 (지우개면 지워요)
  const paintAt = (next, p) => {
    const L = live.current;
    const R = L.brush / L.view.z;
    let changed = false;
    for (let c = Math.floor((p.x - R) / L.cw); c <= Math.floor((p.x + R) / L.cw); c++)
      for (let r = Math.floor((p.y - R) / L.ch); r <= Math.floor((p.y + R) / L.ch); r++) {
        if (c < 0 || r < 0 || c >= COLS || r >= L.rows) continue;
        const nx = clamp(p.x, c * L.cw, (c + 1) * L.cw);
        const ny = clamp(p.y, r * L.ch, (r + 1) * L.ch);
        if (Math.hypot(p.x - nx, p.y - ny) > R) continue;
        const k = c + ',' + r;
        if (L.erase ? next[k] : !next[k]) {
          if (L.erase) delete next[k];
          else next[k] = true;
          changed = true;
        }
      }
    return changed;
  };
  // 지난 점에서 이번 점까지 빈틈없이 칠해요
  const stroke = (from, to) => {
    const L = live.current;
    const step = Math.max(Math.min(L.cw, L.ch) / 2, 1);
    const n = from ? Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / step) : 0;
    setCells((old) => {
      const next = { ...old };
      let changed = false;
      for (let i = 0; i <= n; i++) {
        const t = n ? i / n : 1;
        const p = from ? { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t } : to;
        if (paintAt(next, p)) changed = true;
      }
      return changed ? next : old;
    });
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const L = live.current;
          const [t0] = touchesOf(e);
          const p = toPhoto(t0.x, t0.y);
          if (L.mode === 'mosaic') {
            drag.current = { kind: 'paint', before: cellsRef.current, last: p };
            return stroke(null, p);
          }
          const k = L.crop;
          if (!k) return;
          const corners = { tl: [k.x, k.y], tr: [k.x + k.w, k.y], bl: [k.x, k.y + k.h], br: [k.x + k.w, k.y + k.h] };
          const hit = Object.keys(corners).find((n) => Math.hypot(p.x - corners[n][0], p.y - corners[n][1]) < GRAB);
          if (hit) drag.current = { kind: hit, start: { ...k } };
          else if (p.x > k.x && p.x < k.x + k.w && p.y > k.y && p.y < k.y + k.h) drag.current = { kind: 'move', start: { ...k } };
          else drag.current = null;
        },
        onPanResponderMove: (e, g) => {
          const d = drag.current;
          if (!d) return;
          const L = live.current;
          const ts = touchesOf(e);

          // 모자이크: 두 손가락이면 확대·이동
          if (L.mode === 'mosaic' && ts.length >= 2) {
            const mid = { x: (ts[0].x + ts[1].x) / 2, y: (ts[0].y + ts[1].y) / 2 };
            const dist = Math.max(Math.hypot(ts[0].x - ts[1].x, ts[0].y - ts[1].y), 1);
            if (d.kind !== 'pinch') {
              // 두 번째 손가락이 닿기 전에 칠해진 칸은 되돌려요
              if (d.kind === 'paint') setCells(d.before);
              drag.current = { kind: 'pinch', dist, z: L.view.z, u: toPhoto(mid.x, mid.y) };
              return;
            }
            const z = clamp(d.z * (dist / d.dist), 1, MAX_Z);
            // 처음 집은 사진 위 점이 손가락 가운데에 그대로 있도록 옮겨요
            const tx = mid.x - L.ox - L.dw / 2 - z * (d.u.x - L.dw / 2);
            const ty = mid.y - L.oy - L.dh / 2 - z * (d.u.y - L.dh / 2);
            return setView(L.fixView(z, tx, ty));
          }
          if (d.kind === 'pinch') return;
          if (d.kind === 'paint') {
            const p = toPhoto(ts[0].x, ts[0].y);
            stroke(d.last, p);
            d.last = p;
            return;
          }

          const s0 = d.start;
          if (d.kind === 'move') {
            return setCrop({ ...s0, x: clamp(s0.x + g.dx, 0, L.dw - s0.w), y: clamp(s0.y + g.dy, 0, L.dh - s0.h) });
          }
          // 모서리 끌기: 반대쪽 모서리는 그대로 두고 크기를 바꿔요
          const dirX = d.kind === 'tr' || d.kind === 'br' ? 1 : -1;
          const dirY = d.kind === 'bl' || d.kind === 'br' ? 1 : -1;
          const ax = dirX > 0 ? s0.x : s0.x + s0.w;
          const ay = dirY > 0 ? s0.y : s0.y + s0.h;
          const px = (dirX > 0 ? s0.x + s0.w : s0.x) + g.dx;
          const py = (dirY > 0 ? s0.y + s0.h : s0.y) + g.dy;
          const maxW = dirX > 0 ? L.dw - ax : ax;
          const maxH = dirY > 0 ? L.dh - ay : ay;
          let w = Math.max(dirX * (px - ax), MIN);
          let h = Math.max(dirY * (py - ay), MIN);
          const r = RATIOS.find((x) => x.id === L.ratio).r;
          if (r) {
            w = Math.min(Math.max(w, h * r), maxW, maxH * r);
            h = w / r;
          } else {
            w = Math.min(w, maxW);
            h = Math.min(h, maxH);
          }
          setCrop({ x: dirX > 0 ? ax : ax - w, y: dirY > 0 ? ay : ay - h, w, h });
        },
        onPanResponderRelease: () => (drag.current = null),
        onPanResponderTerminate: () => (drag.current = null),
      }),
    [],
  );

  // 왼쪽 굵기 막대: 동그라미를 위로 올리면 굵게, 내리면 가늘게
  const sizeStart = useRef(0);
  const sizePan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const v = clamp(1 - e.nativeEvent.locationY / SLIDER_H, 0, 1);
          sizeStart.current = v;
          setBrushV(v);
          setSizing(true);
        },
        onPanResponderMove: (e, g) => setBrushV(clamp(sizeStart.current - g.dy / SLIDER_H, 0, 1)),
        onPanResponderRelease: () => setSizing(false),
        onPanResponderTerminate: () => setSizing(false),
      }),
    [],
  );

  const count = Object.keys(cells).length;

  const done = async () => {
    if (!crop || saving) return;
    setView({ z: 1, tx: 0, ty: 0 });
    setSaving(true);
    try {
      // 원본 사진 픽셀 기준 자르기 칸
      const px = {
        originX: Math.max(0, Math.round(crop.x / fit)),
        originY: Math.max(0, Math.round(crop.y / fit)),
        width: Math.round(crop.w / fit),
        height: Math.round(crop.h / fit),
      };
      px.width = Math.min(px.width, iw - px.originX);
      px.height = Math.min(px.height, ih - px.originY);
      const whole = px.originX === 0 && px.originY === 0 && px.width >= iw - 1 && px.height >= ih - 1;

      let photo;
      if (!count) {
        photo = await shrink(asset, whole ? null : px);
      } else {
        // 모자이크가 있으면 화면에 보이는 결과(자른 칸)를 그대로 찍어요
        await new Promise((r) => setTimeout(r, 150));
        const k = Math.min(1, MAX_SIDE / Math.max(px.width, px.height));
        const outW = Math.round(px.width * k);
        const outH = Math.round(px.height * k);
        const uri = await captureRef(shot, { format: 'jpg', quality: 0.95, width: outW, height: outH });
        photo = await shrink({ uri, width: outW, height: outH });
      }
      onDone?.(photo);
      nav.back();
    } catch (e) {
      console.warn(e);
      toast('사진을 저장하지 못했어요. 다시 시도해 주세요.');
      setSaving(false);
    }
  };

  // 모자이크 칸들 (사진 위 좌표 기준). dx, dy만큼 옮겨서 그려요
  const mosaic = (dx = 0, dy = 0) =>
    Object.keys(cells).map((key) => {
      const [c, r] = key.split(',').map(Number);
      return (
        <View key={key} style={{ position: 'absolute', left: c * cw - dx, top: r * ch - dy, width: cw + 0.6, height: ch + 0.6, overflow: 'hidden', backgroundColor: '#8a8a8a' }}>
          {/* 작은 사진의 점 하나를 아주 크게 늘려서, 칸 하나가 한 가지 색으로 꽉 차게 보여요 */}
          {small ? (
            <Image
              source={{ uri: small }}
              fadeDuration={0}
              style={{ position: 'absolute', left: -(c + 0.5) * cw * ZOOM + cw / 2, top: -(r + 0.5) * ch * ZOOM + ch / 2, width: dw * ZOOM, height: dh * ZOOM }}
            />
          ) : null}
        </View>
      );
    });

  const zoomed = view.z > 1.01;

  return (
    <View style={{ flex: 1, backgroundColor: '#111' }}>
      <Header title="사진 편집" onBack={nav.back} />

      <View style={s.tip}>
        <Ionicons name={mode === 'crop' ? 'crop-outline' : 'grid-outline'} size={16} color="#cfcfe0" />
        <Text style={s.tipText}>
          {mode === 'crop' ? '모서리를 끌면 크기, 가운데를 끌면 위치가 바뀌어요' : '가릴 곳을 문질러 주세요. 두 손가락으로 벌리면 확대돼요'}
        </Text>
      </View>

      <View style={{ flex: 1, margin: 12 }}>
        {/* 사진 */}
        <View
          ref={canvas}
          style={{ flex: 1, overflow: 'hidden' }}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setArea({ w: width, h: height });
            canvas.current?.measure?.((x, y, w, h, pageX, pageY) => (origin.current = { x: pageX, y: pageY }));
          }}
          {...pan.panHandlers}
        >
          {area && crop ? (
            <View
              pointerEvents="none"
              style={{ position: 'absolute', left: ox, top: oy, width: dw, height: dh, transform: [{ translateX: view.tx }, { translateY: view.ty }, { scale: view.z }] }}
            >
              {saving && count ? (
                // 저장할 때: 자른 칸만 담은 그림을 같은 자리에 그려서 그대로 찍어요
                <View ref={shot} collapsable={false} style={{ position: 'absolute', left: crop.x, top: crop.y, width: crop.w, height: crop.h, overflow: 'hidden', backgroundColor: '#000' }}>
                  <Image source={{ uri: asset.uri }} fadeDuration={0} style={{ position: 'absolute', left: -crop.x, top: -crop.y, width: dw, height: dh }} />
                  {mosaic(crop.x, crop.y)}
                </View>
              ) : (
                <>
                  <Image source={{ uri: asset.uri }} fadeDuration={0} style={{ width: dw, height: dh }} />
                  {mosaic()}
                  <CropFrame crop={crop} dw={dw} dh={dh} strong={mode === 'crop'} />
                </>
              )}
            </View>
          ) : (
            <ActivityIndicator color="#fff" style={{ marginTop: 40 }} />
          )}

          {/* 굵기 미리보기 */}
          {sizing && area ? (
            <View pointerEvents="none" style={[s.preview, { left: area.w / 2 - brush, top: area.h / 2 - brush, width: brush * 2, height: brush * 2, borderRadius: brush }]} />
          ) : null}
        </View>

        {mode === 'mosaic' ? (
          <>
            {/* 왼쪽 세로 굵기 막대 (위가 굵게, 아래가 가늘게) */}
            <View style={[s.slider, { top: '50%', marginTop: -SLIDER_H / 2 }]} {...sizePan.panHandlers}>
              <Wedge />
              <View pointerEvents="none" style={[s.knob, { top: (1 - brushV) * SLIDER_H - 13 }]} />
            </View>

            {/* 오른쪽 위 확대·축소 */}
            <View style={s.zoomBox}>
              <Pressable accessibilityLabel="확대" onPress={() => zoomBy(1.5)} style={s.zoomBtn}>
                <Ionicons name="add" size={22} color="#fff" />
              </Pressable>
              <Text style={s.zoomText}>{Math.round(view.z * 100)}%</Text>
              <Pressable accessibilityLabel="축소" onPress={() => zoomBy(1 / 1.5)} style={s.zoomBtn}>
                <Ionicons name="remove" size={22} color="#fff" />
              </Pressable>
            </View>
          </>
        ) : null}
      </View>

      {/* 도구 */}
      <View style={[s.tools, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
        <View style={s.modes}>
          <ModeBtn icon="crop-outline" label="자르기" on={mode === 'crop'} onPress={() => switchMode('crop')} />
          <ModeBtn icon="grid-outline" label="모자이크" on={mode === 'mosaic'} onPress={() => switchMode('mosaic')} />
        </View>

        <View style={s.opts}>
          {mode === 'crop' ? (
            RATIOS.map((r) => <Chip key={r.id} small label={r.label} on={ratio === r.id} onPress={() => pickRatio(r.id)} />)
          ) : (
            <>
              <Chip small icon="brush-outline" label="붓" on={!erase} onPress={() => setErase(false)} />
              <Chip small icon="eraser" iconSet={MaterialCommunityIcons} label="지우개" on={erase} onPress={() => setErase(true)} />
              {count ? <Chip small label="모두 지우기" onPress={() => setCells({})} /> : null}
              {zoomed ? <Chip small icon="contract-outline" label="원래 크기" onPress={() => setView({ z: 1, tx: 0, ty: 0 })} /> : null}
            </>
          )}
        </View>

        <View style={s.btns}>
          <Btn kind="ghost" label="취소" onPress={nav.back} style={{ flex: 1 }} />
          <Btn icon="checkmark" label="완료" loading={saving} onPress={done} style={{ flex: 2 }} />
        </View>
      </View>
    </View>
  );
}

// 굵기 막대 모양: 위는 둥글고 넓게, 아래로 갈수록 가늘게 (SVG로 매끄럽게 그려요)
function Wedge() {
  const W = 44;
  const top = 11; // 위쪽 반지름
  const cx = W / 2;
  const d = `M ${cx - top} ${top} A ${top} ${top} 0 0 1 ${cx + top} ${top} L ${cx + 1.2} ${SLIDER_H} Q ${cx} ${SLIDER_H + 2} ${cx - 1.2} ${SLIDER_H} Z`;
  return (
    <Svg pointerEvents="none" width={W} height={SLIDER_H + 4} style={{ position: 'absolute', top: 0 }}>
      <Defs>
        <LinearGradient id="wedgeFill" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity="0.95" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0.7" />
        </LinearGradient>
      </Defs>
      <Path d={d} fill="url(#wedgeFill)" stroke="rgba(0,0,0,0.28)" strokeWidth={1} />
    </Svg>
  );
}

// 자르기 틀: 바깥은 어둡게, 틀 안은 3x3 보조선, 네 모서리에 손잡이
function CropFrame({ crop, dw, dh, strong }) {
  const dim = strong ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.35)';
  const { x, y, w, h } = crop;
  return (
    <>
      <View style={[s.abs, { left: 0, top: 0, width: dw, height: y, backgroundColor: dim }]} />
      <View style={[s.abs, { left: 0, top: y + h, width: dw, height: dh - y - h, backgroundColor: dim }]} />
      <View style={[s.abs, { left: 0, top: y, width: x, height: h, backgroundColor: dim }]} />
      <View style={[s.abs, { left: x + w, top: y, width: dw - x - w, height: h, backgroundColor: dim }]} />
      {strong ? (
        <View style={[s.abs, s.frame, { left: x, top: y, width: w, height: h }]}>
          {[1, 2].map((i) => (
            <View key={'v' + i} style={[s.abs, s.guide, { left: (w * i) / 3, top: 0, width: 1, height: h }]} />
          ))}
          {[1, 2].map((i) => (
            <View key={'h' + i} style={[s.abs, s.guide, { top: (h * i) / 3, left: 0, height: 1, width: w }]} />
          ))}
          <View style={[s.handle, { left: -4, top: -4, borderLeftWidth: 4, borderTopWidth: 4 }]} />
          <View style={[s.handle, { right: -4, top: -4, borderRightWidth: 4, borderTopWidth: 4 }]} />
          <View style={[s.handle, { left: -4, bottom: -4, borderLeftWidth: 4, borderBottomWidth: 4 }]} />
          <View style={[s.handle, { right: -4, bottom: -4, borderRightWidth: 4, borderBottomWidth: 4 }]} />
        </View>
      ) : null}
    </>
  );
}

function ModeBtn({ icon, label, on, onPress }) {
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={onPress} style={[s.mode, on && s.modeOn]}>
      <Ionicons name={icon} size={19} color={on ? '#fff' : C.ink2} />
      <Text style={[s.modeText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingTop: 10 },
  tipText: { flex: 1, color: '#cfcfe0', fontSize: 13.5 },
  abs: { position: 'absolute' },
  frame: { borderWidth: 1.5, borderColor: '#fff' },
  guide: { backgroundColor: 'rgba(255,255,255,0.35)' },
  handle: { position: 'absolute', width: 22, height: 22, borderColor: '#fff' },
  preview: { position: 'absolute', borderWidth: 2, borderColor: '#fff', backgroundColor: 'rgba(255,255,255,0.25)' },
  slider: { position: 'absolute', left: 6, width: 44, height: SLIDER_H, alignItems: 'center' },
  knob: { position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(0,0,0,0.25)', elevation: 4, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  zoomBox: { position: 'absolute', right: 0, top: 0, alignItems: 'center', borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.55)', paddingVertical: 4 },
  zoomBtn: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  zoomText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  tools: { backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 14 },
  modes: { flexDirection: 'row', gap: 8, backgroundColor: '#ebebf2', borderRadius: 14, padding: 4 },
  mode: { flex: 1, height: 40, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  modeOn: { backgroundColor: C.brand },
  modeText: { fontSize: 14.5, fontWeight: '700', color: C.ink2 },
  opts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, minHeight: 34 },
  btns: { flexDirection: 'row', gap: 8, marginTop: 14 },
});
