import test from "node:test";
import assert from "node:assert/strict";
import { openStore, InputError } from "../lib/store.mjs";
import { modules, day } from "../lib/modules.mjs";
import { profile, lines, orderEvents } from "../lib/crm.mjs";
import { insights } from "../lib/insights.mjs";
test("multi-line totals reconcile products and customer registrations across modules", () => {
  const db = openStore(":memory:"),
    data = db.snapshot();
  for (const m of modules.slice(0, 5)) {
    const s = data[m.id];
    const multi = s.orders.find((o) => o.lines);
    assert(multi.lines.length > 1);
    for (const o of s.orders)
      assert.equal(
        lines(o).reduce((n, l) => n + l.amount, 0),
        o.amount,
      );
    const result = insights([m], data, 0);
    assert.equal(
      result.total.value,
      result.products.reduce((n, p) => n + p.value, 0),
    );
  }
  const timeline = profile(modules, data, data.grocery.customers[0]);
  assert.equal(
    timeline.events.filter((x) => x.label === "Account registered").length,
    1,
  );
  assert(timeline.orders.some((x) => x.m.id === "services" && x.o.visit.tech));
  db.close();
});
test("item-specific photo review, decision, collection, inspection and unique refund reference", () => {
  const db = openStore(":memory:"),
    id = "ecommerce";
  let s = db.snapshot()[id];
  const act = (v) => {
    s = db.save({ module: id, action: "cases", version: s.version, values: v })[
      id
    ];
    return s.cases[0];
  };
  const o = s.orders.find((x) => x.lines && x.status === "Delivered"),
    l = o.lines[1];
  const create = {
    op: "create",
    kind: "returns",
    subject: "Broken seal",
    text: "Seal damaged",
    orderId: o.id,
    itemId: l.itemId,
    units: l.units,
    photo: Buffer.from("fixture"),
  };
  const c = act(create);
  assert.equal(c.amount, l.amount);
  assert.equal(db.proof(id, c.events[0].photo).length, 7);
  assert(!db.proof("pharmacy", c.events[0].photo));
  assert.throws(() => act(create), InputError);
  const step = (status, extra = {}) =>
    act({
      op: "transition",
      caseId: c.id,
      status,
      text: "Reviewed by support",
      ...extra,
    });
  assert.throws(() => step("Approved"), InputError);
  step("Investigating");
  assert.throws(() => step("Approved"), InputError);
  act({
    op: "review",
    caseId: c.id,
    index: 0,
    review: "Supports request",
    text: "Seal visible",
  });
  act({
    op: "message",
    caseId: c.id,
    channel: "Vendor",
    text: "Confirm pickup",
  });
  step("Approved");
  step("Pickup scheduled", { date: day(), pickup: "Test 123" });
  step("Collected");
  step("Inspected", { result: "Passed" });
  assert.equal(
    step("Refund recorded", { reference: "example" }).reference,
    "example",
  );
  assert.throws(() => step("Refund recorded", { reference: "example" }));
  assert.throws(() => act(create));
  db.close();
});
test("service worker belongs to the provider and status changes retain operator history", () => {
  const db = openStore(":memory:");
  let s = db.snapshot().services;
  const o = s.orders.find((o) => o.status === "Booked");
  const advance = (status, fields) =>
    (s = db.save({
      module: "services",
      action: "orders",
      version: s.version,
      values: { status, id: o.id, ...fields },
    }).services);
  assert.throws(() =>
    advance("Assigned", {
      technician: s.staff.find((t) => t.partner !== o.partner).id,
    }),
  );
  const tech = s.staff.find((t) => t.partner === o.partner);
  advance("Assigned", { technician: tech.id });
  advance("In progress");
  assert.throws(() => advance("Completed", {}));
  advance("Completed", { report: "Work complete" });
  const result = s.orders.find((x) => x.id === o.id);
  assert.equal(result.visit.tech.id, tech.id);
  assert.equal(orderEvents(modules[4], result).at(-1).actor, "Super Admin");
  db.close();
});
test("preview threads exclude other parties and staff notes", () => {
  const db = openStore(":memory:");
  const client = db.preview("grocery", 1, "Customer"),
    vendor = db.preview("grocery", 1, "Vendor");
  assert.throws(() => db.preview("grocery", 1, "Internal"));
  const c = db.thread(client, { text: "Test receipt" });
  assert(c.events.some((x) => x.text === "Test receipt"));
  assert(!db.thread(vendor).events.length);
  db.save({
    module: "grocery",
    action: "cases",
    version: 1,
    values: {
      op: "message",
      channel: "Internal",
      text: "Staff only",
      caseId: 1,
    },
  });
  assert(!db.thread(client).events.some((x) => x.text === "Staff only"));
  assert.throws(() => db.thread("invalid"));
  db.close();
});
