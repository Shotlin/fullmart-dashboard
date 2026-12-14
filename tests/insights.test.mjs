import test from "node:test";
import assert from "node:assert/strict";
import { insights } from "../lib/insights.mjs";
import { modules } from "../lib/modules.mjs";
test("sales compare equal windows by ID, ignore open and cancelled revenue and preserve historical commission", () => {
  const line = {
    status: "Delivered",
    amount: 123,
    units: 3,
    itemId: 1,
    partner: 1,
    time: 70,
    rate: 9,
  };
  const grocery = {
    items: [{ id: 1, name: "Renamed" }],
    partners: [{ id: 1, rate: 15 }],
    orders: [
      line,
      { ...line, status: "Placed" },
      { ...line, status: "Cancelled" },
      { ...line, time: 30, units: 1 },
      { ...line, time: 1 },
    ],
  };
  const r = insights([modules[0]], { grocery }, 60, 100);
  assert.equal(r.total.value, 123);
  assert.equal(r.total.orders, 3);
  assert.equal(r.total.cancelled, 1);
  assert.equal(r.vendors[0].fee, 11.07);
  assert.equal(r.products[0].prior, 1);
  assert.equal(r.products[0].units, 3);
});
