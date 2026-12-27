// Boot, the three tabs, the leg selector, and every event the screens fire.

import { store } from './store.js';
import * as ui from './ui.js';
import * as mapview from './map.js';
import { maybeShow } from './install.js';
import * as syncmod from './sync.js';
import { VERSION } from './version.js';
import { resolveRoads } from './route.js';
import { setSkin } from './skin.js';

const TABS = [
  { id: 'next',  label: 'Next',  render: i => ui.renderNext(i) },
  { id: 'route', label: 'Route', render: ui.renderRoute },
  { id: 'map',   label: 'Map',   render: ui.renderMap },
  // Days is gone — Kevin: it was redundant with Dates, which now carries the
  // whole trip clock (arrive, leave, time there, every stop and bed) and the
  // per-leg departure editors that used to live on Days.
  { id: 'cal',   label: 'Dates', render: () => ui.renderCalendar() },
  // Its own tab rather than a sheet: Kevin called it a tracker, something he
  // checks, and session 11 already settled that discoverability beats a
  // tidier tab bar.
  // A map, not a list: Kevin asked to see the trip and the weather at each
  // place on the day he is there. Same stage and gestures as the Map tab.
  { id: 'wx',    label: 'Weather', render: () => ui.renderWeather() },
  { id: 'trip',  label: 'Trip',  render: () => ui.renderTrip(upd) },
];

let tab = 'route';
// Which leg the screens show. HIS CHOICE, and it outlives a restart —
// Kevin: *"It should be in the order of what I select."* Per phone, like the
// skin and the gym overlay, so it never syncs: Ada can read a different leg.
const LEG_KEY = 'milepost.leg';
let legIx = (() => {
  try {
    const n = Number(localStorage.getItem(LEG_KEY));
    return Number.isInteger(n) && n >= 0 && n <= 2 ? n : 0;
  } catch (_) { return 0; }
})();
function setLeg(n) {
  legIx = n;
  try { localStorage.setItem(LEG_KEY, String(n)); } catch (_) {}
}
const isMap = t => t === 'map' || t === 'wx';
let sheet = null;          // null | { kind: 'place', id } | { kind: 'trip' }

const $head = document.getElementById('head');
const $scroll = document.getElementById('scroll');
const $tabs = document.getElementById('tabs');
const $sheet = document.getElementById('sheet');

