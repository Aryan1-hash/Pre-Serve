<p align="center"><img src="docs/logo/preserve-logo-light.png" alt="PreServe" width="420"></p>

# PreServe: Pre-order. Pick up. Save your break.

A proof-of-concept PWA for pre-ordering campus canteen food into 5-minute pickup slots that match your break timetable.

**Live demo:** https://pre-serve-snowy.vercel.app · presenter view at [`/stage`](https://pre-serve-snowy.vercel.app/stage)

## Problem statement

On a large campus like LPU, students get a short break between classes, and most of it disappears at the canteen:

- **Students lose their break to the queue.** They walk across blocks, wait in a crowded line to order, pay, then wait again for a paper token to be called. Many give up and skip the meal or arrive late to the next class.
- **Kitchens get every order at once.** When a class lets out, hundreds of students hit the same counters in the same few minutes. The kitchen has no idea what's coming, so it either over-cooks and wastes food or runs out.
- **Pickup is chaotic.** Paper tokens get lost, names are shouted over the noise, and nobody knows when their food will actually be ready.
- **Food goes to waste.** Orders that are cancelled or never collected are thrown away, and the canteen loses that money.

## Our solution

PreServe lets students **pre-order and pay** from their phone into a **5-minute pickup slot** that fits their walk from class. Each canteen caps how many orders it accepts per slot, so the kitchen gets a steady, predictable queue instead of a rush. When the food is ready it goes on a numbered shelf, the student gets notified, and pickup is a **10-second QR scan**. If a student cancels, they get 50% back and the food is offered to other students at **50% off**, so it isn't wasted.

## Ask Petu: speak or type your order, get a ready-to-pay cart

**Petu** is PreServe's chubby, always-hungry food buddy, powered by **Google Gemini**. A floating **Ask Petu** button sits on every student screen (except checkout). Tap it and say or type what you want, with a budget if you have one: "2 samosa aur ek chai, 60 ke andar". Hinglish is fine.

PreServe sends **Google Gemini** the live state of every canteen on your campus: which are open right now, every dish with price, stock and prep time, and the walking time from the block you're in. Gemini picks the nearest canteen that has everything within your budget and **fills your cart**, so you just tap Checkout and pay. It never pays on its own.

Petu also answers questions about your own orders, using your real order data: "mera order ready hua?", "which shelf?", "kitna refund mila?". It gives the status in plain words, minutes left, the shelf and counter once it's ready, the collect-by time, and the refund if you cancelled. If you haven't ordered, it says so and offers to help.

When it can't find a perfect match:
- **Over budget:** it shows the closest match with how much over it is ("₹30 over") and an **Add anyway** button, plus alternatives that fit.
- **Sold out or closed:** it says so plainly and offers similar dishes.
- **Too vague** ("kuch bhi"): it asks one short question instead of guessing.
- **Your cart has another canteen's items:** it asks before replacing them.
- **Follow-ups:** tap chips like "Raise to ₹80" or "Veg only".

How it's built:
- Server-side Gemini call ([`api/assist.ts`](api/assist.ts), [`api/_gemini.ts`](api/_gemini.ts)), so the API key never reaches the browser.
- Structured JSON output (status, cart, alternatives, follow-up chips), with automatic fallback across Gemini Flash models when one is overloaded.
- **The server owns the facts:** every item, quantity, price and stock level is re-checked against the live menu, and the server recomputes totals and budget, correcting Gemini if it gets the maths wrong.
- Voice input uses the browser's speech recognition (en-IN). Gemini handles English, Hindi and Hinglish.

## Student interface

![Student home, canteen menu and pickup-time selection](docs/screenshots/preserve-student-ui-three-screens.png)

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-campus-picker.png" width="200"><br><sub>Pick your campus</sub></td>
    <td align="center"><img src="docs/screenshots/02-student-home.png" width="200"><br><sub>Canteens sorted by walk time</sub></td>
    <td align="center"><img src="docs/screenshots/03-canteen-menu.png" width="200"><br><sub>Canteen menu with live stock</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/05-time-slot-selection.png" width="200"><br><sub>Choose a 5-minute pickup slot</sub></td>
    <td align="center"><img src="docs/screenshots/06-checkout-serving-payment.png" width="200"><br><sub>Packed or dine-in, then pay</sub></td>
    <td align="center"><img src="docs/screenshots/08-order-token-qr.png" width="200"><br><sub>Pickup token and QR code</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/15-cancel-order-sheet.png" width="200"><br><sub>Cancel for a 50% refund</sub></td>
    <td align="center"><img src="docs/screenshots/17-flash-deals-home.png" width="200"><br><sub>Cancelled food at 50% off</sub></td>
    <td align="center"><img src="docs/screenshots/18-flash-deal-claim.png" width="200"><br><sub>Grab a flash deal</sub></td>
  </tr>
