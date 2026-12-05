// 시간·날짜를 사람이 읽기 쉬운 글로 바꿔요.

import { josa } from './catalog';
import { today } from './store/common';

export function timeAgo(t) {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return '방금 전';
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}일 전`;
  return dateText(t);
}

export function dateText(t) {
  const d = new Date(t);
  const h = d.getHours();
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// '2026-12-01' → '오늘', '어제', '12월 1일'
export function dayText(ymd) {
  if (!ymd) return '';
  if (ymd === today(0)) return '오늘';
  if (ymd === today(1)) return '어제';
  if (ymd === today(2)) return '그저께';
  const [, m, d] = ymd.split('-').map(Number);
  return `${m}월 ${d}일`;
}

// ['사진','품목'] → '사진, 품목을 골라 주세요.'
export function pleaseChoose(list, verb = '골라 주세요.') {
  const last = list[list.length - 1];
  return `${list.join(', ')}${josa(last, '을', '를').slice(last.length)} ${verb}`;
}

// 주운 날 · 잃어버린 날 고르기
export const DAY_CHOICES = [
  { id: 0, label: '오늘' },
  { id: 1, label: '어제' },
  { id: 2, label: '그저께' },
  { id: 3, label: '3일 이상 전' },
];

// 찾기 화면 기간 필터
export const PERIODS = [
  { id: 'all', label: '전체 기간', days: null },
  { id: 'today', label: '오늘', days: 1 },
  { id: '3d', label: '3일 안', days: 3 },
  { id: '1w', label: '1주 안', days: 7 },
];
