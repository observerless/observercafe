/**
 * observerCAFE 맞춤법 중계 + 음성 TURN 자격증명 + 친구·입장 웹 푸시 서버 (Cloudflare Worker)
 * ---------------------------------------------------------------------------
 * 1) 맞춤법 (기존): POST /  — 바른한글(부산대 맞춤법·문법 검사기)은 CORS 허용 헤더를 주지 않아
 *    GitHub Pages 같은 정적 사이트의 브라우저에서는 그대로 호출하면 차단됩니다. 이 워커가
 *    요청을 대신 보내고 CORS 허용 헤더를 붙여 돌려줍니다. (기존 동작 그대로)
 *
 * 2) TURN 자격증명 (2026-12-25 추가): GET /turn
 *    Cloudflare Realtime TURN (무료 1,000GB/월) 의 TURN 키로 짧은 수명(1시간)의
 *    iceServers 자격증명을 만들어 돌려줍니다. TURN 키(비밀값)는 Worker Secrets 에만 있습니다.
 *      - Worker Secret `CF_TURN_TOKEN_ID`     : Cloudflare Realtime → TURN Server 에서 만든 Turn Token ID
 *      - Worker Secret `CF_TURN_TOKEN_SECRET` : 같은 화면에서 함께 준 API Token
 *    아직 키가 없으면 200 `{ ok:true, configured:false, iceServers:[] }` 를 돌려주고,
 *    앱(observerCAFE)은 저장해 둔 공개 TURN 보조 목록으로 그대로 동작합니다.
 *
 * 3) 친구 · 입장 알림 · 웹 푸시 (2026-12-27 추가): /push/*
 *    - 회원(이메일 계정)끼리 친구 요청/수락/삭제, 친구별 알림 ON/OFF, 접속·착석 상태
 *    - 잠금화면 웹 푸시(Web Push · RFC 8291 aes128gcm + RFC 8292 VAPID ES256)
 *    - 모든 /push 요청은 Firebase ID Token(RS256 · Google JWKS)을 검증해 본인(uid)만
 *      자기 구독·친구 관계·자기 입장 상태를 다룰 수 있습니다. (익명 게스트는 거부)
 *    - 저장소: Workers KV `PUSH_KV` (네임스페이스 observercafe-push)
 *        oc:user:{uid}        회원 프로필 {uid, email, code, nick}
 *        oc:email:{email}     이메일 → uid (친구 추가 검색용, 외부에 노출하지 않음)
 *        oc:code:{CODE}       친구 코드 → uid
 *        oc:rel:{a}:{b}       두 회원의 관계 {status:'pending'|'accepted', from, notify:{uid:bool}}
 *        oc:idx:{uid}         {friends:[], incoming:[], outgoing:[]}
 *        oc:presence:{uid}    마지막 접속/착석 상태 (앱은 70초마다 보고 · 상태가 그대로면 10분에 한 번만 기록 · 12분 넘으면 오프라인 판정)
 *        oc:push:{uid}        웹 푸시 구독 목록 {subs:[{endpoint, keys:{p256dh, auth}}]}
 *        oc:cd:{to}:{from}:{sig}  같은 친구·같은 상태/좌석 알림 쿨다운 (좌석 240초 · 입장 120초)
 *        oc:dm:{a}|{b}        두 친구 사이 1:1 쪽지 (최근 80개)
 *        oc:dmu:{uid}         받은 쪽지 안 읽은 개수 {counts:{[fromUid]: n}}
 *    - Worker Secret: `VAPID_PRIVATE_KEY` (P-256 비밀키 d, base64url)
 *      plain binding: `VAPID_PUBLIC_KEY` (비압축 공개점 65바이트, base64url), `VAPID_SUBJECT`,
 *                     `FIREBASE_PROJECT_ID` (기본 observercafe), `PUSH_KV`
 *
 * 4) 미래 우체국 (2026-12-27 추가): /mail/*
 *    - 카페회원(이메일 계정)이 미래의 자기 이메일로 편지를 예약 → 약속한 날짜·시간에 발송
 *    - Firebase ID Token 검증 필수(익명 게스트 거부), 받는 주소는 토큰의 가입 이메일로 고정
 *      GET  /mail/health              (인증 불필요) 발송 키 연결 여부 · 대기 편지 수
 *      POST /mail/letters             편지 예약 (제목·본문·deliverAt·sealed)
 *      GET  /mail/letters             내 편지 목록 (봉인된 대기 편지는 본문 미반환)
 *      GET  /mail/letters/:id         단건 조회 (봉인 중이면 본문 미반환)
 *      POST /mail/letters/:id/cancel  대기 편지 취소
 *      POST /mail/letters/:id/preview 실제 발송 없이 이메일 HTML·텍스트 미리보기
 *    - 저장: PUSH_KV `oc:letter:{uid}:{id}` · `oc:letters:{uid}` · `oc:mailq:{ms}:{uid}:{id}` · `oc:mailcd:{uid}:{ymd}`
 *    - 발송: Resend HTTP API. Worker Secret `RESEND_API_KEY` + `MAIL_FROM` 이 있으면
 *      Cron Trigger(매일 KST 00:00 = UTC 15:00 · 0 15 * * *) scheduled() 가 만기된 pending 편지를
 *      하루 1번 일괄 발송합니다. 키가 없으면 KV list() 도 호출하지 않고 즉시 건너뜁니다(skipped:'mail_not_configured').
 *      키가 연결되면 다음 Cron(매일 자정 KST)부터 밀린 편지가 오래된 순서대로 자동 발송됩니다.
 */

const UPSTREAM = 'https://nara-speller.co.kr/old_speller/results';
const TURN_API = 'https://rtc.live.cloudflare.com/v1/turn/keys';
const TURN_TTL_SECONDS = 3600;

// 이 주소들에서 온 요청만 허용합니다. 내 사이트 주소를 넣어 두세요.
const ALLOWED_ORIGINS = [
  'https://observerless.github.io',
  'http://localhost:8765',
  'http://127.0.0.1:8765',
  'http://localhost:8766',
  'http://127.0.0.1:8766'
];

