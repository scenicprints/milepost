// Print the trip as a data sheet: every stop, the date you are there, the
// clock, the miles. Straight from js/itinerary.js build() on the real data,
// which is the only claim about this trip anyone is allowed to make.
//
// DEPARTURE DATES ARE ARGUMENTS, NEVER FILE CONTENTS. This repo is public and
// dates do not go in it. They live on the phones and on the private war room,
// and they reach this tool on the command line.
//
//   node tools/sheet.mjs --leg1=YYYY-MM-DDTHH:MM \
//                        --leg2=YYYY-MM-DDTHH:MM \
//                        --leg3=YYYY-MM-DDTHH:MM
//
// The real values are on the phones and the private war room. Do not paste
// them back into this comment: that is a date in a public repo, which is the
// one thing this project does not do.
//
// Options:
//   --route=leg2:leg2-gulf   pick a leg's road (default: its *-plan)
//   --csv                              machine-readable instead of the sheet
//   --json                             the whole walk, for another tool

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveRoads, buildRoute } from '../js/route.js';
import { build } from '../js/itinerary.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

const argv = Object.fromEntries(process.argv.slice(2).map(a => {
  const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
  return m ? [m[1], m[2] ?? true] : [a, true];
}));

const ROUTE = resolveRoads(read('route.json'));
const STOPS = read('stops.json').stops;
const HOURS = read('hours.json');
const WINTER = read('winter.json');

// --route=leg2:some-road, repeatable as a comma list.
const picked = {};
for (const pair of String(argv.route || '').split(',').filter(Boolean)) {
  const [leg, road] = pair.split(':');
  picked[leg] = road;
}

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const iso = d => d.toISOString().slice(0, 10);
const label = d => `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const hrs = m => {
  m = Math.round(m);
  if (m < 60) return m + 'm';
  return m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 60)}h`;
};

const out = [];        // flat rows, for csv/json
const lines = [];

let grandMiles = 0, grandStops = 0;