async function boot() {
  // hours and winter are new here. The phone used to plan its days from a
  // pace setting, which is why Days invented overnights in towns nobody sleeps
  // in; it now runs the same builder the desktop planner does, and that builder
  // needs the opening hours and the plow windows. Both were already in the
  // service worker's precache list, so this costs nothing offline.
  const [route, stops, usa, extras, hours, winter, darksky, elnino, enso, gyms] = await Promise.all([
    fetch('data/route.json').then(r => r.json()).then(resolveRoads),
    fetch('data/stops.json').then(r => r.json()),
    fetch('data/usa.json').then(r => r.json()),
    fetch('data/extras.json').then(r => r.json()),
    fetch('data/hours.json').then(r => r.json()),
    fetch('data/winter.json').then(r => r.json()),
    // Optional: the app works without it, and the Sky button simply never shows.
    fetch('data/darksky.json').then(r => r.json()).catch(() => null),
    // Optional too: without them the Weather tab still shows live forecasts,
    // it just has no El Niño baseline or status line.
    fetch('data/elnino.json').then(r => r.json()).catch(() => null),
    fetch('data/enso.json').then(r => r.json()).catch(() => null),
    // Optional: without it the Gym button simply never shows.
    fetch('data/gyms.json').then(r => r.json()).catch(() => null),
  ]);
  ui.init({ route, stops: stops.stops, usa, darksky, hours, winter, elnino, enso, gyms,
    sites: extras.sites, normals: extras.normals, bookings: extras.bookings || {} });

  // Seed any stop the seeder has never considered. Runs on every boot, but
  // only ever acts on ids it has not seen before — so a new pool arrives
  // ticked like the rest, and anything you unticked stays unticked.
  {
    const seen = new Set(store.s.seededIds || []);
    const plans = new Set(store.s.seededPlans || []);
    let fresh = false;
    for (const r of ui.selected()) {
      // A PLAN ROUTE ARRIVES WHOLE, ONCE.
      //
      // `seededIds` is keyed by stop id, and a stop's cost depends on the road
      // it is on: Bearizona is 98 minutes on the roads it shares and 50 on the
      // plan road. Judged once on a shared road it failed the 70-minute rule,
      // went into `seededIds`, and the id-level guard then meant the plan
      // could never fill itself in — the Dates tab showed a plan with holes in
      // it. So each plan route gets one pass of its own, recorded by route id.
      // After that pass an untick sticks exactly like anywhere else.
      if (/-plan$/.test(r.id) && !plans.has(r.id)) {
        plans.add(r.id); fresh = true;
        const all = new Set();
        for (const s of r.stops) { seen.add(s.id); all.add(s.id); }
        if (all.size) store.choose(all);
        continue;
      }
      const pick = ui.suggestStops(r);
      const add = new Set();
      for (const s of r.stops) {
        if (seen.has(s.id)) continue;
        seen.add(s.id); fresh = true;
        if (pick.has(s.id)) add.add(s.id);
      }
      if (add.size) store.choose(add);
    }
    if (fresh) { store.s.seededIds = [...seen]; store.s.seededPlans = [...plans]; store.save(); }
  }

  $tabs.innerHTML = TABS.map(t =>
    `<button data-tab="${t.id}" aria-selected="${t.id === tab}">${t.label}</button>`).join('');

  store.addEventListener('change', draw);
  // A changed departure or plan means new places and dates to ask about.
  // Debounced, because a date picker fires a change per keystroke.
  store.addEventListener('change', () => { clearTimeout(wxTimer); wxTimer = setTimeout(() => weatherTick(), 1500); });
  syncmod.sync.addEventListener('change', draw);
  draw();
  weatherTick();
  maybeShow();
  syncmod.resume();
  // If location was on last session, pick it back up — you're probably still
  // driving. Opens on Next in that case, which is the screen you want.
  if (localStorage.getItem('milepost.watch') === '1') {
    tab = 'next';
    startWatch();
  }
}

// ============================================================ weather
//
// Fetches only what has gone stale (forecasts after 3 hours, the seasonal
// run after a day) and redraws if a screen that shows weather is up. Called
// on boot, on opening the tab, when the phone comes back to the app, when
// signal returns, after a plan change, and from the Refresh button.
let wxTimer = null;
function weatherTick(force = false) {
  const p = ui.refreshWeather({ force });
  if (force && tab === 'wx') draw();             // show "Checking…" at once
  return p.then(r => {
    if ((r.changed || force) && (tab === 'wx' || tab === 'cal' || tab === 'next' || sheet)) draw();
  });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) weatherTick(); });
window.addEventListener('online', () => weatherTick());

function draw() {
  ui.setMapMode(tab);
  $head.innerHTML = ui.renderHead(legIx, tab);
  $scroll.className = 'scroll' + (isMap(tab) ? ' ismap' : '');
  $scroll.innerHTML = TABS.find(t => t.id === tab).render(legIx);
  for (const b of $tabs.querySelectorAll('[data-tab]'))
    b.setAttribute('aria-selected', String(b.dataset.tab === tab));

  if (ui.editing()) {
    $sheet.innerHTML = ui.editorSheet();
    $sheet.style.transform = '';
    $sheet.className = 'sheet up';
    wireSheetDrag();
  } else if (sheet && sheet.kind === 'gym') {
    $sheet.innerHTML = ui.gymSheet(sheet.id);
    $sheet.style.transform = '';
    $sheet.className = 'sheet up';
    wireSheetDrag();
  } else if (sheet) {
    $sheet.innerHTML = ui.placeSheet(sheet.id);
    $sheet.style.transform = '';
    $sheet.className = 'sheet up';
    wireSheetDrag();
    ui.hydrateWeather(sheet.id);
  } else {
    $sheet.className = 'sheet';
    $sheet.style.transform = '';
  }

  if (isMap(tab)) mountMap();
  if (tab === 'wx') ui.wxSettle();
  if (tab === 'trip') ui.hydrateOffline();
}