</table>

Kitchen and counter screens: [kitchen dashboard](docs/screenshots/10-kitchen-dashboard-tablet.png), [prep list](docs/screenshots/11-kitchen-prep-list.png), [pickup counter](docs/screenshots/12-pickup-counter-verified.png), [presenter view](docs/screenshots/13-presenter-view.png). Architecture: [user flow](docs/diagrams/01-user-flow.png), [system architecture](docs/diagrams/02-system-architecture.png).

PreServe supports a **shared class demo** backed by Supabase and a **local demo** that runs in one browser with localStorage. Payments are simulated in both modes.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN via --host)
npm run build      # typecheck + production build to dist/
npm run preview    # serve the build (service worker active)
```

## Set up the shared class demo

1. Create a dedicated Supabase project and run [the schema](supabase/schema.sql) in its SQL Editor.
2. Under **Authentication → Users**, create and confirm an email/password account for the presenter. In the SQL Editor, grant that user the kitchen role using their user UUID:

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"preserve_staff": true}'::jsonb
   where id = 'YOUR_STAFF_USER_UUID';
   ```

   If the presenter already signed in, sign out and back in to pick up the role.
3. Copy [the environment template](.env.example) to `.env.local` and fill in the Supabase URL and **publishable** key from the Connect dialog. Restart Vite. Leave both values unset to use local mode.
4. On the laptop, open `/stage`, sign in with the staff account and select the canteen. Use **Lunch demo** to set the demo clock to 12:38 PM IST. Open the kitchen panel’s **Settings** tab to set that canteen’s capacity per 5-minute slot. On a separate phone, open the student link, select the same campus and canteen, enter a display name and place an order. The kitchen refreshes automatically every two seconds. Use the kitchen queue to advance the order and watch the status update on the phone.

Student profiles and demo wallet balances stay on the device. A student can see their own orders on that browser, and signed-in staff can see the named orders for the class. Reset the shared demo from the staff controls after the session.

## Deploy to Vercel

Import the repo on Vercel and set the same two environment variables on the target environment if you want the shared demo. For a local-only demo leave the variables unset. The `vercel.json` sets the Vite build, route rewrites and cache headers. Vercel's HTTPS enables the camera QR scanner. Open `/stage` on the deployed app for the presenter view and share the root URL with students.

## How it works

1. **Onboarding:** pick your **campus** (multi-college), then enter a display name for the shared demo. The local demo also asks for a registration number and department.
2. **Home:** tell it which block your class is in right now (rooms change day to day). Every canteen across the campus blocks is listed and sorted by walking time, each with its open hours, live load and next free pickup slot. Search finds canteens or dishes.
3. **Canteen:** each canteen has its own menu, prices, stock and kitchen. Each order comes from one canteen; adding items from another canteen asks before starting a new cart.
4. **Checkout:** choose "Coming from" (block) and "Free at" (now, or when your class ends). It works out when you'll arrive and recommends a 5-minute slot that still has room. **Choose a custom time** shows every remaining slot for the selected hour that day. LPU canteens run from 8:00 AM to 8:00 PM IST, with the final pickup slot starting at 7:55 PM.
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
src/lib/store.ts   ← student and kitchen actions, local demo and cached profile
src/lib/backend.ts ← Supabase connection and database calls
src/lib/sync.ts    ← shared snapshots and kitchen updates
src/lib/time.ts    ← canteen hours → 5-min slots, demo clock
src/lib/seed.ts    ← campuses, blocks, canteens, dish catalog, walk times
src/lib/canteen.ts ← live canteen status (open, load, next slot, walk)
src/routes/student ← student app
src/routes/staff   ← kitchen + counter (per canteen)
src/routes/Stage   ← presenter split view
```

Local cross-tab sync uses the `storage` event. In shared mode only the presenter runs the simulated kitchen. Web Locks select one tab per browser to run the timer, and database checks reject stale edits from another staff device.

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