function corsFor(request) {
  const origin = request.headers.get('Origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

// TURN 자격증명은 1시간짜리라 50분 동안 메모리에 캐시해 두고 나눠 씁니다.
let turnCache = { at: 0, iceServers: [] };

async function handleTurn(request, env, cors) {
  const keyId = env && env.CF_TURN_TOKEN_ID;
  const secret = env && env.CF_TURN_TOKEN_SECRET;
  const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store', ...extra }
  });
  if (!keyId || !secret) return json({ ok: true, configured: false, iceServers: [] });
  const now = Date.now();
  if (turnCache.iceServers.length && now - turnCache.at < 50 * 60 * 1000) {
    return json({ ok: true, configured: true, cached: true, iceServers: turnCache.iceServers });
  }
  try {
    const res = await fetch(`${TURN_API}/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TURN_TTL_SECONDS })
    });
    if (!res.ok) return json({ ok: false, configured: true, error: `turn_key_${res.status}`, iceServers: [] }, 200);
    const data = await res.json();
    const iceServers = Array.isArray(data && data.iceServers) ? data.iceServers : [];
    if (iceServers.length) turnCache = { at: now, iceServers };
    return json({ ok: true, configured: true, iceServers });
  } catch (err) {
    return json({ ok: false, configured: true, error: 'turn_fetch_failed', iceServers: [] }, 200);
  }
}

/* ==========================================================================
   친구 · 입장 알림 · 웹 푸시 (/push/*)
   ========================================================================== */
const PUSH_SERVICE = 'observercafe-push-v1';
const FIREBASE_PROJECT_DEFAULT = 'observercafe';
const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const PUSH_SITE_BASE = 'https://observerless.github.io/observercafe/';
const VAPID_SUBJECT_DEFAULT = 'mailto:observerkim503@gmail.com';

// 상태(state·sig·nick·sid)가 그대로면 이 간격 안에는 KV에 다시 쓰지 않습니다 (Workers KV 쓰기 한도 절약 — 앱은 70초마다 보고)
const PRESENCE_WRITE_REFRESH_MS = 10 * 60 * 1000; // 10분
// 같은 이유로 온라인 판정 유효 시간은 '쓰기 간격 + 앱 보고 간격(70초) + 여유'로 잡습니다 — 10분 동안 쓰기를 건너뛰어도
// 친구 화면의 온라인 표시가 끊기지 않아야 합니다. (pagehide 때 앱이 offline 을 바로 보내면 즉시 오프라인)
const PRESENCE_TTL_MS = PRESENCE_WRITE_REFRESH_MS + 2 * 60 * 1000; // 12분
const PUSH_COOLDOWN_TTL_SEC = 240;      // 같은 친구·같은 좌석 알림 쿨다운 4분
const PUSH_ENTER_COOLDOWN_TTL_SEC = 120; // '접속(입장)' 알림 쿨다운 2분 — 앱을 껐다 켜도 너무 잦지 않게
const DM_MAX_LEN = 300;                 // 친구 쪽지 한 통 최대 글자 수
const DM_MAX_MESSAGES = 80;             // 두 친구 사이 보관하는 최근 쪽지 수
const MAX_SUBS_PER_USER = 12;
const MAX_FRIENDS_PER_USER = 200;
const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

// 앱(CAFE_SEAT_TYPES)과 같은 1·2층 구역표 — 알림 문구·이동 좌표를 서버에서도 똑같이 만듭니다.
const CAFE_ZONES = [
  { id: 'window', floor: 1, name: '창가 바 좌석', from: 1, to: 6 },
  { id: 'reading', floor: 1, name: '책장 옆 독서석', from: 7, to: 10 },
  { id: 'sofa', floor: 1, name: '소파 라운지', from: 11, to: 14 },
  { id: 'single', floor: 1, name: '1인 집중 테이블', from: 15, to: 18 },
  { id: 'double', floor: 1, name: '2인 테이블', from: 19, to: 24 },
  { id: 'triple', floor: 1, name: '3인 테이블', from: 25, to: 30 },
  { id: 'terrace', floor: 2, name: '테라스 창가석', from: 31, to: 36 },
  { id: 'attic', floor: 2, name: '다락 큰 테이블', from: 37, to: 40 },
  { id: 'corner', floor: 2, name: '빈백 코너 라운지', from: 41, to: 44 },
  { id: 'single2', floor: 2, name: '2층 1인 집중석', from: 45, to: 48 },
  { id: 'double2', floor: 2, name: '2층 2인 테이블', from: 49, to: 54 },
  { id: 'triple2', floor: 2, name: '2층 3인 테이블', from: 55, to: 60 }
];
function cafeZoneOfSeat(seat) {
  const n = Number(seat);
  if (!Number.isInteger(n) || n < 1 || n > 60) return null;
  return CAFE_ZONES.find(z => n >= z.from && n <= z.to) || null;
}
function cafeSeatLabelOf(seat, floor, zone) {
  return `${floor}층 ${zone.name} · ${seat}번 자리`;
}

const textEnc = new TextEncoder();
function enc(s) { return textEnc.encode(s); }
function b64urlEncode(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(str) {
  const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function concatBytes(...arrs) {
  let len = 0;
  for (const a of arrs) len += a.length;
  const out = new Uint8Array(len);
  let off = 0;
  for (const a of arrs) { out.set(a, off); off += a.length; }
  return out;
}
function cleanNick(v) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
}
function cleanCode(v) {
  return String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}
function cleanEmail(v) {
  return String(v == null ? '' : v).trim().toLowerCase().slice(0, 120);
}

function pushHttpError(status, code, extra) {
  const e = new Error(code);
  e.status = status;
  e.code = code;
  if (extra) e.extra = extra;
  return e;
}

/* ---------- Firebase ID Token 검증 (RS256 · Google JWKS) ---------- */
let fbJwksCache = { at: 0, keys: new Map() };
async function loadFirebaseJwks(force) {
  const now = Date.now();
  if (!force && fbJwksCache.keys.size && now - fbJwksCache.at < 3 * 3600 * 1000) return fbJwksCache.keys;
  const res = await fetch(FIREBASE_JWKS_URL, { headers: { 'Accept': 'application/json' } });
  if (!res.ok) throw pushHttpError(503, 'jwks_unavailable');
  const data = await res.json();
  const keys = new Map();
  (data && Array.isArray(data.keys) ? data.keys : []).forEach(k => { if (k && k.kid) keys.set(String(k.kid), k); });
  if (keys.size) fbJwksCache = { at: now, keys };
  return keys;
}
async function verifyFirebaseIdToken(idToken, env) {
  const token = String(idToken || '').trim();
  if (!token) throw pushHttpError(401, 'missing_token');
  const parts = token.split('.');
  if (parts.length !== 3) throw pushHttpError(401, 'bad_token');
  let header, payload;
  try {
    header = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[0])));
    payload = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1])));
  } catch (err) { throw pushHttpError(401, 'bad_token'); }
  if (!header || header.alg !== 'RS256' || !header.kid) throw pushHttpError(401, 'bad_token_alg');
  let jwk = null;
  try {
    let keys = await loadFirebaseJwks(false);
    jwk = keys.get(String(header.kid)) || null;
    if (!jwk) { keys = await loadFirebaseJwks(true); jwk = keys.get(String(header.kid)) || null; }
  } catch (err) { if (err && err.status) throw err; throw pushHttpError(503, 'jwks_unavailable'); }
  if (!jwk) throw pushHttpError(401, 'unknown_key');
  let ok = false;
  try {
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlDecode(parts[2]), enc(`${parts[0]}.${parts[1]}`));
  } catch (err) { ok = false; }
  if (!ok) throw pushHttpError(401, 'bad_signature');
  const now = Math.floor(Date.now() / 1000);
  const projectId = String((env && env.FIREBASE_PROJECT_ID) || FIREBASE_PROJECT_DEFAULT);
  if (payload.aud !== projectId) throw pushHttpError(401, 'bad_aud');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) throw pushHttpError(401, 'bad_iss');
  if (!payload.exp || Number(payload.exp) <= now) throw pushHttpError(401, 'token_expired');
  if (!payload.iat || Number(payload.iat) > now + 300) throw pushHttpError(401, 'bad_iat');
  if (!payload.sub || String(payload.sub).length > 128) throw pushHttpError(401, 'bad_sub');
  const provider = String((payload.firebase && payload.firebase.sign_in_provider) || '');
  const email = String(payload.email || '');
  return { uid: String(payload.sub), email, provider, anonymous: provider === 'anonymous' || !email };
}

/* ---------- KV 도우미 ---------- */
async function kvGetJson(kv, key) {
  if (!kv) return null;
  try { return await kv.get(key, 'json'); } catch (err) { return null; }
}
async function kvPutJson(kv, key, value, opts) {
  await kv.put(key, JSON.stringify(value), opts || {});
}

async function friendCodeFor(env, uid) {
  const kv = env.PUSH_KV;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', enc('observercafe-friend-code:' + uid)));
  for (let len = 6; len <= 12; len++) {
    let code = '';
    for (let i = 0; i < len; i++) code += FRIEND_CODE_ALPHABET[digest[i % digest.length] % FRIEND_CODE_ALPHABET.length];
    const existing = await kv.get('oc:code:' + code);
    if (!existing || existing === uid) return code;
  }
  return 'F' + String(Math.abs(uid.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7))).slice(0, 8);
}

/* 회원 프로필 기록(처음 한 번 생성, 바뀐 닉네임·이메일만 갱신) */
async function ensureUserRecord(env, auth, nickHint) {
  const kv = env.PUSH_KV;
  const uid = auth.uid;
  let user = await kvGetJson(kv, 'oc:user:' + uid);
  const nick = cleanNick(nickHint);
  const email = String(auth.email || '').trim();
  const emailLower = cleanEmail(email);
  if (!user) {
    const code = await friendCodeFor(env, uid);
    user = {
      uid,
      email,
      emailLower,
      code,
      nick: nick || (email ? email.split('@')[0].slice(0, 16) : '카페회원'),
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    await kvPutJson(kv, 'oc:user:' + uid, user);
    await kv.put('oc:code:' + code, uid);
    if (emailLower) await kv.put('oc:email:' + emailLower, uid);
    return user;
  }
  let dirty = false;
  if (nick && nick !== user.nick) { user.nick = nick; dirty = true; }
  if (email && email !== user.email) {
    user.email = email;
    user.emailLower = emailLower;
    if (emailLower) await kv.put('oc:email:' + emailLower, uid);
    dirty = true;
  }
  if (!user.code) { user.code = await friendCodeFor(env, uid); await kv.put('oc:code:' + user.code, uid); dirty = true; }
  if (dirty) { user.updatedAt = Date.now(); await kvPutJson(kv, 'oc:user:' + uid, user); }
  return user;
}

function relKeyOf(a, b) { return a < b ? `oc:rel:${a}:${b}` : `oc:rel:${b}:${a}`; }
async function getRel(env, a, b) { return kvGetJson(env.PUSH_KV, relKeyOf(a, b)); }
async function putRel(env, rel) { await kvPutJson(env.PUSH_KV, relKeyOf(rel.a, rel.b), rel); }
async function getIdx(env, uid) {
  const idx = await kvGetJson(env.PUSH_KV, 'oc:idx:' + uid);
  const arr = (v) => Array.isArray(v) ? Array.from(new Set(v.filter(x => typeof x === 'string' && x))) : [];
  return { friends: arr(idx && idx.friends), incoming: arr(idx && idx.incoming), outgoing: arr(idx && idx.outgoing) };
}
async function putIdx(env, uid, idx) {
  const norm = {
    friends: Array.from(new Set((idx.friends || []).filter(Boolean))).slice(0, MAX_FRIENDS_PER_USER),
    incoming: Array.from(new Set((idx.incoming || []).filter(Boolean))).slice(0, MAX_FRIENDS_PER_USER),
    outgoing: Array.from(new Set((idx.outgoing || []).filter(Boolean))).slice(0, MAX_FRIENDS_PER_USER),
    updatedAt: Date.now()
  };
  await kvPutJson(env.PUSH_KV, 'oc:idx:' + uid, norm);
}
function without(list, v) { return (list || []).filter(x => x !== v); }
function withItem(list, v) { const out = without(list, v); out.push(v); return out; }

/* 친구 코드 / 이메일 / uid → 상대 회원 */
async function resolveMember(env, body) {
  const kv = env.PUSH_KV;
  let uid = '';
  if (body.uid) {
    uid = String(body.uid).slice(0, 128);
  } else if (body.code) {
    const code = cleanCode(body.code);
    if (code) uid = String((await kv.get('oc:code:' + code)) || '');
  } else if (body.email) {
    const em = cleanEmail(body.email);
    if (em) uid = String((await kv.get('oc:email:' + em)) || '');
  } else if (body.query) {
    const q = String(body.query).trim();
    if (q.indexOf('@') !== -1) {
      uid = String((await kv.get('oc:email:' + cleanEmail(q))) || '');
    } else {
      uid = String((await kv.get('oc:code:' + cleanCode(q))) || '');
      if (!uid) uid = String((await kv.get('oc:email:' + cleanEmail(q))) || '');
    }
  }
  if (!uid) return null;
  const user = await kvGetJson(kv, 'oc:user:' + uid);
  return user ? { uid, user } : null;
}

/* ---------- 친구 관계 동작 ---------- */
async function acceptFriendRequest(env, meUid, fromUid) {
  const rel = await getRel(env, meUid, fromUid);
  if (!rel || rel.status !== 'pending' || rel.from !== fromUid) throw pushHttpError(409, 'not_pending');
  rel.status = 'accepted';
  rel.acceptedAt = Date.now();
  if (!rel.notify || typeof rel.notify !== 'object') rel.notify = {};
  await putRel(env, rel);
  const fromIdx = await getIdx(env, fromUid);
  fromIdx.outgoing = without(fromIdx.outgoing, meUid);
  fromIdx.incoming = without(fromIdx.incoming, meUid);
  fromIdx.friends = withItem(fromIdx.friends, meUid);
  await putIdx(env, fromUid, fromIdx);
  const myIdx = await getIdx(env, meUid);
  myIdx.incoming = without(myIdx.incoming, fromUid);
  myIdx.outgoing = without(myIdx.outgoing, fromUid);
  myIdx.friends = withItem(myIdx.friends, fromUid);
  await putIdx(env, meUid, myIdx);
  return rel;
}

async function friendRequest(env, meUser, targetUid) {
  if (!targetUid) throw pushHttpError(404, 'not_found');
  if (targetUid === meUser.uid) throw pushHttpError(400, 'self');
  const target = await kvGetJson(env.PUSH_KV, 'oc:user:' + targetUid);
  if (!target) throw pushHttpError(404, 'not_found');
  let rel = await getRel(env, meUser.uid, targetUid);
  if (rel && rel.status === 'accepted') throw pushHttpError(409, 'already_friends');
  if (rel && rel.status === 'pending') {
    if (rel.from === meUser.uid) throw pushHttpError(409, 'already_requested');
    // 상대가 먼저 요청해 둔 상태에서 나도 요청 → 서로 원하므로 바로 친구가 됩니다.
    await acceptFriendRequest(env, meUser.uid, targetUid);
    return { ok: true, status: 'accepted', autoAccepted: true, target: { uid: targetUid, nick: target.nick, code: target.code } };
  }
  const myIdx = await getIdx(env, meUser.uid);
  if (myIdx.friends.length >= MAX_FRIENDS_PER_USER) throw pushHttpError(409, 'too_many_friends');
  rel = { a: meUser.uid < targetUid ? meUser.uid : targetUid, b: meUser.uid < targetUid ? targetUid : meUser.uid, status: 'pending', from: meUser.uid, createdAt: Date.now(), notify: {} };
  await putRel(env, rel);
  myIdx.outgoing = withItem(myIdx.outgoing, targetUid);
  myIdx.incoming = without(myIdx.incoming, targetUid);
  await putIdx(env, meUser.uid, myIdx);
  const tIdx = await getIdx(env, targetUid);
  tIdx.incoming = withItem(tIdx.incoming, meUser.uid);
  await putIdx(env, targetUid, tIdx);
  // 상대가 이미 나에게 보낸 요청 취소 기록이 남아 있으면 정리
  return { ok: true, status: 'requested', target: { uid: targetUid, nick: target.nick, code: target.code } };
}

async function friendDecline(env, meUid, otherUid) {
  const rel = await getRel(env, meUid, otherUid);
  if (!rel || rel.status !== 'pending' || rel.from !== otherUid) throw pushHttpError(409, 'not_pending');
  await env.PUSH_KV.delete(relKeyOf(meUid, otherUid));
  const myIdx = await getIdx(env, meUid);
  myIdx.incoming = without(myIdx.incoming, otherUid);
  await putIdx(env, meUid, myIdx);
  const oIdx = await getIdx(env, otherUid);
  oIdx.outgoing = without(oIdx.outgoing, meUid);
  await putIdx(env, otherUid, oIdx);
  return { ok: true };
}

async function friendCancel(env, meUid, otherUid) {
  const rel = await getRel(env, meUid, otherUid);
  if (!rel || rel.status !== 'pending' || rel.from !== meUid) throw pushHttpError(409, 'not_pending');
  await env.PUSH_KV.delete(relKeyOf(meUid, otherUid));
  const myIdx = await getIdx(env, meUid);
  myIdx.outgoing = without(myIdx.outgoing, otherUid);
  await putIdx(env, meUid, myIdx);
  const oIdx = await getIdx(env, otherUid);
  oIdx.incoming = without(oIdx.incoming, meUid);
  await putIdx(env, otherUid, oIdx);
  return { ok: true };
}

async function friendRemove(env, meUid, otherUid) {
  const rel = await getRel(env, meUid, otherUid);
  if (rel) await env.PUSH_KV.delete(relKeyOf(meUid, otherUid));
  const myIdx = await getIdx(env, meUid);
  myIdx.friends = without(myIdx.friends, otherUid);
  myIdx.incoming = without(myIdx.incoming, otherUid);
  myIdx.outgoing = without(myIdx.outgoing, otherUid);
  await putIdx(env, meUid, myIdx);
  const oIdx = await getIdx(env, otherUid);
  oIdx.friends = without(oIdx.friends, meUid);
  oIdx.incoming = without(oIdx.incoming, meUid);
  oIdx.outgoing = without(oIdx.outgoing, meUid);
  await putIdx(env, otherUid, oIdx);
  return { ok: true };
}

async function friendSetNotify(env, meUid, otherUid, on) {
  const rel = await getRel(env, meUid, otherUid);
  if (!rel || rel.status !== 'accepted') throw pushHttpError(409, 'not_friends');
  if (!rel.notify || typeof rel.notify !== 'object') rel.notify = {};
  rel.notify[meUid] = on !== false;
  await putRel(env, rel);
  return { ok: true, notify: rel.notify[meUid] };
}

function presenceViewOf(p, now) {
  const online = Boolean(p && p.state !== 'offline' && (now - (Number(p.updatedAt) || 0) <= PRESENCE_TTL_MS));
  if (!online) return { online: false, state: 'offline', statusText: '오프라인', lastSeenAt: p ? (Number(p.updatedAt) || 0) : 0, stateChangedAt: p ? (Number(p.stateChangedAt) || Number(p.updatedAt) || 0) : 0 };
  const state = String(p.state || 'lobby');
  let statusText = '입장 중';
  if (state === 'seated') statusText = cafeSeatLabelOf(p.seat, p.floor, { name: p.zoneName || (cafeZoneOfSeat(p.seat) || {}).name || '자리' });
  else if (state === 'studio') statusText = '입장 중 · 작업실에서 집필';
  return {
    online: true, state, statusText,
    floor: Number(p.floor) || 0, seat: Number(p.seat) || 0,
    zoneId: String(p.zoneId || ''), zoneName: String(p.zoneName || ''), seatLabel: String(p.seatLabel || ''),
    lastSeenAt: Number(p.updatedAt) || 0,
    stateChangedAt: Number(p.stateChangedAt) || Number(p.updatedAt) || 0
  };
}

async function buildFriendsPayload(env, meUser) {
  const kv = env.PUSH_KV;
  const now = Date.now();
  const uid = meUser.uid;
  const idx = await getIdx(env, uid);

  const friendRows = await Promise.all(idx.friends.map(async (f) => {
    const [rel, user, presence] = await Promise.all([
      getRel(env, uid, f),
      kvGetJson(kv, 'oc:user:' + f),
      kvGetJson(kv, 'oc:presence:' + f)
    ]);
    if (!rel || rel.status !== 'accepted') return null;
    const view = presenceViewOf(presence, now);
    return {
      uid: f,
      nick: (user && user.nick) || (presence && presence.nick) || '친구',
      code: (user && user.code) || '',
      since: Number(rel.acceptedAt) || Number(rel.createdAt) || 0,
      notify: !(rel.notify && rel.notify[uid] === false),
      ...view
    };
  }));
  const friends = friendRows.filter(Boolean).sort((a, b) => (Number(b.online) - Number(a.online)) || String(a.nick).localeCompare(String(b.nick)));

  const incoming = (await Promise.all(idx.incoming.map(async (f) => {
    const rel = await getRel(env, uid, f);
    if (!rel || rel.status !== 'pending' || rel.from !== f) return null;
    const user = await kvGetJson(kv, 'oc:user:' + f);
    return { uid: f, nick: (user && user.nick) || '카페회원', code: (user && user.code) || '', at: Number(rel.createdAt) || 0 };
  }))).filter(Boolean);

  const outgoing = (await Promise.all(idx.outgoing.map(async (f) => {
    const rel = await getRel(env, uid, f);
    if (!rel || rel.status !== 'pending' || rel.from !== uid) return null;
    const user = await kvGetJson(kv, 'oc:user:' + f);
    return { uid: f, nick: (user && user.nick) || '카페회원', code: (user && user.code) || '', at: Number(rel.createdAt) || 0 };
  }))).filter(Boolean);

  const subDoc = await kvGetJson(kv, 'oc:push:' + uid);
  const subCount = (subDoc && Array.isArray(subDoc.subs)) ? subDoc.subs.length : 0;

  return {
    ok: true,
    serverTime: now,
    me: { uid, code: meUser.code, nick: meUser.nick, email: meUser.email || '' },
    friends, incoming, outgoing,
    push: { subscriptions: subCount, configured: Boolean(env.VAPID_PRIVATE_KEY && env.VAPID_PUBLIC_KEY) }
  };
}

/* ---------- Web Push 암호화 (RFC 8291 · aes128gcm) & VAPID (RFC 8292) ---------- */
async function hmacSha256(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, dataBytes));
}

async function encryptPushPayload(payloadBytes, p256dhB64, authB64) {
  const uaPublic = b64urlDecode(p256dhB64);
  const authSecret = b64urlDecode(authB64);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) throw new Error('bad_p256dh');
  if (authSecret.length < 16) throw new Error('bad_auth');
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  // PRK_key = HMAC-SHA-256(auth_secret, ecdh_secret)
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  // IKM = HMAC-SHA-256(PRK_key, "WebPush: info" || 0x00 || ua_public || as_public || 0x01)
  const ikm = await hmacSha256(prkKey, concatBytes(enc('WebPush: info\u0000'), uaPublic, asPublic, new Uint8Array([1])));
  // PRK = HMAC-SHA-256(salt, IKM)
  const prk = await hmacSha256(salt, ikm);
  const cek = (await hmacSha256(prk, concatBytes(enc('Content-Encoding: aes128gcm\u0000'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmacSha256(prk, concatBytes(enc('Content-Encoding: nonce\u0000'), new Uint8Array([1])))).slice(0, 12);
  const plaintext = concatBytes(payloadBytes, new Uint8Array([2])); // 0x02 = 마지막 레코드 구분자
  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plaintext));
  const rs = 4096;
  const header = new Uint8Array(16 + 4 + 1 + 65);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, rs, false);
  header[20] = 65;                    // keyid 길이 = as_public 길이
  header.set(asPublic, 21);
  return concatBytes(header, ciphertext);
}

async function vapidAuthHeader(endpoint, env) {
  const pub = b64urlDecode(env.VAPID_PUBLIC_KEY);
  const d = b64urlDecode(env.VAPID_PRIVATE_KEY);
  if (pub.length !== 65 || pub[0] !== 0x04 || d.length !== 32) throw new Error('bad_vapid_key');
  const key = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256',
    x: b64urlEncode(pub.slice(1, 33)),
    y: b64urlEncode(pub.slice(33, 65)),
    d: b64urlEncode(d),
    ext: true
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const header = { typ: 'JWT', alg: 'ES256' };
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: String(env.VAPID_SUBJECT || VAPID_SUBJECT_DEFAULT)
  };
  const signingInput = `${b64urlEncode(enc(JSON.stringify(header)))}.${b64urlEncode(enc(JSON.stringify(claims)))}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc(signingInput)));
  return { token: `vapid t=${signingInput}.${b64urlEncode(sig)}, k=${env.VAPID_PUBLIC_KEY}`, claims, signingInput, sig };
}

