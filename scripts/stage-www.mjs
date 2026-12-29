#!/usr/bin/env node
/* ==========================================================================
   observerCAFE → Capacitor www/ 스테이징 스크립트
   --------------------------------------------------------------------------
   저장소 루트의 index.html 은 그대로 두고, 앱이 실제로 쓰는 웹 자산만
   `www/` 폴더로 복사합니다. Capacitor 의 webDir 은 이 `www/` 를 가리킵니다.

   왜 webDir 을 "." 으로 두지 않나요?
   - Capacitor 9 CLI 는 webDir 값으로 ".", "./", ".." 을 거부합니다.
   - 설령 복사되더라도 webDir 을 루트로 두면 node_modules·ios·android·tools 까지
     앱 번들에 들어가 앱 크기가 수백 MB 로 불어납니다.
   그래서 "허용 목록(allow-list)" 방식으로 앱 자산만 www/ 에 모읍니다.

   실행:
     npm run www          (서고 library/ 포함 — 앱 기능 그대로)
     npm run www:lite     (library/ 제외 — 가벼운 테스트 빌드용, SKIP_LIBRARY=1)
   ========================================================================== */

import { cp, mkdir, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'www');

// index.html 이 참조하는 루트 파일과 자산 폴더 (허용 목록)
const ROOT_FILES = ['index.html', 'manifest.webmanifest', 'sw.js', 'privacy.html'];
const ASSET_DIRS = ['images', 'icons', 'audio', 'library'];
const SKIP_LIBRARY = process.env.SKIP_LIBRARY === '1';

function mb(bytes) {
  return (bytes / 1048576).toFixed(2) + ' MB';
}

async function sizeOf(target) {
  const s = await stat(target);
  if (!s.isDirectory()) return s.size;
  const { readdir } = await import('node:fs/promises');
  let total = 0;
  for (const entry of await readdir(target, { withFileTypes: true })) {
    total += await sizeOf(path.join(target, entry.name));
  }
  return total;
}

async function main() {
  // 필수 파일 확인 (index.html 없이 빌드하면 Capacitor 가 실패하므로 먼저 알려 줍니다)
  const missing = ROOT_FILES.filter((f) => !existsSync(path.join(ROOT, f)));
  if (missing.length) {
    console.error('[stage-www] 저장소 루트에서 필수 파일을 찾지 못했습니다: ' + missing.join(', '));
    console.error('[stage-www] 이 스크립트는 observercafe 저장소 루트의 scripts/ 안에 있어야 합니다.');
    process.exit(1);
  }

  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  let files = 0;
  for (const name of ROOT_FILES) {
    await cp(path.join(ROOT, name), path.join(OUT, name));
    files += 1;
  }

  for (const dir of ASSET_DIRS) {
    if (dir === 'library' && SKIP_LIBRARY) {
      console.log('[stage-www] SKIP_LIBRARY=1 — library/ (서고 PDF·표지)는 제외합니다.');
      continue;
    }
    const src = path.join(ROOT, dir);
    if (!existsSync(src)) {
      console.warn(`[stage-www] 자산 폴더 없음, 건너뜀: ${dir}/`);
      continue;
    }
    await cp(src, path.join(OUT, dir), { recursive: true });
    files += 1;
  }

  const total = await sizeOf(OUT);
  console.log('[stage-www] www/ 준비 완료');
  console.log(`  - 파일: ${ROOT_FILES.join(', ')}`);
  console.log(`  - 폴더: ${ASSET_DIRS.filter((d) => !(d === 'library' && SKIP_LIBRARY)).map((d) => d + '/').join(', ')}`);
  console.log(`  - 크기: ${mb(total)} (${files}개 항목)`);
  if (SKIP_LIBRARY) console.log('  ⚠️ library/ 제외 빌드입니다. 서고의 잡지·신문 열람은 이 빌드에서 동작하지 않습니다.');
  console.log('다음 단계: npx cap add ios  (처음 한 번)  ·  npx cap sync ios  ·  npx cap open ios');
}

main().catch((err) => {
  console.error('[stage-www] 실패:', err && err.message ? err.message : err);
  process.exit(1);
});
