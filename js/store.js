// Everything the two of you own. Right now it lives in localStorage; the
// Firestore layer drops in behind this same interface so nothing above it
// has to change.
//
// Note what is deliberately NOT in the repo: dates, overnight towns and
// notes. A public repo announcing an empty house for three weeks is the
// thing we're avoiding, so that data only ever exists here and (later) in
// Firestore behind the login.

import { DEFAULT_PACE } from './plan.js';

const KEY = 'milepost.v1';

const DEFAULTS = () => ({
  routes: { leg1: 'leg1-i40', leg2: 'leg2-gulf', leg3: 'leg3-i40' },
  chosen: [],            // stop ids
  seen: {},              // stopId -> yyyy-mm-dd
  notes: {},             // stopId -> text
  booked: {},            // stopId -> yyyy-mm-dd it was booked
  custom: [],            // your own places, same shape as data/stops.json entries
  pace: { ...DEFAULT_PACE },
  departure: null,       // yyyy-mm-dd, set by the user, never committed
  // ONE departure was wrong the moment there were three legs. You leave home,
  // you leave Mooresville after Christmas and you leave Houston after New Year,
  // and those are three different mornings at three different hours. A single
  // pair dated every leg's days off leg 1, so leg 3 day 1 read as December.
  // Keyed by leg id; `departure`/`departAt` below still mean leg 1, which is
  // what the countdown and the booking deadlines are actually counting to.
  departures: {},        // legId -> { date: 'yyyy-mm-dd'|null, at: 'HH:MM' }
  // Nights, as MINUTES ASLEEP keyed by the stop you sleep AFTER. Not a place
  // and not a hotel: the planner used to break the day by itself whenever the
  // clock ran past dusk, which invented a bedtime nobody chose. Now the day
  // ends where there is a sleep in here and nowhere else.
  sleeps: {},
  // How long you will REALLY be somewhere, as minutes keyed by stop id. The
  // number in stops.json is a researched guess and it is often wrong for you —
  // two and a half hours at the Grand Canyon is somebody's average, not your
  // morning. An entry here wins over the seed. Zero is a legitimate answer
  // (drive past and look), so absence and zero are different things.
  dwells: {},
  // Which stop ids the seeder has already had its say about. NOT a boolean:
  // the stop list grows as each leg's pool arrives, and a one-time flag meant
  // everything added later showed up unticked and stayed that way. Ids in here
  // are never re-seeded, so a stop you deliberately untick stays unticked.
  seededIds: [],
  // Which PLAN routes have had their one filling-in. A plan route is the trip
  // itself, so it arrives whole rather than stop by stop through `seededIds`,
  // which is keyed by id and cannot tell one road's cost from another's.
  seededPlans: [],
  departAt: '06:00',     // clock time you pull out, paired with `departure`
  // Stops held until after the night, because the bed is further down the
  // road than they are and you double back to them in the morning. See the
  // `afters` section below.
  afters: {},
  // Saved plans, keyed by id. A plan is a WHOLE itinerary — which stops, where
  // you sleep, how long you linger, and when you leave — so two of them for the
  // same road can genuinely disagree. See the plans section below.
  plans: {},
  activePlan: null,      // id of the plan currently loaded, if any
});

/// Ids that read as themselves in a JSON export. Not crypto, just unique
/// enough that two plans made a second apart cannot collide.
let seq = 0;
const planId = name =>
  'p-' + (name || 'plan').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24)
  + '-' + Date.now().toString(36) + (seq++).toString(36);