async function buildPushRequest(sub, payloadObj, env, opts) {
  const options = opts || {};
  const payloadBytes = enc(JSON.stringify(payloadObj));
  const body = await encryptPushPayload(payloadBytes, sub.keys.p256dh, sub.keys.auth);
  const vapid = await vapidAuthHeader(sub.endpoint, env);
  const headers = {
    'Authorization': vapid.token,
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    'TTL': String(options.ttl || 600),
    'Urgency': options.urgency || 'normal'
  };
  return { headers, body, vapid, payloadBytes };
}

async function sendPushToSubscription(sub, payloadObj, env, opts) {
  if (!env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY) return { ok: false, status: 0, error: 'vapid_missing' };
  let req;
  try { req = await buildPushRequest(sub, payloadObj, env, opts); }
  catch (err) { return { ok: false, status: 0, error: 'encrypt_failed:' + (err && err.message ? err.message : 'err') }; }
  if (opts && opts.dryRun) {
    return {
      ok: true, dryRun: true, status: 0, bodyB64: b64urlEncode(req.body), bodyLen: req.body.length,
      headers: req.headers, endpointOrigin: (() => { try { return new URL(sub.endpoint).origin; } catch (err) { return ''; } })(),
      vapidClaims: req.vapid.claims, vapidSigningInput: req.vapid.signingInput, vapidSignature: b64urlEncode(req.vapid.sig),
      plaintext: JSON.stringify(payloadObj)
    };
  }
  let res;
  try {
    res = await fetch(sub.endpoint, { method: 'POST', headers: req.headers, body: req.body });
  } catch (err) {
    return { ok: false, status: 0, error: 'fetch_failed', retryable: true };
  }
  if (res.status === 404 || res.status === 410) {
    let hint = '';
    try { hint = (await res.text()).slice(0, 200); } catch (err) {}
    return { ok: false, status: res.status, expired: true, hint };
  }
  if (!res.ok) {
    let hint = '';
    try { hint = (await res.text()).slice(0, 200); } catch (err) {}
    return { ok: false, status: res.status, retryable: res.status >= 500 || res.status === 429, hint };
  }
  return { ok: true, status: res.status };
}

