import { configure } from "./commerce.mjs";
import { prepareCRM, workCase } from "./case-store.mjs";
import { populate } from "./demo.mjs";
import { subscription, addDays } from "./terms.mjs";
import { reasons } from "./operations.mjs";
import { randomBytes, createHash } from "node:crypto";
const digest = (t) => createHash("sha256").update(t).digest("hex");
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { modules, customers, day } from "./modules.mjs";

function seed(m) {
  const partners = m.names.map((name, i) => ({
    id: i + 1,
    name,
    status: i === 2 ? "Pending" : "Active",
    rate: null,
    area: ["Gariahat", "Ballygunge", "Kasba"][i],
  }));
  const items = m.items.map((name, i) => ({
    id: i + 1,
    name,
    price: [96, 349, 280, 1499, 650, 45][m.index] + i * 20,
    partner: (i % 2) + 1,
    status: "Active",
  }));
  const orders = Array.from({ length: 168 + m.index * 23 }, (_, i) => {
    const item = items[i % 3],
      n = i * 6 + ((m.index * 5 + Math.floor(i / 6)) % 6);
    return {
      id: 98245 - n,
      customer: customers[n % 8],
      partner: item.partner,
      item: item.name,
      itemId: item.id,
      units: m.index < 4 ? 1 + (n % 4) : 1,
      amount: item.price * (m.index < 4 ? 1 + (n % 4) : 1),
      time:
        Date.now() -
        60000 *
          (2 +
            n * 2 +
            Math.floor(i / [62, 34, 57, 48, 23, 66][m.index]) * 1440),
      status:
        m.steps[
          i > 16 ? m.steps.length - 1 : (i + m.index) % (m.steps.length - 1)
        ],
      rate: m.rate,
    };
  });
  return {
    partners,
    items,
    orders,
    rate: m.rate,
    coupons: [],
    zones: [
      {
        id: 1,
        name: "Gariahat",
        lat: 22.517,
        lng: 88.365,
        radius: 3,
        status: "Active",
      },
    ],
    activity: [],
    version: 0,
  };
}
export function openStore(file = "data/admin.sqlite") {
  if (file.startsWith("data/")) mkdirSync("data", { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS workspace (module TEXT PRIMARY KEY, body TEXT NOT NULL)",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS admin_session (digest TEXT PRIMARY KEY,expires INTEGER NOT NULL)",
  );
  const read = db.prepare("SELECT body FROM workspace WHERE module=?");
  for (const m of modules)
    if (!read.get(m.id))
      db.prepare("INSERT OR IGNORE INTO workspace VALUES (?,?)").run(
        m.id,
        JSON.stringify(seed(m)),
      );
  db.exec(
    "CREATE TABLE IF NOT EXISTS applications(module TEXT, partner INTEGER, digest TEXT UNIQUE, front BLOB, proof BLOB, PRIMARY KEY(module,partner))",
  );
  function lookup(token) {
    check(typeof token === "string" && token.length === 48);
    const record = db
      .prepare("SELECT module,partner FROM applications WHERE digest=?")
      .get(digest(token));
    check(record, "Application not found on this dashboard.");
    const state = JSON.parse(read.get(record.module).body);
    const p = state.partners.find((x) => x.id === record.partner);
    const { current } = subscription(state, p.id);
    return {
      module: record.module,
      status: p.status,
      name: p.name,
      reason: p.reason,
      rate: p.rate ?? state.rate,
      subscription: current
        ? {
            ...current,
            name: state.plans.find((plan) => plan.id === current.plan)?.name,
          }
        : null,
    };
  }
  function document(module, id, slot) {
    const row = db
      .prepare(
        "SELECT front, proof FROM applications WHERE module=? AND partner=?",
      )
      .get(module, id);
    return slot === 0 ? row?.front : slot === 1 ? row?.proof : null;
  }
  function apply(v, files) {
    const m = modules.find((x) => x.id === v.module);
    check(m && m.id !== "rides" && files.length === 2);
    check(
      typeof v.phone === "string" && /^[6-9]\d{9}$/.test(v.phone),
      "Enter a valid mobile number.",
    );
    const token = randomBytes(24).toString("hex");
    db.exec("BEGIN IMMEDIATE");
    try {
      const state = JSON.parse(read.get(m.id).body);
      check(
        !state.partners.some(
          (p) => p.phone === v.phone && p.status !== "Rejected",
        ),
        "This number already has an application in this module.",
      );
      const p = {
        id: state.partners.length + 1,
        name: str(v.name),
        owner: str(v.owner),
        area: str(v.area),
        phone: v.phone,
        status: "Pending",
        rate: null,
        submitted: Date.now(),
        documents: [
          "Business photo",
          [
            "Food licence",
            "Pharmacy licence",
            "Food licence",
            "Business registration",
            "Trade credentials",
          ][m.index],
        ],
      };
      state.partners.push(p);
      state.activity.unshift({
        time: p.submitted,
        message: "Partner application · " + p.name,
      });
      state.version++;
      db.prepare("INSERT INTO applications VALUES(?,?,?,?,?)").run(
        m.id,
        p.id,
        digest(token),
        ...files,
      );
      db.prepare("UPDATE workspace SET body=? WHERE module=?").run(
        JSON.stringify(state),
        m.id,
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    return { token, ...lookup(token) };
  }
  // Backfill only legacy demo orders using original fixture prices.
  for (const m of modules) {
    const body = read.get(m.id).body,
      state = JSON.parse(body);
    if (state.crmEdition) continue;
    const original = seed(m);

    for (const o of state.orders) {
      if (o.itemId) continue;
      const item = original.items.find(
        (x) => x.name === o.item && x.partner === o.partner,
      );
      if (item) {
        o.itemId = item.id;
        o.units = o.amount / item.price;
      }
    }
    populate(m, state);
    prepareCRM(m, state);
    db.prepare("UPDATE workspace SET body=? WHERE module=? AND body=?").run(
      JSON.stringify(state),
      m.id,
      body,
    );
  }
  db.exec(
    "CREATE TABLE IF NOT EXISTS case_photo (module TEXT, id TEXT PRIMARY KEY, bytes BLOB)",
  );
  function proof(module, id) {
    return db
      .prepare("SELECT bytes FROM case_photo WHERE module=? AND id=?")
      .get(module, id)?.bytes;
  }
  db.exec(
    "CREATE TABLE IF NOT EXISTS chat_preview(token TEXT PRIMARY KEY,module TEXT,caseId INTEGER,channel TEXT,expires INTEGER)",
  );
  function preview(module, caseId, channel) {
    check(
      ["Vendor", "Customer"].includes(channel) &&
        modules.some((m) => m.id === module),
    );
    const s = JSON.parse(read.get(module).body);
    check(s.cases.some((c) => c.id === caseId));
    const token = randomBytes(24).toString("hex");
    db.prepare("DELETE FROM chat_preview WHERE expires<?").run(Date.now());
    db.prepare("INSERT INTO chat_preview VALUES(?,?,?,?,?)").run(
      digest(token),
      module,
      caseId,
      channel,
      Date.now() + 3600000,
    );
    return token;
  }
  function thread(token, reply) {
    check(typeof token === "string" && token.length === 48);
    const info = db
      .prepare("SELECT * FROM chat_preview WHERE token=? AND expires>?")
      .get(digest(token), Date.now());
    check(info, "This preview expired. Reopen it from Admin.");
    const { module, caseId, channel } = info;
    let s = JSON.parse(read.get(module).body);
    if (reply)
      s = save(
        {
          module,
          action: "cases",
          version: s.version,
          values: {
            op: "message",
            incoming: true,
            caseId,
            channel,
            text: reply.text,
            photo: reply.photo,
          },
        },
        true,
      )[module];
    const c = s.cases.find((x) => x.id === caseId);
    return {
      module,
      caseId,
      channel,
      subject: c.subject,
      order: c.orderId,
      status: c.status,
      events: c.events
        .filter((e) => e.channel === channel && e.text)
        .map(({ time, actor, text, photo }) => ({ time, actor, text, photo })),
    };
  }
  function snapshot() {
    return Object.fromEntries(
      modules.map((m) => [m.id, JSON.parse(read.get(m.id).body)]),
    );
  }
  function save(
    { module: id, action, values: v, version },
    previewReply = false,
  ) {
    const m = modules.find((m) => m.id === id);
    check(m);
    db.exec("BEGIN IMMEDIATE");
    try {
      const state = JSON.parse(read.get(id).body);
      check(
        version === state.version,
        "This workspace changed. Refresh before saving.",
      );
      const message =
        action === "cases"
          ? workCase(m, state, v, check, (bytes) => {
              check(
                Buffer.isBuffer(bytes) && bytes.length <= 4000000,
                "Choose a smaller photo.",
              );
              const key = randomBytes(18).toString("hex");
              db.prepare("INSERT INTO case_photo VALUES (?,?,?)").run(
                id,
                key,
                bytes,
              );
              return key;
            })
          : change(m, state, action, v);
      if (previewReply)
        state.cases.find((x) => x.id === v.caseId).events.at(-1).actor =
          v.channel + " demo";
      state.activity.unshift({
        time: Date.now(),
        message,
        actor: previewReply ? v.channel + " demo" : "Super Admin",
        action,
        orderId: action === "orders" ? v.id : undefined,
        caseId:
          action === "cases"
            ? v.op === "create"
              ? state.cases[0].id
              : v.caseId
            : undefined,
        customerId: action === "cases" ? v.customerId : undefined,
      });
      state.version++;
      db.prepare("UPDATE workspace SET body=? WHERE module=?").run(
        JSON.stringify(state),
        id,
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    return snapshot();
  }
  const revision = db.prepare(
    "SELECT json_extract(body,'$.version') AS v FROM workspace WHERE module=?",
  );
  const versions = () => modules.map((m) => revision.get(m.id).v).join(",");
  return {
    createSession(token, expires) {
      db.prepare("DELETE FROM admin_session WHERE expires<=?").run(Date.now());
      db.prepare("INSERT INTO admin_session VALUES(?,?)").run(
        digest(token),
        expires,
      );
    },
    hasSession(token) {
      return !!db
        .prepare("SELECT 1 FROM admin_session WHERE digest=? AND expires>?")
        .get(digest(token), Date.now());
    },
    endSession(token) {
      db.prepare("DELETE FROM admin_session WHERE digest=?").run(digest(token));
    },
    proof,
    preview,
    thread,
    versions,
    apply,
    lookup,
    document,
    save,
    snapshot,
    moduleState: (id) => JSON.parse(read.get(id).body),
    close: () => db.close(),
  };
}
export class InputError extends Error {}
function check(ok, msg = "Check the entered details and try again.") {
  if (!ok) throw new InputError(msg);
}
function str(x) {
  check(typeof x === "string" && x.trim().length && x.length <= 80);
  return x.trim();
}
function num(x, max = 100, min = 0) {
  check(
    ["number", "string"].includes(typeof x) &&
      String(x).trim() &&
      Number(x) >= min &&
      Number(x) <= max,
  );
  return Number(x);
}
function change(m, s, a, v) {
  if (["theme", "delivery", "ads"].includes(a))
    return configure(m, s, a, v, { check, str, num });
  const partner = (id) => s.partners.find((p) => p.id === Number(id));
  if (a === "plans" || a === "terms") {
    const plan = s.plans.find((x) => x.id === v.plan);
    check(plan && m.index < 4);
    if (a === "plans") {
      const fee = num(v.fee, 100000);
      check(
        Number.isInteger(fee * 100) ||
          Math.abs(fee * 100 - Math.round(fee * 100)) < 1e-7,
      );
      const before = plan.fee;
      plan.fee = fee;
      plan.why = str(v.why);
      return plan.name + " · ₹" + before + " → ₹" + fee + " per 30 days";
    }
    const p = partner(v.partner);
    check(p?.status === "Active", "Select an active vendor.");
    const { latest } = subscription(s, p.id);
    const start =
      latest && latest.end >= day() ? addDays(latest.end, 1) : day();
    check(start <= addDays(day(), 30), "A renewal is already scheduled.");
    const term = {
      partner: p.id,
      plan: plan.id,
      start,
      end: addDays(start, 29),
      fee: plan.fee,
      why: plan.why,
    };
    s.terms.push(term);
    return (
      p.name + " · " + plan.name + " ₹" + plan.fee + " through " + term.end
    );
  }
  if (a === "receive" || a === "loss") {
    const item = s.items.find((x) => x.id === Number(v.item));
    check(item, "Choose a listing.");
    const units = num(v.units, 1000000, 1);
    check(Number.isInteger(units), "Enter whole units.");
    s.batches ??= [];
    s.losses ??= [];
    if (a === "receive") {
      check(
        m.index < 4 &&
          item.status === "Active" &&
          partner(item.partner)?.status === "Active",
        "Select an active listing and partner.",
      );
      const code = str(v.code);
      check(
        !s.batches.some((b) => b.item === item.id && b.code === code),
        "Batch already received for this listing.",
      );
      if (v.expiry || m.id === "pharmacy")
        check(
          /^\d{4}-\d{2}-\d{2}$/.test(v.expiry) &&
            v.expiry >= day() &&
            Number.isFinite(Date.parse(v.expiry)) &&
            day(Date.parse(v.expiry)) === v.expiry,
          "Check the expiry date.",
        );
      const cost = num(v.cost, 10000000, 0.01);
      const threshold = num(v.threshold, 1000000);
      check(Number.isInteger(threshold));
      item.threshold = threshold;
      s.batches.push({
        id: s.batches.length + 1,
        item: item.id,
        code,
        units,
        remaining: units,
        cost,
        expiry: v.expiry || null,
        time: Date.now(),
      });
      return "Received " + units + " × " + item.name + " · " + code;
    }
    check(reasons[m.id].includes(v.reason));
    const batch = s.batches.find(
      (b) => b.item === item.id && b.id === Number(v.batch),
    );
    if (m.index < 4) {
      check(
        batch && batch.remaining >= units,
        "Loss exceeds remaining batch stock.",
      );
      batch.remaining -= units;
    }
    const cost = m.index < 4 ? batch.cost : num(v.cost, 10000000);
    const amount = Math.round(units * cost * 100) / 100;
    s.losses.unshift({
      item: item.id,
      partner: item.partner,
      units,
      amount,
      reason: v.reason,
      code: batch?.code,
      time: Date.now(),
    });
    return v.reason + " · " + item.name + " × " + units + " · ₹" + amount;
  }
  if (a === "leads") {
    s.lead = v.lead === "" ? "" : str(v.lead);
    return s.lead ? "Assigned to " + s.lead : "Lead removed";
  }
  if (a === "rate") {
    s.rate = num(v.rate);
    return "Default commission set to " + s.rate + "%";
  }
  if (a === "orders") {
    const o = s.orders.find((x) => x.id === v.id);
    const step = m.steps.indexOf(o?.status);
    check(
      step >= 0 &&
        step < m.steps.length - 1 &&
        (v.status === m.steps[step + 1] || v.status === "Cancelled"),
    );
    o.initialStatus ??= o.status;
    o.events ??= [];
    if (m.id === "services" && v.status === "Assigned") {
      const tech = s.staff.find(
        (x) => x.id === v.technician && x.partner === o.partner,
      );
      check(tech, "Choose a professional from this provider.");
      o.visit.tech = tech;
    }
    if (m.id === "services" && v.status === "Completed")
      o.visit.report = str(v.report);
    o.events.push({
      time: Date.now(),
      label:
        v.status + (v.status === "Assigned" ? " · " + o.visit.tech.name : ""),
      actor: "Super Admin",
    });
    o.status = v.status;
    return "#" + o.id + " · " + o.status;
  }
  check(["partners", "items", "coupons", "zones"].includes(a));
  const list = s[a],
    old = list.find((x) => x.id === v.id);
  check(!v.id || old);
  if (v.toggle) {
    check(old);
    const options =
      old.status === "Pending"
        ? ["Active", "Rejected"]
        : old.status === "Active"
          ? ["Paused"]
          : old.status === "Paused"
            ? ["Active"]
            : [];
    check(options.includes(v.toggle));
    if (a === "partners" && old.documents && old.status === "Pending") {
      if (v.toggle === "Active") {
        check(
          Array.isArray(v.reviewed) &&
            old.documents.every((_, i) => v.reviewed[i] === true),
          "Review both documents before approving.",
        );
        old.rate = v.rate === "" ? null : num(v.rate);
        old.reviewed = true;
      } else old.reason = str(v.reason);
      old.decided = Date.now();
    }
    old.status = v.toggle;
    return old.name + " · " + old.status;
  }
  const row = {
    id: old?.id ?? list.length + 1,
    name: str(v.name),
    status: old?.status ?? (a === "partners" ? "Pending" : "Active"),
  };
  if (a === "partners") {
    if (old?.documents)
      check(
        old.name === v.name && old.phone === v.phone && old.area === v.area,
      );
    row.area = str(v.area);
    row.rate = v.rate === "" ? null : num(v.rate);
    check(old || v.phone, "Enter a mobile number.");
    if (v.phone) {
      check(
        (old?.demo && old.phone === v.phone) || /^[6-9]\d{9}$/.test(v.phone),
        "Enter a valid mobile number.",
      );
      row.phone = v.phone;
    }
  }
  if (a === "items") {
    check(partner(v.partner)?.status === "Active", "Select an active partner.");
    row.partner = Number(v.partner);
    if (old && old.partner !== row.partner)
      check(
        !s.orders.some(
          (o) =>
            o.itemId === old.id || o.lines?.some((l) => l.itemId === old.id),
        ) &&
          !s.batches?.some((b) => b.item === old.id) &&
          !s.losses?.some((l) => l.item === old.id),
        "Keep historical listings with their original partner. Create a new listing instead.",
      );
    row.price = num(v.price, 10000000, 0.01);
    if (v.category !== undefined)
      row.category = v.category ? str(v.category) : m.catalog;
  }
  if (a === "zones")
    Object.assign(row, {
      lat: num(v.lat, 85, -85),
      lng: num(v.lng, 180, -180),
      radius: num(v.radius, 100, 0.1),
      fee: num(v.fee || 0, 100000),
      pin: v.pin ? str(v.pin) : "",
    });
  if (a === "zones" && row.pin)
    check(/^[1-9]\d{5}$/.test(row.pin), "Enter a six-digit PIN code.");
  if (a === "coupons") {
    row.name = row.name.toUpperCase();
    check(
      /^[A-Z0-9_-]{3,24}$/.test(row.name),
      "Use 3–24 letters, digits, hyphens or underscores.",
    );
    check(
      !list.some((x) => x.id !== row.id && x.name === row.name),
      "This code already exists.",
    );
    row.discount = num(v.discount, 100, 0.01);
    row.minimum = num(v.minimum, 1000000);
    check(
      /^\d{4}-\d{2}-\d{2}$/.test(v.end) &&
        v.end >= day() &&
        Number.isFinite(Date.parse(v.end)) &&
        day(Date.parse(v.end)) === v.end,
      "Select a valid expiry date.",
    );
    row.end = v.end;
  }
  if (old) Object.assign(old, row);
  else list.push(row);
  return (old ? "Updated " : "Added ") + row.name;
}
