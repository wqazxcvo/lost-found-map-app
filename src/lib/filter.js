// 찾기 화면과 "지도 크게 보기" 화면이 같이 쓰는 걸러내기 규칙

import { BOXES, catLabel } from '../catalog';
import { isDone, isVisible, today } from '../store';
import { boxPins } from '../components/KakaoMap';

// keep: 'all' 전체 | 'box' 보관함에 있는 물건 | 'self' 주운 분이 직접 보관
export const KEEPS = [
  { id: 'all', label: '전체' },
  { id: 'box', label: '보관함에 있는 물건' },
  { id: 'self', label: '주운 분이 직접 보관' },
];

// done: true면 아직 있는 물건 대신 주인이 찾아간 물건을 걸러요
export function filterItems(items, { cat, days, keep, done }) {
  return items.filter(
    (i) =>
      (done ? isDone(i) : isVisible(i)) &&
      (!cat || i.category === cat) &&
      (!days || (i.foundOn || '') >= today(days - 1)) &&
      (keep === 'box' ? i.keeping !== 'self' : keep === 'self' ? i.keeping === 'self' : true),
  );
}

// 지도 핀: 보관함마다 몇 개 있는지 + 직접 보관 중인 물건은 주운 곳에 점으로
export function mapPins(items, selectedBox) {
  const counts = {};
  items.forEach((i) => i.keeping !== 'self' && (counts[i.boxId] = (counts[i.boxId] || 0) + 1));
  const dots = items
    .filter((i) => i.keeping === 'self' && i.foundLat)
    .map((i) => ({ id: 'item:' + i.id, kind: 'dot', lat: i.foundLat, lng: i.foundLng, label: catLabel(i), tap: true }));
  return [...boxPins(BOXES, counts, selectedBox), ...dots];
}

export const inBox = (items, box) => items.filter((i) => i.keeping !== 'self' && i.boxId === box);