function buildPresencePushPayload(user, rec) {
  const nick = cleanNick(rec.nick) || cleanNick(user.nick) || '친구';
  let title, body, url;
  if (rec.state === 'seated') {
    title = `☕ ${nick}님이 자리에 앉았어요`;
    body = `${rec.floor}층 ${rec.zoneName} · ${rec.seat}번 자리`;
    url = `${PUSH_SITE_BASE}?floor=${rec.floor}&zone=${encodeURIComponent(rec.zoneId)}&seat=${rec.seat}`;
  } else {
    title = `☕ ${nick}님이 카페에 들어왔어요`;
    body = rec.state === 'studio' ? '지금 서재에 접속했어요. 카페 라운지에서 만나요.' : '지금 카페 라운지에 입장했어요.';
    url = `${PUSH_SITE_BASE}?floor=1&zone=${rec.state === 'studio' ? 'studio' : 'lobby'}&seat=`;
  }
  return {
    title, body, url,
    tag: `${user.uid}:${rec.sig}`,
    fromUid: user.uid,
    nick,
    sig: rec.sig,
    state: rec.state,
    floor: rec.floor || 0,
    seat: rec.seat || 0,
    zoneId: rec.zoneId || '',
    zoneName: rec.zoneName || '',
    ts: Date.now()
  };
}

/* 입장/착석 변화를 친구들에게 알립니다 — 같은 친구·같은 상태/좌석은 4분 쿨다운 */
async function notifyFriendsOfPresence(env, user, rec) {
  const kv = env.PUSH_KV;
  const uid = user.uid;
  if (!env.VAPID_PRIVATE_KEY || !env.VAPID_PUBLIC_KEY) return { sent: 0, targets: 0, skipped: 0 };
  const idx = await getIdx(env, uid);
  const friendUids = idx.friends;
  if (!friendUids.length) return { sent: 0, targets: 0, skipped: 0 };
  let sent = 0, targets = 0, skipped = 0;
  const payload = buildPresencePushPayload(user, rec);
  const enterState = rec.state !== 'seated';
  for (const f of friendUids) {
    try {
      const rel = await getRel(env, uid, f);
      if (!rel || rel.status !== 'accepted') continue;
      if (rel.notify && rel.notify[f] === false) continue;   // 받는 친구가 이 친구 알림을 꺼 둠
      const cdKey = `oc:cd:${f}:${uid}:${rec.sig}`;
      if (await kv.get(cdKey)) { skipped++; continue; }
      const subDoc = await kvGetJson(kv, 'oc:push:' + f);
      const subs = (subDoc && Array.isArray(subDoc.subs)) ? subDoc.subs : [];
      if (!subs.length) { skipped++; continue; }
      targets++;
      await kv.put(cdKey, '1', { expirationTtl: enterState ? PUSH_ENTER_COOLDOWN_TTL_SEC : PUSH_COOLDOWN_TTL_SEC });
      let expiredAny = false;
      const kept = [];
      for (const sub of subs.slice()) {
        const r = await sendPushToSubscription(sub, payload, env, { ttl: 3600, urgency: 'high' });
        if (r.ok) { sent++; kept.push(sub); }
        else if (r.expired) { expiredAny = true; }
        else kept.push(sub);
      }
      if (expiredAny) {
        if (kept.length) await kvPutJson(kv, 'oc:push:' + f, { subs: kept, updatedAt: Date.now() });
        else await kv.delete('oc:push:' + f);
      }
    } catch (err) { /* 한 친구 실패가 다른 친구 알림을 막지 않습니다 */ }
  }
  return { sent, targets, skipped };
}

/* ---------- 입장/착석 상태 보고 ---------- */
async function handlePresence(env, auth, me, body) {
  const kv = env.PUSH_KV;
  const uid = me.uid;
  const now = Date.now();
  let state = String((body && body.state) || '');
  if (!['seated', 'lobby', 'studio', 'offline'].includes(state)) throw pushHttpError(400, 'bad_state');
  const nick = cleanNick(body.nick) || me.nick;
  const user = await ensureUserRecord(env, auth, nick);

  let floor = 0, seat = 0, zone = null;
  if (state === 'seated') {
    seat = Number(body.seat);
    floor = Number(body.floor) === 2 ? 2 : 1;
    zone = cafeZoneOfSeat(seat);
    if (!zone) { state = 'lobby'; seat = 0; floor = 0; }
    else { floor = zone.floor; }
  }
  const sid = String((body && body.sid) || '').slice(0, 48);   // 앱을 새로 연 '방문' 구분값 (강제 종료 뒤 재접속도 접속으로 인식)
  const sig = state === 'seated' ? `seat:${floor}:${seat}` : state;
  const prev = await kvGetJson(kv, 'oc:presence:' + uid);
  const prevOnline = Boolean(prev && prev.state !== 'offline' && (now - (Number(prev.updatedAt) || 0) <= PRESENCE_TTL_MS));
  const prevSig = prevOnline ? String(prev.sig || '') : 'offline';
  const prevSid = (prevOnline && prev) ? String(prev.sid || '') : '';

  if (state === 'offline') {
    if (prev && prev.state === 'offline') return { ok: true, state: 'offline', changed: false, notified: 0 };
    await kvPutJson(kv, 'oc:presence:' + uid, { uid, state: 'offline', sig: 'offline', nick: user.nick, updatedAt: now, stateChangedAt: now }, { expirationTtl: 7 * 86400 });
    return { ok: true, state: 'offline', changed: prevOnline, notified: 0 };
  }

  // 앱을 새로 열었는데(다른 sid) 이전 기록이 아직 '온라인'으로 남아 있던 경우(휴대폰 강제 종료·네트워크 끊김)도
  // 새 접속으로 봅니다.
  const newSession = Boolean(prevOnline && sid && prevSid && sid !== prevSid);
  const changed = prevSig !== sig || newSession;
  const record = {
    uid, state, sig, sid,
    floor: floor || 0, seat: seat || 0,
    zoneId: zone ? zone.id : '', zoneName: zone ? zone.name : '',
    seatLabel: zone ? cafeSeatLabelOf(seat, floor, zone) : '',
    nick: user.nick,
    updatedAt: now,
    stateChangedAt: changed ? now : ((prev && prevOnline && Number(prev.stateChangedAt)) || now)
  };
  // 기존 기록(prev)과 state·sig·nick·sid 가 모두 같고 마지막 갱신(updatedAt)이 10분 안이면
  // KV 쓰기를 건너뛰고 그대로 반환합니다 (Workers KV 쓰기 한도 절약).
  //  - sid 가 다르면(새 방문·재접속) newSession → changed 이므로 아래에서 바로 기록하고 친구 입장 푸시도 그대로 보냅니다.
  //  - state / sig(좌석 이동) / nick 중 하나라도 바뀌면 sameAsPrev 가 false 라 바로 기록합니다.
  //  - 10분이 지나면 needWrite 가 true 라 다시 기록해 온라인 표시(PRESENCE_TTL_MS 12분)를 이어 갑니다.
  const sameAsPrev = Boolean(prev) && prevOnline
    && String(prev.state || '') === state
    && String(prev.sig || '') === sig
    && String(prev.sid || '') === sid
    && String(prev.nick || '') === String(user.nick || '');
  const freshPrev = Boolean(prev) && (now - (Number(prev.updatedAt) || 0)) < PRESENCE_WRITE_REFRESH_MS;
  if (sameAsPrev && freshPrev) {
    return { ok: true, state, changed: false, skipped: 'unchanged', notified: 0, stateChangedAt: record.stateChangedAt };
  }
  const nickChanged = Boolean(prev) && String(prev.nick || '') !== String(user.nick || '');
  // 같은 상태가 이어지면 10분에 한 번만 다시 씁니다 (온라인 표시 유지 + KV 쓰기 절약)
  const needWrite = changed || nickChanged || !prevOnline || !prev || (now - (Number(prev.updatedAt) || 0) >= PRESENCE_WRITE_REFRESH_MS);
  if (!needWrite) return { ok: true, state, changed: false, skipped: 'unchanged', notified: 0, stateChangedAt: record.stateChangedAt };

  await kvPutJson(kv, 'oc:presence:' + uid, record, { expirationTtl: 7 * 86400 });
  let notified = 0, targets = 0;
  if (changed) {
    // 앉았을 때(착석·이동)와 '접속(입장)'할 때 알립니다.
    // 자리에서 일어나 대기 모드/작업실로 간 것(seated → lobby/studio, 같은 방문 안에서)은 입장 알림이 아닙니다.
    const isEnter = state !== 'seated' && (!prevOnline || newSession);
    if (state === 'seated' || isEnter) {
      const r = await notifyFriendsOfPresence(env, user, record);
      notified = r.sent; targets = r.targets;
    }
  }
  return { ok: true, state, changed, notified, targets, stateChangedAt: record.stateChangedAt };
}

/* ---------- 푸시 구독 ---------- */
function isAllowedPushEndpoint(endpoint) {
  let url;
  try { url = new URL(String(endpoint || '')); } catch (err) { return false; }
  if (url.protocol !== 'https:') return false;
  const h = url.hostname.toLowerCase();
  // Chrome/Android(Chrome·엣지·삼성인터넷 등) FCM: fcm.googleapis.com/fcm/send/… 또는 jmt17.google.com/fcm/send/…
  if ((h === 'fcm.googleapis.com' || h.endsWith('.googleapis.com') || h === 'google.com' || h.endsWith('.google.com')) && (url.pathname.indexOf('/fcm/') === 0 || url.pathname.indexOf('/wp/') === 0)) return true;
  return h === 'updates.push.services.mozilla.com'
    || h.endsWith('.push.services.mozilla.com')
    || h === 'web.push.apple.com'
    || h.endsWith('.push.apple.com')
    || h.endsWith('.notify.windows.com');
}

async function handleSubscribe(env, auth, me, body, request) {
  const kv = env.PUSH_KV;
  const uid = me.uid;
  const sub = (body && body.subscription && typeof body.subscription === 'object') ? body.subscription : body;
  const endpoint = String((sub && sub.endpoint) || '');
  const keys = (sub && sub.keys) || {};
  const p256dh = String(keys.p256dh || keys.p256_dh || '');
  const authKey = String(keys.auth || '');
  if (!isAllowedPushEndpoint(endpoint)) throw pushHttpError(400, 'bad_endpoint');
  if (endpoint.length > 1024) throw pushHttpError(400, 'bad_endpoint');
  let okKey = false;
  try { const p = b64urlDecode(p256dh); const a = b64urlDecode(authKey); okKey = p.length === 65 && p[0] === 0x04 && a.length >= 16 && a.length <= 64; } catch (err) { okKey = false; }
  if (!okKey) throw pushHttpError(400, 'bad_keys');
  const doc = (await kvGetJson(kv, 'oc:push:' + uid)) || { subs: [] };
  let subs = Array.isArray(doc.subs) ? doc.subs.filter(s => s && s.endpoint !== endpoint) : [];
  subs.push({
    endpoint,
    keys: { p256dh, auth: authKey },
    ua: String((body && body.ua) || request.headers.get('User-Agent') || '').slice(0, 180),
    addedAt: Date.now()
  });
  if (subs.length > MAX_SUBS_PER_USER) subs = subs.slice(subs.length - MAX_SUBS_PER_USER);
  await kvPutJson(kv, 'oc:push:' + uid, { subs, updatedAt: Date.now() });
  return { ok: true, count: subs.length };
}

