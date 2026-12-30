# observerCAFE 모바일 앱 배포 가이드 (iOS App Store · Google Play)

**Mac이 없어도 OK!** GitHub Actions의 macOS 클라우드 러너에서 iOS 미서명 빌드 검증을 바로 돌릴 수 있고,
Apple Developer($99) 가입 후 시크릿 4개만 넣으면 **TestFlight 업로드까지 클라우드에서** 이어집니다.
(MacBook Pro + Xcode로 직접 빌드하는 방법도 그대로 정리해 두었습니다.)
웹 서비스(`https://observerless.github.io/observercafe/`)는 그대로 두고, 같은 화면을 **앱 안에 번들**로 담는
Capacitor 프로젝트입니다. Windows `.exe` · macOS `.dmg` 데스크톱 설치파일은 **`DESKTOP_DEPLOY.md`** 를 보세요.

- 대상 저장소: `observerless/observercafe` (루트에 `index.html`이 있는 정적 사이트)
- 앱 ID: `com.observercafe.app` · 앱 이름: `observerCAFE`
- 개인정보처리방침 URL: **`https://observerless.github.io/observercafe/privacy.html`**
- Capacitor 버전: **9.2.1** (CLI가 **Node.js 24 이상**을 요구합니다 · iOS 최소 16.0 · Android minSdk 26)
- 클라우드 워크플로: **`.github/workflows/ios-build.yml`** (iOS) · **`.github/workflows/desktop-build.yml`** (Windows·macOS 데스크톱)
- PWA 설치: 웹 상단 툴바·⚙️ 카페 설정의 **📲 앱 설치** 버튼(설치 안 된 브라우저에서만 노출, standalone·네이티브·Electron에서는 자동 숨김)

---

## 0. 준비물 체크리스트

| 준비물 | 비용 | 메모 |
|---|---|---|
| MacBook Pro + macOS | — | Xcode 설치용 |
| Xcode (App Store에서 설치) | 무료 | iOS 앱 빌드·서명·Archive |
| Node.js **24 이상** | 무료 | `node -v`가 `v24.0.0` 이상이어야 Capacitor 9 CLI가 실행됩니다 |
| Apple Developer Program | 연 **$99** | TestFlight·App Store 업로드에 필수. 개인(개인 사업자 아님) 계정도 가능 |
| Apple ID (2단계 인증 켜 둔 것) | — | Xcode 로그인·App Store Connect |
| Google Play Console (안드로이드만) | **$25** 1회 | 계정 이메일·결제 수단 등록 |
| Android Studio (안드로이드만) | 무료 | JDK 21 포함 |

> **지금 바로 할 수 있는 확인**: 브라우저에서 `https://observerless.github.io/observercafe/privacy.html`을 열어
> 화면이 뜨는지 확인하세요. (제출할 개인정보처리방침 주소입니다.)

### 0-1. 이번에 추가되는 파일

| 파일 | 역할 |
|---|---|
| `privacy.html` | 개인정보처리방침 (App Store·Play Store 제출용) |
| `package.json` · `package-lock.json` | Capacitor 패키지·단축 스크립트 (`npm run ios:sync` 등) — `npm ci` 재현용 잠금 파일 포함 |
| `capacitor.config.json` | appId·appName·webDir·플러그인 설정(StatusBar 크림 라이트) |
| `scripts/stage-www.mjs` | 앱이 쓰는 웹 자산만 `www/`로 모으는 스크립트 |
| `index.html` | 네이티브 브리지(`window.__seojaeNative`: 햅틱·공유·상태바·APNs 훅) + PWA `📲 앱 설치` 버튼·안내 모달 |
| `manifest.webmanifest` · `sw.js` | 설치 가능 PWA 조건 보강(`display_override`·`prefer_related_applications`·pass-through fetch 핸들러) |
| `.github/workflows/ios-build.yml` | **Mac 없이** iOS 미서명 빌드 검증 + (시크릿 등록 시) TestFlight 업로드 |
| `.github/workflows/desktop-build.yml` | Windows `.exe` · macOS `.dmg` 클라우드 빌드 |
| `desktop/main.js` · `desktop/package.json` · `desktop/build/icon.png` | Electron 데스크톱 래퍼(웹앱·iOS 세팅과 완전히 분리) |
| `DESKTOP_DEPLOY.md` | `.exe` / `.dmg` 내려받기·실행 경고 우회·빌드 안내 |
| `.gitignore` | `node_modules/`·`www/`·`ios/`·`android/`·`desktop/dist/`가 GitHub Pages에 올라가지 않게 |
| `MOBILE_DEPLOY.md` | 이 문서 |

