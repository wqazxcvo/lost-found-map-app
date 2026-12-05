// 카카오 지도 부품. 폰에서는 앱 안 웹 창(WebView), 웹 미리보기에서는 iframe 으로 열어요.

import { useEffect, useMemo, useRef } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { KAKAO_JS_KEY, MAP_SITE } from '../config';
import { mapHtml } from './mapHtml';

// data: { pins, fitKey, center, level, interactive, pickable, pick }
export default function KakaoMap({ data, onTap, onPick, style }) {
  const html = useMemo(() => mapHtml(KAKAO_JS_KEY), []);
  const ready = useRef(false);
  const latest = useRef(data);
  latest.current = data;
  const handlers = useRef({});
  handlers.current = { onTap, onPick };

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
    </View>
  );
}

// 보관함·직접 보관 물건을 지도 핀 목록으로
export function boxPins(boxes, counts, selected, tap = true) {
  return boxes.map((b) => ({ id: 'box:' + b.id, kind: 'box', lat: b.lat, lng: b.lng, label: b.short, count: counts?.[b.id] || 0, selected: b.id === selected, tap }));
}
