# PreServe presentation brief

PreServe is a mobile-first campus canteen PWA. Students order ahead for a five-minute pickup slot. The kitchen prepares orders against that slot, and the counter verifies a QR code or token. When a student cancels an eligible order, the app offers that food for the same slot at half price.

Screenshots use fictional demo profiles and simulated payments. The saved files are rooted at `/home/aryan/Development/Pre-Serve`.

## 1. Tech stack

- TypeScript 7.0.2, TSX, HTML, CSS, and PostgreSQL SQL/PL/pgSQL.
- React and React DOM 19.3.1, React Router 8.5.3, Tailwind CSS 4.3.5, and Zustand 5.1.0.
- Vite 8.4.0 and vite-plugin-pwa 2.0.0 build the installable PWA and Workbox service worker.
- Supabase Data API and PostgreSQL functions serve the shared demo. The client uses @supabase/supabase-js 2.118.0 and polls approximately every 1.8 seconds. Local mode uses browser localStorage.
- Students enter a display name in shared mode. A random browser-held key gives the browser access to its own orders. Staff use Supabase email/password login, with a verified staff role for the kitchen, counter, and presenter screens.
- Demo wallet, UPI checkout, and refunds use app state. Payment processing is simulated.
- Vercel hosts the static frontend and Supabase hosts the backend and authentication. The student app is live at https://pre-serve-snowy.vercel.app/ and the presenter view is live at https://pre-serve-snowy.vercel.app/stage with staff sign-in.
- Motion 14.14.0 animates the UI. Lucide React 1.83.0 supplies icons. qrcode 1.5.4 generates pickup codes, and qr-scanner 1.4.2 reads them. Fonts are Bricolage Grotesque and Inter.

## 2. Architecture

- **Student flow** — campus and display name → menu and cart → suggested or custom pickup → demo payment → named kitchen queue → ready on shelf → scan and handover.
- **Shared system** — the React app reads and writes through SQL functions exposed via Supabase. PostgreSQL owns availability, orders, and deal claims. Staff sessions protect kitchen data. The browser keeps the student profile, demo wallet, cart, and cached order information.
- **Presenter view** — `/stage` embeds the student, kitchen, and pickup counter screens. It uses three columns on wide displays and panel tabs on smaller screens.

### Diagram files

- User flow PNG and editable Mermaid — `/home/aryan/Development/Pre-Serve/docs/diagrams/01-user-flow.png` and `/home/aryan/Development/Pre-Serve/docs/diagrams/01-user-flow.mmd`
- System architecture PNG and editable Mermaid — `/home/aryan/Development/Pre-Serve/docs/diagrams/02-system-architecture.png` and `/home/aryan/Development/Pre-Serve/docs/diagrams/02-system-architecture.mmd`
- Cancellation and resale PNG and editable Mermaid — `/home/aryan/Development/Pre-Serve/docs/diagrams/03-cancel-resale.png` and `/home/aryan/Development/Pre-Serve/docs/diagrams/03-cancel-resale.mmd`

### Folder structure, two levels

```text
Pre-Serve/
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── components/
│   ├── lib/
│   └── routes/
├── supabase/
│   └── schema.sql
├── public/
│   ├── food/
│   └── img/
├── docs/
│   ├── diagrams/
│   ├── logo/
│   ├── screenshots/
│   └── PRESENTATION_BRIEF.md
├── package.json
├── vite.config.ts
└── vercel.json
```

## 3. Key functions and screens

1. `PickupTimePicker`, `src/routes/student/PickupTimePicker.tsx` — offers three suitable suggestions plus a by-hour picker for all remaining slots that day.
2. `demo_place_order`, `supabase/schema.sql` — validates the canteen’s hours, cut-off, capacity, and stock, and creates the order and token atomically.
3. `Kitchen`, `src/routes/staff/Kitchen.tsx` — shows the named queue, prep lists, stock, delays, and capacity settings for the selected canteen.
4. `Counter`, `src/routes/staff/Counter.tsx` — checks a scanned or typed token and records the handover.
5. `Stage`, `src/routes/Stage.tsx` — combines the three app views and presenter controls.
6. `startSync`, `src/lib/sync.ts` — refreshes shared state and sends staff updates to Supabase.
7. `demo_cancel_order`, `supabase/schema.sql` — cancels an eligible order, records the simulated refund, and offers its food for resale.
8. `demo_claim_deal`, `supabase/schema.sql` — atomically claims available portions and issues a replacement order.

