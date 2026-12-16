# Shuky · שוקי

![Shuky logo](docs/brand/logo-wordmark.png)

**מה שנאפה בשכונה שלך** – a hyperlocal marketplace for home-baked goods. Neighbors who bake at home
(cakes, cookies, pastries, breads, desserts) sell to neighbors who want to buy, with seller ratings and
levels front and center. Items are either ready now or baked to order (pre-order). Launch community:
Lehavim. The app is mobile-first (iOS / Android), and the whole UI is Hebrew, right-to-left.

> **Status: Phase 3.** Supabase backend: sign-in with an email code, profiles, rounded location,
> listings with photos (edit / delete), trades confirmed by both sides with XP and levels, ratings,
> saved items and server notifications. Only free tools. Without a `.env` the app runs in **demo
> mode** on mock data.

![The 9 Phase 1 screens](docs/phase-1-screens.png)

## Running it

Requirements: Node 22.13+ and npm.

```bash
npm install
npm run web          # = npx expo start --web, opens http://localhost:8081
npm start            # Expo dev server for iOS / Android (Expo Go or a dev build)
```

| Script | What it does |
| --- | --- |
| `npm run web` | Dev server for the web build |
| `npm start` | Dev server (press `i` / `a` for simulators) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `expo lint` (ESLint, `eslint-config-expo`) |
| `npm test` | App tests (Jest + `jest-expo` + React Native Testing Library) |
| `npm run test:db` | Database tests against a local Postgres + PostGIS (see `supabase/tests/run.sh`) |
| `npm run build:web` | Static web export to `dist/` |

### Tests and CI

- **App tests** live next to the code in `__tests__/` folders (`src/lib`, `src/components`,
  `src/store`): formatting and validation, levels, search, phone numbers, EXIF stripping, error
  messages, request timeouts, the main components, the virtualized feed, and the demo store
  (posting, saving, the two-sided trade confirmation, blocking).
- **Database tests** (`supabase/tests/*_test.sql`) run every migration on a throwaway database and
  check the security rules: RLS, rate limits, phone privacy, XP rules, reports, blocks, push.
- **GitHub Actions** (`.github/workflows/ci.yml`) runs typecheck, lint, app tests and database tests
  on every push and pull request. A red ✗ on a PR means something broke; don't merge it.

### Demo mode vs live mode

- **Demo** (no `.env`): everything runs in memory on `src/data/mock.ts`. Any email and any 4-digit
  code work. Good for design work and quick previews in Expo Go.
- **Live** (`.env` with your Supabase project): sign-in with a 6-digit code sent by email, profiles,
  rounded distances and listings with photos, all from Supabase.

