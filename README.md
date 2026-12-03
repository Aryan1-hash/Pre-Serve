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

## Screens

| Route | Who | What it shows |
|---|---|---|
| `/welcome` | Student | 3-screen story (deck art) + mock sign-up |
| `/` | Student | Next-break card ("order by 12:50 → grab at 1:05"), live stock badges, menu, cart |
| `/checkout` | Student | Slot picker with live capacity bars and a recommended slot, wallet/UPI mock pay |
| `/orders/:id` | Student | Token + QR, live status timeline, delay-adjusted ETA, warm-shelf countdown, no-show policy |
| `/me` | Student | Time saved, wallet, notifications, install, timetable |
| `/kitchen` | Staff | Orders grouped by pickup slot, one-tap Start → Ready, batch prep list, stock, slot cap, "running late" broadcast, audio pings, high-contrast mode |
| `/counter` | Staff | QR scan / manual token, verification (not ready / already collected / no-show), handover timer + average |
| `/stage` | Presenter | Student + Kitchen + Counter side by side, live-synced |

## Demo script (about 3 min)

1. Open `/stage` on a laptop, or use the floating **🧪 clock button** on a phone.
2. The clock starts at **12:38 PM**, before lunch. As a student, add a dosa and chai, then pick the **BEST** slot and pay.
3. Hit **1 PM rush** to drop 60 orders in at once. The toast shows how many the throttling engine pushed to later slots, and the kitchen's prep list aggregates them ("×6 Samosa").
4. Click **Kitchen late** and the student's ETA shifts instantly.
5. Jump to **1:04 PM** (or press +5 min). Auto-kitchen moves orders to Preparing, then Ready, and the student gets a "Ready on shelf A1" ping.
6. On the counter, tap the student's card (or scan the QR with a second phone), then press **Handed over**. The handover time is recorded, which is the pilot metric from the deck.
7. Use **Reset demo data** in the demo panel between runs.

## Code map

```
src/lib/store.ts   ← the mock "backend": every action = a future API call
src/lib/time.ts    ← timetable → breaks → 5-min slots, demo clock
src/lib/seed.ts    ← mock menu, timetable, names, settings
src/routes/student ← student app
src/routes/staff   ← kitchen + counter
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