## 4. Cancellation and resale

An active regular order can be cancelled while its status is placed, preparing, or ready, up to its original pickup deadline. The demo refund is 50% of the order total, rounded to the nearest rupee, and an eligible wallet order gets a simulated credit. Each order line becomes a separate flash deal at half the unit price, rounded down. The buyer selects that individual offer and gets the same food, canteen, and pickup slot. The new order inherits the preparation stage and existing shelf when available and receives its own pickup token.

The first successful transaction claims the requested quantity. A second buyer can complete their claim if enough remains. Sold-out offers close immediately. Claims also close at slot start plus 20 minutes and the kitchen delay recorded when the offer was created. Expiry is enforced at the database when a claim comes in. The running kitchen timer marks expired offers and counts remaining units as unsold. Flash-deal orders are final sale.

### Pseudocode

```text
CANCEL
  Lock the transaction and check the caller is allowed to cancel.
  Return the existing refund and deals when retrying a successful cancellation.
  Reject ineligible orders or orders past their pickup window.
  Calculate the half refund.
  For every order line, create a half-price deal with the original pickup details.
  Save the refund, the cancelled order and its deals together.

CLAIM
  Lock the transaction and return any existing order for this request.
  Reject an own, expired, unavailable or insufficient-quantity deal.
  Create the new order and token using the original food and slot.
  Deduct the claimed quantity and mark the deal sold if zero remains.
  Save the updated deal and new order together.

EXPIRE
  Stop accepting claims at the deadline.
  When the kitchen timer runs, report remaining portions as unsold.
```

### Actual shared-mode cancellation function

Source — `/home/aryan/Development/Pre-Serve/supabase/schema.sql`. The adjacent `demo_claim_deal` function handles purchase and locking.


```sql
create or replace function public.demo_cancel_order(p_key text, p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  owner bytea := public.demo_owner(p_key);
  o jsonb;
  l jsonb;
  d jsonb;
  deals jsonb := '[]'::jsonb;
  t bigint;
  expires bigint;
  refund int;
begin
  perform pg_advisory_xact_lock(172534286);
  select data into o from public.docs where kind = 'order' and id = p_id
    and (owner_key = owner or (public.demo_is_staff() and data->>'userId' = 'sim' and owner_key is null));
  if not found then raise exception 'Order not found.'; end if;
  if o->>'status' = 'cancelled' then
    select coalesce(jsonb_agg(jsonb_set(data, '{claims}', '[]'::jsonb)), '[]'::jsonb) into deals
      from public.docs where kind = 'deal' and data->>'fromOrderId' = p_id;
    return jsonb_build_object('order', o, 'deals', deals, 'refund', o->'refund');
  end if;
  t := public.demo_now();
  expires := (o->>'slotStart')::bigint + 1200000 + 60000 * coalesce((
    select (data->>'delayMin')::int from public.docs where kind = 'ops' and id = o->>'canteenId'
  ), 0);
  if o ? 'dealId' or o->>'status' not in ('placed', 'preparing', 'ready') or t >= expires then
    raise exception 'This order can no longer be cancelled.';
  end if;
  refund := round((o->>'total')::numeric / 2);
  for l in select value from jsonb_array_elements(o->'lines') loop
    d := l || jsonb_strip_nulls(jsonb_build_object(
      'id', gen_random_uuid(), 'canteenId', o->>'canteenId', 'fromOrderId', p_id, 'sellerId', o->>'userId',
      'dealPrice', (l->>'price')::int / 2, 'left', l->'qty', 'slotStart', o->'slotStart',
      'serving', coalesce(o->>'serving', 'packed'), 'stage', o->>'status', 'shelf', o->'shelf',
      'readyAt', o->'readyAt', 'createdAt', t, 'expiresAt', expires, 'status', 'live', 'claims', '[]'::jsonb
    ));
    insert into public.docs (kind, id, data, owner_key) values ('deal', d->>'id', d, owner);
    deals := deals || jsonb_build_array(d);
  end loop;
  o := o || jsonb_build_object('status', 'cancelled', 'cancelledAt', t, 'refund', refund);
  update public.docs set data = o where kind = 'order' and id = p_id;
  return jsonb_build_object('order', o, 'deals', deals, 'refund', refund);
end $$;

```