// ============================================================ map
//
// Pan and zoom write a CSS transform on the stage and nothing else. Geometry is
// never recomputed mid-gesture — that was the jitter — and no element is ever
// replaced mid-gesture — that was the jumping.
//
// The gesture model is the standard one (what Flutter's InteractiveViewer does,
// which is what Poppy uses): take a BASELINE when the number of fingers
// changes, then derive the transform from that baseline every move. Deriving it
// incrementally from the previous frame is what accumulates error and lets one
// bad delta throw the map across the country.

let paintTimer = null;

const stage = () => document.getElementById('mstage');
const mapbox = () => document.getElementById('mapbox');

// The SVG is repainted ("baked") for the transform it was last settled at, with
// its viewBox set to exactly the visible box — so at rest it is vector-crisp at
// any zoom depth. The CSS transform on the stage only ever carries the DELTA
// between the live gesture and that baked state. Scaling the raster during the
// gesture itself is what every map does; leaving it scaled at rest was the blur.
let baked = null;                    // the tf the SVG is currently painted for

function applyTf(t) {
  ui.setTf(t);
  const el = stage();
  if (!el) return;
  const b = baked || { s: 1, x: 0, y: 0 };   // null = painted at full stage coords
  const ds = t.s / b.s;
  el.style.transform = `translate(${(t.x - ds * b.x).toFixed(2)}px, ${(t.y - ds * b.y).toFixed(2)}px) scale(${ds.toFixed(5)})`;
}

/// What part of the stage is on screen, in stage units.
function visible(t) {
  const box = mapbox();
  if (!box) return null;
  const r = box.getBoundingClientRect();
  return { x: -t.x / t.s, y: -t.y / t.s, w: r.width / t.s, h: r.height / t.s };
}

function repaint() {
  const t = ui.getTf();
  if (!t) return;
  const v = visible(t);
  if (tab === 'wx') ui.paintWx(t.s, v);
  else ui.paintMap(legIx, t.s, v);
  // Bake: the SVG now shows exactly the visible box at panel size, so the
  // stage needs no transform until the next gesture moves off this state.
  const svg = document.getElementById('msvg'), el = stage(), box = mapbox();
  if (svg && el && box && v) {
    const r = box.getBoundingClientRect();
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    svg.setAttribute('width', r.width);
    svg.setAttribute('height', r.height);
    el.style.width = r.width + 'px';
    el.style.height = r.height + 'px';
    baked = { ...t };
    el.style.transform = 'none';
  }
}

function schedulePaint(ms = 140) {
  clearTimeout(paintTimer);
  paintTimer = setTimeout(repaint, ms);
}

function fitTf() {
  const box = mapbox();
  const r = box.getBoundingClientRect();
  const b = tab === 'wx' ? ui.wxBounds() : mapview.bounds(ui.legRoute(legIx));
  return mapview.fitTransform(b, r.width, r.height);
}

function mountMap() {
  const box = mapbox();
  if (!box) return;
  baked = null;                      // fresh SVG, painted at full stage coords
  applyTf(ui.getTf() || fitTf());
  repaint();
  wireMap(box);
}

