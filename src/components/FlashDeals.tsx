import { Flame, MapPin, ShieldAlert, Timer, Wallet, Zap } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useNow } from "../lib/hooks";
import { blockOf, canteenById, dishPhoto } from "../lib/seed";
import { DEAL_DISCOUNT, isLiveDeal, useApp } from "../lib/store";
import { fmtDur, fmtTime } from "../lib/time";
import type { Deal, PayMethod } from "../lib/types";
import { inr, toast } from "../lib/ui";
import { ScrollRow } from "./ScrollRow";
import { QtyStepper, ServingTag, Sheet } from "./ui";

const OFF = `${Math.round(DEAL_DISCOUNT * 100)}% OFF`;

/** Cancelled food from other students, flashed on the home screen until its pickup window closes. */
export function FlashDeals() {
  const t = useNow(1000);
  const user = useApp((s) => s.user)!;
  const all = useApp((s) => s.deals);
  const [open, setOpen] = useState<string | null>(null);
  const deals = all
    .filter(
      (d) =>
        isLiveDeal(d, t) &&
        canteenById(d.canteenId)?.campusId === user.campusId,
    )
    .sort((a, b) => a.expiresAt - b.expiresAt);
  // Looked up in all deals so the sheet can say "missed it" if someone else pays first.
  const picked = all.find((d) => d.id === open);
  if (!deals.length && !picked) return null;

  return (
    <section className="mt-4" aria-label="Flash deals">
      {deals.length > 0 && (
        <>
          <div className="mb-2 flex items-center gap-2 px-5">
            <span className="grid size-7 place-items-center rounded-full bg-chili text-white">
              <Zap size={15} className="fill-current" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg leading-tight font-bold">
                Flash deals · {OFF}
              </h2>
              <p className="text-xs text-muted">
                Someone cancelled. The food's already cooking. First to pay gets
                it.
              </p>
            </div>
          </div>
          <ScrollRow
            tone="light"
            className="snap-x gap-3 px-5 pb-1 [scroll-padding-inline:20px]"
            barClassName="mx-5"
          >
            {deals.map((d) => (
              <DealCard
                key={d.id}
                d={d}
                t={t}
                mine={d.sellerId === user.id}
                onGrab={() => setOpen(d.id)}
              />
            ))}
          </ScrollRow>
        </>
      )}
      <Sheet
        open={!!picked}
        onClose={() => setOpen(null)}
        title="Grab this deal"
      >
        {picked && <ClaimDeal d={picked} t={t} onDone={() => setOpen(null)} />}
      </Sheet>
    </section>
  );
}

