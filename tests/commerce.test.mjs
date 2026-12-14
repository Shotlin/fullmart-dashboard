import test from "node:test";
import assert from "node:assert/strict";
import { openStore, InputError } from "../lib/store.mjs";
import { day, modules } from "../lib/modules.mjs";
import { live, shop, standard, quote } from "../lib/commerce.mjs";
import { addDays } from "../lib/terms.mjs";
const m = modules[0];
test("Module campaigns use published rows, IST dates and available vendors", () => {
  const db = openStore(":memory:");
  const state = () => db.snapshot().grocery;
  function save(action, values) {
    return db.save({ module: m.id, action, values, version: state().version });
  }
  const theme = live(m, state()),
    draft = { ...theme, title: "Draft", rows: [...theme.rows].reverse() };
  save("theme", { ...draft, op: "draft" });
  assert.equal(shop(m, state()).title, theme.title);
  const a = {
    name: "Launch",
    item: 1,
    row: "row0",
    slot: 1,
    start: day(),
    end: addDays(day(), 2),
  };
  save("ads", a);
  assert.throws(() => save("ads", { ...a, item: 2 }), InputError);
  assert.throws(() => save("ads", { ...a, slot: 2 }), InputError);
  assert.throws(
    () =>
      save("theme", { ...draft, rows: draft.rows.slice(0, 1), op: "publish" }),
    InputError,
  );
  save("theme", { ...draft, op: "publish" });
  const view = shop(m, state());
  assert.equal(view.rows[2].products[0].ad, 1);
  assert.equal(
    view.rows.flatMap((r) => r.products).filter((p) => p.id === 1).length,
    1,
  );
  assert.equal(db.snapshot().pharmacy.ads, undefined);
  assert.doesNotMatch(
    JSON.stringify(view),
    /phone|rider|platform|customers|orders|activity|cases/,
  );
  const visible = (s, t) =>
    shop(m, s, undefined, 3, t).rows.some((r) => r.products.some((p) => p.ad));
  assert.equal(visible(state(), a.end), true);
  assert.equal(visible(state(), addDays(a.end, 1)), false);
  const s = state();
  s.partners[0].status = "Pending";
  assert.equal(visible(s), false);
  save("ads", { id: 1, op: "pause" });
  assert.equal(visible(state()), false);
  save("ads", { id: 1, ...a });
  assert.equal(visible(state()), true);
});
test("Distance charge, rider rounding and invalid splits", () => {
  assert.deepEqual(quote(standard, 9), { fee: 40, rider: 30, platform: 10 });
  const rule = { ...standard, mode: "distance", split: "percent", share: 75 };
  assert.deepEqual(quote(rule, 1), { fee: 40, rider: 30, platform: 10 });
  assert.deepEqual(quote(rule, 3.5), { fee: 52, rider: 39, platform: 13 });
  assert.deepEqual(quote({ ...rule, base: 40.01 }, 2), {
    fee: 40.01,
    rider: 30.01,
    platform: 10,
  });
  const db = openStore(":memory:");
  for (const values of [
    { ...rule, share: 101 },
    { ...standard, share: 41 },
    { ...standard, base: -1 },
    { ...rule, extra: 1.333 },
  ])
    assert.throws(
      () =>
        db.save({
          module: m.id,
          action: "delivery",
          values,
          version: db.snapshot().grocery.version,
        }),
      InputError,
    );
});
test("Published home designs remain scoped across all six modules", () => {
  const db = openStore(":memory:");
  try {
    for (const m of modules) {
      const s = db.moduleState(m.id);
      const t = live(m, s);
      const values = {
        ...t,
        op: "publish",
        order: ["row0", "categories", "row1", "banner", "row2"],
        roundIcons: true,
        categoryGrid: true,
        rows: t.rows.map((r, i) =>
          i
            ? r
            : {
                ...r,
                background: "#fecaca",
                compact: true,
                heading: 23,
                items: [1],
                sponsor: 2,
              },
        ),
      };
      db.save({ module: m.id, action: "theme", version: s.version, values });
      const published = shop(m, db.moduleState(m.id));
      assert.equal(published.module, m.id);
      assert.equal(published.rows[0].background, "#fecaca");
      assert.equal(published.rows[0].products[0].ad, -1);
      assert.equal(published.rows[0].products[1].id, 1);
      assert.equal(published.categoryGrid, true);
      assert.deepEqual(published.order, values.order);
      assert.throws(
        () =>
          db.save({
            module: m.id,
            action: "theme",
            version: s.version + 1,
            values: { ...values, order: ["row0", "row0"] },
          }),
        InputError,
      );
    }
  } finally {
    db.close();
  }
});