### 0-4. ⭐ Mac 없이 GitHub Actions 클라우드로 iOS 빌드하기 (지금 바로 가능)

**지금(Apple Developer 가입 전)** 에도 돈 한 푼 없이 iOS 빌드가 깨지지 않는지 확인할 수 있습니다.

1. GitHub 저장소 `observerless/observercafe` → **Actions** 탭 → **iOS 클라우드 빌드 (Mac 없이)**
2. 오른쪽 **Run workflow** → `upload_testflight` 는 **체크하지 않은 채로** 초록색 **Run workflow** 클릭
3. `macos-15` 러너에서 자동으로 진행됩니다:
   `npm ci` → `node scripts/stage-www.mjs` → `npx cap add ios` → `npx cap sync ios` →
   Info.plist 마이크 권한 문구·수출 규정 추가 → **시뮬레이터 미서명 빌드** → **기기용 미서명 아카이브(`CODE_SIGNING_ALLOWED=NO`)** → 아티팩트 업로드
4. 10~15분 뒤 초록 체크 ✅ 가 뜨면 성공! 실패하면 해당 단계의 빨간 ❌ 로그를 펼쳐 원인을 확인합니다.

> 무료 공개 저장소는 GitHub Actions 표준 러너(포함 macOS)를 무료로 쓸 수 있습니다. 한도가 막히면 로그에 "minutes exhausted" 안내가 뜹니다.

### 0-5. Apple Developer($99) 가입 후 — 딱 3단계로 TestFlight까지

| 단계 | 할 일 |
|---|---|
| **1단계 · 가입** | <https://developer.apple.com/programs> 에서 Apple Developer Program(개인) 가입 — 연 $99 |
| **2단계 · 앱 등록 + API 키** | <https://appstoreconnect.apple.com> → 나의 앱 → + → 신규 앱(이름 `observerCAFE`, 번들 ID `com.observercafe.app`, SKU `observercafe-ios`). 그다음 **사용자 및 액세스 → 통합 → App Store Connect API → 팀 키 → +** 로 키(역할 Admin)를 만들고 `.p8` 파일을 내려받아요. |
| **3단계 · 시크릿 4개 + 워크플로 실행** | GitHub 저장소 → **Settings → Secrets and variables → Actions → New repository secret** 에 아래 4개를 등록하고, Actions → **iOS 클라우드 빌드** → Run workflow 에서 **`upload_testflight` 체크** 후 실행! |

**등록할 Secrets 4개** (이름을 정확히 맞춰 주세요):

| Secret 이름 | 어디서 얻나 |
|---|---|
| `APP_STORE_CONNECT_API_KEY` | 내려받은 `AuthKey_XXXXXXXX.p8` 파일을 메모장/텍스트 편집기로 열어 **내용 전체**를 붙여넣기 (`-----BEGIN PRIVATE KEY-----` 부터). base64로 인코딩해 넣어도 자동 인식합니다 |
| `APP_STORE_CONNECT_KEY_ID` | App Store Connect API 키 목록의 **키 ID** (예: `ABC12DEFGH`) |
| `APP_STORE_CONNECT_ISSUER_ID` | App Store Connect API 페이지 위쪽의 **Issuer ID** (UUID 모양) |
| `APPLE_TEAM_ID` | <https://developer.apple.com/account> → 멤버십 세부정보의 **Team ID** (10자리) |

- 워크플로는 Xcode 자동 서명(`-allowProvisioningUpdates`) + API 키 인증으로 서명 아카이브를 만들고
  `ExportOptions.plist`(`method: app-store-connect`, `destination: upload`)로 **App Store Connect → TestFlight 로 바로 업로드**합니다.
- 빌드 번호는 `github.run_number` 로 자동으로 올라가서 같은 버전을 여러 번 올려도 충돌하지 않습니다.
- 업로드 후 App Store Connect → 내 앱 → **TestFlight** 탭에서 처리(5~30분)를 기다린 뒤, iPhone의 **TestFlight** 앱으로 설치하세요.
- 참고: 클라우드 서명 빌드는 `ios/` 폴더를 매번 새로 만들기 때문에, 직접 Xcode에서 바꾼 설정(앱 아이콘·서명 팀 등)은
  워크플로의 Info.plist 단계에 반영하거나 `ios/`를 커밋하지 않고 유지합니다(현재 `.gitignore`에 `ios/` 포함).

### 0-6. 테스트 모드 안내

- 지금 코드의 네이티브 플러그인(햅틱·공유·상태바·APNs 훅)은 `window.Capacitor?.isNativePlatform?.()` 가드 아래에서만 동작하므로,
  **웹 브라우저(GitHub Pages)에는 아무런 영향이 없습니다.**