## 5. Data model

- **PostgreSQL `docs`** — composite key `(kind, id)`, JSONB `data`, and a hashed `owner_key` where applicable. Stores orders, flash deals, live stock, per-canteen operations, and shared settings and clock records.
- **Order document** — order ID, token, student profile ID and display name, canteen ID, slot start, lines, total, payment and serving method, status, shelf and timestamps, refund, and optional deal ID.
- **Deal document** — original order and item IDs, seller ID, canteen, slot, original and deal price, initial and remaining quantity, status, expiry and claims.
- **`demo_menu`** — item ID, canteen, dish, name, price and starting stock. Live stock is maintained separately in `docs`.
- **`demo_canteens`** — canteen ID and opening and closing times. Canteen operations in `docs` store the slot capacity and delay. Slot loads are derived from orders grouped by canteen ID and five-minute slot start.
- **Users** — staff accounts live in Supabase Auth. The student profile, browser order key, and mock wallet live in browser storage.

## 6. Implemented and mocked features

- Campus and block selection, canteen and dish search, estimated walks, menus, stock indicators, single-canteen cart, packed or dine-in service, suggested and custom pickups.
- LPU hours are **8:00 AM to 8:00 PM IST**. The final scheduled pickup starts at **7:55 PM**. Staff can set **1–999 orders per five-minute slot per canteen**, with 15 as the default.
- Cross-device named kitchen queue in shared mode, order tracking, kitchen prep and batch controls, stock, delays, shelf labels, order QR and token, counter verification and handover stats.
- 50% cancellation refund, 50% flash deals, first successful claims, support for partial claims, timed expiry and unsold counts.
- Presenter controls for lunch time, rush, delays, simulated cancellation and reset. PWA installation, cached assets and previously viewed order details, with connectivity needed for shared checkout and updates.
- Simulated payment, wallet and refunds, seed menus, mock rush orders, and optional simulated kitchen progression. Production college SSO, payment gateway and ledger, scheduled background jobs, and background push are outside this implementation.

## Slide asset paths

- Title logo — `/home/aryan/Development/Pre-Serve/docs/logo/preserve-logo-transparent.png`
- Student home — `/home/aryan/Development/Pre-Serve/docs/screenshots/02-student-home.png`
- Canteen menu — `/home/aryan/Development/Pre-Serve/docs/screenshots/03-canteen-menu.png`
- Custom pickup time — `/home/aryan/Development/Pre-Serve/docs/screenshots/05-time-slot-selection.png`
- Serving and demo payment — `/home/aryan/Development/Pre-Serve/docs/screenshots/06-checkout-serving-payment.png`
- Order token and QR — `/home/aryan/Development/Pre-Serve/docs/screenshots/08-order-token-qr.png`
- Named kitchen queue — `/home/aryan/Development/Pre-Serve/docs/screenshots/10-kitchen-dashboard-tablet.png`
- Presenter view — `/home/aryan/Development/Pre-Serve/docs/screenshots/13-presenter-view.png`
- Cancellation and refund sheet — `/home/aryan/Development/Pre-Serve/docs/screenshots/15-cancel-order-sheet.png`
- Buyer flash deals — `/home/aryan/Development/Pre-Serve/docs/screenshots/17-flash-deals-home.png`
- Claim checkout — `/home/aryan/Development/Pre-Serve/docs/screenshots/18-flash-deal-claim.png`
- Kitchen flash-deal summary — `/home/aryan/Development/Pre-Serve/docs/screenshots/20-kitchen-flash-deals.png`
- Per-canteen capacity — `/home/aryan/Development/Pre-Serve/docs/screenshots/22-kitchen-slot-capacity.png`
