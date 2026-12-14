import { useState } from "react";

const colors = [
  "#173e95",
  "#13a48b",
  "#f6a53b",
  "#8367cb",
  "#e36862",
  "#5da7dc",
];
const money = (x) =>
  "₹" + x.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const compact = (x) =>
  x >= 10000000
    ? (x / 10000000).toFixed(1) + "Cr"
    : x >= 100000
      ? (x / 100000).toFixed(1) + "L"
      : x >= 1000
        ? (x / 1000).toFixed(1) + "k"
        : Math.round(x);
const short = (t) =>
  new Date(t).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
export function Charts({ scope, data, from, open, products }) {
  const [hover, focus] = useState(null),
    [metric, change] = useState("Sales");
  const now = Date.now(),
    all = scope.flatMap((m) =>
      data[m.id].orders
        .filter((o) => o.status === m.steps.at(-1))
        .map((o) => ({ ...o, m })),
    );
  const start = from || Math.min(now, ...all.map((o) => o.time)),
    span = Math.max(1, now - start);
  const hourly = span < 86400000;
  const count = hourly
    ? Math.max(1, Math.ceil(span / 3600000))
    : Math.min(62, Math.round(span / 86400000));
  const step = hourly ? 3600000 : span / count;
  const points = Array.from({ length: count }, (_, i) => ({
    label: hourly
      ? String(i).padStart(2, "0") + ":00"
      : short(start + (i + 1) * step - 1),
    current: 0,
    previous: 0,
  }));
  const split = new Map(),
    single = scope.length === 1;
  for (const o of all) {
    const current = o.time >= start;
    if (!current && (!from || o.time < start - span)) continue;
    const value =
      metric === "Sales"
        ? o.amount
        : metric === "Orders"
          ? 1
          : Math.round(o.amount * o.rate) / 100;
    const index = Math.min(
      count - 1,
      Math.floor((o.time - start + (current ? 0 : span)) / step),
    );
    points[index][current ? "current" : "previous"] += value;
    if (current) {
      const name = single ? o.payment : o.m.name;
      split.set(name, (split.get(name) || 0) + value);
    }
  }
  const fmt = (n) =>
    metric === "Orders" ? n.toLocaleString("en-IN") : money(n);
  const parts = [...split].filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]),
    total = parts.reduce((n, x) => n + x[1], 0);
  const max =
    Math.max(1, ...points.flatMap((p) => [p.current, p.previous])) * 1.1;
  const x = (i) => (count === 1 ? 300 : (600 * i) / (count - 1)),
    y = (n) => 190 - (180 * n) / max;
  const path = (k) =>
    points.map((p, i) => (i ? "L" : "M") + x(i) + " " + y(p[k])).join(" ");
  const active = Math.min(hover ?? count - 1, count - 1);
  let offset = 0;
  const stops = parts
    .map(([, v], i) => {
      const a = offset;
      offset += (v * 100) / total;
      return colors[i] + " " + a + "% " + offset + "%";
    })
    .join(",");
  const top = [...products]
    .filter((x) => x.units)
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);
  return (
    <>
      <div className="charts">
        <section className="trend">
          <div className="sectionTitle">
            <h2>Performance over time</h2>
            <select
              aria-label="Chart metric"
              value={metric}
              onChange={(e) => change(e.target.value)}
            >
              {["Sales", "Orders", "Commission"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div className="readout">
            <strong>{points[active].label}</strong>
            <span>Current {fmt(points[active].current)}</span>
            {!!from && <span>Prior {fmt(points[active].previous)}</span>}
          </div>
          <div
            className="plot"
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              focus(
                Math.min(
                  count - 1,
                  Math.max(
                    0,
                    Math.round(
                      ((e.clientX - box.left) / box.width) * (count - 1),
                    ),
                  ),
                ),
              );
            }}
          >
            <div className="axis">
              {[1, 0.75, 0.5, 0.25, 0].map((n) => (
                <span key={n}>{compact(n * max)}</span>
              ))}
            </div>
            <svg
              viewBox="0 0 600 200"
              preserveAspectRatio="none"
              role="img"
              aria-label={metric + " by " + (hourly ? "hour" : "day")}
            >
              <defs>
                <linearGradient id="fillSales" x2="0" y2="1">
                  <stop stopColor="#3866d5" stopOpacity=".23" />
                  <stop offset="1" stopColor="#3866d5" stopOpacity=".015" />
                </linearGradient>
              </defs>
              {[10, 55, 100, 145, 190].map((v) => (
                <path key={v} d={"M0 " + v + "H600"} stroke="#e5ebf3" />
              ))}
              <path
                d={path("current") + " L600 190 H0 Z"}
                fill="url(#fillSales)"
              />
              {!!from && (
                <path
                  d={path("previous")}
                  stroke="#dc8620"
                  strokeWidth="2.4"
                  strokeDasharray="6 5"
                  fill="none"
                />
              )}
              <path
                d={path("current")}
                stroke="#1646ac"
                strokeWidth="3"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d={"M" + x(active) + " 10 V190"}
                stroke="#97acd4"
                strokeDasharray="3 4"
              />
              <circle
                cx={x(active)}
                cy={y(points[active].current)}
                r="5"
                fill="#1646ac"
                stroke="white"
                strokeWidth="2"
              />
            </svg>
            <input
              type="range"
              min="0"
              max={count - 1}
              value={active}
              aria-label="Inspect chart point"
              aria-valuetext={
                points[active].label + " " + fmt(points[active].current)
              }
              onChange={(e) => focus(+e.target.value)}
            />
          </div>
          <div className="dates">
            {points
              .filter(
                (_, i) =>
                  i === count - 1 ||
                  i % Math.max(1, Math.ceil((count - 1) / 4)) === 0,
              )
              .map((p, i) => (
                <span key={i}>{p.label}</span>
              ))}
          </div>
        </section>
        <section>
          <div className="sectionTitle">
            <h2>
              {metric} by {single ? "payment" : "module"}
            </h2>
          </div>
          <div className="mix">
            <div
              className="donut"
              style={{
                background: stops ? "conic-gradient(" + stops + ")" : "#edf1f7",
              }}
            >
              <div>
                <b>
                  {metric === "Orders" ? "" : "₹"}
                  {compact(total)}
                </b>
                <small>{metric}</small>
              </div>
            </div>
            <div className="legend">
              {parts.map(([label, val], i) => (
                <div key={label} title={fmt(val)}>
                  <i style={{ background: colors[i] }} />
                  {label}
                  <strong>{((100 * val) / total).toFixed(1)}%</strong>
                </div>
              ))}
              {!total && <span>No completed sales</span>}
            </div>
          </div>
        </section>
      </div>
      <section className="toplist">
        <div className="sectionTitle">
          <h2>Best sellers by units</h2>
          <a href={"#/" + (single ? scope[0].id : "all") + "/products"}>
            View rankings →
          </a>
        </div>
        {top.map((p, i) => (
          <button key={i} onClick={() => open("items", p.m, p.item)}>
            <span>{i + 1}</span>
            <img alt="" src={p.item.image || "/t_" + p.m.art + ".png"} />
            <div>
              {p.name}
              <small>{p.partner?.name}</small>
            </div>
            <div className="meter">
              <i style={{ width: (p.units / top[0].units) * 100 + "%" }} />
            </div>
            <strong>{p.units} sold</strong>
            <b>{money(p.value)}</b>
          </button>
        ))}
        {!top.length && <p className="empty">No completed sales</p>}
      </section>
    </>
  );
}