class Store extends EventTarget {
  constructor() {
    super();
    this.s = DEFAULTS();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.s = { ...this.s, ...JSON.parse(raw) };
    } catch (_) {}
    this.chosen = new Set(this.s.chosen);
    this.#migrateNights();
    this.#migrateDepartures();
  }

  /// Nights briefly stored as `{ m, at }`, a duration hung off a neighbouring
  /// stop that named a bed. Beds now carry their own position and are chosen
  /// like any other stop, so each of those becomes a plain night AT the bed.
  #migrateNights() {
    const sl = this.s.sleeps;
    if (!sl) return;
    let moved = false;
    for (const [k, v] of Object.entries(sl)) {
      if (v && typeof v === 'object') {
        if (v.at) { sl[v.at] = Math.round(v.m) || 480; this.chosen.add(v.at); }
        delete sl[k];
        moved = true;
      }
    }
    if (moved) {
      this.s.chosen = [...this.chosen];
      try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (_) {}
    }
  }

  /// The trip carried one departure. Give it to leg 1, which is the leg it was
  /// always describing, and leave the other two unset rather than guessing a
  /// date for them.
  ///
  /// Then: a leg with two plans keys its departure by ROUTE id, and a leg with
  /// one keys it by LEG id. Leg 2 had two — the Gulf run and the New Jersey
  /// branch — so the phones wrote `departures['leg2-plan']`. The branch is gone
  /// and the key is `leg2` again, which would have read as a leg with no date
  /// and taken the whole of leg 2 off the calendar. So the surviving plan's
  /// entry is adopted by its leg. Only ever adopted, never overwritten, and
  /// only from the plain `*-plan` key, so a future branch's own departure
  /// still wins where one is set.
  #migrateDepartures() {
    if (!this.s.departures) this.s.departures = {};
    if (!this.s.departures.leg1)
      this.s.departures.leg1 = { date: this.s.departure || null,
                                 at: this.s.departAt || '06:00' };
    for (const k of Object.keys(this.s.departures)) {
      const m = /^(leg\d+)-plan$/.exec(k);
      if (m && !this.s.departures[m[1]])
        this.s.departures[m[1]] = { ...this.s.departures[k] };
    }
  }

  save() {
    this.s.chosen = [...this.chosen];
    this.s.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (_) {}
    this.dispatchEvent(new Event('change'));
  }

  // ---- the seam sync.js writes through ----
  get updatedAt() { return this.s.updatedAt || 0; }

  /// The whole trip as one plain object, safe to hand to Firestore.
  ///
  /// updatedAt is stamped here rather than only in save(), because the very
  /// first push happens on connect — before anything has been edited — and a
  /// document without it is ignored by sync's snapshot handler. That would
  /// mean the two phones silently never see each other's changes.
  snapshot() {
    this.s.chosen = [...this.chosen];
    if (typeof this.s.updatedAt !== 'number') this.s.updatedAt = Date.now();
    return JSON.parse(JSON.stringify(this.s));
  }

  /// A newer copy from the other phone. Written straight to storage without
  /// re-stamping updatedAt, or the two devices would ping-pong forever.
  ///
  /// The migrations run again here. A document pushed by the other phone is of
  /// whatever vintage that phone last wrote, so it can arrive with leg 2's
  /// departure still keyed by route — and the constructor is long past.
  applyRemote(data) {
    this.s = { ...this.s, ...data };
    this.chosen = new Set(this.s.chosen || []);
    this.#migrateNights();
    this.#migrateDepartures();
    try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (_) {}
    this.dispatchEvent(new Event('change'));
  }

  // ---- route selection ----
  routeFor(legId) { return this.s.routes[legId]; }
  setRoute(legId, routeId) { this.s.routes[legId] = routeId; this.save(); }

  // ---- stops ----
  isChosen(id) { return this.chosen.has(id); }
  toggle(id) {
    this.chosen.has(id) ? this.chosen.delete(id) : this.chosen.add(id);
    this.save();
  }
  choose(ids) { for (const id of ids) this.chosen.add(id); this.save(); }
  unchoose(ids) { for (const id of ids) this.chosen.delete(id); this.save(); }

  // ---- the scrapbook ----
  isSeen(id) { return !!this.s.seen[id]; }
  markSeen(id) {
    if (this.s.seen[id]) delete this.s.seen[id];
    else this.s.seen[id] = new Date().toISOString().slice(0, 10);
    this.save();
  }
  seenDate(id) { return this.s.seen[id]; }

  note(id) { return this.s.notes[id] || ''; }
  setNote(id, t) { this.s.notes[id] = t; this.save(); }
  /// Save without notifying, so typing in a textarea doesn't redraw it away.
  setNoteQuiet(id, t) {
    this.s.notes[id] = t;
    this.s.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify({ ...this.s, chosen: [...this.chosen] })); } catch (_) {}
  }

  // ---- your own places ----
  //
  // A hotel is not a separate kind of thing: it is a stop with kind 'lodging',
  // which anchors it to the end of a day instead of costing detour time.
  get custom() { return this.s.custom || (this.s.custom = []); }

  addCustom(c) {
    const id = 'c' + Date.now().toString(36);
    this.custom.push({
      id,
      name: c.name,
      town: c.town || '',
      state: c.state || '',
      ll: c.ll,
      detour: Number(c.detour) || 0,
      // NOT `|| 60`. Zero is a real answer — it is what a bed costs, and the
      // desktop editor lets you type it — and zero is falsy, so `|| 60` quietly
      // turned every deliberate 0 into an hour.
      dwell: Number.isFinite(Number(c.dwell)) ? Number(c.dwell) : 60,
      why: c.why || '',
      kind: c.kind === 'lodging' ? 'lodging' : 'stop',
      routes: c.routes || [],
      mine: true,
    });
    if (c.kind !== 'lodging') this.chosen.add(id);
    this.save();
    return id;
  }

  updateCustom(id, patch) {
    const c = this.custom.find(x => x.id === id);
    if (!c) return;
    Object.assign(c, patch);
    this.save();
  }

  removeCustom(id) {
    this.s.custom = this.custom.filter(x => x.id !== id);
    this.chosen.delete(id);
    delete this.s.seen[id];
    delete this.s.notes[id];
    delete this.sleeps[id];
    this.save();
  }

  isMine(id) { return this.custom.some(x => x.id === id); }

  // ---- bookings ----
  isBooked(id) { return !!this.s.booked[id]; }
  bookedOn(id) { return this.s.booked[id]; }
  toggleBooked(id) {
    if (this.s.booked[id]) delete this.s.booked[id];
    else this.s.booked[id] = new Date().toISOString().slice(0, 10);
    this.save();
  }

  // ---- sleep ----
  //
  // A sleep hangs off the stop it follows, so it travels with the plan when
  // the road is swapped and it cannot drift to a different point on the map.
  // The value is minutes; deleting the key is how a night is removed, so a
  // zero-length sleep can never sit in the plan pretending to be a night.
  // Minutes asleep, keyed by whatever the night sits at: a lodging stop, or an
  // ordinary stop when you are just sleeping where you stopped. A bed carries
  // its own position, so a night at one needs no anchor and no second field.
  get sleeps() { return this.s.sleeps || (this.s.sleeps = {}); }

  // A night belongs to a LEG as well as a bed: three beds are driven on both
  // leg 1 and leg 3, and one duration cannot describe arriving at nine at
  // night and arriving at eleven in the morning. Keys are `leg:stop`; a bare
  // key is older data, read as belonging to the first leg the bed is on.
  #skey(id, legId) { return legId ? legId + ':' + id : id; }
  sleepAfter(id, legId) {
    return this.sleeps[this.#skey(id, legId)] ?? (legId ? this.sleeps[id] : null) ?? null;
  }

  /// The nights that apply to ONE leg, flattened to the plain
  /// `{ stopId: minutes }` the builder wants. `ownerOf(stopId)` says which leg
  /// a bed belongs to; the store has no route data, so the caller supplies it.
  /// Bare keys go down first and leg-scoped ones on top, so a night set for
  /// this leg always beats the older shared value.
  sleepsScoped(legId, ownerOf) {
    const all = this.sleeps, out = {};
    for (const [k, v] of Object.entries(all)) {
      if (k.includes(':')) continue;
      const owner = ownerOf ? ownerOf(k) : null;
      if (!owner || owner === legId) out[k] = v;
    }
    for (const [k, v] of Object.entries(all)) {
      const cut = k.indexOf(':');
      if (cut > 0 && k.slice(0, cut) === legId) out[k.slice(cut + 1)] = v;
    }
    return out;
  }

  // Writes are always scoped when a leg is given. Bare keys are never written
  // again; they are older data, and which leg they belong to is worked out in
  // ui.js, which is the only place that knows what road a bed sits on.
  setSleep(id, minutes, legId) {
    const m = Math.round(Number(minutes) || 0);
    const k = this.#skey(id, legId);
    if (m > 0) this.sleeps[k] = m; else delete this.sleeps[k];
    this.save();
  }

  /// Clearing a night on a leg also drops the bare key, or the old value would
  /// come straight back on the next read.
  clearSleep(id, legId) {
    delete this.sleeps[this.#skey(id, legId)];
    if (legId) delete this.sleeps[id];
    this.save();
  }

  // ---- dwell ----
  //
  // Same shape as sleeps and for the same reason: keyed by stop id so it
  // survives a route swap. Unlike a sleep, ZERO IS MEANINGFUL — it says you
  // will drive past and look — so removing an override is `clearDwell`, never
  // setting it to nothing.
  get dwells() { return this.s.dwells || (this.s.dwells = {}); }

  dwellFor(id) { return this.dwells[id] ?? null; }

  setDwell(id, minutes) {
    const m = Math.max(0, Math.round(Number(minutes) || 0));
    this.dwells[id] = m;
    this.save();
  }

  clearDwell(id) { delete this.dwells[id]; this.save(); }

  // ---- through time --------------------------------------------------
  //
  // Whether the time at a stop is DRIVING THROUGH or actually stopping. Yours
  // to set per stop, because only you know whether you are getting out.
  // Absent means "use whatever the stop data says", so the seeded answer stays
  // the default and an explicit choice sticks even if that default changes.
  get throughs() { return this.s.throughs || (this.s.throughs = {}); }

  isThrough(id, seed) {
    const v = this.throughs[id];
    return v === undefined ? !!seed : !!v;
  }

  setThrough(id, on) { this.throughs[id] = !!on; this.save(); }
  clearThrough(id) { delete this.throughs[id]; this.save(); }

  // ---- next morning ----------------------------------------------------
  //
  // Some stops you do on the way past. Some you sleep first and DOUBLE BACK
  // to, because the bed is further along the road than the stop is.
  //
  // Cadillac Ranch is the case that forced this. It is sixteen miles west of
  // the Amarillo welcome center, so road order puts it before the night and
  // the planner had you there at eleven at night in the dark. What actually
  // happens is you sleep, and in the morning you drive back west to it and
  // then come forward again.
  //
  // An id in here means: hold this stop until after the next night, and
  // charge the road twice, because you drive it out and you drive it back.
  // Absent means the ordinary thing, which is road order.
  get afters() { return this.s.afters || (this.s.afters = {}); }

  isAfter(id) { return !!this.afters[id]; }

  setAfter(id, on) {
    if (on) this.afters[id] = true; else delete this.afters[id];
    this.save();
  }

  clearAfter(id) { delete this.afters[id]; this.save(); }

  // ---- pace ----
  //
  // KEPT ONLY FOR OLD SAVED PLANS. Speed is no longer a setting: it comes off
  // the road, per segment, from the posted limit on each stretch — see
  // route.js. One mph for 5,900 miles was wrong everywhere at once.
  get pace() { return this.s.pace; }
  setPace(p) { this.s.pace = { ...this.s.pace, ...p }; this.save(); }

  // ---- departures, one per leg ----
  //
  // `departure` and `departAt` are leg 1's, kept under the old names because
  // the countdown, the booking deadlines and the desktop planner all mean
  // "when does the trip start" when they ask.
  /// `routeKey` is passed when a leg has more than one plan to choose
  /// between, because two trips on the same leg do not leave at the same hour.
  /// One departure per leg meant flipping between them silently kept the wrong
  /// one. Falls back to the leg so nothing already set is lost the first time a
  /// branch appears — and so that a branch being REMOVED does not undate the
  /// leg; see `#migrateDepartures`.
  depFor(legId, routeKey) {
    const d = (routeKey && this.s.departures[routeKey]) || this.s.departures[legId];
    return { date: d ? d.date : null, at: (d && d.at) || '06:00' };
  }
  setDepFor(legId, date, at) {
    const cur = this.depFor(legId);
    this.s.departures[legId] = {
      date: date === undefined ? cur.date : date,
      at: at === undefined ? cur.at : (at || '06:00'),
    };
    if (legId === 'leg1') {
      this.s.departure = this.s.departures.leg1.date;
      this.s.departAt = this.s.departures.leg1.at;
    }
    this.save();
  }

  get departure() { return this.depFor('leg1').date; }
  setDeparture(d) { this.setDepFor('leg1', d, undefined); }

  get departAt() { return this.depFor('leg1').at; }
  setDepartAt(t) { this.setDepFor('leg1', undefined, t); }

  // ---- saved plans ----
  //
  // The live editing surface does not move. `chosen`, `sleeps` and `dwells`
  // stay exactly where every other module already reads them, and a plan is a
  // SNAPSHOT copied out of them and back in. That is the whole trick: nothing
  // above the store had to learn about plans, and an unsaved plan is simply
  // the working state, the way it has always been.
  //
  // A plan belongs to a route id, because "the same list on a different road"
  // is not the same list — the stops that exist depend on the road.
  get plans() { return this.s.plans || (this.s.plans = {}); }

  /// Saved plans for one road, newest edit first.
  listPlans(routeId) {
    return Object.values(this.plans)
      .filter(p => !routeId || p.routeId === routeId)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  get activePlan() { return this.s.activePlan || null; }
  getPlan(id) { return this.plans[id] || null; }

  /// Everything that makes this itinerary this itinerary.
  currentPlanBody(routeId) {
    return {
      routeId,
      chosen: [...this.chosen],
      sleeps: { ...this.sleeps },
      dwells: { ...this.dwells },
      // `throughs` and `afters` are part of the itinerary in exactly the way
      // dwells are. They were missing here until now, so every saved plan
      // silently dropped the through-time toggles it was saved with.
      throughs: { ...this.throughs },
      afters: { ...this.afters },
      departure: this.s.departure || null,
      departAt: this.departAt,
      departures: JSON.parse(JSON.stringify(this.s.departures || {})),
    };
  }

  /// Save the working state as a NEW plan and make it active.
  savePlanAs(name, routeId) {
    const id = planId(name);
    this.plans[id] = {
      id, name: String(name || 'Untitled').trim().slice(0, 60),
      ...this.currentPlanBody(routeId),
      createdAt: Date.now(), updatedAt: Date.now(),
    };
    this.s.activePlan = id;
    this.save();
    return id;
  }

  /// Write the working state over the plan already loaded.
  updatePlan(id, routeId) {
    const p = this.plans[id];
    if (!p) return null;
    Object.assign(p, this.currentPlanBody(routeId), { updatedAt: Date.now() });
    this.save();
    return id;
  }

  /// Copy a plan under a new name, so "the same but without Dollywood" starts
  /// from what you already built instead of from nothing.
  duplicatePlan(id, name) {
    const p = this.plans[id];
    if (!p) return null;
    const nid = planId(name);
    this.plans[nid] = {
      ...JSON.parse(JSON.stringify(p)),
      id: nid, name: String(name || p.name + ' copy').trim().slice(0, 60),
      createdAt: Date.now(), updatedAt: Date.now(),
    };
    this.s.activePlan = nid;
    this.save();
    return nid;
  }

  /// Load a plan into the working state. This REPLACES what is on screen, so
  /// the caller is responsible for having offered to save first.
  loadPlan(id) {
    const p = this.plans[id];
    if (!p) return null;
    this.chosen = new Set(p.chosen || []);
    this.s.chosen = [...this.chosen];
    this.s.sleeps = { ...(p.sleeps || {}) };
    this.s.dwells = { ...(p.dwells || {}) };
    this.s.throughs = { ...(p.throughs || {}) };
    this.s.afters = { ...(p.afters || {}) };
    this.s.departure = p.departure || null;
    this.s.departAt = p.departAt || '06:00';
    // Older plans predate per-leg departures and carry only the one.
    this.s.departures = p.departures
      ? JSON.parse(JSON.stringify(p.departures))
      : { leg1: { date: p.departure || null, at: p.departAt || '06:00' } };
    this.s.activePlan = id;
    this.save();
    return p;
  }

  renamePlan(id, name) {
    const p = this.plans[id];
    if (!p) return;
    p.name = String(name || p.name).trim().slice(0, 60);
    p.updatedAt = Date.now();
    this.save();
  }

  deletePlan(id) {
    delete this.plans[id];
    if (this.s.activePlan === id) this.s.activePlan = null;
    this.save();
  }

  /// True when the working state has drifted from the plan it was loaded from,
  /// so the UI can say "unsaved" rather than quietly losing an edit.
  planIsDirty(routeId) {
    const p = this.activePlan && this.plans[this.activePlan];
    if (!p) return this.chosen.size > 0;
    const a = this.currentPlanBody(routeId);
    // Key order is not meaning: {a:1,b:2} and {b:2,a:1} are the same plan, and
    // comparing them raw reported every load as an unsaved edit.
    const flat = o => Object.entries(o || {}).map(([k, v]) => k + '=' + v).sort().join(',');
    const norm = o => [
      [...(o.chosen || [])].sort().join(','),
      flat(o.sleeps), flat(o.dwells),
      o.departure || '', o.departAt || '06:00',
    ].join('|');
    return norm(a) !== norm(p);
  }
}

export const store = new Store();
