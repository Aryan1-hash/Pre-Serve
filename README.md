# PreServe: Pre-order. Pick up. Save your break.

A proof-of-concept PWA for pre-ordering campus canteen food into 5-minute pickup slots that match your break timetable.

**There's no backend.** Orders, stock, other students, the kitchen and the clock are all simulated in the browser (localStorage) so the whole system can be demoed on a single phone or laptop.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN via --host)
npm run build      # typecheck + production build to dist/
npm run preview    # serve the build (service worker active)
```

## Deploy to Vercel

Push the repo and import it on Vercel. The `vercel.json` sets the framework, the SPA rewrites and the cache headers. Nothing else is needed: no env vars, no server.

The camera QR scanner needs HTTPS, which Vercel gives you.

## How it works

1. **Onboarding:** pick your **campus** (multi-college), then enter your name, **registration number** and department.
2. **Home:** tell it which block your class is in right now (rooms change day to day). Every canteen across the campus blocks is listed and sorted by walking time, each with its open hours, live load and next free pickup slot. Search finds canteens or dishes.
3. **Canteen:** each canteen has its own menu, prices, stock and kitchen. Each order comes from one canteen; adding items from another canteen asks before starting a new cart.
4. **Checkout:** choose "Coming from" (block) and "Free at" (now, or when your class ends). It works out when you'll arrive and recommends a 5-minute slot that still has room.
5. **Cancel and flash deals:** cancelling an order refunds **50%** (instantly to the wallet, or to UPI). Each cancelled item is then flashed on every student's home screen at **50% off** until the original pickup window closes. The first student to pay gets it, and picks it up in the same slot, or from the same shelf if it's already ready. Flash-deal purchases are final sale. Anything unclaimed expires and shows as unsold on the kitchen screen.

## Screens

| Route | Who | What it shows |
|---|---|---|
| `/welcome` | Student | Story slides, campus picker, profile |
| `/` | Student | "Where's your class?" block picker, active orders, **flash deals (50% off cancelled food)**, canteens sorted by walk time |
| `/c/:id` | Student | Canteen menu with real photos, live stock, popular / best-fresh badges |
| `/checkout` | Student | Coming-from + free-at → arrival time → slot picker with capacity, mock wallet/UPI |
| `/orders/:id` | Student | Token + QR, canteen + shelf, live timeline, delay-adjusted ETA, warm-shelf countdown, cancel for 50% refund |
| `/me` | Student | Campus switcher, wallet, notifications, install, photo credits |
| `/kitchen/:canteenId` | Staff | Per-canteen queue by slot, batch prep list, stock, slot cap, "running late" broadcast |
| `/counter/:canteenId` | Staff | QR / token verification (wrong canteen, not ready, duplicate, no-show), handover timer |
| `/stage` | Presenter | Student + Kitchen + Counter side by side for the chosen canteen |

## Demo script (about 3 min)

1. Open `/stage` on a laptop, or use the floating **🧪 clock button** on a phone. The clock shows **real time**. To demo a lunch rush at any hour, jump the clock from the demo panel (e.g. 12:38 PM) and press **Live** to go back.
2. As a student: pick a block → open **Dakshin Express** → add a dosa and filter coffee → set "Free at 1:00" → take the **BEST** slot → pay.
3. **Rush** drops 60 orders on the selected canteen. The toast shows how many the throttling engine moved to later slots, and the prep list adds them up.
4. **Kitchen late** shifts every waiting student's ETA.
5. Press **+5 min** a few times. Orders move to Preparing, then Ready, and the student gets a "ready on shelf A1" ping.
6. On the counter, tap the ⭐ card (or scan the QR with a second phone), then **Handed over**.
7. Open an order and tap **Cancel order** to get 50% back. Then use **Another student cancels** in the demo panel (or **Cancel one** on `/stage`), and grab the flash deal from the home screen.

## Mock data

- 3 campuses, 4–5 blocks each, 9 canteens with their own hours, menus and prices (`src/lib/seed.ts`). Block positions drive walking times.
- **Food photos** are real photos from Wikimedia Commons under CC licenses, stored in `public/food/`. Attribution is in `src/lib/photoCredits.ts` and in-app under **Me → Photo credits**.

## Code map

```
src/lib/store.ts   ← the mock "backend": every action = a future API call
src/lib/time.ts    ← canteen hours → 5-min slots, demo clock
src/lib/seed.ts    ← campuses, blocks, canteens, dish catalog, walk times
src/lib/canteen.ts ← live canteen status (open, load, next slot, walk)
src/routes/student ← student app
src/routes/staff   ← kitchen + counter (per canteen)
src/routes/Stage   ← presenter split view
```

Cross-tab sync uses the `storage` event. One tab runs the simulated kitchen, chosen via Web Locks, so split screens don't double-advance orders.

## Production stack (later)

- **Frontend:** keep this app. Swap `store.ts` actions for API calls.
- **Supabase** (Postgres, Auth, Realtime, Edge Functions), Mumbai region:
  - `reserve_slot()` Postgres function with row locking so 100 simultaneous orders can't overbook a slot.
  - Auth: Google sign-in restricted to the college domain.
  - Realtime channels to push live order status to the kitchen and to students.
  - `pg_cron` for no-show forfeits.
- **Razorpay** for UPI intent + webhooks (payment auto-confirmed, no screenshots). The campus wallet becomes a ledger table.
- **Web Push** (VAPID, sent from an Edge Function) for "ready" alerts when the app is closed.
- **Sentry** (errors) + **PostHog** (handover time, slot accuracy, no-show rate during the 1-week pilot).