for (const leg of ROUTE.legs) {
  const dep = argv[leg.id];
  if (!dep || dep === true) {
    lines.push(`\n${leg.name.toUpperCase()}  —  no --${leg.id}=YYYY-MM-DDTHH:MM given, skipped`);
    continue;
  }
  const [dateStr, atStr] = String(dep).split('T');
  const road = picked[leg.id]
    ? leg.routes.find(r => r.id === picked[leg.id])
    : leg.routes.find(r => /-plan$/.test(r.id)) || leg.routes[0];
  if (!road) throw new Error(`no road for ${leg.id}`);

  const built = buildRoute(road, STOPS, {}, {});
  // A plan route is the trip, so everything on it is in. That is exactly what
  // the app's seeder does with a *-plan road.
  const chosen = new Set(built.stops.map(s => s.id));
  const start = { date: new Date(dateStr + 'T00:00:00Z'), at: atStr || '06:00' };
  const it = build(built, chosen, start, { HOURS, WINTER, sleeps: {}, afters: {} });

  const dayDate = ix => {
    const d = new Date(start.date); d.setUTCDate(d.getUTCDate() + ix); return d;
  };

  lines.push('');
  lines.push('='.repeat(78));
  lines.push(`${leg.name.toUpperCase()}   ${road.name}  [${road.id}]`);
  lines.push(`Leaves ${label(start.date)} at ${start.at} · ${Math.round(built.miles).toLocaleString()} mi · `
    + `${it.dayCount} days · ${it.stopCount} stops · ${it.bedCount} nights · ${hrs(it.driveMin)} driving`);
  lines.push('='.repeat(78));

  grandMiles += built.miles; grandStops += it.stopCount;

  let lastDay = -1;
  for (const r of it.rows) {
    if (r.dayIx !== lastDay) {
      lastDay = r.dayIx;
      const d = dayDate(r.dayIx);
      const day = it.days[r.dayIx];
      lines.push('');
      lines.push(`  ${label(d)}  ${iso(d)}   day ${r.dayIx + 1} of ${it.dayCount}`
        + `   from ${day.from}   out ${day.startAt}`);
      lines.push('  ' + '-'.repeat(74));
    }
    const d = dayDate(r.dayIx);
    const bed = r.kind === 'bed';
    const when = r.departAt && r.departAt !== r.arriveAt
      ? `${r.arriveAt}-${r.departAt}` : r.arriveAt;
    const tail = bed ? 'NIGHT' : (r.dwell ? hrs(r.dwell) : '');
    lines.push(`  ${String(when).padEnd(13)} ${String(r.stop.name).slice(0, 42).padEnd(43)}`
      + `${String(Math.round(r.mile)).padStart(5)} mi  ${tail}`);
    // Shut doors and missed windows live on `flags`, not on a verdict. A sheet
    // that prints the times but swallows "it is shut when you get there" is
    // worse than no sheet, so `bad` always shows and `warn` shows on --all.
    for (const f of (r.flags || [])) {
      if (f.level === 'bad') lines.push(`  ${''.padEnd(13)}   !! ${f.text}`);
      else if (argv.all) lines.push(`  ${''.padEnd(13)}    · ${f.text}`);
    }

    out.push({
      leg: leg.id, legName: leg.name, road: road.id,
      date: iso(d), weekday: WD[d.getUTCDay()], day: r.dayIx + 1,
      arrive: r.arriveAt, depart: r.departAt,
      stop: r.stop.name, id: r.stop.id,
      kind: bed ? 'night' : (r.stop.kind || 'stop'),
      mile: Math.round(r.mile),
      dwellMin: Math.round(r.dwell || 0),
      problem: (r.flags || []).filter(f => f.level === 'bad').map(f => f.text).join(' ') || '',
      lat: r.stop.ll ? r.stop.ll[0] : null, lon: r.stop.ll ? r.stop.ll[1] : null,
      state: r.stop.state || null,
    });
  }

  const endDay = dayDate(it.days.length - 1);
  const term = road.waypoints[road.waypoints.length - 1].name;
  lines.push('');
  lines.push(`  ${String(it.endsAtLabel).padEnd(13)} ARRIVE ${term}   ${label(endDay)}`);

  if (it.crossings && it.crossings.length) {
    lines.push('');
    lines.push('  WINTER CROSSINGS');
    for (const c of it.crossings) {
      const d = it.days.findIndex(x => false);   // crossings carry mile, not day
      const day = (() => {
        let ix = 0, acc = 0;
        for (let i = 0; i < it.rows.length; i++) if (it.rows[i].mile <= c.mile) ix = it.rows[i].dayIx;
        return ix;
      })();
      lines.push(`  ${String(c.atLabel).padEnd(13)} ${String(c.name).slice(0, 42).padEnd(43)}`
        + `${String(c.mile).padStart(5)} mi  ${label(dayDate(day))}`
        + (c.dark ? '  DARK' : '') + (c.early ? '  AHEAD OF PLOWS' : ''));
    }
  }
  if (it.warnings && it.warnings.length) {
    lines.push('');
    lines.push('  WARNINGS');
    for (const w of it.warnings) lines.push('  ! ' + w);
  }
}

if (argv.json) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }
if (argv.csv) {
  const cols = ['leg', 'legName', 'road', 'date', 'weekday', 'day', 'arrive', 'depart',
                'stop', 'id', 'kind', 'mile', 'dwellMin', 'lat', 'lon', 'state', 'problem'];
  console.log(cols.join(','));
  for (const r of out)
    console.log(cols.map(c => {
      const v = r[c] ?? '';
      return /[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v;
    }).join(','));
  process.exit(0);
}

console.log(lines.join('\n'));
console.log('');
console.log('='.repeat(78));
console.log(`WHOLE TRIP   ${Math.round(grandMiles).toLocaleString()} mi   ${grandStops} stops`);
console.log('='.repeat(78));
