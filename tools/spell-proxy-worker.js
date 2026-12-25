/**
 * observerCAFE 맞춤법 중계 + 음성 TURN 자격증명 서버 (Cloudflare Worker)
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
 */

const UPSTREAM = 'https://nara-speller.co.kr/old_speller/results';
const TURN_API = 'https://rtc.live.cloudflare.com/v1/turn/keys';
const TURN_TTL_SECONDS = 3600;

// 이 주소들에서 온 요청만 허용합니다. 내 사이트 주소를 넣어 두세요.
const ALLOWED_ORIGINS = [
  'https://observerless.github.io',
  'http://localhost:8765',
  'http://127.0.0.1:8765'
];

function corsFor(request) {
  const origin = request.headers.get('Origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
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

export default {
  async fetch(request, env) {
    const cors = corsFor(request);
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (url.pathname.replace(/\/+$/, '') === '/turn') {
      if (request.method !== 'GET') return new Response('Method Not Allowed', { status: 405, headers: cors });
      return handleTurn(request, env, cors);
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
