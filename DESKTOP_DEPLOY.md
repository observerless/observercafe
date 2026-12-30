# observerCAFE 데스크톱 설치파일 (.exe / .dmg) — 클라우드 빌드 & 내려받기

Mac·Windows PC에 설치해서 쓰는 **observerCAFE 데스크톱 앱** 안내입니다.
웹앱(`https://observerless.github.io/observercafe/`)을 Electron 독립 창(주소창 없음 · 크림 배경 `#f6efe4` · 1280×860, 최소 420×600)으로 띄우며,
**웹앱(index.html · PWA)과 Capacitor iOS 세팅에는 전혀 영향을 주지 않도록 `desktop/` 폴더에 완전히 분리**되어 있습니다.

| 항목 | 내용 |
|---|---|
| Windows 설치파일 | `observerCAFE-Setup-1.0.0-win-x64.exe` (NSIS, x64) |
| macOS 설치파일 | `observerCAFE-1.0.0-mac-arm64.dmg` (Apple Silicon) · `observerCAFE-1.0.0-mac-x64.dmg` (Intel) |
| 앱 ID | `com.observercafe.app` (iOS와 동일) |
| 빌드 워크플로 | `.github/workflows/desktop-build.yml` |
| 소스 | `desktop/main.js` · `desktop/package.json` · `desktop/build/icon.png` |

> 데스크톱 앱은 항상 **최신 웹앱**을 불러옵니다. 웹(`index.html`)을 고치면 데스크톱 앱도 새로 고침만 하면 바로 반영돼요.
> 데스크톱 창 자체(크기·메뉴·권한 등)를 바꿀 때만 다시 빌드하면 됩니다.

---

## 1. 설치파일 받기 (GitHub Actions 아티팩트)

1. GitHub 저장소 `observerless/observercafe` → **Actions** 탭을 엽니다.
2. 왼쪽 목록에서 **데스크톱 설치파일 빌드 (Windows .exe · macOS .dmg)** 를 누릅니다.
3. 오른쪽 **Run workflow** → 초록색 **Run workflow** 를 누릅니다.
4. 5~10분 뒤 초록 체크 ✅ 가 뜨면 그 실행을 클릭 → 아래 **Artifacts** 에서 내려받습니다:
   - **`observerCAFE-windows-exe`** → 압축을 풀면 `observerCAFE-Setup-1.0.0-win-x64.exe`
   - **`observerCAFE-macos-dmg`** → 압축을 풀면 `observerCAFE-1.0.0-mac-arm64.dmg` / `observerCAFE-1.0.0-mac-x64.dmg`
   - 내 PC에 맞는 것: 애플 실리콘(M1·M2·M3·M4) → `arm64`, Intel 맥 → `x64`
5. 아티팩트는 30일 동안 보관됩니다. 오래된 실행은 사라지니 필요할 때 다시 Run workflow 하면 됩니다.

> 💡 **태그로 자동 배포(선택)**: `git tag v1.0.0 && git push origin v1.0.0` 처럼 `v*` 태그를 푸시하면
> 같은 워크플로가 돌면서 **GitHub Releases** 에 `.exe` / `.dmg` 가 자동 첨부됩니다.
> (저장소 → Releases 페이지에서 누구나 바로 내려받을 수 있어요.)

---

## 2. 설치할 때 나오는 경고 — 이렇게 넘기면 됩니다

지금 설치파일은 **코드 서명(유료 인증서) 없이** 빌드되어, 처음 실행할 때 운영체제가 "알 수 없는 앱" 경고를 띄웁니다.
(앱 자체가 위험한 것이 아니고, 서명 인증서 구입 비용을 아끼기 위한 정상 경고입니다.)

### 🪟 Windows (.exe)

1. 설치파일을 두 번 클릭 → 파란 화면 **"Windows의 PC 보호"** 가 뜨면
2. 작은 글씨 **추가 정보** 를 클릭 → 아래에 나오는 **실행** 버튼을 누릅니다.
3. 설치 위치를 고르고 **설치** → 바탕화면·시작 메뉴에 **observerCAFE** 바로가기가 생깁니다.
4. 실행 후 파란 방패 경고가 또 뜨면 **추가 정보 → 실행** 을 한 번 더 누르면 됩니다.

