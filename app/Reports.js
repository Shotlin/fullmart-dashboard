import { Charts } from "./Charts";
import { useState } from "react";
import { insights } from "../lib/insights.mjs";
import { ArrowRight, Download } from "lucide-react";
export const cash = (n) =>
  "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const pct = (n, d) => (d ? ((100 * n) / d).toFixed(1) + "%" : "—");
const delta = (n, prior, from) =>
  !from
    ? "—"
    : prior
      ? (n > prior ? "+" : "") + pct(n - prior, prior)
      : n
        ? "New"
        : "—";
export function Metrics({ values }) {
  return (
    <div className="metrics">
      {values.map(([label, value, note]) => (
        <div key={label}>
          <span>{label}</span>
          <b>{value}</b>
          <small>{note}</small>
        </div>
      ))}
    </div>
  );
}
export function Grid({ head, rows, onOpen }) {
  const [limit, setLimit] = useState(25);
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((x) => (
              <th key={x}>{x}</th>
            ))}
            {onOpen && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, limit).map((row, i) => (
            <tr key={i} onClick={() => onOpen?.(i)}>
              {row.map((cell, j) => (
                <td data-label={head[j]} key={j}>
                  {cell}
                </td>
              ))}
              {onOpen && (
                <td>
                  <button aria-label={"Open " + row[0]}>
                    <ArrowRight />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > limit && (
        <button className="more" onClick={() => setLimit(limit + 25)}>
          Show more · {rows.length - limit} left
        </button>
      )}
      {!rows.length && <p className="empty">No records match this view.</p>}
    </div>
  );
}
function download(head, rows) {
  const content = [head, ...rows]
    .map((row) =>
      row
        .map((value) => {
          const escaped = String(value).replaceAll('"', '""');
          return (
            '"' + (/^[\s]*[=+@-]/.test(escaped) ? "'" : "") + escaped + '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + content], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "fullmart-report.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function Reports({ scope, data, from, view, q, open }) {
  const [rank, sort] = useState("Units sold");
  const { total: t, products, vendors, groups } = insights(scope, data, from);
  const home = view === "home",
    items = view === "products",
    partners = view === "performance";
  const metrics = (
    <Metrics
      values={[
        [
          "Completed sales",
          cash(t.value),
          from
            ? delta(t.value, t.priorValue, from) + " vs prior period"
            : t.done + " completed",
        ],
        [
          "Average value",
          t.done ? cash(t.value / t.done) : "—",
          t.done + " completed",
        ],
        ["Commission", cash(t.fee), "At order rates"],
        [
          "Cancellations",
          t.cancelled,
          pct(t.cancelled, t.orders) + " of " + t.orders,
        ],
      ]}
    />
  );
  if (home)
    return (
      <>
        <section className="summary">
          <div className="sectionTitle">
            <h2>Business performance</h2>
            <a
              href={
                "#/" + (scope.length === 1 ? scope[0].id : "all") + "/growth"
              }
            >
              Sales report <ArrowRight />
            </a>
          </div>
          {metrics}
        </section>
        <Charts {...{ scope, data, from, open, products }} />
      </>
    );
  const list = (items ? products : partners ? vendors : groups).filter((x) =>
    [x.name, x.m.name, x.partner?.name, x.partner?.area]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const score = (x) =>
    !items || rank === "Sales value"
      ? x.value
      : rank === "Trending" && from
        ? x.units - x.prior
        : rank === "Slow moving"
          ? -x.units
          : x.units;
  list.sort((a, b) => score(b) - score(a) || b.value - a.value);
  const head = items
    ? [
        "Listing",
        "Module",
        "Partner",
        "Units",
        "Prior units",
        "Change",
        "Sales",
        "Commission",
      ]
    : [
        partners ? "Partner" : "Module",
        partners ? "Module" : "Units",
        "Orders",
        "Completed",
        "Cancelled",
        "Completion",
        "Sales",
        "Change",
        "Commission",
      ];
  const rows = list.map((x) =>
    items
      ? [
          x.name,
          x.m.name,
          x.partner?.name,
          x.units,
          from ? x.prior : "—",
          delta(x.units, x.prior, from),
          cash(x.value),
          cash(x.fee),
        ]
      : [
          x.name,
          partners ? x.m.name : x.units,
          x.orders,
          x.done,
          x.cancelled,
          pct(x.done, x.orders),
          cash(x.value),
          delta(x.value, x.priorValue, from),
          cash(x.fee),
        ],
  );

  return (
    <>
      {metrics}
      {!items && !partners && (
        <Charts {...{ scope, data, from, open, products }} />
      )}
      <section>
        <div className="sectionTitle">
          <h2>
            {items
              ? "Listing performance"
              : partners
                ? "Vendor scorecard"
                : "Module breakdown"}
          </h2>
          {items && (
            <select
              aria-label="Rank products"
              value={rank}
              onChange={(e) => sort(e.target.value)}
            >
              {["Units sold", "Sales value", "Trending", "Slow moving"].map(
                (x) => (
                  <option key={x} disabled={x === "Trending" && !from}>
                    {x}
                  </option>
                ),
              )}
            </select>
          )}
          <button onClick={() => download(head, rows)}>
            <Download />
            CSV
          </button>
        </div>
        <Grid
          head={head}
          rows={
            items
              ? rows.map((row, i) => [
                  <span className="listing" key={i}>
                    <img
                      alt=""
                      loading="lazy"
                      src={list[i].item.image || "/t_" + list[i].m.art + ".png"}
                    />
                    {row[0]}
                  </span>,
                  ...row.slice(1),
                ])
              : rows
          }
          onOpen={(i) => {
            const x = list[i];
            if (items || partners)
              open(
                items ? "items" : "partners",
                x.m,
                items ? x.item : x.partner,
              );
            else location.hash = "/" + x.m.id + "/home";
          }}
        />
      </section>
      <p>
        Sales and commissions use completed orders only, grouped by placement
        time.{" "}
        {from
          ? "Change compares the preceding interval of equal length. New means no prior sales."
          : "Choose a date range to compare sales."}{" "}
        {items && "Trending ranks by additional units sold."}
      </p>
    </>
  );
}