async function handleUnsubscribe(env, me, body) {
  const kv = env.PUSH_KV;
  const uid = me.uid;
  const endpoint = String((body && (body.endpoint || (body.subscription && body.subscription.endpoint))) || '');
  const doc = (await kvGetJson(kv, 'oc:push:' + uid)) || { subs: [] };
  const subs = (Array.isArray(doc.subs) ? doc.subs : []).filter(s => s && (!endpoint || s.endpoint !== endpoint));
  if (subs.length) await kvPutJson(kv, 'oc:push:' + uid, { subs, updatedAt: Date.now() });
  else await kv.delete('oc:push:' + uid);
  return { ok: true, count: subs.length };
}

async function handlePushTest(env, me, body) {
  const kv = env.PUSH_KV;
  const uid = me.uid;
  const dryRun = Boolean(body && body.dryRun);
  const only = String((body && body.endpoint) || '');
  const doc = await kvGetJson(kv, 'oc:push:' + uid);
  let subs = (doc && Array.isArray(doc.subs)) ? doc.subs : [];
  if (only) subs = subs.filter(s => s.endpoint === only);
  if (!subs.length) throw pushHttpError(409, 'no_subscription');
  const payload = {
    title: '🔔 observerCAFE 테스트 알림',
    body: '친구 알림이 이 기기로 잘 도착해요!',
    url: PUSH_SITE_BASE,
    tag: 'observercafe-test-' + Date.now(),
    test: true,
    ts: Date.now()
  };
  const results = [];
  let expiredAny = false;
  const kept = [];
  for (const sub of subs) {
    const r = await sendPushToSubscription(sub, payload, env, { dryRun, ttl: 3600, urgency: 'high' });
    if (!dryRun && r.expired) { expiredAny = true; results.push(r); continue; }
    if (!dryRun) kept.push(sub);
    results.push(r);
  }
  if (!dryRun && expiredAny) {
    const allSubs = (doc.subs || []).filter(s => kept.some(k => k.endpoint === s.endpoint) || s.endpoint !== only);
    if (allSubs.length) await kvPutJson(kv, 'oc:push:' + uid, { subs: allSubs, updatedAt: Date.now() });
    else await kv.delete('oc:push:' + uid);
  }
  return { ok: true, dryRun, payload, results };
}

/* ---------- 친구 1:1 쪽지 (2026-12-30) ---------- */
function cleanDmText(v) {
  return String(v == null ? '' : v)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, DM_MAX_LEN);
}
function dmPairKey(a, b) { return a < b ? `oc:dm:${a}|${b}` : `oc:dm:${b}|${a}`; }

async function handleDmSend(env, meUser, body) {
  const kv = env.PUSH_KV;
  const uid = meUser.uid;
  const toUid = String((body && body.toUid) || '').slice(0, 128);
  const text = cleanDmText(body && body.text);
  if (!toUid) throw pushHttpError(400, 'bad_request');
  if (toUid === uid) throw pushHttpError(400, 'self');
  if (!text) throw pushHttpError(400, 'empty_text');
  const rel = await getRel(env, uid, toUid);
  if (!rel || rel.status !== 'accepted') throw pushHttpError(403, 'not_friends');   // 서로 친구일 때만
  const now = Date.now();
  const key = dmPairKey(uid, toUid);
  const doc = (await kvGetJson(kv, key)) || { messages: [] };
  const messages = Array.isArray(doc.messages) ? doc.messages.slice() : [];
  const msg = { id: 'm' + now.toString(36) + Math.random().toString(36).slice(2, 6), from: uid, to: toUid, text, at: now };
  messages.push(msg);
  await kvPutJson(kv, key, { messages: messages.slice(-DM_MAX_MESSAGES), updatedAt: now });
  // 받는 친구의 안 읽은 개수 +1
  const dmuKey = 'oc:dmu:' + toUid;
  const dmu = (await kvGetJson(kv, dmuKey)) || { counts: {} };
  if (!dmu.counts || typeof dmu.counts !== 'object') dmu.counts = {};
  dmu.counts[uid] = Math.max(0, Math.floor(Number(dmu.counts[uid]) || 0)) + 1;
  await kvPutJson(kv, dmuKey, { counts: dmu.counts, updatedAt: now });
  // 받는 친구가 알림을 구독 중이면 잠금화면 쪽지 알림
  let pushed = 0;
  try {
    const subDoc = await kvGetJson(kv, 'oc:push:' + toUid);
    const subs = (subDoc && Array.isArray(subDoc.subs)) ? subDoc.subs : [];
    if (subs.length) {
      const nick = cleanNick(meUser.nick) || '친구';
      const preview = text.replace(/\s+/g, ' ').slice(0, 80);
      const payload = {
        title: `💌 ${nick}님의 쪽지`,
        body: preview,
        url: `${PUSH_SITE_BASE}?dm=${encodeURIComponent(uid)}`,
        tag: `dm:${uid}`,
        dm: true, fromUid: uid, nick, text: preview, ts: now
      };
      const kept = []; let expiredAny = false;
      for (const sub of subs.slice()) {
        const r = await sendPushToSubscription(sub, payload, env, { ttl: 3600, urgency: 'high' });
        if (r.ok) { pushed++; kept.push(sub); }
        else if (r.expired) expiredAny = true;
        else kept.push(sub);
      }
      if (expiredAny) {
        if (kept.length) await kvPutJson(kv, 'oc:push:' + toUid, { subs: kept, updatedAt: Date.now() });
        else await kv.delete('oc:push:' + toUid);
      }
    }
  } catch (err) {}
  return { ok: true, message: msg, pushed };
}

async function handleDmList(env, meUser, withUid) {
  const kv = env.PUSH_KV;
  const uid = meUser.uid;
  const other = String(withUid || '').slice(0, 128);
  if (!other) throw pushHttpError(400, 'bad_request');
  const rel = await getRel(env, uid, other);
  if (!rel || rel.status !== 'accepted') throw pushHttpError(403, 'not_friends');
  const doc = (await kvGetJson(kv, dmPairKey(uid, other))) || { messages: [] };
  const messages = (Array.isArray(doc.messages) ? doc.messages : [])
    .filter(m => m && (m.from === uid || m.from === other))
    .map(m => ({ id: String(m.id || ''), from: String(m.from), to: String(m.to), text: String(m.text || '').slice(0, DM_MAX_LEN), at: Number(m.at) || 0 }));
  const otherUser = await kvGetJson(kv, 'oc:user:' + other);
  // 읽음 처리 (안 읽은 개수가 있을 때만 KV 쓰기 — 무료 쓰기 한도 절약)
  const dmuKey = 'oc:dmu:' + uid;
  const dmu = (await kvGetJson(kv, dmuKey)) || { counts: {} };
  if (dmu.counts && Number(dmu.counts[other]) > 0) {
    dmu.counts[other] = 0;
    await kvPutJson(kv, dmuKey, { counts: dmu.counts, updatedAt: Date.now() });
  }
  return { ok: true, serverTime: Date.now(), with: { uid: other, nick: (otherUser && otherUser.nick) || '친구' }, messages };
}

async function buildBadgePayload(env, meUser) {
  const kv = env.PUSH_KV;
  const uid = meUser.uid;
  const idx = await getIdx(env, uid);
  const incoming = [];
  for (const f of idx.incoming) {
    const rel = await getRel(env, uid, f);
    if (!rel || rel.status !== 'pending' || rel.from !== f) continue;
    const u = await kvGetJson(kv, 'oc:user:' + f);
    incoming.push({ uid: f, nick: (u && u.nick) || '카페회원', code: (u && u.code) || '', at: Number(rel.createdAt) || 0 });
  }
  const dmu = (await kvGetJson(kv, 'oc:dmu:' + uid)) || {};
  const counts = (dmu && dmu.counts && typeof dmu.counts === 'object') ? dmu.counts : {};
  const byUid = {};
  let unread = 0;
  Object.keys(counts).forEach(k => {
    const n = Math.max(0, Math.floor(Number(counts[k]) || 0));
    if (n > 0) { byUid[k] = n; unread += n; }
  });
  return { ok: true, serverTime: Date.now(), incoming, unread, byUid, friendCount: (idx.friends || []).length };
}

/* ---------- 라우터 ---------- */
async function handlePush(request, env, cors, url) {
  const path = url.pathname.replace(/\/+$/, '');
  const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store', ...extra }
  });
  if (!env || !env.PUSH_KV) return json({ ok: false, error: 'kv_not_bound' }, 503);

  try {
    if (path === '/push/health' && request.method === 'GET') {
      return json({
        ok: true, service: PUSH_SERVICE, time: Date.now(),
        kv: true,
        vapidConfigured: Boolean(env.VAPID_PRIVATE_KEY && env.VAPID_PUBLIC_KEY),
        firebaseProject: String(env.FIREBASE_PROJECT_ID || FIREBASE_PROJECT_DEFAULT)
      });
    }
    if (path === '/push/vapid-public-key' && request.method === 'GET') {
      const key = String(env.VAPID_PUBLIC_KEY || '');
      return json({ ok: Boolean(key), configured: Boolean(key && env.VAPID_PRIVATE_KEY), key }, 200, key ? { 'Cache-Control': 'public, max-age=3600' } : {});
    }
    if (request.method !== 'POST' && request.method !== 'GET') return json({ ok: false, error: 'method_not_allowed' }, 405);

    // --- 여기부터는 로그인한 카페회원(Firebase ID Token)만 ---
    const authHeader = request.headers.get('Authorization') || '';
    const idToken = /^Bearer\s+/i.test(authHeader) ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
    let auth;
    try { auth = await verifyFirebaseIdToken(idToken, env); }
    catch (err) {
      const status = (err && err.status) || 401;
      return json({ ok: false, error: (err && err.code) || 'unauthorized' }, status);
    }
    if (auth.anonymous) return json({ ok: false, error: 'member_only', message: '카페회원(이메일 계정)만 사용할 수 있어요.' }, 403);

    let body = {};
    if (request.method === 'POST') {
      const raw = await request.text();
      if (raw.length > 20000) return json({ ok: false, error: 'too_large' }, 413);
      if (raw) { try { body = JSON.parse(raw); } catch (err) { return json({ ok: false, error: 'bad_json' }, 400); } }
      if (!body || typeof body !== 'object') body = {};
    }

    if (path === '/push/me' && request.method === 'GET') {
      const me = await ensureUserRecord(env, auth, '');
      return json({ ok: true, me: { uid: me.uid, code: me.code, nick: me.nick, email: me.email || '' } });
    }
    if (path === '/push/register' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, cleanNick(body.nick));
      return json({ ok: true, me: { uid: me.uid, code: me.code, nick: me.nick, email: me.email || '' } });
    }
    if (path === '/push/friends' && request.method === 'GET') {
      const me = await ensureUserRecord(env, auth, cleanNick(request.headers.get('X-Cafe-Nick') || ''));
      return json(await buildFriendsPayload(env, me));
    }
    if (path === '/push/badge' && request.method === 'GET') {
      const me = await ensureUserRecord(env, auth, cleanNick(request.headers.get('X-Cafe-Nick') || ''));
      return json(await buildBadgePayload(env, me));
    }
    if (path === '/push/dm/send' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, cleanNick(body.nick) || cleanNick(request.headers.get('X-Cafe-Nick') || ''));
      return json(await handleDmSend(env, me, body));
    }
    if (path === '/push/dm/list' && request.method === 'GET') {
      const me = await ensureUserRecord(env, auth, '');
      return json(await handleDmList(env, me, url.searchParams.get('with') || ''));
    }
    if (path === '/push/dm/unread' && request.method === 'GET') {
      const me = await ensureUserRecord(env, auth, '');
      const dmu = (await kvGetJson(env.PUSH_KV, 'oc:dmu:' + me.uid)) || {};
      const counts = (dmu && dmu.counts && typeof dmu.counts === 'object') ? dmu.counts : {};
      return json({ ok: true, counts });
    }
    if (path === '/push/presence' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, cleanNick(body.nick));
      return json(await handlePresence(env, auth, me, body));
    }
    if (path === '/push/subscribe' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, '');
      return json(await handleSubscribe(env, auth, me, body, request));
    }
    if (path === '/push/unsubscribe' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, '');
      return json(await handleUnsubscribe(env, me, body));
    }
    if (path === '/push/test' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, '');
      return json(await handlePushTest(env, me, body));
    }
    if (path === '/push/friends/request' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, cleanNick(body.nick));
      const target = await resolveMember(env, body);
      if (!target) return json({ ok: false, error: 'not_found' }, 404);
      const r = await friendRequest(env, me, target.uid);
      return json(r);
    }
    if (path === '/push/friends/accept' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, '');
      const other = String(body.uid || '');
      if (!other) return json({ ok: false, error: 'bad_request' }, 400);
      await acceptFriendRequest(env, me.uid, other);
      return json({ ok: true, status: 'accepted' });
    }
    if (path === '/push/friends/decline' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, '');
      return json(await friendDecline(env, me.uid, String(body.uid || '')));
    }
    if (path === '/push/friends/cancel' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, '');
      return json(await friendCancel(env, me.uid, String(body.uid || '')));
    }
    if (path === '/push/friends/remove' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, '');
      return json(await friendRemove(env, me.uid, String(body.uid || '')));
    }
    if (path === '/push/friends/notify' && request.method === 'POST') {
      const me = await ensureUserRecord(env, auth, '');
      return json(await friendSetNotify(env, me.uid, String(body.uid || ''), body.on !== false));
    }
    return json({ ok: false, error: 'not_found' }, 404);
  } catch (err) {
    if (err && err.status) return json({ ok: false, error: err.code || 'error' }, err.status);
    return json({ ok: false, error: 'server_error' }, 500);
  }
}

