# 아맞다 서버 (구글 로그인 · 데이터 동기화 · 텔레그램 알림봇)

앱을 닫아 둬도 리마인드 시각이 되면 텔레그램 메시지로 알려 주는 봇 서버입니다.
Cloudflare Workers(무료 플랜)에서 돌아갑니다.

## 동작 방식

1. 앱의 **설정 → 텔레그램 알림 → 연결**을 누르면 앱이 무작위 연결 코드를 만들고 `t.me/<봇>?start=<코드>`를 엽니다.
2. 텔레그램에서 **시작**을 누르면 봇 서버가 코드와 대화방을 묶어 저장합니다.
3. 앱은 할 일·업무방·루틴이 바뀔 때마다 알림 일정(보낼 시각, 문구, 링크 버튼)을 봇 서버에 올립니다.
   루틴처럼 반복되는 알림은 앞으로 7일 치를 미리 올립니다.
4. 봇 서버는 1분마다 시각이 된 알림을 텔레그램으로 보냅니다. 메시지 형식은 아래와 같고, 링크가 없는 줄은 빠집니다.
   ```
   [체크리스트 업무] 보고서 제출
   [마감기한] 10월 7일 (화) 18:00 (1시간 전)
   [업무링크] https://notion.so/...     ← 할 일이 속한 업무방에 등록한 링크
   ```
   메시지 아래에는 [📱 앱에서 보기] 버튼이 붙어, 누르면 텔레그램 안(미니앱)에서 그 할 일 화면이 바로 열립니다.
   구글은 텔레그램 안 브라우저 로그인을 막으므로, 텔레그램이 서명한 사용자 정보로 연결된 계정에 자동 로그인합니다. 텔레그램이 버튼 주소를 거부하면 글만 보냅니다.
5. **시스템 알림(Web Push)**: 앱의 **설정 → 시스템 알림 → [알림 허용]**을 누른 기기(PC 크롬, 안드로이드,
   iOS 16.4 이상에서 홈 화면에 추가한 앱)에는 같은 시각에 푸시 알림도 보냅니다. 누르면 그 할 일 화면이 열립니다.
   텔레그램 연결 여부와 상관없이 동작하고, 둘 다 켜 두면 둘 다 받습니다.
6. **끈질긴 알림**(설정에서 켜기/끄기, 기본 켬): [✅ 확인]을 누르거나 [📱 앱에서 보기]로 앱을 열 때까지
   5분마다 최대 3번 더 보냅니다(`🔁 다시 알림 (2/4)`). 앱에서 그 할 일·루틴을 완료해도 멈춥니다.

서버에 저장되는 것: 구글 계정(번호·이메일·이름), 로그인 세션(토큰의 해시), 계정별 앱 데이터(업무방·할 일·세부 항목·메모·루틴),
텔레그램 대화방 번호와 이름, 알림 일정(할 일 제목·마감 시각 문구).
텔레그램에서 `/stop`을 보내거나 앱에서 **연결 끊기**를 누르면 해당 데이터가 지워집니다.

## 처음 설치 (한 번만)