- 웹에서 쓰는 잠금화면 웹 푸시(VAPID)는 웹에서 그대로 유지되고, iOS 앱 안에서는 `PushNotifications`(APNs) 훅이 준비되어 있습니다.
  실제 APNs 키(App Store Connect API 키와는 별개인 **Apple Developer → Keys → APNs Auth Key**) 등록과 Worker 연동은 Apple Developer 가입 후 이어서 하면 됩니다.

### 0-2. 왜 `webDir`이 `.`이 아니라 `www`인가요?

Capacitor 9 CLI는 `webDir` 값으로 `.`·`./`를 **거부**합니다 (`"." is not a valid value for webDir`).
설령 복사되더라도 루트를 그대로 webDir로 두면 `node_modules/`·`ios/`·`android/`·`tools/`까지 앱 번들에 들어가
앱이 수백 MB로 불어납니다. 그래서 `scripts/stage-www.mjs`가 **앱이 실제로 쓰는 것만**
(`index.html`, `manifest.webmanifest`, `sw.js`, `privacy.html`, `images/`, `icons/`, `audio/`, `library/`)
`www/`로 복사하고, `capacitor.config.json`의 `webDir`은 `www`를 가리킵니다.

### 0-3. 원격 `server.url`은 쓰지 않습니다 (App Store 4.2)

`capacitor.config.json`에 `server.url: "https://observerless.github.io/observercafe/"`를 넣으면 개발은 편하지만
**웹사이트를 WebView로 띄우기만 한 앱**이 되어 App Store 심사 Guideline **4.2 (Minimum Functionality)** 리젝 사유
1순위가 됩니다. 또 네트워크가 없으면 아무것도 안 뜹니다. 이 프로젝트는 모든 자산을 앱 안에 번들하므로
인터넷이 없어도 원고 쓰기(기기 저장)와 기본 화면이 동작합니다. (4.2 대응은 8장 참고)

---

## 1. 저장소 받기 + Node.js 24 설치

터미널(Terminal.app)을 열고:

```bash
# 1) 작업 폴더 만들고 저장소 받기 (이미 받아 둔 폴더가 있으면 건너뛰세요)
mkdir -p ~/Developer && cd ~/Developer
git clone https://github.com/observerless/observercafe.git
cd observercafe

# 2) 이번에 추가한 파일이 루트에 있는지 확인
ls privacy.html package.json capacitor.config.json MOBILE_DEPLOY.md scripts/stage-www.mjs
```

Node 버전 확인:

```bash
node -v
```

`v24.0.0` 이상이 아니면 Homebrew로 Node 24를 설치합니다:

```bash
# Homebrew가 없다면 먼저 설치 (이미 있으면 건너뛰기)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Node 24 설치 (Apple Silicon 기준 경로)
brew install node@24
echo 'export PATH="/opt/homebrew/opt/node@24/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
node -v   # v24.x 확인
```

> 인텔 Mac이면 경로가 `/usr/local/opt/node@24/bin`입니다. `nvm`을 쓴다면 `nvm install 24 && nvm use 24`.

---

## 2. 패키지 설치 → `www/` 만들기 → iOS 프로젝트 생성

```bash
cd ~/Developer/observercafe

# 1) Capacitor 패키지 설치 (package.json 기준)
npm install

# 2) 앱 자산을 www/로 복사 (index.html·images·audio·library·privacy.html 등)
npm run www

# 3) iOS 네이티브 프로젝트 생성 — 처음 한 번만!
npx cap add ios
```

성공하면 `ios/App/App.xcodeproj`와 `ios/App/CapApp-SPM/Package.swift`가 생기고, 마지막에
`ios platform added!` / `copy ios` 메시지가 나옵니다.

- Capacitor 9.2.1은 **Swift Package Manager(SPM) 템플릿**으로 프로젝트를 만듭니다. **CocoaPods 설치는 필요 없습니다.**
- `npm run www`의 크기 안내가 `약 168 MB`로 나오는 이유는 서고의 잡지·신문 PDF(`library/`, 162 MB) 때문입니다.
  가벼운 테스트 빌드가 필요하면 `npm run www:lite`를 쓰세요(서고 열람은 그 빌드에서 빠집니다).
- 앞으로 `index.html`을 고칠 때마다: **`npm run ios:sync`** (= `npm run www && npx cap sync ios`)

---

## 3. Xcode 열고 서명·권한 설정

```bash
npx cap open ios
```