/* ==========================================================================
   미래 우체국 (/mail/*) — 2026-12-27 추가
   --------------------------------------------------------------------------
   카페회원(이메일 계정)만 쓸 수 있고, 미래의 자기 자신에게 편지를 예약해 두면
   약속한 날짜·시간에 **본인 가입 이메일**로 편지가 도착합니다.

   - 받는 이메일은 요청 본문이 아니라 Firebase ID Token 의 `email` 로 고정합니다.
     (다른 사람 주소로 보내는 스팸·오남용 불가)
   - 저장소: Workers KV `PUSH_KV` (기존 푸시·친구와 같은 네임스페이스, 새 접두사만 사용)
       oc:letter:{uid}:{id}     편지 원본 {id, uid, toEmail, title, body, createdAt, deliverAt, sealed, status, ...}
       oc:letters:{uid}         내 편지 목록 메타 {items:[...]}  (본문 제외 — 목록 응답에서 봉인 편지 본문은 서버가 지워 보냄)
       oc:mailq:{deliverAtMs}:{uid}:{id}   발송 대기 큐 포인터 (deliverAtMs 13자리 0채움 → KV 목록이 시간순)
       oc:mailcd:{uid}:{YYYYMMDD}          하루 생성 수 카운터 (KST 날짜, TTL 2일)
   - 상태(status): 'pending' → 'sent' | 'cancelled' | 'failed'
       pending + sealed === true  이면 도착 전까지 본문을 응답에 담지 않습니다.
   - 실제 발송: Resend HTTP API (https://api.resend.com/emails)
       Worker Secret `RESEND_API_KEY` + 환경변수/바인딩 `MAIL_FROM` (예: "observerCAFE 우체국 <noreply@도메인>")
       두 값이 있으면 Cron(scheduled) 이 매일 자정(KST)에 만기된 pending 편지를 오래된 순서대로 일괄 발송합니다.
       키가 아직 없으면 편지는 예약·보관만 되고(pending · awaitingProvider) 키가 연결된 뒤
       다음 Cron 부터 밀린 편지가 오래된 순서대로 자동 발송됩니다.
   - Cron Trigger: 매일 KST 00:00 = UTC 15:00 · 0 15 * * *  (scheduled() → processMailQueue() · 하루 1번 일괄 발송)
   - 발송 키(RESEND_API_KEY·MAIL_FROM)가 없으면 processMailQueue() 는 KV list() 를 하지 않고
     즉시 { ok:true, skipped:'mail_not_configured' } 로 끝납니다 (Workers KV list 무료 한도 절약).
   ========================================================================== */
const MAIL_SERVICE = 'observercafe-mail-v1';
const MAIL_RESEND_API = 'https://api.resend.com/emails';
const MAIL_SITE_URL = 'https://observerless.github.io/observercafe/';
const MAIL_DEFAULT_TITLE = '미래의 나에게 보내는 편지';
const MAIL_MIN_LEAD_MS = 10 * 60 * 1000;               // 최소 지금 + 10분
const MAIL_MAX_LEAD_MS = 5 * 365 * 86400 * 1000;        // 최대 5년 뒤
const MAIL_MAX_TITLE_CHARS = 80;
const MAIL_MAX_BODY_CHARS = 3000;
const MAIL_MAX_PENDING_PER_USER = 30;                  // 대기(pending) 편지 상한
const MAIL_MAX_DAILY_PER_USER = 10;                    // 하루(KST) 생성 상한
const MAIL_MAX_ATTEMPTS = 6;                           // 재시도 포함 발송 시도 상한
const MAIL_RATE_TTL_SEC = 2 * 86400;
const MAIL_QUEUE_PREFIX = 'oc:mailq:';
const MAIL_ID_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function mailHttpJson(cors, body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store', ...extra }
  });
}

function mailIdRandom(len) {
  const bytes = new Uint8Array(len || 6);
  crypto.getRandomValues(bytes);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += MAIL_ID_ALPHABET[bytes[i] % MAIL_ID_ALPHABET.length];
  return s;
}

function kstDateOf(ms) {
  const d = new Date(Number(ms) + 9 * 3600 * 1000);
  return {
    y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(),
    wd: '일월화수목금토'[d.getUTCDay()], h: d.getUTCHours(), mi: d.getUTCMinutes()
  };
}
function kstYmd(ms) {
  const p = kstDateOf(ms);
  return `${p.y}${String(p.m).padStart(2, '0')}${String(p.d).padStart(2, '0')}`;
}
function kstDateLabel(ms) {
  const p = kstDateOf(ms);
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  return `${p.y}년 ${p.m}월 ${p.d}일 (${p.wd}) ${p.h < 12 ? '오전' : '오후'} ${h12}:${String(p.mi).padStart(2, '0')}`;
}

function mailLetterKey(uid, id) { return `oc:letter:${uid}:${id}`; }
function mailIndexKey(uid) { return `oc:letters:${uid}`; }
function mailQueueKey(deliverAtMs, uid, id) {
  return `${MAIL_QUEUE_PREFIX}${String(Math.max(0, Math.floor(Number(deliverAtMs) || 0))).padStart(13, '0')}:${uid}:${id}`;
}
function mailParseQueueKey(name) {
  const rest = String(name || '').slice(MAIL_QUEUE_PREFIX.length);
  const a = rest.indexOf(':');
  if (a <= 0) return null;
  const b = rest.indexOf(':', a + 1);
  if (b <= a) return null;
  const ms = Number(rest.slice(0, a));
  const uid = rest.slice(a + 1, b);
  const id = rest.slice(b + 1);
  if (!Number.isFinite(ms) || !uid || !id) return null;
  return { ms, uid, id };
}

function mailCleanTitle(v) {
  const t = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').replace(/\r/g, '').trim();
  const chars = Array.from(t);
  return chars.length ? chars.slice(0, MAIL_MAX_TITLE_CHARS).join('') : MAIL_DEFAULT_TITLE;
}
function mailCleanBody(v) {
  const t = String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  const chars = Array.from(t);
  return { text: chars.join(''), length: chars.length, over: chars.length > MAIL_MAX_BODY_CHARS };
}
function mailPublicMeta(l) {
  return {
    id: l.id, receiptNo: l.id, title: l.title,
    createdAt: l.createdAt, deliverAt: l.deliverAt,
    sealed: Boolean(l.sealed), status: l.status,
    sentAt: l.sentAt || null, cancelledAt: l.cancelledAt || null,
    awaitingProvider: Boolean(l.awaitingProvider && l.status === 'pending'),
    bodyLength: l.bodyLength || 0
  };
}
/* 봉인된 대기 편지는 본문을 절대 내보내지 않습니다. */
function mailCanReadBody(l) { return !(l && l.sealed && l.status === 'pending'); }
function mailPublicLetter(l) {
  const out = mailPublicMeta(l);
  out.toEmail = l.toEmail || '';
  out.locked = !mailCanReadBody(l);
  out.body = mailCanReadBody(l) ? l.body : null;
  out.sentTo = l.sentTo || null;
  out.lastError = l.status === 'failed' ? (l.lastError || '') : undefined;
  return out;
}

async function mailGetIndex(env, uid) {
  const doc = await kvGetJson(env.PUSH_KV, mailIndexKey(uid));
  const items = (doc && Array.isArray(doc.items)) ? doc.items.filter(x => x && x.id) : [];
  return items;
}
async function mailPutIndex(env, uid, items) {
  const sorted = items.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  await kvPutJson(env.PUSH_KV, mailIndexKey(uid), { items: sorted, updatedAt: Date.now() });
  return sorted;
}
async function mailIndexUpsert(env, uid, letter) {
  const items = await mailGetIndex(env, uid);
  const meta = mailPublicMeta(letter);
  const i = items.findIndex(x => x.id === meta.id);
  if (i >= 0) items[i] = meta; else items.unshift(meta);
  return mailPutIndex(env, uid, items);
}

async function mailDailyCount(env, uid, now) {
  const key = `oc:mailcd:${uid}:${kstYmd(now)}`;
  const raw = await env.PUSH_KV.get(key);
  const n = Number(raw) || 0;
  return { key, n };
}

