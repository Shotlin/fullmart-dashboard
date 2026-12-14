import { useState } from "react";
import { cash, Grid, Metrics } from "./Reports";
import { subscription, addDays, usage } from "../lib/terms.mjs";
import { day, modules } from "../lib/modules.mjs";
import { X, Settings2, ChevronRight } from "lucide-react";
const match = (q, ...values) =>
  values.join(" ").toLowerCase().includes(q.toLowerCase().trim());
const sum = (rows, key) => rows.reduce((a, r) => a + (r[key] || 0), 0);
const stamp = (t) =>
  new Date(t).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
const statusLabel = (x) =>
  x.status === "Due soon"
    ? x.left === 0
      ? "Expires today"
      : x.left + " day" + (x.left === 1 ? "" : "s") + " left"
    : x.status;
const details = (obj) => (
  <dl>
    {Object.entries(obj).map(([name, val]) => (
      <div className="line" key={name}>
        <dt>{name}</dt>
        <dd>{val}</dd>
      </div>
    ))}
  </dl>
);
const planName = (s, t) => s.plans.find((x) => x.id === t?.plan)?.name || "—";
export function Billing({ scope, data, q, open }) {
  const [filter, set] = useState("All");
  const eligible = scope.filter((m) => m.index < 4);
  const records = eligible.flatMap((m) => {
    const s = data[m.id];
    return s.partners
      .filter(
        (p) => p.status === "Active" || s.terms.some((t) => t.partner === p.id),
      )
      .map((p) => {
        const term = subscription(s, p.id);
        return { p, m, s, ...term };
      });
  });
  const soon = records.filter((r) => r.status === "Due soon");
  const visible = records
    .filter(
      ({ p, m, s, current, latest, status }) =>
        (filter === "All" || filter === status) &&
        match(
          q,
          p.name,
          p.phone,
          m.name,
          planName(s, current || latest),
          p.owner,
        ),
    )
    .sort((a, b) => (a.left ?? 999) - (b.left ?? 999));
  return (
    <>
      <Metrics
        values={[
          [
            "Current terms",
            records.filter((r) => r.current).length,
            "Including renewals due",
          ],
          [
            "Due within 2 days",
            soon.length,
            "Through " + stamp(addDays(day(), 2)),
          ],
          [
            "Expired",
            records.filter((r) => r.status === "Expired").length,
            "Awaiting renewal",
          ],
          [
            "Current term value",
            cash(records.reduce((n, r) => n + (r.current?.fee || 0), 0)),
            "Demo fees · 30 days",
          ],
        ]}
      />
      {eligible.map((m) => (
        <section key={m.id}>
          <div className="sectionTitle">
            <h2>{m.name} plans</h2>
            <span>30 days per term</span>
          </div>
          <div className="plans">
            {data[m.id].plans.map((x) => (
              <button
                key={x.id}
                onClick={() => open("plans", m, { ...x, plan: x.id })}
              >
                <strong>
                  {x.name}
                  <Settings2 />
                </strong>
                <b>{cash(x.fee)}</b>
                <span>{x.why}</span>
                <small>
                  {
                    records.filter(
                      (r) => r.m.id === m.id && r.current?.plan === x.id,
                    ).length
                  }{" "}
                  current vendors · Edit price
                </small>
              </button>
            ))}
          </div>
        </section>
      ))}
      <section>
        <div className="sectionTitle">
          <h2>Vendor subscriptions</h2>
          <select
            aria-label="Subscription status"
            value={filter}
            onChange={(e) => set(e.target.value)}
          >
            {["All", "Due soon", "Expired", "Active", "No plan"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <Grid
          head={[
            "Vendor",
            "Module",
            "Plan",
            "Term fee",
            "Valid through",
            "Status",
          ]}
          rows={visible.map((r) => {
            const term = r.current || r.latest;
            return [
              r.p.name,
              r.m.name,
              planName(r.s, term),
              term ? cash(term.fee) : "—",
              term ? stamp(term.end) : "—",
              <span
                className={
                  "badge " +
                  ({ Expired: "red", Active: "green", "Due soon": "amber" }[
                    r.status
                  ] || "blue")
                }
              >
                {r.current && r.current !== r.latest
                  ? "Renewed to " + stamp(r.latest.end)
                  : statusLabel(r)}
              </span>,
            ];
          })}
          onOpen={(i) =>
            open("terms", visible[i].m, { partner: visible[i].p.id })
          }
        />
      </section>
      <p>
        Open a vendor to assign or renew a plan. Price edits apply to future
        terms. No payments are collected.
      </p>
    </>
  );
}
export function Directory({ scope, data, q, open, view, from }) {
  const people = new Map(),
    rider = view === "riders",
    channel = view === "channels";
  for (const m of channel ? [] : scope) {
    const s = data[m.id];
    const index = new Map();
    for (const p of rider ? s.riders : s.customers) {
      const key = p.phone;
      if (!people.has(key)) people.set(key, { ...p, orders: [], m });
      index.set(p.id, people.get(key));
    }
    for (const o of s.orders) {
      if (o.time < from) continue;
      const person = index.get(rider ? o.rider : o.customerId);
      if (person)
        person.orders.push({
          ...o,
          mod: m.id,
          done: o.status === m.steps.at(-1),
        });
    }
  }
  const list = [...people.values()]
    .filter(
      (x) =>
        (!rider || x.orders.length) &&
        match(q, x.name, x.phone, x.area, x.email, x.vehicle, x.address),
    )
    .map((x) => {
      x.orders.sort((a, b) => b.time - a.time);
      const done = x.orders.filter((o) => o.done);
      return {
        ...x,
        value: sum(done, "amount"),
        tips: sum(done, "tip"),
        count: done.length,
      };
    })
    .sort((a, b) => (rider ? b.tips - a.tips : b.value - a.value));
  const total = sum(list, "value"),
    count = sum(list, "count"),
    tips = sum(list, "tips");
  const [kind, choose] = useState("All");
  if (channel) {
    const orders = scope
      .flatMap((m) =>
        data[m.id].orders
          .filter((o) => o.time >= from && o.status === m.steps.at(-1))
          .map((o) => ({
            ...o,
            m,
            merchant: data[m.id].partners.find((p) => p.id === o.partner)?.name,
          })),
      )
      .sort((a, b) => b.time - a.time);
    const pos = orders.filter((x) => x.channel === "POS"),
      cod = orders.filter((x) => x.payment === "COD");
    const visible = orders.filter(
      (x) =>
        (kind === "All" || x.channel === kind || x.payment === kind) &&
        match(q, x.customer, x.phone, x.m.name, x.merchant, x.item, x.id),
    );
    return (
      <>
        <Metrics
          values={[
            ["POS sales", cash(sum(pos, "amount")), pos.length + " receipts"],
            ["COD sales", cash(sum(cod, "amount")), cod.length + " orders"],
            [
              "UPI sales",
              cash(
                sum(
                  orders.filter((x) => x.payment === "UPI"),
                  "amount",
                ),
              ),
              "Across channels",
            ],
            ["Completed", orders.length, "All methods"],
          ]}
        />
        <section>
          <div className="sectionTitle">
            <h2>Sales ledger</h2>
            <select
              aria-label="Sales channel"
              value={kind}
              onChange={(e) => choose(e.target.value)}
            >
              {[
                "All",
                "POS",
                "App",
                "COD",
                "UPI",
                "Card",
                "Cash",
                "Booking",
                "Ride",
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          <Grid
            head={[
              "Receipt",
              "Module",
              "Vendor",
              "Channel",
              "Payment",
              "Value",
              "Date",
            ]}
            rows={visible.map((x) => [
              "#" + x.id,
              x.m.name,
              x.merchant,
              x.channel,
              x.payment,
              cash(x.amount),
              day(x.time),
            ])}
            onOpen={(i) => open("orders", visible[i].m, visible[i])}
          />
        </section>
      </>
    );
  }
  return (
    <>
      <Metrics
        values={
          rider
            ? [
                ["Riders", list.length, "With assigned work"],
                ["Completed", count, "Deliveries and trips"],
                ["Total tips", cash(tips), "Separate from fares"],
                [
                  "Average tip",
                  cash(count ? tips / count : 0),
                  "Per completion",
                ],
              ]
            : [
                ["Customers", list.length, "Registered profiles"],
                [
                  "Repeat buyers",
                  list.filter((x) => x.count > 1).length,
                  "2+ completed",
                ],
                ["Sales", cash(total), "Excluding tips"],
                [
                  "Per customer",
                  cash(list.length ? total / list.length : 0),
                  "Completed sales",
                ],
              ]
        }
      />
      <section>
        <div className="sectionTitle">
          <div>
            <h2>{rider ? "Riders and drivers" : "Customer directory"}</h2>
            {rider && scope.some((m) => m.index < 4) && (
              <a
                href={
                  "#/" + (scope.length > 1 ? "all" : scope[0].id) + "/delivery"
                }
              >
                Set delivery pay →
              </a>
            )}
          </div>
          <span>{list.length} results</span>
        </div>
        <Grid
          head={
            rider
              ? ["Name", "Phone", "Vehicle", "Zone", "Completed", "Tips"]
              : ["Name", "Phone", "Area", "Orders", "Spent", "Last order"]
          }
          rows={list.map((x) =>
            rider
              ? [x.name, x.phone, x.vehicle, x.area, x.count, cash(x.tips)]
              : [
                  x.name,
                  x.phone,
                  x.area,
                  x.orders.length,
                  cash(x.value),
                  x.orders.length ? stamp(x.orders[0].time) : "—",
                ],
          )}
          onOpen={(i) => open(view, list[i].m, list[i])}
        />
      </section>
    </>
  );
}
export function BusinessEditor({
  action: a,
  row: r,
  m,
  data,
  close,
  error,
  busy,
  save,
  open,
}) {
  const s = data[m.id],
    p = s.partners.find((p) => p.id === r.partner);
  const sub = p && subscription(s, p.id);
  const [plan, set] = useState(r.plan || sub?.latest?.plan || "pos");
  const offer = s.plans.find((x) => x.id === plan);
  const start =
    sub?.latest && sub.latest.end >= day() ? addDays(sub.latest.end, 1) : day();
  const [limit, more] = useState(8);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (a === "plans")
          save({ plan, ...Object.fromEntries(new FormData(e.currentTarget)) });
        else if (a === "terms") save({ partner: p.id, plan });
      }}
    >
      <div className="line">
        <h2>{a === "plans" ? m.name + " · " + r.name : p?.name || r.name}</h2>
        <button aria-label="Close" type="button" onClick={close}>
          <X />
        </button>
      </div>
      {a === "plans" ? (
        <>
          <label>
            Price per 30 days (₹)
            <input
              name="fee"
              type="number"
              required
              min="0"
              step=".01"
              max="100000"
              defaultValue={r.fee}
            />
          </label>
          <label>
            What this covers
            <input name="why" required maxLength={80} defaultValue={r.why} />
          </label>
          <p>Existing and scheduled terms keep their original price.</p>
          <button className="primary" disabled={busy}>
            Save plan
          </button>
        </>
      ) : a === "terms" ? (
        <>
          {details({
            Module: m.name,
            Phone: p.phone || "—",
            Status: statusLabel(sub),
            "Current plan": planName(s, sub.current),
          })}
          {sub.terms.map((t) => {
            const counts = usage(s, m, t);
            return (
              <div key={t.start} className="proof">
                <strong>
                  {planName(s, t)} · {cash(t.fee)}
                </strong>
                {stamp(t.start)} – {stamp(t.end)}
                <span>{t.why}</span>
                {t.start <= day() ? (
                  <div className="usage">
                    <b>
                      {counts.pos} POS receipts · {counts.cod} COD orders
                    </b>
                    <small>{cash(counts.value)} in completed sales</small>
                  </div>
                ) : (
                  <span>Scheduled renewal</span>
                )}
              </div>
            );
          })}
          {p.status !== "Active" ? (
            <p>Activate this vendor before assigning a plan.</p>
          ) : start > addDays(day(), 30) ? (
            <p>A renewal is already scheduled.</p>
          ) : (
            <>
              <label>
                Next plan
                <select value={plan} onChange={(e) => set(e.target.value)}>
                  {s.plans.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} · {cash(x.fee)}
                    </option>
                  ))}
                </select>
              </label>
              <span>{offer.why}</span>
              <strong>
                {stamp(start)} – {stamp(addDays(start, 29))}
              </strong>
              <button className="primary" disabled={busy}>
                {sub.latest ? "Renew" : "Assign"} for {cash(offer.fee)}
              </button>
            </>
          )}
        </>
      ) : (
        <>
          {details({
            Phone: r.phone,
            Area: r.area,
            ...(a === "customers"
              ? {
                  Email: r.email,
                  Address: r.address,
                  Joined: stamp(r.joined),
                  Spent: cash(r.value),
                }
              : { Vehicle: r.vehicle, Tips: cash(r.tips) }),
            Completed: r.count,
          })}
          <h2>Order history</h2>
          {r.orders.slice(0, limit).map((o) => (
            <button
              className="line history"
              type="button"
              key={o.id}
              onClick={() => open("orders", scopeModule(o.mod), o)}
            >
              <span>
                #{o.id} · {o.item}
                <small>
                  {stamp(o.time)} · {o.status}
                  {o.tip ? " · Tip " + cash(o.tip) : ""}
                </small>
              </span>
              {cash(o.amount)}
              <ChevronRight />
            </button>
          ))}
          {limit < r.orders.length && (
            <button type="button" onClick={() => more(limit + 10)}>
              Show more
            </button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function scopeModule(id) {
  return modules.find((x) => x.id === id);
}