Xcode가 열리면 왼쪽 **Project navigator**(폴더 모양 아이콘)에서 맨 위 **App**을 클릭하고,
가운데 위 **TARGETS → App**을 선택한 뒤 아래 순서대로 설정합니다.

### 3-1. Signing & Capabilities 탭

1. **Automatically manage signing** 체크
2. **Team**: 본인 Apple ID(Apple Developer Program에 가입한 팀)를 선택
   - 무료 개인 Apple ID는 `Personal Team`으로 표시되며 **시뮬레이터까지만** 됩니다. TestFlight·App Store 업로드는 유료 개발자 계정이 필요합니다.
3. **Bundle Identifier**: `com.observercafe.app` (이미 누가 쓰는 이름이면 `com.observerless.observercafe`처럼 바꿉니다.
   바꿨다면 `capacitor.config.json`의 `appId`도 같은 값으로 고치고 `npm run ios:sync`를 다시 실행하세요.)
4. **Display Name**: `observerCAFE`
5. **Minimum Deployments**: iOS `16.0` (Capacitor 9 최소값 — 그대로 두세요)

### 3-2. Info.plist에 마이크 권한 문구·수출 규정 추가 (필수)

음성 대화가 마이크를 요청할 때 앱이 꺼지지 않게 하려면 마이크 사용 설명이 필요합니다.
Xcode 왼쪽에서 **App** → 가운데 **Info** 탭 → **Custom iOS Target Properties**에서 `+`를 눌러 추가하거나,
`ios/App/App/Info.plist`를 텍스트 편집기로 열어 `<dict>` 안에 아래 두 항목을 넣습니다.

```xml
<key>NSMicrophoneUsageDescription</key>
<string>카페 라운지의 음성 대화를 위해 마이크를 사용합니다.</string>
<key>ITSAppUsesNonExemptEncryption</key>
<false/>
```

- `NSMicrophoneUsageDescription`: 마이크 권한 팝업에 보이는 문구
- `ITSAppUsesNonExemptEncryption = false`: HTTPS(표준 암호화)만 쓰므로 업로드 때마다 나오는 수출 규정 질문을 건너뜁니다.

> **웹 푸시는 앱 안에서는 안 될 수 있습니다.** 지금 observerCAFE의 입장 알림은 브라우저의 **웹 푸시(VAPID)**를
> 쓰는데, iOS는 사파리에서 "홈 화면에 추가"한 PWA에서만 웹 푸시를 허용합니다. Capacitor 앱(WKWebView) 안에서는
> `PushNotifications` 플러그인으로 **APNs 네이티브 푸시**를 연결해야 잠금화면 알림이 동작합니다.
> 우선 빌드·심사에는 지장이 없으니, TestFlight에서 '이 기기에서 알림 받기' 동작을 확인해 보고 다음 단계로
> 연결하세요. (3장에서는 Push Notifications capability를 추가하지 않아도 됩니다.)

### 3-3. (선택) 아이콘·스플래시 바꾸기

- 앱 아이콘: `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` (1024×1024 PNG)를 observerCAFE 아이콘으로 교체
- 스플래시: `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732*.png` — 크림색 `#F4F3EF` 배경에 로고를 가운데 둔 이미지로 교체 (기본값도 크림색 배경으로 맞춰져 있습니다)

---

## 4. 시뮬레이터에서 먼저 실행

1. Xcode 상단 툴바의 기기 선택에서 **iPhone 16 Pro**(또는 최신 목록의 iPhone)를 고릅니다.
2. **⌘R** (또는 ▶︎ Run)로 실행합니다. 첫 빌드는 몇 분 걸립니다.

확인할 것:

- [ ] 첫 화면이 뜨고 1·2층 서재 좌석이 보인다
- [ ] `카페회원 등록 / 로그인` → 이메일·비밀번호로 로그인되고 좌석·원고가 동기화된다
- [ ] `B1` 지하 1층 도트 카페가 열리고 음료 주문·스몰 톡이 동작한다
- [ ] 음성 대화를 켜면 "카페 라운지의 음성 대화를 위해 마이크를 사용합니다." 권한 팝업이 뜬다 (시뮬레이터는 마이크가 안 될 수 있으니 5장 실기기에서 최종 확인)
- [ ] 글쓰기 → 원고 자동 저장, 내보내기(PDF 등) 동작
- [ ] 우체국(미래 우체국) 예약, 친구 패널이 열린다

화면이 하얗거나 에러가 나면: Xcode 하단 콘솔, 또는 Safari 메뉴 **개발자용 → 시뮬레이터 기기 이름 → observerCAFE** 에서 오류를 확인하세요. (Safari에 개발자용 메뉴가 없으면 Safari 설정 → 고급 → "개발자용 기능 표시" 켜기)