### 🍎 macOS (.dmg)

1. `.dmg` 파일을 두 번 클릭해서 열고, **observerCAFE** 아이콘을 **Applications(응용 프로그램)** 폴더로 끌어다 놓습니다.
2. 응용 프로그램 폴더에서 **observerCAFE** 를 **오른쪽 클릭(또는 Control + 클릭) → 열기** → 대화상자에서 다시 **열기** 를 누릅니다.
   - (그냥 두 번 클릭하면 "확인 없이 열 수 없습니다" 라는 경고가 떠서 열리지 않을 수 있어요 — 첫 실행만 오른쪽 클릭 → 열기로 열어 주면 됩니다.)
3. 그래도 막히면: **시스템 설정 → 개인정보 보호 및 보안** 아래쪽에 나오는 `observerCAFE` 안내의 **확인 없이 열기** 를 누른 뒤 다시 실행합니다.
4. Arm 맥에서도 "손상되었습니다" 오류가 나지 않도록 **ad-hoc(임시) 서명**으로 빌드합니다. "확인되지 않은 개발자" 경고만 넘기면 정상 실행됩니다.

---

## 3. 데스크톱 앱 기능

- 주소창 없는 독립 창 · 크림 배경 `#f6efe4` · **1280×860**, 최소 **420×600**
- 바깥 링크(카카오톡 공유, 개인정보처리방침 외 외부 사이트 등)는 **기본 브라우저**로 열림
- **OS 알림** 권한 허용 (친구 입장·쪽지·뽀모도로 종료 알림)
- **마이크** 권한 허용 (같은 자리 음성 대화 WebRTC)
- Web Audio(사운드룸·카페 BGM) 정상 동작 · 로그인 상태 유지(PC별 저장)
- PWA **📲 앱 설치** 버튼은 데스크톱 앱 안에서는 자동으로 숨겨집니다(이미 앱이니까요).

---

## 4. 직접 빌드·실행하고 싶다면 (개발자용)

```bash
cd desktop
npm ci            # Electron · electron-builder 설치
npm start         # 로컬에서 바로 실행 (개발 확인용)

npm run build:win # Windows .exe → desktop/dist/
npm run build:mac # macOS .dmg (arm64 + x64) → desktop/dist/
```

- Windows 빌드는 Windows에서, macOS `.dmg` 빌드는 macOS에서 하는 것이 가장 확실합니다 → 그래서 **GitHub Actions 클라우드 빌드**를 씁니다.
- 워크플로가 하는 일: `windows-latest` → `npm run build:win` / `macos-15` → `npm run build:mac` → `desktop/dist/*.exe` · `*.dmg` 아티팩트 업로드.
- 나중에 유료 코드 서명 인증서(Windows EV/OV, Apple Developer ID + Notarization)를 준비하면 `desktop/package.json`의 `build` 설정에
  인증서를 연결해 경고 없는 설치파일로 바꿀 수 있습니다. (지금은 무료 배포용 임시 서명 설정: mac `identity: "-"`, `hardenedRuntime: false`)

---

## 5. 문제 해결

| 증상 | 해결 |
|---|---|
| Actions 워크플로가 안 보임 | 저장소 **Settings → Actions → General** 에서 Actions가 켜져 있는지 확인 |
| Windows 빌드가 `electron-builder` 에서 실패 | 로그의 마지막 오류를 확인. 대부분 일시적 다운로드 오류 → **Re-run jobs** 한 번 더 |
| macOS `.dmg` 가 안 만들어짐 | `macos-15` 러너에서 `npm run build:mac` 로그 확인. `identity: "-"` 가 서명을 건너뛰는지 로그에서 확인 |
| 앱을 열었는데 흰 화면 | 인터넷 연결 확인(데스크톱 앱은 `https://observerless.github.io/observercafe/` 를 불러옵니다). 보기 → 강력 새로 고침 |
| 알림이 안 옴 | Windows: 설정 → 시스템 → 알림에서 observerCAFE 허용. macOS: 시스템 설정 → 알림 → observerCAFE 허용 |
| 아티팩트가 30일 뒤 사라짐 | 같은 워크플로를 다시 Run workflow 하면 새로 만들어집니다 |
