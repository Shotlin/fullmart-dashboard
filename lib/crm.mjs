export const stages = {
  support: {
    Open: ["In progress", "Resolved"],
    "In progress": ["Waiting on customer", "Waiting on vendor", "Resolved"],
    "Waiting on customer": ["In progress", "Resolved"],
    "Waiting on vendor": ["In progress", "Resolved"],
    Resolved: ["In progress"],
  },
  returns: {
    Requested: ["Investigating"],
    Investigating: ["Approved", "Declined"],
    Approved: ["Pickup scheduled"],
    "Pickup scheduled": ["Collected"],
    Collected: ["Inspected"],
    Inspected: ["Refund recorded", "Declined"],
    Declined: ["Investigating"],
    "Refund recorded": [],
  },
};
export const closed = (c) =>
  ["Resolved", "Refund recorded", "Declined"].includes(c.status);
export const lines = (o) =>
  o.lines || [
    { itemId: o.itemId, name: o.item, units: o.units, amount: o.amount },
  ];
export function orderEvents(m, o) {
  const count = m.steps.indexOf(o.initialStatus || o.status);
  const steps =
    count === -1 ? [m.steps[0], "Cancelled"] : m.steps.slice(0, count + 1);
  const end = Math.min(
    o.time + (m.index === 3 ? 36 * 3600000 : 5400000),
    o.seededAt || o.time,
  );
  return [
    ...steps.map((label, i) => ({
      time: o.time + ((end - o.time) * i) / Math.max(1, steps.length - 1),
      label,
      actor: i
        ? o.visit?.tech && label !== "Cancelled"
          ? o.visit.tech.name + " · Demo history"
          : "Demo history"
        : "Customer",
    })),
    ...(o.events || []),
  ];
}
export function profile(scope, data, customer) {
  const orders = [],
    cases = [],
    events = [
      {
        time: Date.parse(customer.joined + "T10:00:00+05:30"),
        label: "Account registered",
        actor: "Customer",
        type: "Account",
      },
    ];
  for (const m of scope) {
    const s = data[m.id];
    const local = s.customers.find((p) => p.phone === customer.phone);
    if (!local) continue;
    for (const o of s.orders) {
      if (o.customerId !== local.id) continue;
      orders.push({ o, m });
      for (const ev of orderEvents(m, o))
        events.push({ ...ev, type: "Orders", m, o });
    }
    for (const c of s.cases || []) {
      if (c.customerId !== local.id) continue;
      cases.push({ m, c });
      for (const ev of c.events) events.push({ ...ev, type: "Cases", m, c });
    }
    for (const note of s.customerNotes || [])
      if (note.customerId === local.id)
        events.push({ ...note, type: "Account", m });
  }
  return {
    orders: orders.sort((a, b) => b.o.time - a.o.time),
    cases: cases.sort((a, b) => b.c.updated - a.c.updated),
    events: events.sort((a, b) => b.time - a.time),
  };
}