---

## 5. 실기기 테스트 (선택이지만 권장)

1. iPhone을 USB로 연결하고 "이 컴퓨터를 신뢰"를 누릅니다.
2. Xcode 상단 기기 목록에서 내 iPhone을 고르고 **⌘R**.
3. 첫 실행이 막히면 iPhone: **설정 → 일반 → VPN 및 기기 관리 → 개발자 앱**에서 본인 Apple 계정을 신뢰.
4. 확인: 로그인 유지, 다른 기기(또는 PC 웹)와 좌석 실시간 반영, **마이크 권한 + 음성 대화**, 알림 버튼 동작 여부.

---

## 6. App Store Connect 등록 → Archive → TestFlight

### 6-1. App Store Connect에 앱 만들기

<https://appstoreconnect.apple.com> → **나의 앱** → **+** → **신규 앱**:

| 항목 | 입력값 |
|---|---|
| 플랫폼 | iOS |
| 이름 | `observerCAFE` (이미 쓰는 이름이면 `observerCAFE — 서재 카페` 등으로) |
| 기본 언어 | 한국어 |
| 번들 ID | 3장에서 정한 것 (`com.observercafe.app`) |
| SKU | `observercafe-ios` (임의의 고유 문자열) |
| 사용자 액세스 | 전체 액세스 |

### 6-2-A. (Mac 없이) GitHub Actions로 TestFlight 업로드

