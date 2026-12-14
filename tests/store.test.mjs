import test from "node:test";
import assert from "node:assert/strict";
import { openStore, InputError } from "../lib/store.mjs";
import { modules } from "../lib/modules.mjs";
test("isolated changes, revisions and lifecycle validation", () => {
  const db = openStore(":memory:");
  const before = db.snapshot();
  for (const m of modules) {
    const id = m.id;
    const save = (action, values, version = db.snapshot()[id].version) =>
      db.save({ module: id, version, action, values })[id];
    assert.throws(() => save("rate", { rate: 110 }), InputError);
    assert.equal(save("rate", { rate: 12 }).rate, 12);
    assert.throws(() => save("rate", { rate: 11 }, 0), InputError);
    const o = before[id].orders[0];
    assert.throws(
      () => save("orders", { id: o.id, status: o.status }),
      InputError,
    );
    assert.equal(
      save("orders", {
        id: o.id,
        status: m.steps[m.steps.indexOf(o.status) + 1],
      }).orders[0].rate,
      m.rate,
    );
    assert.equal(
      save("partners", {
        name: "Test",
        area: "Local",
        phone: "9876543210",
        rate: "",
      }).partners.at(-1).status,
      "Pending",
    );
    assert.equal(
      save("partners", { id: 10, toggle: "Active" }).partners.at(-1).status,
      "Active",
    );
    const coupon = {
      name: "SAVE",
      minimum: 10,
      discount: 15,
      end: "2099-01-01",
    };
    save("coupons", coupon);
    assert.throws(() => save("coupons", coupon), InputError);
    assert.throws(
      () => save("zones", { name: "Outside", lat: 91, lng: 88, radius: 1 }),
      InputError,
    );
    if (!m.index) assert.deepEqual(db.snapshot().rides, before.rides);
  }
  db.close();
});
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("application survives reopening the local file", () => {
  const folder = mkdtempSync(join(tmpdir(), "fullmart-test-"));
  const file = join(folder, "test.sqlite");
  try {
    const store = openStore(file);
    store.save({
      module: "services",
      version: 0,
      action: "partners",
      values: {
        name: "Local test",
        area: "Test area",
        rate: "0",
        phone: "9876543210",
      },
    });
    store.close();
    const next = openStore(file);
    assert.equal(next.snapshot().services.partners.at(-1).name, "Local test");
    next.close();
  } finally {
    rmSync(folder, { recursive: true });
  }
});
test("Partner applies, admin reviews documents and sets module rate, rejection allows resubmission", () => {
  const db = openStore(":memory:");
  const form = {
    module: "restaurant",
    owner: "Test",
    phone: "9888888888",
    name: "Demo",
    area: "Test",
  };
  const images = [Buffer.from("test"), Buffer.from("other")];
  const { token } = db.apply(form, images);
  assert.equal(db.lookup(token).status, "Pending");
  assert.throws(() => db.apply(form, images));
  assert.equal(db.document("pharmacy", 10, 0), undefined);
  assert.equal(
    Buffer.from(db.document("restaurant", 10, 0)).toString(),
    "test",
  );
  const approve = {
    module: "restaurant",
    version: 1,
    action: "partners",
    values: { id: 10, toggle: "Active", rate: 9 },
  };
  assert.throws(() => db.save(approve), InputError);
  db.save({
    ...approve,
    values: { ...approve.values, reviewed: [true, true] },
  });
  assert.equal(db.lookup(token).rate, 9);
  assert.equal(db.lookup(token).status, "Active");
  const next = db.apply({ ...form, module: "services" }, images);
  const reject = {
    module: "services",
    version: 1,
    action: "partners",
    values: { id: 10, toggle: "Rejected" },
  };
  assert.throws(() => db.save(reject));
  db.save({ ...reject, values: { ...reject.values, reason: "Blurry" } });
  assert.equal(db.lookup(next.token).reason, "Blurry");
  assert.equal(
    db.apply({ ...form, module: "services" }, images).status,
    "Pending",
  );
  assert.throws(() => db.lookup("invalid"));
  db.close();
});
import { covers } from "../lib/operations.mjs";
test("stock cost, rejection of excess waste, expiry, non-physical losses and zone coverage", () => {
  const db = openStore(":memory:");
  const save = (module, action, values) =>
    db.save({ module, action, values, version: db.snapshot()[module].version })[
      module
    ];
  const lot = { item: 1, code: "A", units: 4, cost: 3.5, threshold: 2 };
  save("grocery", "receive", lot);
  assert.throws(() => save("grocery", "receive", lot));
  assert.throws(() => save("pharmacy", "receive", lot));
  assert.throws(() => save("services", "receive", lot));
  const loss = {
    item: 1,
    units: 3,
    reason: "Spoilage",
    batch: db.snapshot().grocery.batches.at(-1).id,
    cost: 0,
  };
  const s = save("grocery", "loss", loss);
  assert.equal(s.batches.at(-1).remaining, 1);
  assert.equal(s.losses[0].amount, 10.5);
  assert.throws(() => save("grocery", "loss", loss));
  assert.equal(
    save("rides", "loss", { item: 1, units: 1, reason: "No-show", cost: 30 })
      .losses[0].amount,
    30,
  );
  const z = s.zones[0];
  assert(covers(z, z.lat, z.lng));
  assert(!covers(z, 0, 0));
  assert(!covers({ ...z, status: "Paused" }, z.lat, z.lng));
  db.close();
});
import { subscription, addDays } from "../lib/terms.mjs";
import { day } from "../lib/modules.mjs";
test("POS and COD prices, dates and renewals are per module and preserve history", () => {
  const db = openStore(":memory:");
  const initial = db.snapshot();
  assert.equal(subscription(initial.grocery, 1).left, 2);
  assert.equal(subscription(initial.grocery, 4).status, "Expired");
  const save = (module, action, values) =>
    db.save({ module, action, values, version: db.snapshot()[module].version })[
      module
    ];
  assert.throws(() => save("rides", "terms", { plan: "pos", partner: 1 }));
  assert.throws(() =>
    save("restaurant", "plans", { plan: "cod", fee: -1, why: "Invalid" }),
  );
  const s = save("grocery", "plans", {
    plan: "pos",
    fee: 125,
    why: "Receipts",
  });
  assert.equal(subscription(s, 2).current.fee, 99);
  assert.equal(db.snapshot().pharmacy.plans[0].fee, 99);
  const next = subscription(
    save("grocery", "terms", { partner: 1, plan: "pos" }),
    1,
  );
  assert.equal(next.latest.start, addDays(day(), 3));
  assert.equal(next.current.fee, 200);
  assert.equal(next.latest.fee, 125);
  assert.throws(() => save("grocery", "terms", { partner: 1, plan: "pos" }));
  assert.equal(
    subscription(save("grocery", "terms", { partner: 4, plan: "cod" }), 4)
      .current.start,
    day(),
  );
  db.close();
});
import { usage } from "../lib/terms.mjs";
test("linked fixtures, usage, contact and module integrity", () => {
  const db = openStore(":memory:");
  const data = db.snapshot();
  assert.ok(Object.values(data).reduce((n, s) => n + s.items.length, 0) > 400);
  for (const m of modules) {
    const s = data[m.id];
    for (const o of s.orders) {
      assert.equal(
        s.customers.find((x) => x.id === o.customerId)?.phone,
        o.phone,
      );
      assert.equal(s.items.find((x) => x.id === o.itemId)?.partner, o.partner);
      if (o.rider) assert.ok(s.riders.some((r) => r.id === o.rider));
    }
    if (m.index >= 4) continue;
    const counts = s.terms.map((t) => usage(s, m, t));
    assert.equal(
      counts.reduce((n, c) => n + c.pos, 0),
      s.orders.filter((o) => o.channel === "POS").length,
    );
    assert.equal(
      counts.reduce((n, c) => n + c.cod, 0),
      s.orders.filter((o) => o.payment === "COD" && o.status === m.steps.at(-1))
        .length,
    );
  }
  db.close();
});
