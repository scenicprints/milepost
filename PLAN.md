# Milepost — the plan

**Read this before touching anything.** It holds the trip, the build state, the
design direction, every decision and why it was made, and what is still open.

**THE LAW: update this file and push it every session.** Not at the end of the
project — every session. If you changed code, changed the trip, or decided
something, it belongs here before you stop. This file is the only reason a new
agent, or a new Claude account, can continue without losing the thread.

- **Live app:** https://scenicprints.github.io/milepost/
- **Design prototype (STALE, session 4):** https://claude.ai/code/artifact/1baa877e-f26e-4efe-9013-fab90d17b92e
- **The app, published (session 16):** https://claude.ai/code/artifact/83665c31-a7df-4a3c-8d54-1a0654c8fdba
- **Repo:** `scenicprints/milepost` (public)

---

## State

**The worker takes over by itself. `skipWaiting()` stays (session 86).** A
waiting worker needed SKIP_WAITING, and the only two senders were a boot-time
check that LOST A RACE — `register()` resolves while the worker is still
`installing`, so `reg.waiting` reads null — and a Trip button nobody pressed.
An old worker therefore stayed in charge indefinitely. `app.js` now calls
`takeOver()` on any worker reaching `installed`, and `sw.js` calls
`skipWaiting()` on install. Do not remove either to stop mid-session reloads:
the reload is one reload, and the alternative is a phone that cannot receive a
fix at all.

**`data/*.json` is network-first, NOT cache-first (session 85). Do not put it
back.** `cacheFirst()` never revalidates, so the JSON froze in whatever cache
the ACTIVE worker held, and that cache only rotates when a waiting worker
activates. Code is network-first, so every deploy landed new code on old data.
Cache-first is now fonts, vendor and icons only — the things that are actually
big and actually stable.

**Changing a leg's road moves its ticked stops with it (session 84).**
`ui.adoptRoad(legId, from, to)`, called from the `[data-route]` handler. Drops
whatever the old road carried and the new one does not, ticks everything the
new road does, leaves the other legs and custom places alone. Without it a
road change stranded the old road's ticks and left the new road's stops
unticked, so Next and Dates showed only the stops both roads shared.

**Leg 2 has a third road: "The Dallas run" (session 83).** `leg2-dallas`,
1,341 mi, 23 stops. The inland run's road as far as Marshall, TX, then it
stays on I-20 through Longview to Dallas and comes down I-45. The trip now has
to call at Dallas before Houston and neither existing road goes near it: the
Gulf road runs 400 miles south of it, and the inland run turns off at Marshall
precisely to avoid it. Picks up `la-chavala` and `sam-houston-statue`, until
now leg 3's alone. **Classic only** — the New look offers no road pickers by
design, and `CONFIRMED.leg2` still points at `leg2-plan`.

**Legs fold on Dates as well as days (session 82).** Same
`milepost.calfold` Set, leg ids under a `leg:` prefix. Classic grew a
`.cleg` header to hang it on, which it never had.

**Days on Dates fold, and the fold is remembered (session 81).** Tap a day's
head; `milepost.calfold` holds the shut ones by date, per phone. Warnings
stay visible when a day is folded — keep it that way.

**The leg on screen is the one Kevin picks, everywhere (session 80).** The
selector drives Route, Map, Dates, Weather AND Next, and the choice persists
per phone (`milepost.leg`). GPS no longer chooses the leg — it only says how
far along the chosen one you are, and offers a switch when it disagrees. Do
not put location back in charge of leg choice: it cannot tell leg 1's last
mile from leg 2's first, because they are the same coordinate.

**NEW JERSEY IS OFF. Leg 2 is North Carolina to Houston, and that is the only
leg 2 (session 76).** Kevin: *"We are no longer going to New Jersey. It is now
the trip from North Carolina to Houston. There is already a trip planned for
that."* `leg2-newjersey-plan` is deleted, with its 40 waypoints, the ten stops
that existed only for it, their `hours.json` entries, the four winter points
from Fredericksburg to Newark, and the road-conditions links for VA, MD, DE,
PA and NJ. Leg 2 is the Gulf Coast, the inland run and `leg2-plan` "Christmas
to New Year", which is the planned trip he means and what `CONFIRMED` now
names. Twelve roads, 114 stops. **Do not rebuild it from git.**

**The map has a GYM overlay (session 77).** Kevin's six Planet Fitness
clubs, from `data/gyms.json`: a GYM button beside SKY (a dumbbell in New)
paints them as small ink diamonds on the leg you are viewing, and a tap opens
a thin card (address, hours, Black Card, Directions). **It is an overlay, not
stops, by Kevin's word: "when I say toggle i mean as an overlay."** Nothing
touches `chosen`, the timetable or sync. Per phone, off by default, and
**remembered** (localStorage `milepost.gyms`) since session 78. To change the
clubs, edit `data/gyms.json`; keep dates and times of day out of it.

**Gyms show on Route and Dates too, and add no time (session 78).** Kevin:
*"We need to fold it into the rest of the routes too, but they dont affect
times."* The same GYM switch puts a quiet line for each club in the Route list
and the Dates timetable, in both looks, with the time you pass it ("~18:21")
and "nothing added to the day". `placeGyms()` in `ui.js` runs at the end of
`realDays()` and hangs `d.gyms` on each day; `build()` never sees a gym, so
every other time on the page is exactly what it was. Placement rules, all
Kevin's: a club just past a night's bed is that evening's (Las Vegas); a club
just short of a sight goes after it (Mobile after Bellingrath); the clock is
counted from whichever neighbour is nearer, so a zone line between two stops
cannot put it an hour out.

**A phone that was ON the branch lands on the plan, not on the pool
(session 76).** Two fallbacks carry the old device state across: a stored road
that is gone now falls back to the leg's single remaining `*-plan` rather than
to the default pool road, and a departure written under a route key is adopted
by its leg, because a leg with one plan keys its departure by leg id. Without
the second one leg 2 would have read as undated and left the calendar.

**Two looks, Classic and New (session 75).** Trip → Look switches per phone
(localStorage `milepost.skin`, never synced). New is Kevin's "streamlined and
user friendly" ask: the same six tabs rebuilt in `js/ui-new.js` and
`css/skin-new.css` (leg colours, cards, switches, an agenda), showing only the
three confirmed plans (`skin.js` `CONFIRMED`: leg1-plan, leg2-plan,
leg3-plan). Classic is untouched and keeps every road. **New deliberately
breaks the Rams rules below** (colour per leg, rounded cards); Kevin asked for
it. Both looks share every number: ui-new.js only lays out what ui.js computes.

**Dates is a timetable (session 75).** Every day lists Arrive and Leave for
each place (`ui.js` `timetable()`), because Google Maps runs alongside and
gives the live ETA; Milepost says when you are SUPPOSED to be there. Next
shows the same due times. The leg 2 "which trip" switch is gone from Dates
(Kevin read it as a bug); roads are chosen on Route.

**Who drives, and storm warnings (session 75).** `js/drivers.js` judges each
day's road in 20-mile pieces for the less experienced co-driver: daylight, no
pass, no city, no rain or snow forecast; seasonal "possible" makes a stretch
"co-driver if dry". Long days are flagged by the main driver's hours, a
midnight arrival or a short night. `js/alerts.js` pulls National Weather
Service warnings (api.weather.gov, no key, CORS open) for days starting in the
next three, shown on Dates and at the top of Next.

**The Weather tab is a map of snow and rain, in three steps of severity
(session 74).** It replaced the session-73 list. Pick a day and the map shades
snow (blue) and rain (green) across a 1-degree grid within 110 miles of the
dated roads; "All" colours the trip by the day you are at each stretch. Light,
moderate, heavy: forecast amounts inside 16 days, seasonal odds beyond that,
and the map stripes the odds so they never pass for a forecast. Stops are
plain markers that open the card.

**There is a Weather tab (session 73).** Every stop, bed, pass and leg end on
a dated leg gets the best weather there is for its own date: the forecast
inside 16 days, ECMWF's seasonal ensemble beyond that, and always the El Niño
analog line from `data/elnino.json`. It refreshes itself and works offline.
**`data/enso.json` is hand-maintained**: update it when CPC publishes its
monthly ENSO discussion (the app says when it is overdue).

**Crossings are found once per PASS of the road (session 72),** rather than
once per point, so a road that doubles back flags the return too. The four
Virginia-to-New Jersey points this was built for went out with that road in
session 76; `passes()` in `route.js` is independent of them and stays.

**A plan route now arrives WHOLE (session 64).** `*-plan` routes are the trip,
not a pool, so the 70-minute suggester no longer votes on them and each one is
filled exactly once, tracked by route id in `seededPlans`. Before this the
plan could ship without its own non-negotiables — `seededIds` is keyed by stop
id, and a stop judged on a shared road never got re-judged on the plan road
where its `dwellBy` makes it cheap. If you add a stop to a plan route, existing
phones will NOT pick it up: `seededPlans` has already recorded that route.

**Dates tells you the passes you actually drive over (session 64),** with the
clock time and whether it is dark or ahead of the plows, taken from
`build()`'s crossings rather than from the winter point nearest your bed.

**Leg 1's plan is rebuilt WITH Kevin, and this time the whole of it ships as
data (session 57).** `leg1-plan`, "Five nights to Mooresville", is back on the
canyon road with 13 stops and 5 beds — and now the five night lengths
(`sleepBy`), the Cadillac Ranch morning pin (`afterBy`) and two plan-only
dwells (`dwellBy`) are per-road data resolved through `byRoad`, not device
state. The running brainstorm with Kevin lives on a private artifact:
https://claude.ai/code/artifact/d5c489e7-7d62-480d-aa2b-573b599089e0 — dates
and decisions live THERE and on the phones, never here.

**The itinerary was restarted (sessions 55–56, same evening).** Kevin threw out
all three plan routes and the invented sleep rules; sessions 55 and 56 are the
two commits with no log entry ("Remove the three plan routes", "Delete the
invented rules"). Leg 2 and leg 3 get the same rebuild treatment when their
brainstorms land — do not resurrect the old ones from git.

**The phone shows your real days (session 48).** Days, Next and the leg header
run the same builder as the planner, so the nights are the ones you placed.

**Historical, superseded by the restart:** the original plan routes of sessions
43–47 (`leg2-plan` on the Gulf road, `leg3-plan` on the Vegas diversion) are
deleted but their reasoning below still holds and will likely be rebuilt
similarly.

**Leg 2 has a plan route too (session 45).** `leg2-plan`, "Christmas to New
Year", borrows the Gulf road and carries eight stops and three beds. Five leg 2
beds ship as data.

**Leg 1's plan is a route you can pick (session 43).** `leg1-plan`, "Five nights
to Mooresville", borrows the canyon road and carries only the 25 stops and beds
in the trip.

**Leg 1 has a planned route, and the planner can express it (session 42).** The
canyon road, Modesto to Mooresville over five nights in the car, 20 stops and 5
beds that ship as data. `afters` lets a stop be held until after the night and
charges the road both ways, which is what Cadillac Ranch needed.

**The leg 1 master pool is IN (session 17).** 66 researched stops across three
route options, sights and eateries separated, time-cost colour coding on the
Route tab. Kevin is testing.

**The Rams design is PORTED and live.** The app and the prototype now look the
same; the app additionally syncs, installs and persists.

**⚠ `prototype/` IS STALE.** It is the original design study from before the app
was rebuilt, and it predates the ported design, the Next screen, bookings, the
editor and live weather. Do not read it as the current app and do not republish
it as if it were. Either delete it or rebuild it from the real modules. The app
itself — `index.html` + `js/` + `css/` — is the only current truth. **To show
someone the app, run `tools/bundle-artifact.mjs` and publish that** — it reads
the real modules, so it is the app rather than a copy of it.

Kevin is testing this batch. He has more to add afterwards. He will hand over
leg 2 and leg 3 pools the same way.

---

## What Milepost is

A planner for one specific drive, for Kevin and Ada.

Modesto CA → North Carolina (Ada's mom) for Christmas → Houston TX (her friend)
for New Year's → home. **About 5,890 miles over 21 driving days**, in winter.

Kevin's own words on what it is for:

1. **Log the places** they're going
2. **A visualized roadmap for multiple routes**
3. ~~A memories builder — tap a place, see their photos~~ — **CUT.** See decisions.

Ada has never been outside California. That is not colour, it is half the point.
Stops carry a `first` flag for things with no California equivalent.

---

## Hard constraints

| | |
|---|---|
| **Both phones** | Kevin on Android, **Ada on iPhone**. That is why this is a web app and not Flutter. Do not re-pitch Flutter. |
| **Offline** | Non-negotiable. The Mojave, most of Arizona and New Mexico, and West Texas have long dead stretches. Everything ships in the app; the map is drawn from coordinates, never tiles. |
| **Public repo, private plan** | Free GitHub Pages only serves public repos. Code and the tourist stop list are public. **Dates, overnight towns, notes and the trip code never touch the repo.** A public repo announcing an empty house for three weeks is the thing being avoided. |
| **The car** | 2023 Honda Accord Hybrid EX-L, **FWD**, Michelin Defender 2 (all-season touring, not 3PMSF). Does **not** qualify for California's R2 chain exemption, which is AWD-only. Low clearance. The least snow-capable configuration on this route, and the winter advice is written around that. |

---

## Design direction — heavy Dieter Rams

Kevin's brief: *"sleek and user friendly… not cluttered and confusing to
navigate… pretend you are Dieter Rams."* He also disliked Poppy's look, so do
not reach for the poster / warm-cream vocabulary.

**Rams is light, not dark.** Braun housings were warm off-white and grey. An
earlier near-black mockup was rejected as sleek-modern, not Rams.

The rules, as built in `prototype/template.html`:

- **Ground** `#EFEEEA` warm grey, ink `#191917`. Dark mode is a proper
  inversion, not an afterthought.
- **One signal colour** `#E0522A`, the ET66 calculator orange. It means exactly
  one thing: *this is in your plan.* Nothing else is ever coloured — no green
  for done, no red for warnings, no badges.
- **Hierarchy from weight and space, never decoration.** Chosen stop = filled
  circle, medium weight. Unchosen = hollow ring, grey. No pills, no cards, no
  shadows, no rounded corners except the circles, which are round because they
  are dots on a line.
- **Two typefaces with a reason.** Archivo for reading, IBM Plex Mono for
  anything measured — distances, times, labels. That split is the Braun
  instrument convention: housing in one face, dial markings in another.
- **Absolute grid.** Every circle on one vertical line, every label on one left
  edge, every cost right-aligned in one column. Nothing centred.
- **No mascot.** Every other app Kevin has built has one and he likes them, but
  he accepted that it is decoration here. Do not add one back without asking.
- **Sentence case everywhere.** No shouty uppercase labels.

**Navigation: four tabs.** Route · Map · Days · Trip. The first three are scoped
to one leg via the selector at the top (Carolina / Houston / Home) — Kevin
explicitly wants the trip to feel like *three trips*. Trip is whole-trip and
settings: departure, sync code, firsts, winter, road conditions, version and
updates. It was a hidden sheet at first and Kevin could not find it.

---

## The prototype

```
node prototype/build.mjs
```

- `prototype/template.html` — the design. Contains `__DATA__`, a placeholder.
- `prototype/build.mjs` — pulls live data out of `../data`, computes mileage and
  stop positions with the real `js/route.js`, injects, writes `index.html`.
- `prototype/index.html` — generated. **Do not hand-edit.**

**Rebuild after any change to `route.json` or `stops.json`,** or the prototype
silently drifts from the trip.

To update the published version: republish `prototype/index.html` to the **same
artifact URL** above. Publishing without that URL creates a second, orphaned
artifact.

The prototype carries its own copy of the day-planning logic (a port of
`js/plan.js`). **That is duplication and it will drift.** When the design is
ported into the real app, delete the prototype or make it import the real
module.

---

## How the data works

**`data/route.json`** — three legs, each with **two or more routes you can swap
between**. Waypoints are real lat/lon, dense enough that the polyline
approximates the interstate. Mileage, day splits and every stop's position are
computed from this, so editing waypoints is safe.

`WIGGLE = 1.09` in `js/route.js` converts raw polyline miles to road miles.
Calibrated against Modesto–Raleigh (~2,750 real, 2,771 computed) and
Houston–Modesto (~1,900 real, 1,898 computed). Leg 2 runs ~4% light; it has
fewer waypoints. Add waypoints there if it starts to matter.

Each waypoint also carries, as of session 28:

| Field | What |
|---|---|
| `tz` | Standard-time offset. December, so no DST anywhere on this trip. |
| `limit` | Posted speed limit on the segment leading INTO this waypoint. The first waypoint of a route has none — there is no incoming segment. |
| `road` | Which road that segment is, for reading the data back. |
| `urban` | The road crosses a metro here. Charged as a flat `METRO_MIN` penalty, not as a lower mph. |

**There is no mph setting any more, and do not add one back.** Speed is computed
per segment from `limit`; `driveMinutes()` integrates it across a span and
`mileAfter()` inverts it. The planner displays the resulting average so the
number stays inspectable rather than believed.

**`data/stops.json`** — 68 stops. Each names the `routes` it sits on, so
swapping a route swaps its stops. `detour` is minutes **one way** off the
highway; the app doubles it and adds `dwell`.

Deliberately **not** a markdown-parsed doc like Poppy's. Poppy's parser existed
to rescue a prose document that already existed; here every stop needs
structured fields prose can't carry.

**`data/usa.json`** — hand-written stylized lower-48 outline so the map works
offline.

---

## Route options

| Leg | Default | Alternative |
|---|---|---|
| 1. Modesto → NC | **The Route 66 road** — I-40, 2,771 mi, 36 stops | **The low road** — I-10/20/30, 2,984 mi, 25 stops. Nothing above 4,600 ft. |
| 2. NC → Houston | **The Gulf Coast** — I-85/65/10, 1,221 mi, 9 stops | **The inland run** — I-20/45, 1,455 mi, 7 stops. Skips New Orleans. |
| 3. Houston → Modesto | **The desert road** — I-10, 1,898 mi, 16 stops | **Up through Vegas** — 1,960 mi, 16 stops. No LA traffic. |

Leg 2 has a third road as well: **The Dallas run** — I-85/20/45,
1,341 mi, 23 stops. Same road as the inland run to Marshall, then on to
Longview and Dallas and south on I-45. Classic only.

---

## Winter — the actual design constraint

1. **California chain control** (Tehachapi 3,793 ft, Grapevine 4,144 ft). R2 =
   chains on the drive wheels for a FWD car, no tire exemption. No chains in the
   vehicle = turned around at the checkpoint. **Buy low-clearance cable devices
   sized off the sidewall; check Honda's clearance restriction first.**
2. **I-40 at Flagstaff, 6,909 ft.** Closes a handful of times a winter. Chains
   irrelevant — the road is shut. Sleep in Kingman (3,333 ft), go over next day.
3. **Ice, Amarillo → Little Rock.** Late December is prime. Nothing helps on ice.

**Slack in the schedule is the real protection.** Build in two spare days.

Verified: Grand Canyon **South** Rim open all winter (North closed Dec–May).
Carlsbad and White Sands open and good in winter. Blue Ridge Parkway closes for
ice. San Antonio River Walk lit through early January.

---

## Sync — how it works

Firebase project **`milepost-trip`**. One document, `trips/{TRIP_CODE}`, holding
the whole plan.

**There is no login, and that was forced.** Enabling any sign-in provider on a
fresh Firebase project routes through Identity Platform, which returns
`BILLING_NOT_ENABLED` without a billing account. Rather than attach a card to a
holiday itinerary, the **document path is the secret**: 80 bits, held in the
deployed rules (server-side, not public) and in each phone's local storage.
Rules deny every other path and deny collection listing, so it cannot be found
by probing.

Verified live: correct code reads and writes 200 · wrong code 403 · collection
listing 403 · full round trip from the deployed app lands every field.

**The code lives in `trip-code.local`, gitignored and untracked.** Deploy rules:

```
node tools/deploy-rules.js && firebase deploy --only firestore:rules --project milepost-trip
```

**Incident, session 3:** the trip code was committed to this public repo once.
`.gitignore` does not apply to already-tracked files, and `firestore.rules` had
been committed earlier with placeholder contents, so `git add -A` picked up the
real secret. Caught immediately; code rotated, rules redeployed, file untracked.
**Lesson: adding a path to .gitignore does nothing if it is already tracked —
always `git rm --cached` too.**

On a connected phone the code shows on the Book tab with Copy and Share. That is
the hand-off path: whoever you give the app to needs the code and nothing else.

---

## Android Auto — recommended AGAINST

Kevin's vision: Milepost docked on the dashboard beside Google Maps, showing
stops ahead plus warnings like "snow ahead" or "worth stopping for fuel."

**The platform does not support that.** Android Auto does not let an app draw
its own UI — you fill in Google's templates (`PlaceListMapTemplate` for a POI
app) and the car maker themes them. And a third-party POI app does **not** dock
alongside Maps; it takes the screen when opened. You would be switching away
from navigation to look at it.

On top of that: six rows maximum, no custom type or colour, text length capped,
five levels of navigation depth, some interaction locked out while moving, a
separate Kotlin codebase, and Play Store publishing with an Android Auto review.

**Recommended instead: a car mode in the web app, phone in a vent mount beside
the head unit.** That literally is "on my dashboard next to GPS," works today,
works on Ada's phone, and keeps the design. Ada is the passenger and the
navigator — a phone in her hands beats a head unit.

The prototype includes an approximation of the Android Auto view at the bottom
so the difference is visible. **Kevin has not made the final call yet.**

---

## Build state

### Done — shipped app
- Route geometry (`js/route.js`) — haversine, cumulative mileage, projection.
- Day builder (`js/plan.js`) — places stops, breaks days at real towns, handles
  second nights and oversized stops.
- Multi-route model, swappable per leg, everything recomputes.
- Poster map (`js/map.js`) — SVG from coordinates, no tiles.
- Offline service worker (network-first for code, cache-first for data).
- PWA: icons, manifest, iOS meta, first-run install walkthrough.
- Firestore sync, verified end to end.
- 68 stops with detour cost, winter caveats and `first` flags.

### Done — prototype
- Rams visual language, three tabs, leg-scoped.
- Transit-diagram route with every stop as a station, tap to toggle.
- Zoomable, pannable map with collision-avoiding labels and viewport culling.
- Place detail with cost, description, December normals, official links.
- Android Auto approximation.

### Next, in order
1. **Kevin marks the leg 1 pool in the app.** Every pool stop is in, tap to
   toggle. Cut what he says no to only when he says it.
2. **Leg 2 and leg 3 pools**, same treatment, when he hands them over.
3. **Dark-sky data**, once the routes are settled. The framework is in and
   `data/darksky.json` documents the schema and the licensing trap.
4. **Live weather refinements** as the dates close in. Open-Meteo is wired.

Killed by Kevin, do not revive: **Android Auto** (no, final) and **fuel and
services planning** (gone).

### Known rough edges
- December normals in `prototype/build.mjs` are **hand-assigned approximations**,
  not from a weather service. Right enough to pack by, not authoritative.
- 42 official links are **best-effort and unverified**. The `nps.gov` ones follow
  a documented stable pattern; the commercial ones are not confirmed. Search is
  always offered as the reliable fallback.
- The Great Lakes in `data/usa.json` are coarse. The route goes nowhere near
  them; cosmetic only.
- The 32px favicon is legible but muddy. Redo alongside the UI port.
- Leg 2 mileage runs ~4% light.
- The prototype duplicates `js/plan.js`. It will drift.
- New look: the stop sheet and the add-a-place editor are restyled, not
  rebuilt. Each tab keeps the scroll position of the last one (both looks).
- `drivers.js` stretch boundaries are named "near <waypoint>", which can read
  "near Trenton → near Trenton" where waypoints are sparse.
- The Weather map's whole-trip view is small on a phone: pinch in or pick a day.
  Its zones come from points about 60 miles apart, so they show broad areas,
  not single storms. Not yet tried on a real phone.

---

## Open questions for Kevin

- **Hotels or camping?** His answer: it depends. So lodging stays per-night,
  chosen in the app, and the seeded list assumes nothing.
- **Spare days:** the schedule is tight. Plan days to the pace setting, do not
  invent slack.

Answered and closed: the North Carolina city is in the route data now. The
departure window is decided and lives in the app only, never in this repo.
Android Auto is no.

## Decisions, and why

- **Web app, not Flutter** — Ada's iPhone. Deliberate exception to Kevin's usual
  Flutter/Android default.
- **Multi-route from the start** — he asked for it: routes chosen by mood or by
  closure.
- **Stops as JSON, not parsed markdown** — every stop needs structured fields.
- **Public code, private plan** — a security decision, not a convenience one.
- **Photos: CUT.** Was going to be Firestore-stored downscaled JPEGs. Kevin
  dropped the feature outright. Do not rebuild it unless he asks.
- **No login** — forced by the Identity Platform billing wall.
- **Rams, and light** — his explicit brief.
- **Three tabs, not five** — "confusing to navigate" was the complaint, and Route
  and Days were the same data at two zoom levels.
- **Map sizing in screen pixels, not `1/sqrt(zoom)`** — see session 5.

---

## Session log

**Session 86** — The worker that would not take over. 1.71.0.

Kevin, for the third time: *"Still not working."* He was right every time.

Session 85 moved `data/*.json` off cache-first, which was a real bug, but the
fix was **inside the worker** — and the worker never activated, so the fix
could not land. The circle was the whole problem, and I had told him to press
the Trip button rather than finding out why nothing pressed it.

**The race.** `navigator.serviceWorker.register()` resolves as soon as the
REGISTRATION exists. The new worker is still `installing` then, not `waiting`.
So `if (reg.waiting) reg.waiting.postMessage(...)` read null and the skip never
fired. A beat later the worker reached `waiting`, `updatefound` set the Trip
banner, and that was the end of it: the old worker stayed active, serving its
frozen cache, every boot, forever.

`app.js` now has `takeOver(w)`, which posts SKIP_WAITING the moment a worker is
`installed` whenever that happens, applied to `reg.waiting`, `reg.installing`
and every `updatefound`. `sw.js` calls `self.skipWaiting()` on install so a
future worker does not depend on the page running that code at all. The Trip
button stays as a manual fallback. The existing `controllerchange` handler
reloads once, so the swap is a reload, not code changing under a live session.

Proved against the real thing: a throwaway checkout at 1.69.0, old worker in
control with `milepost-v111` primed, then the new build dropped on top with
`route.json` edited. **One ordinary open, nothing pressed:** v111 purged, v113
created, the edited name served, version current, and all three legs still
returned from cache with the network cut. 15/15 and 17/17 on the earlier
suites.

**The lesson, three sessions running:** `node tools/serve.js` has no service
worker. Any caching, update or staleness bug MUST be tested with a worker in
control against a throwaway checkout, or the test passes and the phone does
not move.

**Session 85** — New code, yesterday's data. 1.70.0.

Kevin, after two deploys that each tested clean here: *"Still not working. You
just need to force it I think."* He was right, and neither of the previous two
fixes was the cause.

`CACHE_FIRST` matched `/data/` and `.json`, and `cacheFirst()` returns the hit
without ever revalidating. So `data/route.json` and `data/stops.json` froze in
whatever cache the ACTIVE worker held, and that cache only rotates on
`activate` — which only happens when a waiting worker is skipped, at boot or on
the Trip button. Meanwhile `js/*.js` is network-first and always arrived fresh.

Every deploy therefore landed **new code reading old data**. Picking the new
road ran the new `adoptRoad` against a `stops.json` in which `leg2-dallas`
carried no stops at all, so it ticked nothing and nothing changed on screen.
Session 83's route and session 84's tick-carrying were both correct and both
invisible. The comment justifying cache-first said the data was "large" and
"a stale copy is harmless": the largest is 101 KB, and it was the whole bug.

`CACHE_FIRST` is now `/\/(vendor|icons|fonts)\/|\.(png|webmanifest|woff2)$/`.
The JSON goes network-first on the 2.5s timeout with an instant cache
fallback. `data/darksky.png` stays cache-first on its extension.

Proved it both ways in headless Chromium with a real worker in control, against
a throwaway checkout. Edit `route.json` on disk, touch nothing else, ask the
page again: **old worker serves the stale name, new worker serves the new one.**
Offline still returns all three legs from cache with the network cut.

This is why it took three deploys. Each fix was verified with `node
tools/serve.js`, which has no service worker, so every test saw fresh data and
passed while the phone saw none of it. **Testing a cache bug needs the cache.**

**Session 84** — A road change now brings its stops. 1.69.0.

Kevin, after switching to the Dallas run: *"in the next it shows the old
route. Same with dates."* Then, when told why: *"No, just fix what I asked
for."* Fair — the explanation was not the ask.

`store.chosen` is one flat list of stop ids and the road only decides which
are reachable, so a road change used to strand the ticks from the road you
left and leave the new road's own stops unticked. Of the gulf plan's 12 ticked
stops, 5 survived onto `leg2-dallas` and all 5 are in the Carolinas or
Atlanta; the new road's other 18 were untouched. Hence "the old route", and
hence Dates rolling the remaining 1,091 miles into one 20-hour day — nothing
was ticked in there to break it at.

Added `store.unchoose(ids)` to mirror `choose(ids)`, and `ui.adoptRoad()`,
called from the picker handler in `app.js` with the OLD route id read before
`setRoute` overwrites it. It drops `oldRoad \ newRoad` and ticks all of
`newRoad`. Scoped to the one leg, so the other two legs and `store.custom`
are untouched. Unticking afterwards is a normal edit and survives until the
road changes again.

Verified headless, 15/15 on the fix plus 17/17 on the session-83 suite:
Vicksburg, Caddo Lake, La Chavala and the Sam Houston statue tick themselves,
the French Quarter and the Biloxi bed drop, the aquarium survives as a shared
stop, Dates reads 3 days / 1,158 mi instead of one 1,091-mile day, Next stops
showing gulf-only stops, switching back re-ticks the gulf stops and drops
Caddo Lake, other legs keep their ticks, no console errors.

Deliberately NOT done, twice offered and twice declined: a bulk "tick every
stop on this road" button. `adoptRoad` makes it unnecessary.

**Session 83b** — The Dallas run had no destination. 1.68.1.

Kevin: *"I changed routes in the classic view, but in the next it shows the
old route. Same with dates."*

Two separate things, one of them a real bug.

**The bug:** `house-houston` carried only `leg2-plan` and `leg3-plan`, so the
new road ended in Houston with nowhere to arrive. Wiring `leg2-dallas` onto
every stop that carried `leg2-inland` missed it, because the house was never
an inland stop. Added. 24 stops now. It keeps `tags: ["address"]` and no
`kind`, exactly as it reads on `leg2-plan` — it is the end of the road, not a
bed.

**The rest is not a bug, and it will bite again.** `store.chosen` is a flat
list of stop ids; the road only decides which of them are *reachable*. Next
and Dates show chosen stops only, so switching road silently drops every
ticked stop the new road does not carry. Measured on the real data: of the
gulf plan's 12 ticked stops, **5 survive** on `leg2-dallas` (aquarium, Falls
Park, Tanger, Buford Highway, bed-atlanta) and **7 vanish**; meanwhile **18 of
the new road's own stops are not ticked**. The five survivors are all in the
Carolinas and Atlanta, which is why Next and Dates look like the old trip, and
with nothing ticked past Atlanta the day-splitter rolled the remaining 1,091
miles into one 20-hour day.

