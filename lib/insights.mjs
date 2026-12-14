const empty = () => ({
  orders: 0,
  done: 0,
  cancelled: 0,
  units: 0,
  value: 0,
  fee: 0,
  prior: 0,
  priorValue: 0,
});
export function insights(scope, data, from, now = Date.now()) {
  const total = empty(),
    products = [],
    vendors = [],
    groups = [],
    buckets = new Map();
  const start = from ? from - (now - from) : 0;
  for (const m of scope) {
    const s = data[m.id],
      group = { ...empty(), m, name: m.name };
    groups.push(group);
    const byVendor = new Map(),
      byItem = new Map();
    for (const p of s.partners) {
      const row = { ...empty(), m, name: p.name, partner: p };
      vendors.push(row);
      byVendor.set(p.id, row);
    }
    for (const item of s.items) {
      const row = {
        ...empty(),
        m,
        name: item.name,
        item,
        partner: byVendor.get(item.partner)?.partner,
      };
      products.push(row);
      byItem.set(item.id, row);
    }
    for (const o of s.orders) {
      if (o.time < start || o.time > now) continue;
      const done = o.status === m.steps.at(-1);
      const id =
        o.itemId ??
        s.items.find((i) => i.partner === o.partner && i.name === o.item)?.id;
      const units = o.units ?? 1;
      if (o.lines)
        for (const line of o.lines) {
          const row = byItem.get(line.itemId);
          if (!row) continue;
          if (o.time < from) {
            if (done) {
              row.prior += line.units;
              row.priorValue += line.amount;
            }
            continue;
          }
          row.orders++;
          if (o.status === "Cancelled") row.cancelled++;
          if (done) {
            row.done++;
            row.units += line.units;
            row.value += line.amount;
            row.fee += Math.round(line.amount * o.rate) / 100;
          }
        }
      const entries = [
        total,
        group,
        byVendor.get(o.partner),
        !o.lines && byItem.get(id),
      ].filter(Boolean);
      if (o.time >= from && done) {
        const t = new Date(o.time + 19800000).toISOString();
        const k =
          now - from <= 86400000 ? t.slice(11, 13) + ":00" : t.slice(0, 10);
        buckets.set(k, (buckets.get(k) || 0) + o.amount);
      }
      for (const row of entries) {
        if (o.time < from) {
          if (done) {
            row.prior += units;
            row.priorValue += o.amount;
          }
          continue;
        }
        row.orders++;
        if (o.status === "Cancelled") row.cancelled++;
        if (done) {
          row.done++;
          row.units += units;
          row.value += o.amount;
          row.fee += Math.round(o.amount * o.rate) / 100;
        }
      }
    }
  }
  return {
    total,
    products,
    vendors,
    groups,
    buckets: [...buckets].sort(([a], [b]) => a.localeCompare(b)),
  };
}
