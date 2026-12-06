// 체험 모드와 Supabase 모드가 같이 쓰는 규칙이에요.

import { catLabel, colorLabel, placeText } from '../catalog';

export const DAY = 24 * 60 * 60 * 1000;

// 목록·지도에 보이는 물건: 아직 정리 안 됐고, 30일이 안 지났고,
// 수령 확인 요청 뒤 7일 동안 답이 없으면 자동으로 완료 처리돼 숨겨져요.
export function isVisible(it, now = Date.now()) {
  if (it.status !== 'open') return false;
  if (now - it.createdAt > 30 * DAY) return false;
  if (it.pendingClaimAt && now - it.pendingClaimAt > 7 * DAY) return false;
  return true;
}

// 주인이 찾아가서 정리된 물건 (글은 지우지 않고 기록으로 남겨요)
// 수령 확인 요청 뒤 7일 동안 답이 없어 자동 완료된 것도 포함해요.
export function isDone(it, now = Date.now()) {
  return it.status === 'done' || (it.status === 'open' && !!it.pendingClaimAt && now - it.pendingClaimAt > 7 * DAY);
}

export const sortNew = (a, b) => b.createdAt - a.createdAt;

// 같은 물건인지: 품목이 같고, 색이 같거나 "색 무관"으로 알림을 걸었을 때
export const matches = (lost, item) => lost.category === item.category && (lost.anyColor || lost.color === item.color);

export const matchBody = (it) => `${colorLabel(it)} ${catLabel(it)} · ${placeText(it)}`.trim();

// "오늘" 날짜 (YYYY-MM-DD, 한국 시간)
export function today(offsetDays = 0) {
  const d = new Date(Date.now() - offsetDays * DAY);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// base64 글자를 사진 파일 바이트로 바꿔요 (업로드용)
export function base64ToBytes(b64) {
  const bin = globalThis.atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export const randomId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