/* ---------- 이메일 템플릿 (따뜻한 크림색 편지지 · 인라인 CSS 만 사용) ---------- */
function mailEscapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function renderLetterEmail(letter) {
  const title = String(letter.title || MAIL_DEFAULT_TITLE);
  const body = String(letter.body || '');
  const sentLabel = kstDateLabel(letter.createdAt);
  const arriveLabel = kstDateLabel(letter.deliverAt);
  const subject = `📮 [observerCAFE 미래 우체국] ${title}`;
  const bodyHtml = mailEscapeHtml(body).replace(/\n/g, '<br />');
  const html = [
    '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>' + mailEscapeHtml(title) + '</title></head>',
    '<body style="margin:0;padding:0;background:#f3e7cf;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3e7cf;padding:28px 12px;">',
    '<tr><td align="center">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fffaf0;border:2px solid #b98c56;border-radius:14px;overflow:hidden;font-family:\'Apple SD Gothic Neo\',\'Malgun Gothic\',\'Noto Sans KR\',Arial,sans-serif;">',
    // 머리 띠 — 빨간 우체통 색
    '<tr><td style="background:#b8392f;padding:16px 24px;color:#fff6e4;">',
    '<div style="font-size:11px;letter-spacing:3px;font-weight:700;opacity:.85;">SEOJAE POST OFFICE · TO THE FUTURE</div>',
    '<div style="font-size:22px;font-weight:800;margin-top:4px;letter-spacing:-.5px;">📮 미래 우체국</div>',
    '</td></tr>',
    // 날짜 줄
    '<tr><td style="padding:18px 24px 0 24px;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7ebd2;border:1px dashed #c9a26a;border-radius:10px;">',
    '<tr><td style="padding:10px 14px;font-size:12px;color:#7a5a3a;line-height:1.7;">',
    '<b style="color:#4a2b16;">보낸 날</b> &nbsp;' + mailEscapeHtml(sentLabel) + '<br />',
    '<b style="color:#4a2b16;">도착한 날</b> &nbsp;' + mailEscapeHtml(arriveLabel),
    '</td></tr></table>',
    '</td></tr>',
    // 제목
    '<tr><td style="padding:22px 24px 0 24px;">',
    '<div style="font-size:11px;font-weight:800;letter-spacing:2px;color:#b8392f;">LETTER FROM THE PAST</div>',
    '<h1 style="margin:6px 0 0;font-size:22px;line-height:1.4;color:#3d2413;font-weight:800;letter-spacing:-.3px;">' + mailEscapeHtml(title) + '</h1>',
    '<div style="height:1px;background:#e2cfa8;margin:16px 0 0;"></div>',
    '</td></tr>',
    // 본문 (줄바꿈 보존)
    '<tr><td style="padding:18px 24px 26px 24px;">',
    '<div style="font-size:15.5px;line-height:1.9;color:#3d2413;word-break:break-word;">' + bodyHtml + '</div>',
    '</td></tr>',
    // 꼬리말
    '<tr><td style="background:#f7ebd2;border-top:1px solid #e2cfa8;padding:16px 24px;font-size:11.5px;color:#8a6a4a;line-height:1.7;">',
    '이 편지는 observerCAFE 미래 우체국의 <b>‘미래의 나에게 보내는 편지’</b>예요.<br />',
    '약속한 날에 조용히 도착했어요. 편안한 마음으로 천천히 읽어 보세요.<br />',
    '<a href="' + MAIL_SITE_URL + '" style="color:#b8392f;font-weight:700;text-decoration:none;">☕ observerCAFE 서재 카페로 가기 →</a>',
    '</td></tr>',
    '</table>',
    '<div style="max-width:600px;margin:14px auto 0;font-size:10.5px;color:#a1876a;text-align:center;line-height:1.6;">observerCAFE · SEOJAE LOUNGE — 이 메일은 미래 우체국에서 보낸 예약 편지예요.</div>',
    '</td></tr></table></body></html>'
  ].join('');
  const text = [
    '📮 observerCAFE · 미래 우체국',
    '',
    title,
    '',
    body,
    '',
    '-----------------------------',
    '보낸 날: ' + sentLabel,
    '도착한 날: ' + arriveLabel,
    '',
    '이 편지는 observerCAFE 미래 우체국의 ‘미래의 나에게 보내는 편지’예요.',
    MAIL_SITE_URL
  ].join('\n');
  return { subject, html, text };
}