function wireMap(box) {
  if (box.__wired) return;
  box.__wired = true;

  const pts = new Map();
  let base = null;

  /// Centroid and average spread of the live pointers, in client pixels.
  function touchState() {
    const a = [...pts.values()];
    let cx = 0, cy = 0;
    for (const p of a) { cx += p.clientX; cy += p.clientY; }
    cx /= a.length; cy /= a.length;
    let spread = 0;
    if (a.length > 1) {
      for (const p of a) spread += Math.hypot(p.clientX - cx, p.clientY - cy);
      spread /= a.length;
    }
    return { n: a.length, cx, cy, spread };
  }

  /// Re-baseline. Called whenever a finger goes down or comes up, so adding or
  /// lifting a finger never makes the map jump.
  function rebase() {
    base = { t: { ...(ui.getTf() || fitTf()) }, st: touchState() };
  }

  function onMove() {
    if (!base || !pts.size) return;
    const st = touchState();
    if (st.n !== base.st.n) { rebase(); return; }

    const T = base.t;
    let s = T.s;
    if (st.n > 1 && base.st.spread > 1) s = mapview.clampScale(T.s * (st.spread / base.st.spread));

    // The stage point under the baseline centroid must end up under the
    // current centroid. Derived from the baseline, never from last frame.
    const wx = (base.st.cx - T.x) / T.s;
    const wy = (base.st.cy - T.y) / T.s;
    applyTf({ s, x: st.cx - wx * s, y: st.cy - wy * s });
  }

  box.addEventListener('pointerdown', e => {
    if (!pts.size) { box.__from = [e.clientX, e.clientY]; box.__moved = false; }
    pts.set(e.pointerId, e);
    rebase();
    box.classList.add('drag');
    try { box.setPointerCapture(e.pointerId); } catch (_) {}
  });

  box.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, e);
    if (pts.size > 1 || (box.__from &&
        Math.hypot(e.clientX - box.__from[0], e.clientY - box.__from[1]) > 6)) box.__moved = true;
    onMove();
  });

  const lift = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size) { rebase(); return; }
    base = null;
    box.classList.remove('drag');
    schedulePaint(80);
  };
  box.addEventListener('pointerup', lift);
  box.addEventListener('pointercancel', lift);

  box.addEventListener('wheel', e => {
    e.preventDefault();
    const t = ui.getTf() || fitTf();
    const r = box.getBoundingClientRect();
    const s = mapview.clampScale(t.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
    const wx = (e.clientX - r.left - t.x) / t.s;
    const wy = (e.clientY - r.top - t.y) / t.s;
    applyTf({ s, x: e.clientX - r.left - wx * s, y: e.clientY - r.top - wy * s });
    schedulePaint();
  }, { passive: false });

  // Safari fires these as well and will zoom the whole page if left alone.
  for (const g of ['gesturestart', 'gesturechange', 'gestureend'])
    box.addEventListener(g, e => e.preventDefault());

  new ResizeObserver(() => {
    if (!isMap(tab)) return;
    if (!ui.getTf()) applyTf(fitTf());
    schedulePaint(120);
  }).observe(box);
}

/// Zoom a step about the middle of the panel.
function zoomStep(k) {
  const box = mapbox();
  if (!box) return;
  const r = box.getBoundingClientRect();
  const t = ui.getTf() || fitTf();
  const s = mapview.clampScale(t.s * k);
  const wx = (r.width / 2 - t.x) / t.s;
  const wy = (r.height / 2 - t.y) / t.s;
  applyTf({ s, x: r.width / 2 - wx * s, y: r.height / 2 - wy * s });
  schedulePaint(60);
}

/// The editor redraws on every choice, so pull the typed fields into the draft
/// first or they would be wiped by the re-render.
function readDraft() {
  if (!ui.editing()) return;
  const v = id => (document.getElementById(id) || {}).value;
  const patch = {};
  if (v('ed-name') != null) patch.name = v('ed-name');
  if (v('ed-find') != null) patch.query = v('ed-find');
  if (v('ed-why') != null) patch.why = v('ed-why');
  ui.patchDraft(patch);
}

// ============================================================ sheet gestures
//
// Swipe the sheet down to put it away. Only starts when the sheet's own scroll
// is already at the top, or when the drag begins on the grab handle — otherwise
// it would steal scrolling from the content.

function wireSheetDrag() {
  if ($sheet.__wired) return;
  $sheet.__wired = true;

  let y0 = 0, dy = 0, live = false, id = null, t0 = 0;

  const body = () => $sheet.querySelector('.sb');

  $sheet.addEventListener('pointerdown', e => {
    if (e.target.closest('a, button:not([data-grab])')) return;
    const b = body();
    const onHandle = !!e.target.closest('[data-grab]');
    if (!onHandle && b && b.scrollTop > 0) return;
    id = e.pointerId; y0 = e.clientY; dy = 0; live = true; t0 = e.timeStamp;
    $sheet.classList.add('dragging');
  });

  $sheet.addEventListener('pointermove', e => {
    if (!live || e.pointerId !== id) return;
    dy = e.clientY - y0;
    if (dy <= 0) { $sheet.style.transform = ''; return; }
    const b = body();
    if (b && b.scrollTop > 0) { live = false; $sheet.classList.remove('dragging'); return; }
    e.preventDefault();
    $sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: false });

  const end = e => {
    if (!live || e.pointerId !== id) return;
    live = false;
    $sheet.classList.remove('dragging');
    $sheet.style.transform = '';
    // A short flick counts as much as a long drag.
    const quick = dy > 45 && (e.timeStamp - t0) < 260;
    if (dy > 110 || quick) { sheet = null; ui.closeEditor(); draw(); }
    dy = 0;
  };
  $sheet.addEventListener('pointerup', end);
  $sheet.addEventListener('pointercancel', end);
}