There is **no bulk pick** control anywhere, so recovering means ticking the new
road's stops by hand on the Route tab. Offered Kevin a "tick every stop on this
road" button; not built unless he asks.

**Also noted, not changed:** `house-houston` carries a street address in a
public repo and has for many sessions. It is the destination rather than the
empty house, so not the case the hard constraint was written against, but
whether it stays is Kevin's call.

**Session 83** — Leg 2 gains a Dallas road. 1.68.0.

Kevin: *"this is a new option for Leg 2 that I can select."* The trip now has
to call at Dallas on the way to Houston, and no leg 2 road went anywhere near
it — the Gulf road is 400 miles south, and the inland run deliberately turns
south at Marshall to skip the Dallas detour.

Added `leg2-dallas`, "The Dallas run", to `data/route.json`: the inland run's
waypoints as far as Marshall, then Longview, Dallas, Corsicana, Centerville,
Huntsville, Houston. The I-45 waypoints carry the same atlas `miles` overrides
leg 3 already uses for that tarmac (55 / 72 / 48 / 70), so Dallas–Houston
measures 245 miles on both legs rather than two different numbers off the same
road. Marshall→Longview is 25, Longview→Dallas 130.

**1,341 mi, 21h 32m, 23 stops**, against 1,127 for the Gulf road and 1,161 for
the inland run. Every inland stop carries over: inland's only unshared tarmac
after Marshall is the US-59 run to Houston, and no stop sits on it. Two that
were leg 3's alone now also sit on a leg 2 road — `la-chavala` in Dallas and
`sam-houston-statue` in Huntsville.

**Classic only, and that is deliberate.** `skin.js`: the New look shows "only
the three confirmed plans. No road pickers, no alternatives." So the option
shows in Classic's `.ways` picker and nowhere else. `CONFIRMED.leg2` was left
on `leg2-plan` — repointing it would swap the New look's entire leg 2 stop
set, which is Kevin's call to make, not a side effect of adding a road.

Verified in headless Chromium on both looks, 17/17 passing: the picker offers
it, it reads selected, Route shows 1,341 mi, both I-45 stops appear, Caddo
Lake survives, all six tabs render, the choice survives a reload, and the New
look is untouched. No console errors.

The schedule, the two addresses the Dallas call is built around and the errand
itself are **not** in the repo and must not go in it — app storage only, per
the hard constraint.

**Session 82** — Legs fold too. 1.67.0.

Kevin, straight after the day folds: *"On top of that, I need a collapsible
leg."* Once a leg is behind you it should be out of the way, not scrolled
past.

**Tap a leg's header and its days go.** Folded, the header still carries the
leg name, its span, how many days and how many miles — enough to know what
is in there before you open it. Leg ids live in the SAME `milepost.calfold`
Set as the day folds, under a `leg:` prefix, so there is one store and one
save; a date key cannot collide with one.

**Classic needed a leg header before it could have one.** Its calendar is a
flat run of dates with a month rule and a per-day `ctag` — nothing said where
a leg began. A `.cleg` button is now emitted at each leg's first day, folded
or not, which is both the fold control and the thing that was missing.

**Two things the flat list made fiddly, both handled:**
- **Stranded month labels.** The month rule was printed for every date before
  anything under it was known. Folding January's only leg left "JANUARY 2027"
  over nothing. The label is now held in `pending` and flushed by the first
  row that actually shows.
- **Blank squares inside a folded leg.** A date in the leg's span with no day
  on it used to render a bare date number under the folded header. Those are
  skipped while the leg is shut. Parked days BETWEEN legs stay — they are one
  line each and they say where you are.

**The New look already had leg sections**, so the control went into the
existing head beside "Change". That button sits inside a `<summary>`, so
`app.js` calls `preventDefault()` on it: without that, one tap would fold the
leg AND open the departure editor underneath. There is a test for exactly
that.

**Scrolling:** with all three legs folded the Classic calendar is 874 px and
New is 708 px, against 12,820 and 7,967 open. The whole trip on one screen.

**Verified in the running app**, both looks: three controls, folding hides
that leg's days, the header survives to reopen it, the fold outlives a
reload, unfolding restores exactly the days that were there, all three
folded leaves none, no stranded month label in Classic, and the New fold
leaves the departure editor shut. Seventeen checks, no console errors.

**Session 81** — Days on Dates fold. 1.66.0.

Kevin, on the road: *"Under dates, I want to be able to collapse days. This
way I don't have to keep scrolling so far."* Twenty days of arrive-and-leave
rows is 12,800 px of Classic calendar on a 390-pt phone.

**Tap a day's head to fold it.** The whole head is the hit target — this is
used in a moving car, so the +/− is a sign and the button is everything
around it. A folded day keeps the date, the leg and day number, where it runs
from and to, the hour out and in, the miles, the driving and stopped time,
and a count of its stops. Only the timetable, the who-drives line and the
weather band go away.

**Warnings are NOT foldable, deliberately.** The National Weather Service
line and the winter watch sit between the head and the foldable block, so a
collapsed day still shows "Flagstaff 02:34, in the dark and before the
plows". A fold that could hide a storm warning would be a trap.

**One state, both looks, remembered.** `folded` in `ui.js` is a Set of date
strings in localStorage under `milepost.calfold`, with `isFolded`,
`toggleFold`, `setAllFolds` and `foldableDays`. Per phone like the skin, the
gym overlay and the leg, so it never syncs — which day Ada has open is her
business. Keyed by DATE rather than by day number, so a replan that
renumbers the days does not scramble which ones are shut. A "Collapse every
day / Open every day" button sits under the calendar summary in both looks.

**Scrolling, which is the whole point:** all folded, Classic goes from
12,820 px to 2,543 px (80% less) and New from 7,967 px to 2,731 px (66%).
Folding a single day holds `scrollTop`, because collapsing only shrinks the
page BELOW the head you tapped, so that head stays under your thumb;
collapse-all returns to the top, where the only meaningful position is.

**Verified in the running app**, both looks, with placeholder departures set
in device state (never in this repo): headers tap, one day folds, the fold
survives a reload, collapse-all and open-all both work and the button
relabels itself, and a folded day still names its run and its warnings.
Eighteen checks, no console errors.

**Session 80** — The leg is HIS pick, not the GPS's. 1.65.0.

Kevin, from North Carolina at Christmas: *"I don't know why it is set so that
it is based off my location. It should be in the order of what I select."*

