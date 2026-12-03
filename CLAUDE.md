# Notes for Claude

## The app

Recipes and a macro log in one offline-first app (formerly "Calories" in
life-architecture): log food per meal (Open Food Facts search and barcode,
custom foods, quick add, templates), water, macro targets, a weekly view with
an adaptive energy estimate, recipes (`src/recipes/catalog.json` plus the
user's own), weight, CSV export and backups. Web at `/Food/`, APK on the
`food-latest` Release.

## Names and paths that must not change

- **Storage key `calories-v1`**: kept from the old app so existing logs carried
  over, and because Life Architecture reads the day's macros from it on the
  same origin. Renaming it loses the user's history.
- **Android `applicationId` `io.github.lulushu12.food`**: changing it makes a
  different app on the phone.

## Open Food Facts

`src/offc.js` talks to Open Food Facts from the browser:

- **Text search** uses `search.openfoodfacts.org/search`, with the country as
  a filter inside the query (`countries:"en:romania"`; `countries_tags` is
  rejected). It widens to worldwide only when the country search finds
  nothing at all. Don't go back to `world.openfoodfacts.org/cgi/search.pl`:
  in December 2026 it returned 503 on most tries, and its 503s carry no CORS
  header, so browsers see a network error.
- **The search index lacks `nutriments` for many products** that do have
  them. The top 8 hits without them are fetched one by one from
  `/api/v2/product/<code>.json` (4 at a time, cached for the session); the
  rest show "Tap to load nutrition". The bulk `/api/v2/search?code=a,b,c`
  call failed on 9 of 12 tries, and product reads are rate-limited per IP
  (429), so don't raise the cap or shorten the 700 ms search debounce in
  `FoodPicker.jsx` without measuring.
- **Barcode lookup** uses the same product endpoint.
- **Errors:** every request has a 10 s timeout. Network errors and 5xx get one
  retry; timeouts and 4xx don't. Offline says so; a timeout says Open Food
  Facts is taking too long; any other failure says it's "having a moment",
  since a 5xx without CORS looks like a network error and the browser can't
  tell them apart.

To call these hosts from a cloud session, the session must run in the
"Life Architecture suite" environment, which allows `world.openfoodfacts.org`
and `search.openfoodfacts.org`; the Default environment blocks them.

## Calorie needs

Two sources, in this order. The guided setup (`SetupView.jsx`, maths in
`src/needs.js`: Mifflin-St Jeor times an activity factor from the kind of
day plus workouts per week) gives a starting estimate; it opens by itself on
first launch when there's no calorie target, and is reachable from Today,
Settings and This week. The adaptive estimate (`src/tdee.js`, from logged
intake and the weight trend) replaces it once there are enough days and
weigh-ins, and This week shows how far apart they were. Suggestions never go
below 1,200 kcal. The setup asks no medical questions, by the user's choice.

## Look and feel

Colours come from `src/themes.js` (4 light and 5 dark themes, picked in
Settings, "Match phone" by default), applied as CSS variables on `<html>`
before the first render (`main.jsx`) and on every change (`App.jsx`). The
shared `src/shared/tokens.css` is only the fallback underneath, so change a
theme there, not in the shared files. Macro colours are the same across all
light themes and across all dark themes. Going over a target is amber
(`--amber`), never the error red. The typeface is Nunito, bundled from
`@fontsource-variable/nunito` (latin and latin-ext only) so it works offline.
Interface text is English for now; a switchable Romanian version is planned,
so keep new wording in plain strings that are easy to pull out later.

## Shared code is vendored here

Unlike the other apps, Food carries its own copy of the shared package in
`src/shared/` and `vite/swPlugin.js` instead of installing LA-Shared. Moving it
onto LA-Shared is cross-repo work for the coordinator thread; until then, fix
shared-code bugs here only when they affect Food, and say so.

## Checks before pushing

There is no test suite. CI builds the web app; the APK workflow builds
Android. Run `npm ci && npm run build` and `npx vite build --mode android`,
and for behaviour changes run `npx vite preview` and drive the app with
Playwright.
## Part of a suite

This app is one of several personal apps that used to live together in
`Lulushu12/life-architecture` (LA) and now each have their own repo:
Chess, Ortho, Whist, Puzzles and Food, plus LA itself (Life Architecture,
Breathe, Focus). They share:

- **LA-Shared** (`Lulushu12/LA-Shared`): UI, store, backup panel, event
  ledger and the service-worker Vite plugin, installed from a git tag
  (`"@lulushu12/la-shared": "github:Lulushu12/LA-Shared#vX.Y.Z"` in
  `package.json`) and aliased as `@shared`. Change shared code in LA-Shared,
  tag a new version there, then bump the tag here; don't copy shared code in.
  (Food is the exception for now: see "Shared code is vendored here".)
- **One origin**, `lulushu12.github.io`, so localStorage and CacheStorage are
  shared by every app. Never clear caches by a name prefix you don't own, and
  never assume a storage key is private to this app.
- **Cross-repo changes** (LA-Shared bumps, signing keys, moving apps) are
  coordinated from one place rather than from each app's thread. If a task
  needs another repo, say so instead of reaching into it.

## Working here (Claude Code cloud sessions)

- The network proxy blocks `*.github.io`, so the live site can't be loaded
  from here. Check a deploy with
  `gh api "repos/Lulushu12/<repo>/deployments?environment=github-pages&per_page=1"`
  and its `/statuses`.
- These are refused from here and need the user: creating tags, deleting
  branches, changing repo settings (Pages, visibility, default branch),
  reading or setting Actions secrets, the Pages API.
- Chromium is pre-installed at `/opt/pw-browsers/chromium`. If the pinned
  `@playwright/test` can't find its browser, copy `playwright.config.js` to a
  temporary config outside the repo with
  `launchOptions: { executablePath: "/opt/pw-browsers/chromium" }`. Never run
  `playwright install`. Plain `require('playwright')` scripts work as is.
- `vite build --mode android` overwrites `dist/` without a service worker;
  rebuild for the web before serving `dist/` to test offline behaviour.

## Android

Capacitor wraps the same web build. `android.yml` builds the APK on every
push to `main` and attaches it to the `<app>-latest` Release (a fixed URL).
The version comes from the workflow run number. Builds are signed with the
suite's one release key when the four `ANDROID_KEYSTORE_*` repository
secrets are set, otherwise with a throwaway debug key (and then an update
can't install over the previous APK: the user has to back up, uninstall,
reinstall and restore).