// ============================================================ updates
//
// The service worker no longer takes over by itself — it used to swap the code
// under a running session. Updates are a button in Trip now.

let upd = { updateReady: false, updateNote: '' };
let reg = null;

function setUpd(patch) { upd = { ...upd, ...patch }; if (tab === 'trip') draw(); }

async function checkUpdate() {
  if (!reg) { setUpd({ updateNote: 'Updates need the app installed or reloaded once.' }); return; }
  if (reg.waiting) { setUpd({ updateReady: true, updateNote: 'An update is downloaded and ready.' }); return; }
  setUpd({ updateNote: 'Checking…' });
  try {
    await reg.update();
    if (reg.installing) {
      setUpd({ updateNote: 'Downloading…' });
      reg.installing.addEventListener('statechange', function () {
        if (this.state === 'installed' && navigator.serviceWorker.controller)
          setUpd({ updateReady: true, updateNote: 'An update is downloaded and ready.' });
        else if (this.state === 'activated')
          setUpd({ updateNote: `You're on the latest version.` });
      });
    } else if (reg.waiting) {
      setUpd({ updateReady: true, updateNote: 'An update is downloaded and ready.' });
    } else {
      setUpd({ updateNote: `You're on the latest version.` });
    }
  } catch (_) {
    setUpd({ updateNote: 'Could not reach the server. Try again with signal.' });
  }
}

function applyUpdate() {
  if (reg && reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
  else location.reload();
}

// ============================================================ location
//
// watchPosition, not a one-shot: this is a screen you glance at while moving.
// Started only when asked, because a continuous GPS lock costs battery and
// there is no reason to hold one in August.

let watchId = null;

function startWatch() {
  if (!navigator.geolocation) return;
  if (watchId != null) return;
  watchId = navigator.geolocation.watchPosition(
    p => { ui.setPosition([p.coords.latitude, p.coords.longitude]); ui.setHeading(p.coords.heading); draw(); },
    () => { stopWatch(); },
    { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 }
  );
  try { localStorage.setItem('milepost.watch', '1'); } catch (_) {}
  draw();
}

function stopWatch() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  try { localStorage.removeItem('milepost.watch'); } catch (_) {}
}

export function watching() { return watchId != null; }

