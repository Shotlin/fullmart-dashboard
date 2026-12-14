import { lines, stages, closed, orderEvents } from "./crm.mjs";
import { day } from "./modules.mjs";
const agents = [
  "Aditi Ghosh",
  "Kunal Dey",
  "Sohini Bose",
  "Nadia Ali",
  "Abhik Pal",
  "Ritika Sen",
  "Saif Khan",
  "Pranav Das",
];
export function prepareCRM(m, s) {
  if (s.crmEdition) return;
  const now = Date.now();
  s.cases = [];
  s.customerNotes = [];
  s.staff =
    m.id === "services"
      ? s.partners
          .filter((p) => p.status === "Active")
          .flatMap((p, i) =>
            [0, 1].map((j) => ({
              id: "PRO-" + p.id + "-" + (j + 1),
              partner: p.id,
              name:
                agents[(i + j) % 8].split(" ")[0] +
                " " +
                ["Mitra", "Das", "Saha", "Ray", "Pal", "Basu", "Kar", "Ghosh"][
                  (i * 3 + j * 2) % 8
                ],
              phone: "500013" + String(p.id * 10 + j).padStart(4, "0"),
            })),
          )
      : [];
  const active = s.partners.filter((p) => p.status === "Active");
  if (m.index < 5) {
    for (let i = 0; i < 6; i++) {
      const p = active[i % active.length];
      if (!p) continue;
      const list = s.items.filter(
        (x) => x.partner === p.id && x.status === "Active",
      );
      if (list.length < 2) continue;
      const entries = list.slice(0, 3).map((x, j) => ({
        name: x.name,
        itemId: x.id,
        units: j === 0 && m.index < 3 ? 2 : 1,
        amount: x.price * (j === 0 && m.index < 3 ? 2 : 1),
      }));
      const u = s.customers[(i * 3 + m.index) % s.customers.length];
      const id = 800000 + m.index * 100 + i;
      const time = now - (i + 2) * 3600000;
      const o = {
        id,
        customerId: u.id,
        customer: u.name,
        phone: u.phone,
        partner: p.id,
        lines: entries,
        item: entries[0].name,
        itemId: entries[0].itemId,
        units: entries.reduce((n, l) => n + l.units, 0),
        amount: entries.reduce((n, l) => n + l.amount, 0),
        status: i === 0 ? m.steps[1] : m.steps.at(-1),
        time,
        payment: "UPI",
        channel: m.index === 4 ? "Booking" : "App",
        rate: p.rate ?? s.rate,
      };
      if (m.index === 4) o.slot = "2–4 pm";
      else {
        o.rider = 1 + i;
        o.tip = 0;
      }
      s.orders.push(o);
    }
  }
  for (const o of s.orders) {
    o.seededAt = now;
    if (m.id === "services") {
      const team = s.staff.filter((t) => t.partner === o.partner);
      const tech = team[o.id % team.length];
      const u = s.customers.find((x) => x.id === o.customerId);
      const assigned = !["Booked", "Cancelled"].includes(o.status);
      const visitDate = day(o.time);
      o.visit = {
        date: visitDate,
        site: u.address,
        requestedBy: u.name,
        provider: s.partners.find((x) => x.id === o.partner)?.name,
        instructions: [
          "Call on arrival and meet at the lobby.",
          "Use the main entrance. Confirm the scope before starting.",
          "Check in with reception and call the customer.",
        ][o.id % 3],
        tech: assigned ? tech : null,
      };
      if (o.status === "Completed")
        o.visit.report =
          "Completed " +
          lines(o)
            .map((x) => x.name)
            .join(", ") +
          ". Customer acknowledged the visit.";
    }
  }
  const recent = [...s.orders].sort((a, b) => b.time - a.time);
  const examples = [
    ["Delivery update", "Can you check the delivery time for my order?"],
    ["Package query", "I need help confirming the products on my receipt."],
    ["Order follow-up", "Please check the status with the restaurant."],
    ["Invoice copy", "Can I get an itemised receipt for my purchase?"],
    [
      "Visit follow-up",
      "Who was assigned to my booking? I need a follow-up visit.",
    ],
    [
      "Fare review",
      "Please check the fare and the drop location for this trip.",
    ],
  ];
  const delivered = recent.filter(
    (o) =>
      o.status === m.steps.at(-1) &&
      o.channel !== "POS" &&
      o.time < now - 3 * 3600000,
  );
  for (const [i, o] of [
    recent[0],
    delivered[0],
    ...(m.index < 4 ? delivered.slice(1, 4) : []),
  ].entries()) {
    if (!o) continue;
    const ret = i >= 2;
    const [subject, body] = ret
      ? [
          [
            "Damaged item",
            "The packaging was damaged when I opened the order. Please check the photo.",
          ],
          ["Wrong item", "The item delivered does not match my order."],
          [
            "Missing parts",
            "The package is incomplete. Please arrange a pickup.",
          ],
        ][i - 2]
      : i === 0
        ? examples[m.index]
        : [
            "Payment query",
            "Please confirm how much was collected on this order.",
          ];
    const time = Math.min(now - 60000, orderEvents(m, o).at(-1).time + 60000);
    const c = {
      id: s.cases.length + 1,
      kind: ret ? "returns" : "support",
      orderId: o.id,
      customerId: o.customerId,
      subject,
      status: ret ? "Requested" : "Open",
      priority: ret ? "High" : "Normal",
      owner: "",
      created: time,
      updated: time,
      events: [
        {
          label: ret ? "Return requested" : "Ticket opened",
          actor: "Customer",
          time,
          channel: "Customer",
          text: body,
        },
      ],
    };
    if (ret) {
      const l = lines(o)[0];
      c.itemId = l.itemId;
      c.units = 1;
      c.amount = l.amount / l.units;
      if (i === 2) {
        const image = s.items.find((x) => x.id === l.itemId)?.image;
        c.events[0].sample = image || "/t_" + m.art + ".png";
        c.events[0].text =
          "The packaging arrived damaged. Can you help with a return?";
      }
      if (i > 2) {
        c.status = "Investigating";
        c.owner = s.lead;
        c.events.push({
          time: time + 15000,
          actor: s.lead,
          label: "Investigating",
          text: "Checking the fulfilment record with the vendor.",
          channel: "Internal",
        });
        c.updated = time + 15000;
      }
    }
    s.cases.push(c);
  }
  s.crmEdition = 1;
}
export function workCase(m, s, v, check, storePhoto) {
  const now = Date.now();
  const text = (x, max = 1000) => {
    check(
      typeof x === "string" && x.trim().length && x.length <= max,
      "Enter a valid description.",
    );
    return x.trim();
  };
  if (v.op === "note") {
    const p = s.customers.find((x) => x.id === v.customerId);
    check(p);
    s.customerNotes.unshift({
      customerId: p.id,
      time: now,
      label: "Internal customer note",
      text: text(v.text),
      actor: "Super Admin",
    });
    return "Customer note · " + p.name;
  }
  let c = s.cases.find((x) => x.id === v.caseId);
  let event = { time: now, actor: "Super Admin", channel: "Internal" };
  if (v.op === "create") {
    const o = s.orders.find((x) => x.id === v.orderId);
    check(o && ["returns", "support"].includes(v.kind));
    const ret = v.kind === "returns";
    c = {
      id: s.cases.length + 1,
      kind: v.kind,
      orderId: o.id,
      customerId: o.customerId,
      subject: text(v.subject, 100),
      status: ret ? "Requested" : "Open",
      priority: "Normal",
      owner: "",
      events: [],
      created: now,
    };
    if (ret) {
      const line = lines(o).find((l) => l.itemId === v.itemId);
      check(
        m.index < 4 && o.status === m.steps.at(-1) && line,
        "Select a delivered item.",
      );
      const prior = s.cases
        .filter(
          (x) =>
            x.kind === "returns" &&
            x.orderId === o.id &&
            x.itemId === line.itemId &&
            x.status !== "Declined",
        )
        .reduce((n, x) => n + x.units, 0);
      check(
        Number.isInteger(v.units) &&
          v.units >= 1 &&
          v.units + prior <= line.units,
        "Quantity exceeds the remaining returnable units.",
      );
      c.itemId = line.itemId;
      c.units = v.units;
      c.amount = Math.round((line.amount * 100 * v.units) / line.units) / 100;
    }
    event.label = ret ? "Return requested" : "Ticket opened";
    event.text = text(v.text);
    event.channel = "Customer";
    event.actor = "Customer via admin";
    s.cases.unshift(c);
  } else {
    check(c, "Case not found.");
    if (v.op === "message") {
      check(!closed(c), "Reopen the case before adding messages.");
      check(["Customer", "Vendor", "Internal"].includes(v.channel));
      event.channel = v.channel;
      event.text = text(v.text);
      if (v.incoming === true) {
        check(v.channel !== "Internal");
        event.actor = v.channel + " via admin";
      }
      event.label =
        v.channel === "Internal"
          ? "Internal note"
          : v.incoming
            ? "Reply recorded"
            : "Message to " + v.channel.toLowerCase();
    } else if (v.op === "assign") {
      check(!closed(c) && ["Normal", "High", "Urgent"].includes(v.priority));
      c.priority = v.priority;
      c.owner = text(v.owner, 64);
      event.label = "Assigned to " + c.owner + " · " + c.priority;
    } else if (v.op === "review") {
      const photo = c.events[v.index];
      check(
        !closed(c) &&
          photo?.photo &&
          ["Supports request", "Contradicts request", "Inconclusive"].includes(
            v.review,
          ),
      );
      photo.review = v.review;
      event.label = "Photo " + (v.index + 1) + " · " + v.review;
      event.text = text(v.text);
    } else if (v.op === "transition") {
      check(
        stages[c.kind][c.status]?.includes(v.status),
        "This step is unavailable.",
      );
      if (c.kind === "returns") {
        if (c.status === "Declined") {
          const o = s.orders.find((o) => o.id === c.orderId);
          const reserved = s.cases
            .filter(
              (x) =>
                x.kind === "returns" &&
                x.orderId === o.id &&
                x.itemId === c.itemId &&
                x.status !== "Declined",
            )
            .reduce((n, x) => n + x.units, 0);
          check(
            reserved + c.units <=
              lines(o).find((x) => x.itemId === c.itemId).units,
            "These items already have another return.",
          );
        }
        if (["Approved", "Declined", "Refund recorded"].includes(v.status))
          check(
            c.events.every((x) => !x.photo || x.review),
            "Review the attached photos before deciding.",
          );
        if (v.status === "Pickup scheduled") {
          c.pickup = text(v.pickup, 80);
          check(
            /^\d{4}-\d{2}-\d{2}$/.test(v.date) &&
              v.date >= day() &&
              Number.isFinite(Date.parse(v.date)) &&
              day(Date.parse(v.date)) === v.date,
            "Select a valid pickup date.",
          );
          c.pickupDay = v.date;
        }
        if (v.status === "Collected")
          check(
            c.pickupDay <= day(),
            "The scheduled pickup date has not arrived.",
          );
        if (v.status === "Inspected") {
          check(["Passed", "Failed"].includes(v.result));
          c.inspection = v.result;
        }
        if (v.status === "Refund recorded") {
          check(
            c.inspection === "Passed",
            "Inspection must pass before recording a refund.",
          );
          c.reference = text(v.reference, 80);
          check(
            !s.cases.some((x) => x !== c && x.reference === c.reference),
            "This refund reference is already used.",
          );
        }
      }
      event.text = text(v.text);
      event.label = c.status + " → " + v.status;
      c.status = v.status;
    } else check(false);
  }
  if (v.photo) {
    check(["create", "message"].includes(v.op));
    event.photo = storePhoto(v.photo);
  }
  c.events.push(event);
  c.updated = now;
  return (
    (c.kind === "returns" ? "Return " : "Ticket ") +
    m.name +
    " #" +
    c.id +
    " · Order #" +
    c.orderId +
    " · " +
    event.label
  );
}
