# 분실물 지도 (안드로이드 앱 · Expo)

공학설계입문 8조. 주운 사람이 물건을 올리면, 잃어버린 사람이 지도에서 찾고 알림을 받는 앱이에요.
웹 시제품(`../lost-found-app`)을 진짜 앱으로 다시 만든 버전이에요.

## 지금 상태

- **설정 없이도 "체험 모드"로 돌아가요.** 데이터는 그 폰에만 저장되고, 로그인 코드는 숫자 6자리 아무거나 통과해요.
- 두 폰이 같은 데이터를 보고 푸시 알림을 주고받으려면 아래 **1~3단계**가 필요해요.
- `src/catalog.js`의 보관함 층·자리·운영 시간은 **확인 필요**예요. 직접 보고 고쳐 주세요.

## 기능

| 구분 | 기능 |
| --- | --- |
| MVP | 검색 · 품목 칩 · 카카오 지도(보관함별 개수) · 습득물 등록 · 알림 받기 · 사진으로 수령 확인(맞아요/아니에요) · 7일 자동 완료 · 30일 숨김 · 학생증/카드/신분증 사진 비공개 |
| 1순위 | 서버 공유(Supabase) · 진짜 푸시 알림 · 사진 저장소 · 보관함 운영 시간 · 신고(3번이면 숨김) · 한동대 이메일 인증 |
| 2순위 | 주운 곳 지도에 표시 · 주운 날짜와 기간 필터 · "색이 달라도 알림" · "제가 가지고 있어요"(직접 보관 + 전달 방법) · 사진 속 개인정보 안내 |

## 파일 설명

| 파일 | 하는 일 |
| --- | --- |
| `App.js` | 화면 이동(탭 + 쌓이는 화면), 데이터 불러오기, 알림, 팝업 |
| `src/screens/` | 화면들 (찾기, 주웠어요, 내 물건, 상세, 알림 받기, 찾아갔어요, 수령 확인, 로그인, 주운 곳 고르기) |
| `src/store/` | 데이터 저장 (`local.js` 체험 모드 / `supabase.js` 서버) |
| `src/components/KakaoMap.js` | 앱 안 작은 웹 창에 카카오 지도 띄우기 |
| `src/catalog.js` | 품목 · 색상 · 보관함 목록 |
| `src/config.js` | 키를 넣는 곳 |
| `supabase/setup.sql` | 서버 설정 전부 (표, 권한, 알림 보내기, 사진 저장소) |

## 1단계. Supabase 만들기 (무료)

1. https://supabase.com → **New project** (Region: Northeast Asia (Seoul))
   - 무료 요금제는 프로젝트를 2개까지만 만들 수 있어요. 꽉 찼으면 안 쓰는 프로젝트를 멈춰(Pause) 주세요.
2. 왼쪽 **SQL Editor → New query** → `supabase/setup.sql` 내용을 통째로 붙여 넣고 **Run**
3. **Authentication → Sign In / Providers → Email**: 켜져 있는지 확인해요.
4. **Authentication → Emails → Templates → Magic Link**의 본문에 코드가 나오게 바꿔요.
   - 예: `<h2>분실물 지도 인증 코드</h2><p>{{ .Token }}</p>`
5. **메일 발송 설정 (중요)**: Supabase 기본 메일은 한 시간에 몇 통밖에 못 보내요.
   **Authentication → Emails → SMTP Settings**에서 Gmail SMTP(앱 비밀번호) 같은 메일 서버를 연결해 주세요.
   ⚠️ 앱 비밀번호는 **비밀**이에요. Supabase 화면에만 직접 넣고, 채팅·깃허브에 올리지 마세요.
6. **Project Settings → API**의 `Project URL`과 `publishable(anon) key`를 `src/config.js`에 넣어요.
   (이 두 값은 앱 안에 들어가도 되는 공개용 값이에요.)

## 2단계. 푸시 알림 준비 (Firebase는 알림 배달에만 써요)

안드로이드 푸시는 구글 FCM을 거쳐야 해요.

1. https://console.firebase.google.com → 프로젝트 만들기 → **안드로이드 앱 추가**
   - 패키지 이름: `com.dohyewon.lostfoundmap`
2. 받은 `google-services.json`을 이 폴더에 넣고, `app.json`의 `android`에 `"googleServicesFile": "./google-services.json"`을 추가해요.
3. Firebase **프로젝트 설정 → 서비스 계정 → 새 비공개 키 생성** → JSON 파일
   ⚠️ 이 파일은 **비밀**이에요. https://expo.dev → 프로젝트 → **Credentials → Android → FCM V1 service account key**에만 올려요.

## 3단계. 앱 설치 파일(APK) 만들기

```bash
npx eas-cli build --platform android --profile preview
```

빌드가 끝나면 나오는 링크(또는 QR)로 두 폰에서 내려받아 설치해요.

## 내 컴퓨터에서 미리 보기

```bash
npx expo start --web --port 8760
```

카카오 지도는 등록된 주소(`http://localhost:8760`)에서만 열려서 포트를 8760으로 써요.
웹 미리보기에서는 푸시 알림이 안 되고, 지도를 마우스로 눌러도 "주운 곳"이 찍히지 않을 수 있어요(폰에서는 돼요).