// ============================================================ events
document.addEventListener('click', e => {
  if (e.target.closest('a')) return;              // let links be links

  // The map captures the pointer so a drag can run off its edge, and a
  // captured pointer reports every click as the map box itself. Ask what is
  // really under the finger and send the click there. A drag is not a tap.
  if (e.target.id === 'mapbox' && e.isTrusted) {
    if (e.target.__moved) return;
    const under = document.elementFromPoint(e.clientX, e.clientY);
    if (under && under !== e.target && e.target.contains(under))
      under.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: e.clientX, clientY: e.clientY }));
    return;
  }

  const t = e.target.closest('[data-tab]');
  if (t) { tab = t.dataset.tab; sheet = null; draw(); if (tab === 'wx') weatherTick(); return; }

  if (e.target.closest('[data-wxrefresh]')) { weatherTick(true); return; }

  // ---- the weather map ----
  // A day zooms to that day's road. A dot opens its card in place: the foot
  // and the pins are repainted, the map is not rebuilt, so the view holds.
  const wd = e.target.closest('[data-wxday]');
  if (wd) { ui.setWxDay(wd.dataset.wxday); ui.resetTf(); draw(); return; }
  const ws = e.target.closest('[data-wxspot]');
  if (ws) {
    ui.setWxSpot(ws.dataset.wxspot);
    const foot = document.getElementById('wxfoot');
    if (foot) { foot.innerHTML = ui.wxFoot(); ui.wxSettle(); }
    repaint();
    return;
  }
  if (e.target.closest('[data-wxinfo]')) {
    ui.setWxInfo(!ui.wxInfoOpen());
    const el = document.getElementById('wxinfo');
    if (el) el.hidden = !ui.wxInfoOpen();
    return;
  }

  // Classic or New. Not [data-skin]: <html> carries that, so every tap
  // would match it.
  // The two looks plan different roads (New is the confirmed
  // plans only), so both maps start over from a fresh fit.
  const skb = e.target.closest('[data-skinpick]');
  if (skb) {
    setSkin(skb.dataset.skinpick);
    ui.setMapMode('wx'); ui.resetTf(); ui.setMapMode('map'); ui.resetTf();
    draw(); weatherTick();
    return;
  }
  const kf = e.target.closest('[data-kindfilter]');
  if (kf) { ui.setKindFilter(kf.dataset.kindfilter); draw(); return; }

  const z = e.target.closest('[data-zoom]');
  if (z) {
    const k = z.dataset.zoom;
    if (k === 'fit') { ui.resetTf(); applyTf(fitTf()); repaint(); }
    else zoomStep(k === 'in' ? 1.6 : 1 / 1.6);
    return;
  }

  const sk = e.target.closest('[data-sky]');
  if (sk) {
    // Same as the drawer: repaint the layer, do not rebuild the tab, so the
    // overlay never yanks the map out from under you.
    ui.setSky(!ui.skyOn());
    sk.setAttribute('aria-pressed', String(ui.skyOn()));
    // The key lives in the tab's markup, which this deliberately does not
    // rebuild, so show and hide it here alongside the button.
    const key = document.getElementById('skykey');
    if (key) key.hidden = !ui.skyOn();
    repaint();
    return;
  }

  // Folding a day on Dates. Collapsing shrinks the page BELOW the header you
  // tapped, so holding scrollTop leaves that header exactly where your thumb
  // found it. Collapse-all changes everything, so that one goes to the top.
  const cd = e.target.closest('[data-calday]');
  if (cd) {
    const y = $scroll.scrollTop;
    ui.toggleFold(cd.dataset.calday);
    draw();
    $scroll.scrollTop = y;
    return;
  }

  // A whole leg folds away. In the New look this button lives inside a
  // <summary>, so without preventDefault the same tap would also open the
  // departure editor underneath it.
  const cl = e.target.closest('[data-calleg]');
  if (cl) {
    e.preventDefault();
    const y = $scroll.scrollTop;
    ui.toggleLegFold(cl.dataset.calleg);
    draw();
    $scroll.scrollTop = Math.min(y, $scroll.scrollHeight);
    return;
  }

  const cf = e.target.closest('[data-calfold]');
  if (cf) {
    ui.setAllFolds(ui.foldableDays(), cf.dataset.calfold === 'all');
    draw();
    $scroll.scrollTop = 0;
    return;
  }

  const gt = e.target.closest('[data-gymlayer]');
  if (gt) {
    // The gym overlay, handled exactly like SKY: flip it and repaint the
    // layer, never rebuild the tab.
    ui.setGymLayer(!ui.gymLayerOn());
    gt.setAttribute('aria-pressed', String(ui.gymLayerOn()));
    repaint();
    return;
  }

  const dr = e.target.closest('[data-drawer]');
  if (dr) {
    // Toggled on the element rather than through draw(), so opening the drawer
    // never repaints the map underneath it.
    ui.setDrawer(!ui.drawerOpen());
    const el = document.getElementById('mways');
    if (el) {
      el.classList.toggle('up', ui.drawerOpen());
      el.querySelector('.mwbar').setAttribute('aria-expanded', String(ui.drawerOpen()));
      el.querySelector('.x').textContent = ui.drawerOpen() ? 'Close' : 'Why';
    }
    return;
  }

  // The view is NOT reset. You swap routes to watch the line move, and refitting
  // would throw away the zoom you did to see where they split — the same mistake
  // resetView() made on every aspect change in session 8.
  const r = e.target.closest('[data-route]');
  if (r) {
    const legId = r.dataset.rleg, to = r.dataset.route;
    const from = store.routeFor(legId);   // read before it changes
    store.setRoute(legId, to);
    ui.adoptRoad(legId, from, to);
    return;
  }

  const g = e.target.closest('[data-leg]');
  if (g) { setLeg(Number(g.dataset.leg)); sheet = null; ui.resetTf(); draw(); return; }

  const tg = e.target.closest('[data-toggle]');
  if (tg) { store.toggle(tg.dataset.toggle); return; }

  const sn = e.target.closest('[data-seen]');
  if (sn) { store.markSeen(sn.dataset.seen); return; }

  const bk = e.target.closest('[data-book]');
  if (bk) { store.toggleBooked(bk.dataset.book); return; }

  // ---- the editor ----
  if (e.target.closest('[data-add]')) { ui.openEditor({ leg: legIx }); draw(); return; }

  const ab = e.target.closest('[data-addbed]');
  if (ab) {
    ui.openEditor({ leg: Number(ab.dataset.addbed), kind: 'lodging',
                    query: [ab.dataset.town, ab.dataset.st].filter(Boolean).join(', ') });
    draw();
    return;
  }

  const ed = e.target.closest('[data-edit]');
  if (ed) {
    const c = store.custom.find(x => x.id === ed.dataset.edit);
    if (c) { ui.openEditor({ ...c, query: [c.town, c.state].filter(Boolean).join(', ') }); sheet = null; draw(); }
    return;
  }

  if (e.target.closest('[data-editor-close]')) { ui.closeEditor(); draw(); return; }

  const kd = e.target.closest('[data-kind]');
  if (kd) { readDraft(); ui.patchDraft({ kind: kd.dataset.kind }); draw(); return; }

  const lp = e.target.closest('[data-leg-pick]');
  if (lp) { readDraft(); ui.patchDraft({ leg: Number(lp.dataset.legPick) }); draw(); return; }

  const dw = e.target.closest('[data-dwell]');
  if (dw) { readDraft(); ui.patchDraft({ dwell: Number(dw.dataset.dwell) }); draw(); return; }

  if (e.target.closest('[data-find]')) {
    readDraft();
    const q = (document.getElementById('ed-find') || {}).value || '';
    ui.patchDraft({ query: q, busy: true });
    draw();
    ui.runSearch(q).then(draw);
    return;
  }

  if (e.target.closest('[data-here]')) {
    readDraft();
    navigator.geolocation?.getCurrentPosition(
      pos => { ui.patchDraft({ ll: [pos.coords.latitude, pos.coords.longitude], results: null, failed: false }); draw(); },
      () => { ui.patchDraft({ failed: true }); draw(); },
      { enableHighAccuracy: true, timeout: 12000 });
    return;
  }

  const pk = e.target.closest('[data-pick]');
  if (pk) {
    readDraft();
    const d = ui.editing();
    const r = d && d.results && d.results[Number(pk.dataset.pick)];
    if (r) ui.patchDraft({ ll: r.ll, town: r.town, state: r.state, results: null,
                           name: d.name || r.label.split(',')[0] });
    draw();
    return;
  }

  if (e.target.closest('[data-editor-save]')) {
    readDraft();
    const d = ui.editing();
    if (!d) return;
    if (!d.ll || !d.name.trim()) {
      const el = document.getElementById(d.name.trim() ? 'ed-find' : 'ed-name');
      if (el) { el.style.borderColor = 'var(--signal)'; el.focus(); }
      return;
    }
    const payload = {
      name: d.name.trim(), town: d.town, state: d.state, ll: d.ll,
      dwell: d.kind === 'lodging' ? 0 : d.dwell, detour: d.kind === 'lodging' ? 0 : 5,
      why: d.why, kind: d.kind, routes: ui.legRouteIds(d.leg),
    };
    if (d.id) store.updateCustom(d.id, payload);
    else store.addCustom(payload);
    ui.closeEditor();
    draw();
    return;
  }

  if (e.target.closest('[data-editor-delete]')) {
    const d = ui.editing();
    if (d && d.id) store.removeCustom(d.id);
    ui.closeEditor();
    draw();
    return;
  }

  const gp = e.target.closest('[data-gym]');
  if (gp) { sheet = { kind: 'gym', id: gp.dataset.gym }; draw(); return; }

  const st = e.target.closest('[data-stop]');
  if (st) { sheet = { kind: 'place', id: st.dataset.stop }; draw(); return; }

  if (e.target.closest('[data-close]')) { sheet = null; draw(); return; }

  const cp = e.target.closest('[data-copy-code]');
  if (cp) { copyCode(cp.dataset.copyCode, cp); return; }

  if (e.target.closest('[data-sync-connect]')) {
    syncmod.connect(document.getElementById('tripcode')?.value || '');
    return;
  }
  if (e.target.closest('[data-sync-off]')) { syncmod.disconnect(); return; }

  if (e.target.closest('[data-update]')) {
    if (upd.updateReady) applyUpdate(); else checkUpdate();
    return;
  }
  if (e.target.closest('[data-cleardep]')) { store.setDeparture(null); return; }

  if (e.target.closest('[data-watch]')) { startWatch(); return; }

  if (e.target.closest('[data-locate]')) {
    navigator.geolocation?.getCurrentPosition(
      p => { ui.setPosition([p.coords.latitude, p.coords.longitude]); ui.setHeading(p.coords.heading); draw(); },
      () => alert('Location unavailable.'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'depart' && e.target.value) store.setDeparture(e.target.value);

  // Per-leg departure, set on the Days tab. The date may be cleared back to
  // nothing; the time may not, so an empty one falls back in the store.
  const dd = e.target.dataset && e.target.dataset.depdate;
  if (dd) { store.setDepFor(dd, e.target.value || null, undefined); return; }
  const da = e.target.dataset && e.target.dataset.depat;
  if (da) { store.setDepFor(da, undefined, e.target.value); return; }
});

