"use client";
import Login from "./Login";
import Studio from "./Studio";
import { Megaphone, Palette, Truck } from "lucide-react";
import { CRMDetail, Inbox } from "./CRM";
import { Billing, Directory, BusinessEditor } from "./Business";
import { subscription } from "../lib/terms.mjs";
import Operations, { Coverage, Movement } from "./Operations";
import Reports from "./Reports";
import Review from "./Review";
import { useState, useEffect, useRef } from "react";
import {
  LayoutGrid,
  Contact,
  Motorbike,
  Receipt,
  WalletCards,
  ClipboardCheck,
  UserRoundCog,
  ChartNoAxesCombined,
  TrendingUp,
  Users,
  Store,
  ShoppingBag,
  Percent,
  TicketPercent,
  MapPinned,
  History,
  Package,
  ChevronRight,
  ArrowRight,
  Search,
  Bell,
  MessagesSquare,
  Undo2,
  Menu,
  X,
  Plus,
  CalendarDays,
  ChevronDown,
  LogOut,
  ArrowLeft,
  Check,
  SlidersHorizontal,
} from "lucide-react";
import { modules, day } from "../lib/modules.mjs";
import MapView from "./Map";

const pages = {
  ads: ["Product ads", Megaphone],
  theme: ["Theme builder", Palette],
  delivery: ["Delivery charges", Truck],
  home: ["Overview", LayoutGrid],
  support: ["Customer service", MessagesSquare],
  returns: ["Returns", Undo2],
  customers: ["Customers", Contact],
  riders: ["Riders & tips", Motorbike],
  channels: ["Sales ledger", Receipt],
  billing: ["Subscriptions", WalletCards],
  applications: ["Applications", ClipboardCheck],
  leads: ["Module leads", UserRoundCog],
  operations: ["Stock & losses", Package],
  growth: ["Sales & growth", ChartNoAxesCombined],
  products: ["Top listings", TrendingUp],
  performance: ["Vendor results", Users],
  orders: ["Orders", ShoppingBag],
  partners: ["Vendors", Store],
  items: ["Catalogue", Package],
  rate: ["Commissions", Percent],
  coupons: ["Coupons", TicketPercent],
  zones: ["Map coverage", MapPinned],
  activity: ["Activity log", History],
};
const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const date = (t) =>
  new Date(t).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
const art = (m) => <img className="art" alt="" src={"/t_" + m.art + ".png"} />;
const partner = (s, id) => s.partners.find((p) => p.id === id);
function badge(value) {
  return (
    <span
      className={
        "badge " +
        (["Active", "Delivered", "Completed"].includes(value)
          ? "green"
          : ["Rejected", "Cancelled", "Expired"].includes(value)
            ? "red"
            : ["Pending", "Placed", "Requested", "Paused", "Booked"].includes(
                  value,
                )
              ? "amber"
              : "blue")
      }
    >
      {value}
    </span>
  );
}
const names = {
  partners: "vendor",
  items: "listing",
  zones: "zone",
  coupons: "coupon",
};
const noun = (key, m) =>
  key === "partners" && m
    ? ["vendor", "pharmacy", "restaurant", "seller", "provider", "driver"][
        m.index
      ]
    : names[key];
