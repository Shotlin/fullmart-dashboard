import { useState } from "react";
import {
  ChevronRight,
  ArrowLeft,
  X,
  Phone,
  MapPin,
  MessageCircle,
  PackageCheck,
} from "lucide-react";
import { cash, Grid, Metrics } from "./Reports";
import { day } from "../lib/modules.mjs";
import { profile, orderEvents, lines, closed, stages } from "../lib/crm.mjs";
export const when = (t) =>
  new Date(t).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
const label = (c) => (c.kind === "returns" ? "Return" : "Ticket") + " #" + c.id;
const nameFor = (s, o) => s.partners.find((p) => p.id === o.partner);
const status = (value) => (
  <span
    className={
      "badge " +
      ([
        "Delivered",
        "Completed",
        "Resolved",
        "Approved",
        "Refund recorded",
      ].includes(value)
        ? "green"
        : ["Cancelled", "Declined"].includes(value)
          ? "red"
          : "blue")
    }
  >
    {value}
  </span>
);
const details = (obj) => (
  <dl>
    {Object.entries(obj)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => (
        <div className="line" key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
  </dl>
);
function Panel({ title, children }) {
  return (
    <section className="crmPanel">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
function Tabs({ list, value, set }) {
  return (
    <div className="crmTabs">
      {list.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={value === t}
          onClick={() => set(t)}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
function EventList({ events, open }) {
  const [limit, more] = useState(15);
  return (
    <div className="events">
      {events.slice(0, limit).map((e, i) => (
        <div key={i}>
          <small>
            {when(e.time)} · {e.actor}
          </small>
          <strong>
            {e.m && e.m.name + " · "}
            {e.label}
          </strong>
          {e.text && <p>{e.text}</p>}
          {e.o && (
            <button onClick={() => open("orders", e.m, e.o)}>
              #{e.o.id} · {e.o.item} <ChevronRight />
            </button>
          )}
          {e.c && (
            <button onClick={() => open("cases", e.m, e.c)}>
              {label(e.c)} · {e.c.subject} <ChevronRight />
            </button>
          )}
        </div>
      ))}
      {!events.length && <p>No activity in this view.</p>}
      {events.length > limit && (
        <button onClick={() => more(limit + 25)}>Show earlier events</button>
      )}
    </div>
  );
}
function OrderLink({ m, o, open }) {
  return (
    <button className="record" onClick={() => open("orders", m, o)}>
      <span>
        <strong>
          #{o.id} · {m.name}
        </strong>
        <small>
          {when(o.time)} · {o.status}
        </small>
        {o.item}
        {o.lines && " + " + (o.lines.length - 1) + " more"}
        {o.visit?.tech && <small>Visited by · {o.visit.tech.name}</small>}
      </span>
      <b>{cash(o.amount)}</b>
      <ChevronRight />
    </button>
  );
}
function CaseLink({ m, c, open }) {
  return (
    <button className="record" onClick={() => open("cases", m, c)}>
      <span>
        {c.subject}
        <small>
          {m.name} · {label(c)} · {when(c.updated)}
        </small>
      </span>
      {status(c.status)}
      <ChevronRight />
    </button>
  );
}
function Customer({ row: r, m, data, scope, open, save, busy }) {
  const [tab, set] = useState("Overview"),
    [filter, choose] = useState("All"),
    [query, search] = useState("");
  const { orders, cases, events } = profile(scope, data, r);
  const done = orders.filter(({ o, m }) => o.status === m.steps.at(-1));
  const visits = orders.filter(({ m }) => m.id === "services");
  const last = visits.find(
    (x) => x.o.status === "Completed" && x.o.visit?.tech,
  );
  const feed = events.filter((e) => filter === "All" || e.type === filter);
  const matches = orders.filter(({ m, o }) =>
    [
      m.name,
      o.id,
      o.status,
      o.visit?.tech?.name,
      ...lines(o).map((l) => l.name),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase().replace(/^#/, "")),
  );
  return (
    <>
      <div className="profileHead">
        <span className="initials">
          {r.name
            .split(" ")
            .map((x) => x[0])
            .join("")}
        </span>
        <div>
          <h2>{r.name}</h2>
          <small>
            Customer FM-{String(r.id).padStart(5, "0")} · Joined {r.joined}
          </small>
        </div>
      </div>
      <div className="contact">
        <span>
          <Phone />
          {r.phone}
        </span>
        <span>{r.email}</span>
        <span>
          <MapPin />
          {r.address}
        </span>
      </div>
      <Metrics
        values={[
          ["Orders", orders.length, "All dates"],
          [
            "Completed",
            done.length,
            cash(done.reduce((n, x) => n + x.o.amount, 0)),
          ],
          [
            "Visits",
            visits.filter((x) => x.o.status === "Completed").length,
            "Completed",
          ],
          [
            "Open cases",
            cases.filter((x) => !closed(x.c)).length,
            "Support & returns",
          ],
        ]}
      />
      <Tabs
        list={["Overview", "Orders", "Visits", "Activity", "Cases"]}
        value={tab}
        set={set}
      />
      {tab === "Overview" && (
        <div className="caseColumns">
          <div>
            <Panel title="Recent orders">
              {orders.slice(0, 4).map((x) => (
                <OrderLink {...x} key={x.o.id} open={open} />
              ))}
              <button className="textlink" onClick={() => set("Orders")}>
                All orders <ChevronRight />
              </button>
            </Panel>
            <Panel title="Latest account activity">
              <EventList events={events.slice(0, 4)} open={open} />
            </Panel>
          </div>
          <div>
            <Panel title="Last completed visit">
              {last ? (
                <>
                  <strong>{last.o.visit.tech.name}</strong>
                  {details({
                    Provider: last.o.visit.provider,
                    Phone: last.o.visit.tech.phone,
                    ID: last.o.visit.tech.id,
                  })}
                  <OrderLink {...last} open={open} />
                </>
              ) : (
                <p>No completed visits in this workspace.</p>
              )}
            </Panel>
            <Panel title="Internal notes">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const el = e.currentTarget;
                  if (
                    await save(
                      { op: "note", customerId: r.id, text: el.note.value },
                      "cases",
                    )
                  )
                    el.reset();
                }}
              >
                <textarea
                  name="note"
                  required
                  maxLength={1000}
                  placeholder="Add context for the support team"
                  aria-label="Internal customer note"
                />
                <button disabled={busy} className="outline">
                  Save note
                </button>
              </form>
              {events
                .filter((e) => e.type === "Account" && e.text)
                .map((e, i) => (
                  <div key={i} className="note">
                    <small>
                      {when(e.time)} · {e.actor}
                    </small>
                    <p>{e.text}</p>
                  </div>
                ))}
            </Panel>
          </div>
        </div>
      )}
      {tab === "Orders" && (
        <>
          <input
            type="search"
            placeholder="Find order ID, product, service or professional"
            aria-label="Find in history"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {matches.map((x) => (
            <OrderLink {...x} key={x.o.id} open={open} />
          ))}
          {!matches.length && <p>No matching orders.</p>}
        </>
      )}
      {tab === "Visits" && (
        <>
          {visits.map((x) => (
            <OrderLink key={x.o.id} {...x} open={open} />
          ))}
          {!visits.length && <p>No service bookings in this workspace.</p>}
        </>
      )}
      {tab === "Activity" && (
        <>
          <Tabs
            list={["All", "Account", "Orders", "Cases"]}
            value={filter}
            set={choose}
          />
          <EventList events={feed} open={open} />
        </>
      )}
      {tab === "Cases" && (
        <>
          {cases.map((x) => (
            <CaseLink key={x.m.id + x.c.id} {...x} open={open} />
          ))}
          <button className="outline" onClick={() => set("Orders")}>
            Choose an order to start a case
          </button>
        </>
      )}
    </>
  );
}
function Order({ row, m, data, open, save, busy }) {
  const s = data[m.id],
    o = s.orders.find((x) => x.id === row.id),
    p = nameFor(s, o),
    user = s.customers.find((x) => x.id === o.customerId),
    rider = s.riders.find((x) => x.id === o.rider),
    visit = o.visit;
  const [tech, assign] = useState(""),
    [report, write] = useState("");
  const next = m.steps[m.steps.indexOf(o.status) + 1],
    canMove = m.steps.includes(o.status) && next;
  const cs = s.cases.filter((x) => x.orderId === o.id);
  const previous =
    visit &&
    s.orders
      .filter(
        (x) =>
          x.customerId === o.customerId &&
          x.status === "Completed" &&
          x.time < o.time &&
          x.visit?.tech,
      )
      .sort((a, b) => b.time - a.time)[0];
  return (
    <>
      <div className="line">
        <div>
          <h2>
            {m.name} · #{o.id}
          </h2>
          <small>
            {when(o.time)} · {o.channel}
          </small>
        </div>
        {status(o.status)}
      </div>
      <div className="caseColumns">
        <div>
          <Panel
            title={
              visit
                ? "Booked services"
                : m.index === 5
                  ? "Trip details"
                  : "Order items"
            }
          >
            {lines(o).map((l) => {
              const x = s.items.find((x) => x.id === l.itemId);
              return (
                <div key={l.itemId} className="productLine">
                  <img src={x?.image || "/t_" + m.art + ".png"} alt="" />
                  <span>
                    <strong>{l.name}</strong>
                    <small>
                      {m.art.toUpperCase()}-{l.itemId} ·{" "}
                      {x?.category || m.catalog}
                    </small>
                    <small>
                      {l.units} × {cash(l.amount / l.units)}
                    </small>
                  </span>
                  <b>{cash(l.amount)}</b>
                </div>
              );
            })}
            {details({
              Payment: o.payment,
              "Item total": cash(o.amount),
              ...(o.rider ? { "Rider tip": cash(o.tip || 0) } : {}),
              "Order total": cash(o.amount + (o.tip || 0)),
              ["Commission (" + o.rate + "%)"]: cash((o.rate * o.amount) / 100),
            })}
          </Panel>
          {visit && (
            <Panel title="Service visit">
              {details({
                "Requested by": visit.requestedBy,
                Site: visit.site,
                Date: visit.date,
                Slot: o.slot,
                Provider: visit.provider,
                Professional: visit.tech?.name || "Unassigned",
                "Professional ID": visit.tech?.id,
                "Worker phone": visit.tech?.phone,
                Instructions: visit.instructions,
                "Visit report": visit.report,
              })}
              {previous && (
                <>
                  <h3>Previous completed visit</h3>
                  <OrderLink m={m} o={previous} open={open} />
                </>
              )}
            </Panel>
          )}
          {o.pickup && (
            <Panel title="Itinerary">
              {details({
                Pickup: o.pickup,
                Destination: o.drop,
                Distance: o.km + " km",
              })}
            </Panel>
          )}
          <Panel title="Order timeline">
            <EventList events={[...orderEvents(m, o)].reverse()} open={open} />
            {canMove && (
              <div className="actions">
                {next === "Assigned" && (
                  <label>
                    Assign professional
                    <select
                      value={tech}
                      onChange={(e) => assign(e.target.value)}
                    >
                      <option value="">Choose professional</option>
                      {s.staff
                        .filter((t) => t.partner === o.partner)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} · {t.id}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {visit && next === "Completed" && (
                  <textarea
                    aria-label="Visit report"
                    placeholder="Describe the completed work"
                    value={report}
                    maxLength={80}
                    onChange={(e) => write(e.target.value)}
                  />
                )}
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() =>
                    save({ id: o.id, status: next, technician: tech, report })
                  }
                >
                  Move to {next}
                </button>
                <button
                  disabled={busy}
                  className="danger"
                  onClick={() =>
                    confirm("Cancel #" + o.id + "?") &&
                    save({ id: o.id, status: "Cancelled" })
                  }
                >
                  Cancel {visit ? "booking" : o.pickup ? "trip" : "order"}
                </button>
              </div>
            )}
          </Panel>
        </div>
        <div>
          <Panel title="Customer">
            <button
              className="textlink"
              onClick={() => open("customers", m, user)}
            >
              {o.customer}
              <ChevronRight />
            </button>
            {details({
              Phone: user.phone,
              Email: user.email,
              Address: user.address,
            })}
          </Panel>
          <Panel title={m.partners}>
            {details({
              Business: p.name,
              Contact: p.owner,
              Phone: p.phone,
              Area: p.area,
            })}
            <button className="textlink" onClick={() => open("partners", m, p)}>
              View partner <ChevronRight />
            </button>
          </Panel>
          {rider && (
            <Panel title={o.pickup ? "Driver" : "Delivery rider"}>
              {details({
                Name: rider.name,
                ID: "RID-" + rider.id,
                Phone: rider.phone,
                Vehicle: rider.vehicle,
              })}
            </Panel>
          )}
          <Panel title="Customer service">
            {cs.map((c) => (
              <CaseLink key={c.id} c={c} m={m} open={open} />
            ))}
            <div className="actions">
              <button
                className="outline"
                onClick={() =>
                  open("newCase", m, { orderId: o.id, kind: "support" })
                }
              >
                <MessageCircle />
                Open ticket
              </button>
              {m.index < 4 && o.status === m.steps.at(-1) && (
                <button
                  className="outline"
                  onClick={() =>
                    open("newCase", m, { orderId: o.id, kind: "returns" })
                  }
                >
                  <PackageCheck />
                  Request return
                </button>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
function Attachment({ reset }) {
  const [name, set] = useState("");
  return (
    <label className="upload">
      Attach photo · JPG, PNG or WebP up to 2 MB
      <input
        name="photo"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files[0];
          if (f?.size > 2097152) {
            e.target.value = "";
            set("Choose a smaller image.");
          } else set("");
        }}
      />
      {name}
    </label>
  );
}
export async function values(form) {
  const v = Object.fromEntries(new FormData(form));
  if (v.photo?.size)
    v.photo = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(v.photo);
    });
  else delete v.photo;
  return v;
}
function NewCase({ m, row: r, data, save, busy }) {
  const s = data[m.id],
    o = s.orders.find((x) => x.id === r.orderId),
    ret = r.kind === "returns";
  const [item, select] = useState(lines(o)[0].itemId);
  const l = lines(o).find((x) => x.itemId === item);
  const used = s.cases
    .filter(
      (x) =>
        x.kind === "returns" &&
        x.orderId === o.id &&
        x.itemId === item &&
        x.status !== "Declined",
    )
    .reduce((n, x) => n + x.units, 0);
  const available = l.units - used;
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const v = await values(e.currentTarget);
        await save(
          {
            ...v,
            op: "create",
            orderId: o.id,
            kind: r.kind,
            itemId: item,
            units: Number(v.units),
          },
          "cases",
        );
      }}
    >
      <h2>{ret ? "New return request" : "New support ticket"}</h2>
      <strong>
        {o.customer} · {m.name} #{o.id} · {nameFor(s, o).name}
      </strong>
      {ret && (
        <>
          <label>
            Item
            <select value={item} onChange={(e) => select(+e.target.value)}>
              {lines(o).map((line) => (
                <option key={line.itemId} value={line.itemId}>
                  {line.name}
                </option>
              ))}
            </select>
          </label>
          {available > 0 ? (
            <label>
              Quantity · {available} available at {cash(l.amount / l.units)}{" "}
              each
              <input
                key={item}
                name="units"
                type="number"
                min={1}
                max={available}
                defaultValue={1}
                required
              />
            </label>
          ) : (
            <p>This item is already covered by a return request.</p>
          )}
        </>
      )}
      <label>
        {ret ? "Return reason" : "Subject"}
        <input
          name="subject"
          required
          maxLength={100}
          placeholder={
            ret ? "e.g. Damaged on arrival" : "What does the customer need?"
          }
        />
      </label>
      <label>
        Customer’s description
        <textarea
          name="text"
          maxLength={1000}
          required
          placeholder="Record the issue and the requested outcome"
        />
      </label>
      <Attachment />
      <button className="primary" disabled={busy || (ret && available <= 0)}>
        {ret ? "Submit return" : "Create ticket"}
      </button>
    </form>
  );
}
function Photo({ e, m }) {
  const url = e.sample || "/api/proof?module=" + m.id + "&id=" + e.photo;
  return (
    <a className="casePhoto" href={url} target="_blank" rel="noopener">
      <img
        src={url}
        alt={e.sample ? "Catalogue reference" : "Case attachment"}
      />
      {e.sample ? "Catalogue reference · demo only" : "View photo"}
    </a>
  );
}
function Case({ m, row: r, data, open, busy, save }) {
  const s = data[m.id],
    c = s.cases.find((x) => x.id === r.id),
    o = s.orders.find((x) => x.id === c.orderId),
    customer = s.customers.find((x) => x.id === o.customerId),
    p = nameFor(s, o),
    ret = c.kind === "returns";
  const [tab, set] = useState("Conversation"),
    [channel, sendTo] = useState("Customer"),
    [incoming, record] = useState(false);
  const [previewError, previewFail] = useState("");
  async function preview() {
    const page = window.open("about:blank", "_blank");
    if (!page) {
      previewFail("Allow popups to open this local chat.");
      return;
    }
    try {
      page.opener = null;
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ module: m.id, caseId: c.id, channel }),
      });
      const result = await response.json();
      if (!result.token) throw Error();
      page.location.href = "/chat#" + result.token;
      previewFail("");
    } catch {
      page.close();
      previewFail("Could not open chat. Try again.");
    }
  }
  const photos = c.events
    .map((event, index) => ({ event, index }))
    .filter((x) => x.event.photo || x.event.sample);
  const choices = stages[c.kind][c.status].filter(
    (x) => x !== "Refund recorded" || c.inspection === "Passed",
  );
  const [chosen, choose] = useState("");
  const step = choices.includes(chosen) ? chosen : choices[0];
  const submit = async (e, op, extra = {}) => {
    e.preventDefault();
    const form = e.currentTarget;
    const body = await values(form);
    if (await save({ ...body, op, caseId: c.id, ...extra }, "cases")) {
      if (op === "message") {
        form.reset();
        record(false);
      }
      if (op === "transition") {
        form.reset();
        choose("");
        set("Timeline");
      }
    }
  };
  return (
    <>
      <div className="line">
        <div>
          <small>
            {m.name} · {label(c)} · {when(c.created)}
          </small>
          <h2>{c.subject}</h2>
        </div>
        {status(c.status)}
      </div>
      <div className="caseColumns">
        <div>
          <Tabs
            list={["Conversation", "Evidence", "Timeline", "Decision"]}
            value={tab}
            set={set}
          />
          {tab === "Conversation" && (
            <>
              <Tabs
                list={["Customer", "Vendor", "Internal"]}
                value={channel}
                set={(t) => {
                  sendTo(t);
                  record(false);
                }}
              />
              {channel !== "Internal" && (
                <button type="button" className="textlink" onClick={preview}>
                  Open {channel.toLowerCase()} demo chat <ChevronRight />
                </button>
              )}
              {previewError && <p role="alert">{previewError}</p>}
              <div className="conversation" key={"messages-" + channel}>
                {c.events
                  .filter((e) => e.channel === channel && e.text)
                  .map((e, i) => (
                    <div
                      className={
                        "bubble " + (e.actor === "Super Admin" ? "mine" : "")
                      }
                      key={i}
                    >
                      <small>
                        {e.actor} · {when(e.time)}
                      </small>
                      <p>{e.text}</p>
                      {(e.photo || e.sample) && <Photo e={e} m={m} />}
                    </div>
                  ))}
                {!c.events.some((e) => e.channel === channel && e.text) && (
                  <p>No messages in this thread yet.</p>
                )}
              </div>
              {!closed(c) ? (
                <form
                  className="composer"
                  key={channel}
                  onSubmit={(e) => submit(e, "message", { channel, incoming })}
                >
                  {channel !== "Internal" && (
                    <label>
                      Message direction
                      <select
                        value={incoming ? "in" : "out"}
                        onChange={(e) => record(e.target.value === "in")}
                      >
                        <option value="out">
                          Admin to {channel.toLowerCase()}
                        </option>
                        <option value="in">
                          Record {channel.toLowerCase()} reply
                        </option>
                      </select>
                    </label>
                  )}
                  <textarea
                    name="text"
                    required
                    maxLength={1000}
                    aria-label="Message"
                    placeholder={
                      channel === "Internal"
                        ? "Private note for staff"
                        : incoming
                          ? "Transcribe the reply received"
                          : "Write to " +
                            (channel === "Vendor" ? p.name : customer.name)
                    }
                  />
                  <Attachment />
                  <button className="primary" disabled={busy}>
                    {channel === "Internal"
                      ? "Save internal note"
                      : incoming
                        ? "Record reply"
                        : "Send in demo"}
                  </button>
                  <small>Local demo · Messages stay in this dashboard.</small>
                </form>
              ) : (
                <p>
                  This case is closed. Check Decision for available actions.
                </p>
              )}
            </>
          )}
          {tab === "Evidence" && (
            <>
              {!photos.length && (
                <p>
                  Attach photos in a conversation or internal note. The source
                  and upload time will appear here.
                </p>
              )}
              {photos.map(({ event: e, index }) => (
                <Panel key={index} title={e.channel + " · " + when(e.time)}>
                  <Photo e={e} m={m} />
                  <p>{e.text}</p>
                  {e.photo && (
                    <>
                      <strong>{e.review || "Awaiting review"}</strong>
                      {!closed(c) && (
                        <form
                          onSubmit={(ev) => submit(ev, "review", { index })}
                        >
                          <select aria-label="Evidence verdict" name="review">
                            {[
                              "Supports request",
                              "Contradicts request",
                              "Inconclusive",
                            ].map((t) => (
                              <option key={t}>{t}</option>
                            ))}
                          </select>
                          <textarea
                            required
                            name="text"
                            aria-label="Review findings"
                            placeholder="What does the photo show?"
                            maxLength={1000}
                          />
                          <button className="outline" disabled={busy}>
                            Save review
                          </button>
                        </form>
                      )}
                    </>
                  )}
                </Panel>
              ))}
            </>
          )}
          {tab === "Timeline" && (
            <EventList events={[...c.events].reverse()} open={open} />
          )}
          {tab === "Decision" &&
            (choices.length ? (
              <form
                className="composer"
                onSubmit={(e) => submit(e, "transition", { status: step })}
              >
                <label>
                  Next step
                  <select value={step} onChange={(e) => choose(e.target.value)}>
                    {choices.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                {step === "Pickup scheduled" && (
                  <>
                    <label>
                      Courier and pickup reference
                      <input name="pickup" required maxLength={80} />
                    </label>
                    <label>
                      Pickup date
                      <input name="date" type="date" required min={day()} />
                    </label>
                  </>
                )}
                {step === "Inspected" && (
                  <label>
                    Inspection result
                    <select name="result">
                      <option>Passed</option>
                      <option>Failed</option>
                    </select>
                  </label>
                )}
                {step === "Refund recorded" && (
                  <>
                    <label>
                      Refund reference
                      <input name="reference" required maxLength={80} />
                    </label>
                    <p>
                      Record {cash(c.amount)} in this demo. No money will move.
                    </p>
                  </>
                )}
                <label>
                  Reason or findings
                  <textarea
                    name="text"
                    required
                    maxLength={1000}
                    placeholder="Document what changed and why"
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Confirm {step}
                </button>
              </form>
            ) : (
              <p>Refund recorded · {c.reference}</p>
            ))}
        </div>
        <div>
          <Panel title="Request details">
            <p>{c.events[0].text}</p>
            {ret &&
              details({
                Item: lines(o).find((x) => x.itemId === c.itemId)?.name,
                Quantity: c.units,
                "Return value": cash(c.amount),
                Pickup: c.pickup,
                Date: c.pickupDay,
                Inspection: c.inspection,
                Reference: c.reference,
              })}
            <button className="textlink" onClick={() => open("orders", m, o)}>
              Order #{o.id}
              <ChevronRight />
            </button>
            <button
              className="textlink"
              onClick={() => open("customers", m, customer)}
            >
              {customer.name}
              <ChevronRight />
            </button>
            <small>{customer.phone}</small>
            {details({
              Vendor: p.name,
              Contact: p.phone,
              Professional: o.visit?.tech?.name,
              Rider: s.riders.find((x) => x.id === o.rider)?.name,
            })}
          </Panel>
          <Panel title="Case owner">
            {closed(c) ? (
              <strong>{c.owner || "Super Admin"}</strong>
            ) : (
              <form onSubmit={(e) => submit(e, "assign")}>
                <label>
                  Assigned to
                  <input
                    name="owner"
                    defaultValue={c.owner || s.lead}
                    maxLength={64}
                    required
                  />
                </label>
                <label>
                  Priority
                  <select name="priority" defaultValue={c.priority}>
                    <option>Normal</option>
                    <option>High</option>
                    <option>Urgent</option>
                  </select>
                </label>
                <button className="outline" disabled={busy}>
                  Save assignment
                </button>
              </form>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
export function CRMDetail(props) {
  const { action, close, back, error } = props;
  const Body = {
    customers: Customer,
    orders: Order,
    cases: Case,
    newCase: NewCase,
  }[action];
  return (
    <div className="crmBody">
      <div className="line crmHead">
        {back ? (
          <button aria-label="Back" onClick={back}>
            <ArrowLeft />
            Back
          </button>
        ) : (
          <strong>
            {
              {
                customers: "Customer profile",
                orders: "Order details",
                cases: "Customer service",
                newCase: "Customer service",
              }[action]
            }
          </strong>
        )}
        <button onClick={close} aria-label="Close">
          <X />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <Body {...props} />
    </div>
  );
}
export function Inbox({ scope, data, view, q, open }) {
  const [filter, set] = useState("All"),
    [find, start] = useState(false),
    [query, search] = useState("");
  const ret = view === "returns";
  const list = scope
    .flatMap((m) =>
      data[m.id].cases
        .filter((c) => c.kind === view)
        .map((c) => {
          const s = data[m.id],
            o = s.orders.find((o) => o.id === c.orderId);
          return { m, c, o, p: nameFor(s, o) };
        }),
    )
    .sort((a, b) => b.c.updated - a.c.updated);
  const pending = list.filter((x) => !closed(x.c));
  const visible = list.filter(
    ({ m, c, o, p }) =>
      (filter === "All" ||
        (filter === "Open cases" && !closed(c)) ||
        (filter === "Unassigned" && !c.owner && !closed(c)) ||
        filter === c.status) &&
      [
        c.id,
        c.subject,
        m.name,
        o.id,
        o.item,
        o.customer,
        o.phone,
        p.name,
        c.owner,
        ...c.events.map((e) => e.text),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase().replace(/^#/, "")),
  );
  const matches = find
    ? scope
        .flatMap((m) =>
          data[m.id].orders
            .filter(
              (o) =>
                (!ret || (m.index < 4 && o.status === m.steps.at(-1))) &&
                [o.id, o.phone, o.customer, ...lines(o).map((l) => l.name)]
                  .join(" ")
                  .toLowerCase()
                  .includes(query.toLowerCase().replace(/^#/, "")),
            )
            .map((o) => ({ o, m })),
        )
        .sort((a, b) => b.o.time - a.o.time)
        .slice(0, 8)
    : [];
  return (
    <>
      <Metrics
        values={[
          [ret ? "Requests" : "Tickets", list.length, "All dates"],
          ["Open cases", pending.length, "Need follow-up"],
          [
            "Unassigned",
            pending.filter((x) => !x.c.owner).length,
            "Awaiting owner",
          ],
          [
            ret ? "Return value" : "Urgent",
            ret
              ? cash(pending.reduce((n, x) => n + x.c.amount, 0))
              : pending.filter((x) => x.c.priority === "Urgent").length,
            "Open cases",
          ],
        ]}
      />
      <section>
        <div className="sectionTitle">
          <h2>{ret ? "Return requests" : "Service inbox"}</h2>
          <select
            aria-label="Case status"
            value={filter}
            onChange={(e) => set(e.target.value)}
          >
            {[
              "All",
              "Open cases",
              "Unassigned",
              ...Object.keys(stages[view]),
            ].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <button className="primary" onClick={() => start(!find)}>
            {find ? "Close search" : ret ? "New return" : "New ticket"}
          </button>
        </div>
        {find && (
          <div className="crmPanel">
            <input
              type="search"
              aria-label="Find order"
              placeholder="Find by order ID, phone, customer or item"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {matches.map(({ o, m }) => (
              <button
                className="record"
                key={o.id}
                onClick={() => {
                  start(false);
                  open("newCase", m, { orderId: o.id, kind: view });
                }}
              >
                #{o.id} · {m.name} · {o.customer} · {o.item}
                <ChevronRight />
              </button>
            ))}
            {!matches.length && (
              <p>No matching {ret ? "delivered " : ""}orders.</p>
            )}
          </div>
        )}
        <Grid
          head={[
            "Case",
            "Customer",
            "Order",
            "Owner",
            "Priority",
            "Status",
            "Updated",
          ]}
          rows={visible.map(({ m, c, o }) => [
            <span>
              {c.subject}
              <small className="sub">
                {m.name} · {label(c)}
              </small>
            </span>,
            o.customer,
            "#" + o.id,
            c.owner || "Unassigned",
            c.priority,
            status(c.status),
            when(c.updated),
          ])}
          onOpen={(i) => open("cases", visible[i].m, visible[i].c)}
        />
      </section>
    </>
  );
}
