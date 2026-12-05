// 카카오 지도 부품. 폰에서는 앱 안 웹 창(WebView), 웹 미리보기에서는 iframe 으로 열어요.

import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { WebView } from 'react-native-webview';
import { KAKAO_JS_KEY, MAP_SITE } from '../config';
import { useApp } from '../AppContext';
import { getMyLocation } from '../lib/location';
import { C } from '../theme';
import { mapHtml } from './mapHtml';

// data: { pins, fitKey, center, level, interactive, pickable, pick }
// locate: 오른쪽 아래(확대 막대 왼쪽)에 "내 위치" 버튼을 보여 줘요. 누르면 파란 점을 찍고 그곳으로 옮겨요.
// locateStyle: 버튼 자리를 화면마다 바꾸고 싶을 때 (예: 큰 지도에서는 오른쪽 끝)
// onLocate(위치): 내 위치를 찾았을 때 불러요 (예: 그 자리에 핀 찍기)
export default function KakaoMap({ data: given, onTap, onPick, onLocate, locate, locateStyle, style }) {
  const { toast } = useApp();
  const html = useMemo(() => mapHtml(KAKAO_JS_KEY), []);
  const [me, setMe] = useState(null);
  const [finding, setFinding] = useState(false);
  // 내 위치로 옮긴 뒤에는, 화면이 지도 범위를 새로 정하기 전까지 그 자리를 지켜요
  const [jump, setJump] = useState(null);
  const data = useMemo(() => {
    if (!given) return given;
    const d = me ? { ...given, me } : given;
    return jump && jump.base === given.fitKey ? { ...d, center: jump.at, level: 3, fitKey: jump.key } : d;
  }, [given, me, jump]);

  const ready = useRef(false);
  const latest = useRef(data);
  latest.current = data;
  const handlers = useRef({});
  handlers.current = { onTap, onPick };

  const findMe = async () => {
    if (finding) return;
    setFinding(true);
    try {
      const at = await getMyLocation();
      setMe(at);
      setJump({ at, base: given?.fitKey, key: 'me-' + Date.now() });
      onLocate?.(at);
    } catch (e) {
      toast(e.message || '내 위치를 찾지 못했어요.');
    } finally {
      setFinding(false);
    }
  };

  const locateBtn = locate ? (
    <Pressable accessibilityRole="button" accessibilityLabel="내 위치" onPress={findMe} style={({ pressed }) => [s.locate, locateStyle, pressed && { opacity: 0.8 }]}>
      {finding ? <ActivityIndicator size="small" color={C.brand} /> : <Ionicons name="locate" size={22} color={me ? '#1e88e5' : C.ink2} />}
    </Pressable>
  ) : null;

  const onMessage = (raw) => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m.type === 'ready') {
      ready.current = true;
      send(latest.current);
    } else if (m.type === 'tap') handlers.current.onTap?.(m.id);
    else if (m.type === 'pick') handlers.current.onPick?.({ lat: m.lat, lng: m.lng });
  };

  // ── 웹 미리보기 ──
  const frame = useRef(null);
  // ── 폰 ──
  const web = useRef(null);

  function send(d) {
    if (!ready.current || !d) return;
    const json = JSON.stringify(d);
    if (Platform.OS === 'web') frame.current?.contentWindow?.postMessage('kmapset:' + json, '*');
    else web.current?.injectJavaScript(`window.setData(${json});true;`);
  }

  useEffect(() => {
    send(data);
  }, [data]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const fn = (e) => {
      if (e.source !== frame.current?.contentWindow) return;
      if (typeof e.data === 'string' && e.data.startsWith('kmap:')) onMessage(e.data.slice(5));
    };
    window.addEventListener('message', fn);
    return () => window.removeEventListener('message', fn);
  }, []);

  if (Platform.OS === 'web') {
    return (
      <View style={[{ overflow: 'hidden', backgroundColor: '#eef0f4' }, style]}>
        <iframe ref={frame} srcDoc={html} title="지도" style={{ border: 0, width: '100%', height: '100%' }} />
        {locateBtn}
      </View>
    );
  }

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: '#eef0f4' }, style]}>
      <WebView
        ref={web}
        source={{ html, baseUrl: MAP_SITE }}
        originWhitelist={['*']}
        onMessage={(e) => onMessage(e.nativeEvent.data)}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        nestedScrollEnabled
        overScrollMode="never"
        setBuiltInZoomControls={false}
        style={{ flex: 1, backgroundColor: 'transparent' }}
      />
      {locateBtn}
    </View>
  );
}

const s = StyleSheet.create({
  locate: {
    position: 'absolute', bottom: 12, right: 54, width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
});

// 보관함·직접 보관 물건을 지도 핀 목록으로
export function boxPins(boxes, counts, selected, tap = true) {
  return boxes.map((b) => ({ id: 'box:' + b.id, kind: 'box', lat: b.lat, lng: b.lng, label: b.short, count: counts?.[b.id] || 0, selected: b.id === selected, tap }));
}
