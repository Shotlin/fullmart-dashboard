import {
  GripVertical,
  Image as ImageIcon,
  LayoutGrid,
  ShoppingBag,
} from "lucide-react";
import { useState, useEffect } from "react";
import { ArrowUp, ArrowDown, Trash2, ExternalLink, Plus } from "lucide-react";
import {
  navigation,
  blockOrder,
  live,
  products,
  phase,
  quote,
  shop,
  standard,
} from "../lib/commerce.mjs";
import { day } from "../lib/modules.mjs";
import { addDays } from "../lib/terms.mjs";
import { Phone } from "./Phone";
import "./studio.css";

export default function Studio({ data, set, say, scope, view, q }) {
  const options = scope.filter((m) => view !== "delivery" || m.index < 4);
  const [id, pick] = useState(options[0]?.id);
  const m = options.find((x) => x.id === id);
  if (!m) return <p>Delivery charges apply to the four retail modules.</p>;
  return (
    <div className="studio">
      <div className="stBar">
        {options.map((x) => (
          <button
            key={x.id}
            aria-pressed={id === x.id}
            onClick={() => pick(x.id)}
          >
            <img alt="" src={"/t_" + x.art + ".png"} />
            {x.name}
          </button>
        ))}
        <a target="_blank" rel="noopener" href={"/storefront?module=" + id}>
          Published app <ExternalLink size={15} />
        </a>
      </div>
      <Editor key={id} {...{ m, s: data[id], set, say, view, q }} />
    </div>
  );
}
function Editor({ m, s, set, say, view, q }) {
  const [busy, wait] = useState(false),
    [err, error] = useState(""),
    [version, stamp] = useState(s.version);
  async function save(values) {
    wait(true);
    error("");
    try {
      const res = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ module: m.id, action: view, version, values }),
      });
      const db = await res.json();
      if (!res.ok) {
        error(db.error);
        return false;
      }
      stamp(db[m.id].version);
      set(db);
      say(db[m.id].activity[0].message);
      return true;
    } catch {
      error("Unable to save. Please retry.");
    } finally {
      wait(false);
    }
  }
  const Pane = { ads: Ads, theme: Theme, delivery: Delivery }[view];
  return (
    <>
      <div role="alert">{err}</div>
      <Pane {...{ m, s, save, busy, q }} />
    </>
  );
}
function Preview({ data, label }) {
  return (
    <section className="stPreview">
      <small>{label}</small>
      <Phone data={data} />
    </section>
  );
}
function Arrange({ label, options, values, onChange, max = 8 }) {
  const names = new Map(options);
  function move(i, d) {
    const next = [...values],
      [entry] = next.splice(i, 1);
    if (d) next.splice(i + d, 0, entry);
    onChange(next);
  }
  return (
    <div className="arrange">
      {values.map((id, i) => (
        <div key={id}>
          <span>{names.get(id) || "Unavailable"}</span>
          <button
            type="button"
            aria-label={"Move " + names.get(id) + " up"}
            disabled={!i}
            onClick={() => move(i, -1)}
          >
            <ArrowUp />
          </button>
          <button
            type="button"
            aria-label={"Move " + names.get(id) + " down"}
            disabled={i === values.length - 1}
            onClick={() => move(i, 1)}
          >
            <ArrowDown />
          </button>
          <button
            type="button"
            aria-label={"Remove " + names.get(id)}
            onClick={() => move(i, 0)}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {values.length < max && (
        <select
          aria-label={label}
          value=""
          onChange={(e) => onChange([...values, options[+e.target.value][0]])}
        >
          <option value="" disabled>
            + {label}
          </option>
          {options.map(
            ([id, name], i) =>
              !values.includes(id) && (
                <option key={id} value={i}>
                  {name}
                </option>
              ),
          )}
        </select>
      )}
    </div>
  );
}
function LayoutOrder({ theme, reorder }) {
  const ids = blockOrder(theme);
  const [drag, setDrag] = useState(null);
  const labels = new Map([
    ["banner", "Home banner"],
    ["categories", "Category shortcuts"],
    ...theme.rows.map((r) => [r.id, r.title || "Untitled section"]),
  ]);
  const shift = (from, to) => {
    if (from === to || to < 0 || to >= ids.length) return;
    const next = [...ids];
    next.splice(to, 0, ...next.splice(from, 1));
    reorder(next);
  };
  function hit(e) {
    const boxes = [...e.currentTarget.closest(".blockOrder").children].map(
      (el) => el.getBoundingClientRect(),
    );
    return boxes.reduce(
      (best, r, i) =>
        Math.abs(e.clientY - r.top - r.height / 2) <
        Math.abs(e.clientY - boxes[best].top - boxes[best].height / 2)
          ? i
          : best,
      0,
    );
  }
  return (
    <div className="blockOrder">
      {ids.map((id, i) => {
        const title = labels.get(id);
        const Icon =
          id === "banner"
            ? ImageIcon
            : id === "categories"
              ? LayoutGrid
              : ShoppingBag;
        return (
          <div
            key={id}
            className={
              drag?.from === i ? "dragging" : drag?.to === i ? "dropHere" : ""
            }
          >
            <button
              type="button"
              className="grip"
              aria-label={"Drag " + title}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag({ from: i, to: i });
              }}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                if (e.clientY < 95) window.scrollBy(0, -18);
                if (e.clientY > innerHeight - 90) window.scrollBy(0, 18);
                setDrag({ from: i, to: hit(e) });
              }}
              onPointerUp={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId))
                  shift(i, hit(e));
                setDrag(null);
              }}
              onPointerCancel={() => setDrag(null)}
              onLostPointerCapture={() => setDrag(null)}
              onKeyDown={(e) => {
                if (["ArrowUp", "ArrowDown"].includes(e.key)) {
                  e.preventDefault();
                  shift(i, i + (e.key === "ArrowDown" ? 1 : -1));
                }
              }}
            >
              <GripVertical />
            </button>
            <button
              type="button"
              className="editBlock"
              onClick={() => {
                const block = document.getElementById("design-" + id);
                if (block.tagName === "DETAILS") block.open = true;
                block.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
            >
              <Icon />
              <span>{title}</span>
            </button>
            <button
              type="button"
              disabled={!i}
              aria-label={"Raise " + title}
              onClick={() => shift(i, i - 1)}
            >
              <ArrowUp />
            </button>
            <button
              type="button"
              disabled={i === ids.length - 1}
              aria-label={"Lower " + title}
              onClick={() => shift(i, i + 1)}
            >
              <ArrowDown />
            </button>
          </div>
        );
      })}
    </div>
  );
}
function Theme({ m, s, save, busy }) {
  const [phone, display] = useState(false);
  const [t, update] = useState(s.draft || live(m, s));
  const [warning, warn] = useState("");
  const options = products(m, s).map((p) => [p.id, p.name + " · " + p.vendor]);
  const choices = options.map(([id, label]) => (
    <option key={id} value={id}>
      {label}
    </option>
  ));
  const change = (patch) => {
    const next = { ...t, ...patch };
    update({ ...next, order: blockOrder(next) });
  };
  function reorder(order) {
    change({
      order,
      rows: order
        .map((id) => t.rows.find((row) => row.id === id))
        .filter(Boolean),
    });
  }
  const categories = [...new Set(products(m, s).map((p) => p.category))];
  function move(i, by) {
    const rows = [...t.rows];
    const [r] = rows.splice(i, 1);
    if (by) rows.splice(i + by, 0, r);
    let index = 0;
    const order = blockOrder(t)
      .filter((id) => by || id !== r.id)
      .map((id) =>
        ["banner", "categories"].includes(id) ? id : rows[index++].id,
      );
    change({ rows, order });
  }
  return (
    <div className={"stGrid themeEdit" + (phone ? " phoneOnly" : "")}>
      <button className="outline mobilePreview" onClick={() => display(!phone)}>
        {phone ? "Back to editor" : "Preview app"}
      </button>
      <section>
        <h2>Page layout</h2>
        <p>
          Drag the handles to reorder sections. Select a name to edit its
          design.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save({ ...t, op: e.nativeEvent.submitter?.value || "draft" });
          }}
        >
          <LayoutOrder theme={t} reorder={reorder} />
          <h2 id="design-banner">Home banner</h2>
          <label>
            Store name
            <input
              required
              maxLength={80}
              value={t.title}
              onChange={(e) => change({ title: e.target.value })}
            />
          </label>
          <label>
            Welcome line
            <input
              required
              maxLength={80}
              value={t.subtitle}
              onChange={(e) => change({ subtitle: e.target.value })}
            />
          </label>
          <label>
            Brand colour · {t.color}
            <input
              type="color"
              value={t.color}
              onChange={(e) => change({ color: e.target.value })}
            />
          </label>
          <label className="stCheck">
            <input
              type="checkbox"
              checked={t.banner !== false}
              onChange={(e) => change({ banner: e.target.checked })}
            />
            Show banner
          </label>
          {t.banner !== false && (
            <>
              <label>
                Banner image · JPG, PNG or WebP up to 2 MB
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    if (
                      file.size > 2000000 ||
                      !["image/png", "image/jpeg", "image/webp"].includes(
                        file.type,
                      )
                    ) {
                      warn("Choose a JPG, PNG or WebP under 2 MB.");
                      e.target.value = "";
                      return;
                    }
                    warn("");
                    const reader = new FileReader();
                    reader.onload = () =>
                      update((prev) => ({
                        ...prev,
                        image: reader.result.split(",")[1],
                      }));
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              {warning && <p role="alert">{warning}</p>}
              {t.image && (
                <button type="button" onClick={() => change({ image: "" })}>
                  Remove banner image
                </button>
              )}
              <label>
                Banner product
                <select
                  value={t.heroId || 0}
                  onChange={(e) => change({ heroId: +e.target.value })}
                >
                  <option value={0}>No product link</option>
                  {choices}
                </select>
              </label>
              {t.image && (
                <label className="stCheck">
                  <input
                    type="checkbox"
                    checked={!!t.artOnly}
                    onChange={(e) => change({ artOnly: e.target.checked })}
                  />
                  Show artwork only at its original ratio
                </label>
              )}
              {!!t.heroId && (
                <label>
                  Button text
                  <input
                    maxLength={80}
                    required
                    value={t.cta ?? "View offer"}
                    onChange={(e) => change({ cta: e.target.value })}
                  />
                </label>
              )}
            </>
          )}
          <label className="stCheck">
            <input
              type="checkbox"
              checked={!!t.original}
              onChange={(e) => change({ original: e.target.checked })}
            />
            Keep original promotions below these sections
          </label>
          {navigation[m.id] && (
            <details>
              <summary>
                Categories below search ·{" "}
                {(t.navigation ?? navigation[m.id]).length}
              </summary>
              <p>
                Reorder or remove app shortcuts. The original category links
                stay connected.
              </p>
              <Arrange
                label="Add navigation shortcut"
                options={navigation[m.id].map((c) => [c, c])}
                values={t.navigation ?? navigation[m.id]}
                max={navigation[m.id].length}
                onChange={(navigation) => change({ navigation })}
              />
            </details>
          )}
          <details id="design-categories">
            <summary>Category shortcuts · {t.categories?.length || 0}</summary>
            <div className="stPair">
              <label>
                Category layout
                <select
                  value={t.categoryGrid ? "grid" : "row"}
                  onChange={(e) =>
                    change({ categoryGrid: e.target.value === "grid" })
                  }
                >
                  <option value="row">Carousel</option>
                  <option value="grid">Grid</option>
                </select>
              </label>
              <label>
                Icon shape
                <select
                  value={t.roundIcons ? "circle" : "tile"}
                  onChange={(e) =>
                    change({ roundIcons: e.target.value === "circle" })
                  }
                >
                  <option value="tile">Rounded tile</option>
                  <option value="circle">Circle</option>
                </select>
              </label>
            </div>
            <p>
              Choose categories in display order. Customers can tap each
              shortcut to browse its listings.
            </p>
            <Arrange
              label="Add category"
              options={categories.map((c) => [c, c])}
              values={t.categories || []}
              max={30}
              onChange={(categories) => change({ categories })}
            />
          </details>
          <h2>Home sections</h2>
          {t.rows.map((r, i) => {
            const edit = (patch) =>
              change({
                rows: t.rows.map((a) => (a === r ? { ...a, ...patch } : a)),
              });
            return (
              <div id={"design-" + r.id} className="stRow" key={r.id}>
                <div className="stActions">
                  <strong>Section {i + 1}</strong>
                  <button
                    type="button"
                    aria-label="Move up"
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={i === t.rows.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown />
                  </button>
                  <button
                    type="button"
                    aria-label="Remove section"
                    disabled={t.rows.length === 1}
                    onClick={() => move(i, 0)}
                  >
                    <Trash2 />
                  </button>
                </div>
                <input
                  required
                  aria-label={"Heading " + (i + 1)}
                  maxLength={80}
                  value={r.title}
                  onChange={(e) => edit({ title: e.target.value })}
                />
                <div className="stPair">
                  <select
                    aria-label="Category"
                    value={r.category}
                    onChange={(e) => edit({ category: e.target.value })}
                  >
                    <option value="">All categories</option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Layout"
                    value={r.grid ? "grid" : "row"}
                    onChange={(e) => edit({ grid: e.target.value === "grid" })}
                  >
                    <option value="row">Carousel</option>
                    <option value="grid">Grid</option>
                  </select>
                </div>
                <details>
                  <summary>Section design</summary>
                  <div className="stPair">
                    <label>
                      Background
                      <input
                        type="color"
                        value={r.background || "#ffffff"}
                        onChange={(e) => edit({ background: e.target.value })}
                      />
                    </label>
                    <label>
                      Heading · {r.heading || 18}px
                      <input
                        type="range"
                        min="14"
                        max="28"
                        value={r.heading || 18}
                        onChange={(e) => edit({ heading: +e.target.value })}
                      />
                    </label>
                  </div>
                  <label className="stCheck">
                    <input
                      type="checkbox"
                      checked={!!r.compact}
                      onChange={(e) => edit({ compact: e.target.checked })}
                    />
                    Compact cards {r.grid ? "· 3 columns" : ""}
                  </label>
                </details>
                <details>
                  <summary>Products &amp; advertisement</summary>
                  <label>
                    Sponsored first position
                    <select
                      value={r.sponsor || 0}
                      onChange={(e) => edit({ sponsor: +e.target.value })}
                    >
                      <option value={0}>No permanent sponsor</option>
                      {choices}
                    </select>
                  </label>
                  <p>
                    For scheduled ads use{" "}
                    <a href={"#/" + m.id + "/ads"}>Product ads</a> after
                    publishing.
                  </p>
                  <strong>Hand-picked products</strong>
                  <p>Leave empty for automatic selection by category.</p>
                  <Arrange
                    label="Add product"
                    options={options}
                    values={r.items || []}
                    max={r.sponsor ? 7 : 8}
                    onChange={(items) => edit({ items })}
                  />
                </details>
              </div>
            );
          })}
          <button
            type="button"
            className="outline"
            disabled={t.rows.length >= 10}
            onClick={() =>
              change({
                rows: [
                  ...t.rows,
                  {
                    id: crypto.randomUUID(),
                    title: "New arrivals",
                    category: "",
                    grid: false,
                  },
                ],
              })
            }
          >
            <Plus />
            Add section
          </button>
          <div className="stActions">
            <button type="button" onClick={() => update(live(m, s))}>
              Reset to live
            </button>
            {s.previous && (
              <button type="button" onClick={() => update(s.previous)}>
                Load previous
              </button>
            )}
          </div>
          <div className="stActions stPublish">
            <button disabled={busy} value="draft" className="outline">
              Save draft
            </button>
            <button disabled={busy} value="publish" className="primary">
              Publish theme
            </button>
          </div>
        </form>
      </section>
      <Preview label="iPhone · Live preview" data={shop(m, s, t)} />
    </div>
  );
}
function Ads({ m, s, save, busy, q }) {
  const list = products(m, s),
    theme = live(m, s),
    ads = s.ads || [];
  const blank = {
    item: list[0]?.id,
    row: theme.rows[0].id,
    name: "",
    slot: 1,
    start: day(),
    end: addDays(day(), 6),
  };
  const [a, update] = useState(blank),
    [term, find] = useState(""),
    [vendor, choose] = useState(""),
    [, refresh] = useState(0);
  useEffect(() => {
    const read = () => refresh((x) => x + 1);
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);
  const filtered = list.filter(
    (p) =>
      (!vendor || p.vendor === vendor) &&
      (p.name + " " + p.vendor)
        .toLowerCase()
        .includes((term || q).toLowerCase()),
  );
  const item = filtered.find((p) => p.id === a.item) || filtered[0];
  const edit = (patch) => update({ ...a, ...patch });
  const candidate = { ...a, item: item?.id, paused: false, id: a.id || -1 };
  const preview = shop(
    m,
    {
      ...s,
      ads: [
        candidate,
        ...ads.filter(
          (x) =>
            x.id !== a.id &&
            x.item !== candidate.item &&
            !(x.row === a.row && x.slot === a.slot),
        ),
      ],
    },
    theme,
    3,
    a.start,
  );
  const reset = () => {
    update(blank);
    find("");
    choose("");
  };
  return (
    <>
      <div className="stGrid">
        <div>
          <section>
            <h2>{a.id ? "Edit campaign" : "Sponsor a listing"}</h2>
            <p>
              Choose an active vendor’s product and reserve a spot on the
              published home page. Dates include both days in IST. In short
              sections, ads move up to the next available spot.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await save({ ...a, item: item?.id })) reset();
              }}
            >
              <label>
                Campaign name
                <input
                  required
                  maxLength={80}
                  placeholder="Weekend specials"
                  value={a.name}
                  onChange={(e) => edit({ name: e.target.value })}
                />
              </label>
              <label>
                Vendor
                <select value={vendor} onChange={(e) => choose(e.target.value)}>
                  <option value="">All vendors</option>
                  {[...new Set(list.map((p) => p.vendor))].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Find product
                <input
                  type="search"
                  value={term}
                  placeholder="Search by product or vendor"
                  onChange={(e) => find(e.target.value)}
                />
              </label>
              <label>
                Product · {filtered.length} matches
                <select
                  required
                  value={item?.id || ""}
                  onChange={(e) => edit({ item: +e.target.value })}
                >
                  {filtered.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.vendor}
                    </option>
                  ))}
                </select>
              </label>
              {item && (
                <div className="stActions">
                  <img alt="" src={item.image} />
                  <div>
                    {item.name}
                    <small>
                      {item.vendor} · ₹{item.price}
                    </small>
                  </div>
                </div>
              )}
              <div className="stPair">
                <label>
                  Section
                  <select
                    required
                    value={a.row}
                    onChange={(e) => edit({ row: e.target.value })}
                  >
                    {!theme.rows.some((r) => r.id === a.row) && (
                      <option value="">Select a section</option>
                    )}
                    {theme.rows.map((r, i) => (
                      <option key={r.id} value={r.id}>
                        {i + 1} · {r.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Position
                  <select
                    value={a.slot}
                    onChange={(e) => edit({ slot: +e.target.value })}
                  >
                    {[1, 2, 3].map((n) => (
                      <option key={n} value={n}>
                        {["First", "Second", "Third"][n - 1]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="stPair">
                {["start", "end"].map((k) => (
                  <label key={k}>
                    {k === "start" ? "Starts" : "Ends"}
                    <input
                      required
                      type="date"
                      value={a[k]}
                      onChange={(e) => edit({ [k]: e.target.value })}
                    />
                  </label>
                ))}
              </div>
              <div className="stActions">
                <button disabled={busy || !item} className="primary">
                  {a.id ? "Save & activate" : "Launch campaign"}
                </button>
                {a.id && (
                  <button type="button" onClick={reset}>
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>
          <section>
            <h2>Campaigns · {ads.length}</h2>
            <p>
              Product opens count taps in the published app on this browser. No
              ad spend is charged.
            </p>
            {!ads.length && <strong>No campaigns yet</strong>}
            {ads
              .filter((x) =>
                (x.name + " " + s.items.find((i) => i.id === x.item)?.name)
                  .toLowerCase()
                  .includes(q.toLowerCase()),
              )
              .map((x) => (
                <div key={x.id} className="stRow">
                  <strong>
                    {x.name} · {phase(x, list)}
                  </strong>
                  {s.items.find((i) => i.id === x.item)?.name}
                  <small>
                    {theme.rows.find((r) => r.id === x.row)?.title ||
                      "Section removed"}{" "}
                    · Position {x.slot} ·{" "}
                    {localStorage.getItem("ad:" + m.id + ":" + x.id) || 0} opens
                  </small>
                  <small>
                    {x.start} – {x.end}
                  </small>
                  <div className="stActions">
                    <button
                      onClick={() => {
                        reset();
                        update(x);
                        window.scrollTo(0, 0);
                      }}
                    >
                      Edit
                    </button>
                    {x.end >= day() && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          save({ ...x, op: x.paused ? "resume" : "pause" })
                        }
                      >
                        {x.paused ? "Resume" : "Pause"}
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </section>
        </div>
        <Preview data={preview} label="Placement preview · Start date" />
      </div>
    </>
  );
}
function Delivery({ m, s, save, busy }) {
  const [r, update] = useState(s.delivery || standard),
    [km, distance] = useState("3");
  const calc = quote(r, +km),
    percent = r.split === "percent";
  function field(key, label, max = 10000) {
    return (
      <label>
        {label}
        <input
          type="number"
          required
          min="0"
          max={max}
          step=".01"
          value={r[key]}
          onChange={(e) => update({ ...r, [key]: e.target.value })}
        />
      </label>
    );
  }
  return (
    <div className="stGrid">
      <section>
        <h2>Customer delivery fee</h2>
        <p>
          Applies to {m.name} storefront estimates. Existing orders and coverage
          records stay unchanged.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(r);
          }}
        >
          <label>
            Pricing model
            <select
              value={r.mode}
              onChange={(e) => update({ ...r, mode: e.target.value })}
            >
              <option value="fixed">Fixed per delivery</option>
              <option value="distance">Base + distance</option>
            </select>
          </label>
          {field(
            "base",
            r.mode === "fixed" ? "Flat charge (₹)" : "Base charge (₹)",
          )}
          {r.mode === "distance" && (
            <div className="stPair">
              {field("included", "Included km", 1000)}
              {field("extra", "Extra ₹ per km")}
            </div>
          )}
          <h2>Rider payout</h2>
          <label>
            Split method
            <select
              value={r.split}
              onChange={(e) => update({ ...r, split: e.target.value })}
            >
              <option value="fixed">Fixed rider amount</option>
              <option value="percent">Percentage of fee</option>
            </select>
          </label>
          {field(
            "share",
            percent ? "Rider share (%)" : "Rider pay (₹)",
            percent ? 100 : 10000,
          )}
          <p>
            The platform keeps the remainder. Tips are separate. Fixed pay
            cannot exceed the base charge.
          </p>
          <button disabled={busy} className="primary">
            Save delivery rule
          </button>
        </form>
      </section>
      <div>
        <section>
          <h2>Test a delivery</h2>
          <form>
            <label>
              Distance in km
              <input
                type="number"
                min="0"
                max="1000"
                step=".1"
                value={km}
                onChange={(e) => distance(e.target.value)}
              />
            </label>
          </form>
          {km !== "" && +km >= 0 && +km <= 1000 ? (
            <>
              <div
                className="stDonut"
                style={{
                  "--part":
                    (calc.fee ? (calc.rider / calc.fee) * 100 : 0) + "%",
                }}
              >
                <div>
                  <small>Customer pays</small>₹{calc.fee}
                </div>
              </div>
              <div className="stPair">
                <div className="stRow">
                  Rider<b>₹{calc.rider}</b>
                </div>
                <div className="stRow">
                  Platform<b>₹{calc.platform}</b>
                </div>
              </div>
              <p>
                {r.mode === "distance"
                  ? "₹" +
                    r.base +
                    " + " +
                    Math.max(0, km - r.included).toFixed(2) +
                    " km × ₹" +
                    r.extra
                  : "Same charge at every distance"}
              </p>
            </>
          ) : (
            <p>Enter a distance up to 1,000 km.</p>
          )}
        </section>
        <section>
          <h2>Saved charges</h2>
          {[1, 3, 5, 10].map((k) => {
            const v = quote(s.delivery || standard, k);
            return (
              <p key={k}>
                {k} km · ₹{v.fee} total · Rider ₹{v.rider} · Platform ₹
                {v.platform}
              </p>
            );
          })}
        </section>
      </div>
    </div>
  );
}
