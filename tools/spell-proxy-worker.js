/**
 * observerCAFE 정밀 맞춤법 검사 중계 서버 (Cloudflare Worker)
 * ---------------------------------------------------------------------------
 * 바른한글(부산대 맞춤법·문법 검사기, nara-speller)은 다른 사이트에서 부르는
 * 요청에 CORS 허용 헤더를 주지 않습니다. 그래서 GitHub Pages 같은 정적 사이트의
 * 브라우저에서는 그대로 호출하면 차단됩니다. 이 워커가 그 사이에서 요청을 대신
 * 보내고, 응답에 CORS 허용 헤더를 붙여 돌려줍니다.
 *
 * 쓰는 법 (약 2분)
 *  1. https://dash.cloudflare.com → Workers & Pages → Create → Worker
 *  2. 아래 코드를 그대로 붙여넣고 Deploy
 *  3. 발급된 주소(예: https://seojae-spell.<내계정>.workers.dev)를 복사
 *  4. 앱 → 상단 [맞춤법] → “정밀 검사 서버 · 고급”에 아래처럼 붙여넣고 저장
 *        https://seojae-spell.<내계정>.workers.dev/?url={url}
 *
 * 무료 플랜 하루 100,000 요청까지라 개인 사용에는 충분합니다.
 * 원문이 나라인포테크 검사기로 전송된다는 점만 기억하세요. (개인정보가 든 글은 주의)
 */

const UPSTREAM = 'https://nara-speller.co.kr/old_speller/results';

// 이 주소들에서 온 요청만 허용합니다. 내 사이트 주소를 넣어 두세요.
const ALLOWED_ORIGINS = [
  'https://observerless.github.io',
  'http://localhost:8765',
  'http://127.0.0.1:8765'
];

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
    const cors = {
      'Access-Control-Allow-Origin': allowOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin'
    };

    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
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