### 1. 텔레그램 봇 만들기
1. 텔레그램에서 [@BotFather](https://t.me/BotFather)와 대화를 시작하고 `/newbot`을 보냅니다.
2. 봇 이름(예: `아맞다 알림`)과 아이디(예: `amatda_alarm_bot`, `bot`으로 끝나야 함)를 정합니다.
3. BotFather가 알려 주는 **토큰**(`123456:ABC...`)을 복사해 둡니다. 토큰은 비밀번호와 같으니 다른 사람에게 보여 주지 마세요.

### 2. Cloudflare 준비
1. [Cloudflare](https://dash.cloudflare.com/sign-up)에 무료로 가입합니다.
2. 이 폴더에서 아래를 실행해 로그인합니다(브라우저가 열립니다).
   ```bash
   cd bot
   npm install
   npx wrangler login
   ```

### 3. 데이터베이스 만들기
```bash
npx wrangler d1 create amatda-bot
```
출력된 `database_id`를 `wrangler.toml`의 `database_id`에 넣고(다른 계정에 새로 설치할 때만), 표를 만듭니다.
```bash
npm run db:init
```

### 4. workers.dev 하위 도메인 등록 (계정당 한 번)
[Cloudflare 대시보드 → Workers](https://dash.cloudflare.com/?to=/:account/workers/onboarding)에서 하위 도메인(예: `amatda`)을 등록합니다.
봇 서버 주소가 `https://amatda-bot.<하위 도메인>.workers.dev`가 됩니다. 처음 등록하면 인증서 발급에 몇 분 걸립니다.

### 5. 봇 토큰 등록 후 배포
```bash
npx wrangler secret put BOT_TOKEN   # 1단계의 토큰을 붙여 넣기
npm run deploy
```
배포가 끝나면 `https://amatda-bot.<하위 도메인>.workers.dev` 주소가 나옵니다.

### 6. 텔레그램 웹훅 등록
브라우저로 `https://amatda-bot.<하위 도메인>.workers.dev/setup`을 엽니다. "✅ 텔레그램 웹훅 등록 완료"와 "버튼 누름 받기: 켜짐"이 나오면 끝입니다. "꺼짐"이면 배포가 퍼지는 중이니 잠시 뒤 다시 엽니다.
`/api/info`를 열면 봇 아이디를 확인할 수 있습니다.

### 7. 구글 로그인 설정
1. [Google Cloud Console → API 및 서비스 → 사용자 인증 정보](https://console.cloud.google.com/apis/credentials)에서
   **OAuth 클라이언트 ID**(유형: 웹 애플리케이션)를 만듭니다.
2. **승인된 리디렉션 URI**에 `https://amatda-bot.<하위 도메인>.workers.dev/auth/google/callback`을 추가합니다.
   (자바스크립트 원본은 필요 없습니다. 로그인은 서버가 처리합니다.)
3. OAuth 동의 화면이 '테스트' 상태면 **테스트 사용자**에 로그인할 구글 계정을 추가합니다.
4. 비밀값을 등록합니다. 클라이언트 보안 비밀번호는 비밀번호와 같으니 다른 사람에게 보여 주지 마세요.
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_ID       # ...apps.googleusercontent.com
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   npx wrangler secret put ALLOWED_EMAILS         # 로그인을 허용할 이메일, 쉼표로 구분
   npx wrangler secret put OWNER_EMAIL            # 로그인 도입 전 기기 데이터·텔레그램 연결을 넘겨받을 계정
   ```
   `ALLOWED_EMAILS`에 없는 계정은 로그인할 수 없고, 목록에서 빼면 이미 로그인한 기기도 바로 막힙니다.
5. 2차 비밀번호(PIN) 해시용 서버 비밀키를 무작위로 만들어 등록합니다(값을 따로 적어 둘 필요는 없습니다).
   ```bash
   node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64url'))" | npx wrangler secret put PIN_PEPPER
   ```
   이 값을 바꾸면 모든 사용자의 PIN이 맞지 않게 되니 한 번 등록한 뒤에는 바꾸지 마세요.

### 8. 시스템 알림(Web Push) 키 등록
휴대폰(홈 화면에 추가한 앱)·PC 크롬에 앱을 닫아 둬도 알림을 보내려면 VAPID 키 한 쌍이 필요합니다.
```bash
npm run vapid:keys                                # VAPID_PUBLIC_KEY=... / VAPID_PRIVATE_KEY=... 출력
npx wrangler secret put VAPID_PUBLIC_KEY          # 출력된 공개키 붙여 넣기
npx wrangler secret put VAPID_PRIVATE_KEY         # 출력된 비밀키 붙여 넣기 (다른 사람에게 보여 주지 마세요)
npx wrangler secret put VAPID_SUBJECT             # 연락처, 예: mailto:me@example.com
```
키를 바꾸면 기존 구독이 모두 무효가 되어 각 기기에서 [알림 허용]을 다시 눌러야 하니, 한 번 등록한 뒤에는 바꾸지 마세요.
키가 없으면 푸시만 꺼지고 나머지(텔레그램 등)는 그대로 동작합니다.

### 9. 앱에 서버 연결
`lib/config/bot_config.dart`에 배포 주소와 봇 아이디를 넣고 앱을 다시 배포합니다.
```dart
const kBotApiUrl = String.fromEnvironment('BOT_API_URL', defaultValue: 'https://amatda-bot.<하위 도메인>.workers.dev');
const kBotUsername = String.fromEnvironment('BOT_USERNAME', defaultValue: 'amatda_alarm_bot');
```

## 개발

```bash
npm test                     # 로직 단위 테스트
npx wrangler dev --local --test-scheduled   # 내 PC에서 서버 실행 (.dev.vars에 위 비밀값들의 테스트 값 필요)
npm run logs                 # 배포된 봇 서버 로그 보기
```

### 데이터베이스 변경 반영
표 구조를 바꿀 때는 `migrations/`에 다음 번호의 파일(예: `0017_xxx.sql`)을 추가합니다.
main에 머지되면 자동 배포가 **아직 적용하지 않은 파일만** 차례로 적용합니다 (적용 기록은 DB의 `d1_migrations` 표).
직접 적용할 때는:
```bash
npm run db:migrations        # 적용했는지 목록 보기
npm run db:migrate           # 아직 적용하지 않은 마이그레이션 적용
```
> 기존 DB를 이 방식으로 바꿀 때 **한 번만** `npm run db:baseline`을 실행해 이미 적용한 0001~0015를 기록해 둡니다.
> (안 하면 자동 배포가 0001부터 다시 실행하려다 실패하고, 배포는 진행되지 않습니다.)

## 자동 배포 (GitHub Actions)
main에 `bot/` 변경이 머지되면 `.github/workflows/deploy-bot.yml`이 **테스트 → 마이그레이션 → 배포 → 응답 확인**을 합니다.
PR에서는 `bot-test.yml`이 테스트와 배포 묶음 확인(`--dry-run`)만 합니다.

처음 한 번 준비:
1. Cloudflare 대시보드 → 프로필 → API Tokens → Create Token → **Edit Cloudflare Workers** 템플릿 선택
   → 권한에 `Account` · `D1` · `Edit` 추가 → 계정 리소스는 내 계정만 → 만들기
2. GitHub 저장소 → Settings → Secrets and variables → Actions → New repository secret
   - `CLOUDFLARE_API_TOKEN`: 1에서 만든 토큰
   - `CLOUDFLARE_ACCOUNT_ID`: `npx wrangler whoami`에 나오는 Account ID
3. `npm run db:baseline` (위 '데이터베이스 변경 반영' 참고, 한 번만)

비밀값(`BOT_TOKEN` 등)은 Cloudflare에 저장돼 있어 자동 배포가 건드리지 않습니다. 바꿀 때는 지금처럼 `npx wrangler secret put`을 씁니다.

되돌리기: `npx wrangler rollback` (직전 버전으로), 또는 Cloudflare 대시보드 → Workers → amatda-bot → Deployments.
DB는 Cloudflare D1의 시점 복원(Time Travel)으로 되돌립니다: `npx wrangler d1 time-travel restore amatda-bot --timestamp=<시각>`.

## 가입 방식·약관
- `wrangler.toml`의 `SIGNUP_MODE`: `invite`(기본)면 허용 이메일만, `open`이면 누구나 구글 계정으로 가입합니다. 바꾼 뒤 main에 머지하면 자동 배포됩니다.
- 이용약관·개인정보처리방침은 `web/terms.html`, `web/privacy.html` (앱 주소 뒤에 붙여 로그인 없이 열림).
- 약관 내용을 크게 바꾸면 `src/terms.js`의 `TERMS_VERSION`과 앱의 `kTermsVersion`(`lib/config/bot_config.dart`)을 함께 올립니다. 모든 사용자가 다음에 앱을 열 때 다시 동의합니다.

## 알림 발송량·요청 제한
- **발송 예산(`SEND_BUDGET`)**: 1분 작업 한 번에 쓸 외부 호출(텔레그램·푸시·노션) 수예요. 텔레그램 → 푸시 → 프로젝트 → 기한 지남 → 노션 순서로 나눠 쓰고, 남은 건 다음 1분에 보내요.
  - 무료 요금제는 실행 한 번에 외부 호출이 50건까지라 `45`(관리자 오류 알림 몫을 남김). 같은 1분에 알림이 40건 넘게 몰리면 뒤쪽은 1분씩 늦어요.
  - 유료 요금제(Workers Paid)로 바꾸면 `wrangler.toml`의 `SEND_BUDGET`을 `900` 정도로 올리고 main에 머지하세요.
- **중복 방지**: 보내기 전에 '보내는 중'(`claimed_at`, `push_claimed_at`)으로 표시해, 실행이 1분을 넘겨도 같은 알림을 두 번 보내지 않아요. 작업이 도중에 죽으면 2분 뒤 다시 보내요.
- **요청 횟수 제한** (`src/ratelimit.js`): 넘으면 429와 "요청이 너무 많아요" 안내를 돌려줘요. 확인에 실패하면 막지 않아요.
  - 엄격한 제한: 로그인·웹훅 등록·`/api/info`(IP마다)와 사진·사용자 찾기·노션 같은 무거운 요청(계정마다)은 1분 20회. DB(`rate_limits`)에서 세요. 한도는 `STRICT_LIMIT`.
  - 넉넉한 제한: IP마다 1분 300회, 계정마다 1분 120회 (`wrangler.toml`의 `[[ratelimits]]`, Cloudflare Rate Limiting). **무료 요금제에서는 실제로 막지 않는 것으로 보여요** (2026-12-10 확인: 1분 20회 설정에 134번 요청해도 통과). 유료로 바꾸거나 자체 도메인을 붙이면 다시 확인하세요.
- **정리**: 지난 알림, 60일 쓰지 않은 로그인, 만료된 일회용 값, 1시간 지난 요청 횟수 기록은 매시 정각에 지워요 (`src/cleanup.js`).

## 운영 감시
- **오류 알림:** 서버 오류(500)나 1분 작업(cron) 실패가 생기면 관리자(`OWNER_EMAIL`) 계정에 연결된 텔레그램으로 알립니다.
  같은 종류는 10분에 한 번만, 그사이 생긴 건수와 함께 알립니다 (`src/ops.js`).
- **오류 코드:** 사용자에게는 "서버 오류가 났어요 (코드: 7f3a2c)"처럼 보입니다. 같은 코드가 텔레그램 알림과 로그에 남습니다.
- **로그:** Cloudflare 대시보드 → Workers → amatda-bot → Logs에서 코드로 검색합니다. 실시간으로 보려면 `npm run logs`.
- **가동 확인:** `GET /api/health`가 cron이 5분 안에 돌았는지 알려 줍니다 (아니면 503).
  `.github/workflows/uptime.yml`이 15분마다 서버·cron·웹앱을 확인하고, 실패하면 GitHub이 메일을 보냅니다.

## 주소 목록

| 주소 | 설명 |
|---|---|
| `GET /auth/google/start?return=<앱 주소>` | 구글 로그인 시작 |
| `GET /auth/google/callback` | 구글이 돌려보내는 주소 → `<앱 주소>?login=<일회용 코드>` |
| `POST /auth/exchange` | 일회용 코드 → 로그인 토큰 |
| `POST /auth/telegram` | 텔레그램 미니앱 자동 로그인 (`{"initData": ...}`, 텔레그램 서명 확인 → 연결된 계정) |
| `GET /auth/me`, `POST /auth/logout` | 내 정보, 로그아웃 🔒 |
| `GET` / `PUT` / `DELETE /auth/pin` | PIN 상태 / 켜기·바꾸기 / 끄기 🔒 |
| `POST /auth/pin/verify` | PIN 확인 (5번 틀리면 1분, 다시 5번 틀리면 30분 잠금) 🔒 |
| `POST /auth/pin/reset/send`, `POST /auth/pin/reset` | 텔레그램 재설정 코드 보내기, 코드로 새 PIN 정하기 🔒 |
| `POST /api/sync` | 바뀐 데이터 올리기·받기 (업무방·할 일·세부 항목·메모·루틴) 🔒 |
| `POST /api/telegram/code` | 텔레그램 연결 코드 만들기 🔒 |
| `GET` / `DELETE /api/telegram` | 텔레그램 연결·끈질긴 알림 설정 확인 / 끊기 🔒 |
| `PUT /api/telegram/nag` | 끈질긴 알림 켜기·끄기 (`{"enabled": true}`) 🔒 |
| `PUT /api/reminders` | 알림 일정 전체 올리기 (텔레그램·푸시 공용, 텔레그램 연결 없이도 저장) 🔒 |
| `GET` / `PUT /api/profile` | 내 프로필 `{nickname, tag, bio, avatar}` / 바꿀 것만 보내기 (`avatar`: data URL 200KB 이하, `null`이면 삭제) 🔒 |
| `GET /api/notifications?device=<기기>` | 앱 알림함 최신 50개와 안 읽은 개수 (그 기기가 올린 변경은 제외) 🔒 |
| `POST /api/notifications/read` | 읽음 처리 (`{"ids": [...]}` 또는 `{"all": true, "device": ...}`) 🔒 |
| `GET /api/project-rooms?page=N`, `POST /api/project-rooms` | 내 프로젝트방 10개씩 + 받은 초대 / 방 만들기(만든 사람이 팀장) 🔒 |
| `GET` / `PUT` / `DELETE /api/project-rooms/:id` | 방 상세(초대받은 사람도 미리 보기) / 수정·삭제(팀장) 🔒 |
| `GET /api/users/lookup?handle=닉네임#1234` | 초대할 사람 찾기 🔒 |
| `POST /api/project-rooms/:id/invites`, `.../accept`, `.../decline` | 초대(팀장) / 수락·거절(초대받은 사람) 🔒 |
| `DELETE /api/project-rooms/:id/members/:userId` | 팀원 내보내기·초대 취소(팀장, 진행 중 업무는 담당자 없음으로) 🔒 |
| `POST /api/project-rooms/:id/projects`, `PUT`·`DELETE /api/projects/:id` | 프로젝트 추가·수정·삭제(팀장, `remindAt`: 리마인더 시각 최대 5개 → 팀장·진행 중 담당자에게 알림) 🔒 |
| `POST /api/projects/:id/tasks`, `PUT`·`DELETE /api/project-tasks/:id` | 세부업무 추가·수정·삭제(팀장, 담당자에게 알림) 🔒 |
| `POST /api/project-tasks/:id/complete` | 완료 보고 = 검토 요청(담당자 본인, 팀장에게 알림 / 팀장 본인 업무면 바로 최종완료) 🔒 |
| `POST /api/project-tasks/:id/cancel-review` | 검토 요청 취소 → 진행중 (담당자 본인) 🔒 |
| `POST /api/project-tasks/:id/approve`, `.../reject` | 최종완료(담당자 개인 할일에서 지움) / 반려(진행중으로), 담당자에게 알림 (팀장) 🔒 |
| `GET /api/push/key` | 푸시 구독용 서버 공개키 (`{"key": null}`이면 서버에 키가 없음) 🔒 |
| `POST` / `DELETE /api/push/subscribe` | 이 기기의 푸시 구독 저장(`{endpoint, keys: {p256dh, auth}}`) / 삭제(`{endpoint}`) 🔒 |
| `POST /api/reminders/ack` | 끈질긴 알림 끄기 (`{"ack": "<확인값>"}`, 앱의 [앱에서 보기]로 연 경우) 🔒 |
| `POST /telegram/webhook` | 텔레그램이 보내는 메시지 (`/start <코드>`, `/stop`, `/status`)와 [✅ 확인] 버튼 누름 |
| `GET /setup` | 텔레그램 웹훅·명령어 등록 (여러 번 호출해도 안전) |
| `GET /api/info` | 봇 아이디·이름 확인 |
| `GET /api/health` | 가동 확인: cron이 5분 안에 돌았으면 200, 아니면 503 |
| `POST /api/account/consent` | 이용약관·개인정보 수집 동의 (`{"version":1,"agree":true}`) 🔒 |
| `POST /api/account/delete` | 회원 탈퇴: 계정과 데이터 모두 삭제, 팀장인 방은 팀원에게 넘김 (`{"confirm":"탈퇴"}`) 🔒 |

🔒 `Authorization: Bearer <로그인 토큰>`이 필요합니다. PIN을 켠 계정은 그 로그인에서 PIN을 확인하기 전까지
`/api/...` 요청이 `423`(`pinRequired: true`)으로 거부됩니다.
