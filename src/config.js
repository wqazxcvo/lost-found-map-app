// 앱 설정 값을 모아 둔 곳이에요. (README.md 참고)

// Supabase 대시보드 > Project Settings > API 의 Project URL 과 publishable(anon) key.
// 비워 두면 "체험 모드"로 동작해요: 데이터가 이 폰 안에만 저장되고, 로그인 코드는 아무 숫자나 통과해요.
export const SUPABASE_URL = 'https://tvyqmldkhgwjhyedzihv.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_aOnrlIkfByq-RdJR7aTZvQ_3ByoV8xV';

// 카카오 디벨로퍼스 > 앱 키 > JavaScript 키
export const KAKAO_JS_KEY = '1980328739f1f37b957618c571962925';
// 카카오 지도는 "등록된 사이트 주소"에서만 열려요. 앱 안 지도는 이 주소에서 열린 것처럼 동작해요.
// (카카오 디벨로퍼스 > 플랫폼 > Web > JavaScript SDK 도메인에 등록된 주소여야 해요)
export const MAP_SITE = 'https://lost-found-map-nu.vercel.app';

// 로그인할 수 있는 학교 이메일
export const SCHOOL_DOMAIN = 'handong.ac.kr';
