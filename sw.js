// Offline is the whole point. Between Needles and Flagstaff, and again across
// West Texas, there is no signal — so everything the app needs is cached on
// first run.
//
// But pure cache-first was wrong, and testing proved it: the app kept serving
// old code after a deploy. Two things compounded — the cache was consulted
// first, AND the background refresh went through the browser's HTTP cache,
// which GitHub Pages lets sit for minutes. A fix pushed mid-trip could take
// many reloads to arrive, or never.
//
// So: code is network-first with a short timeout and a cache fallback, which
// stays fully offline (a failed fetch falls back instantly) while always
// preferring fresh. Data, icons and the vendored SDK stay cache-first — they
// are large, they rarely change, and a stale copy of them is harmless.

const CACHE = 'milepost-v113';

const SHELL = [
  'index.html', 'desk.html', 'manifest.webmanifest',
  'css/app.css', 'css/fonts.css', 'css/desk.css', 'css/skin-new.css',
  'fonts/archivo-400.woff2', 'fonts/archivo-500.woff2',
  'fonts/ibm-plex-mono-400.woff2', 'fonts/ibm-plex-mono-500.woff2',
  'js/app.js', 'js/ui.js', 'js/store.js', 'js/route.js', 'js/plan.js', 'js/map.js',
  'js/install.js', 'js/sync.js', 'js/firebase-config.js', 'js/version.js',
  'js/weather.js', 'js/geocode.js', 'js/darksky.js',
  'js/winter.js', 'js/itinerary.js', 'js/desk.js', 'js/export.js', 'js/skin.js', 'js/ui-new.js', 'js/drivers.js', 'js/alerts.js',
  'data/route.json', 'data/stops.json', 'data/usa.json', 'data/extras.json', 'data/darksky.json', 'data/darksky.png', 'data/hours.json', 'data/winter.json', 'data/elnino.json', 'data/enso.json', 'data/gyms.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'icons/apple-touch-icon.png', 'icons/favicon-32.png',
  'vendor/firebase-app.js', 'vendor/firebase-firestore.js',
];

// Big and genuinely stable — always serve from cache when we have it. Fonts,
// the vendored Firebase SDK and the icons are megabytes between them and change
// about once a year, so a stale copy costs nothing.
//
// data/*.json USED to be in here on the grounds that it is "large and rarely
// changes, and a stale copy is harmless". Both halves were wrong. The biggest
// of them is 101 KB, and a stale copy is the opposite of harmless: cacheFirst
// never revalidates, so the JSON freezes in whatever cache the ACTIVE worker
// holds, and that cache only rotates when a waiting worker activates — at boot
// or on the Trip button. Code is network-first, so a deploy landed new code on
// top of old data: the app read a stops.json in which the newly added route
// carried no stops at all, picked it, and did nothing. Fresh code, yesterday's
// facts, and nothing on screen to explain it.
//
// So the JSON goes network-first like the code. It is small, it is the part
// that actually changes, and networkFirst falls back to the cache the instant
// the network fails — the Mojave is still covered.
const CACHE_FIRST = /\/(vendor|icons|fonts)\/|\.(png|webmanifest|woff2)$/;

const NET_TIMEOUT = 2500;

// Code is all-or-nothing. Everything below is served network-first with a
// timeout that falls back to the cache, and every asset runs that race on its
// own — so a slow but working connection could hand you a FRESH desk.js and a
// STALE desk.css from the previous deploy at the same time. That is the worst
// possible split: the new code runs and produces markup that nothing styles,
// and the page looks broken rather than looking old.
//
// So code gets a much longer leash. Not an infinite one: waiting forever would
// hang the app dead on a weak or captive-portal connection, which is exactly
// where it has to work. Fifteen seconds is long enough that two code assets
// straddling it is vanishingly unlikely, and the failure is still a graceful
// fall back to the cache rather than a spinner.
//
// Data and images keep the short timeout: two and a half seconds, then the
// cached copy. Fast where there is signal, instant where there is none.
const CODE = /\.(html|js|css)$|\/$/;
const CODE_TIMEOUT = 15000;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // Bypass the HTTP cache when priming, or we'd cache what we're replacing.
      .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))
  );
  // skipWaiting() is back, and it has to be. Leaving it out meant a new worker
  // sat in `waiting` until something sent it SKIP_WAITING, and the only two
  // things that did were a boot-time check that lost a race (the worker is
  // still INSTALLING when register() resolves) and a button on the Trip tab
  // that nobody pressed. The result was an old worker staying in charge
  // indefinitely while serving a frozen cache — three deploys invisible on a
  // phone mid-trip, which is far worse than a reload at a bad moment.
  //
  // The page reloads once on controllerchange, so the swap is a reload rather
  // than code changing under a live session.
  self.skipWaiting();
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();

  // "Am I actually going to work with no signal?" is a real question before a
  // trip through the Mojave, and until now nothing could answer it. Count what
  // is genuinely in the cache against what the app needs.
  if (e.data && e.data.type === 'CACHE_STATUS' && e.ports && e.ports[0]) {
    const port = e.ports[0];
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.match(u).then(Boolean))))
      .then(hits => port.postMessage({
        have: hits.filter(Boolean).length,
        want: SHELL.length,
        missing: SHELL.filter((_, i) => !hits[i]),
      }))
      .catch(() => port.postMessage({ have: 0, want: SHELL.length, missing: SHELL }));
  }
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fromNetwork(req, timeout) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), timeout);
    fetch(req).then(res => { clearTimeout(t); resolve(res); },
                    err => { clearTimeout(t); reject(err); });
  });
}

async function networkFirst(req, timeout) {
  try {
    const res = await fromNetwork(req, timeout || NET_TIMEOUT);
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    }
    return res;
  } catch (_) {
    const hit = await caches.match(req);
    if (hit) return hit;
    // A navigation with nothing cached still needs to render something.
    if (req.mode === 'navigate') {
      const shell = await caches.match('index.html');
      if (shell) return shell;
    }
    throw new Error('offline and uncached');
  }
}

async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept Firestore — it does its own offline queueing, and caching
  // its responses would corrupt that.
  if (url.origin !== location.origin) return;

  if (CACHE_FIRST.test(url.pathname)) return e.respondWith(cacheFirst(req));

  // No timeout for code, so a slow network cannot mix versions. A navigation
  // counts as code: it is the document the rest of the shell hangs off.
  const isCode = req.mode === 'navigate' || CODE.test(url.pathname);
  e.respondWith(networkFirst(req, isCode ? CODE_TIMEOUT : NET_TIMEOUT));
});