function path(m, key) {
  return "#/" + (m?.id || "all") + "/" + key;
}
function totals(s, from) {
  const rows = s.orders.filter(
    (o) => o.time >= from && o.status !== "Cancelled",
  );
  return [
    rows.length,
    s.partners.filter((p) => p.status === "Active").length,
    money(rows.reduce((n, o) => n + o.amount, 0)),
  ];
}
export default function Page() {
  return (
    <Login>
      {(logout, leaving) => <Dashboard logout={logout} leaving={leaving} />}
    </Login>
  );
}
function Dashboard({ logout, leaving }) {
  const [data, set] = useState(),
    [route, go] = useState(""),
    [q, search] = useState(""),
    [filter, status] = useState(""),
    [period, range] = useState("Last 7 days"),
    [limit, more] = useState(15),
    [modal, show] = useState(),
    [menu, toggle] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [notice, say] = useState("");
  const input = useRef(),
    dialog = useRef();
  useEffect(() => {
    function navigate() {
      go(location.hash);
      search("");
      const segment = location.hash.split("/")[3] || "";
      status(segment === "record" ? "" : segment.replaceAll("%20", " "));
      more(15);
      show(null);
      toggle(false);
      window.scrollTo(0, 0);
    }
    function keys(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    window.addEventListener("keydown", keys);
    fetch("/api")
      .then((r) => {
        if (r.status === 401)
          window.dispatchEvent(new Event("fullmart-expired"));
        return r.json();
      })
      .then((db) => {
        if (
          !modules.some((m) =>
            db[m.id].orders.some((o) => day(o.time) === day()),
          )
        )
          range("All time");
        set(db);
      })
      .catch(() =>
        fail("Could not load the local dashboard. Refresh to retry."),
      );
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("keydown", keys);
    };
  }, []);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => say(""), 2600);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    if (!data || (modal && modal.action !== "cases") || busy) return;
    let cancelled = false;
    async function refresh() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api", {
          headers: {
            "x-workspace-versions": modules
              .map((m) => data[m.id].version)
              .join(","),
          },
        });
        if (response.status === 401) {
          window.dispatchEvent(new Event("fullmart-expired"));
          return;
        }
        if (response.status === 204) return;
        const db = await response.json();
        if (
          !cancelled &&
          modules.some((m) => db[m.id].version > data[m.id].version)
        )
          set(db);
      } catch {}
    }
    const timer = setInterval(refresh, modal ? 2500 : 10000);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [data, modal, busy]);
  const linked = useRef("");
  useEffect(() => {
    if (!data || linked.current === route) return;
    linked.current = route;
    const [, module, section, marker, value] = route.split("/");
    if (marker !== "record") return;
    const action = ["returns", "support"].includes(section) ? "cases" : section;
    if (!["customers", "orders", "cases"].includes(action)) return;
    for (const m of modules) {
      if (module !== "all" && module !== m.id) continue;
      const row = data[m.id][action].find(
        (x) =>
          x.id === Number(value) && (action !== "cases" || x.kind === section),
      );
      if (row) {
        show({ action, m, row });
        return;
      }
    }
    say("Record unavailable in this workspace.");
  }, [route, data]);
  if (!data) return <main>{error || "Loading Fullmart…"}</main>;
  const [, id, section] = route.split("/"),
    current = modules.find((m) => m.id === id),
    key = Object.hasOwn(pages, section) ? section : "home",
    home = key === "home",
    scope = current ? [current] : modules;
  const label = (k) =>
    (current &&
      {
        operations:
          current.index < 4
            ? "Stock & wastage"
            : current.id === "rides"
              ? "Trip losses"
              : "Job losses",
        products: [
          "Top products",
          "Top medicines",
          "Top dishes",
          "Top products",
          "Top services",
          "Ride demand",
        ][current.index],
        partners: current.partners,
        orders: current.orders,
        items: current.catalog,
      }[k]) ||
    pages[k][0];
  const title = home
    ? current
      ? current.name + " dashboard"
      : "Module overview"
    : label(key);
  const from =
    period === "Today"
      ? Date.parse(day() + "T00:00:00+05:30")
      : period === "Last 7 days"
        ? Date.now() - 604800000
        : period === "Last 30 days"
          ? Date.now() - 2592000000
          : 0;
  const report = ["growth", "products", "performance"].includes(key);
  const operations = key === "operations";
  const inbox = ["support", "returns"].includes(key);
  const studio = ["ads", "theme", "delivery"].includes(key);
  const business =
    studio ||
    inbox ||
    ["customers", "riders", "channels", "billing"].includes(key);
  const table = home || report || operations || business ? "orders" : key;
  const all = (business || report || operations ? [] : scope)
    .flatMap((m) => {
      const s = data[m.id];
      return (
        table === "activity"
          ? [
              ...s.activity,
              ...s.cases
                .filter((c) => c.events[0].actor === "Customer")
                .map((c) => ({
                  time: c.created,
                  message: c.subject + " · #" + c.orderId,
                  caseId: c.id,
                  status: "Customer service",
                  actor: "Customer",
                })),
              ...(m === scope[0]
                ? s.customers.map((u) => ({
                    time: Date.parse(u.joined + "T10:00:00+05:30"),
                    message: "Registered · " + u.name + " · " + u.phone,
                    customerId: u.id,
                    actor: "Customer",
                    status: "Registration",
                    account: true,
                  }))
                : []),
              ...s.orders.map((o) => ({
                time: o.time,
                orderId: o.id,
                message: "Order #" + o.id + " · " + o.customer + " · " + o.item,
                status: "Order placed",
                actor: "Customer",
              })),
            ]
          : table === "leads"
            ? [{ lead: s.lead || "" }]
            : table === "applications"
              ? s.partners.filter((p) => p.documents)
              : table === "rate"
                ? [{ rate: s.rate }]
                : s[table]
      ).map((r) => ({
        ...r,
        m,
        s,
        status:
          table === "activity"
            ? r.status || r.action || "Administration"
            : table === "coupons" && r.end < day()
              ? "Expired"
              : r.status,
      }));
    })
    .filter((r) => table !== "orders" || r.time >= from)
    .sort((a, b) =>
      table === "partners" || table === "applications"
        ? Number(b.status === "Pending") - Number(a.status === "Pending") ||
          (b.submitted || 0) - (a.submitted || 0)
        : (b.time || 0) - (a.time || 0),
    );
  const pending = scope.reduce(
    (n, m) =>
      n + data[m.id].partners.filter((p) => p.status === "Pending").length,
    0,
  );
  const rows = all.filter(
    ({ m, s, ...r }) =>
      (!filter ||
        r.status === filter ||
        (filter === "Multi-item" && r.lines?.length > 1)) &&
      [
        m.name,
        ...Object.values(r),
        partner(s, r.partner)?.name,
        ...(r.lines || []).map((l) => l.name),
        r.visit?.tech?.name,
        r.visit?.tech?.id,
        r.visit?.tech?.phone,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase().replace(/^#/, "")),
  );
  function open(action, m = current || modules[0], record = {}) {
    const { m: moduleData, s: stateData, ...row } = record;
    fail("");
    show({ action, m, row, previous: modal });
  }
  async function save(values, action = modal.action) {
    const { m } = modal;
    wait(true);
    fail("");
    try {
      const res = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          module: m.id,
          action,
          version: data[m.id].version,
          values,
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        fail(result.error);
        return;
      }
      set(result);
      if (action === "cases") {
        if (values.op === "create")
          show({
            action: "cases",
            m,
            row: result[m.id].cases[0],
            previous: modal.previous,
          });
        say(result[m.id].activity[0].message);
        return true;
      }
      show(null);
      say(result[m.id].activity[0].message);
      status("");
      search("");
    } catch {
      fail("Unable to save. Check your connection and try again.");
    } finally {
      wait(false);
    }
  }
  function nav(k) {
    const Icon = pages[k][1];
    return (
      <a
        key={k}
        className={key === k ? "selected" : ""}
        href={path(current, k)}
        onClick={() => toggle(false)}
      >
        <Icon />
        {label(k)}
        {k === "applications" &&
          scope.some((mod) =>
            data[mod.id].partners.some(
              (p) => p.documents && p.status === "Pending",
            ),
          ) && (
            <small>
              {scope.reduce(
                (n, mod) =>
                  n +
                  data[mod.id].partners.filter(
                    (p) => p.documents && p.status === "Pending",
                  ).length,
                0,
              )}
            </small>
          )}
      </a>
    );
  }
  const headings = {
    orders: [
      "Order ID",
      "Module",
      "Customer",
      "Partner",
      "Amount",
      "Status",
      "Placed",
    ],
    applications: [
      "Business",
      "Module",
      "Owner",
      "Submitted",
      "Documents",
      "Status",
    ],
    leads: ["Module", "Operations lead", "Pending reviews", "Active partners"],
    partners: [
      "Partner",
      "Module",
      "Mobile",
      "Plan",
      "Location",
      "Commission",
      "Status",
    ],
    items: ["Listing", "Category", "Module", "Partner", "Price", "Status"],
    rate: ["Module", "Default rate", "Individual rates", "Active partners"],
    coupons: [
      "Code",
      "Module",
      "Discount",
      "Minimum spend",
      "Expires",
      "Status",
    ],
    zones: ["Zone", "Module", "Radius", "Centre", "PIN", "Fee", "Status"],
    activity: ["Change", "Module", "Actor", "Time"],
  };
  function cells(r) {
    const { m, s } = r,
      mod = (
        <span className="module">
          {art(m)}
          {m.name}
        </span>
      ),
      p = partner(s, r.partner)?.name;
    switch (table) {
      case "orders":
        return [
          <span>
            <b>#{r.id}</b>
            <small className="sub">
              {r.item}
              {r.lines ? " + " + (r.lines.length - 1) + " more" : ""}
            </small>
          </span>,
          mod,
          <span>
            {r.customer}
            <small className="sub">{r.phone}</small>
          </span>,
          <span>
            {p}
            {r.visit && (
              <small className="sub">
                {r.visit.tech?.name || "Unassigned"} · {r.slot}
              </small>
            )}
          </span>,
          money(r.amount),
          badge(r.status),
          date(r.time),
        ];
      case "applications":
        return [
          r.name,
          mod,
          r.owner,
          date(r.submitted),
          r.documents.length,
          badge(r.status),
        ];
      case "leads":
        return [
          mod,
          r.lead || "Unassigned",
          s.partners.filter((x) => x.status === "Pending").length,
          s.partners.filter((x) => x.status === "Active").length,
        ];
      case "partners":
        return [
          r.name,
          mod,
          r.phone || "—",
          s.plans.find((x) => x.id === subscription(s, r.id).current?.plan)
            ?.name || "—",
          r.area,
          (r.rate ?? s.rate) + "%" + (r.rate === null ? " (default)" : ""),
          badge(r.status),
        ];
      case "items":
        return [
          <span className="listing">
            <img src={r.image || "/t_" + m.art + ".png"} alt="" />
            {r.name}
          </span>,
          r.category || m.catalog,
          mod,
          p,
          money(r.price),
          badge(r.status),
        ];
      case "rate":
        return [
          mod,
          r.rate + "%",
          s.partners.filter((x) => x.rate !== null).length,
          totals(s, 0)[1],
        ];
      case "zones":
        return [
          r.name,
          mod,
          r.radius + " km",
          r.lat + ", " + r.lng,
          r.pin || "—",
          money(r.fee || 0),
          badge(r.status),
        ];
      case "coupons":
        return [
          r.name,
          mod,
          r.discount + "%",
          money(r.minimum),
          r.end,
          badge(r.status),
        ];
      case "activity":
        return [
          r.message,
          r.account ? "Account" : mod,
          r.actor || "Admin",
          date(r.time),
        ];
    }
  }
  const shortcuts = (
    <div className="shortcuts">
      {["partners", "items", "rate", "coupons", "zones"].map((k) => {
        const Icon = pages[k][1];
        return (
          <a key={k} href={path(current, k)}>
            <Icon />
            {label(k)}
            <ChevronRight />
          </a>
        );
      })}
    </div>
  );
  return (
    <>
      {menu && (
        <button
          className="shade"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "visible" : ""}>
        <a href="#/all/home" className="logo">
          <img src="/brand.svg" alt="" />
          Fullmart
        </a>
        {current && (
          <a className="back" href="#/all/home">
            <ArrowLeft />
            All modules
          </a>
        )}
        <nav>
          <strong>{current ? current.name : "Workspace"}</strong>
          {[
            "home",
            "customers",
            "applications",
            "orders",
            "partners",
            "items",
          ].map(nav)}
          {current?.id !== "services" && nav("riders")}
          <strong>Storefront</strong>
          {nav("ads")}
          {nav("theme")}
          {(!current || current.index < 4) && nav("delivery")}
          <strong>Support</strong>
          {nav("support")}
          {(!current || current.index < 4) && nav("returns")}
          <strong>Insights</strong>
          {["growth", "channels", "products", "performance", "operations"].map(
            nav,
          )}
          <strong>Management</strong>
          {(!current || current.index < 4) && nav("billing")}
          {["rate", "coupons", "zones", "leads", "activity"].map(nav)}
        </nav>
        <a
          className="back"
          href="/partner/index.html"
          target="_blank"
          rel="noopener"
        >
          <Store />
          Partner app
        </a>
        <button className="back logout" disabled={leaving} onClick={logout}>
          <LogOut />
          {leaving ? "Logging out…" : "Log out"}
        </button>
      </aside>
      <div className="shell">
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <div className="crumb">
            <a href="#/all/home">Admin</a>
            <ChevronRight />
            {current && (
              <>
                <a href={path(current, "home")}>{current.name}</a>
                <ChevronRight />
              </>
            )}
            {label(key)}
          </div>
          <div className="search">
            <Search />
            <input
              ref={input}
              aria-label="Search records"
              type="search"
              value={q}
              onChange={(e) => search(e.target.value)}
              placeholder={
                home
                  ? "Search orders, vendors…"
                  : "Search " + label(key).toLowerCase() + "…"
              }
            />
            <kbd>⌘ K</kbd>
          </div>
          <button
            className="bell"
            aria-label={pending + " pending applications"}
            onClick={() => {
              if (key === "partners") {
                search("");
                status("Pending");
              } else open("pending");
            }}
          >
            <Bell />
            {pending > 0 && <i />}
          </button>
          <details
            className="userMenu"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget))
                e.currentTarget.open = false;
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") e.currentTarget.open = false;
            }}
          >
            <summary className="account" aria-label="Account menu">
              <span>SA</span>
              <div>
                Super Admin<small>Fullmart</small>
              </div>
            </summary>
            <div>
              <strong>Super Admin</strong>
              <small>Fullmart</small>
              <button type="button" disabled={leaving} onClick={logout}>
                <LogOut size={17} />
                {leaving ? "Logging out…" : "Log out"}
              </button>
            </div>
          </details>
        </header>
        <main>
          <div className="title">
            <h1>{title}</h1>
            {table === "orders" && !studio && !inbox && key !== "billing" ? (
              <label className="period">
                <CalendarDays />
                {period}
                <ChevronDown />
                <select
                  aria-label="Date range"
                  value={period}
                  onChange={(e) => range(e.target.value)}
                >
                  {["Today", "Last 7 days", "Last 30 days", "All time"].map(
                    (d) => (
                      <option key={d}>{d}</option>
                    ),
                  )}
                </select>
              </label>
            ) : (
              names[key] && (
                <button className="primary" onClick={() => open(key)}>
                  <Plus />
                  Add {noun(key, current)}
                </button>
              )
            )}
          </div>
          {home && (
            <div className={"cards " + (current ? "single" : "")}>
              {scope.map((m) => (
                <a
                  key={m.id}
                  className="card"
                  href={path(m, current ? "orders" : "home")}
                >
                  <div className="identity">
                    {art(m)}
                    <div>
                      <h2>{m.name}</h2>
                      <span className="live">Active</span>
                    </div>
                    <span className="next">
                      <ArrowRight />
                    </span>
                  </div>
                  <div className="stats">
                    {totals(data[m.id], from).map((v, i) => (
                      <div key={i}>
                        <span>{[m.orders, m.partners, "Order value"][i]}</span>
                        <b>{v}</b>
                      </div>
                    ))}
                  </div>
                </a>
              ))}
            </div>
          )}
          {home && current && (
            <>
              <section className="queue">
                <h2>
                  {
                    [
                      "Fulfilment",
                      "Pharmacy fulfilment",
                      "Kitchen & delivery",
                      "Shipment tracking",
                      "Job progress",
                      "Dispatch",
                    ][current.index]
                  }
                </h2>
                <div>
                  {current.steps.map((step) => (
                    <a
                      key={step}
                      href={
                        path(current, "orders") + "/" + encodeURIComponent(step)
                      }
                    >
                      <span>{step}</span>
                      <b>{all.filter((r) => r.status === step).length}</b>
                    </a>
                  ))}
                </div>
              </section>
              {shortcuts}
            </>
          )}
          {(home || report) && (
            <Reports
              key={key + period}
              view={key}
              scope={scope}
              from={from}
              data={data}
              q={q}
              open={open}
            />
          )}
          {operations && (
            <Operations
              key={id}
              data={data}
              scope={scope}
              from={from}
              q={q}
              open={open}
            />
          )}
          {key === "zones" && <Coverage key={id} rows={rows} />}
          {key === "applications" && (
            <p>
              Submissions from{" "}
              <a href="/partner/index.html" target="_blank" rel="noopener">
                Fullmart Partner
              </a>{" "}
              appear here. Use sample documents only.
            </p>
          )}
          {key === "leads" && (
            <p>
              Assign an operations contact for each module. Assignments do not
              grant account access.
            </p>
          )}
          {key === "rate" && (
            <p>
              Default rates apply to new orders. Set individual rates in{" "}
              <a href={path(current, "partners")}>{label("partners")}</a>.
            </p>
          )}
          {key === "billing" &&
            (current?.index >= 4 ? (
              <p>
                POS and COD plans are available in Grocery, Pharmacy, Food and
                Shop.
              </p>
            ) : (
              <Billing key={id} {...{ scope, data, q, open }} />
            ))}
          {studio && (
            <Studio
              key={id + key}
              {...{ data, set, say, scope, q }}
              view={key}
            />
          )}
          {inbox && (
            <Inbox key={key + id} {...{ data, scope, open, q }} view={key} />
          )}
          {business && !studio && !inbox && key !== "billing" && (
            <Directory
              key={id + key}
              {...{ scope, data, q, open, from }}
              view={key}
            />
          )}
          {!report && !operations && !business && (
            <section>
              <div className="sectionTitle">
                <h2>
                  {home
                    ? "Recent " + label("orders").toLowerCase()
                    : rows.length +
                      " " +
                      (rows.length === 1 ? "record" : "records")}
                </h2>
                {home ? (
                  <a href={path(current, "orders")}>
                    View all <ArrowRight />
                  </a>
                ) : (
                  (filter || all.some((r) => r.status)) && (
                    <label className="period">
                      <SlidersHorizontal />
                      {filter || "All statuses"}
                      <ChevronDown />
                      <select
                        aria-label="Filter status"
                        value={filter}
                        onChange={(e) => {
                          status(e.target.value);
                          history.replaceState(null, "", path(current, key));
                        }}
                      >
                        <option value="">All statuses</option>
                        {[
                          ...new Set([
                            ...(table === "orders" &&
                            all.some((r) => r.lines?.length > 1)
                              ? ["Multi-item"]
                              : []),
                            ...all.map((r) => r.status),
                            ...(filter ? [filter] : []),
                          ]),
                        ].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                  )
                )}
              </div>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {headings[table].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, home && !q ? 6 : limit).map((r, i) => (
                      <tr
                        key={r.m.id + "-" + (r.id ?? i)}
                        onClick={() => {
                          if (table !== "activity")
                            open(
                              table === "applications" ? "partners" : table,
                              r.m,
                              r,
                            );
                          else if (r.caseId)
                            open(
                              "cases",
                              r.m,
                              r.s.cases.find((x) => x.id === r.caseId),
                            );
                          else if (r.orderId)
                            open(
                              "orders",
                              r.m,
                              r.s.orders.find((x) => x.id === r.orderId),
                            );
                          else if (r.customerId)
                            open(
                              "customers",
                              r.m,
                              r.s.customers.find((x) => x.id === r.customerId),
                            );
                        }}
                      >
                        {cells(r).map((cell, j) => (
                          <td key={j} data-label={headings[table][j]}>
                            {cell}
                          </td>
                        ))}
                        <td>
                          {(table !== "activity" ||
                            r.caseId ||
                            r.orderId ||
                            r.customerId) && (
                            <button
                              aria-label={
                                "Open " + (r.name || r.id || r.m.name)
                              }
                            >
                              <ChevronRight />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && (
                <p className="empty">
                  {q || filter
                    ? "No matching records."
                    : key === "activity"
                      ? "Saved changes will appear here."
                      : key === "coupons"
                        ? "Add your first coupon to offer a discount."
                        : "No records for this period."}
                </p>
              )}
              {(!home || q) && rows.length > limit && (
                <button className="more" onClick={() => more(limit + 30)}>
                  Show more
                </button>
              )}
            </section>
          )}
        </main>
      </div>
      <dialog
        className={
          ["customers", "orders", "cases", "newCase"].includes(modal?.action)
            ? "crm"
            : ""
        }
        ref={dialog}
        onCancel={() => show(null)}
      >
        {modal && (
          <EditorSwitch
            key={modal.m.id + modal.action + modal.row.id}
            back={
              modal.previous
                ? () => {
                    fail("");
                    show(modal.previous);
                  }
                : null
            }
            {...modal}
            data={data}
            scope={scope}
            close={() => show(null)}
            open={open}
            save={save}
            error={error}
            busy={busy}
          />
        )}
      </dialog>
      {notice && (
        <div role="status">
          <Check />
          {notice}
        </div>
      )}
    </>
  );
}
function EditorSwitch(props) {
  if (["orders", "customers", "cases", "newCase"].includes(props.action))
    return <CRMDetail {...props} />;
  return ["riders", "plans", "terms"].includes(props.action) ? (
    <BusinessEditor {...props} />
  ) : (
    <Editor {...props} />
  );
}
function Editor({
  action: a,
  m,
  row: r,
  data,
  scope,
  open,
  close,
  save,
  error,
  busy,
}) {
  const s = data[m.id];
  const [v, update] = useState({ lat: 22.517, lng: 88.365, radius: 3, ...r });
  const editing = !!r.id;
  const movement = ["receive", "loss"].includes(a);
  const title =
    a === "leads"
      ? "Module lead"
      : movement
        ? a === "receive"
          ? "Receive stock"
          : "Record loss"
        : r.documents && r.status === "Pending"
          ? "Review application"
          : a === "pending"
            ? "Pending applications"
            : a === "orders"
              ? "#" + r.id
              : a === "rate"
                ? "Default commission"
                : (editing ? "Edit " : "Add ") + noun(a, m);
  function field(k, text, type = "text", props = {}) {
    return (
      <label>
        {text}
        <input
          readOnly={!!r.documents && k !== "rate"}
          type={type}
          required
          {...(type === "number"
            ? { min: 0, step: "0.01" }
            : { maxLength: 80 })}
          {...props}
          value={v[k] ?? ""}
          onChange={(e) => update({ ...v, [k]: e.target.value })}
        />
      </label>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (
          a !== "orders" &&
          a !== "pending" &&
          !(r.documents && ["Pending", "Rejected"].includes(r.status))
        ) {
          const { s, m, ...values } = v;
          save({ ...values, rate: values.rate ?? "" });
        }
      }}
    >
      <div className="line">
        <h2>{title}</h2>
        <button type="button" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {a === "pending" ? (
        <>
          {scope.flatMap((mod) =>
            data[mod.id].partners
              .filter((p) => p.status === "Pending")
              .map((p) => (
                <button
                  className="line"
                  type="button"
                  key={mod.id + p.id}
                  onClick={() => open("partners", mod, p)}
                >
                  {art(mod)}
                  {p.name} · {mod.name}
                  <ChevronRight />
                </button>
              )),
          )}
          {!scope.some((mod) =>
            data[mod.id].partners.some((p) => p.status === "Pending"),
          ) && <p>No applications waiting for review.</p>}
        </>
      ) : (
        <>
          {!movement &&
          !editing &&
          scope.length > 1 &&
          a !== "rate" &&
          a !== "leads" ? (
            <label>
              Module
              <select
                value={m.id}
                onChange={(e) =>
                  open(
                    a,
                    modules.find((x) => x.id === e.target.value),
                  )
                }
              >
                {modules.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="module">
              {art(m)}
              {m.name}
              {r.status && badge(r.status)}
            </div>
          )}
          {a === "partners" && editing && r.owner && (
            <strong>Owner · {r.owner}</strong>
          )}
          {a === "partners" &&
            editing &&
            m.index < 4 &&
            r.status === "Active" && (
              <button
                type="button"
                className="outline"
                onClick={() => open("terms", m, { partner: r.id })}
              >
                Manage subscription
              </button>
            )}
          {r.documents && <Review m={m} r={r} s={s} busy={busy} save={save} />}
          {a === "leads" ? (
            <>
              {field("lead", "Operations lead", "text", {
                required: false,
                placeholder: "Leave blank to unassign",
              })}
              <button className="primary" disabled={busy}>
                Save assignment
              </button>
            </>
          ) : movement ? (
            <Movement {...{ m, s, a, field, v, update }} />
          ) : r.documents &&
            ["Pending", "Rejected"].includes(r.status) ? null : (
            <>
              {a !== "rate" &&
                field("name", a === "coupons" ? "Coupon code" : "Name")}
              {a === "partners" && (
                <>
                  {field("area", "Service area")}
                  {field("phone", "Mobile number", "tel", {
                    required: !editing,
                    pattern: r.demo ? "[0-9]{10}" : "[6-9][0-9]{9}",
                    placeholder: "10 digits",
                  })}
                  {field("rate", "Commission (%)", "number", {
                    required: false,
                    max: 100,
                    placeholder: "Use default · " + s.rate + "%",
                  })}
                </>
              )}
              {a === "rate" &&
                field("rate", "Commission (%)", "number", { max: 100 })}
              {a === "items" && (
                <>
                  <label>
                    Partner
                    <select
                      required
                      value={v.partner ?? ""}
                      onChange={(e) =>
                        update({ ...v, partner: e.target.value })
                      }
                    >
                      <option value="">Select partner</option>
                      {s.partners
                        .filter((x) => x.status === "Active")
                        .map((x) => (
                          <option value={x.id} key={x.id}>
                            {x.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  {field("category", "Category", "text", { required: false })}
                  {field("price", "Price (₹)", "number", { min: 0.01 })}
                </>
              )}
              {a === "coupons" && (
                <>
                  {field("discount", "Discount (%)", "number", {
                    max: 100,
                    min: 0.01,
                  })}
                  {field("minimum", "Minimum spend (₹)", "number")}
                  {field("end", "Valid through", "date", { min: day() })}
                </>
              )}
              {a === "zones" && (
                <>
                  {field("pin", "PIN code", "text", {
                    required: false,
                    pattern: "[1-9][0-9]{5}",
                  })}
                  {field("fee", "Service fee (₹)", "number", {
                    required: false,
                    placeholder: "0",
                  })}
                  <span>Select a centre on the map or enter coordinates.</span>
                  <MapView
                    zones={[{ lat: v.lat, lng: v.lng, radius: v.radius }]}
                    onPick={({ lat, lng }) =>
                      update({
                        ...v,
                        lat: +lat.toFixed(5),
                        lng: +lng.toFixed(5),
                      })
                    }
                  />
                  <div className="line">
                    {field("lat", "Latitude", "number", {
                      min: -85,
                      max: 85,
                      step: "any",
                    })}
                    {field("lng", "Longitude", "number", {
                      min: -180,
                      max: 180,
                      step: "any",
                    })}
                  </div>
                  {field("radius", "Radius (km)", "number", {
                    min: 0.1,
                    max: 100,
                  })}
                </>
              )}
              <button className="primary" disabled={busy}>
                {editing || a === "rate"
                  ? "Save changes"
                  : a === "partners"
                    ? "Create application"
                    : "Create " + noun(a, m)}
              </button>
              {editing && r.status !== "Rejected" && (
                <div className="line">
                  {(r.status === "Pending"
                    ? ["Rejected", "Active"]
                    : r.status === "Active"
                      ? ["Paused"]
                      : ["Active"]
                  ).map((x) => (
                    <button
                      className="outline"
                      disabled={busy}
                      type="button"
                      key={x}
                      onClick={() => {
                        if (
                          JSON.stringify(v) !==
                          JSON.stringify({
                            lat: 22.517,
                            lng: 88.365,
                            radius: 3,
                            ...r,
                          })
                        ) {
                          alert("Save your edits before changing the status.");
                          return;
                        }
                        save({ id: r.id, toggle: x });
                      }}
                    >
                      {x === "Rejected"
                        ? "Reject"
                        : x === "Paused"
                          ? "Pause"
                          : r.status === "Pending"
                            ? "Approve"
                            : "Activate"}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