function DealCard({
  d,
  t,
  mine,
  onGrab,
}: {
  d: Deal;
  t: number;
  mine: boolean;
  onGrab: () => void;
}) {
  const c = canteenById(d.canteenId)!;
  const left = d.expiresAt - t;
  return (
    <div className="card flex w-[15.5rem] shrink-0 snap-start flex-col overflow-hidden">
      <div className="relative h-28">
        <img
          src={dishPhoto(d.dishId)}
          alt=""
          className="size-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <span className="absolute top-2 left-2 rounded-full bg-chili px-2 py-0.5 text-[11px] font-extrabold tracking-wide text-white">
          {OFF}
        </span>
        <span
          className={`absolute top-2 right-2 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${left < 5 * 60_000 ? "bg-chili-50 text-chili" : "bg-paper/95 text-ink"}`}
        >
          <Timer size={11} /> {fmtDur(left)}
        </span>
        <p className="absolute right-2.5 bottom-2 left-2.5 truncate font-display text-lg leading-tight font-bold text-white">
          {d.name}
        </p>
      </div>
      <div className="flex flex-1 flex-col p-3">
        <p className="flex items-center gap-1 truncate text-xs text-muted">
          <MapPin size={11} className="shrink-0" /> {c.name} · {blockOf(c).name}
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {d.stage === "ready"
            ? `On shelf ${d.shelf} now`
            : `Ready around ${fmtTime(d.slotStart)}`}{" "}
          · {d.left} left
        </p>
        <div className="mt-2 flex items-center justify-between">
          <span>
            <span className="font-display text-xl font-extrabold text-chili">
              {inr(d.dealPrice)}
            </span>{" "}
            <s className="text-sm text-muted">{inr(d.price)}</s>
          </span>
          {mine ? (
            <span className="rounded-full bg-cream px-2.5 py-1 text-[11px] font-semibold text-muted">
              Your cancel
            </span>
          ) : (
            <button
              onClick={onGrab}
              className="tap rounded-full bg-chili px-4 py-1.5 text-sm font-bold text-white"
            >
              Grab
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ClaimDeal({
  d,
  t,
  onDone,
}: {
  d: Deal;
  t: number;
  onDone: () => void;
}) {
  const nav = useNavigate();
  const user = useApp((s) => s.user)!;
  const claimDeal = useApp((s) => s.claimDeal);
  const [qty, setQty] = useState(1);
  const [pay, setPay] = useState<PayMethod>("wallet");
  const [busy, setBusy] = useState(false);
  const c = canteenById(d.canteenId)!;
  const q = Math.min(qty, d.left);
  const total = q * d.dealPrice;
  const short = pay === "wallet" && user.wallet < total;

  if (!busy && !isLiveDeal(d, t))
    return (
      <div className="py-4 text-center">
        <img
          src={dishPhoto(d.dishId)}
          alt=""
          className="mx-auto size-20 rounded-2xl object-cover grayscale"
        />
        <p className="mt-3 font-display text-xl font-bold">
          {d.status === "expired"
            ? "This deal ended"
            : "Someone grabbed it first"}
        </p>
        <p className="mt-1 text-sm text-muted">
          {d.status === "expired"
            ? "The pickup window for this food has closed."
            : `The ${d.name} went to a faster student. Keep an eye out, deals pop up whenever someone cancels.`}
        </p>
        <button
          onClick={onDone}
          className="tap mt-5 w-full rounded-2xl bg-ink py-3 font-semibold text-white"
        >
          Okay
        </button>
      </div>
    );

  const buy = () => {
    setBusy(true);
    setTimeout(
      async () => {
        const r = await claimDeal(d.id, q, pay);
        setBusy(false);
        if (!r.ok) return toast("Missed it", r.error, "bad");
        onDone();
        toast(
          `Rescued! ${r.order.token}`,
          `You saved ${inr(q * (d.price - d.dealPrice))}. Pick it up at ${c.pickupPoint}.`,
          "ok",
        );
        nav(`/orders/${r.order.id}`);
      },
      pay === "upi" ? 1200 : 600,
    );
  };

  return (
    <div>
      <div className="flex gap-3">
        <img
          src={dishPhoto(d.dishId)}
          alt=""
          className="size-20 rounded-2xl object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight font-bold">
            {d.name}
          </p>
          <p className="truncate text-xs text-muted">
            {c.name} · {c.pickupPoint}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <ServingTag serving={d.serving} />
            <span className="inline-flex items-center gap-1 rounded-full bg-chili-50 px-2 py-0.5 text-[11px] font-semibold text-chili">
              <Flame size={11} /> Ends in {fmtDur(d.expiresAt - t)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-2xl bg-cream px-4 py-3">
        <div>
          <p className="text-sm font-semibold">
            {inr(d.dealPrice)}{" "}
            <s className="font-normal text-muted">{inr(d.price)}</s> each
          </p>
          <p className="text-xs text-muted">{d.left} available</p>
        </div>
        {d.left > 1 ? (
          <QtyStepper
            qty={q}
            max={d.left}
            onChange={(x) => setQty(Math.max(1, Math.min(d.left, q + x)))}
          />
        ) : (
          <b>1×</b>
        )}
      </div>

      <p className="mt-3 text-[13px]">
        <b>Pickup:</b>{" "}
        {d.stage === "ready"
          ? `waiting on shelf ${d.shelf}`
          : `ready around ${fmtTime(d.slotStart)}`}
        . Collect by <b>{fmtTime(d.expiresAt)}</b>.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {(["wallet", "upi"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setPay(m)}
            className={`tap flex items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-left text-sm ${pay === m ? "border-indigo bg-indigo-50" : "border-line"}`}
          >
            {m === "wallet" ? (
              <Wallet size={17} className="text-indigo" />
            ) : (
              <span className="text-[10px] font-black text-indigo">UPI</span>
            )}
            <span>
              <span className="block font-semibold">
                {m === "wallet" ? "Wallet" : "UPI"}
              </span>
              {m === "wallet" && (
                <span
                  className={`text-[11px] ${user.wallet < total ? "text-chili" : "text-muted"}`}
                >
                  {inr(user.wallet)}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>

      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted">
        <ShieldAlert size={14} className="mt-px shrink-0" /> Flash deals are
        final sale. They can't be cancelled or refunded.
      </p>

      <button
        onClick={buy}
        disabled={busy || short}
        className="tap mt-4 w-full rounded-2xl bg-chili py-3.5 font-bold text-white disabled:opacity-50"
      >
        {busy
          ? "Paying…"
          : short
            ? "Not enough wallet balance"
            : `Pay ${inr(total)} · save ${inr(q * (d.price - d.dealPrice))}`}
      </button>
    </div>
  );
}