// Notes save as you type, debounced, without redrawing the sheet under you.
let noteT = null;
document.addEventListener('input', e => {
  const n = e.target.closest('[data-note]');
  if (!n) return;
  clearTimeout(noteT);
  noteT = setTimeout(() => store.setNoteQuiet(n.dataset.note, n.value), 400);
});

// Android back closes a sheet instead of leaving the app.
addEventListener('popstate', () => { if (sheet) { sheet = null; draw(); } });

/// Clipboard needs a secure context and can still be refused; the textarea
/// fallback is what actually works on older iOS Safari.
async function copyCode(code, btn) {
  let ok = false;
  try { await navigator.clipboard.writeText(code); ok = true; }
  catch (_) {
    try {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand('copy');
      ta.remove();
    } catch (_) {}
  }
  const span = btn.querySelector('span');
  if (span) {
    const was = span.textContent;
    span.textContent = ok ? 'Copied' : 'Select by hand';
    setTimeout(() => { span.textContent = was; }, 1600);
  }
}

boot();

if ('serviceWorker' in navigator) {
  // Reload only once the user has asked for the update and the new worker has
  // taken control. Nothing swaps under a running session on its own.
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    location.reload();
  });
  const register = async () => {
    try {
      reg = await navigator.serviceWorker.register('sw.js');
      // A worker still waiting at boot is yesterday's update that never took
      // over. Waiting for the button trapped a phone for months: code is
      // network-first so the version always read current, the update check
      // compared fresh against fresh and said "no updates", and meanwhile the
      // ancient ACTIVE worker kept serving its ancient data cache — no plan
      // routes, August miles. Boot is the one safe moment to swap (the
      // session is seconds old), so a waiting worker activates itself now and
      // the controllerchange reload above brings everything current. The
      // no-swap-mid-session rule still holds for updates found later.
      // ...but `register()` resolves as soon as the REGISTRATION exists, and
      // the new worker is almost always still INSTALLING at that moment, not
      // waiting. So the check above read null and the skip never fired. A beat
      // later the worker reached `waiting`, `updatefound` put a button on the
      // Trip tab, and nothing ever pressed it — so the old worker stayed in
      // charge and kept serving its frozen data cache, every single boot.
      // Three deploys landed on a phone that could not see one of them.
      //
      // So any worker that reaches `installed` is told to take over, whenever
      // it gets there, and the controllerchange reload above brings the page
      // current. The Trip button stays as a manual fallback.
      const takeOver = w => {
        if (!w) return;
        const go = () => {
          if (w.state !== 'installed') return;
          w.postMessage({ type: 'SKIP_WAITING' });
          if (navigator.serviceWorker.controller)
            setUpd({ updateReady: true, updateNote: 'An update is downloaded and ready.' });
        };
        go();
        w.addEventListener('statechange', go);
      };
      takeOver(reg.waiting);
      takeOver(reg.installing);
      reg.addEventListener('updatefound', () => takeOver(reg.installing));
      reg.update().catch(() => {});
    } catch (_) {}
  };
  // Modules are deferred, so 'load' normally still fires after this runs — but
  // if it has already gone, waiting for it would leave reg null forever and the
  // update button could never work.
  if (document.readyState === 'complete') register();
  else addEventListener('load', register);
}
