import { useState } from "react";
import { Grid, Metrics, cash } from "./Reports";
import { day } from "../lib/modules.mjs";
import { covers, reasons } from "../lib/operations.mjs";
import MapView from "./Map";
export function Coverage({ rows }) {
  const [point, set] = useState();
  const matches = point
    ? rows.filter((z) => covers(z, point.lat, point.lng))
    : [];
  return (
    <>
      <MapView
        zones={rows.map(({ lat, lng, radius, status }) => ({
          lat,
          lng,
          radius,
          status,
        }))}
        onPick={set}
      />
      <section className="check">
        <h2>Check serviceability</h2>
        <p>
          Select a map point to check active zones. Search by PIN code above to
          narrow the list.
        </p>
        {point && (
          <>
            <strong>
              {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
            </strong>
            <p>
              {matches
                .map(
                  (z) => z.m.name + " · " + z.name + " · " + cash(z.fee || 0),
                )
                .join(" / ") || "Outside all visible active zones"}
            </p>
          </>
        )}
      </section>
    </>
  );
}
export function Movement({ m, s, a, field, v, update }) {
  const batches = (s.batches || []).filter(
    (b) => b.item === Number(v.item) && b.remaining > 0,
  );
  const stock = m.index < 4;
  return (
    <>
      <label>
        Listing
        <select
          required
          value={v.item || ""}
          onChange={(e) => update({ ...v, item: e.target.value, batch: "" })}
        >
          <option value="">Choose listing</option>
          {s.items.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · {s.partners.find((p) => p.id === x.partner)?.name}
            </option>
          ))}
        </select>
      </label>
      {a === "receive" ? (
        <>
          {field("code", "Batch reference")}
          {field("expiry", "Expiry date", "date", {
            required: m.id === "pharmacy",
            min: day(),
          })}
          {field("threshold", "Low stock threshold", "number", { step: 1 })}
        </>
      ) : (
        <>
          {stock && (
            <label>
              Batch
              <select
                required
                value={v.batch || ""}
                onChange={(e) => update({ ...v, batch: e.target.value })}
              >
                <option value="">
                  {batches.length ? "Choose batch" : "Receive stock first"}
                </option>
                {batches.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.code} · {x.remaining} left · {cash(x.cost)} each
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Reason
            <select
              required
              value={v.reason || ""}
              onChange={(e) => update({ ...v, reason: e.target.value })}
            >
              <option value="">Choose reason</option>
              {reasons[m.id].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {field(
        "units",
        stock
          ? "Units"
          : m.id === "services"
            ? "Jobs affected"
            : "Trips affected",
        "number",
        { min: 1, step: 1 },
      )}
      {(a === "receive" || !stock) &&
        field(
          "cost",
          stock ? "Unit cost (₹)" : "Cost incurred per case (₹)",
          "number",
          { min: stock ? 0.01 : 0 },
        )}
      <button className="primary">
        {a === "receive" ? "Receive stock" : "Record loss"}
      </button>
    </>
  );
}
export default function Operations({ data, scope, open, from, q }) {
  const [id, choose] = useState(scope[0].id);
  const m = scope.find((x) => x.id === id) || scope[0];
  const match = (...args) =>
    args.join(" ").toLowerCase().includes(q.toLowerCase().trim());
  const listings = [],
    lots = [],
    losses = [];
  for (const mod of scope) {
    const s = data[mod.id];
    for (const item of s.items) {
      const name = s.partners.find((p) => p.id === item.partner).name;
      const labels = [item.name, mod.name, name];
      if (!match(...labels)) continue;
      if (mod.index < 4) {
        const batches = (s.batches || []).filter((b) => b.item === item.id);
        const available = batches
          .filter((x) => !x.expiry || x.expiry >= day())
          .reduce((n, x) => n + x.remaining, 0);
        const status = !batches.length
          ? "Untracked"
          : available === 0
            ? "Out of stock"
            : available <= item.threshold
              ? "Low stock"
              : "In stock";
        listings.push({ labels, available, status, item, m: mod });
        for (const b of batches) lots.push({ ...b, labels });
      }
      for (const loss of s.losses || [])
        if (loss.item === item.id && loss.time >= from)
          losses.push({ ...loss, labels });
    }
  }
  lots.sort((a, b) => (a.expiry || "z").localeCompare(b.expiry || "z"));
  losses.sort((a, b) => b.time - a.time);
  const causes = new Map();
  losses.forEach((l) =>
    causes.set(l.reason, (causes.get(l.reason) || 0) + l.amount),
  );
  const priority = [...causes].sort((a, b) => b[1] - a[1])[0];
  const physical = scope.some((x) => x.index < 4);
  return (
    <>
      <div className="movement">
        {scope.length > 1 && (
          <label>
            Record in{" "}
            <select
              aria-label="Movement module"
              value={m.id}
              onChange={(e) => choose(e.target.value)}
            >
              {scope.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {m.index < 4 && (
          <button className="outline" onClick={() => open("receive", m)}>
            Receive stock
          </button>
        )}
        <button className="primary" onClick={() => open("loss", m)}>
          Record loss
        </button>
      </div>
      <Metrics
        values={[
          [
            "Loss cost",
            cash(losses.reduce((n, x) => n + x.amount, 0)),
            "Selected period",
          ],
          [
            "Top cause",
            priority?.[0] || "—",
            priority ? cash(priority[1]) : "No losses logged",
          ],
          ...(physical
            ? [
                [
                  "Low or out",
                  listings.filter((x) =>
                    ["Out of stock", "Low stock"].includes(x.status),
                  ).length,
                  "Tracked listings",
                ],
                [
                  "Expiry risk",
                  lots.filter(
                    (b) =>
                      b.remaining &&
                      b.expiry &&
                      b.expiry <= day(Date.now() + 604800000),
                  ).length,
                  "Expired or due in 7 days",
                ],
              ]
            : [
                ["Cases", losses.reduce((n, x) => n + x.units, 0), m.orders],
                ["Records", losses.length, "Manual entries"],
              ]),
        ]}
      />
      {physical && (
        <>
          <section>
            <div className="sectionTitle">
              <h2>Stock by listing</h2>
            </div>
            <Grid
              head={[
                "Listing",
                "Module",
                "Partner",
                "Available",
                "Alert at",
                "Status",
              ]}
              rows={listings.map((x) => [
                ...x.labels,
                x.status === "Untracked" ? "—" : x.available,
                x.item.threshold ?? "—",
                x.status,
              ])}
              onOpen={(i) =>
                open("receive", listings[i].m, {
                  item: listings[i].item.id,
                  threshold: listings[i].item.threshold,
                })
              }
            />
          </section>
          <p>
            Current balances include receipts less recorded losses. Demo sales
            do not deduct stock. Expired units are excluded from availability.
          </p>
          {!!lots.length && (
            <section>
              <div className="sectionTitle">
                <h2>Batch register</h2>
              </div>
              <Grid
                head={[
                  "Listing",
                  "Module",
                  "Partner",
                  "Batch",
                  "Received",
                  "Left",
                  "Unit cost",
                  "Expiry",
                ]}
                rows={lots.map((b) => [
                  ...b.labels,
                  b.code,
                  b.units,
                  b.remaining,
                  cash(b.cost),
                  b.expiry || "—",
                ])}
              />
            </section>
          )}
        </>
      )}
      <section>
        <div className="sectionTitle">
          <h2>Loss register</h2>
        </div>
        <Grid
          head={[
            "Listing",
            "Module",
            "Partner",
            "Logged",
            "Batch",
            "Cause",
            "Quantity",
            "Loss",
          ]}
          rows={losses.map((l) => [
            ...l.labels,
            day(l.time),
            l.code || "—",
            l.reason,
            l.units,
            cash(l.amount),
          ])}
        />
      </section>
    </>
  );
}