/* ---------- 실제 발송 (Resend HTTP API) ---------- */
function mailProviderState(env) {
  const apiKey = String((env && env.RESEND_API_KEY) || '').trim();
  const from = String((env && env.MAIL_FROM) || '').trim();
  return { configured: Boolean(apiKey && from), apiKey, from };
}
async function mailSendViaResend(env, letter) {
  const p = mailProviderState(env);
  if (!p.configured) return { ok: false, retryable: true, error: 'provider_not_configured' };
  const rendered = renderLetterEmail(letter);
  const payload = {
    from: p.from,
    to: [letter.toEmail],
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text
  };
  let res;
  try {
    res = await fetch(MAIL_RESEND_API, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${p.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    return { ok: false, retryable: true, error: 'fetch_failed' };
  }
  let data = {};
  try { data = await res.json(); } catch (err) { data = {}; }
  if (res.ok && data && data.id) return { ok: true, id: String(data.id), provider: 'resend' };
  const msg = (data && (data.message || data.error || data.name)) ? String(data.message || data.error || data.name).slice(0, 180) : '';
  // 429(요청 과다) · 5xx 는 다시 시도, 그 밖의 4xx(발신 주소 미인증 등)는 설정 문제로 실패 처리
  const retryable = res.status === 429 || res.status >= 500;
  return { ok: false, retryable, error: `resend_${res.status}${msg ? ':' + msg : ''}` };
}

/* ---------- 만기 편지 발송 큐 처리 (Cron · 수동 드라이런 공용) ---------- */
async function processMailQueue(env, opts) {
  const o = opts || {};
  const kv = env && env.PUSH_KV;
  if (!kv) return { ok: false, error: 'kv_not_bound' };
  const now = Number.isFinite(o.now) ? Number(o.now) : Date.now();
  const maxItems = Math.max(1, Math.min(Number(o.limit) || 25, 100));
  const dryRun = Boolean(o.dryRun);
  const provider = mailProviderState(env);
  // 발송 키(RESEND_API_KEY·MAIL_FROM)가 없으면 보낼 수 없으니 KV list() 도 하지 않고 바로 끝냅니다.
  // (Cron 이 하루 몇 번씩 kv.list() 를 불러 list 한도를 낭비하지 않도록 — Workers KV 무료 한도 절약)
  if (!provider.configured) return { ok: true, dryRun, emailConfigured: false, now, skipped: 'mail_not_configured' };
  const out = { ok: true, dryRun, emailConfigured: provider.configured, now, scanned: 0, due: 0, sent: 0, awaitingProvider: 0, failed: 0, retried: 0, results: [] };
  let cursor;
  let stop = false;
  const dueKeys = [];
  for (let page = 0; page < 5 && !stop; page++) {
    const listing = await kv.list(cursor ? { prefix: MAIL_QUEUE_PREFIX, limit: 1000, cursor } : { prefix: MAIL_QUEUE_PREFIX, limit: 1000 });
    const keys = Array.isArray(listing && listing.keys) ? listing.keys : [];
    out.scanned += keys.length;
    for (const k of keys) {
      const parsed = mailParseQueueKey(k && k.name);
      if (!parsed) continue;
      if (parsed.ms > now) { stop = true; break; }   // KV 목록은 키 이름(시간) 순 — 더 뒤는 만기가 아님
      dueKeys.push({ name: k.name, ...parsed });
      if (dueKeys.length >= maxItems) { stop = true; break; }
    }
    if (stop || (listing && listing.list_complete) || !(listing && listing.cursor)) break;
    cursor = listing.cursor;
  }
  out.due = dueKeys.length;
  for (const q of dueKeys) {
    const lkey = mailLetterKey(q.uid, q.id);
    const letter = await kvGetJson(kv, lkey);
    if (!letter || letter.status !== 'pending') {
      if (!dryRun) await kv.delete(q.name);
      out.results.push({ id: q.id, action: 'skip_missing_or_done' });
      continue;
    }
    if (dryRun) {
      const rendered = renderLetterEmail(letter);
      out.results.push({ id: q.id, action: 'would_send', to: letter.toEmail, subject: rendered.subject, htmlLength: rendered.html.length, textLength: rendered.text.length, providerConfigured: provider.configured });
      continue;
    }
    if (!provider.configured) {
      out.awaitingProvider++;
      if (!letter.awaitingProvider) {
        letter.awaitingProvider = true;
        letter.lastProviderCheckAt = now;
        await kvPutJson(kv, lkey, letter);
        await mailIndexUpsert(env, letter.uid, letter);
      }
      out.results.push({ id: q.id, action: 'awaiting_provider' });
      continue;
    }
    const r = await mailSendViaResend(env, letter);
    letter.attempts = (Number(letter.attempts) || 0) + 1;
    letter.lastAttemptAt = now;
    letter.awaitingProvider = false;
    if (r.ok) {
      letter.status = 'sent';
      letter.sentAt = now;
      letter.sentTo = letter.toEmail;
      letter.provider = r.provider || 'resend';
      letter.providerId = r.id || '';
      letter.lastError = '';
      await kvPutJson(kv, lkey, letter);
      await mailIndexUpsert(env, letter.uid, letter);
      await kv.delete(q.name);
      out.sent++;
      out.results.push({ id: q.id, action: 'sent', providerId: r.id || '' });
    } else if (r.retryable && letter.attempts < MAIL_MAX_ATTEMPTS) {
      // 잠시 뒤 다시: 큐 포인터를 백오프 시각으로 옮겨 둡니다 (편지의 deliverAt 은 그대로)
      const delayMs = Math.min(60 * 60 * 1000, 5 * 60 * 1000 * Math.pow(2, letter.attempts - 1));
      const nextAt = now + delayMs;
      letter.nextAttemptAt = nextAt;
      letter.lastError = r.error || 'send_failed';
      await kvPutJson(kv, lkey, letter);
      await kv.delete(q.name);
      await kv.put(mailQueueKey(nextAt, letter.uid, letter.id), '1');
      out.retried++;
      out.results.push({ id: q.id, action: 'retry_later', error: letter.lastError, attempts: letter.attempts });
    } else {
      letter.status = 'failed';
      letter.lastError = r.error || 'send_failed';
      await kvPutJson(kv, lkey, letter);
      await mailIndexUpsert(env, letter.uid, letter);
      await kv.delete(q.name);
      out.failed++;
      out.results.push({ id: q.id, action: 'failed', error: letter.lastError, attempts: letter.attempts });
    }
  }
  return out;
}

async function mailQueueStatus(env) {
  const kv = env.PUSH_KV;
  let total = 0, due = 0, awaiting = 0;
  const now = Date.now();
  let cursor;
  for (let page = 0; page < 5; page++) {
    let l;
    try { l = await kv.list(cursor ? { prefix: MAIL_QUEUE_PREFIX, limit: 1000, cursor } : { prefix: MAIL_QUEUE_PREFIX, limit: 1000 }); }
    catch (err) { break; }
    const keys = (l && Array.isArray(l.keys)) ? l.keys : [];
    total += keys.length;
    for (const k of keys) {
      const p = mailParseQueueKey(k && k.name);
      if (!p) continue;
      if (p.ms <= now) due++;
    }
    if ((l && l.list_complete) || !(l && l.cursor)) break;
    cursor = l.cursor;
  }
  return { total, due, awaiting };
}

/* ---------- 라우터 (/mail/*) ---------- */
async function handleMail(request, env, cors, url) {
  const path = url.pathname.replace(/\/+$/, '');
  if (!env || !env.PUSH_KV) return mailHttpJson(cors, { ok: false, error: 'kv_not_bound' }, 503);

  try {
    if (path === '/mail/health' && request.method === 'GET') {
      const provider = mailProviderState(env);
      const q = await mailQueueStatus(env);
      return mailHttpJson(cors, {
        ok: true,
        service: MAIL_SERVICE,
        time: Date.now(),
        kv: true,
        mailProvider: provider.configured ? 'resend' : 'none',
        emailConfigured: provider.configured,
        fromConfigured: Boolean(provider.from),
        keyConfigured: Boolean(provider.apiKey),
        pendingCount: q.total,
        dueCount: q.due,
        cron: '0 15 * * *',
        note: provider.configured
          ? '약속한 날짜·시간이 되면 Cron 이 본인 이메일로 실제 발송합니다.'
          : '메일 발송 키(RESEND_API_KEY·MAIL_FROM)가 아직 연결되지 않아 편지는 예약·보관만 되고, 키가 연결되면 약속한 날 자동 발송됩니다.'
      });
    }
    if (request.method !== 'POST' && request.method !== 'GET') return mailHttpJson(cors, { ok: false, error: 'method_not_allowed' }, 405);

    // --- 여기부터는 로그인한 카페회원(Firebase ID Token)만 ---
    const authHeader = request.headers.get('Authorization') || '';
    const idToken = /^Bearer\s+/i.test(authHeader) ? authHeader.replace(/^Bearer\s+/i, '').trim() : '';
    let auth;
    try { auth = await verifyFirebaseIdToken(idToken, env); }
    catch (err) {
      const status = (err && err.status) || 401;
      return mailHttpJson(cors, { ok: false, error: (err && err.code) || 'unauthorized' }, status);
    }
    if (auth.anonymous) return mailHttpJson(cors, { ok: false, error: 'member_only', message: '카페회원(이메일 계정)만 미래 우체국을 쓸 수 있어요.' }, 403);
    const myEmail = String(auth.email || '').trim();
    if (!myEmail || myEmail.indexOf('@') < 1) return mailHttpJson(cors, { ok: false, error: 'member_only', message: '카페회원(이메일 계정)만 미래 우체국을 쓸 수 있어요.' }, 403);

    let body = {};
    if (request.method === 'POST') {
      const raw = await request.text();
      if (raw.length > 24000) return mailHttpJson(cors, { ok: false, error: 'too_large' }, 413);
      if (raw) { try { body = JSON.parse(raw); } catch (err) { return mailHttpJson(cors, { ok: false, error: 'bad_json' }, 400); } }
      if (!body || typeof body !== 'object') body = {};
    }

    // GET /mail/letters — 내 편지 목록
    if (path === '/mail/letters' && request.method === 'GET') {
      const items = await mailGetIndex(env, auth.uid);
      const now = Date.now();
      const out = [];
      for (const meta of items.slice(0, 200)) {
        if (!meta.sealed || meta.status !== 'pending') {
          const letter = await kvGetJson(env.PUSH_KV, mailLetterKey(auth.uid, meta.id));
          if (letter) { out.push(mailPublicLetter(letter)); continue; }
        }
        out.push({ ...meta, toEmail: myEmail, locked: Boolean(meta.sealed && meta.status === 'pending'), body: null, due: meta.status === 'pending' && Number(meta.deliverAt) <= now });
      }
      const provider = mailProviderState(env);
      return mailHttpJson(cors, {
        ok: true, toEmail: myEmail, emailConfigured: provider.configured,
        items: out, count: out.length, time: now
      });
    }

    // POST /mail/letters — 새 편지 예약
    if (path === '/mail/letters' && request.method === 'POST') {
      const now = Date.now();
      const title = mailCleanTitle(body.title);
      const b = mailCleanBody(body.body);
      if (b.over) return mailHttpJson(cors, { ok: false, error: 'body_too_long', message: `본문은 ${MAIL_MAX_BODY_CHARS}자까지 쓸 수 있어요.` }, 400);
      if (b.length < 1) return mailHttpJson(cors, { ok: false, error: 'body_required', message: '편지 내용을 적어 주세요.' }, 400);
      const deliverAt = Date.parse(String(body.deliverAt || ''));
      if (!Number.isFinite(deliverAt)) return mailHttpJson(cors, { ok: false, error: 'bad_deliver_at', message: '도착 예정 날짜·시간을 확인해 주세요.' }, 400);
      if (deliverAt < now + MAIL_MIN_LEAD_MS - 30000) return mailHttpJson(cors, { ok: false, error: 'deliver_too_soon', message: '도착 예정 시각은 지금부터 10분 뒤 이후로 정해 주세요.' }, 400);
      if (deliverAt > now + MAIL_MAX_LEAD_MS) return mailHttpJson(cors, { ok: false, error: 'deliver_too_far', message: '도착 예정 시각은 지금부터 5년 안으로 정해 주세요.' }, 400);
      const sealed = body.sealed !== false;
      // 받는 이메일은 본문의 값을 절대 쓰지 않고 토큰의 가입 이메일로 고정합니다.
      const toEmail = myEmail;

      const items = await mailGetIndex(env, auth.uid);
      const pendingCount = items.filter(x => x && x.status === 'pending').length;
      if (pendingCount >= MAIL_MAX_PENDING_PER_USER) {
        return mailHttpJson(cors, { ok: false, error: 'too_many_pending', message: `배송 대기 중인 편지는 ${MAIL_MAX_PENDING_PER_USER}통까지 보관할 수 있어요.` }, 409);
      }
      const dc = await mailDailyCount(env, auth.uid, now);
      if (dc.n >= MAIL_MAX_DAILY_PER_USER) {
        return mailHttpJson(cors, { ok: false, error: 'daily_limit', message: `하루에 보낼 수 있는 편지는 ${MAIL_MAX_DAILY_PER_USER}통이에요. 내일 다시 보내 주세요.` }, 429);
      }

      let id = '';
      for (let i = 0; i < 5; i++) {
        const cand = `L${kstYmd(now).slice(2)}-${mailIdRandom(6)}`;
        const exists = await env.PUSH_KV.get(mailLetterKey(auth.uid, cand));
        if (!exists && !items.some(x => x.id === cand)) { id = cand; break; }
      }
      if (!id) return mailHttpJson(cors, { ok: false, error: 'id_failed' }, 500);

      const provider = mailProviderState(env);
      const letter = {
        id, uid: auth.uid, toEmail,
        title, body: b.text, bodyLength: b.length,
        createdAt: now, deliverAt, sealed,
        status: 'pending',
        awaitingProvider: !provider.configured,
        attempts: 0, lastError: ''
      };
      await kvPutJson(env.PUSH_KV, mailLetterKey(auth.uid, id), letter);
      await kvPutJson(env.PUSH_KV, mailQueueKey(deliverAt, auth.uid, id), '1');
      await mailIndexUpsert(env, auth.uid, letter);
      await env.PUSH_KV.put(dc.key, String(dc.n + 1), { expirationTtl: MAIL_RATE_TTL_SEC });

      return mailHttpJson(cors, {
        ok: true,
        letter: mailPublicLetter(letter),
        receiptNo: id,
        emailConfigured: provider.configured,
        message: provider.configured
          ? '우체국에 편지를 맡겼어요. 약속한 날짜에 내 이메일로 도착해요.'
          : '우체국에 편지를 맡겼어요. 지금은 예약·보관 상태이고, 메일 발송 키가 연결되면 약속한 날짜에 자동으로 발송돼요.'
      }, 201);
    }

    // /mail/letters/:id  (+ /cancel, /preview)
    const m = path.match(/^\/mail\/letters\/([A-Za-z0-9_-]{3,64})(?:\/(cancel|preview))?$/);
    if (m) {
      const id = m[1];
      const action = m[2] || '';
      const lkey = mailLetterKey(auth.uid, id);
      const letter = await kvGetJson(env.PUSH_KV, lkey);
      if (!letter || letter.uid !== auth.uid) return mailHttpJson(cors, { ok: false, error: 'not_found', message: '편지를 찾을 수 없어요.' }, 404);

      // GET /mail/letters/:id — 단건 조회 (봉인 중이면 본문 미반환)
      if (!action && request.method === 'GET') {
        return mailHttpJson(cors, { ok: true, letter: mailPublicLetter(letter), emailConfigured: mailProviderState(env).configured });
      }
      // POST /mail/letters/:id/cancel — 대기 편지 취소
      if (action === 'cancel' && request.method === 'POST') {
        if (letter.status !== 'pending') {
          return mailHttpJson(cors, { ok: false, error: 'not_cancellable', message: letter.status === 'sent' ? '이미 발송된 편지는 취소할 수 없어요.' : '이미 취소된 편지예요.' }, 409);
        }
        letter.status = 'cancelled';
        letter.cancelledAt = Date.now();
        letter.awaitingProvider = false;
        await kvPutJson(env.PUSH_KV, lkey, letter);
        try { await env.PUSH_KV.delete(mailQueueKey(letter.deliverAt, auth.uid, id)); } catch (err) {}
        await mailIndexUpsert(env, auth.uid, letter);
        return mailHttpJson(cors, { ok: true, cancelled: true, letter: mailPublicLetter(letter), message: '예약을 취소했어요. 이 편지는 발송되지 않아요.' });
      }
      // POST /mail/letters/:id/preview — 실제 발송 없이 이메일 HTML·텍스트 렌더링 미리보기
      if (action === 'preview' && request.method === 'POST') {
        const rendered = renderLetterEmail(letter);
        return mailHttpJson(cors, {
          ok: true, dryRun: true, id: letter.id, toEmail: letter.toEmail,
          subject: rendered.subject, html: rendered.html, text: rendered.text,
          htmlLength: rendered.html.length, textLength: rendered.text.length,
          emailConfigured: mailProviderState(env).configured
        });
      }
      return mailHttpJson(cors, { ok: false, error: 'not_found' }, 404);
    }

    return mailHttpJson(cors, { ok: false, error: 'not_found' }, 404);
  } catch (err) {
    if (err && err.status) return mailHttpJson(cors, { ok: false, error: err.code || 'error' }, err.status);
    return mailHttpJson(cors, { ok: false, error: 'server_error' }, 500);
  }
}

export default {
  async scheduled(event, env, ctx) {
    try {
      const r = await processMailQueue(env, { limit: 25 });
      console.log('mail cron:', JSON.stringify(r));
    } catch (err) {
      console.log('mail cron failed:', err && err.message ? err.message : String(err));
    }
  },
  async fetch(request, env) {
    const cors = corsFor(request);
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (url.pathname.replace(/\/+$/, '') === '/turn') {
      if (request.method !== 'GET') return new Response('Method Not Allowed', { status: 405, headers: cors });
      return handleTurn(request, env, cors);
    }

    if (url.pathname === '/push' || url.pathname.startsWith('/push/')) {
      return handlePush(request, env, cors, url);
    }

    if (url.pathname === '/mail' || url.pathname.startsWith('/mail/')) {
      return handleMail(request, env, cors, url);
    }

    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405, headers: cors });
    }

    const body = await request.text();
    if (!body || body.length > 20000) {
      return new Response('요청이 비었거나 너무 큽니다.', { status: 413, headers: cors });
    }

    let upstream;
    try {
      upstream = await fetch(UPSTREAM, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Referer': 'https://nara-speller.co.kr/old_speller/'
        },
        body
      });
    } catch (err) {
      return new Response('검사기 연결 실패: ' + err.message, { status: 502, headers: cors });
    }

    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { ...cors, 'Content-Type': 'text/html;charset=UTF-8', 'Cache-Control': 'no-store' }
    });
  }
};