Sign-in uses a free email code instead of SMS. Sellers still need a phone number for WhatsApp orders,
so new users enter one on the name screen (it isn't verified).

## Supabase setup (live mode)

1. Create a project at [supabase.com](https://supabase.com) (region: Frankfurt is closest to Israel).
2. **SQL Editor** → run each file in `supabase/migrations/` **in order** (paste → **Run**):
   `20261121120000_init.sql`, `20261122090000_email_auth.sql`, `20261122140000_phase3.sql`,
   `20261123090000_push.sql`, `20261124090000_security.sql`, `20261125090000_compliance.sql`, `20261126090000_profile_rpc.sql`, `20261127090000_moderation.sql`,
   `20261127100000_keepalive.sql`, `20261215090000_orders.sql`, then `20261216090000_order_email.sql`.
   This creates the tables, the security rules (RLS), the feed / trade / rating / notification
   functions and the `listing-photos` bucket.
3. **Email code** (free; the Email provider is on by default):
   **Authentication → Emails → Templates → Magic Link**: set the body to show the code, e.g.
   `<h2>הקוד שלך לשוקי</h2><p style="font-size:28px">{{ .Token }}</p>` and subject `הקוד שלך לשוקי`.
   Supabase's built-in mailer is limited to a few emails per hour, which is fine for testing. Before
   launch, connect a free SMTP service (e.g. Resend or Brevo free tiers) under
   **Authentication → Emails → SMTP Settings**.
4. **Project Settings → API**: copy the Project URL and the anon / publishable key into a `.env` file
   (see `.env.example`). Never use the `service_role` / secret key in the app.
5. Restart with a clean cache: `npx expo start --clear`.

### Push notifications (free)

Every in-app notification the server creates is also sent as a push through the free Expo Push
Service, straight from the database (`pg_net`, enabled by the push migration). No extra server.

1. Link the app to a free Expo project once: `npx eas-cli@latest init` (adds `extra.eas.projectId`
   to `app.json`; commit it). Without it the app skips push registration.
2. **iPhone:** pushes work in Expo Go once the project id is set.
   **Android:** Expo Go no longer receives pushes (since SDK 53). Make a development build with EAS
   (free tier): `npx eas-cli@latest build --profile development --platform android`, and add Firebase
   Cloud Messaging credentials (a free Firebase project) with `npx eas-cli@latest credentials`.
3. The app asks for permission when you enter the app; Settings shows a shortcut if it's blocked.
   Notification preferences apply to pushes too. Signing out removes this device.

In demo mode the phone shows a local notification when a demo trade completes.

## Security

Enforced in the database (RLS, column grants, `SECURITY DEFINER` functions), not just in the app.
`supabase/tests` holds 139 checks; run them with `npm run test:db` (CI runs them on every push).

- **Privacy:** locations are rounded on the phone, snapped to ~100 m and never readable by others;
  the feed shows a rounded distance only. Phone numbers can't be read in bulk: the WhatsApp number
  of one seller is returned only when tapping "order" (`get_seller_whatsapp()`, logged, max 20 new
  sellers a day). Photos are re-encoded and stripped of EXIF / GPS before upload.
- **Integrity:** XP, rating and phone are server-managed. XP needs both sides to confirm, once per
  pair of neighbors per 7 days, max 3 XP trades a day. One rating per neighbor per 30 days.
- **Abuse:** rate limits on listings (10/day), trades (15/day), reports (20/day). Location must be
  inside the community area to post. Report & block (blocks hide listings, notifications, contact
  and trades both ways). A listing reported by 3 established neighbors is hidden until reviewed.
- **Moderation:** make yourself an admin once (SQL Editor:
  `insert into public.admins (user_id) select id from auth.users where email = 'YOUR-EMAIL';`).
  Every new report then reaches you as a push notification, and **Settings → ניהול דיווחים** lists
  reports with actions: hide / restore the listing, dismiss the report, suspend / unsuspend the
  user. Hidden listings stay hidden until an admin restores them; suspended users can't post.
  Handle reports within a day (Apple and Google expect timely moderation).
- **Optional CAPTCHA (free):** create a Cloudflare Turnstile widget (add the hostname from
  `EXPO_PUBLIC_TURNSTILE_BASE_URL`), put its secret in Supabase → Authentication → Attack
  Protection, and its site key in `.env` as `EXPO_PUBLIC_TURNSTILE_SITE_KEY`.
- After running the migrations, open Supabase → **Advisors → Security** and fix anything it flags.
- **Keep the free project awake:** free Supabase projects pause after about a week without
  activity. `.github/workflows/keepalive.yml` pings the database daily once you add the repository
  secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` (GitHub → Settings → Secrets and variables → Actions).

## Privacy & compliance checklist

| Risk | How Shuky handles it |
| --- | --- |
| No privacy policy | In-app + public pages (`docs/privacy.html`), linked at sign-up |
| Undisclosed data collection | Policy lists every field; ready answers for the store forms in `docs/store-privacy-answers.md`; Settings → הורדת המידע שלי exports everything (`export_my_data()`) |
| Uploads not deleted | Deleting a listing, replacing a photo or deleting the account removes the files (account deletion aborts if the photos can't be removed). Old notifications / logs are purged nightly (`purge_old_data()` via pg_cron) |
| Public storage buckets | `listing-photos` is private; only signed-in neighbors who can see the listing get short-lived signed URLs |
| Fake testimonials | Mock data exists only in demo mode, labelled on the home screen; a production build without Supabase refuses to run the demo. Don't use demo screenshots in the store |
| Hard to cancel / trial reminders | No subscriptions, trials or in-app payments (stated in the terms); account deletion is two taps |
| Self-harm response | Settings → בטיחות ועזרה: ער״ן 1201, מד״א 101, משטרה 100 and safety tips; "פגיעה עצמית או סכנה לאדם" report reason opens it |

This is not legal advice: Israeli privacy law (incl. Amendment 13) applies; have the texts reviewed.

## Privacy policy & terms

One source, `src/content/legal.ts`, feeds both:
- the in-app screens `/legal/privacy` and `/legal/terms` (linked from the sign-up screen and Settings);
- public pages for the store listings: `npm run legal:export` writes `docs/privacy.html`,
  `docs/terms.html` and `docs/index.html`.

Host them for free with GitHub Pages: repo **Settings → Pages → Deploy from a branch → `main` /
`docs`**. The URLs become `https://itaydalumi.github.io/Shuky/privacy.html` and `.../terms.html`.
Operator and contact are set in `src/content/legal.ts` (re-run `npm run legal:export` after any
change). Have the text reviewed by a lawyer before launch.

The database tests in `supabase/tests` check the security rules against a local Postgres + PostGIS
(see `supabase/tests/run.sh`).

### RTL

- **Native:** `I18nManager.forceRTL(true)` at startup, plus `supportsRTL` / `forcesRTL` in `app.json`
  (via the `expo-localization` config plugin) so a dev build starts in RTL from the first launch.
  In Expo Go, the very first launch may need one reload before RTL applies.
- **Web:** react-native-web ignores `I18nManager`. `public/index.html` sets `<html dir="rtl" lang="he">`,
  and the app root (and modal roots) get `dir="rtl"` through `webDir()` in `src/lib/rtl.ts`.
- Layout uses logical sides only (`start` / `end`, `marginStart`, …), never `left` / `right`. The first
  child of a `row` is on the right.
- LTR snippets inside Hebrew text (phone numbers, `+20 XP`) are wrapped with `ltr()` (Unicode isolates).

## Project structure

```
src/
  app/                      Expo Router routes (every file is a screen)
    _layout.tsx             Root: fonts (Rubik, Fredoka), RTL, providers, stack
    index.tsx               Start: resumes the session, or goes to /welcome
    (onboarding)/           01 welcome · 02 email · 03 otp · name (new users) · 04 location
    (app)/                  Signed-in area (its _layout redirects to /welcome when signed out)
      (tabs)/               Bottom tabs: home (05) · search · saved · profile (08)
      product/[id].tsx      06 product page
      listing/new.tsx       07 add listing (modal)
      trade/[id].tsx        09 trade: confirm, waiting, completed + rating
      trades.tsx            My trades
      notifications.tsx     Notifications list
      settings.tsx          Settings
  components/               Design-system components (see below)
  theme/tokens.ts           Colors, radii, spacing, fonts, type scale
  data/                     Types, category config, mock data
  store/AppStore.tsx        App state: live (Supabase) or demo (mock) mode
  lib/supabase.ts           Supabase client (session kept in AsyncStorage)
  lib/api.ts                Live-mode calls: auth, profile, location, feed, listings, delete account
  lib/                      Also: format, whatsapp, levels/XP, rtl, navigation, confirm
supabase/
  migrations/               Database schema, RLS, functions, storage bucket
  tests/                    Security tests for the schema (local Postgres + PostGIS)
public/index.html           Web shell (RTL, cream background)
docs/                       Screenshots
```

### Routes

| URL | Screen |
| --- | --- |
| `/welcome` | 01 · פתיחה |
| `/email` | 02 · התחברות (email) |
| `/otp` | 03 · קוד אימות |
| `/name` | Name + WhatsApp number for new users (after the code) |
| `/location` | 04 · מיקום |
| `/home` | 05 · בית (פיד) |
| `/product/:id` | 06 · עמוד מוצר |
| `/listing/new` | 07 · הוספת מוצר (opened by the + button) |
| `/profile` | 08 · פרופיל ורמה |
| `/trade/:id` | 09 · Trade: confirm / waiting / completed (+XP, rating) |
| `/search`, `/saved` | Search and saved tabs (built from the same components) |
| `/trades` | העסקאות שלי: waiting for me, waiting for the other side, completed |
| `/notifications` | Notifications (bell on the home screen) |
| `/settings` | Settings: profile, notification toggles, privacy, sign out, delete account |
| `/admin` | Moderation (admins only): reports with hide / restore / dismiss / suspend |

### Design system

Logo: a layered cake slice with a cherry on top, cream and honey on cherry red. Source:
`docs/brand/logo.svg`; app icons in `assets/` (iOS icon, Android adaptive foreground / background /
monochrome, splash, favicon). An alternative (a house made of cake) is in `docs/brand/`.

Direction: a neighborhood bakery on a Friday morning. Tokens live in `src/theme/tokens.ts`:
cherry (primary: terracotta `#B8571F`), crust (golden-brown: "fresh from the oven", bakers,
location), honey (XP, levels, ratings), sage (success only: completed trades, WhatsApp), cream
background `#F8F0E3` (never pure white), dough (banners, placeholders), cocoa `ink` text, white cards,
1px `line` borders, radius 16–20, pill chips, no heavy shadows. Fonts: Fredoka for headings,
prices and the logo (rounded, supports Hebrew); Rubik (400/500/600/700) for reading text.

`BakeryArt` draws a flat illustration per category (cake slice with a cherry, cookies, croissant,
challah, cupcake). It's the placeholder when a listing has no photo, and appears on category chips,
the welcome screen and empty states.

Components (`src/components`): `Button` (primary / secondary / sage), `Chip`, `Input` (text or
select trigger), `ProductCard`, `BottomNav`, plus `AppText`, `IconButton`, `Pill`, `ProgressBar`,
`SegmentedControl`, `OtpInput`, `SellerCard`, `SearchField`, `CategoryChips`, `CategoryChip`, `CategoryArt`, `BakeryArt`,
`ProductGrid`, `SelectSheet`, `SectionHeader`, `EmptyState`, `StepHeader`, `Screen`, `WhatsAppIcon`.

Icons are [Lucide](https://lucide.dev) (`lucide-react-native`), the same line style as the Figma icons.

### Product model

- **Sales only.** Every listing has a price (no barter or giveaways).
- **Categories:** עוגות, עוגיות, מאפים, לחם וחלות, קינוחים (`src/data/categories.ts`).
- **Availability:** `ready` (baked on a given day) or `preorder` (baked to order, with a minimum notice:
  a day, two days, three days or a week).
- **Diet and kashrut tags:** כשר, פרווה, ללא גלוטן, טבעוני, ללא אגוזים.
- **Trust:** seller rating and level are shown on every card and on the product page.

### MVP rules and where they live

- **No in-app chat or payments.** Ordering goes through a WhatsApp deep link with a prefilled message
  (`src/lib/whatsapp.ts`, `wa.me`), and payment happens between the neighbors.
- **Distances are always rounded**, never an exact location. The phone rounds the position, the
  database snaps it to a ~100 m grid, no user can read another user's point, and the feed
  (`nearby_listings()`) returns only a distance rounded to 50 m. The app shows "350 מ׳ ממך".
- **XP is awarded only when both sides confirm a trade.** The buyer taps "קניתי את זה" on the
  product page, the seller confirms (from the notification or "העסקאות שלי"), and only then does
  `confirm_trade()` give each side +20 XP, once. Either side can cancel a pending trade. After a
  completed trade each side can rate the other once (1–5 stars); the seller's average updates.

## Order link (web)

Bakers share one link (`<site>/<slug>`) in the neighborhood WhatsApp group. Buyers open it in any
browser, with no app and no sign-up: they pick items and quantities, a pickup day and time, and leave
only a name and phone at the end. The baker gets an email (and a push in the app) and sees orders per day in **הזמנות**, with
"how much to bake", paid / not paid and done / cancelled.

- Database: `20261215090000_orders.sql`. `get_store(slug)` and `place_order(...)` are callable
  signed out. Limits: 10 orders an hour per device (IP), 3 a day per phone per store, 100 a day
  per store. Pre-orders respect their notice days; ready-now items are picked up within 2 days.
  Buyer details are visible to that baker only, and orders are purged 90 days after pickup.
- App: `src/app/[slug].tsx` (store page), tabs **הזמנות / מוצרים / הלינק שלי / הגדרות**.
  Points, levels and the two-sided deal confirmation are hidden while the order link is piloted.
- Store links are latin letters, digits and dashes (3-30). App words like `settings` are reserved.

### Email the baker on new orders (free)

The web app has no push, so every new order is also emailed to the baker. After the order commits,
the database posts it (`pg_net`) to a Google Apps Script web app, `scripts/order-email.gs`, which
sends the email from your Gmail (free, about 100 a day). No domain or API key needed. It follows the
baker's **הגדרות → הזמנות חדשות** switch, and a failed email never blocks an order.

1. Make a secret: in a terminal, `openssl rand -hex 24 | pbcopy`.
2. [script.google.com](https://script.google.com) → **New project** → name it `Shuky order email` →
   replace the code with `scripts/order-email.gs` (`pbcopy < scripts/order-email.gs`, then Cmd+V).
   Replace `PASTE-THE-SAME-SECRET-YOU-PUT-IN-SUPABASE` with your secret (Cmd+V). Save.
3. Pick `testEmail` in the function menu → **Run** → allow the Gmail permission. A sample order email
   arrives in your inbox.
4. **Deploy → New deployment** → type **Web app**, Execute as **Me**, Who has access **Anyone** →
   **Deploy**. Copy the **Web app URL** (`https://script.google.com/macros/s/…/exec`).
5. Supabase **SQL Editor** (after running `20261216090000_order_email.sql`):
   ```sql
   insert into public.app_settings (key, value) values
     ('order_email_url', 'PASTE-WEB-APP-URL'),
     ('order_email_secret', 'PASTE-SECRET')
   on conflict (key) do update set value = excluded.value;
   ```
6. Place an order on your own store link. The email should arrive within a minute.

If you edit the script later: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**, so
the same URL keeps working.

### Publishing the web app (Cloudflare, free)

The site is a static export served by Cloudflare Workers static assets. `wrangler.jsonc` points it at
`./dist` and turns on single-page-application fallback, so unknown paths like `/michal` serve
`index.html` and open the store page.

1. Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → GitHub → this repo.
2. Project name `shuky`. Build command `npx expo export --platform web`. Deploy command
   `npx wrangler deploy` (the default).
3. Build variables: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (the same as
   `.env`; both are public by design), and `NODE_VERSION` = `22`.
4. Deploy. The site is at `https://shuky.<your-subdomain>.workers.dev`, and every push to `main`
   redeploys. Store links use the site's own address.

Check a deploy: Cloudflare → **Workers & Pages → shuky → Deployments** lists one build per push to
`main`, with the commit message. Build variables live in **Settings → Builds → Build variables and
secrets**; the **Variables and secrets** section at the top is for runtime and the build doesn't see it.

The same site is also the baker's dashboard (sign in at `/`), so a pilot needs no app store.
Link previews in WhatsApp use `public/og-image.png`.

## Releasing (EAS)

Builds run in Expo's cloud (EAS); the free plan includes a limited number of builds a month.
`eas.json` has two profiles: **preview** (an installable Android APK for testers) and
**production** (store builds). Fixes that don't touch native code ship as over-the-air updates.

One-time setup:

```bash
npx eas-cli@latest login        # your Expo account
npx eas-cli@latest init         # links the project; adds extra.eas.projectId to app.json
npx eas-cli@latest update:configure   # adds updates.url to app.json
```

Builds don't see `.env` (it isn't uploaded). Add the two public values as EAS environment
variables for the `preview` and `production` environments (expo.dev → the project →
Environment variables, visibility "Plain text"): `EXPO_PUBLIC_SUPABASE_URL` and
`EXPO_PUBLIC_SUPABASE_ANON_KEY`.

```bash
npx eas-cli@latest build --profile preview --platform android    # APK to share with testers
npx eas-cli@latest build --profile production --platform android # AAB for Google Play
npx eas-cli@latest update --channel production --message "fix: ..."  # OTA update
```

`runtimeVersion` follows the app version: bump `version` in `app.json` whenever native code or
config changes (new native package, permissions, icons); otherwise publish an update.
App identifiers: `com.itaydalumi.shuky` (iOS and Android).

## Roadmap

- **Phase 2 (done):** Supabase schema with RLS, email-code sign-in, name + WhatsApp step, location
  via `expo-location`, PostGIS feed with rounded distances, photo upload to Storage, delete account.
- **Phase 3 (done):** trade confirmation by both sides with XP and level-ups, ratings, saved items
  and notifications on the server (created by triggers, respecting preferences), edit / delete
  your own listings.
- **Push notifications (done):** Expo Push Service from the database, device registration, tap to open.
- **Privacy policy & terms (done):** in-app screens + public pages for the stores.
- **Next:** store builds (EAS), store listings.