**He is right, and the old comment did not cover his case.** `whereNow()`
chose the leg by projecting onto all three roads and taking the closest, and
the header comment defends that against a DATE-based guess ("one snow day at
Flagstaff and every date after it is wrong"). Manual selection is a third
option that argument says nothing about. What it cost him: leg 1 ENDS on the
coordinate `leg2-plan` starts from, so parked at the Mooresville pickup the
two roads differ by a tenth of a mile, the tie-break fell to trip order, and
Next sat on leg 1 with no way to say otherwise — session 79's own tie-break
working exactly as written and still giving the wrong answer, because the
question was wrong.

**The split that fixes it: which leg is a CHOICE, where on it is a
measurement.** `whereNow(legIx)` now takes the selected leg and projects the
position onto that road alone, so GPS still answers "how far along, how far
to go, what is next" and no longer answers "which leg". The leg selector
renders on Next in both looks (the ROAD picker deliberately does not — that
is a planning choice, not a driving one), and `legIx` persists in
localStorage under `milepost.leg`, per phone like the skin and the gym
overlay, so it never syncs and Ada can read her own leg. It used to reset to
leg 1 on every app start.

**`whereAmI()` keeps its job and loses its authority.** It still walks all
three roads with session 79's tie-break, and still answers the Trip tab's
"where are we" line, which is a whole-trip question. It now also feeds
`legSuggestion(legIx)`: where the GPS is clearly on another leg — not a tie,
and inside 60 miles of that road — Next offers a one-tap switch. Offered,
never taken.

**Verified in the running app**, both looks, with a faked GPS: the selector
is on Next; picking Houston at the Mooresville coordinate shows leg 2 and the
GPS does not pull it back; the pick survives a reload; the Route tab agrees;
and a GPS in Georgia with leg 1 open leaves leg 1 on screen and offers the
switch. Twelve checks, no console errors. The leg 2 screen reads 1,127 miles
to go with Falls Park 133 ahead, which is `leg2-plan`.

**Found, NOT fixed, and it predates this session:** `node
tools/bundle-artifact.mjs` has been failing its own module audit since the
New look landed. `skin.js`, `ui-new.js`, `drivers.js` and `alerts.js` are in
neither `MODULES` nor `DESK_ONLY`, so the audit refuses to build —
sessions 75, 77 and 78 added them and never registered them. Confirmed
against HEAD before this session's edits. **The live app is unaffected**
(`index.html` loads the real modules; only the publish-an-artifact path is
dead), but PLAN.md's "to show someone the app, run tools/bundle-artifact.mjs"
does not currently work. Fixing it means slotting four names into `MODULES`
in dependency order, which is the exact trap session 48 documented, so it
wants its own pass.

**Session 79** — Next said leg 3 while the phone was in the middle of leg 1. 1.64.1.

Kevin, from the road. The cause is the shape of the trip, not the data:
`whereAmI()` projected the GPS point onto each selected route and took the
closest, and legs 1 and 3 drive the same tarmac from Tehachapi to Amarillo —
out and back. Standing anywhere on that ground both roads are underfoot, and
waypoint density decides by yards: measured against the real route data, near
Barstow and near Holbrook the leg 3 polyline sits about 70 yards nearer and
wins. The Trip tab's "Where are we" line had its own copy of the same loop
and the same fault.

**The fix: a tie-break, still asking the road and never the calendar.** Where
more than one leg projects within 5 miles of the best, the direction of
travel decides — `watchPosition`'s heading, now kept in `ui.js`
(`setHeading`), compared with the road's own compass bearing at the projected
segment (`bearing()` is new in `route.js`). The shared ground is driven
opposite ways, so the two candidates sit near 0° and 180° apart and the call
is clean; a heading within 90° of neither says nothing and falls through.
With no heading — parked, or a fix without one — trip order decides: the
first tied leg that still has chosen stops not marked seen is the one being
driven. `whereAreWe()` now calls `whereAmI()` instead of keeping its copy, so
Next, both looks' headers and the Trip tab give one answer.

**Verified.** Headless, against the real data: sampling ten points along
every segment of `leg1-plan` with an eastbound heading reads leg 1 at 330 of
330, and the same ground along `leg3-plan` westbound reads leg 3 at 340 of
340. In the running app, under a faked GPS on shared I-40 at Holbrook:
Classic and New both name leg 1 heading east, leg 3 heading west, and leg 1
parked with no heading. **Known limit:** parked on shared tarmac during the
drive home, with leg 1 stops still unmarked, it reads leg 1 until the car
moves; the first fix in motion corrects it.

**Session 78** — Gyms on Route and Dates, adding no time. 1.64.0.

Kevin asked to fold the GYM overlay "into the rest of the routes too, but they
dont affect times", and confirmed he meant the Route and Dates tabs. `ui.js`
`placeGyms()` projects each club of the leg onto the road (skipped past 25
miles: the Las Vegas club on the road home), picks its day, and reads a
passing time off the plan's clock without adding anything. `timetable()` slots
`kind: 'gym'` lines in by road mile and always ahead of the bed; `ttOpen` and
`ttClose` let both looks draw them as buttons that open the gym card. The
Classic Route list flushes gym lines between stops by mile (`flushGyms`); the
New Route card merges `dayGyms(d)` into the day's stops. Gym lines show only
under the All filter.

Three placement bugs found and fixed on the way, against Kevin's synced trip
run through the real builder: Conway is 20 miles off the straight Fort Smith
to Little Rock chord (hence the 25-mile cutoff, and the "miles off" figure is
not shown anywhere); Mobile landed before Bellingrath because the line puts
that detour a little further along (a sight within 10 road-miles past a club
now leads it); and times were an hour out on both sides of a zone line, from
counting only forward and from `tzAtMile()` naming a segment by its far end.
Final times match the plan Kevin and Claude worked out by hand: Flagstaff
~18:21, Conway ~16:57, Knoxville ~21:10, Mobile ~20:49, Amarillo ~14:35,
Las Vegas ~20:49. Tested in the local preview with the synced trip loaded
into a phone-less copy (no trip code, so nothing synced): both looks, all
three legs, switch on and off, cards open, no console errors.

**Session 77** — A GYM overlay on the map. 1.63.0.

Kevin asked for Planet Fitness clubs along the route, picked the ones he
wants, then asked for them in the app "as a toggle", which he clarified as
**an overlay**. So they are not stops: `data/gyms.json` holds the six clubs
(three on leg 1, one on leg 2, two on leg 3) with address, coordinates and
hours read from planetfitness.com club pages. `ui.js` has `hasGyms`,
`gymLayerOn`, `setGymLayer` and `gymSheet()`, mirroring the SKY overlay;
`map.js` `paint()` draws `opts.gyms` as diamonds after the labels so a name
never swallows the tap; `app.js` handles `[data-gymlayer]` (repaint only, like
SKY) and `[data-gym]` (opens the card, sheet kind `gym`). Both looks have the
button. The diamond is ink, never the signal colour, because signal means
"in your plan".

How he chose them, for whoever extends it: each gym comes after that day's
last sight, never in the morning (Amarillo on leg 3 is his own exception),
and arriving late at the rest stop is fine. He skipped a leg 1 Sunday gym
rather than break that rule. Two clubs near the route are pre-sale only and
not open yet (Amarillo East, Lafayette Pinhook), so check a club's status
before adding one. Tested in the local preview, both looks, all three legs,
on and off, card opens, no console errors.

**Session 75, later** — Three addresses added to the plans. 1.61.1.

Kevin asked for the Mooresville pickup (174 Hathaway Ln), the Statesville
Airbnb (1316 Forest Park Dr) and the Houston house (5401 Chimney Rock Rd,
Apt 180) to be in Milepost. Asked whether they should stay out of the public
repo, he said: "Who said those are private addresses?" So they are in
`data/stops.json` **by his decision**; do not strip them. Each is tagged
`address`, with no detour and no dwell, so it shows on Route, Map and the Dates
timetable without moving the schedule. Phones pick them up on their own: a
plan route that was already seeded still runs new ids through
`suggestStops`, which takes every stop on a plan. The same three are saved in
Kevin's Google Maps list "Milepost trip" (48 places), with an offline-maps
checklist as a private artifact.

**Session 76** — New Jersey is off, and leg 2 is the trip that was already planned. 1.62.0.

Kevin: *"We are no longer going to New Jersey. It is now the trip from North
Carolina to Houston. There is already a trip planned for that. That needs to
reflect everywhere on the app."*

**Deleted.** `leg2-newjersey-plan` and its 40 waypoints from `route.json`. The
ten stops that sat on no other road — Independence Hall, the Tick Tock Diner,
Reading Terminal, Whataburger at Mobile, Café du Monde, Cook Out at Durham,
Biscuitville at Greensboro, and the three beds at Paterson, Greensboro and
Mobile — and their seven `hours.json` entries. Session 72's four winter points,
Fredericksburg, Baltimore, Philadelphia and Newark, which no surviving road
reaches, and the `dot` links for VA, MD, DE, PA and NJ. **SC stayed**: the Gulf
road runs through Spartanburg and Greenville. Six shared stops lost only the one
road from their `routes` list. 114 stops, twelve roads, all building.

**Leg 2 is now unambiguous:** the Gulf Coast, the inland run, and `leg2-plan`
"Christmas to New Year" — 1,127 miles, four days, 12 stops including three beds.
`skin.js` `CONFIRMED` names it, so the New look shows it; it was still pointing
at the branch, which would have left the New look with an empty leg 2.

**"Everywhere on the app" is mostly the two fallbacks, not the data.** Deleting
a road he was standing on is a data migration, and his phones hold that state:

- **A stored road that no longer exists fell back to the leg's DEFAULT road.**
  That is right for a road and wrong for a plan: leg 2's default is `leg2-gulf`,
  the whole 20-stop pool, so a phone that was on the branch would have been
  handed a shopping list in place of the itinerary it had. `legChoice` in
  `ui.js` now falls back to the leg's single remaining `*-plan` when what was
  stored was itself a plan, and `fillRoads` in `desk.js` does the same for the
  planner's road picker. Both are no-ops where the leg has two plans.
- **The leg 2 departure was keyed by ROUTE and would have vanished.** A leg with
  two plans keys its departure by route id and a leg with one keys it by leg id
  (session 67) — so the phones wrote `departures['leg2-plan']`, and with the
  branch gone the app would have looked under `departures['leg2']`, found
  nothing, and taken leg 2 off the calendar entirely. `#migrateDepartures` now
  adopts a `*-plan` entry into its leg. Adopted only, never overwritten, and
  only from the plain `*-plan` key, so a future branch's own departure still
  wins. **The migrations also run in `applyRemote` now**, because the other
  phone pushes a document of whatever vintage it last wrote and the constructor
  is long past by then.

**One judgment call, flagged to Kevin.** `house-houston` was added in session
75's follow-up to "the plans they sit on", and the plan it sat on for leg 2 was
the branch — so deleting the branch left the leg that ENDS in Houston with no
Houston address, while its own `why` says "end of leg 2 and start of the drive
home". It is on `leg2-plan` now. Zero detour and zero dwell, verified: every
arrive and leave on the leg is unchanged and the house lands at the arrival
mile. `pickup-mooresville` and `airbnb-statesville` were NOT added. The pickup
was for delivering Ada's mother to the new house, which is the drive that is
off; the Airbnb is arguably leg 2's doorstep and is Kevin's call, not mine.

**`tools/sheet.mjs` is carried over** from the branch of local work this session
started on (see below). It prints the whole trip as a dated sheet from the real
builder, with departures as command-line arguments and never as file contents.

**Two trees had diverged.** This session began on a machine whose tree was five
commits behind and carried its own uncommitted weather work — a parallel, less
complete version of sessions 73 and 74, with no `data/elnino.json`. The push was
rejected, which is how it was caught. That work is parked on the local branch
`nj-removal-stale` and was NOT merged: sessions 73–75 supersede it. **Nothing
was force-pushed.** If anything is missing from it later, it is on that branch.

**Verified in the running app**, on a seeded phone that was on the branch with
its departure under the route key: both looks open on "Christmas to New Year"
with the departure intact and leg 2 on the calendar at four days, and no tab or
the planner carries any trace of New Jersey in its text or its markup. Twelve
roads build with no shut doors; `hours.json` has no orphans and no stop names a
road that is gone.

**Session 75** — A New look, Dates as a timetable, who drives, storm
warnings. 1.61.0.

Kevin found the app "a bit ugly" and asked for a switch to a new UI he can
flip back from. First pass restyled Classic; his verdict: "That still looks
the same," so New got its own layouts (`ui-new.js`), same tabs, only the three
confirmed plans. Then, asked what the app is missing: Google Maps runs
alongside, so Milepost should say when he is SUPPOSED to be somewhere; yes to
weather-service warnings; yes to a driver plan, with a co-driver who should
stay off night, rain, snow, passes and cities. Not wanted: re-routing (Google
does it), an emergency card ("nothing to do with the app"). Offline already
existed. Last, Dates had to make arrive and leave times plain.

**Bug found and fixed on the way:** `<html data-skin>` matched
`closest('[data-skin]')`, so for a while every tap below that branch in the
click handler set the skin instead. The switch buttons use `data-skinpick`.
Any new data-attribute must not collide with one on `<html>`.

**Session 74** — The Weather tab becomes a map of snow and rain, with
severity. 1.60.0.

Kevin, on the session-73 list: "nothing like I asked for. I wanted an
interactive map." Then, on a first map with a coloured dot per place: "I
imagined a color coded zone for snow and rain. Dots don't do much." Then: "Is
there a way to see the severity of it?" His picks: both a day view and a
whole-trip view, markers stay for stops, snow and rain only, severity as
stepped bands with amounts on the cards.

**How it works.**
- `js/weather.js` keeps a second cache, `milepost.wxg`: a 1-degree grid of
  points within 110 miles of the dated roads (`ui.js` `wxGrid`), rain and snow
  only. Forecast: daily amounts and probability, 16 days, every 3 hours.
  Seasonal: per day, the share of the 51 runs that are wet, snowy, heavy
  (0.5"), 4"+ snow and 1"+ rain; once a day. Measured: about 2 KB per 25
  points for the forecast, about 185 KB per 25 for the seasonal, roughly
  240 points on this trip.
- `severity()` turns either tier into a number 0-3 for snow and for rain, and
  `stepOf()` cuts it into light / moderate / heavy. Forecast: snow to 1", to
  4", past 4"; rain to 1/4", to 1", past 1" (held at light under 30%
  probability). Seasonal: light where snow or rain shows in a fair share of
  runs, moderate where a heavy day (4" snow or 1" rain) is in 10% of runs,
  heavy at 30%. The stop seasonal summary gained the same two shares, so the
  cards and the map use one scale; old cache entries are refetched.
- `ui.js` `zoneLayer` paints one raster (10 px a degree, Gaussian blend of
  the grid, then cut into flat steps) laid under the roads like the dark-sky
  layer, plus a mask of where the shading is seasonal. `map.js`
  `paintWeather` cuts land-coloured stripes through that part.
- The "All" view gives each grid point the date the trip passes it
  (`wxLinks`, via `project()`); where two legs pass the same ground it shows
  the worse.
- The Weather tab shares the Map tab's stage, but keeps its own pan and zoom.
  Taps on the map are redispatched with `elementFromPoint` because pointer
  capture sends every click to `#mapbox`; a drag of more than 6 px is not a
  tap.

**Session 73** — Weather: the trip, the day, the place, and El Niño. 1.59.0.

Kevin's ask: a weather tracker, because a very strong El Niño is running and
it aims the storm track at the southern route. "See the trip and see what the
weather will look like at each spot on the date I will be there," and
"updateable means the weather updates as things change with weather
forecasting." Another Claude session designed it with him and started building
on a different computer; none of that work was pushed, so this session built
the agreed design from scratch.

**Why it lives in Milepost and not an artifact or a second app:** only the
phones know the dates (per-leg departures, never in the repo), and only
`build()` knows which date you are at each place. Anything separate would
need the dates typed in again.

**Three tiers, and the screen always says which one it is showing.**
`js/weather.js` `picture(key, ll, date)` picks the best:
- *forecast* (Open-Meteo, inside 16 days): the day itself. Stale after 3 hours.
- *seasonal* (ECMWF SEAS5 via Open-Meteo's seasonal API, ~92 days): 51 runs
  summarised per day as the 10th/50th/90th percentile of high and low and the
  share of runs wet, snowy and heavy. Shown as a spread, read as a tilt. Stale
  after a day.
- *climate*: no live data, so the El Niño composite. Only seen offline with an
  empty cache, or for a date beyond the seasonal run.

**Under every place, the El Niño line:** the five winters since 1950 whose El
Niño peaked at ONI +2.0 or more (1972-73, 1982-83, 1997-98, 2015-16,
2023-24) against the 1991-2020 normal, for the 15 days around that date.
`tools/elnino.mjs` builds it from Open-Meteo's archive: 139 named points (every
stop, winter point and route end) grouped onto a 0.2° grid as 85 places, one
batched request per winter, 33 winters, about 4,000 of the archive's 10,000
free daily units, paced off the rate-limit headers, cached in `.cache/elnino/`
(gitignored). Re-run it when a stop is added or moved. It holds climate stats
for public places and no trip dates. What it shows: Arizona and New Mexico
colder and a little snowier in those winters, the Gulf wetter with more heavy
rain, the Southeast and the East Coast milder.

**Cold nights run colder than shown, and the screen says so.** The archive and
the seasonal model both work on grid cells miles wide and miss how cold a
clear desert night gets: Gallup's station normal low is about 13°F, the
model's 21°F. The El Niño difference is still sound because the same bias sits
on both sides of it.

**Where it shows:**
- A sixth tab, Weather, for the whole trip by day: the CPC status at the top
  from `data/enso.json`, when it was last checked and a Refresh button, then
  every place in clock order with its tier, numbers and El Niño line. A bed is
  asked about on its WAKE date, because the overnight low is the morning's,
  and shows the low only. A pass carries the crossing verdict from `build()`.
  Orange only for what changes a plan: snow or heavy rain in 1 in 4 runs or
  more, a night at 15°F or below, a forecast of snow, freezing rain, an inch of
  rain or 45 mph gusts.
- A band on every Dates day: the day's highs, the night's low at the bed, and
  the worst snow or heavy-rain signal. Tapping it opens Weather.
- The place sheet's temperature line uses the same `picture()`, so the
  screens cannot disagree.

**How it updates.** `refresh()` fetches only what is stale, batching up to 25
places per request (Open-Meteo bills one unit per place against 600 a minute),
and keeps compact per-day summaries in localStorage under `milepost.wx2`, about
90 KB for the whole trip. It runs on boot, on opening the tab, when the phone
comes back to the app, when signal returns, 1.5 s after any plan change, and
on Refresh. Requests carry only public stop coordinates; no trip dates leave
the phone.

**Builder changes, additive only:** rows carry `date` (the local calendar day,
so an arrival at 01:25 is the next day's weather), beds and nights carry
`wakeDate`, crossings carry `id`, `ll`, `date` and `abs`, and the result has
`endsDate`. The Weather tab places a pass on the day whose clock it falls in,
not by mile: Amarillo crossed at 07:35 after a night belongs to that morning.
All thirteen roads rebuild identically.

**Tab bar:** six tabs. Letter-spacing went from .12em to .06em so WEATHER fits
at 375 points; checked, no label overflows.

**`data/enso.json` needs a person once a month.** CPC's next discussion is due
on the second Thursday of each month. Copy the issue date, status, synopsis
and next date in, bump the version and cache name, push. When `next` has
passed by three days the tab says the status is the older one.

**Verified:** every route rebuilt before and after; live API runs for leg 1 in
node (28 places in about 3 s, a second refresh fetches nothing); the forecast
tier with a departure three days out; the offline fallback to the shipped
table, including a custom stop borrowing the nearest place; all 1,020 El Niño
rows sanity-checked; in the running app at phone width, the Weather tab, the
Dates bands, the place sheet and the tab bar. Not checked on a real phone.

**Session 72** — Winter watch covers the Virginia–New Jersey corridor, both ways. 1.58.0.

An outside review of the plan (a spreadsheet another Claude built from the
export) found that the New Jersey road, about 1,300 miles of I-85 and I-95 up
and back, was flagged for nothing but Atlanta. The model was fine. The data had
no winter point between Asheville and Paterson.

**Four points added to `winter.json`:** Fredericksburg (I-95, where a January
2022 snowstorm stopped the interstate for a day), Baltimore, Philadelphia
(standing for Wilmington to Trenton), and Newark (the Turnpike, and the side
streets to the house). Each is named after a waypoint on `leg2-newjersey-plan`,
and those four waypoints now carry `risk` and `note` so the Trip sheet's winter
list shows them. **`plowedBy` is a judgment call on all four** — 09:00 for
Fredericksburg, 08:00 for the rest — on the same footing as the older points.
Replace them if anyone finds better.

**Road-conditions links added for SC, VA, MD, DE, PA and NJ.** None of the six
were in `dot`, so the Trip sheet listed nothing for the whole branch, and SC
was missing for every leg 2 road. Each URL was checked live; Virginia's 511 has
moved to 511.vdot.virginia.gov.

**The bug the data exposed: a winter point was crossed at most once.**
`project()` returns the single nearest spot on the road. That is right for
ordering a stop and wrong for "when do I drive past this", because an
out-and-back road meets the same point twice. With the data alone, the
northbound passes were flagged and the morning south from Paterson, past all
four, was not. New `passes()` in route.js walks the road and keeps each
separate dip in distance, needing a 5-mile gap between dips so a road that
wiggles near a town does not report it three times. Crossings use it; stops
still use `project()`.

**What the New Jersey plan now shows:** northbound, all four in the dark, with
Newark also ahead of the plows. Southbound, Newark lands fifteen minutes ahead
of its 08:00 `plowedBy`; Philadelphia, Baltimore and Fredericksburg are in
daylight.

**Unpinned nights will now wait for the corridor's plows.** The bed rule holds
an unpinned night up to six hours so the next crossing lands after `plowedBy`.
Every bed on the New Jersey road is pinned by `leaveBy`, so nothing moved, but
a bed added there without `leaveBy` or `sleepBy` will be held for Newark or
Fredericksburg.

**Verified before committing:** all thirteen roads rebuilt before and after.
Twelve are identical. On the New Jersey road the only changes are the eight new
crossings, their warnings, and the Paterson morning naming Newark as its risk
point; no wake time or arrival moved. In the running app, Dates lists both
passes of all four in road order, and the Trip sheet shows the four notes and
six links. The service worker will not register inside the desktop app's
preview pane; that is the pane, not this change, and sw.js serves and parses.

**Session 71** — Leg 2.2, rebuilt from scratch and actually verified. 1.57.0.

Scrapped in session 70 and rebuilt here against the itinerary agreed in chat,
then run through `build()` before a word was said about it. **13 stops, 2,398
miles, three days from Paterson.**



**What changed from the first attempt, and why.**

**Bellingrath is out and should stay out.** 1,247 miles in with a hard
17:00–21:00 gate, it pins night 2 and forces either a sixteen-hour day or no
lunch. It is the one stop that cannot coexist with Philadelphia in three days.

**Sheetz is out.** It was chosen as the Virginia lunch; lunch is Reading
Terminal now, and day 1 is 541 miles, inside one tank. Day 2 at 692 needs a
fill and that is noted rather than placed.

**Cook Out moved to Durham**, which is where the clock puts you at dinner.
**Biscuitville is at Greensboro** — the chain is headquartered there, so unlike
the earlier Greenville guess it is a certainty, and its 2pm close makes
breakfast the only slot it fits.

**A Clifton waypoint was added** so the diner stops snapping to Newark eleven
miles on, and **`visitAfter` forces Independence Hall ahead of Reading Terminal**:
both pin to the same Philadelphia junction, and left to itself the builder put
the market first and the Hall at 11:01, past the ticket-free window.

**The 06:30 departure is load-bearing.** At 07:00 the Hall lands 10:21, nine
minutes before the open house shuts. 06:30 gives 09:51 and nearly forty minutes
of margin.

**Verified before pushing:** every door checked against `hours.json` — no shut
doors, no stop without an entry; legs 1 and 3 byte-identical; all thirteen
roads build.
**Session 70** — Leg 2.2 is scrapped. 1.56.0.

Kevin: *"Scrap the entire route you made."* It is gone — the
`leg2-newjersey-plan` route and its 39 waypoints, all 18 stops created for it,
their `hours.json` entries, and every reference added to Falls Park, Ponce City
Market and the French Quarter. Leg 2 is back to the Gulf Coast, the inland run
and Christmas to New Year. The library is back to 111 stops. All twelve roads
build.

**Why, honestly.** The road and the clock were sound; the planning on top of
them was not. I moved the nights from Duncan and Biloxi to Greensboro and
Mobile and carried every meal across unchanged, so Cook Out ended up at 08:25
against a 10:30 opening and Whataburger became breakfast. Asked directly
whether moving the beds would disturb the eateries, I said no without checking.
It did. Compounding that, I spent three rounds reasoning on a three-hour
timezone error of my own making and invented a metro-penalty theory rather than
checking `tzFor`.

**Kept, because they are repairs to the app rather than to the route:** the
northeastern timezones, `leaveBy` nights, the Dates branch toggle with per-route
departures, and the per-leg `short` label. All four are independent of leg 2.2 and
all four are tested.

**If this leg is rebuilt**, the lessons are in sessions 67 and 68: take every
number from `build()` and `driveMinutes` before saying it out loud, put every new
stop in `hours.json` or the planner cannot check its doors, and re-slot the meals
whenever a bed moves instead of assuming slots are fixed.
**Session 69** — The meals did not follow the beds. 1.55.0.

Moving the nights to Greensboro and Mobile moved every eatery out of the slot
it was chosen for, and I told Kevin it had not. It had. **Cook Out was a 21:00
Charlotte dinner and landed at 08:25 against a 10:30 opening. Whataburger was
the Mobile dinner and landed at 07:08 the next morning.**

**Nothing flagged it because eight of the eleven stops added for this leg were
never in `hours.json`.** The app had no opening times for them, so it could not
check what it was scheduling. All nine are in now, `cafe-beignet` included.
**Any stop added to this app without an `hours.json` entry is unchecked, and the
planner will cheerfully book a shut door.**

**Fixed:** `bed-mobile` moved five miles west so Whataburger falls before the night
rather than after it — dinner at 21:15, bed at 21:51. Cook Out is off the route:
at Charlotte it is shut, and at Greensboro the retraced corridor puts it either
on the run north or after the night, neither of which is a dinner. Kevin will
sort day 1’s dinner himself on the 3h29 run down from Virginia.

**A presentation lesson too.** A summary that lists only the stops makes a
3h29 drive invisible and reads as though the day ends at a fuel stop. Days end
at their arrival; show the final leg.
**Session 68** — New Jersey and Pennsylvania were in Pacific time. 1.54.0.

**`TZ_STATE` had no NJ, PA, DE or MD, and `tzFor` fell through to -8 without a
word.** Leg 2.2 put the first stops this trip has ever had above Virginia, so
Paterson, Clifton and Philadelphia were all computed three hours behind. The
waypoints were fine — they carry an explicit `tz` — which is why only the stops
were wrong and why it looked like a plausible schedule instead of an error.

**What it cost.** Day 1 appeared to run 06:00–23:05 and the Philadelphia-to-
Virginia stretch appeared to take 7h59 for 248 miles, about 31 mph. I invented
a metro-penalty theory to explain it rather than checking the timezone. Kevin
caught it from the arithmetic: he predicted Sheetz at about 16:20, and the fixed
clock says 16:19. **Day 1 actually runs 06:00–20:05 and the real drive is 4h42.**

**The fallback now warns.** A state missing from `TZ_STATE` logs rather than
silently becoming home time, because a three-hour error that still looks like a
schedule is the worst kind.

**The bed decision survives the correction**, checked rather than assumed:
Greensboro and Mobile give 14h05 and 15h41 with 10h55 and 8h19 of sleep.
Putting Bellingrath back needs nights at Charlotte and Gulfport, which makes
both days 16h+ and still has the visit running an hour past the 21:00 gate.
**Session 67** — A night you LEAVE at an hour, not one you stay in for hours. 1.52.0.

Kevin: *"you cant just say stay there for this many hours. What if I get to a
rest stop early."* He is right, and it is a fault in the model rather than in
the numbers. A night stored as MINUTES ASLEEP anchors to arrival, so reaching a
truck stop two hours early sends you back out two hours early, at five in the
morning. Leg 2.2 had him leaving Paterson at 01:15 and reaching Biloxi at 02:24.

**`leaveBy` is a local HH:MM, per road, resolved through `byRoad` exactly like
`sleepBy`.** Where it is set the night runs to that clock time whatever time you
arrived, and the sleep length is whatever is left. Both night sites in
`itinerary.js` honour it, and the plow hold now treats a pinned DEPARTURE as a pin
the same way it already treated a pinned duration — without that, Duncan woke at
09:01 instead of the 07:10 it was given. Entirely additive: no stop on legs 1, 2
or 3 carries `leaveBy`, so nothing there moves.

**What it exposed, and this is not fixed.** With the nights behaving, the app’s
own clock says leg 2.2 day 1 runs 07:00 to 04:29 — **21h29** — leaving 2h41 at
the wheel-stop. Narrowed to one eatery per slot it is still **20h35**. The cause
is bed placement: 1,747 miles from Paterson over three days wants ~582 a day and
day 1 carries 735, with Philadelphia in it. My own estimates had said 15h18,
because I assumed 67 mph where the app computes about 53 for that stretch once
metro penalties through Baltimore, the Beltway, Richmond and Charlotte are
charged. **The app was right and I was optimistic. Trust `driveMinutes`, not a
hand average.** Where the nights go is Kevin’s call and is still open.

**Session 66** — The branch is a route on leg 2, not a leg of its own. 1.51.0.

**Two faults, both found by Kevin opening the app.** The fourth leg rendered a
tab with no label, because `SHORT` in `ui.js` is a hardcoded three-element array
indexed by leg position. The tab row already preferred a per-leg `short`, so that
half was data; the custom-place leg picker had no such fallback and forced a
three-column grid, so it got both the label and a grid that drops to two-up
past three legs.

**The deeper fault was the model, and it was mine.** A fourth leg tab says you
drive four legs in sequence, and you do not — the New Jersey run REPLACES leg 2.
It is now `leg2-newjersey-plan`, sitting alongside the Gulf Coast
and the inland run, so the weather call is one tap in the switcher. Which is
what it actually is.

**The retrace needed handling.** Mooresville → Paterson → Houston drives the
I-95 and I-85 corridor twice, and `project()` takes the nearest point on the
road — so Philadelphia, Richmond and Clifton all landed on the run NORTH, which
has no stops on it at all. The southbound waypoints are therefore suffixed
*(returning)* and four stops carry `turnoffBy` pinning them to that pass.
Verified by running `buildRoute` headlessly rather than by eye: Paterson at mile
651, Tick Tock 668, Philadelphia 756, Richmond 1004, Charlotte 1298, the falls
1404, Atlanta 1554, Mobile 1890, the Quarter 2040. Correct order, and
`leg2-gulf` and `leg2-plan` still build at 1,127 miles with 20 and 11 stops.

**Collapsed to one route, same session.** It shipped as a road plus a plan,
following the pattern every other leg uses. But the pool/plan split earns its
place only where the pool is bigger than the plan — leg 2 has 20 stops on the
Gulf road against 11 in the plan — and here Kevin and I narrowed the list down
to 22 BEFORE anything was built, so both routes carried the identical 22. Two
switcher entries producing the same trip, and only one of them behaving: the
road version was subject to the 70-minute suggester and dropped Ponce,
Bellingrath and the Paterson night. It is now one route, `leg2-newjersey-plan`,
named *Up through New Jersey*. The id keeps the `-plan` suffix because that
suffix is what makes a route arrive whole; the name does not have to admit it.

**If a future leg is built this way — decided before it is built — give it one
route, not two.**

**`bed-paterson` is new** and exists because the day builder had nowhere to break
a 651-mile run north.

**A trap for the next session: data-only releases are invisible.** `sw.js` serves
code network-first and data cache-first, on the stated grounds that data rarely
changes. Session 65 changed nothing but data, so the version badge read 1.50.0
off the network while `data/route.json` still came from the old cache — new code,
old data, and the badge reporting only the half that had moved. The update
button fixes it. Kevin wants to keep updating manually, so the worker still
waits; just know a data-only release shows nothing until that button is pressed.

**Session 65** — Leg 2.2: Paterson to Houston, built from scratch with Kevin. 1.50.0.

**Why this leg exists.** Ada's mother moved. The Christmas plan may now end with
driving her to New Jersey, and if it does, leg 2 does not happen. Kevin was
explicit that nothing about legs 1, 2 or 3 changes and that 2.1 needs no route —
it is a straight shot and this app is for sightseeing.

**The road was chosen on winter, not scenery.** NOAA has an El Niño advisory in
effect with roughly 97% odds of persisting through the winter, and the CPC
outlook puts above-normal precipitation across the whole southern tier. That
inverts this file's standing assumption: **in a strong El Niño the low road is
the storm track**, and with above-normal temperatures the hazard is ice rather
than snow. Kevin's call was low elevation and plowed interstates regardless, and
the low road costs only about 100 miles against the I-81 mountain line, which
tops out near 2,400 feet. The one oddity — it passes back through Charlotte,
twenty minutes from where Christmas was — was accepted as a bail-out rather than
an embarrassment.

**The night moved to Duncan on purpose.** Sleeping seventeen miles short of
Greenville puts Falls Park ahead of you at sunrise with no doubling back, and
takes a hundred miles off the second day. `bed-duncan` is the TA at I-85 exit
63: 187 spaces, staffed around the clock. South Carolina posts its state rest
areas against overnight parking and Greenville has an ordinance against sleeping
on public property, so a staffed private lot is the only right answer there.
`bed-biloxi` carries over unchanged and is still the best bed on either trip.

**Food on this leg is filtered, and the filter is permanent.** No pork, no
seafood, nothing available in Modesto, and nothing cash-only. That removed
fourteen of forty-one candidates outright and emptied two whole slots: Gulf
Coast dinner and Cajun lunch are built almost entirely on pork and shellfish.
Mobile was rebuilt around beef and chicken. **Day 3's lunch is deliberately
unplaced** — Johnny's Po-Boys turned out to be closed on the relevant weekday
and the obvious replacement is cash-only, so the plan reserves 45 minutes
around Lafayette and names nothing. Do not quietly fill it.

**Doors verified:** Independence Hall runs an open house with no ticket before
10:30, which removes the holiday-week booking risk entirely as long as you
arrive at opening — that single fact pins the whole first morning. Reading
Terminal trades on Sundays. Ponce City Market opens at 10:00, not 11:00. Tick
Tock is 24/7/365. Café du Monde closes only on Christmas Day. **Not verified:**
Methodical Coffee and Cook Out's closing time, both with substitutes either
side, and Biscuitville's South Carolina coverage, which is flagged in its own
`winter` field — the chain is mainly North Carolina and Virginia.

**Checked before pushing:** both data files re-fetched and byte-compared against
HEAD before writing; every one of the 21 stops projects onto the road, worst
offset 16.7 miles which is Bellingrath's real detour; the new ground's
atlas-to-polyline ratio is 1.103 against the reused Gulf road's 1.104, so the
new waypoints are no sparser than session 61's measured work; legs 1, 2 and 3
byte-identical; and the whole diff scanned for travel dates, since this repo is
public.

**And then the nights were re-placed, because the plan did not fit.** With the
clock finally honest, leg 2.2 day 1 ran 20h35 and left 3h35 at the wheel-stop.
A search over every bed pairing against `build()` found the cause, and it was
not the eateries: **Bellingrath**. Its hard 17:00–21:00 gate pinned night 2 at
Biloxi, which forced night 2 to be reachable in a day, which forced night 1 out
to Duncan, which dumped 735 miles and Philadelphia onto one day. Every
arrangement with humane days reached Bellingrath at 10:07 in the morning.

**Bellingrath is off the route and the nights moved to Greensboro and Mobile.**
Day 1 is 06:00–23:05 with 7h55 after it; day 2 is 07:00–21:41 with 9h19. Kevin
kept the Tick Tock Diner and moved the Paterson departure to 06:00 to pay for
it, which puts Independence Hall at 10:00 — inside the free open house, where a
holiday-week ticket is not needed. The losing alternative at each meal slot came
off the route too, so the plan seeds one per slot.

**One thing unexplained, recorded rather than buried.** Between Independence
Hall and the Virginia fuel stop the clock advances 3h17 more than the row’s own
drive figure. Every other leg on the walk reconciles to the minute. The likely
answer is the metro penalties for Baltimore, the Capital Beltway and Richmond
being charged to the clock but not shown in `driveMin` — likely, not proven.
If a later session needs that stretch to the minute, start there.

**A toggle on Dates for whether the branch happens, and departures that belong
to the scenario.** Kevin: the switch is a DATES question as much as a route one,
because it changes which mornings you leave and when you arrive. Any leg
carrying more than one `*-plan` route now shows a two-way switch at the top of
the calendar; it emits the same attributes the Route tab’s switcher uses, so the
existing handler takes it and no new wiring exists to go stale.

**`depFor(legId, routeKey)`** is the other half. One departure per leg meant
flipping between the Gulf trip and the New Jersey run silently kept the wrong
hour — they leave Mooresville on different mornings. Where a leg has a choice of
plans the departure is keyed by route, falling back to the leg so nothing
already set is lost. Legs 1 and 3 have one plan each and are untouched.

**A correction worth keeping.** The `first` flag means *no California
equivalent*, not *not available in Modesto*. I had inflated it to about a third
of entries when the library's own rate is 18 in 111. Kevin caught it. Hold the
strict line.

**Session 64** — The Dates tab was showing a plan with holes in it. 1.49.0.

**First, a commit with no log entry:** `fb2e58d`, "Every day on Dates says when
you arrive", shipped as 1.48.0 from another session while this one was working
— `arriveAt` on every day, "out … · in …" in the header, and a real arrival row
closing each leg. It is good and it is kept; this session rebased onto it. The
law is one entry per session, so it is recorded here rather than lost.

Kevin opened Dates and found the trip starting at leg 2, then: *"I'm confused.
the dates tab is just supposed to give me that route, and tell me what time I
will arrive and depart each stop. spots, winter watches, and rest stops."* It
is, and it does. Four faults stood between it and that.

**1. A leg with no departure date was invisible AND unsettable.**
`renderCalendar` skips an undated leg, which is right — there is nowhere to put
it on a calendar. But the departure editors rendered only when NOTHING was
dated, so once the other legs had dates the undated one had no date input
anywhere in the app. It could not be seen and it could not be fixed. Now an
editor renders for each leg still unset, above the calendar; a fully dated
phone still gets none. `js/ui.js`.

**2. The winter watch named the wrong pass.** A day carried `d.risk` — the
winter point NEAREST TO WHERE YOU WOKE UP. So it named a pass on the morning
after you had already crossed it in the dark, never named Flagstaff on the day
you drive through Flagstaff, and showed nothing at all on a day whose only
crossing lay ahead of the wake position. `build()` has walked every crossing on
the road since cfb0388, with its mile, its clock time and its dark/early flags;
`realDays` now hands each crossing to the day whose miles contain it, and the
calendar line carries the time and the condition. Flags still inform and the
plan still decides — session 57's stance, unchanged. `js/ui.js`.

**3. A plan route could not fill itself in, so the plan shipped with holes.**
Two guards compounded. `suggestStops`' 70-minute rule was allowed to vote on
plan routes, and `seededIds` is keyed by STOP ID while a stop's cost depends on
the ROAD: Bearizona is 98 minutes on the roads it shares and 50 on the plan
road, where session 57 trimmed it to the loop via `dwellBy`. Judged once on a
shared road it failed the rule, went into `seededIds`, and could never be
reconsidered — so the two things session 57 recorded as non-negotiable,
Bearizona and Ada's three hours on Broadway, were quietly not in the trip. A
`*-plan` route is the trip, not a pool of candidates: it is never filtered, and
it is filled once per route id, recorded in the new `seededPlans`. After that
one pass an untick sticks exactly like anywhere else. `js/plan.js`, `js/app.js`,
`js/store.js`.

**4. Historic downtown Flagstaff is off the plan.** Kevin: *"We are just
driving through Flagstaff and trying to beat any storms."* Dropped from
`leg1-plan` in `data/stops.json`; it stays on the roads that are not the plan.

**The daylight arithmetic, which is Kevin's call and not the app's.** Taking
downtown Flagstaff out moved the Flagstaff crossing 87 minutes but not into
daylight, because Bearizona's 58 minutes sit in front of it: with Bearizona the
pass goes dark, without it the pass is crossed in daylight. Told him plainly,
including that an earlier 17:17 figure I had quoted predated Bearizona going
in. **He kept Bearizona.**

**Still latent, deliberately not fixed:** `renderCalendar` keys days by date in
a `Map`, one entry per date, so if two planner days ever land on one calendar
date the earlier one vanishes with all its stops. That is not hypothetical —
it was eating three days while the legs were on the pool roads. On the plan
routes no date repeats, so it is not biting; fixing it changes the calendar's
day model and wants Kevin's word first.

**On his device, not in this repo:** two legs were sitting on pool roads rather
than their plan routes, and leg 1 had no departure. Both corrected in the trip
doc, which is where that belongs.

**Session 63** — Next stops skipping the night, Days dies, Dates gets the whole clock. 1.40.0.

Three asks from Kevin, all screens.

**Next named the Snow Cap when the next thing on the road was the Barstow
night.** Both `fallbackSpot` and the Next list filtered lodging out, so beds
could never be Next — six hundred miles of Saturday hidden behind a screen
that skipped where you sleep. Beds are in both now; a bed's card reads
"tonight's bed" instead of detour arithmetic, and Been-there works on it.
Verified in the preview with the real plan state: Next is Barstow truck
stops, Then is Snow Cap → Bearizona → Grand Canyon.

**The Days tab is gone — his call, it was redundant with Dates.** Its two
real jobs moved rather than died: the per-leg "Leaves" departure editors
render at the top of the calendar now (the event wiring is delegated, so the
inputs work unchanged), and the per-stop detail went to the calendar days.
`renderDays` and its `bedRow` helper are deleted; the Route tab remains where
beds are ticked, and Next still offers add-a-bed.

**Dates carries the whole clock: arrive–leave and time-there on every stop,
down and up on every bed.** Rows read "10:56–11:41 · Delgadillo's Snow Cap ·
45 min there"; nights read "22:34 · sleep at Barstow truck stops · up 05:45".
The data was always in the rows — `departAt` has been computed since session
48 — the screen just never showed it. Verified against the shipped plans:
every time on the tab matches the harness output to the minute.

**Session 62** — Leg 3: Three nights home, and the trip is whole again. 1.39.0.

Kevin gave a Saturday departure after New Year's, a hard home-by deadline six
days later, and a wish for shorter. **The answer is four days — home Tuesday
evening, three days inside the deadline** — because leg 1 already took the
canyon country (Meteor Crater, Petrified Forest, the rim, Seligman) that
stretched the old five-day version of this leg. Every spare day is weather
armor: any storm hold anywhere costs a night, not the trip.

**The Vegas diversion wins again**: Hoover Dam finishing at dusk, three hours
on the Strip with the lights on, the South Point night with a real Vegas
morning, and Seven Magic Mountains on the way out — Ada's firsts, for
Oatman's burros and about an hour. Kevin confirmed the three-hour Strip
evening over a longer Vegas stay.

**`leg3-plan`, "Three nights home"**: 12 stops, 3 beds (Quanah, Gallup, South
Point — all already in data). The leg is everything the drive out was too
rushed for: Palo Duro to the canyon floor, the Blue Hole, **Earl's rescued as
a Monday breakfast at its 07:30 open** (leg 1's Sunday could never reach it),
Mr. D'z, La Chavala Linda in Dallas (meal plus the Nica import shop), the Sam
Houston statue as the first leg-stretch, Peggy Sue's, and the Basque table at
Bakersfield as the last supper at 16:41, which the route data always said was
its right place. `leg3-vegas` got the atlas treatment: real miles on all 34
segments, 1,978 true miles.

**Winter, honestly**: Flagstaff 11:06 and Tehachapi 15:54, both daylight
behind plows. Childress 08:41 under the standing brine rule (any overnight
moisture, nobody leaves Quanah before 10:00 — costs the Blue Hole, nothing
else). And the one Tehachapi-style call: **the Continental Divide crossed
~20:00 Sunday in the dark** — dry and calm go; any snow or wind advisory,
stop at the Albuquerque truck stops and cross behind the 08:00 plows, half a
day late with days to spare. That crossing point's own data says wind is its
danger, which is why the contingency names wind, not just snow.

**Two flags that are features, not bugs**: La Chavala will show a false
"opens 15:00" — that is its weekday window; weekends it opens at 10 and the
plan passes Saturday at 13:19 (the hours model carries one window per stop,
and bending shared data to one trip is how leg-50-class bugs start). Palo
Duro day passes sell out; reserving online is on Kevin's before-leaving list.

**Not taken, settled**: Tucumcari neon (done eastbound, better eastbound),
Old Town ABQ (farolitos end with Christmas — the pool's own call), all of
leg 1's canyon-country takes, Copper Breaks (dark-sky park without a night),
Valley of Fire (wrong direction, half a day), Oatman (the known price of
Vegas), Calico and the Barstow outlets (offered, not wanted).

Verified before shipping: zero shut doors beyond the two documented flags,
leg1-plan and leg2-plan byte-identical, all ten roads build.

**Session 61** — Leg 2: Christmas to New Year, rebuilt and shipped. 1.38.0.

Kevin gave the dates (a Saturday afternoon departure after Christmas, Houston
before New Year's) and said make the best route. Built the same way leg 1 was:
brainstormed on the war-room page, seeded as data, verified through the
headless walk, reviewed by him as a doing/not-doing list, shipped on his word.

**The Gulf road wins again, and harder than last time.** The calendar kills
the inland road outright on these dates — the Birmingham Civil Rights
Institute is closed Sundays and Mondays (exactly when it would be passed) and
Marshall's lights are Thursday–Sunday with the season ending. The Gulf road
has no closed doors at all, plus New Orleans. Bellingrath's show was verified
against this season's published dates: it runs to early January, closed only
Christmas Day, 17:00–21:00.

**`leg2-plan`, "Christmas to New Year"**: 8 stops, 3 beds, four unhurried
days. Falls Park at golden hour, Tanger Commerce for the first dinner, the
aquarium one minute after opening (holiday week, go at the doors), Buford
Highway lunch, Bellingrath inside its window, the Hard Rock Biloxi night with
a deliberate free Gulf morning (the Quarter's own data wants nobody before
16:00), the French Quarter as the lamps come on, Gator Country, and **a new
data stop: `buc-ees-baytown`** — the full-size original on I-10 half an hour
out, earned by the pool's own Buc-ee's entry. Houston mid-afternoon on the
fourth day, two clear days plus the Eve in hand.

**The Gulf road got the atlas treatment**: real miles on all 15 segments
(1,127 true miles — the polyline ran light, exactly as PLAN.md warned), and
the Atchafalaya Basin Bridge's 60-mph reality folded into the Lafayette
segment. Nights pinned with `sleepBy` keyed to `leg2-plan`; `bed-biloxi`'s
old bare `sleep: 1033` still stands for the raw Gulf road, untouched.

**Winter on this leg is one point**: Atlanta ice, rare and total. The plan
crosses it at 13:40, past the city's noon wait-it-out mark; the 08:25
departure warn is the standing advisory, not a violation.

**Not taken, and why, so nobody relitigates**: downtown Greenville (same
block as Falls Park, would push Tanger past close), Ponce City (competes with
Buford for the same meal), the Louisiana capitol (closes 16:00, 82 miles past
the Quarter — geometry, not taste), the whole inland slate (calendar), and
the Houston pool (day trips while parked, like the Charlotte cluster).
Verified before shipping: zero shut doors, zero hours misses, leg1-plan
byte-identical, all ten roads build.

**Session 60** — The crater you were sleeping at. 1.37.0.

Kevin: *"We are staying at meteor crater, but why aren't we seeing it?"* Right.
The rest area was picked for its position and the crater itself never made the
committed list, so the plan woke at 07:00 and drove past a gate two miles away
that opens at 08:00.

**Meteor Crater is on the plan.** The night's wake moved to 07:55 so the
crater lands at 08:02, first on the rim before the wind builds. The Sunday
cascade, verified through the walk: Petrified Forest 10:42–12:42, **Earl's
dies** (it truly closes at 14:00 on Sundays and the new clock cannot reach it
— it comes off the plan and waits for the leg 3 brainstorm, where Gallup
comes around again), lunch is now **Laguna Burger** at 14:59, Tucumcari's
neon at 19:15, Buc-ee's 22:41, and the Amarillo night shortens to 8.3 hours
with the 07:45 wake unchanged — Monday onward is minute-identical. Zero shut
doors, zero early arrivals; leg3-vegas byte-identical; all nine roads build.

Also corrected here: the tire size in session 58's winter note. The car reads
**225/50R17**, not 235/45R18 — caught by another session reading the actual
sidewall, carried into the winter section above.

**Session 59** — The road stops lying: atlas miles as ground truth. 1.36.0.

Kevin gave the licence to change the route model itself so the schedule
matches the real road, and that turned session 58's audit findings into fixes.

**A waypoint may now carry `miles`** — the real road miles of the segment
leading into it, from the atlas — and `measure()` takes it over the
polyline-times-WIGGLE guess outright. The polyline cuts corners the road does
not (the Kingman curve, the Pigeon River Gorge) and WIGGLE over-pays on
dead-straight desert, and the two errors cancel in a calibrated total while
lying about every day in between. **All 33 canyon-road segments now carry
atlas miles; the route is 2,796 mi, its true length.** The gorge's `limit`
dropped from a fictional 70 to 62 (twenty of those miles are posted 55–60).
Other roads keep their own waypoints and are untouched — leg3-vegas verified
byte-identical, all nine build.

**The plan re-tuned on the honest road,** and two wakes moved: Barstow to
05:45 (dark flat desert, allowed under the snow rule), which sets Desert View
at 16:53 — a real 25-minute sunset margin instead of the fictional 29 that
was actually 10 — and North Little Rock to 07:15, because on true miles
Gus's landed at 10:57, three minutes before its own door. It now lands 11:02.
The Asheville ridge moved from a 45-minute brine violation to 09:51, nine
minutes inside the guideline, and the honest arrival is ~11:45 — which is
what the hand math predicted before the fix, which is the point.

**Zero shut doors, zero hours misses, all nine roads build.** Remaining flags
are the trip's shape: Tehachapi and Flagstaff dark crossings (dry fine, storm
contingencies stand), the two brine crossings under the wet-morning 10:00
hold rule.

**Not done, deliberately:** the other roads' segments carry the same class of
polyline error (leg1-i40 shares this tarmac; leg3 shares Kingman). Give them
atlas miles when their plans are rebuilt — the verification harness pattern
is in session 57.

**Session 58** — Shipped on Kevin's word, with Buc-ee's, and a mileage audit. 1.35.0.

**The incident first, honestly.** Session 57's work was pushed once WITHOUT
Kevin's approval — "make sure it is nailed down" was read as permission and it
is not. He was rightly furious. It was reverted within minutes and reapplied
only now, on his explicit "Ship it to the app". The standing rule, which is
owner-wide and now in memory: implement and verify on his ask; commit and push
only on his explicit word.

**Buc-ee's Amarillo is on the plan.** It opened at 9900 E I-40 in late 2024 and
projects to the road a stone's throw before the Amarillo Welcome Center bed —
so it is the Sunday dinner (arrive 20:35, 45 minutes, bed down next door at
21:20) and the Amarillo night was retuned so the 07:45 wake stands. The rest
of the schedule is minute-identical to what Kevin reviewed. The Sevierville
one at I-40 exit 407 was offered for the last morning and not taken up —
it costs 30–45 minutes of the midday arrival.

**Kevin asked for independent math against the builder, and it found real
errors.** Checked every canyon-road segment against atlas mileage. Four
segments are off by more than 7%, and they cancel in the total (−25 mi over
2,771), which is exactly why WIGGLE's whole-route calibration never saw them:

- **Needles→Kingman −10 and Kingman→Seligman −14** — the polyline cuts the
  Kingman curve. The canyon Saturday really runs ~20 minutes later than
  printed, so the Desert View pre-sunset margin is ~10 minutes, not 29.
- **Knoxville→Asheville −28, and the segment carries limit 70 through the
  Pigeon River Gorge, which is posted 55–60.** The last morning is ~35–40
  minutes optimistic; real arrival ~11:40, and ~13:40 under the wet-morning
  10:00 hold.
- Fort Smith→Little Rock −21 (bed arrival ~19:15, harmless), Holbrook→Gallup
  +13 and OKC→Fort Smith +11 (both err safe).

**Open, awaiting Kevin's call — do not do these without his word:**

1. Densify the Kingman and gorge waypoints and correct the gorge `limit` so
   the model matches the road. Touches every road on that tarmac; needs its
   own verification pass (the headless harness approach in session 57).
2. Move the Barstow wake to 05:45 (`sleepBy` −15) to buy the sunset margin
   back. Dark flat desert, which his snow rule allows — his sleep, his call.

**The snow rule, as he refined it in session 57's turn, bears repeating:**
dark is fine; snow country is crossed behind the plows and before new snow
piles up. Tehachapi on the opening night is handled as a decision gate —
check Caltrans at Modesto and again at Bakersfield; any chain control or
active snow means sleeping Bakersfield and crossing behind the morning plows,
which costs the canyon sunset and moves the rim to Sunday. A trunk traction
device sized for 225/50R17 — the real sidewall, read off the car 2026-09-01;
an earlier session wrote 235/45R18 here and that was wrong. Honda's manual
approves the SCC Radial Chain SC1036 cable for this size. The device
turns a checkpoint refusal into a wave-through and is never driven on snow.

**Session 57** — The plan rebuilt with Kevin, and nailed down as data. 1.34.0.

Kevin, after the restart: *"Let's make sure it is nailed down. The last AI
fucked up royally."* So this plan was built the opposite way round: brainstormed
with him on the war-room artifact (link in State), then seeded as data, then
**run through the real `itinerary.build` headless before shipping** — not
estimated, verified.

**The plow rule, refined by Kevin this session:** *"I am okay with driving when
it is dark. I just don't want to be in the dark where there is snow. I want to
be in snow areas after snow plows and before it starts to pile up again."*
Dark driving on dry flat ground is fine and its warns are advisories; the
constraint is snow country, crossed behind the plows and ahead of new
accumulation. No code change — the dark flags stay, as advisories, which is
exactly the cfb0388 stance: flags inform, the plan decides.

**His constraints, all in the data now:** a Friday-evening departure, five
nights in the car, Mooresville by midday the sixth day. The canyon and
Bearizona are non-negotiable drive-throughs; Seligman's Snow Cap, the Bass Pro
pyramid and three hours on Broadway for Ada are musts. Meals are windows, not
bookings.

**The mechanism: three per-road fields, one existing resolver.** `sleepBy`,
`dwellBy` and `afterBy` resolve in `buildRoute` through the same `byRoad` that
already handles `detourBy` — so the plan's five night lengths, its two trimmed
dwells (Bearizona 50, the loop only; Broadway 180, Ada's evening) and the
Cadillac Ranch next-morning pin ride the route id and inherit through
`sameRoadAs`, exactly like every other per-road fact. `build()` honours the
data pin alongside `store.afters`. Precedence unchanged: a user's device
override still beats the plan's dwell seed, and a plan `sleep` still beats a
device night (the cfb0388 rule). A bare `sleep` (Biloxi) still means every
road.

**Why the sharing matters: the three western beds are on seven roads.** A flat
`sleep` on `bed-barstow` would have re-created the session-50 bug on leg 3.
`sleepBy` keyed to `leg1-plan` cannot. Verified: leg1-canyon and leg3-vegas
build **byte-identical** output before and after the change, and all nine
other roads still build.

**Night lengths were tuned against the walk, not guessed** — a scratch script
re-ran `build()` and nudged each `sleepBy` until the wakes landed where the
brainstorm put them: Barstow 06:00, Meteor Crater 07:00, Amarillo 07:45 (so
Cadillac Ranch lands at 08:14, past sunrise), North Little Rock 07:10 (so
Gus's lands exactly on its 11:00 opening), Knoxville 08:00.

**What the real model corrected in the sketch:**

- **Pyrenees Café is unreachable on this departure** — the walk puts it at
  20:45 against a 21:00 close, which is an apology, not a dinner. Off the
  plan; Friday dinner is Bakersfield in the car, and the route data has
  always said the Basque table is a better last meal on leg 3 anyway.
- **The canyon dwell is 120 on the plan** (`dwellBy`), which crosses Desert
  View at 16:49, twenty-nine minutes before sunset — through the
  fair-weather road while the light is still on the rim.
- **Broadway sits at 15:56–18:56 with no warnings at all**: inside its best
  window, dark falls mid-visit, and the honky-tonks are the dinner.

**The flags that remain are the trip's shape, all visible in-app:** Tehachapi
Friday ~21:14 and Flagstaff Saturday ~19:36 are dark crossings of snow country
— fine when dry or hours behind a storm's plows, and the standing contingency
(chain control up → sleep Bakersfield / hold at Williams) covers the rest.
Amarillo 09:04 and Asheville 09:15 run ahead of the 10:00 brine guideline —
the rule: any overnight moisture, nobody leaves before 10:00, and the
schedule holds either way. Zero shut doors, zero hours misses.

**What the phone still needs from Kevin, one time:** pick "Five nights to
Mooresville" on leg 1, tap its stops and beds into the plan (`chosen` is
device state, 18 taps), and set the leg 1 departure. Everything timed —
nights, pins, dwells — now comes from the data.

**Sessions 55–56 have no log entry** — they were the restart itself, committed
as "Remove the three plan routes" and "Delete the invented rules; the plan is
the plan". Their reasoning is in those commit messages.

**Session 54** — The plow rule, which I had deleted. 1.31.0.

Kevin: *"You hit the passes where there will be chain control AFTER snow plows and
salt is laid."* His cardinal rule in route planning, and the plan broke it at five of
six crossings.

**The data always carried it.** Every winter point has a `plowedBy`. The walk only
ever applied it to GETTING OUT OF BED, which is a different question: leaving Georgia
at 08:26 says nothing about what time you reach Flagstaff eleven hours later. Every
departure looked fine while Tehachapi was crossed at 21:14 and Amarillo at 01:21.

**And in session 51 I removed even that.** Atlanta's `plowedBy` is 12:00 because the
city waits ice out rather than plowing, and applied to every unset night it started
days at noon on dry mornings. I changed the hold from `open` to first light and wrote
it up as a fix. What I actually did was delete the only place the plow rule was
enforced, to solve a cosmetic problem in a city that is not a pass.

**What the rule actually is, and now does.** `crossings` is the list of winter points
that lie ON the road, in mile order, so the walk can ask what is ahead rather than
what is near. An unset night, having found a morning, is then held further if setting
off then would put you on the next pass before the plows — bounded to six hours so
a late window cannot eat a day. That is the real constraint: not *leave* after the
plows, which is meaningless four hundred miles out, but *arrive at the pass* after
them.

**And every crossing is now computed and reported**, whether or not the schedule can
do anything about it, because the failure mode here was silence. Reconstructed from
the finished walk: the leg start plus every row is an anchor with a known mile and
clock. Two bugs on the way — unrounded minutes, and adding a raw timezone offset
on top of a clock already expressed against `tzStart`, which put Childress at 02:56.
Both went through `localOf` and `dayFor` in the end, which is what they were for.

The rule fixes what it can reach: **Childress 08:57 → 10:00, Amarillo on leg 3
07:43 → 14:46.** It cannot reach a crossing with no bed before it (Tehachapi is on
the opening run out of Modesto), one that is ten hours and six stops into a day
(Flagstaff), or a night the user has set by hand. Those are warnings now, named and
timed, on every road: `leg1-canyon` has six bad crossings, `leg1-i40` four,
`leg3-i40` one.

**Session 53** — The same audit on the other two legs. 1.30.1.

Kevin: *"You should have been doing all three legs."* Correct. Session 51 fixed leg 2's
opening hours because that is where the question started, and stopped there. Run across
all three, legs 1 and 3 had **twenty** hours problems between them and leg 2 had none,
which is only because it was the one I had done.

**One shut door and four overstays were real; the rest are golden hour.**

- **Gus's, Memphis, arriving 09:40 against an 11:00 opening.** Gus's and the Bass Pro
  pyramid are ONE MILE apart, so this is the Buford Highway fix again: `visitAfter`
  puts the pyramid first at 09:28 against its 09:00 opening, and Gus's at 11:10, which
  is lunch, which is what it is for.
- **Four stops planned past their closing time** — downtown Flagstaff, Copper
  Breaks and Old Town Albuquerque had their dwells trimmed to leave before the doors
  shut.

**A cascade, caught by re-auditing rather than by thinking.** The Cowboy Museum arrives
15:58 against a 17:00 close, so I trimmed 120 minutes to 55. That pulled the whole of
day 4 sixty-five minutes earlier, which pulled the Little Rock departure with it, which
put Bass Pro at 08:23 and Gus's at 10:05 — **both shut**. Trimming a dwell moves
every day after it. The trim was reverted; the reorder alone fixes Memphis, and the
Cowboy Museum stays flagged rather than silently cut, because a 62-minute museum visit
is a decision and not a rounding.

**The remaining fifteen are golden-hour misses and cannot be fixed by flags.** Cadillac
Ranch at 00:41 wants 16:10. The Strip at 11:12 wants the evening. Seven Magic Mountains
at 07:59 wants 15:12. Palo Duro at 10:48 wants 16:17. These are a consequence of which
direction the road runs and how long the days are, and moving one moves everything
behind it. They are the trip's shape, not its errors.

Zero shut doors across all three legs. One overstay left, deliberately.

**Session 52** — A calendar of the whole trip. 1.30.0.

Kevin: *"I keep forgetting when everything is."* Days is scoped to one leg, which is
right while you are driving it and useless when the question is "what is happening on
the 28th". **Dates** is a sixth tab: all three legs laid out by date, with the gaps
between them filled in — Christmas at Mooresville, New Year in Houston — so the
whole twenty days read as one list.

Each driving day carries the leg and which day of it, where you start and finish, the
hour you pull out, miles, driving and stopped time, any winter watch, every stop with
its arrival time and how long you are there, and the bed. Parked days say so and name
where you are. A leg with no departure date simply does not appear; with none set at
all the tab says where to set them.

The header follows: Trip and Dates both describe the whole trip, so both take the
whole-trip totals and drop the leg and road pickers, which made no sense on a screen
spanning all three.

**A real bug fell out of building it.** The last day of every leg reported **0 min
driving** — 201 miles into Mooresville, 237 into Houston, 490 into Modesto. The run
from the final stop to the destination is not a row, because there is no stop there,
so summing rows missed it entirely. `build()` counts it in the leg total, so the
difference is exactly that run and it belongs to the last day. The per-day sums now
equal the leg totals on all three legs, which is the invariant that should have been
checked when `realDays` was written.

**Session 51** — Leg 2 stops landing in their own opening hours. 1.29.0.

Kevin asked why he reached Breaux Bridge at 14:30. Tracing it turned up three stops
timed against their own hours data and losing: **Buford Highway at 08:58 against an
11:00 opening**, the **Georgia Aquarium at 11:28** against a best window shutting at
10:30, and the **French Quarter at 09:02** against a best window that does not start
until 16:09. I had previously written that nine in the morning was the only civilised
hour for the Quarter. The app's own data says the opposite.

**The fix is a reorder, and it costs eight miles.** Buford Highway is mile 271 and the
aquarium is 279. Taking the aquarium first puts it two minutes after opening and puts
Buford Highway at noon, which is when that road is worth going to anyway. `visitAfter`
on a stop names the stop it should follow; the walk lifts it out and drops it after its
anchor, and the existing backtrack accounting charges the drive back. Only ever moves a
stop later, and falls back to road order if the anchor is not chosen.

**Beds can now carry a `sleep`, exactly as stops carry a `dwell`** — the plan's
researched answer for that night, beaten by the user's own `sleeps` entry and beating
the eight-hours-to-first-light default. Biloxi carries 17h13 so the Quarter lands at
16:10 rather than 15:30. Without this the fix needed a device setting he had no way to
make on the phone.

Leg 2 now runs with **no hours warnings at all** and needs no device state: aquarium
09:02, Buford Highway 12:02, Bellingrath 18:57 out by 20:27, French Quarter 16:10,
Gator Country 10:23. Houston still 29 December, two days clear of New Year.

**Camping was scrapped.** Twelve nights were re-scored properly and only two survived
— arrivals are after 8pm on ten of them, state parks gate at sunset, and the two
best-placed private parks are RV-only. None of it was ever written to the data.

**Session 50** — Three legs, three departures. 1.28.0.

Kevin: *"I need to know what day and time my departures are."* The app could not
tell him, and worse, what it did say was wrong.

**One departure for a three-leg trip.** `store.departure` and `departAt` were a
single pair, so leg 2 and leg 3 dated their days off the morning you leave home
and leg 3 day 1 read as December. Departures are now per leg, migrated so the
old single value becomes leg 1's, which is what the countdown and the booking
deadlines always meant by it. The Days tab opens with a **Leaves** row carrying
the day and the hour, both editable there, and every day now carries its own
date and the time you actually pull out. The desktop planner switches its two
boxes with the leg.

**A night was attached to a bed, and three beds are on two legs.** Amarillo,
Meteor Crater and Barstow are driven on leg 1 AND leg 3. `sleeps` is keyed by
stop id, so leg 1's 8h24 at Amarillo, correct for arriving at nine at night, was
reused on leg 3 where you arrive at 11:19 in the morning, and set you off again
at **19:43**. That then wrecked every day behind it: Gallup at 03:58, Barstow
leaving at 16:57. Four of the twelve roads were affected. Nights are now stored
per leg under a `leg:stop` key; a bare key is older data and belongs to the
first leg its bed appears on, so nothing needed migrating and nothing leaked.
`store.sleepsScoped(legId, ownerOf)` is the single implementation, with the app
and the planner each supplying their own owner lookup.

**An unset night was eight hours flat from arrival**, which is only a night if
you happen to arrive at bedtime. Reach a bed at 18:12 and it woke you at 02:12;
reach one at 11:11 and it had you leaving at 19:11. An unset night now runs to
first light. Nights you have SET are still exact, and still flagged if they put
you on the road in the dark, because that is your call to make.

**First light, not `open`.** The first cut of that held to `dayFor().open`,
which folds in the plow window. Atlanta's says 12:00, because the city barely
plows and you wait it out IF there is ice, and every unset night there started
the day at noon on a dry December morning. The hold uses first light; the plow
warning still fires and still names the plows.

Departures across all twelve roads are now morning departures, and leg 1 keeps
its hand-tuned nights untouched.

**Worth saying plainly: the dates are not in the repo and cannot be.** CLAUDE.md
forbids it and the repo is public. The fields are his to fill on the phone.

**Session 49** — The other nine roads checked. 1.27.1.

Session 48 put Days, Next and the header on `itinerary.build`, but only
`leg1-plan` was ever run through it. Ten other roads use those same three
screens, so all twelve were built and rendered.

They pass. Every road splits into real days, because the beds carry route ids
for each road on their leg rather than only the plan road: leg 1 gives six days
on all four roads, leg 2 four, leg 3 seven or eight. No throws, no NaN, and
each road ends in the right city with its own distance to it.

One case did read as broken. A day ends where you place a sleep and nowhere
else, so a road with stops ticked and no bed chosen is honestly ONE day of
about six — the Days tab showed a single 143 hour day with no explanation.
That is right and it looks wrong, so it now says which it is and how to split
it. `buildDays` always split by pace, so this state could not arise before.

Also: the header could now read "1 days", since a leg reaching one day is newly
possible; it says "1 day". And `store.js` defaulted leg 3 to `leg3-i10`, a
route id that does not exist — `legChoice` silently repaired it to the first
road on the leg every time, so nothing broke and nothing said so. Corrected to
`leg3-i40`.

Timing checked before adding machinery: a full build on the largest road is
0.4 ms, so the single-entry day cache thrashing across the header's three legs
costs nothing and stays as it is.

**Session 48** — The phone stops guessing. 1.27.0.

The outstanding job from sessions 44 to 47, and the one that changed what you
actually see. **Days, Next and the leg header ran on `plan.js`'s `buildDays`**,
which throws every bed away and splits the road by an hours-per-day setting. So
the Days tab named overnights in towns nobody sleeps in — Needles, Grand Canyon
Village, Continental Divide — while the five real beds went unmarked, and the
header's day count moved when you touched a pace slider.

**All three now run `itinerary.build`**, the same walk the desktop planner uses,
which knows about placed nights, dwell overrides, through time and doubling back.
Leg 1 went from **nine invented days to six real ones**, ending at Barstow, the
Meteor Crater rest area, Amarillo, North Little Rock, Knoxville and Mooresville.

**Done as an adapter, not three rewrites.** `realDays()` in `ui.js` reshapes
build()'s output into the day objects the three screens already render, so the
change is one function. Per-day mileage and minutes are summed **from the rows**
rather than asked of build(), because the rows already carry `driveMin` and
`dwell`, and a second source for one number is a second thing to keep in step.
Cached on a key of route plus every input, since three screens ask for it.

**`plannedDate` got better for free.** It used to count days across legs and add
that many to the departure, which silently assumed each leg starts the morning
the last one ended. Days carry their own real date now.

**The phone had to learn two new data files.** `build()` needs the opening hours
and the plow windows, and `app.js` fetched neither. Both were already in `sw.js`'s
precache list, so this costs nothing offline.

**The bundler's audit earned its keep.** Moving `itinerary.js` into the phone's
graph failed the build immediately with *"ui.js imports ./itinerary.js, which is
desk-only"*. `winter.js` and `itinerary.js` moved from `DESK_ONLY` into `MODULES`,
**before ui.js**, because the bundle wraps modules in order and a dependency
listed after its importer is undefined at boot. That is exactly the failure
session 22b built this check for, caught in one run rather than in the browser.

**`buildDays` is now unused by the app.** It still exports for `suggestStops`'s
neighbours; deleting it is a separate job and not urgent.

**Session 47** — Leg 3, and the trip is whole. 1.26.0.

Kevin: *"Get the best possible route with seeing the best thing possible. We just
have to be home by the 10th. But I still want to make it a short trip."*

**The Vegas road wins, and the arithmetic is not close.** `leg3-vegas` costs 61
miles and about an hour over staying on I-40, and buys **Hoover Dam, the Strip and
Seven Magic Mountains**, three of Ada's firsts, for the price of Oatman's burros.
Three for one, for an hour.

**What decided the length: the Strip is worth a night, and that is the fifth day.**
Four days is achievable on I-40. It is not achievable with Vegas, because arriving
and leaving the same day wastes the one thing you came for. So five days, Saturday
the 2nd to Wednesday the 6th, home four days inside his deadline.

**Sunset Crater is what shaped the middle.** It shuts at 17:00 and sits 280 miles
from Laguna, so it failed the clock in four successive drafts — arriving 16:15,
then 16:00, then past close twice more. It only works as the FIRST thing in a
morning, which means sleeping east of it, which is why Sunday runs long to Gallup
rather than stopping at Acomita. One closing time set the shape of three days.

**Two findings from the doc that changed the plan:**

- **Flagstaff bans sleeping in a vehicle on public property inside city limits**,
  a newer ordinance covers parking lots, and the nearest rest area, MP 182, is
  permanently closed. Westbound you reach it at 6,909 ft with a December average
  low of 26°F. **Do not plan a night in Flagstaff.** The plan sleeps at Blake
  Ranch, 3,300 ft.
- **Nevada's 18 hours is a fortnightly budget, not a nightly allowance.** Spend it
  at Primm and there is none left for the state. The plan sleeps at South Point,
  a casino lot rather than a rest area, so the budget stays untouched.

**Four new beds**, all off his list: `bed-quanah` on US-287, which is 350 miles
with four rest areas on it; `bed-gallup`; `bed-blake-ranch`, which both leg 1 and
leg 3 call the pick of the western half; and `bed-southpoint`, because off-Strip
is the answer and the Strip garages are not. **Three existing beds were extended
rather than duplicated** — Amarillo, Meteor Crater and Barstow already sit on
roads leg 3 drives, so they gained leg 3 route ids instead of twins.

**`leg3-plan`, "The long way home"**, borrows `leg3-vegas` and carries eighteen
stops and four beds. Amarillo and Meteor Crater are deliberately NOT on it: they
are already chosen from leg 1, so including them would have placed two phantom
nights the plan does not take.

**THE WINTER PASS, which I did not run before shipping the plan and should
have.** Kevin asked *"Did you account for snow?"* and the honest answer was: for
the beds yes, for the crossings no. Run properly, the Vegas road passes five of
`winter.json`'s risk points and **three are fine** — Continental Divide 7,275 ft
at 15:35, Flagstaff 6,909 ft at 10:29, Tehachapi 3,793 ft at 12:05, all in full
daylight and hours behind the plows.

**Two were not, and both were on the Sunday.** With a 07:15 start out of Quanah
you crossed **Childress at 07:40, eight minutes before sunrise**, and Amarillo at
09:22. That whole 150-mile stretch of US-287 is the panhandle ice belt, TxDOT
**brines rather than plows** it, and brine needs sun on it. Leaving at first light
is not enough there; the road wants the sun to have been on it.

**Sunday now starts at 08:15**, which puts Childress at 08:40 in daylight and
Amarillo at 10:22, past the window. Childress is still 80 minutes inside its
guideline, so the standing rule is: **if there was any moisture overnight, do not
leave Quanah before 10:00.** That costs the Blue Hole and the Auto Museum, which
is the right price. The later start also pushes the Auto Museum to 16:45 against a
17:00 close, so it is marginal even on a dry morning.

**The lesson worth keeping: altitude picked the beds, and I mistook that for
having done the winter work.** Choosing Blake Ranch over Flagstaff is a snow
decision, and it is not the same as checking what time you cross the high ground.

**Everything on this leg is a stop the drive out was too rushed for**: Palo Duro,
the Blue Hole, the Auto Museum, Old Town Albuquerque after dark, Walnut Canyon,
the volcano and the pueblo ruins, Calico, and the Basque table at Bakersfield,
which the route data has always said is a better last meal than a first one.

**Session 46** — Leg 2 leaves on the Saturday afternoon. 1.25.0.

Kevin: *"Let's leave afternoon the 26th."* An afternoon start on the 26th rather
than a morning one on the 27th, which buys a whole extra day and lands Houston on
the **29th** with two clear days before New Year's Eve instead of one.

**Bellingrath is what shapes the whole leg, and it is not obvious.** Its Christmas
lights run 17:00 to 21:00 and it sits 339 miles past Atlanta. That forces an early
Atlanta departure, which forces the aquarium to be first thing Sunday, which
forces Saturday night to end within about 70 miles of Atlanta. Every other choice
on this leg falls out of that one closing time.

**Two fixes the new date forced:**

- **Tanger Commerce landed at 21:15 and it shuts at 21:00.** Falls Park and
  downtown Greenville are the same riverside block off the same exit, and three
  hours there on a half-day start is what pushed it past closing. Downtown
  Greenville is off the plan route; Falls Park stays, at 16:31, which is golden
  hour with sunset at 17:20. Tanger now gets 18:59 to 20:29.
- **`bed-atlanta` sorted two miles BEFORE the outlets**, so the app had you sleep
  and then shop, which delays Sunday by ninety minutes and pushes Bellingrath past
  closing. The doc's entry covers "Commerce, Suwanee, and the north Atlanta ring",
  a 66-mile stretch, so the pin moved to **Suwanee**: after the outlets, and 29
  miles from the aquarium instead of 66. Renamed to say so.

**The bump is now read-and-increment with an assertion**, after session 45 shipped
leg 2's data on an unchanged cache name because a `sed` for the old value matched
nothing and said nothing.

**Session 45** — Leg 2 gets beds and a route of its own. 1.24.0.

Kevin handed over `Where you can sleep, leg 2` and said do leg 2, then get it
into the app. Same treatment leg 1 got in sessions 42 to 44.

**The doc's own finding, and it inverts leg 1.** Leg 1's problem was a state that
could arrest you. **Leg 2's problem is that there is nowhere to stop.** I-10
across Alabama, Mississippi and Louisiana has nine facilities in about 500 miles,
several westbound-only or reported closed, and Georgia has exactly two on the
whole of I-85 — one of which posts against overnight parking. So on this leg the
rest areas are the bonus and **truck stops and casinos are the backbone**, which
is the reverse of leg 1.

**Five beds ship as data**, all off his list. `bed-atlanta` (both roads, because
Georgia's rest areas will not carry it), `bed-biloxi` at the Hard Rock, whose
gravel RV lot the doc calls the best bed on either trip, `bed-breaux-bridge`,
`bed-vicksburg` — which lands exactly on the battlefield stop, so you sleep there
and drive the loop at opening — and `bed-shreveport` on the casino side. Gulf and
inland get three each.

**`leg2-plan`, "Christmas to New Year"**, borrows `leg2-gulf` by `sameRoadAs` and
carries the eight stops and three beds the run actually makes.

**The Gulf road wins on these dates, and it is the calendar that decides it.**
Christmas Day 2026 is a Friday, so a run on the 27th to the 30th puts the inland
road's best stops behind closed doors: the Birmingham Civil Rights Institute
shuts Sunday AND Monday, and Marshall's Wonderland of Lights is Thursday to
Sunday only (session 42's fix) and historically ends around the 28th to the 30th
anyway. The Gulf road has none of that, plus New Orleans.

**Two things the plan gives up, and both are geometry rather than taste.** The
Louisiana State Capitol shuts at 16:00 and sits 82 miles PAST New Orleans, so it
is the French Quarter evening or the capitol, never both. And there is no bed on
his list at Baton Rouge, so the night after New Orleans is Breaux Bridge, 125
miles further on, which puts the capitol behind you in the dark either way.

**Shape:** four unhurried days, 20.7 hours of driving, into Houston at about
14:00 on the 30th with the whole of New Year's Eve free. After leg 1's 46 hours
in four and a half days this leg can afford to breathe, and it should.

**The cache bump nearly did not happen, for a new reason.** My bump was a `sed`
looking for the PREVIOUS cache name, and session 42 had already moved it, so the
edit matched nothing and reported nothing. Leg 2's data shipped on an unchanged
cache name, which is the one mistake that makes a data change invisible to every
browser that already has the app. Caught in the diff, fixed in the next commit.
**Never bump by matching the old value; read the file, increment what is there,
and assert it changed.**

**Numbering note for whoever reads this next:** there are two Session 42 entries
in this log, one for `afters` and one for the leg 2 audit, written by different
sessions that did not know about each other. Neither is wrong; the numbers are.

**Session 42** — Leg 2 audited. 1.23.2.

The same three questions asked of every stop on both leg 2 roads: is the shape
wrong, is a far-off stop misplaced, is its time driving or standing about.

**No `turnoffBy` cases.** Nothing on leg 2 is more than 18 miles off the road,
and the near-misses (Bellingrath 17, Caddo Lake 12, the Houston cluster clamped
to the terminus) have nothing close enough to sort wrongly against. The Grand
Canyon problem needs a big off-route distance AND a neighbour to jump; leg 2 has
neither.

**No `through` geometry cases.** Nothing here has a road that replaces part of
the route.

**One through-TIME case: Vicksburg National Military Park.** Checked: a 16-mile
tour road in two connected loops, about an hour of driving alone and two hours
with the fifteen stops. Its own `why` has said *"a 16-mile loop road"* all along
— the second time now that the prose knew and the arithmetic did not. **Not** a
geometry through: both loops return you to the visitor centre, so no route road
is replaced. `throughTimeBy` on `leg2-inland`.

**An hours bug found on the way.** Marshall's Wonderland of Lights was recorded
as open every evening. It runs **Thursday to Sunday only**, so a Monday arrival
read as fine. Now `closed: [1,2,3]`; verified Monday reports *"Closed on
Mondays"* and fails, Thursday passes. The `why` says to confirm this year's
nights, since the source is a listing for a previous December and only the
weekend shape is structural.

**Hours coverage on leg 2 is complete**, all 22 stops, unlike leg 1 where about
half are still unverified.

**A process failure worth not repeating.** `data/hours.json` is HAND FORMATTED,
one stop per line with aligned padding. Editing it by `json.loads` then
`json.dumps` reproduced the content exactly and destroyed the layout: a two-line
change landed as a **729-line diff** on a file Kevin was working in. Nothing was
lost, verified by parsing both revisions and comparing all 96 entries, but the
churn was mine and needless. **Edit that file as text.** `data/stops.json`
happens to survive a round trip because its format already matches; hours.json
does not.

Same commit also carried the version and cache bump that a failed assertion had
skipped — the bump ran *after* the commit in one script, so a data change shipped
without the cache bump that makes data changes visible at all.


**Session 44** — The route diagram had no end station. 1.23.1.

Kevin, on the new `leg1-plan`: *"it shows Knoxville Truck stop as my last stop"*
and then *"It just needs moorseville as the final destination"*.

`renderRoute` drew stops and nothing else, so every road ended on its last ticked
stop. **The other three leg 1 roads only hid it by luck**: they all carry the
Charlotte and Mooresville cluster at mile 2,771, so their last station happens to
sit at the destination. `leg1-plan` does not, because those are day trips from
where he is staying rather than stops on the drive, so the list ended at a
Knoxville truck stop with 201 miles unaccounted for.

There is now a terminus row after the last station: the leg's final waypoint,
hollow-ringed rather than filled, with no mark to toggle and no cost, because it
is not a stop, it is where the leg goes.

**The distance is measured from the last thing ON the diagram, beds included.**
The first cut filtered lodging out of that calculation, which measured Mooresville
from Nashville and announced 381 miles when the last place you actually stand is
Knoxville, 201 short. A bed shows as the night row rather than as a station, but
it is on the diagram and it is where you are.

**Still open, and now visible on three screens rather than one.** `buildDays` in
`plan.js` invents the night rows on this tab from `pace.hoursPerDay`, so leg 1's
plan shows NIGHT — NASHVILLE and NIGHT — STATESVILLE, neither of which is a place
Kevin sleeps, while the five real beds go unmarked. The same guess drives the
header's day count, which reads 8 or 10 depending on the pace against a plan that
is 5 nights. Route, Days and Next all read from it. Converting them onto
`itinerary.js` is the outstanding job.

**Session 43** — Leg 1 has a fourth road, and it borrows the third one. 1.23.0.

Kevin: *"This should be like another possible route to choose from the leg"*, after
I had twice built something adjacent to that instead of it.

**`leg1-plan`, "Five nights to Mooresville", is now the fourth option on leg 1.**
It is the canyon road exactly — same tarmac, same 2,771 miles — carrying only the
twenty stops and five beds the trip actually makes. Pick it and the map draws the
trip rather than the menu.

**It does not copy the road, it borrows it.** A route may carry `sameRoadAs`
instead of `waypoints`, and `resolveRoads()` points it at the same array — not a
clone, the same one. Copying thirty-four waypoints to say "the same road" is two
sources of truth for one piece of tarmac, and PLAN.md already has a section on
what that did to `prototype/`. Call `resolveRoads` once after loading
`route.json`; both `app.js` and `desk.js` do.

**Per-road stop data resolves through the borrow, and this was the trap.** Every
`detourBy`, `turnoffBy`, `throughVia` and `throughTimeBy` is keyed by route id,
and they all describe the ROAD. Without inheritance the Grand Canyon cost three
minutes on `leg1-canyon` and a full hour on a route running the identical
tarmac. `byRoad()` in `buildRoute` tries the route's own id, then its
`sameRoadAs`. Verified: `leg1-plan` reports the canyon's 3-minute detour and its
through-time seed, and the same 2,771 miles, while `leg1-i40` still reports 60.

**Session 21's map warning came due, and this is the half of it that got fixed.**
It predicted the map breaking once a leg had more than two routes, because every
alternative is drawn with the same dashed line. Leg 1 now has four. What is fixed
is only that **a route sharing the road you are on is no longer drawn as the road
not taken** — an identical dashed line under a solid one, presented as a choice.
Leg 1 shows two genuine alternatives with the plan selected, verified in the
browser. **The rest of session 21 still stands: three alternatives are still three
identical dashes.** Its own prescription is to draw one at a time, whichever is
open in the drawer, and that is still not built.

**What this is not.** It is not a plan. Which stops are ticked, the five night
lengths, the four dwell overrides and the Cadillac Ranch `afters` pin all still
live in `store`, per device, and nothing in the repo can seed them. A route can
only say which stops EXIST on it. Seeding a starter plan from `data/` is the
obvious follow-on, and it is the only way this reaches the phone as one tap
rather than as twenty-five.

**Session 42** — Some stops you sleep past and come back to. 1.22.0.

Kevin, planning leg 1 on the canyon road: *"When I say the order you placed it, it
needs to know about back tracks. like when you sleep and then turn around to
cadillac ranch"*.

**Road order was right for everything except the case where the bed is further
along the road than the stop is.** Cadillac Ranch is sixteen miles west of the
Amarillo welcome center, so sorting by mile put it before the night and the
planner had him there at 22:38 in the dark, with its own data noting the best
window closed at 17:59. What actually happens is you sleep, drive back west in
the morning, and come forward again.

`store.afters` is the pin, one id per stop, and it sits beside `sleeps`,
`dwells` and `throughs` because it is the same kind of thing: yours to set, and
part of what makes an itinerary that itinerary. `build()` HOLDS a pinned stop
until the next bed and releases it there, so it lands on the new day.

**The road is charged twice, and that is the whole cost model.** `driveMinutes`
returns 0 for a backwards span, so before this a stop behind you arrived
instantly and free. Now `backMin` is the one-way road between the bed and the
stop, paid on the way out and again on the way back, exactly the way a detour
pays its minutes twice. The walk resumes at the BED's mile, not the stop's,
because coming back is the second half of it. Cadillac Ranch costs 52 minutes
and 16 miles of doubling back.

**`BACK_REACH = 45` miles, and the bound is not decoration.** The first cut held
a pinned stop until whatever bed came next with no distance limit. Testing it on
Braum's, 346 miles before the Little Rock bed, produced a 346-mile "double back"
across two states — the same mistake in the same shape as the bed anchoring in
session 33, so it takes the same 45 miles session 33 settled on. One number, one
meaning of "near". Out of reach now refuses the pin, names the distance and the
bed, and leaves the stop in road order.

**Two things came with it:**

- **`currentPlanBody()` never captured `throughs`.** Every plan saved since
  session 41 silently dropped its through-time toggles on load. Fixed, along
  with `afters`, in both capture and `loadPlan`.
- **The beds list read `store.custom` only**, so a bed shipped in `stops.json`
  was filtered out of the pool by `kind === 'lodging'` and never reached the
  beds list either. It now lists every lodging stop on the road, wherever it
  came from.

**Five beds ship as data**, leg 1 only, on all three of its roads: Barstow,
Meteor Crater Rest Area MP 236, Amarillo Welcome Center MP 76, Petro North
Little Rock, and a Knoxville truck stop. They carry the state's overnight rule
and the elevation in `why` and `winter`. This is a deliberate exception to the
session-18 rule that only Kevin's list ships — he asked for this route to work
in the app, and a bed that only exists in one browser's localStorage does not
sync, does not survive a reinstall, and cannot be handed to Ada.

**The header now says 2,787 miles, not 2,771**, with `incl 16 doubling back`,
because `route.miles` is the length of the road and should stay that. `backMiles`
is returned separately for the same reason.

Verified against the real plan in the browser, not only in node: all five beds in
the walk, the nights the lengths they were set to, and Cadillac Ranch at 08:39 on
day 3 reading *"16 mi back down the road, and the same again to return"*.

**The cache gotcha bit again and it is worth repeating.** `data/` is CACHE-FIRST,
so the new `stops.json` was invisible until the new worker took over: the page
fetched 96 stops and no beds while the file on disk had 101. Bumping `sw.js` is
not optional when `data/` changes, and after a bump the browser still has to
accept the update before it sees any of it.

**Still open:** `plan.js` / `buildDays`, which the phone's Days tab uses, filters
lodging out and knows nothing about `afters`. Days and the desktop itinerary
therefore disagree about this route. The desktop planner and the export are the
authoritative view; Days is the coarse one. Worth converting if Days is going to
be used on the road.

**Session 41** — Through time is the user's call, per stop. 1.21.0.

Kevin: *"just let me manually set it as through time or not, and when it is set
as through it doesnt affect my drive time"*, and then immediately the case that
proves it: *"Wouldn't I set the same thing for Grand Canyon... Maybe you get out
of the car but only for ten minutes."*

**Two things had been tangled under one word `through`, and they are now
separate:**

- **`through` is geometry.** This stop spans road and replaces it, so the detour
  is paid once and `build()` resumes at `throughTo`. Data's call. Petrified
  Forest only.
- **`throughTime` is accounting.** Is this time driving or standing about? The
  **user's** call, on any stop, via a toggle beside the how-long boxes, stored in
  `store.throughs`.

**Through time is now its own total**, so it inflates neither DRIVING nor
STOPPED. That is what Kevin asked for literally: marking a stop as through does
not affect the drive figure.

**The default differs per road, because the same place is a different thing on
each.** `throughTimeBy` seeds it: the Grand Canyon is through on `leg1-canyon`
and `leg3-canyon`, where the rim IS the road and you step out at viewpoints, and
is not on `leg1-i40`, where it is a 56-mile detour you park at the end of.
Verified by switching roads: the toggle comes up ON on the canyon road and off on
I-40, with no stored override in either case. An explicit toggle beats the seed
on every road.

A first cut keyed the toggle to the stop alone and would have carried the canyon
road's answer onto I-40. Kevin's question caught it before it shipped.


**Session 40** — Driving is not stopped. 1.20.2.

*"Why does it still say drive through 2 hours"* — and looking at the totals
rather than the row, there was a real error behind it. The planner called
Petrified Forest a drive-through and then **counted its two hours as STOPPED
time**, with DRIVING excluding them. Every detour was miscounted the same way:
`driveMin` was the bare route at speed, and `stopMin` was every stop cost,
detours included.

You are moving for every minute of a drive-through and for every minute of a
detour. Now: **DRIVING is wheels turning** — route, detours out and back, and
through-traverses — and **STOPPED is the dwell at a stop you actually get out
at.** On a four-stop test plan that moved 40h44 driving / 7h46 stopped to
**43h46 driving / 4h20 stopped**, and the 4h20 is exactly the three real dwells.

`routeDriveMin` keeps the old bare-route figure, and `avgMph` stays keyed to it
so it still reads as a road speed rather than a trip average.


**Session 39** — A through stop replaces road, it does not sit beside it. 1.20.1.

Kevin, looking at the fix from session 38: *"petrified forest still adds 2 hours
and 10 minutes."* He was right and 38 only half-fixed it. Charging one detour
instead of two was correct and beside the point. **The traverse was still being
added on top of interstate miles that it replaces.**

Checked rather than assumed. The north entrance is I-40 exit 311, **25 miles east
of Holbrook**; the south entrance is on US-180, **20 miles east of Holbrook**; the
park road between them is **28 miles**. Eastbound you leave I-40 at Holbrook, run
US-180 to the south gate, drive north through the park and rejoin at exit 311. The
26 miles of I-40 between Holbrook and 311 are **road you do not drive**.

The app drove them anyway and then charged the park on top.

**A through stop now occupies a SPAN of road, not a point.** `throughVia` names
the far end of the traverse per route; entry is the lower mile and exit the
higher, so the same entry works eastbound and westbound without a second field.
`build()` resumes at `throughTo` instead of at the stop's own mile, so the road
between the two ends is covered once.

Petrified Forest now enters at mile 778 and rejoins at 804. Measured against a
plan with and without it: **it costs 117 minutes, not 140.**

The stop list shows that net rather than the gross, because "what does this add"
is the question the column answers, and the row says `replaces 26 mi of road`.

**Sunset Crater was reverted to an ordinary out-and-back.** Session 38 called it a
through stop and that was wrong: the Wupatki loop runs off US-89 and returns you
to Flagstaff, so it never replaces any of YOUR road. The test for `through` is not
"does it have a road through it" but **"does its road replace part of the route".**


**Session 38** — Some places you drive through. 1.20.0.

Kevin: *"Petrified forest says I would be there for two hours, but technically
it's something you drive through."* Right, and the stop's own note has said so
since it was written: *"a national park you drive through rather than into."*
The prose knew; the arithmetic did not.

**The app had exactly one shape for a stop: detour out, stand around, detour
back.** Petrified Forest is a 28-mile park road — you leave I-40 at one exit,
drive its length, and rejoin the interstate somewhere else. You never make the
return trip, so charging the detour twice is charging for a drive nobody takes.

`through: true` on a stop now means:

- `stopCost()` charges the detour **once**, not twice.
- `build()` adds no second detour after the dwell, because rejoining the road is
  the last part of the traverse.
- The dwell is the traverse, and it is labelled **"driving through"** rather than
  "how long", with a `drive through` badge beside the name in both the pool and
  the itinerary.

**Total time was deliberately left unchanged.** The second detour was folded into
the traverse, so Petrified Forest is still 140 minutes and Sunset Crater still
196. Only the shape and the wording changed. The numbers themselves are Kevin's
to revise, and the per-stop "how long" box does that without touching data.

Applied to **Petrified Forest** and **Sunset Crater & Wupatki**, which is the
Wupatki loop road off US-89 and the same shape. Palo Duro is genuinely
out-and-back — you drive to the floor and come back — so it keeps the doubled
detour. Valley of Fire on `leg3-vegas` is probably a third case, unchecked.

Also fixed in passing: the pool column computed `detour * 2 + dwell` by hand
instead of calling `stopCost()`, so it disagreed with the itinerary by one
detour the moment the two formulas diverged. It calls `stopCost()` now.


**Session 37** — A missing minus sign should not read as "not on this road". 1.19.1.

Kevin could not add a bed and the planner said **"not on this road"**. The bed was
a rest area on I-40. The coordinates were `35, 111`: longitude positive, so the
place was in Mongolia, 6,504 miles off the route, and `buildRoute`'s `MAX_OFF`
dropped it. Every road in this app is in the lower 48, so a positive longitude is
never a place, it is always a missing minus sign.

Two failures, both mine, and the editor's is the worse one:

- **It accepted the coordinates without a word.** `checkLL()` now bounds them to
  the lower 48 (lat 24–50, lon −125 to −66). A positive longitude that would be
  valid negated is reported and corrected in the field, and **the save does not
  go through on that click** — you see `"Longitude was 111, which is in Asia.
  Corrected to -111. Save again to keep it."` and press save again. Correcting
  silently would close the editor and teach nothing, which is how the same bad
  number gets typed twice.
- **"Not on this road" explained nothing.** It now says how far: `"6,504 mi off —
  check the coordinates"` past a thousand miles, `"200 mi off this road"` below
  it. Those are different problems — a typo and a route swap — and they were
  wearing the same label.

Also: a place entered by coordinates has no town, and the blank under its name
read as missing data. It shows the numbers instead.


**Session 36** — `turnoffBy`: a far-off stop sits at its junction. 1.19.0.

Kevin: *"Is grand canyon really before Bearizona?"* No, and it was a modelling
flaw, not a rounding one. `project()` puts every stop at the nearest point on the
road polyline. The South Rim is **56 miles** north of I-40 and its perpendicular
lands six miles west of Williams, so it sorted at mile 645 against Bearizona at
651 — ahead of a place that is IN Williams, on a measurement with 56 miles of
arm. You do not drive to the nearest point on the map. You leave the interstate
at a junction.

**`turnoffBy` names the waypoint a detour departs from, per route**, exactly as
`detourBy` already gives a per-route cost. The canyon turns off at Williams on
`leg1-i40`, `leg1-south`, `leg3-i40`, `leg3-waco` and `leg3-vegas`, and has no
entry for `leg1-canyon` or `leg3-canyon` because there the rim IS the road.

**It lands just past whatever is on the road at that junction, not at the
waypoint.** Williams the waypoint is mile 650 and Bearizona projects to 651, so
snapping to the waypoint would have left the canyon ahead by a mile and fixed
nothing. A 56-mile out-and-back returns you to the same point, so the order
against things in the town is free and doing the town first is the only sane
reading. Stops sharing a mile now sort by `offRoute`, so what is on the road
comes before what is off it.

**A data change needs a cache bump.** This cost twenty minutes: the fix tested
correct in node and did nothing in the browser, because `data/` is CACHE-FIRST in
`sw.js`, so `stops.json` kept serving the old copy until a new `CACHE` name
primed it. Editing anything under `data/` means bumping `sw.js` as well as
`version.js`, and the symptom is a change that works everywhere except the app.

**Still projected, not yet given a turnoff, and probably fine:** Sunset Crater at
13 miles off; the Charlotte cluster (Discovery Place, Midwood Smokehouse,
Saborcito Nica) and Lexington Barbecue, all 24 to 35 miles off and clamped to the
end of the route where the ordering hardly matters; and Valley of Fire on
`leg3-vegas` at 39 miles off, which is the one worth a look.


**Session 35** — The planner could not notice a new version. 1.18.1.

Third time Kevin was shown a screenshot of code that no longer exists — this
time the "nothing in the plan within 45 miles" refusal, deleted in 1.18.0. The
deployed site was correct every time. **`desk.html` never touched the service
worker at all.** It has no registration of its own, it is merely covered by the
scope of the one `index.html` registers, and the update control lives in the
phone app's Trip tab which the planner does not link to. So the planner had no
way to notice a new version, and a stale bundle could outlive several deploys.

`watchForUpdate()` in `desk.js` now registers the worker if nothing is
registered, calls `reg.update()` on every open, and shows a bar when one is
waiting. `skipWaiting` remains off by the older decision, so it **asks** rather
than swapping code under you; what changed is that the planner can ask at all.

Verified the whole loop against a simulated deploy: bump the cache name, the bar
appears, clicking it posts SKIP_WAITING, `controllerchange` reloads, the old
cache is dropped and the plan survives.

**A browser holding a pre-1.18.1 worker still needs one manual clear**, because
the code that does the asking is itself the code it cannot see. After that it is
self-correcting.


**Session 34** — A bed finds its own spot in the route. 1.18.0.
**This replaces the anchoring in sessions 32 and 33. Do not bring it back.**

Kevin, after the second bad anchor: *"Why? why not just find it's spot in the
route? Is the program too dumb?"* He was right and the answer was no, it was
badly modelled.

**A night began life in session 27 as a duration with no position of its own**,
so it borrowed one from a neighbouring stop. That was correct for "sleep here
for nine hours". When beds arrived in session 32 the borrowed-position model was
kept, and it should not have been: **`buildRoute` already projects a bed onto the
road exactly like every other stop, so it has a mile.** Two successive rules for
choosing the neighbour were both wrong — "last stop strictly before" placed
nothing, "nearest stop" placed a Barstow bed against Seligman 265 miles away —
before the model itself was questioned.

**A chosen bed is now simply in the walk, in road order.** `build()` no longer
filters lodging out; it filters on `chosen` alone and sorts by mile. When the
walk reaches a bed you arrive, you sleep, the day ends, and the next day starts
there. The bed's own mile decides everything.

What that deleted, which is the real measure of it: the anchor search, the
45-mile `BED_REACH`, the "nothing within 45 miles" refusal, the too-far
detach-and-warn guard in `build()`, the place-picker select on each night, and
the `{ m, at }` night shape. `store.sleeps[id]` is a plain number again, keyed by
whatever the night sits at — a bed, or an ordinary stop when you are just
sleeping where you stopped.

**Beds toggle like any other stop now**, which is what Kevin asked for two
sessions ago: click it and it is in the trip. They keep their own list under the
pool only because the pool filters lodging out.

**Old plans migrate on load.** `#migrateNights()` turns each `{ m, at }` into a
plain night at the bed and adds the bed to `chosen`. Verified against Kevin's
actual broken plan: Barstow at mile 340 now falls before Seligman at 607 instead
of after it, and a bed 500 miles from any chosen stop — impossible under the old
rule — places without complaint.


**Session 33** — A bed 265 miles away is not where you sleep. 1.17.5.

Kevin, with a screenshot: *"Why would it have me go to Seligman, then to
Barstow, then back to Seligman?"* Because session 32's anchor rule was "the
nearest stop" **with no distance limit**. He had nothing chosen near Barstow, so
the nearest stop to a bed at mile 340 was Seligman at 607, and the itinerary
read Seligman, sleep in Barstow, back to Seligman for the Snow Cap at 02:28.

That is the second wrong rule in a row for the same line of code. "Last stop
strictly before the bed" refused to place anything; "nearest stop" placed it 265
miles backwards. **The rule is nearest WITHIN 45 MILES**, which is the same
`BED_REACH` the phone's `lodgingFor()` has always used, so the two views finally
agree on what "near" means. Nothing within reach now refuses with the reason and
names the town to add a stop near.

**The guard is in `build()` as well as in the click**, because the click only
stops new mistakes and Kevin already had a bad anchor saved. A night whose bed is
further than `BED_REACH` from its stop keeps the night, drops the place, and says
`"Flying J Travel Plaza is 265 miles from here, so this is not a night there."`
So existing plans heal themselves on load rather than needing to be re-entered.


**Session 32** — A bed is the night. 1.17.4.

Kevin added a Flying J as a place to sleep, and then: *"I have no way of
actually clicking on it and adding it to the trip and then adjusting how long I
will be there."* He was right, and the gap was mine. Beds went into
`store.custom` with `kind: 'lodging'`, the pool filtered lodging out, and
`build()` filtered it out again, so a bed sat in the "Your beds" list doing
nothing at all. Meanwhile the planner's night was a bare duration with no place
attached. The two concepts never met.

**A night can now name where it is spent.** `store.sleeps[stopId]` is EITHER a
plain number of minutes, which is every night written before this, OR
`{ m, at }` where `at` is a lodging stop id. Both shapes are read in `store.js`
and in `build()` and nowhere else, so nothing above them has to know. Verified
that a legacy number-shaped night still loads and can be upgraded in place by
naming a place.

**Clicking a bed places the night.** You do not have to work out which stop it
hangs off; the bed's own mile does that. The first rule I wrote was "the last
stop strictly before the bed", and it was wrong on the very first real case: the
Flying J at Barstow projects to about mile 340 and Calico is at 352, so there
was no stop before it and the click silently refused. Nobody sleeps first and
sees the ghost town after. **The anchor is the NEAREST stop**, and you double
back to the bed.

Clicking the bed again removes the night. A select on the night moves it to a
different bed or detaches it, in which case the night survives as a plain
duration. Deleting a bed leaves any night it held as a duration rather than a
pointer to nothing.

**A bed not on the current road is shown but disabled**, labelled "not on this
road", rather than being hidden — a bed vanishing when you swap the route reads
as data loss.

Note: `flash()` was already taken by session 29 for relabelling a button, so the
one-line complaint above the itinerary is `gripe()`.


**Session 31** — The cache could hand you new JS with old CSS. 1.17.3.

Kevin sent a screenshot of the new "Add a place" form rendering as raw HTML,
labels inline, no segmented control, nothing styled. The code was correct and
the deployed site was correct: loading it fresh, `.ed` computed `display:flex`
and `.f` computed `column`. What he had was **the new `desk.js` paired with the
previous deploy's `desk.css`**, which contains none of `.ed`, `.f` or `.seg`, so
the new markup fell back to browser defaults while the rest of the page looked
fine.

**The cause was `networkFirst`'s 2,500 ms timeout, and every asset ran that race
on its own.** On a slow but working connection `desk.js` could come fresh off
the network while `desk.css` timed out and came from the previous version's
cache. That is the worst split available: the new code runs and emits markup
nothing styles, so the page looks broken rather than looking old.

**Code now gets a 15 second timeout, data keeps 2,500 ms.** Not an infinite wait
for code, which was the first attempt and was wrong: hanging forever is exactly
the wrong failure on a weak or captive-portal connection, which is where this app
has to work. Fifteen seconds makes two code assets straddling the boundary
vanishingly unlikely while keeping the graceful fall back to cache.

**`skipWaiting` was deliberately left alone.** The obvious reach is to have the
new worker claim immediately, but `sw.js` says in a comment that auto-takeover
used to swap code under a running session, which is why updates are a button in
Trip instead. That decision stands; it was never the cause here.

Note for anyone hitting the stale form once more: the fix ships in the worker,
so a browser still holding the old one needs one manual clear. Unregister the
worker and drop the caches from the console, or use the update button in Trip.


**Session 30** — Your own places, on the desktop planner. 1.17.2.

Kevin: *"In milepost, I have no way of adding custom stops to the planner on
desktop."* True. `desk.js` read `store.custom` and rendered it, but there was no
way to create one there, so the only route in was the phone.

**The editor writes through `store.addCustom`, the same call the phone uses**, so
a place added at the table is the same object in the car and it syncs. Two rules
came with that, both load-bearing:

- **A custom stop must carry real route ids.** `buildRoute` filters on
  `s.routes.includes(route.id)`, so a stop with an empty or wrong `routes` array
  is silently filtered straight back out and simply never appears anywhere. The
  desktop puts it on every road of the currently selected leg, matching the
  phone's `legRouteIds`.
- **Lodging costs no detour and no dwell**, because it ends a day rather than
  interrupting one. Those two inputs disable when you pick "where you sleep".

Coordinates can be typed directly as well as searched, which the phone does not
offer. That is deliberate: at a table you are usually copying a latitude and
longitude out of something else, and Nominatim cannot find a numbered BLM
dispersed site at all.

**Three bugs, all found by building it:**

1. **`store.addCustom` did `Number(c.dwell) || 60`.** Zero is falsy, so every
   deliberate zero-minute dwell silently became an hour. It never showed up
   before because the phone only ever offered 30/60/120/240 and a bed took a
   separate path. Now that you can type a number, it bit immediately. Fixed to a
   finite check.
2. **The save button computed `disabled` at render time.** The form is
   deliberately rendered OUTSIDE `draw()` so that rebuilding the itinerary on
   every keystroke cannot destroy the field under the caret, which also means
   typing never re-renders the form. So the button read a draft that had not
   caught up and stayed dead however much you filled in. It now validates on
   click and marks the offending field, the way the phone does.
3. **Empty town and state rendered as a bare comma.** A place added by pasting
   coordinates has no town, and `", · 3h 26m to get here"` is not a location. A
   `place()` helper joins whatever exists and drops the separator otherwise.

**The pool row is now a div holding two buttons.** A button inside a button is
invalid HTML, and the edit control has to be clickable independently of the
toggle. Beds get their own short list under the pool, because the pool filters
lodging out and they would otherwise be unreachable to edit.

**This landed as a rebase onto sessions 28 and 29**, which had been pushed in the
meantime and touched the same files. Two things to know about the resolution.
The itinerary row's "how long" inputs are session 29's editable dwell, not mine;
my change to that same line was only the empty-town fix and it rides on top.
And **session 29 did not carry the `dwell: Number(c.dwell) || 60` fix**, because
it was written before this branch existed, so that bug came back on the remote
and is fixed again here. If it reappears a third time, that is why.

**Session 29** — Saved plans, and the export. 1.17.0.

Kevin: *"I want a way to create a spot list for a route, and then save it. And
then make another one for the same route."* Then: *"And then be able to export
them."* Asked what the export was for, he said: **"To give to AI to help with
and to send."**

**A plan is a snapshot, and the live editing surface did not move.** `chosen`,
`sleeps` and `dwells` stay exactly where every module already reads them; a plan
is copied out of them and back in. Nothing above the store had to learn what a
plan is, and an unsaved plan is simply the working state, the way it always was.
A plan belongs to a **route id**, because "the same list on a different road" is
not the same list — which stops exist depends on which way you go.

A plan captures the WHOLE itinerary — ticked stops, placed nights, dwell
overrides, and the departure date and time — which is why `departure`/`departAt`
moved into the store. They were living in the DOM inputs, so two plans could not
have disagreed about when you leave. Still never committed to the repo.

`planIsDirty` compares normalised strings, not raw `JSON.stringify`: key order
is not meaning, and comparing objects directly reported every freshly-loaded
plan as an unsaved edit.

**The export is Markdown, and it carries the REASONS.** A row saying "Meteor
Crater 08:19" is data; a row saying it shuts at 17:00, that you are there 90
minutes, and that Flagstaff at 6,909 ft has to be crossed at midday is a thing
something can help you with. So the file leads with the two facts a reader
cannot infer and will otherwise get wrong — that **times are local to each stop
across three zones**, and that **the 65 mph is computed per segment and is not a
setting** — then the problems, then a table per day with the notes underneath.

The notes go *underneath* because a markdown table has to be contiguous. The
first version interleaved each stop's warnings between the rows, which split one
table into a run of one-row tables that render as garbage. Verified by parsing
the output back and counting broken tables, not by looking at it.

Copy puts it on the clipboard (for pasting to an AI) and download writes a `.md`
(for sending). Copy falls back to a download when the clipboard refuses, which
it does often enough that failing silently would read as a broken button.

**`tools/bundle-artifact.mjs` NOW KNOWS THE APP HAS TWO ENTRY POINTS.** Its
audit had been failing since session 26 — `winter.js`, `itinerary.js`, `desk.js`
and now `export.js` were all "missing from MODULES". They were not missing.
They are the **desk.html graph**, and the artifact's shell markup is
*index.html's* markup, so desk.js — which calls `boot()` and immediately queries
`#leg` — would have thrown at load if it were bundled.

The fix is `DESK_ONLY` beside `MODULES`, and an audit that checks four things
instead of one:

1. the bundled graph is complete and ordered (as before);
2. **no bundled module imports a desk-only one** — that is the dangerous case,
   because it means the desk graph has leaked into the phone app and the bundle
   really would die at boot;
3. every desk-only module's own imports resolve to one list or the other, so a
   file it needs cannot vanish just because this bundle does not build it;
4. nothing on disk is unaccounted for, **and nothing listed is missing from
   disk** — checked first, or the reads in 1–3 die with a raw ENOENT instead of
   saying what is wrong.

Verified by deliberately breaking it four ways and confirming each produced a
clear message, then that it built clean again. Do not "fix" a future audit
failure by adding the file to `MODULES` without checking which entry point it
belongs to.

**The artifact was also silently mojibaking every `·` into `Â·`.** The generated
HTML had no `<meta charset>`, and this file gets opened from disk as often as
over http, where there are no headers to guess from. index.html always declared
it; the artifact never did. Added, along with the viewport meta, and confirmed
zero mojibake across all five tabs with the app actually running.

**Session 28** — Timezones, speed off the road, and how long you'll really be
there. 1.16.0.

Kevin, on the planner: *"One thing I dont like about that planner is I set the
mph. But that varies so much."* Then: *"is this all taking timezones into
account?"* It was not, and that was the worse of the two.

**THE TIMEZONE BUG — the clock never left California.** `winter.js` localised
the *sun* correctly, and `hours.json` is local by definition. But `itinerary.js`
ran one counter of minutes from the trip's first midnight and never shifted it,
so every arrival was in DEPARTURE-local time for all 2,643 miles — and was then
compared directly against a sunset and an opening time that were local to
wherever you actually were.

Proved by running the real `build()` in Node rather than reasoning about it.
Discovery Place, Charlotte: `arriveAt "13:09"`, hours 09:00–16:00, `ok: true`,
zero flags. Charlotte is EST, three hours from Modesto. You arrive at 16:09 and
it shut at 16:00. **The error was 0 in California, +1 in AZ/NM, +2 in TX/OK/TN,
+3 in NC — and always optimistic, so it promised open doors that were locked.**

The fix keeps two clocks and says so in the code: `clock` stays the absolute
monotonic axis, because durations only mean something in one frame; everything
you *read* goes through `localOf(abs, tz)`. Every clock face, every hours
comparison, every sunrise, and the date the weekday is read off — that last one
matters, or "closed Sundays" fires on the wrong day near midnight.

`guessTz = round(lon/15)` was wrong at 5 of 15 checkpoints (Kingman, Amarillo,
OKC, Knoxville, Asheville) and was only saved by `nearestRisk` borrowing a real
`tz` from `winter.json` — which meant **a stop's timezone was being inferred
from how near it was to a snow hazard.** Now every waypoint carries a real `tz`
and `route.js` owns `tzFor(state, lon)`. Tennessee is split on the Cumberland
Plateau at −85.5, which is why it cannot be a plain state lookup: Nashville is
Central and Knoxville is Eastern. Verified in the running app — the hour jumps
land at CA→AZ, NM→TX and *inside* Tennessee, and correctly do NOT land at
AZ→NM (Arizona keeps no DST) or AR→TN (Memphis is Central).

**SPEED NOW COMES OFF THE ROAD.** One mph for 5,900 miles was wrong everywhere
at once. Each waypoint carries `limit`, the posted limit on the segment leading
into it, plus `urban` where the road crosses a metro. `driveMinutes(a, b,
route)` integrates across whatever segments a span crosses — which is what makes
a custom handful of stops still cost the right time, since the road is priced by
the road and not by which stops are ticked. `mileAfter()` is the inverse, for
the day-splitter, and it round-trips exactly.

Two constants, both documented at the definition: `REALISM = 0.94` separates the
sign from the average (traffic you can't pass, grades, and the fuel stops that
are nobody's `dwell`), and `METRO_MIN = 12` charges a city in MINUTES rather
than mph, because Houston doesn't make the 400 miles either side slower — it
takes twenty minutes out of your day as you cross it. Whole-route average comes
out at **64.9 mph**, and the planner now *shows* that number instead of asking
for it. The mph box is gone. `plan.js` and `ui.js` were converted too, or the
phone would have kept answering 62 while the desktop said 65.

**DWELL IS EDITABLE.** Kevin: *"will I really be at the Grand Canyon, South Rim
for 2 hours and 30 minutes?"* The seeded number is a research guess. `dwells` in
the store mirrors `sleeps` — minutes keyed by stop id, so it survives a route
swap — with one difference that matters: **zero is a legitimate answer** (drive
past and look), so absence and zero are different and removing an override is
`clearDwell`, never setting it to nothing. `buildRoute` applies it, which means
`stopCost` and every consumer get it for free. The row shows the control under
the place, and a `reset` link back to the researched figure once you've changed
it. The `ui.js` route cache stamp had to grow to cover dwells, or an edit would
land in the store and the cache would keep serving the old answer.

Note for whoever is next: `data/route.json` now carries `tz`, `limit`, `road`
and `urban` on waypoints. They were generated by rule, not researched one by
one — the tz values are exact, the limits are posted rural limits per road per
state, and the one blend is Amarillo→OKC at 72 because that single segment
spans the 75/70 state line with no waypoint to break it at.

**Session 27** — Sleep is placed by hand, and the planner stopped inventing
days. 1.15.0.

Kevin, on the desktop planner: *"I dont need a lodging section. I just need to
add sleep and set a custom time to put wherever I want."*

**The old day model was wrong and it was wrong quietly.** `itinerary.js` broke
the day by itself the moment the clock ran past dusk, then resumed at the next
morning's crossing window. It looked tidy and it printed a schedule that was
not the trip: a bedtime nobody chose, in a town nobody picked. Worse, it hid
the thing you actually want to see — drive to 02:00 and it silently folded that
into a day break instead of saying so.

**Now: a day ends where you put a sleep, and nowhere else.** Every stop in the
itinerary has a `+ sleep here` under it, revealed on hover. A night is a
DURATION in hours and minutes, not a place and not a hotel. The clock runs
straight through everything else.

- **`store.sleeps`** — minutes asleep keyed by the stop you sleep AFTER. It
  hangs off the stop so it travels with the plan when the road is swapped and
  cannot drift to a different point on the map. Deleting the key is how a night
  is removed, so a zero-length sleep can never sit in the plan pretending to be
  one. It rides the existing `snapshot()`, so it syncs to the phone for free.
- **The calendar now comes from the CLOCK, not from a day counter.** This was
  the subtle one. `dayFor()` used to take a day index, so any day break advanced
  the date by exactly one. With nights placed by hand that breaks in both
  directions: a two hour nap must not move the calendar, and an eight hour night
  starting at 22:00 must. Deriving the date from `floor(clock / 1440)` handles
  both. Verified against a scratch plan: a two hour nap holds the date, a nine
  hour night rolls it one.
- **Winter did not go away, it changed from a rule into advice.** Wake before
  the road is worth driving and the night says so in the terms that made you
  care: *"Back on the road at 05:04, but Grand Canyon Village is not normally
  clear behind the plows until 09:00."* And under five hours gets *"2h is a nap,
  not a night."*
- **Night driving is flagged instead of hidden.** Any stop reached after dusk or
  before first light now says so, with both times.

**Fixed while in there, all three found by building it:**

1. **`bestWindow` was reading the sun off the day's STARTING position**, so
   "after dark" at the Grand Canyon and in Houston resolved to the same minute —
   the exact error the function's own comment warns about. It now takes the sun
   at the stop, on the day the clock has reached.
2. **Every store mutation redrew twice** (the `change` listener plus an explicit
   `draw()`). Harmless for years; the moment a number input had to survive a
   redraw it ate the caret on the second pass. The explicit calls are gone.
3. **`pace.hoursPerDay` was dead** — assigned in `build()` and never read, while
   `desk.js` dutifully passed `8`. A day-length budget does not exist in this
   model at all now. Removed.

**Still open, not touched this session:** the departure input in `desk.html`
carries a hardcoded date as its `value`. That is a travel date sitting in a
public repo, against the rule in CLAUDE.md, and it should read `store.departure`
the way the phone does. Left alone because it is a behaviour change Kevin has
not called. (Do not paste the date into this file when fixing it.)


**Session 26** — The desktop planner, and the two data layers under it.
**Read this before touching planning.**

Kevin's spec, verbatim: *"I want to place the order of places and it calculates
how long it will take to get there and how long I am expected to be there. And
there is an overall trip time, and then each spot says when I should arrive to
it. And it gives me information of opening time, closing time, and optimal time
to be there."*

**`desk.html` + `js/desk.js` + `css/desk.css` — a SECOND VIEW, not a second
app.** index.html is for the road: one hand, moving car, no signal. desk.html
is for the table: deciding which of ~100 stops are in and when you reach each.
It imports `store.js`, so it reads and writes the SAME plan as the phone and
syncs through the same Firestore document. **That shared store is the contract
between the two views** — change its shape carelessly and they stop agreeing.
The engine (route, plan, store, map, darksky, winter, itinerary) has zero DOM
references; all the phone-shaped assumptions live in ui.js and app.js.

**`data/winter.json` + `js/winter.js` — crossing windows.** Kevin corrected the
framing and he was right: *"It is best to assume it will snow there. The whole
point is that I drive during the day after snowplows and not before."* So this
does NOT model storm duration. It models TIME OF DAY: `plowedBy` is when each
risk point is normally clear behind the plows, and the window is the later of
that and first light, closing at dusk. **Sunrise is computed, not stored** —
the departure date is not settled and the route crosses four timezones, one of
which keeps no DST (Arizona) and one of which is Central despite being in
Tennessee (Monteagle). Validated against first principles: day length matches
theory to under a minute at five points. A first attempt folded the longitude
term in twice and was seven hours out in a way that still looked like a time.

**Finding: daylight binds, not the plows.** Out west the roads are clear by
07:00-08:00 but the sun is not up enough until 07:43-08:16, giving about
**8¼ usable hours a day**. That, not the mileage, is what makes the schedule
tight. Amarillo is the exception where plowing binds (10:00) because TxDOT
brines rather than plows and ice needs sun on it.

**`data/hours.json` — opening hours, closing hours, and `best`.** The stops
carried closures as prose in their `winter` text, which a person can read and a
planner cannot. This is the same facts as data. **A stop MISSING from this file
is UNCHECKED, not "always open"** — the planner says so rather than inventing
hours. Roughly half the list is checked; the rest were never verified and must
not be guessed. `best` is a word (dark/golden/morning/early/lunch/evening) that
`bestWindow()` turns into a clock using the date and place, because "after
dark" is 17:16 at the Grand Canyon in December and another hour in Houston.

**`js/itinerary.js` — the clock.** Give it a route, chosen ids, a departure and
a pace; it walks the road and returns arrival and departure times, the hours
for that weekday, and what is wrong. **Order is NOT hand-arranged**: stops sit
on a road with one direction, so the order is `mile` along the route. What you
choose is which stops are in and how long you linger. Two bugs fixed while
building it, both worth not repeating: floating point down a 6,000-mile chain
produced arrival times like `09:33.413`, and the day-break test compared
`arrive % 1440 > shut`, which silently accepted anything rolling past midnight
because a 02:23 arrival is a small number.

It immediately found seven real conflicts in the current plan, including
arriving at Puebla Sunrise at 15:15 when it shuts at 15:00, and at Saborcito
Nica 2h 42m before it opens. 1.14.0.

**Session 26** — True offline (1.13.0). Kevin: *"Let's give it a true offline
mode."*

**The fonts are vendored.** They were the last thing the app could not cache:
the service worker ignores cross-origin requests by design, so the Google Fonts
stylesheet and its woff2 files were always fetched live, and in the Mojave the
whole app fell back to Helvetica. `tools/vendor-fonts.mjs` pulls the four latin
faces into `fonts/` (97 KB total) and writes `css/fonts.css`. Both families are
SIL OFL 1.1, so redistributing them in a public repo is fine; `fonts/OFL.txt`
records it. The artifact bundler inlines them as data URIs, so **the published
bundle now has zero external asset requests** — only the outbound Search and
Navigate links, which are meant to leave.

**There is an answer to "will this work with no signal" now.** Trip has an
Offline line. `sw.js` answers a `CACHE_STATUS` message with how many of its 34
shell entries are really in the cache, and the line says either that everything
is on the phone, or how many parts are still missing.

**Two bugs found by building it, both mine, both worth remembering:**

1. **`navigator.serviceWorker.ready` never settles when nothing is registered.**
   It does not reject — it hangs. The Offline line sat on "Checking…" forever on
   exactly the phones that had no cached copy, which is the case it exists to
   report. **Use `getRegistration()`, which resolves promptly with undefined.**
2. **I moved `CACHE` backwards**, v31 to v27, while bumping the version. Old
   caches would not have been cleaned and the update button would have gone
   wrong. It only ever goes up — check the current value before editing it.

**Environment limit worth knowing: the browser pane refuses to register service
workers at all** — `sw.js` fetches 200 and `register()` still fails with
"unknown error occurred when fetching the script". So the worker cannot be
tested by driving the app here. It was tested instead by running `sw.js` in a
Node VM with stubbed globals and driving the `CACHE_STATUS` handler against a
fake cache: full, two missing, empty — all three correct. A separate check
cross-references `SHELL` against the repo in both directions, which matters
because **one bad path makes `addAll` throw and then NOTHING caches**. 34
entries, none missing, nothing in the repo left out.

**Still not done, and it is not code:** nobody has driven with this. What's Next
has only ever run on a simulated fix.

**Session 25** — The light pollution map, third attempt, after Kevin called
the first two useless. **Read this before touching the sky layer.**

What he actually asked for, in his words: *"It should read like a heat map
within 30 minute driving time from the route. This way I can pull off the road
and sleep in a no light polluted area."*

**What failed, so nobody rebuilds it:**
1. **Bortle zones as filled polygons.** 45 of 60 rendered under 12 pixels
   wide. Specks over the routes and pins. Cause: an 85-mile corridor clip cut
   contiguous regions into slivers, and the size floor was far too low.
2. **Darkness drawn along the route line.** Readable, but it answers the wrong
   question — *you cannot sleep on the interstate*. A stripe on the road says
   nothing about where to pull off. This was me redesigning the request
   instead of repairing it.

**What ships now: a raster.** `data/darksky.png`, one image drawn under the
roads, covering everything within 25 miles of the route (30 minutes at back-
road speed). Brightness is a continuous field, and a 25-mile band contoured
into shapes is all slivers, so it does not become geometry at all. It stays
sharp at every zoom because the map already re-bakes its viewBox.

- **24 KB.** A smooth gradient encoded 3.4 MB, which is too much to cache on a
  phone for an offline app. Nine flat bands, one per Bortle class, as a PNG8
  with a transparent index. Banded also reads faster for "is this dark".
- **A legend.** It was called unreadable twice before it had a scale to read
  it against. The key lives in the tab markup, and the sky toggle deliberately
  does NOT rebuild the tab (so the map never jumps), so `app.js` shows and
  hides the key by hand next to the button. Change one, change the other.
- **Per-stop readings are now exact** — sampled from the source raster at each
  stop's own coordinates rather than by polygon containment, and they carry
  the mag/arcsec² figure. Vegas Strip Bortle 9 (16.22), Memphis 8, Grand
  Canyon 2 (21.89), Copper Breaks 2 (21.94) — which matches its Gold-tier
  dark sky park certification, an independent check that the numbers are real.

Rebuild with `scratch/heatmap.py`. The 3 GB source raster is not in the repo.
**Extraction gotcha:** the script skips extracting when the .tif exists, so an
interrupted extract leaves a truncated file that fails as "corrupted tile" —
delete `wa/` and re-extract whole. 1.12.0.

**Session 24** — The canyon road, and the sky layer redrawn after Kevin called
it unreadable.

**The canyon road** is now its own option on leg 1 (`leg1-canyon`) and leg 3
(`leg3-canyon`). Instead of driving the 60 miles from Williams to the rim and
the same 60 back, it goes THROUGH: in at one entrance, along Desert View Drive
past Lipan, Moran and Grandview, out the other side. Leg 1 runs it west to
east (Williams > village > Desert View > Cameron > Flagstaff); leg 3 runs it
east to west. **Checked against the real numbers**: the loop is +128 miles
over I-40, the out-and-back is 122 — within six miles, so it genuinely costs
the same and repeats nothing. Desert View at 7,438 ft carries a snow risk
note: it is the piece of the park that closes first, and NPS shuts Desert View
Drive for winter weather while the south entrance stays open. The plain
interstate is the fallback.

**New in the data model: `detourBy`.** A stop can cost different time on
different roads — the Grand Canyon is 60 minutes off the interstate from
Williams but 3 minutes off the canyon road, because there the rim IS the road.
One stop id either way, so crossing it off still crosses it off everywhere.
Grand Canyon 4h30 -> 2h36, Sunset Crater 3h16 -> 2h42 (US-89 is the way
through, and the Wupatki loop road leaves and rejoins it).

**The sky layer was wrong and is redrawn.** Painting Bortle zones as filled
areas put 45 polygons under 12 pixels wide on the map — specks over the routes
and pins. The numbers were right and the rendering was useless, which is what
comes of validating data and never looking at the screen. **Darkness now rides
the road**: the active route wears a dark casing, heavier where the sky is
darker, because "where along my road is it dark" is a property of the line and
not of the country. Short flickers are smoothed out — a stretch must run about
33 miles before it earns a mark. 60 polygons became 7 segments. 1.11.0.

**Session 23** — The light pollution map, and the research job `darksky.json`
had been holding since it shipped empty. **Source: Falchi et al. 2016 World
Atlas of Artificial Night Sky Brightness** (GFZ, doi:10.5880/GFZ.1.4.2016.001),
684 MB zip, no login. The licensing note in the old comment was half right:
the trap is not CC BY-NC, it is the README inside the archive, which says
further distribution and commercial use are both prohibited and requires
citing two references. Both citations are in `source`. **Kevin was told the
repo is public and that publishing derived rings is a grey area, and chose to
push it.** The alternative, if it ever needs to be undone: VIIRS from NOAA/EOG
is public domain but needs a free account to download.

Pipeline (scratch only, not in the repo): crop the 3 GB raster to the
corridor, artificial mcd/m2 -> mag/arcsec2, threshold to Bortle, contour with
skimage, simplify, clip to land. 60 zones, 1,453 points, 72 KB.

**Four bugs caught by validating instead of trusting the output. Any rebuild
must keep all four fixes:**
1. Naming and hole-testing by centroid is wrong here — corridor-clipped bands
   are long curves whose centroid falls outside themselves. It rejected 100%
   of zones.
2. `find_contours` returns CLOSED rings (first point == last). Feeding that to
   Douglas-Peucker gives a zero-length baseline, every point measures zero
   distance, and the ring collapses to 2 points and is dropped. Simplify as
   two open halves.
3. Holes must be filled before contouring or a bright city inside a dark
   region comes back as its own contour and is painted AS IF DARK. The cost is
   that bright pockets are not cut out, which `source` states.
4. **The atlas covers the sea.** Open ocean is genuinely dark, so three zones
   landed in the Gulf of Mexico, two of them Bortle 2 — the best sky on the
   gulf route, 40 miles offshore. Masked to `usa.json`'s outline.

Two facts about this trip: **there is no Bortle 1 anywhere on the corridor**
(darkest cell 21.98 against a 21.99 threshold), and **Bortle 4 covers 91% of
it**, so drawing it is a flat tint over everything and it is skipped. The map
carries Bortle 2 and 3.

Also wired `darksky.at()`, which was written for this and never called: each
place sheet now gives its Bortle class in plain words. The zone NAME is
deliberately not shown there — one Bortle 3 zone spans several states and gets
named after an arbitrary town inside it. 1.10.0.

**Session 22** — Devil's Rope is out for good. It is closed November through
February, so it cannot be visited on this trip, and a stop that cannot be
reached does not belong in the app regardless of which list it came from.
**The rule, stated properly: the list decides what is a candidate; a hard
seasonal closure across the travel window decides what ships. When those
conflict, say so and let Kevin call it — do not quietly drop it and do not
quietly keep it.** 96 stops. 1.9.2.

**Session 21** — Three things Kevin caught, all mine.

**1. The low road never belonged.** `leg1-low` was never in any pool doc — it
was invented as a weather bailout and survived two "remove everything not on
my list" passes because it was justified rather than checked. Its only stops
were ones every other road already reached. Gone; leg 1 is the Route 66 road
and the southern line.

**2. Eateries showed grey and did not count.** The cause was `seeded`, a
one-time boolean. The app seeded a plan on first ever run and never again, so
every stop added afterwards arrived unticked. The old placeholder list was
almost entirely sights and the pool REUSED those ids (grand-canyon,
cadillac-ranch, beale-street...), so sights stayed ticked while the genuinely
new ids — overwhelmingly the restaurants, which the old list barely had —
came in grey. Replaced with `seededIds`, the set of ids the seeder has
already ruled on: it runs every boot, acts only on ids it has never seen, so
a new pool arrives ticked and anything deliberately unticked stays unticked.
**Any future pool needs no special handling.** Verified against a planted
old-format store: 22 of 25 eateries tick (the three left grey are the 3h+
ones, which is what suggestStops intends).

**3. Devil's Rope Museum is back.** It is on the leg 1 list, and it was cut
on my own judgment because it closes November to February. Kevin's rule is
that the list is the app; the closure belongs in the winter note where he can
see it and cross it off himself, not in my head. 97 stops, matching 97 doc
entries exactly.

Audit run this session: every entry in all three pool docs is present, no app
stop is absent from the docs, and nothing is silently dropped by MAX_OFF on
any road. 1.9.1.

**Session 20** — The leg 3 pool landed, and the trip is whole: all three legs
are Kevin's lists, nothing else. Leg 3 replaces the old placeholder roads
entirely with three route options: **The road home** (I-45, US-287,
then leg 1's I-40 in reverse), **The Waco line** (TX-6 through Waco, for the
mammoths, at the price of the Sam Houston statue), and **The Vegas
diversion** (north at Kingman for Hoover Dam, the Strip and Seven Magic
Mountains, rejoining at Barstow, +4 hours, and it forfeits Oatman).
8 new stops; 33 leg 1 corridor stops from Amarillo westward joined leg 3
under their existing ids, so marking one seen strikes it on both legs, which
is what Kevin asked for. Ignored by instruction (on no list): Big Texan,
Tyler's, the livestock auction, Acoma, the borax mine, Tehachapi Loop,
Barstow's Route 66 museum. Research: Waco Mammoth is CLOSED New Year's Day.
Valley of Fire's west entrance is closed Mon-Thu through 2026, enter from
SR-169. Seven Magic Mountains is confirmed standing through the trip. La
Chavala Linda is closed Monday, opens mid-afternoon weekdays. Copper Breaks
is $3. Hoover crest walk is free 5am-9pm with free Arizona-side lots.
US-287 at Childress carries an ice risk note. **Bug fixed on the way in:**
the store (and its Firestore copy) remembered route ids that no longer exist
(leg3-i10) and the app crashed at boot; `legChoice` in ui.js now falls back
to the leg's default route and heals the store. 96 stops. 1.9.0.

**Session 19** — The leg 2 pool landed, same contract as leg 1. 21 stops,
Mooresville to Houston, all verified this session. What the research changed:
Gator Country is $15 each, not the pool's $30. The Birmingham Civil Rights
Institute is closed Sunday AND Monday, not just Monday. Eagle's is closed
Monday and Saturday, open Sun/Tue-Fri 10:30-3:30. La Carreta runs Thursday
to Sunday. El Güegüense is at 6403 W Airport, 3pm weekdays, closed Monday.
Marshall's Wonderland of Lights historically ends Dec 28-30, flagged to check
against the drive date. Bellingrath's lights run past New Year's with timed
tickets. Route work: both leg 2 options now share the real I-85 start
(Gastonia, Spartanburg, Greenville, Commerce), Atlanta carries an ice risk,
and **the inland run goes down US-59** (Marshall > Nacogdoches > Lufkin >
Houston) instead of the old placeholder's 200-mile Dallas dogleg — that is
the road that serves Caddo Lake and Marshall, and it is the ~1,150 mile
figure the pool quotes. The gulf run gained Lafayette for waypoint density
(the leg was measuring ~4% light). Bookings added: Caddo boat tours,
Bellingrath timed tickets. Georgia Aquarium now sits on both leg 2 bands and
leg1-south. 88 stops in the app, all from Kevin's lists. 1.8.0. Leg 3's pool
is the remaining gap.

**Session 18, second pass** — Kevin's rule made explicit: **if it is not on
his list, it is not in the app.** All 31 remaining old placeholder stops are
gone, legs 2 and 3 included (French Quarter, Space Center, Carlsbad, Hoover
Dam, the whole set), with their bookings and orphaned normals. The app holds
exactly the leg 1 pool, 67 stops, nothing else. Legs 2 and 3 are empty and
stay empty until Kevin hands over their pools, the same way leg 1 arrived.
Their day splits still compute from waypoints. Georgia Aquarium was on the
list, so it stayed, rewritten as the pool's version on leg1-south. 1.7.2.

**Session 18** — Kevin's fixes on the pool. (1) Leg 1 is now ONLY his list:
the twelve old low-road stragglers (Joshua Tree through Sixth Floor) lost
their leg 1 membership, they live on leg 2/3 where they belong, and Fort
Worth Stockyards is gone outright. (2) **Map blur fixed.** The stage raster
was CSS-scaled and left stretched at rest; now every settle repaint bakes the
visible box into the SVG viewBox at panel size and resets the transform, so
the map is vector-crisp at any depth. The CSS transform only carries the live
gesture delta. `baked` in app.js is the state the SVG was last painted for;
it resets on mount because the tab redraw replaces the SVG. Coordinate output
went from one decimal to three, one stage unit is ~4.4 km so tenths jitter at
depth. (3) **Every pin shows.** Stops sharing a doorstep (Beale and Dyer's
are 11 metres apart, they can never separate by zoom) spread into a small
ring in screen units, which dissolves when real distance takes over. Labels
anchor to the spread position. 1.7.1.

**Session 17** — The leg 1 master pool landed. Kevin handed over a 68-stop
researched pool (Modesto to Mooresville) and answered the open questions:
Mooresville, tight schedule, Android Auto and fuel planning both dead. What
went in:

- **`data/stops.json`**: leg 1's placeholder list replaced wholesale by the
  pool, 66 stops. Every stop re-verified this session: hours, winter closures,
  prices, coordinates. Ids reused where the stop already existed
  (`grand-canyon`, `cadillac-ranch`, `dollywood`...) so notes and seen-marks
  survive. The pool's costs are round-trip, the app's `detour` is one-way, so
  every pool number was halved on the way in. Old low-road-only stops
  (Joshua Tree through Fort Worth) kept, the low road was outside the pool's
  scope. Cut from the pool: **Devil's Rope Museum**, closed November through
  February, it cannot be visited on this trip. Cut with the old list:
  Biltmore, Graceland, Sun Studio, Ryman, OKC Memorial, Hot Springs,
  Mount Mitchell, Big Texan, Pops 66, El Morro, Lowell, Standin' on the
  Corner, Sandia Tram, Tehachapi Loop. If Kevin wants any back, say so and
  they return.
- **`data/route.json`**: leg 1 ends at Mooresville now (Asheville > Hickory >
  Statesville > Mooresville), Raleigh placeholder gone, and there is a third
  option, **`leg1-south`**: same road to Nashville, then I-24/I-75/I-85 through
  Chattanooga and Atlanta, around the Smokies instead of through them.
  Monteagle Mountain waypoint carries the ice risk. Both leg 2 routes now
  start at Mooresville.
- **`data/extras.json`**: 41 official sites added, 16 new town normals,
  Palo Duro booking (day passes sell out holiday week). Biltmore and Graceland
  bookings removed with their stops.
- **UI**: the Route tab has All / Sights / Eateries chips (66 = 41 sights +
  25 eateries), an EAT tag on food rows, and a four-step time colour scale on
  each stop's cost figure (under 45m green, to 1.5h ochre, to 3h orange, 3h+
  red). The scale is documented as the one deliberate exception to the
  one-signal-colour rule, at Kevin's request. 1.7.0.

Research flags worth keeping: Snow Cap winter hours are Facebook-only rumor,
Edge Craft is Thu-Sat 11-3 and sells out, Arnold's is lunch-or-never, the
NCRM closes Tuesdays, Old Town ABQ's full farolito display is Christmas Eve
only, Blue Swallow shuts Jan-Feb but is lit mid-December, the Parthenon's
HVAC closure ended, it is open again at $15. Naylamp's original Warr Acres
location closed, the live one is 2106 SW 44th St.

**Session 1** — Reviewed Poppy for reusable patterns. Established stack, route
model, winter constraints, public/private split. Built route geometry, day
builder, multi-route data, poster map, five screens, offline shell, 68 stops.
Fixed two bugs found by testing: `closeDay` could snap backward and stall the
plan while silently truncating it, and stops costing more than a full day could
never be placed. Calibrated `WIGGLE` against real road distances.

**Session 2** — Fixed the PWA. The home-screen shortcut opened in a browser tab
because the manifest had no icons: Chrome requires a 192 **and** a 512 to treat
a manifest as installable, otherwise "Add to Home screen" makes a plain
bookmark. Added generated icons, proper manifest fields, and the
`apple-touch-icon` + `apple-mobile-web-app-capable` tags iOS needs — iOS ignores
the manifest for home-screen behaviour entirely, which would have bitten Ada.
Added a first-run install walkthrough. Wrote the Firestore sync layer and
vendored the Firebase SDK with its gstatic imports rewritten relative.

**Session 3** — Firebase done entirely from the CLI; the Claude-in-Chrome bridge
never connected (the extension turned out to be installed in Brave, not Chrome,
and still would not pair). Created `milepost-trip`, Firestore in nam5, web app,
deployed rules. Auth design changed under the billing wall. **Leaked the trip
code into the public repo and fixed it** — see the incident note. Two real bugs
caught by testing: the trip document was written with no `updatedAt`, which
`watch()` requires, so the phones would have silently never synced; and the
cache-first service worker plus GitHub Pages' HTTP caching served stale code
across repeated reloads, so a fix pushed mid-trip might never have arrived.

**Session 4** — Design conversation. Kevin: the app is "very ugly," he disliked
Poppy's look too, wants sleek and uncluttered, "pretend you are Dieter Rams."
Photos cut. Android Auto scoped to riding alongside Maps. Built the clickable
prototype: Rams visual language, transit-diagram route, leg-scoped tabs, place
detail with links and December normals, map with routes and pins.

**Session 22b — the bundler had two hand-kept lists and both were wrong.**

Adding `js/darksky.js` and `data/darksky.json` broke the published artifact in
two ways, and **neither showed up as an error in the app itself** — the live
site was fine throughout, because a browser resolves ES modules and fetches
files on its own. Only the bundle broke.

1. **`MODULES` did not list `darksky.js`,** so `__M['./darksky.js']` was never
   created and `ui.init` died on `darksky.load` at boot. The bundle *parsed*
   perfectly; it just did not run.
2. **The data list did not include `darksky.json`,** so the fetch shim did not
   recognise the path, a real network fetch went out, failed inside the
   artifact, and the Sky button silently never appeared. **This one was
   invisible** — no error, no warning, just a missing feature.

**Both lists are now derived, and the module graph is audited.** The data map
reads `data/` off disk. `auditGraph()` refuses to build if any module imports
something absent from `MODULES`, if a dependency is listed after its importer,
or if a file in `js/` is not listed at all — verified by removing `darksky.js`
from the list and confirming it throws.

**The lesson worth keeping: the artifact bundle is a second runtime, and the app
passing proves nothing about it.** Boot the bundle before publishing, don't just
parse it.

A throwaway artifact with **invented** zones exists so the overlay can be looked
at before real data exists: https://claude.ai/code/artifact/2646e778-848b-4e4a-8f2b-ce9488eb12b3
The shapes are rough boxes and every zone is named "Demo only — not real sky
data". **Do not mistake it for a dataset, and do not copy it into the repo.**

**Session 22 — dark-sky overlay: the framework, with no data in it (1.6.0).**

Kevin may sleep in the car or a tent, and wants to find places along the route
dark enough to see the Milky Way. **He asked for the framework only** — the data
comes after the stops and routes are settled, and it is a real research job.

**`data/darksky.json` ships EMPTY, and the Sky button does not exist until it
has zones.** That is deliberate: the stop list sat here as an unapproved
placeholder for twenty sessions and got treated as real by everyone including
me. No data beats data nobody approved, and a control with nothing behind it is
a lie.

**The colour decision, which is the only real design question here.** Every
light-pollution map in the world is a rainbow — black, blue, green, yellow, red.
This app has one colour and it means "in your plan". So **darkness is drawn as
darkness**: one wash, denser the darker the sky, and the thing you hunt for is
the dark patch. No legend to decode. It uses a new `--sky` token — `#191917` on
the light ground, **`#000000` on the dark one** — so "dark" reads dark in both
themes rather than inverting to a bright blob.

Bortle 1–4 only, at fill-opacity .34 / .24 / .15 / .08. **5 and up is not
drawn** — suburban sky, no Milky Way, so painting it is noise.

- `js/darksky.js` — loads, validates, and a point-in-polygon `at(ll, zones)`,
  which is the primitive a later "next dark stretch is 40 miles ahead" needs.
- The layer paints straight after `mland` and under everything else, so routes,
  pins and labels stay readable on top.
- The toggle repaints the layer only; it never rebuilds the tab, so the map does
  not move under you. Verified the transform is unchanged across a toggle, and a
  30-move pinch is still monotonic with the overlay on.

**The validator is loud on purpose.** Bad zones are dropped and named in the
console rather than half-drawn — a silently wrong polygon is a lie about where
it is safe to sleep. Tested with four deliberate failures: bortle out of range,
**lat/lon swapped**, too few points, missing bortle. All four rejected and
reported. The swapped-pair check matters because every published dataset you
would convert from is GeoJSON, which is `[lon, lat]` — the opposite of this app.

**Unresolved, and it is the research job:** the standard source is the World
Atlas of Artificial Night Sky Brightness (Falchi et al. 2016), a VIIRS-derived
raster, so using it means contouring it into rings. **It is CC BY-NC** — fine
for a personal trip, requires attribution, rules out anything commercial.
Whatever gets used goes in the file's `source` field.

**Session 21 — Firsts removed from Trip, and what a third route would do (1.5.1).**

**Firsts is gone from the Trip tab** at Kevin's call — the counter and the list.
**The `first` flag itself stays**: it is still in `stops.json`, still shown as
"A first" on a place sheet, and still the thing the stop list should be chosen
against. He asked to remove it from Trip, not to stop caring about it. Do not
take this as licence to strip the flag.

**"What do we do if there are several alternate routes?"** Tested rather than
guessed, by serving the app with a synthetic third route bolted onto leg 1:

- The **picker** holds three names on one row at 375px and wraps beyond that.
  Fine.
- The **drawer** lists all three and scrolls. Fine.
- **The map is what breaks.** Every non-chosen route is drawn with the same
  dashed `--ink2` line, so with two alternatives you can see that other ways
  exist but not which is which. Verified identical stroke and dash pattern.

**The fix, when a leg actually gets a third route: draw one alternative at a
time — whichever you are reading about in the drawer.** You are never choosing
between three at once; you are asking "should I go that way instead", which is
one comparison. Rejected: a second dash pattern or a fading scale, because both
make the reader decode a legend, and a legend is decoration.

Not built. Every leg has exactly two routes today, so nothing is broken now.

**Session 20 — choosing the way happens on the map now (1.5.0).**

Kevin: *"this should actually sit in the Map part. So you can visually see the
difference."* He was right, and it exposed the real gap: **the map had never
drawn the alternative at all.** `paint()` was given `selected()` — the chosen
route of each leg — so there was nothing on screen to compare. Adding prose to
the Route tab (1.4.0) had been answering the wrong question.

**Three lines on the map now, three weights.** Other legs faint `--rule2`; the
option you are NOT taking in `--ink2`, dashed; the way you are going solid
`--ink`. Contrast against the land, measured in both themes: 1.4 / 3.6 / 13.7
light, 1.7 / 4.3 / 12.7 dark. The alternative was `--ink3` first and it
disappeared into the ground in dark mode.

**A slim picker in the head**, under the leg selector, on the three leg-scoped
tabs. Mono, no boxes, no rules — a dial, not a second row of tabs. The chosen
one is in the signal colour, which still only means "in your plan".

**The route's case lives in a drawer at the foot of the map**, shut by default:
one line, `Why` on the right. It reuses the `.rtopt` component built in 1.4.0,
so there is one definition of what a route option looks like. Capped at 34vh so
247px of map stays visible while you read — reading and looking are the same act
here.

**Two things done deliberately:**

- **Swapping a route no longer resets the view.** It used to call `resetTf()`.
  You zoom into Arizona to see where the two lines split, tap the other route,
  and refitting would throw that away — the same mistake `resetView()` made on
  every aspect change in session 8. Verified: the transform is byte-identical
  across a swap from either the picker or the drawer.
- **The drawer toggles by mutating its own element, not through `draw()`**, so
  opening it never repaints the map underneath. Verified the SVG is untouched.

**No stop list under the map, and that was a refusal.** Kevin asked for one.
It is the whole Route tab one tap away, and session 7 records him calling a list
under the map "that annoying list underneath it" before it was removed. He took
the argument.

**The Route tab is now only the stops** — the fat route rows are gone and the
first stop sits 82px down instead of 563px, which retires the space problem
1.4.0 created.

**Gotcha for the next agent:** `node --check` parses a file as CommonJS and
**missed a duplicate `const` declaration** in `app.js` that the browser caught
instantly. Check modules with `node --input-type=module --check < file`, or just
load the app.

**Session 19 — the case for each route, which was written and never shown (1.4.0).**

Kevin, on alternate routes: *"that was discussed on having multiple routes in
case of closures or change in plans."* **Swapping always worked** — Route tab,
tap an option, stops/mileage/days/map/header all recompute and it syncs. What
was missing is everything you would need to *decide*.

**Each route in `route.json` carries `road`, `character`, `why` and `costs`, and
not one of them was rendered anywhere.** Zero uses in `js/`. The tab showed
"The low road · 2,984 mi" and nothing about it being the bail-out when Flagstaff
is buried, or that taking it costs you the Grand Canyon and means driving most
of the return route twice. All four are on the Route tab now, for all six
routes. No new data — it was already written.

**The prose sits OUTSIDE the button.** The button stays dot + name + miles;
the detail is a sibling in a `.rtopt` wrapper. Reading about a route can
therefore never swap the one you are on, and the button keeps a sane accessible
name instead of announcing four paragraphs. Verified: tapping the name swaps
(2,771 → 2,984), tapping the prose does nothing.

Grid holds — name, road, character, why and costs all start at x=48, the dot on
the vertical at 24, mileage flush right. `road` is mono because it is a set of
route numbers; the rest is Archivo, with `character` in ink and `why`/`costs` in
`--ink2`. No new colour.

**The cost, and Kevin knows about it:** the two options now take 539px, so on a
375×812 phone they fill the first screen of the Route tab and the transit
diagram starts just below the fold. It was ~110px before. If that reads as too
much, **`character` is the one to cut** — it largely restates `why` — which
brings it to roughly 380px. Cut information, not the feature.

**Session 18 — the stop list is a placeholder, and it is being replaced.**

**Kevin never approved the 68 stops.** They were seeded in session 1 as a
working set and have been treated as real ever since, including by me. He is
building a proper list with a different Claude conversation.

`tools/stops-handoff.mjs` writes **`STOPS-HANDOFF.md`** — the current list plus
the contract a replacement has to satisfy. It imports the real `buildRoute` so
the mileposts are the ones the app shows, not a re-derivation. **Re-run it
whenever the data changes; a handoff with stale numbers is worse than none.**

```
node tools/stops-handoff.mjs
```

What the other conversation needs, and what the doc therefore carries: the
stop schema field by field, that `detour` is **one way** and gets doubled, that
`mile` is computed from `ll` and must never be authored, that anything more
than 140 miles off the route (`MAX_OFF`) is **silently dropped**, that `routes`
must name real route ids, that lodging is an ordinary stop with
`kind: 'lodging'` rather than a parallel system, that a new town name needs a
new `extras.json` normals entry or the stop shows no temperatures offline, and
that nothing dated or personal may go in the data because the repo is public.

**When the new list lands:** replace `data/stops.json`, add `normals` entries
for any new towns, check `sites` and `bookings` for ids that no longer exist,
re-run the handoff tool, and re-bundle the artifact. Route waypoints only need
touching if the roads themselves change.

**Session 17 — both faults fixed, and "been there" now reaches the whole app (1.3.1).**

**One answer to "where am I".** `renderHead` fell back to mile 0 while
`renderNext` fell back to the first unseen stop, so with no GPS the header read
*0 mi in / 0%* directly above *behind you 241 mi / 8.7%*. There is now one
exported `whereNow()` — `whereAmI() || fallbackSpot()` — and both call it.
**If you add a third reader of position, call `whereNow()`, not `whereAmI()`.**

**The Navigate buttons are no longer underlined.** `.links a` set
`text-decoration: none` but `.btn` never did, and "Navigate there" on Next and
"Navigate" in every place sheet are `<a>` tags. Fixed on `.btn` so both, and
anything else using it, are covered.

**"Been there" now shows up everywhere the stop's name does.** It already
updated Route, Trip and the sheet; **Days and the map did not**. Both do now,
and all four use *the same mark*: the name struck through in `--rule2`. No new
colour — the signal colour still only ever means "this is in your plan" — and
no third pin state on the map, which would have been new design rather than the
existing one applied consistently.

`paintMap` now passes a `seen` set into `mapview.paint`, which puts the class on
the label rather than the pin. Note the map only labels what fits at the current
zoom, so a struck-through name appears when you zoom in far enough for that
label to be placed at all. That is the existing collision-avoidance, not a bug.

Verified against the **real app served from source**, not just the bundle,
because the bundle re-stubs geolocation on reload and would have hidden the
no-GPS path entirely: header and body now read 241 / 2,530 / 9% together, and
they move together as stops are marked (341 / 2,430 / 12% after two). Marking
one stop propagates to Route (`st on seen`), Days (`dstop seen`), the map label
(`mlabel seen`, line-through), Trip's "Everywhere you've been" with its date,
and the firsts counter.

**Left alone deliberately, and Kevin should decide:** a seen stop still costs
its time in `buildDays`, so Days keeps budgeting 2h 40m for a park you already
walked. Dropping seen stops from the plan would make the remaining days honest,
but it also reshuffles every day boundary mid-trip and "Day 1 — Modesto →
Barstow" stops being a fixed thing. The header stop count is untouched for the
same reason: it counts what is in the plan, not what is left.

**Session 16 — the app itself, published (`tools/bundle-artifact.mjs`).**

Kevin had never seen What's next with a real position. **The first attempt was
one screen in a display case** — captured DOM in a framed box with a caption and
dead tab bar — and he rejected it flatly: *"it should look like the real app
where I can navigate through it."* He was right. **A mockup of a screen is not
a mockup of an app.**

**`tools/bundle-artifact.mjs` bundles the whole app into one HTML file** and
every tab works. It reads `js/`, `css/` and `data/` straight off disk, so unlike
`prototype/` **it cannot drift** — there is no second copy of anything.

```
node tools/bundle-artifact.mjs out.html
```

**How the ES modules survive.** Each module is wrapped in its own IIFE and
registered in a tiny `__M` map, rather than concatenated: module scope is
preserved so nothing collides, and exports are `Object.defineProperty` getters
so a namespace import (`import * as syncmod`) still sees live values —
`sync.state` is reassigned, and a plain copy would freeze it. Blob-URL or
import-map bundling was avoided because an artifact's CSP may refuse them.
The bundler throws if it meets an `export` form it does not handle, so it fails
loudly rather than emitting a broken file.

**Exactly three things differ from the deployed app, all in the preamble:**
geolocation is stubbed to a fixed fix (35.025 N, 110.560 W — I-40 between
Winslow and Holbrook AZ, milepost 752 of 2,771), `fetch` serves `data/*.json`
from inside the file, and the install walkthrough is pre-dismissed. Everything
else off-network — Open-Meteo, Nominatim, Firestore, `sw.js` — simply fails,
and **the app already degrades for exactly that case**: place sheets fall back
to the `extras.json` estimates, which is the desert behaviour, on purpose.
Firebase is a lazy dynamic import that is never reached without a saved code,
so no secret is anywhere near this.

Verified in the bundle, not just in tests: all five tabs render, leg switching,
route swap (2,771 → 2,984 mi), place sheets, the editor, Trip. **The map
gestures were re-measured as continuous pointer streams** per the session-8
rule — a 20-move drag translates exactly 80/40 with no scale change, a 30-move
pinch ramps monotonically at max frame ratio 1.09, and lifting a finger
mid-pinch jumps by exactly 0. Console is clean apart from the `sw.js`
registration failing, which is caught.

**The two faults found by looking at the Next screen still stand, unfixed:**

1. **The no-GPS state contradicts itself.** `renderHead` uses
   `whereAmI() || { mile: 0 }` while `renderNext` uses `fallbackSpot()`. With no
   position the header reads *0 mi in / 2,771 to go / 0%* while the body of the
   same screen reads *behind you 241 mi / still to go 2,530 / 8.7%*.
   Fix: have the head call `fallbackSpot()` too, or export one `here()` that
   both use.
2. **Two buttons are underlined.** `.links a` sets `text-decoration: none` but
   `.actions .btn` and `.sact .btn` never do, and both are `<a>` tags — so
   "Navigate there" on Next and "Navigate" in every place sheet render
   underlined inside a solid orange button. One line of CSS.

**Session 15 — what's next (1.3.0).**

**Built now, not in December, and Kevin was right to push.** My reasoning for
waiting was bad: you cannot test a driving feature in December. Deferred, its
first real use is at 70mph on I-40 with one bar — and the map saga is what
happens when something only worked in tests. Built now it gets shaken out on
every drive between here and Christmas. Nothing arrives between now and then
that changes the design.

**It keys off position, never the date.** `whereAmI()` projects your GPS onto
each selected route and takes the closest; the day is the one whose milepost
span contains you. So being a day behind changes nothing. With no GPS it falls
back to the first stop you haven't marked seen, so the screen still works parked
at home.

Shows: miles to the next chosen stop with its detour cost, the three after it,
tonight's town with distance and drive time plus the bed if one is set,
risk points within 260 miles, and progress along the leg.

`watchPosition`, not a one-shot, because it is glanced at while moving — but
only when asked, since a continuous GPS lock costs battery and there is no
reason to hold one in August. If it was on last session the app reopens on Next
and resumes it.

Verified against a simulated position west of Winslow: 17 mi to Standin' on the
Corner, then Wigwam Motel 51, Petrified Forest 70; tonight Gallup at 150 mi /
2h25; Continental Divide flagged 175 mi ahead; header 727 in / 2,044 to go / 26%.

**Session 14 — the editor (1.2.0).**

**Kevin's correction, and he was right: a hotel is just a stop.** Same place,
same coordinates, same navigate, same notes field for the confirmation number,
and the existing booking feature already handles booked / book-by. So lodging is
not a parallel system — it is `kind: 'lodging'` on an ordinary stop. The
difference is that it anchors the END of a day instead of costing detour time:
`buildDays` skips lodging entirely, and each night is matched to the nearest
lodging place within 45 miles.

**You can add your own places now.** `js/geocode.js` (Nominatim: free, no key,
CORS-open, handles street addresses) plus "use my location", plus a manual
fallback because Nominatim is rate-limited and can refuse. A custom place is
assigned to a LEG, gets every route id on that leg, and the geometry decides —
`buildRoute` drops anything more than 140 miles off the pavement. Add from the
Route tab, or from "Add where you're sleeping" on any day in Days, which
pre-fills the overnight town.

`readDraft()` in app.js exists because the editor redraws on every choice: the
typed fields must be pulled into the draft first or a redraw wipes them.

**"What's next" replaces the planned "today" mode, and it is a better idea —
Kevin's.** A today view assumes you are on schedule; one snow day at Flagstaff
and every date is wrong for the rest of the trip. What's next keys off where you
actually are. **Build it that way, and not before December.**

**Session 13** — Stats removed at Kevin's call: "they look too cumbersome."
Gone entirely — the tab, `js/stats.js`, the fuel log, its store model and its
styles. Back to four tabs. Bookings, weather and notes all stay.

**Correction on FuelWise, because I had it wrong.** FuelWise ships
`native/UpkeepProvider.kt`, an Android **ContentProvider**, and Upkeep reads the
fuel log through it on-device — no token, no network, no repo. Its own comment
calls a cloud round-trip "absurd ceremony for two apps six inches apart." The
accurate statement is that FuelWise is unreachable **from a web app**, not
unreachable: Milepost runs in a browser sandbox and cannot query a
ContentProvider. (The provider is also deliberately minimal — odometer and date
only, no gallons or price — so it could not produce MPG anyway.) **If a future
agent wants app-to-app data on this phone, the ContentProvider is the pattern;
it just isn't available to this app.**

**Session 12 — bookings, real weather, stats (1.1.0).**

**FuelWise cannot be connected, and this is why.** `scenicprints/fuelwise-data`
is empty — a 79-byte README, untouched since July. FuelWise only pushes
`data.json` there once a PAT is pasted into it, and that never happened. Even if
it had, the repo is **private** and Milepost is a **public** web app: reading it
would mean publishing a credential. So Milepost has its own fill-up log using
**FuelWise's exact `FillUp` schema** (`odometer`, `gallons`, `pricePerGallon`,
`station`, `partial`), which keeps the two interchangeable, and MPG is computed
the same way — only full fills close an interval; partials just add gallons.

**Bookings.** `data/extras.json` gained a `bookings` map: which stops must be
reserved and how many days ahead (`lead`). Deadline = departure minus lead, so
without a departure date the app says so rather than inventing one. The place
sheet gets a Booking block, Trip lists what's outstanding sorted by urgency.
Verified with a Dec 18 departure: French Quarter Oct 19, Biltmore Nov 3.

**Weather is real now.** `js/weather.js` uses Open-Meteo. Two endpoints for two
questions: the forecast API when the planned date is inside 16 days (so nothing
until December), and the **archive** API averaged over the same late-December
window across 5 years for honest normals right now. That replaces the
hand-assigned numbers, which were my estimates — Asheville was 49/29 by hand and
is 51/31 in fact. Cached in localStorage, served cache-first, degrades to the
table offline. The service worker ignores cross-origin so it never interferes.

**Stats tab**, fifth tab. Derived from the plan, nothing stored: distance,
pace, longest and shortest day, time stopped vs detouring, fuel estimated and
measured, states crossed, highest point, winter-watch days, admission total with
unpriced counted separately, firsts, tags, per-leg breakdown, countdown.

Also finished the half-built notes: the store had `note`/`setNote` with no UI.
There is a textarea in the place sheet now, saving debounced through
`setNoteQuiet` so typing doesn't redraw the field away.

**Session 11** — Kevin: "that last update didn't take, when I swipe down the
refresh icon still appears, and I don't see settings anywhere."

Settings were unfindable and that was a design error, not a bug: Trip was hidden
behind tapping the small grey mileage text in the header. **Trip is now a fourth
tab** — Route · Map · Days · Trip — showing whole-trip totals and hiding the leg
selector, since neither applies there. The place sheet stays a sheet.

`overscroll-behavior` alone was not stopping Chrome's pull-to-refresh. The body
is now `position: fixed; inset: 0; overflow: hidden`, so nothing at document
level can scroll and there is no over-scroll for the browser to interpret. All
scrolling happens inside `.scroll`.

**Navigation is four tabs now, not three.** Discoverability beat minimalism:
"I don't see settings anywhere" is a worse failure than one extra tab.

**Session 10** — Killed pull-to-refresh, which was eating every swipe-down the
app wanted for itself: `overscroll-behavior: none` on html/body and `contain` on
both scrolling panes. Sheets now swipe down to dismiss — a grab handle at the
top, the sheet follows the finger, and it closes on a drag past 110px or a flick
over 45px in under 260ms; anything shorter springs back. The drag only engages
when the sheet's own scroll is already at the top or the gesture starts on the
handle, so it never steals scrolling from the content.

Updates moved to a button in Trip that also shows the version.
`sw.js` no longer calls `skipWaiting()` on install — a new worker used to take
over by itself and swap the code under a running session. It now waits for a
`SKIP_WAITING` message, which only the button sends.

**Version lives in `js/version.js`. Bump it with the `CACHE` name in `sw.js` on
every deploy** — they are the two things that must move together.

**Session 9 — the map, done properly.** Kevin, after two failed fixes: "still
terrible… jittery as hell. I zoom and it jumps to a super zoom." Then: "go look
at how Poppy does it."

**Poppy does not hand-roll gesture maths.** It paints the map once and hands it
to Flutter's `InteractiveViewer`, which applies a transform matrix on top
(`lib/focus_map.dart`, `maxScale: 8`). Nothing is recomputed while you zoom.

Every attempt here had been recomputing the SVG viewBox on each pointer move,
re-deriving label sizes and pin radii per frame — that is the jitter — and
re-rendering during the gesture destroyed the element holding pointer capture —
that is the jumping.

**The rewrite matches Poppy.** The SVG is painted once into a fixed-size
`.mapstage`; pan and zoom write only a CSS transform on that stage, composited
on the GPU. After a gesture settles, one repaint fixes label density and pin
sizes for the new scale.

The gesture model is the standard baseline one: take a baseline when the FINGER
COUNT changes, then derive the transform from that baseline on every move.
Deriving it incrementally from the previous frame is what accumulated error and
let one bad delta throw the map across the country.

Measured after the rewrite: a 30-frame pinch produces a perfectly linear scale
ramp (max frame-to-frame ratio 1.107), lifting a finger mid-pinch jumps by
exactly 0, adding one jumps by exactly 0, scale clamps at 0.15 and 60, FIT
returns exactly, and pins still open their sheet.

**RULE: never recompute map geometry inside a gesture, and never replace a DOM
node mid-gesture. Transform, then repaint on release.**

**Session 8** — Kevin: "the zoom is atrocious. It just straight up doesn't
work." He was right and the session-7 tests were the reason I missed it: they
used discrete taps and synthetic wheel events, which never exercise a
*continuous* gesture. Three faults.

(1) Every zoom step called `draw()`, which replaces the whole scroll pane —
destroying the SVG element holding `setPointerCapture`. A pinch therefore died
after its first move event. Gestures now mutate the `viewBox` attribute only,
and a full re-render (which rescales labels and re-culls pins) is debounced to
after the gesture ends.

(2) The aspect re-measure called `resetView()`. On a phone the address bar
hiding on scroll changes viewport height, so the aspect check fired and threw
away whatever the user had zoomed to — the map visibly snapped back. `setAspect`
now reshapes the existing view around its centre and keeps the zoom.

(3) `redrawMap()` replaces `.mapbox`, leaving the ResizeObserver watching a
detached node, so rotations stopped being reported. Redraw re-mounts the
observer. Also fixed the first paint, which rendered at the default 1.28 aspect
before the panel had ever been measured.

**RULE going forward: test drag and pinch as continuous streams of pointermove
events on one element. Discrete taps prove nothing about a gesture.**

**Session 7** — Kevin on the map tab: "damn near broken… I can only zoom in a
little bit, and there's that annoying list underneath it." Three real faults.
(1) `touch-action: none` was on `.mapbox` but not on the SVG that actually
receives the pointer events, so the browser claimed the pinch as a page gesture
and pinch-zoom never fired at all — only the buttons worked. (2) The viewBox was
fitted to a fixed 1.28 landscape aspect while the panel on a phone is 0.63
portrait, so the map was letterboxed and most of the zoom range was spent on
empty ground. The panel is now measured and the fit uses its real aspect.
(3) The winter notes and road-conditions links were two lists stapled under a
picture; they moved into the Trip sheet, where they cover the whole trip rather
than one leg. The map tab is now only the map, full height, no scroll. Zoom
depth went from 41x to 125x, buttons step 2x instead of 1.5x, and double-tap
zooms where you tapped.

**Session 6** — Ported the Rams design onto the app. Replaced `css/app.css`,
`js/ui.js`, `js/app.js` and `js/map.js`; left the engine alone. Five tabs became
three (Route · Map · Days), all scoped to one leg. The Book tab's contents —
countdown, sync code, firsts, where-are-we — moved into a Trip sheet reached
from the whole-trip total in the header, which keeps the tab bar at three.
Pulled the official-site and December-normals tables out of `prototype/build.mjs`
into `data/extras.json` so the app and the prototype share one source. Caught a
class clash on the way: `install.js` was borrowing `.sheet`, which now means the
slide-up panel and would have rendered the install prompt permanently
off-screen. Verified in the running app — leg switching, day scoping, zoom and
fit, both sheets, toggling a stop updating the header, all three theme states,
and an audit confirming zero cards, pills, banners, shadows or border radii.

**Session 5** — Days was showing all 21 days regardless of the selected leg;
scoped it to the leg. Added the map tab, then zoom and pan. **Map label bug:**
`.mstate` set `font-size` and `text-anchor` in CSS, which override SVG
presentation attributes, so per-zoom sizing was thrown away and labels rendered
at 9 *user units* inside a 24-unit viewport — enormous, overlapping text. Fixed
by taking both out of the class, then by correcting the scaling law itself:
sizes are now screen pixels converted via `u = viewBoxWidth / renderedWidth`, so
text holds ~11px at any zoom. Added label collision avoidance and viewport
culling; zooming onto Memphis now separates all four stops. Moved the prototype
source into `prototype/` so it survives the session, with a build script that
reproduces the published artifact byte-for-byte. Researched Android Auto
properly and recommended against it.
