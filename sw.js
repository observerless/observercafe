/* ==========================================================================
   observerCAFE 서비스 워커 — 잠금화면 웹 푸시 + 알림 클릭 시 자리로 이동
   --------------------------------------------------------------------------
   - 캐시는 하지 않습니다. (앱 업데이트가 항상 바로 반영되도록)
   - push  : 카페 앱이 화면에 떠 있으면 시스템 알림 대신 앱 안 토스트 배너로 넘기고,
             그렇지 않으면(다른 앱 사용 중·잠금화면) 상태 표시줄/잠금화면 알림을 띄웁니다.
   - notificationclick : 열려 있는 observerCAFE 창을 포커스하고 해당 자리로 이동하거나
             새 창으로 ?floor=…&zone=…&seat=… 주소를 엽니다.
   ========================================================================== */

self.addEventListener('install', () => { try { self.skipWaiting(); } catch (err) {} });

// Chrome·Edge 설치 가능 PWA 조건 — fetch 핸들러가 있는 서비스 워커.
// 캐시는 하지 않고(업데이트 즉시 반영) 요청을 가로채지도 않으므로(respondWith 미사용)
// 오프라인 캐싱·Range 요청·PDF 열람 등 기존 네트워크 동작은 그대로입니다.
self.addEventListener('fetch', () => {});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try { await self.clients.claim(); } catch (err) {}
  })());
});

const SITE_BASE = 'https://observerless.github.io/observercafe/';

function isAppClientUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.origin === 'https://observerless.github.io') return u.pathname.indexOf('/observercafe') === 0;
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  } catch (err) { return false; }
}

function notificationFromPayload(data) {
  const payload = (data && typeof data === 'object') ? data : {};
  const title = String(payload.title || '☕ observerCAFE');
  const body = String(payload.body || '');
  const url = String(payload.url || SITE_BASE);
  return {
    title,
    options: {
      body,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      lang: 'ko',
      tag: payload.tag ? String(payload.tag) : undefined,
      renotify: false,
      timestamp: Date.now(),
      data: {
        url,
        dm: payload.dm === true,
        text: String(payload.text || ''),
        fromUid: String(payload.fromUid || ''),
        nick: String(payload.nick || ''),
        sig: String(payload.sig || ''),
        state: String(payload.state || ''),
        floor: Number(payload.floor) || 0,
        seat: Number(payload.seat) || 0,
        zoneId: String(payload.zoneId || '')
      }
    }
  };
}

self.addEventListener('push', (event) => {
  try { self.__ocPushCount = (self.__ocPushCount || 0) + 1; self.__ocLastPushAt = Date.now(); } catch (err) {}
  let data = {};
  try {
    if (event.data) {
      try { data = event.data.json(); }
      catch (err) { data = { title: '☕ observerCAFE', body: event.data.text() }; }
    }
  } catch (err) { data = {}; }
  event.waitUntil((async () => {
    // 1) 카페 앱이 화면에 떠 있으면 → 앱 안 토스트 배너로 보여 달라고 알려 줍니다. (시스템 알림은 생략)
    try {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const visible = clients.filter((c) => c.visibilityState === 'visible' && c.focused && isAppClientUrl(c.url));
      if (visible.length) {
        visible.forEach((c) => { try { c.postMessage({ type: 'observercafe-friend-push', payload: data }); } catch (err) {} });
        return;
      }
    } catch (err) {}
    // 2) 그렇지 않으면 잠금화면·알림센터·상태 표시줄 알림
    const n = notificationFromPayload(data);
    try { await self.registration.showNotification(n.title, n.options); } catch (err) {}
  })());
});

async function handleNotificationClick(data) {
  const targetUrl = (data && data.url) ? data.url : SITE_BASE;
  try {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of clients) {
      if ((c.focus || c.navigate) && isAppClientUrl(c.url)) {
        try { await c.focus(); } catch (err) {}
        try {
          c.postMessage({
            type: 'observercafe-open-seat',
            url: targetUrl,
            floor: (data && data.floor) || 0,
            seat: (data && data.seat) || 0,
            state: (data && data.state) || '',
            nick: (data && data.nick) || ''
          });
        } catch (err) {}
        return;
      }
    }
  } catch (err) {}
  try { if (self.clients.openWindow) await self.clients.openWindow(targetUrl); } catch (err) {}
}

self.addEventListener('notificationclick', (event) => {
  const data = (event.notification && event.notification.data) || {};
  try { event.notification.close(); } catch (err) {}
  event.waitUntil(handleNotificationClick(data));
});

// 브라우저가 푸시 구독을 새로 발급했을 때(토큰 회전 등) — 열려 있는 앱에 알려 다시 등록하게 합니다.
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    try {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      clients.forEach((c) => { try { c.postMessage({ type: 'observercafe-push-resubscribe' }); } catch (err) {} });
    } catch (err) {}
  })());
});

// 앱(페이지)에서 보내는 메시지 — 알림 흐름을 직접 시험해 볼 때 사용합니다.
self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'observercafe-show-test-notification') {
    const n = notificationFromPayload(msg.payload || { title: '☕ observerCAFE', body: '알림 테스트' });
    event.waitUntil(self.registration.showNotification(n.title, n.options));
    return;
  }
  if (msg.type === 'observercafe-test-click') {
    event.waitUntil(handleNotificationClick(msg.data || {}));
  }
});