[0-4 · 0-5](#0-4-⭐-mac-없이-github-actions-클라우드로-ios-빌드하기-지금-바로-가능) 를 따라
Secrets 4개를 등록한 뒤 **iOS 클라우드 빌드** 워크플로에서 `upload_testflight` 를 체크해 실행하면 끝입니다.
Mac이 있다면 아래 6-2를 그대로 따라 해도 됩니다.

### 6-2. Xcode에서 Archive → Upload

1. Xcode 상단 기기 선택을 **Any iOS Device (arm64)** 로 바꿉니다.
2. 메뉴 **Product → Archive** (빌드는 몇 분).
3. Organizer 창이 뜨면 **Distribute App** → **App Store Connect** → **Upload** → 서명 자동(Sign automatically) → **Upload**.
4. 업로드가 끝나면 App Store Connect → 내 앱 → **TestFlight** 탭에서 처리(Processing)를 5~30분 기다립니다.

### 6-3. TestFlight로 내 아이폰에 설치

1. TestFlight 탭 → **내부 테스트** → 테스트 그룹(예: `나`)을 만들고 본인 Apple ID를 추가.
2. 앱에서 **빌드 1.0 (1)** 옆 `+`로 테스트에 추가.
3. iPhone에 **TestFlight** 앱(App Store)을 설치하고, 초대 메일/링크를 열어 observerCAFE를 설치합니다.

---

## 7. App Store 심사 제출 체크리스트

### 7-1. 개인정보처리방침 URL (필수)

App Store Connect → 해당 앱 → **앱 정보 → 개인정보처리방침 URL**에 붙여넣기:

```
https://observerless.github.io/observercafe/privacy.html
```

미리 확인: 브라우저(아이폰 사파리)에서 열어 모바일에서 글씨가 잘 읽히고 가로 스크롤이 없는지 봅니다.

### 7-2. 앱 개인정보 보호(App Privacy) 설문 — privacy.html 기준

App Store Connect → **앱 개인정보 보호 → 시작하기**. privacy.html 내용과 **정확히 일치**해야 합니다.

**수집하는 데이터 (모두 "사용자에게 연결됨" = Yes, "추적에 사용" = No, 목적: 앱 기능 App Functionality):**

| Apple 분류 | 해당하는 정보 |
|---|---|
| 연락처 정보 → **이메일 주소** | 카페회원 가입 이메일, 미래 우체국 받는 주소 |
| 사용자 콘텐츠 → **사진 또는 동영상** | 프로필 사진(선택), 원고 그림 |
| 사용자 콘텐츠 → **기타 사용자 콘텐츠** | 원고, 책상 쪽지, 테이블 채팅, 농장 메모, 미래 편지 |
| 식별자 → **사용자 ID** | Firebase 계정 UID, 익명(게스트) UID |

**수집하지 않음(모두 No):** 위치, 연락처, 건강·피트니스, 금융 정보, 구입, 검색 기록, 브라우징 기록,
민감 정보, 진단(Diagnostics), 광고 데이터. **음성 데이터**는 실시간 전달만 하고 저장하지 않으므로 수집에 넣지 않습니다.
"데이터를 사용해 추적"은 전부 **아니오**, 제3자 판매 없음.

### 7-3. 심사 정보

- **연락처**: `observerkim503@gmail.com`
- **데모 계정**: 심사용 카페회원 계정 1개를 미리 만들어 두고, 앱 심사 메모(Notes)에 이메일·비밀번호를 적어 둡니다.
  "로그인 없이 게스트로도 모든 기능을 쓸 수 있고, 계정은 기기 간 동기화를 위한 선택 사항"이라고 메모에 함께 적으면 좋습니다.
- **심사 메모에 적을 기능 설명**: 실시간 좌석·음성 대화(WebRTC)·공동 집필·지하 1층 도트 카페·옥상 농장·미래 우체국·친구 입장 알림.

### 7-4. 나머지 정보

- 스크린샷: iPhone 6.9인치(1290×2796 등) 3~10장 — 시뮬레이터에서 **⌘S**로 저장, 실기기 캡처도 가능
- 앱 설명·키워드·지원 URL: `https://observerless.github.io/observercafe/`
- 연령 등급: 설문에서 **사용자 생성 콘텐츠(채팅)** 가 있음을 표시
- 광고 없음 · 인앱 결제 없음(무료)

---

## 8. App Store 4.2(최소 기능) 리젝 리스크와 대응

Apple Guideline **4.2 Minimum Functionality**: "웹사이트를 WebView로 감싼 앱, 기능이 웹과 다르지 않은 앱"은
거절됩니다. observerCAFE가 지금 위험한 이유와, 이번 세팅으로 이미 줄인 것, 심사 전에 더 할 수 있는 것입니다.

### 이번 세팅으로 이미 줄인 것

- ✅ **모든 자산을 앱 안에 번들** (`www/` → 앱에 복사, `server.url` 미사용) — 네트워크 없이도 원고 작성·기기 저장·기본 화면 동작
- ✅ **Capacitor 플러그인 실제 연동** — `index.html`의 경량 브리지 `window.__seojaeNative`가 **네이티브 앱 안에서만** 아래를 호출합니다(웹 브라우저에서는 no-op):
  1. **햅틱(`@capacitor/haptics`)**: 버튼·탭 가벼운 진동, 새 도장·S티어 수확·뽀모도로 집중 종료에 성공 피드백, 음료 주문에 중간 진동
  2. **네이티브 공유(`@capacitor/share`)**: 친구 초대 코드(`📤 공유` 버튼)와 원고 내보내기 창의 `📤 공유 시트`
  3. **상태바(`@capacitor/status-bar`)**: 따뜻한 카페 크림(라이트·세피아) ↔ 다크 테마 ↔ B1 히든 카페(#2F2018)에 맞춰 글자색·배경색 자동 전환
  4. **네이티브 푸시(`@capacitor/push-notifications`)**: 앱 실행 시 APNs 토큰 등록 훅·권한 확인을 안전하게 준비(APNs 키 등록 전에는 권한 팝업 없이 대기, 에러도 무시). 친구 패널의 '알림 받기'도 앱 안에서는 APNs 경로를 탑니다
- ✅ 스플래시(`@capacitor/splash-screen`)는 config(`launchShowDuration` 등)로 동작
- ✅ 오프라인 원고 작성(IndexedDB)·다크/라이트 테마·설치 가능 PWA(`📲 앱 설치`)·계정 삭제(회원 탈퇴) 등 앱다운 사용성

### 심사 전에 더 연결하면 좋은 것

- **APNs 키 등록 + Worker 연동**: Apple Developer 가입 후 APNs Auth Key를 만들어 `PushNotifications` 토큰을 기존 Cloudflare Worker와 잇면
  iOS 앱에서도 친구 입장·쪽지 알림이 잠금화면에 옵니다. (현재는 토큰 등록 훅까지 준비된 상태)
- **서고 PDF 용량 최적화**: 앱 크기 약 168 MB 중 서고 PDF가 162 MB입니다. 심사 지연을 줄이려면 `www:lite` 로 빌드하거나 서고를 원격 로딩으로 바꾸는 것을 검토하세요.

### 리젝을 받았을 때

- App Store Connect → 해당 빌드 → **App Review 정보 / Resolution Center**에서 사유를 확인합니다(빌드 번호와 함께 구체적으로 알려 줍니다).
- 4.2 리젝이면 Resolution Center에 ① 앱 안에 번들된 오프라인 사용성 ② 실시간 멀티플레이(좌석·음성·공동 집필·농장) ③
  네이티브 통합(햅틱·공유·푸시 등 실제 연결한 것)을 근거로 답변합니다.
- 답변으로 해결되지 않으면 네이티브 기능을 강화한 새 빌드(예: 1.0.1)로 재제출합니다.

### 함께 조심할 다른 리젝 사유

- **5.1.1(v) 계정 삭제**: 계정 생성 기능이 있는 앱은 **앱 안에서 계정 삭제 경로**를 제공해야 합니다.
  지금은 privacy.html에 이메일 접수 안내만 있으므로, 심사 전에 앱 안에 "계정 삭제" 버튼(요청 → 확인 → Firebase 계정·문서·KV 정리)을
  추가하는 것이 안전합니다. **이 부분을 보완하지 않고 제출하면 5.1.1(v)로 리젝될 가능성이 높습니다.**
- **로그인 강제 금지**: 지금처럼 게스트 이용이 가능해야 합니다(로그인은 선택).
- **5.1.2 데이터 수집·공유**: 7-2의 App Privacy 설문과 `privacy.html` 내용을 일치시키세요.
- **iOS 웹 푸시**: 앱 안에서 '알림 받기'가 동작하지 않을 수 있으니, TestFlight에서 확인하고 안 되면 네이티브 푸시 연결 전까지
  버튼 문구를 "아이폰은 홈 화면에 추가한 사파리에서 받을 수 있어요" 등으로 안내하거나 버튼을 숨기세요.

---

## 9. Google Play로 낼 때 (요약)

1. **Google Play Console** 가입: <https://play.google.com/console> — **$25 일회성** 수수료.
   (개인 개발자 계정은 새 계정 테스트 요건이 있을 수 있으니 콘솔 안내를 확인하세요.)
2. **Android Studio** 설치 (JDK 21 포함). `java -version` 확인.
3. 프로젝트 생성·동기화:

```bash
cd ~/Developer/observercafe
npm run android:add      # npm run www && npx cap add android
npx cap open android     # Android Studio 열기
```

4. `android/app/src/main/AndroidManifest.xml`의 `<manifest>` 안에 마이크 권한 추가(음성 대화):

```xml
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.INTERNET" />
```

5. 서명 키 만들기(분실 금지): Android Studio 메뉴 **Build → Generate Signed App Bundle / APK → Android App Bundle(.aab)** →
   **Create new…**로 keystore를 만들고 경로·비밀번호를 안전한 곳에 보관 → release 빌드 생성.
6. Play Console → **앱 만들기** → 앱 이름 `observerCAFE`, 기본 언어 한국어, 무료. `.aab` 업로드.
7. Play Console → **앱 콘텐츠**:
   - **개인정보처리방침**: `https://observerless.github.io/observercafe/privacy.html`
   - **데이터 보안 설문**: privacy.html 기준 — 수집: 이메일 주소, 사용자 ID, 사용자 콘텐츠(사진·글 등);
     전송 중 암호화: 예; 사용자가 데이터 삭제를 요청할 수 있음: 예; 광고·제3자 공유: 아니오.
   - 광고 없음, 앱 액세스: 게스트 이용 가능하므로 로그인 정보 불필요.
8. 스토어 등록정보: 앱 아이콘 512×512, 그래픽 이미지 1024×500, 휴대전화 스크린샷 2장 이상, 간단한 설명·자세한 설명.
9. Play Console 기본 SDK 값은 Capacitor 9 기준 **minSdk 26 · targetSdk 37 · Java 21**입니다.

---

## 10. 업데이트할 때 (매번 하는 일)

```bash
cd ~/Developer/observercafe

# 1) index.html 등 웹 코드를 수정하고 GitHub에 푸시 → GitHub Pages 배포 확인
# 2) 앱 자산 새로 복사 + 네이티브 프로젝트에 동기화
npm run ios:sync

# 3) Xcode에서 빌드 번호 올리기
npx cap open ios
#    → App · General 탭의 Identity: Version(예: 1.0.1), Build(1 → 2 → 3 ...)
#    → Any iOS Device (arm64) 선택 → Product → Archive → Distribute App → Upload
```

- 앱은 오프라인 번들이므로, **`npm run ios:sync` 없이 웹만 고치면 앱에는 반영되지 않습니다.**
- App Store Connect에 새 버전을 만들려면: 내 앱 → **새 버전 추가**(예: 1.0.1) → 빌드 선택 → 심사 제출.
- 안드로이드는 `npm run android:sync` 후 Android Studio에서 build 번호(`versionCode`/`versionName`)를 올리고 다시 서명 빌드합니다.

---

## 11. 문제 해결 (Troubleshooting)

| 증상 | 원인과 해결 |
|---|---|
| `npm install` 시 Node 버전 오류 / `npx cap` 실행 안 됨 | Capacitor 9 CLI는 **Node 24 이상** 필요. `node -v` 확인 후 `brew install node@24`로 설치 |
| `". " is not a valid value for webDir` 같은 오류 | `webDir`이 `www`인지 확인. `npm run www`를 먼저 실행해 `www/index.html`이 있는지 확인 |
| `npx cap add ios`에서 pod 관련 경고/오류 | Capacitor 9.2.1은 SPM 템플릿(`ios/App/CapApp-SPM`)이 기본이라 CocoaPods가 필요 없습니다. Xcode가 패키지를 못 찾으면 Xcode 메뉴 **File → Packages → Reset Package Caches** |
| Xcode 서명 오류 `Failed to register bundle identifier` | Apple Developer 계정에 앱 ID가 등록되는지 확인. 번들 ID를 바꿨다면 `capacitor.config.json`의 `appId`도 같이 바꾸고 `npm run ios:sync` |
| 빌드는 되는데 화면이 하얗다 | `npm run www`로 `www/index.html`이 만들어진 뒤 `npx cap sync ios` 했는지 확인. Xcode 콘솔의 빨간 오류 확인 |
| 로그인 실패 (`auth/unauthorized-domain` 등) | Firebase Console → Authentication → **Settings → 승인된 도메인**에 `localhost`가 있는지 확인 (앱 주소는 iOS `capacitor://localhost`, Android `https://localhost`). 그래도 안 되면 콘솔 오류 메시지를 기록해 두세요 |
| 마이크 권한 팝업이 안 뜨고 음성 대화 실패 | Info.plist에 `NSMicrophoneUsageDescription`이 들어갔는지 확인. 시뮬레이터보다 실기기에서 확인 |
| 앱에서 '알림 받기'가 안 됨 | iOS WKWebView 앱에서 웹 푸시(VAPID) 대신 `window.__seojaeNative.enablePush()`(APNs) 경로를 씁니다. APNs Auth Key 등록 전에는 "APNs 토큰을 기다리는 중"으로 대기하며, Apple Developer 가입 후 키를 등록하면 실제 알림이 옵니다 (8장) |
| GitHub Actions iOS 빌드가 로그인/서명에서 실패 | `upload_testflight` 를 체크했다면 Secrets 4개가 모두 등록됐는지 확인하세요. 이름은 `APP_STORE_CONNECT_API_KEY` · `APP_STORE_CONNECT_KEY_ID` · `APP_STORE_CONNECT_ISSUER_ID` · `APPLE_TEAM_ID` |
| GitHub Actions이 실행되지 않음 | 저장소 **Settings → Actions → General** 에서 Actions 사용이 켜져 있는지 확인. 무료 한도가 막히면 로그에 "minutes exhausted"가 뜹니다 |
| 앱 크기가 크다 (~168 MB) | 서고 `library/` PDF가 162 MB입니다. 가벼운 테스트는 `npm run www:lite`, 배포용은 서고 포함 여부를 결정하세요 |
| `git push` 후 GitHub Pages가 그대로 | `package.json`·`.gitignore`·`MOBILE_DEPLOY.md`·`privacy.html` 추가는 정적 페이지에 영향이 없습니다. Pages가 빌드 중이면 Actions 탭에서 완료를 기다리세요 |
| App Store Connect에서 개인정보처리방침 링크 확인 요청 | 브라우저 또는 `curl -I https://observerless.github.io/observercafe/privacy.html`로 `HTTP/2 200` 확인 |

---

## 부록 · 자주 쓰는 명령어 한눈에

```bash
npm run www            # www/ 새로 만들기 (library 포함)
npm run www:lite       # www/ 새로 만들기 (library 제외, 가벼운 테스트)
npm run ios:sync       # www + npx cap sync ios
npm run ios:open       # www + sync ios + Xcode 열기
npm run android:add    # www + npx cap add android (처음 한 번)
npm run android:open   # www + sync android + Android Studio 열기
npm run cap:doctor     # 환경 점검
```

- Mac 없이 iOS 빌드 검증(현재 가능): GitHub Actions → **iOS 클라우드 빌드 (Mac 없이)** → Run workflow
- Apple Developer 가입 후 TestFlight: Secrets 4개 등록 → 같은 워크플로에서 `upload_testflight` 체크
- Windows `.exe` · macOS `.dmg`: **`DESKTOP_DEPLOY.md`** · GitHub Actions → **데스크톱 설치파일 빌드**
- 개인정보처리방침: `https://observerless.github.io/observercafe/privacy.html`
- 문의: `observerkim503@gmail.com`
