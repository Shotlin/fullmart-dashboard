import catalog from "./catalog.json" with { type: "json" };
import { day, customers } from "./modules.mjs";
import { reasons } from "./operations.mjs";
const areas = [
  "Gariahat",
  "Ballygunge",
  "Kasba",
  "Salt Lake",
  "Jadavpur",
  "New Town",
  "Park Street",
  "Lake Gardens",
  "Tollygunge",
];
const given =
  "Anindita Rohan Ishita Aniket Ritu Manish Moumita Sayan Mitali Abhishek Aditi Sanjoy Pooja Shreya Nikhil Diya Tuhin Ayesha Farhan Jiya Sreya Rajat Nisha Tanmay".split(
    " ",
  );
const family = "Sen Ghosh Dutta Sarkar Bose Khan Kapoor Das Paul Roy".split(
  " ",
);
const person = (i) => given[i % 24] + " " + family[Math.floor(i / 24) % 10];
const phone = (i) => "5000" + String(i).padStart(6, "0");
const partners = [
  "Lake Market Fresh|Bengal Staples|Daily Basket|Salt Lake Organics|Gariahat Greens|Annapurna Foods",
  "Wellness Corner|Metro Chemists|Lake Pharmacy|Health Point|New Town Medical|Careline Pharmacy",
  "Bengal Table|Park Street Kitchen|The Roll Stop|Café Tramline|Spice Courtyard|Ballygunge Bites",
  "Byte Bazaar|City Electronics|Home Studio|The Cotton Room|Sport Street|Pixel Square",
  "CoolAir Care|Spark Repair|Clean Nest|Urban Salon|The Laundry Desk|Quick Fix Pro",
  "Bappa Ghosh|Harish Pal|Pritam Dey|Sahil Ali|Anup Das|Sumit Gupta",
];
const lead = [
  "Mira Roy",
  "Ishaan Dey",
  "Aditi Sen",
  "Raj Bose",
  "Jaya Singh",
  "Nitin Gupta",
];
const date = (offset) => day(Date.now() + offset * 86400000);
export function populate(m, s) {
  if (s.sampleEdition) return;
  const k = m.index,
    now = Date.now();
  let seed = 872 + k;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (n) => Math.floor(rng() * n);
  const users = Array.from({ length: 168 }, (_, i) => {
    const name = customers[i] || person(i);
    return {
      id: i + 1,
      name,
      phone: phone(i + 1),
      email:
        name.toLowerCase().replaceAll(" ", ".") + (i + 1) + "@example.test",
      area: areas[i % 9],
      address:
        10 +
        (i % 85) +
        " " +
        ["Lake Road", "Station Lane", "Market Road", "Park Lane"][i % 4] +
        ", " +
        areas[i % 9] +
        ", Kolkata",
      joined: date(-100 - i),
    };
  });
  s.customers = users;
  const demoPartners = s.partners.slice(0, 3);
  for (const name of partners[k].split("|")) {
    const p = {
      id: s.partners.length + 1,
      name,
      status: "Active",
      rate: null,
      area: areas[demoPartners.length],
    };
    s.partners.push(p);
    demoPartners.push(p);
  }
  demoPartners.forEach((p, i) => {
    p.owner ??= k === 5 ? p.name : person(175 + k * 9 + i);
    p.phone ??= phone(300 + k * 10 + i);
    p.demo = true;
    if (i === 2 && k !== 5 && p.status === "Pending") {
      p.submitted = now - 6000000 * (k + 1);
      p.documents = ["Business photo", "Business credentials"];
      p.sampleProof = true;
    }
  });
  const active = demoPartners.filter((p) => p.status === "Active");
  s.lead ??= lead[k];
  s.plans =
    k < 4
      ? [
          {
            id: "pos",
            name: "POS",
            fee: 99,
            why: "Counter billing, receipts and walk-in sales",
          },
          {
            id: "cod",
            name: "COD",
            fee: 100,
            why: "Cash collection and delivery reconciliation",
          },
          {
            id: "plus",
            name: k === 2 ? "Kitchen Plus" : "Retail Plus",
            fee: 200,
            why:
              k === 2
                ? "POS, COD, table orders and kitchen tickets"
                : "POS, COD, stock counts and sales reports",
          },
        ]
      : [];
  s.terms =
    k < 4
      ? active.slice(0, 7).map((p, i) => {
          const plan = s.plans[[2, 0, 1, 2, 1, 0, 2][i]],
            end = [2, 17, -4, 0, 8, -12, 27][i];
          return {
            partner: p.id,
            plan: plan.id,
            fee: plan.fee,
            start: date(end - 29),
            end: date(end),
            why: plan.why,
          };
        })
      : [];
  const items = [];
  for (const [i, product] of catalog[m.id].entries()) {
    const seller = active[(i * 3 + k) % active.length];
    const item = {
      ...product,
      id: s.items.length + 1,
      partner: seller.id,
      status: "Active",
      threshold: 8,
    };
    s.items.push(item);
    items.push(item);
  }
  s.riders =
    k === 4
      ? []
      : k === 5
        ? active.map((p, i) => ({
            id: p.id,
            name: p.name,
            phone: p.phone,
            area: p.area,
            vehicle: ["Auto", "Bike", "Toto", "Cab"][i % 4],
          }))
        : Array.from({ length: 12 }, (_, i) => ({
            id: i + 1,
            name: person(i + 52),
            area: areas[i % 9],
            phone: phone(201 + i),
            vehicle: i % 3 ? "Bike" : "Scooter",
          }));
  function enrich(o, u) {
    o.customer = u.name;
    o.customerId = u.id;
    o.phone = u.phone;
    const term = s.terms.find(
      (t) =>
        t.partner === o.partner &&
        day(o.time) >= t.start &&
        day(o.time) <= t.end,
    );
    o.channel =
      term && term.plan !== "cod" && rng() < 0.38 && o.status === m.steps.at(-1)
        ? "POS"
        : k === 4
          ? "Booking"
          : k === 5
            ? "Ride"
            : "App";
    o.payment =
      term && term.plan !== "pos" && o.channel === "App" && rng() < 0.45
        ? "COD"
        : ["UPI", "UPI", "Card", o.channel === "App" ? "UPI" : "Cash"][pick(4)];
    if (o.channel === "POS") o.rate = 0;
    if (k !== 4 && o.channel !== "POS") {
      o.rider = k === 5 ? o.partner : 1 + pick(12);
      o.tip =
        o.status === m.steps.at(-1) && rng() < 0.31
          ? [10, 20, 25, 30, 50, 75][pick(6)]
          : 0;
    }
    if (k === 5) {
      o.pickup = u.area;
      o.drop = areas[(u.id + pick(8)) % 9];
      o.km = +(1.5 + rng() * 14).toFixed(1);
    }
    if (k === 4)
      o.slot = ["9–11 am", "11 am–1 pm", "2–4 pm", "4–6 pm"][pick(4)];
  }
  for (const [i, o] of s.orders.entries()) {
    if (i > 16 && s.version === 0) {
      o.time = now - 86400000 * pick(60) - pick(86400000);
      enrich(o, users[pick(users.length)]);
    } else enrich(o, users.find((x) => x.name === o.customer) || users[0]);
  }
  let serial = 0;
  for (let d = 0; d < 61; d++) {
    const n = Math.round(
      (17 + Math.sin(d * 0.86 + k) * 5 + pick(10)) * (1 - d * 0.007),
    );
    for (let i = 0; i < n; i++) {
      const item = items[Math.floor(rng() ** 1.8 * items.length)];
      const units = k < 3 ? 1 + pick(3) : 1;
      const time =
        now - 86400000 * d - (d ? pick(86400000) : 600000 + pick(3600000 * 8));
      const o = {
        id: 200000 + k * 10000 + serial++,
        time,
        item: item.name,
        itemId: item.id,
        partner: item.partner,
        units,
        amount: units * item.price,
        rate: m.rate,
        status: rng() < 0.065 ? "Cancelled" : m.steps.at(-1),
      };
      enrich(o, users[pick(users.length)]);
      s.orders.push(o);
    }
  }
  s.batches ??= [];
  s.losses ??= [];
  if (k < 4)
    for (const [i, item] of items.entries()) {
      const cost = Math.max(1, Math.round(item.price * 0.64)),
        units = 10 + pick(90),
        remaining = i % 13 ? units : 5;
      const b = {
        id: s.batches.length + 1,
        code: "FM-" + (k + 1) + "-" + (1000 + i),
        item: item.id,
        units,
        remaining,
        cost,
        time: now - 86400000 * 21,
        expiry: k === 3 ? null : date(i % 12 ? 10 + pick(130) : 3),
      };
      s.batches.push(b);
      if (i % 9 === 0) {
        b.remaining -= 2;
        s.losses.push({
          item: item.id,
          partner: item.partner,
          units: 2,
          amount: cost * 2,
          code: b.code,
          reason: reasons[m.id][pick(reasons[m.id].length)],
          time: now - i * 600000,
        });
      }
    }
  else
    for (const [i, item] of items.slice(0, 6).entries())
      s.losses.push({
        item: item.id,
        partner: item.partner,
        units: 1,
        amount: 50 + pick(100),
        reason: reasons[m.id][i % reasons[m.id].length],
        time: now - i * 3600000,
      });
  for (const [i, code] of ["WELCOME", "SAVE", "WEEKEND"].entries())
    s.coupons.push({
      id: s.coupons.length + 1,
      name: code + [10, 15, 20][i],
      discount: 10 + i * 5,
      minimum: [199, 499, 699][i],
      status: "Active",
      end: date([30, 2, -1][i]),
    });
  for (const [name, lat, lng, pin] of [
    ["Salt Lake", 22.586, 88.414, "700064"],
    ["New Town", 22.58, 88.46, "700156"],
    ["Jadavpur", 22.498, 88.37, "700032"],
  ])
    s.zones.push({
      id: s.zones.length + 1,
      name,
      lat,
      lng,
      pin,
      fee: 29,
      radius: 2.2,
      status: "Active",
    });
  s.activity.push({
    time: now,
    message: "Demo catalogue loaded · " + items.length + " listings",
  });
  s.sampleEdition = 1;
}
