// Road geometry. Everything the app knows about distance, order and
// "where are we" comes from here.
//
// The waypoint list for each route is dense enough that the polyline
// through it tracks the actual interstate closely; WIGGLE covers the
// difference between that and true pavement miles.

// Calibrated against known road distances: Modesto–Raleigh via I-40 (~2,750),
// Houston–Modesto via I-10 (~1,900). Raw polyline miles run about 9% short.
const WIGGLE = 1.09;
const R_MILES = 3958.8;

const rad = d => (d * Math.PI) / 180;

export function milesBetween(a, b) {
  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return R_MILES * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/// Cumulative road-mile at each waypoint, plus the route total.
///
/// A waypoint may carry `miles`: the REAL road miles of the segment leading
/// into it, from the atlas. It overrides the polyline guess outright. The
/// polyline cuts corners the road does not (the Kingman curve, the Pigeon
/// River Gorge) and WIGGLE over-pays on dead-straight desert, and the two
/// errors cancel in a total while lying about every day in between — a
/// per-segment audit found segments off by up to 28 miles on a calibrated
/// route. Ground truth beats a fudge factor wherever someone has looked the
/// distance up.
export function measure(waypoints) {
  const cum = [0];
  for (let i = 1; i < waypoints.length; i++) {
    const w = waypoints[i];
    const seg = w.miles != null ? w.miles
      : milesBetween(waypoints[i - 1].ll, w.ll) * WIGGLE;
    cum.push(cum[i - 1] + seg);
  }
  return { cum, total: cum[cum.length - 1] };
}

/// Compass bearing from a to b, degrees clockwise from north — the same
/// convention the phone's GPS heading uses, so the two compare directly.
export function bearing(a, b) {
  const p1 = rad(a[0]), p2 = rad(b[0]), dl = rad(b[1] - a[1]);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

// Nearest point on segment ab to p, in flat degrees scaled for longitude
// convergence. Good enough at these latitudes and far cheaper than the
// spherical version.
function nearestOnSegment(p, a, b) {
  const k = Math.cos(rad((a[0] + b[0]) / 2));
  const ax = a[1] * k, ay = a[0];
  const bx = b[1] * k, by = b[0];
  const px = p[1] * k, py = p[0];
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { t, ll: [ay + dy * t, (ax + dx * t) / k] };
}

/// Where a point sits along a route: its road-mile, how far off-route it
/// is, and which segment it fell on. This is what orders the stops.
export function project(ll, waypoints, cum) {
  let best = { mile: 0, off: Infinity, index: 0 };
  for (let i = 1; i < waypoints.length; i++) {
    const a = waypoints[i - 1].ll, b = waypoints[i].ll;
    const { t, ll: foot } = nearestOnSegment(ll, a, b);
    const off = milesBetween(ll, foot);
    if (off < best.off) {
      const segLen = cum[i] - cum[i - 1];
      best = { mile: cum[i - 1] + segLen * t, off, index: i - 1 };
    }
  }
  return best;
}

/// EVERY time the road passes a point, not just the closest one.
///
/// project() answers "where does this sit on the road", and that has one
/// answer. A winter point asks something else: "when do I drive past it",
/// and a road that goes out and comes back drives past it twice. The New
/// Jersey road runs I-95 up to Paterson and the same I-95 back down;
/// project() found Fredericksburg on the way up and never on the way down,
/// so the morning you head south past four winter points flagged none.
///
/// So walk the road and keep each separate approach. A pass is a dip in the
/// distance to the point. Two dips are two passes only when the road pulls at
/// least PASS_GAP miles further away between them, so a road that wiggles
/// near a town does not report the town three times. Stops still use
/// project(): a place you visit is in the plan once, wherever you meet it.
const PASS_GAP = 5;
export function passes(ll, waypoints, cum, maxOff) {
  const out = [];
  let low = null, high = null;   // the bottom of the current dip, or the top between dips
  for (let i = 1; i < waypoints.length; i++) {
    const a = waypoints[i - 1].ll, b = waypoints[i].ll;
    const { t, ll: foot } = nearestOnSegment(ll, a, b);
    const here = { mile: cum[i - 1] + (cum[i] - cum[i - 1]) * t, off: milesBetween(ll, foot), index: i - 1 };
    if (high) {
      if (here.off > high.off) high = here;
      else if (here.off < high.off - PASS_GAP) { high = null; low = here; }
    } else if (!low || here.off < low.off) {
      low = here;
    } else if (here.off > low.off + PASS_GAP) {
      if (low.off <= maxOff) out.push(low);
      low = null; high = here;
    }
  }
  if (low && low.off <= maxOff) out.push(low);
  return out;
}

/// The point on the route at a given road-mile — used to place the
/// "you are here" marker and to find the next town ahead.
export function pointAtMile(mile, waypoints, cum) {
  if (mile <= 0) return waypoints[0].ll;
  for (let i = 1; i < waypoints.length; i++) {
    if (mile <= cum[i]) {
      const span = cum[i] - cum[i - 1] || 1;
      const t = (mile - cum[i - 1]) / span;
      const a = waypoints[i - 1].ll, b = waypoints[i].ll;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
  }
  return waypoints[waypoints.length - 1].ll;
}

// ===================================================== pace, per segment ====
//
// There is no single mph for this trip and there never was. I-40 across Arizona
// is posted 75; the crawl through Atlanta is not, and CA-99 out of Modesto sits
// between them. One number for 5,900 miles was wrong everywhere except by
// accident, so the speed now comes off the road itself: `limit` on each
// waypoint is the posted limit on the segment leading INTO it.
//
// REALISM is what separates the sign from the average. You do not hold the
// posted limit for a whole day: there is traffic you cannot pass, grades you
// lose on climbing, and the fuel and bathroom stops that are nobody's `dwell`
// because they are not places you chose to go.
//
// A metro is charged differently, as MINUTES rather than mph, because that is
// how a city actually costs you — Houston does not make the 400 miles either
// side of it slower, it takes twenty minutes out of your day as you cross it.
const REALISM = 0.94;
const METRO_MIN = 12;

/// One entry per waypoint pair: the span it covers, and what it costs.
export function segments(route) {
  const cum = route.cum || measure(route.waypoints).cum;
  const segs = [];
  for (let i = 1; i < route.waypoints.length; i++) {
    const w = route.waypoints[i];
    const limit = w.limit || 70;
    segs.push({
      from: cum[i - 1], to: cum[i], name: w.name, road: w.road || null,
      limit, mph: limit * REALISM, penalty: w.urban ? METRO_MIN : 0, tz: w.tz,
    });
  }
  return segs;
}

/// Minutes of driving between two road-miles, integrated across whatever
/// segments that span crosses. This is why choosing a custom handful of stops
/// still costs the right time: the road between two of them is priced by the
/// road, not by which stops happen to be ticked.
export function driveMinutes(fromMile, toMile, route) {
  if (!(toMile > fromMile)) return 0;
  const segs = route.segs || segments(route);
  let min = 0;
  for (const s of segs) {
    const a = Math.max(fromMile, s.from), b = Math.min(toMile, s.to);
    if (b <= a) continue;
    min += ((b - a) / s.mph) * 60;
    // The metro toll is paid on arrival, so only when the span actually
    // reaches the far end of the segment that enters it.
    if (s.penalty && toMile >= s.to) min += s.penalty;
  }
  return min;
}

/// The inverse: how far you get from `fromMile` in `minutes`. Needed because
/// the day-splitter asks "how much road is left in today", which with one mph
/// was a multiplication and with real segments is a walk down the road.
export function mileAfter(fromMile, minutes, route) {
  const segs = route.segs || segments(route);
  let left = minutes, mile = fromMile;
  for (const s of segs) {
    if (s.to <= fromMile) continue;
    const a = Math.max(fromMile, s.from);
    const cost = ((s.to - a) / s.mph) * 60 + (s.penalty || 0);
    // Ran out mid-segment: you never arrive, so no metro toll is charged.
    if (cost >= left) return Math.min(s.to, a + (left / 60) * s.mph);
    left -= cost;
    mile = s.to;
  }
  return mile;
}

/// What the whole route averages, door to door, once all of that is counted.
/// Shown in the planner so the number is inspectable rather than believed.
export function averageMph(route) {
  const min = driveMinutes(0, route.miles ?? measure(route.waypoints).total, route);
  return min > 0 ? ((route.miles ?? measure(route.waypoints).total) / min) * 60 : 0;
}

// ========================================================== timezones =======
//
// December, so no DST anywhere on this trip and standard time is the whole
// story. Arizona keeps no DST in any case. Tennessee is split down the
// Cumberland Plateau, which is why it cannot be a plain state lookup.
const TZ_STATE = {
  CA: -8, NV: -8, AZ: -7, NM: -7, UT: -7, CO: -7,
  TX: -6, OK: -6, AR: -6, LA: -6, MS: -6, AL: -6, MO: -6,
  GA: -5, SC: -5, NC: -5, FL: -5, VA: -5,
  // The northeast arrived with leg 2.2, the first time this trip has gone
  // above Virginia. Without these the fallback below silently made Paterson
  // and Philadelphia Pacific, which put day one's whole morning three hours
  // out and quietly missed Independence Hall's ticket-free window.
  NJ: -5, PA: -5, DE: -5, MD: -5, DC: -5, NY: -5, CT: -5, WV: -5, KY: -5,
};

/// The standard-time offset for a place, from its state and, where the state
/// straddles a boundary, its longitude.
export function tzFor(state, lon) {
  if (state === 'TN') return lon != null && lon < -85.5 ? -6 : -5;
  const tz = TZ_STATE[state];
  // A missing state used to fall through to home's -8 without a word. That is
  // a three-hour error that looks like a plausible schedule, so say so.
  if (tz === undefined) {
    console.warn('tzFor: no timezone for state "' + state + '" — falling back to -8. Add it to TZ_STATE.');
    return -8;
  }
  return tz;
}

/// The offset at a road-mile, for the ends of the route where there is no stop
/// to ask. Uses the waypoint the mile has reached.
export function tzAtMile(mile, route) {
  const w = route.waypoints;
  const cum = route.cum || measure(w).cum;
  for (let i = 0; i < w.length; i++)
    if (mile <= cum[i]) return w[i].tz ?? tzFor(w[i].state, w[i].ll[1]);
  const last = w[w.length - 1];
  return last.tz ?? tzFor(last.state, last.ll[1]);
}

/// Decorate a route with measurements and its stops, in road order.
/// A stop more than MAX_OFF miles from the pavement is dropped — that
/// means the route was swapped and this stop no longer belongs.
const MAX_OFF = 140;

/// A stop within this many miles of a junction counts as being AT it, for
/// deciding what you do before you turn off.
const TURN_TOWN = 5;

/// Routes that share a road. A route may carry `sameRoadAs: '<other id>'`
/// instead of its own `waypoints`, and it then IS that road: same geometry,
/// same mileage, same per-road stop costs. Only the name, the case for taking
/// it, and which stops claim it are its own.
///
/// This exists because leg 1 needed a fourth option that runs the canyon road
/// exactly. Copying thirty-four waypoints to say "the same road" would have
/// been two sources of truth for one piece of tarmac, and the copies drift the
/// first time either is touched. Call this once after loading route.json.
export function resolveRoads(data) {
  for (const leg of data.legs) {
    const byId = Object.fromEntries(leg.routes.map(r => [r.id, r]));
    for (const r of leg.routes) {
      if (r.waypoints || !r.sameRoadAs) continue;
      const base = byId[r.sameRoadAs];
      if (!base || !base.waypoints)
        throw new Error(`${r.id} borrows ${r.sameRoadAs}, which has no waypoints on this leg`);
      // The SAME array, not a copy. Sharing it is the point.
      r.waypoints = base.waypoints;
    }
  }
  return data;
}

export function buildRoute(route, allStops, dwells, throughs) {
  const { cum, total } = measure(route.waypoints);

  // A route that BORROWS another's road answers to both ids. Every per-road
  // lookup on a stop — detourBy, turnoffBy, throughVia, throughTimeBy — is
  // keyed by route id, and they describe the ROAD, not the name on the picker.
  // Without this the Grand Canyon costs three minutes on `leg1-canyon` and an
  // hour on a route running the identical tarmac, which is not a difference of
  // opinion, it is just wrong.
  const byRoad = (map, fallback) => {
    if (!map) return fallback;
    if (map[route.id] != null) return map[route.id];
    if (route.sameRoadAs && map[route.sameRoadAs] != null) return map[route.sameRoadAs];
    return fallback;
  };
  const towns = route.waypoints.map((w, i) => ({ ...w, mile: cum[i] }));

  const projected = allStops
    .filter(s => s.routes.includes(route.id))
    .map(s => {
      const p = project(s.ll, route.waypoints, cum);
      // `detourBy` lets one stop cost different time on different roads. The
      // Grand Canyon is an hour off the interstate from Williams, but on the
      // canyon road the rim IS the road, so the same stop costs minutes. One
      // stop id either way, so crossing it off crosses it off everywhere.
      const detour = byRoad(s.detourBy, s.detour);
      // `dwells` is the user's own override of how long they will really be
      // somewhere. The seeded number is a research guess; this is the answer.
      // Zero is a legitimate answer, so only undefined falls back to the seed.
      // The seed itself can differ by road — `dwellBy` — because the same
      // place is a different visit on different trips: Bearizona is the full
      // park on the menu roads and the drive-through loop alone on a plan
      // that needs the canyon's light.
      const seedDwell = byRoad(s.dwellBy, s.dwell);
      const over = dwells && dwells[s.id];
      const dwell = Number.isFinite(over) ? over : seedDwell;
      // TWO different flags that were briefly one:
      //   `through`     — geometry. This stop spans road and replaces it.
      //                   Data's call, and only Petrified Forest has it.
      //   `throughTime` — accounting. Is this time driving or standing about?
      //                   The user's call, on any stop, defaulting to the above.
      // The DEFAULT can differ by road, because the same place is a different
      // thing on each. The Grand Canyon on the canyon route is the rim road you
      // drive along, stepping out at viewpoints; on I-40 it is a 56-mile detour
      // you park at the end of. `throughTimeBy` carries that per route, and the
      // user's own toggle beats it either way.
      const seedThrough = !!s.through ||
        !!byRoad(s.throughTimeBy, false);
      const tOver = throughs && throughs[s.id];
      const throughTime = tOver === undefined ? seedThrough : !!tOver;
      // A night's length and a next-morning pin can be written into the plan
      // per road, the same way a detour can. `sleepBy` and `afterBy` resolve
      // here so the walk downstream never has to know which road it is on;
      // a bare `sleep` (Biloxi) still means every road, as it always has.
      const sleep = byRoad(s.sleepBy, s.sleep);
      const after = !!byRoad(s.afterBy, s.after);
      // A night can be pinned by the hour you LEAVE rather than by how long
      // you stay. A duration anchors to arrival, so reaching a truck stop two
      // hours early sends you back out two hours early, at five in the morning.
      // `leaveBy` is a local 'HH:MM' and does not care when you rolled in.
      const leaveAt = byRoad(s.leaveBy, s.leaveAt ?? null);
      return {
        ...s, detour, dwell, sleep, after, leaveAt, seedDwell, throughTime,
        throughSet: tOver !== undefined && tOver !== seedThrough,
        dwellSet: Number.isFinite(over) && over !== seedDwell,
        mile: p.mile, offRoute: p.off, tz: tzFor(s.state, s.ll[1]), turnoff: null, throughTo: null,
      };
    })
    .filter(s => s.offRoute < MAX_OFF);

  // `turnoffBy` fixes where a far-off stop SITS IN THE ORDER.
  //
  // project() puts every stop at the nearest point on the road, which is wrong
  // for anything a long way off it. The South Rim is 56 miles north of I-40 and
  // its perpendicular happens to land six miles west of Williams, so it sorted
  // ahead of Bearizona, which is IN Williams. You do not drive to the nearest
  // point on the map; you leave the interstate at a junction.
  //
  // So a stop can name the waypoint its detour departs from, per route, exactly
  // as detourBy is per route: the canyon turns off at Williams on I-40 and does
  // not turn off at all on the canyon road, where the rim is the road.
  //
  // It lands just PAST whatever is on the road at that junction. A 56-mile
  // out-and-back returns you to the same point, so the order against things in
  // the town is free, and doing the town first is the only sane reading. This
  // also has to be past them rather than at the waypoint: Williams the waypoint
  // is mile 650 and Bearizona projects to 651, so snapping to the waypoint
  // alone would leave the canyon ahead by a mile and fix nothing.
  const stops = projected
    .map(s => {
      // A THROUGH stop occupies a SPAN of the road, not a point. Petrified
      // Forest runs between Holbrook and exit 311: you leave the interstate at
      // one end and rejoin at the other, so the traverse REPLACES the road
      // between them instead of being added on top of it. `throughVia` names
      // the far end; which end you enter falls out of the route's own mileage,
      // so the same entry works east and west.
      const via = s.through && byRoad(s.throughVia, null);
      if (via) {
        const w = towns.find(t => t.name === via);
        if (!w) {
          console.warn(`throughVia: ${route.id} has no waypoint named "${via}" for ${s.name}`);
          return s;
        }
        return { ...s, mile: Math.min(w.mile, s.mile), throughTo: Math.max(w.mile, s.mile) };
      }

      const turn = byRoad(s.turnoffBy, null);
      if (!turn) return s;
      const w = towns.find(t => t.name === turn);
      if (!w) {
        console.warn(`turnoffBy: ${route.id} has no waypoint named "${turn}" for ${s.name}`);
        return s;
      }
      const atJunction = projected.filter(x =>
        x.offRoute < TURN_TOWN && Math.abs(x.mile - w.mile) <= TURN_TOWN);
      return { ...s, mile: atJunction.reduce((m, x) => Math.max(m, x.mile), w.mile) + 0.1, turnoff: turn };
    })
    // Same point on the road: what is ON the road comes before what is off it.
    .sort((a, b) => a.mile - b.mile || a.offRoute - b.offRoute);

  const built = { ...route, cum, miles: total, towns, stops };
  built.segs = segments(built);
  built.avgMph = averageMph(built);
  return built;
}

/// What a stop actually costs you: out, back, and time on the ground.
/// What a stop actually costs you: getting off the road, time on the ground,
/// and getting back on.
///
/// A THROUGH stop is a different shape and the doubled detour is wrong for it.
/// Petrified Forest is a 28-mile park road: you leave I-40 at one exit, drive
/// the length of it, and rejoin the interstate somewhere else. You never make
/// the return trip, so the detour is paid once and the exit is part of the
/// traverse. Its own note in stops.json has always said so — "a national park
/// you drive through rather than into" — the arithmetic just did not listen.
export function stopCost(stop) {
  const driving = (stop.detour || 0) * (stop.through ? 1 : 2);
  return { driving, dwell: stop.dwell || 60, total: driving + (stop.dwell || 60) };
}

export function fmtMiles(m) {
  return Math.round(m).toLocaleString() + ' mi';
}

export function fmtHours(mins) {
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
