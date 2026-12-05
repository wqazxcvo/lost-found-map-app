// 앱에서 고를 수 있는 "정해진 목록"이에요. 품목·색상·보관함을 바꾸려면 이 파일만 고치면 돼요.
// ⚠️ 품목·색상·보관함 id를 바꾸면 supabase/setup.sql 의 cat_label · color_label · place_label 도 같이 바꿔 주세요.

export const CATEGORIES = [
  { id: 'wallet', label: '지갑', icon: 'wallet-outline', words: ['지갑', '카드지갑', '반지갑', '장지갑'] },
  { id: 'earphone', label: '이어폰', icon: 'headset-outline', words: ['이어폰', '에어팟', '버즈', '헤드폰', '이어버드'] },
  { id: 'device', label: '휴대폰·전자기기', short: '휴대폰', icon: 'phone-portrait-outline', words: ['휴대폰', '핸드폰', '폰', '전자기기', '노트북', '태블릿', '아이패드', '충전기', '보조배터리', '워치'] },
  { id: 'key', label: '열쇠', icon: 'key-outline', words: ['열쇠', '자동차키', '차키', '카드키', '열쇠고리'] },
  { id: 'studentid', label: '학생증', icon: 'school-outline', words: ['학생증'], private: true },
  { id: 'card', label: '카드', icon: 'card-outline', words: ['카드', '체크카드', '신용카드', '교통카드'], private: true },
  { id: 'idcard', label: '신분증', icon: 'id-card-outline', words: ['신분증', '주민등록증', '운전면허증', '여권'], private: true },
  { id: 'bag', label: '가방', icon: 'bag-handle-outline', words: ['가방', '백팩', '파우치', '에코백'] },
  { id: 'tumbler', label: '텀블러', icon: 'cafe-outline', words: ['텀블러', '물병', '컵', '보온병'] },
  { id: 'etc', label: '기타', icon: 'ellipsis-horizontal-circle-outline', words: ['기타'] },
];

export const COLORS = [
  { id: 'black', label: '검정', swatch: '#1f1f23' },
  { id: 'white', label: '흰색', swatch: '#ffffff' },
  { id: 'gray', label: '회색', swatch: '#9a9ea8' },
  { id: 'brown', label: '갈색', swatch: '#8a5a3b' },
  { id: 'navy', label: '남색', swatch: '#24305e' },
  { id: 'etc', label: '기타', swatch: null }, // 무지개 점으로 그려요
];

// 보관함 목록. 좌표(lat 위도, lng 경도)는 카카오맵 장소 검색으로 찾은 건물 위치예요.
// ⚠️ floor(층)·spot(자리)·hours(운영 시간)는 "확인 필요"예요. 직접 가서 보고 고쳐 주세요.
export const BOXES = [
  { id: 'hakgwan', short: '학생회관', floor: '1층', spot: '분실물 보관함', hours: '확인 필요', lat: 36.1022983, lng: 129.3892694 },
  { id: 'library', short: '오석관', floor: '1층', spot: '안내데스크', hours: '확인 필요', lat: 36.1028121, lng: 129.3869979 },
  { id: 'hyundong', short: '현동홀', floor: '1층', spot: '행정실 앞', hours: '확인 필요', lat: 36.1041073, lng: 129.3885559 },
  { id: 'newton', short: '뉴턴홀', floor: '1층', spot: '로비', hours: '확인 필요', lat: 36.1032975, lng: 129.387057 },
  { id: 'nehemiah', short: '느헤미야홀', floor: '1층', spot: '로비', hours: '확인 필요', lat: 36.1038718, lng: 129.38699 },
].map((b) => ({ ...b, name: `${b.short} ${b.floor} ${b.spot}` }));

// 신고 이유
export const REPORT_REASONS = ['장난·허위 글이에요', '개인정보가 보여요', '부적절한 사진이에요', '이미 주인이 찾아갔어요'];

// 첫 화면에 아이콘으로 보여 줄 대표 품목 (나머지는 '전체 보기'에서)
export const TOP_CATEGORIES = ['wallet', 'earphone', 'device', 'key'];

export const catById = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
export const colorById = (id) => COLORS.find((c) => c.id === id) || COLORS[COLORS.length - 1];
export const boxById = (id) => BOXES.find((b) => b.id === id) || null;
export const isPrivate = (catId) => !!catById(catId).private;

// 화면에 보여 줄 품목·색 이름. "기타"를 고르고 직접 적었으면 적은 글자를 보여 줘요.
// 예: { category: 'etc', catEtc: '우산' } → '우산'
export const catLabel = (o) => (o?.category === 'etc' && o.catEtc ? o.catEtc : catById(o?.category).label);
export const colorLabel = (o) => (o?.color === 'etc' && o.colorEtc ? o.colorEtc : colorById(o?.color).label);

// 물건이 어디 있는지 한 줄로
export const placeText = (it) =>
  it.keeping === 'self' ? '주운 분이 직접 보관 중' : boxById(it.boxId)?.name || '보관함';
export const placeShort = (it) => (it.keeping === 'self' ? '직접 보관' : (boxById(it.boxId)?.short || '') + ' 보관함');

// 검색어를 정해진 품목으로 바꿔요. 못 찾으면 null.
export function matchCategory(text) {
  const q = text.replace(/\s/g, '').toLowerCase();
  if (!q) return null;
  for (const c of CATEGORIES) {
    if (c.label.replace(/[·\s]/g, '').includes(q)) return c;
    if (c.words.some((w) => w.includes(q) || q.includes(w))) return c;
  }
  return null;
}

// 받침에 따라 "이/가", "을/를"을 골라 줘요. 예: josa('지갑','이','가') → '지갑이'
export function josa(word, withBatchim, withoutBatchim) {
  const ch = word.charCodeAt(word.length - 1);
  if (ch < 0xac00 || ch > 0xd7a3) return word + withoutBatchim;
  return word + ((ch - 0xac00) % 28 ? withBatchim : withoutBatchim);
}
