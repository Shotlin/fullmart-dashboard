import { day } from "./modules.mjs";
export const navigation = {
  grocery: ["All", "Fresh", "Grocery", "Meat & fish", "Snacks", "Home care"],
  ecommerce: [
    "Mobiles",
    "Electronics",
    "Fashion",
    "Footwear",
    "Toys",
    "Home",
    "Beauty",
    "Sports",
    "Books",
  ],
  restaurant: [
    "All",
    "Biryani",
    "Pizza",
    "Burger",
    "Chinese",
    "Rolls",
    "South Indian",
    "Desserts",
    "Ice cream",
  ],
  services: [
    "All",
    "Cleaning",
    "AC",
    "Electrician",
    "Plumber",
    "Painting",
    "Salon",
    "Laundry",
    "Internet",
  ],
};
export const standard = {
  mode: "fixed",
  base: 40,
  included: 2,
  extra: 8,
  split: "fixed",
  share: 30,
};
export function quote(r, km) {
  const extra =
    r.mode === "distance" ? Math.max(0, km - r.included) * r.extra : 0;
  const cents = Math.round((Number(r.base) + extra) * 100);
  const pay = Math.min(
    cents,
    Math.round(r.split === "percent" ? (cents * r.share) / 100 : r.share * 100),
  );
  return { fee: cents / 100, rider: pay / 100, platform: (cents - pay) / 100 };
}
export function live(m, s) {
  return (
    s.theme ?? {
      title: "Fullmart " + m.name,
      banner: true,
      cta: "View offer",
      heroId: products(m, s)[0]?.id || 0,
      categories: [...new Set(products(m, s).map((p) => p.category))].slice(
        0,
        6,
      ),
      subtitle: [
        "Daily essentials, delivered",
        "Care for the whole family",
        "Discover local favourites",
        "Find your next upgrade",
        "Book a local expert",
        "Choose your ride",
      ][m.index],
      color: ["#096747", "#067975", "#a93312", "#393184", "#aa4716", "#191923"][
        m.index
      ],
      rows: ["Featured", "Popular near you", "More to explore"].map(
        (title, i) => ({ id: "row" + i, title, grid: i === 2, category: "" }),
      ),
    }
  );
}
export function products(m, s) {
  return s.items
    .flatMap((p) => {
      const vendor = s.partners.find(
        (v) => v.id === p.partner && v.status === "Active",
      );
      if (!vendor || p.status !== "Active") return [];
      return [
        {
          id: p.id,
          name: p.name,
          price: p.price,
          category: p.category || "Other",
          vendor: vendor.name,
          image: p.image?.startsWith("/catalog/")
            ? p.image
            : "/t_" + m.art + ".png",
        },
      ];
    })
    .sort(
      (a, b) =>
        Number(b.image.includes("/catalog/")) -
        Number(a.image.includes("/catalog/")),
    );
}
export function phase(a, list, today = day()) {
  if (a.end < today) return "Ended";
  if (a.paused) return "Paused";
  if (!list.some((p) => p.id === a.item)) return "Unavailable";
  return a.start > today ? "Scheduled" : "Live";
}
export function blockOrder(t) {
  const ids = ["banner", "categories", ...t.rows.map((r) => r.id)];
  return [...new Set([...(t.order || []), ...ids])].filter((id) =>
    ids.includes(id),
  );
}
export function shop(m, s, theme = live(m, s), km = 3, today = day()) {
  const list = products(m, s),
    ads = (s.ads ?? []).filter((a) => phase(a, list, today) === "Live");
  const byId = (id) => list.find((p) => p.id === id);
  const groups = (theme.categories || [])
    .map((title) => ({
      title,
      products: list.filter((p) => p.category === title),
    }))
    .filter((g) => g.products.length);
  const pinned = theme.rows.flatMap((r) =>
    [...(r.items || []), r.sponsor].filter(Boolean),
  );
  const used = new Set([...ads.map((a) => a.item), ...pinned]);
  const rows = theme.rows.map((r, index) => {
    const matches = list.filter(
      (p) => !used.has(p.id) && (!r.category || p.category === r.category),
    );
    const pins = ads
      .filter((a) => a.row === r.id)
      .sort((a, b) => a.slot - b.slot);
    const selected = (r.items || [])
      .map(byId)
      .filter((p) => p && !ads.some((a) => a.item === p.id));
    const items = selected.length ? selected : matches;
    if (!items.length && r.category)
      items.push(
        ...list
          .filter(
            (p) =>
              p.category === r.category && !ads.some((a) => a.item === p.id),
          )
          .slice(0, 8),
      );
    const sponsor = byId(r.sponsor);
    if (
      sponsor &&
      !ads.some(
        (a) => a.item === sponsor.id || (a.row === r.id && a.slot === 1),
      )
    ) {
      items.unshift({ ...sponsor, ad: -(index + 1) });
    }
    for (const a of pins)
      items.splice(a.slot - 1, 0, {
        ...list.find((p) => p.id === a.item),
        ad: a.id,
      });
    items.slice(0, 8).forEach((p) => used.add(p.id));
    return { title: r.title, products: items.slice(0, 8) };
  });
  return {
    navigation: theme.navigation ?? navigation[m.id],
    title: theme.title,
    subtitle: theme.subtitle,
    color: theme.color,
    cta: theme.cta,
    banner: theme.banner,
    original: theme.original,
    image: theme.image,
    groups,
    hero: byId(theme.heroId),
    module: m.id,
    name: m.name,
    km,
    fee: m.index < 4 ? quote(s.delivery ?? standard, km).fee : null,
    artOnly: theme.artOnly,
    categoryGrid: theme.categoryGrid,
    roundIcons: theme.roundIcons,
    order: blockOrder(theme),
    rows: rows.map((row, i) => {
      const r = theme.rows[i];
      return {
        ...row,
        id: r.id,
        grid: r.grid,
        background: r.background,
        compact: r.compact,
        heading: r.heading,
      };
    }),
  };
}
export function configure(m, s, action, v, { check, num, str }) {
  if (action === "delivery") {
    check(
      m.index < 4 &&
        ["fixed", "distance"].includes(v.mode) &&
        ["fixed", "percent"].includes(v.split),
    );
    const amount = (n, max = 10000) => {
      const x = num(n, max);
      check(
        Math.abs(x * 100 - Math.round(x * 100)) < 1e-7,
        "Use up to two decimal places.",
      );
      return x;
    };
    const base = amount(v.base),
      share = amount(v.share, v.split === "fixed" ? 10000 : 100);
    check(
      v.split !== "fixed" || share <= base,
      "Fixed rider pay must fit within the base charge.",
    );
    s.delivery = {
      mode: v.mode,
      base,
      extra: amount(v.extra),
      included: amount(v.included, 1000),
      split: v.split,
      share,
    };
    return (
      "Delivery · ₹" +
      base +
      (v.mode === "distance"
        ? " + ₹" + v.extra + "/km after " + v.included + " km"
        : " fixed") +
      " · Rider " +
      (v.split === "fixed" ? "₹" + share : share + "%")
    );
  }
  const list = products(m, s);
  if (action === "theme") {
    check(
      ["publish", "draft"].includes(v.op) &&
        /^#[\da-f]{6}$/i.test(v.color) &&
        Array.isArray(v.rows) &&
        v.rows.length > 0 &&
        v.rows.length <= 10,
    );
    const valid = (id) => list.some((p) => p.id === id);
    const unique = (values) =>
      Array.isArray(values) && new Set(values).size === values.length;
    const nav = v.navigation ?? navigation[m.id] ?? [];
    check(
      unique(nav) && nav.every((n) => navigation[m.id]?.includes(n)),
      "Select valid navigation categories.",
    );
    const categories = v.categories ?? [];
    check(
      unique(categories) &&
        categories.length <= 30 &&
        categories.every((c) => list.some((p) => p.category === c)),
      "Check your category selection.",
    );
    check(!v.heroId || valid(v.heroId), "Select an active banner product.");
    check(
      !v.image ||
        (typeof v.image === "string" &&
          v.image.length <= 650000 &&
          /^[a-zA-Z0-9+/]+=*$/.test(v.image)),
      "Choose a smaller banner.",
    );
    const reserved = new Set();
    const rows = v.rows.map((r) => {
      const items = r.items ?? [];
      check(
        unique(items) && items.length <= 8,
        "Choose up to eight products per section.",
      );
      for (const id of [...items, ...(r.sponsor ? [r.sponsor] : [])]) {
        check(
          valid(id) && !reserved.has(id),
          "Choose each featured or sponsored listing only once.",
        );
        reserved.add(id);
      }
      if (v.op === "publish") {
        const campaigns = (s.ads || []).filter(
          (a) => !a.paused && a.end >= day(),
        );
        check(
          !campaigns.some(
            (a) =>
              reserved.has(a.item) ||
              (r.sponsor && a.row === r.id && a.slot === 1),
          ),
          "This listing or first position is reserved by a campaign. Pause it or choose another.",
        );
        check(
          items.length +
            (r.sponsor ? 1 : 0) +
            new Set(campaigns.filter((a) => a.row === r.id).map((a) => a.slot))
              .size <=
            8,
          "Leave space for sponsored products. Each section fits eight listings.",
        );
      }
      check(
        /^[\w-]{1,48}$/.test(r.id) &&
          (!r.category || list.some((p) => p.category === r.category)),
      );
      check(
        !["banner", "categories"].includes(r.id) &&
          (!r.background || /^#[a-f0-9]{6}$/i.test(r.background)),
      );
      return {
        background: r.background || "#ffffff",
        compact: !!r.compact,
        heading: num(r.heading ?? 18, 28, 14),
        id: str(r.id),
        items,
        sponsor: r.sponsor || 0,
        title: str(r.title),
        grid: !!r.grid,
        category: r.category || "",
      };
    });
    check(new Set(rows.map((r) => r.id)).size === rows.length);
    check(
      !v.order ||
        (unique(v.order) &&
          v.order.length === rows.length + 2 &&
          blockOrder(v).join("|") === v.order.join("|")),
      "Check section order.",
    );
    const theme = {
      artOnly: !!v.artOnly,
      categoryGrid: !!v.categoryGrid,
      roundIcons: !!v.roundIcons,
      order: blockOrder(v),
      navigation: nav,
      title: str(v.title),
      banner: v.banner !== false,
      image: v.image || "",
      cta: str(v.cta || "View offer"),
      heroId: v.heroId || 0,
      categories,
      original: !!v.original,
      subtitle: str(v.subtitle),
      color: v.color,
      rows,
    };
    if (v.op === "publish") {
      check(
        !(s.ads || []).some(
          (a) =>
            !a.paused && a.end >= day() && !rows.some((r) => r.id === a.row),
        ),
        "Pause or move campaigns before removing their section.",
      );
      s.previous = live(m, s);
      s.theme = theme;
      delete s.draft;
      return "Published storefront · " + theme.title;
    }
    s.draft = theme;
    return "Saved theme draft · " + theme.title;
  }
  const ads = (s.ads ??= []);
  const old = ads.find((a) => a.id === v.id);
  check(!v.id || old);
  if (v.op === "pause") {
    check(old);
    old.paused = true;
    return "Paused · " + old.name;
  }
  const p = list.find((p) => p.id === Number(v.item)),
    row = live(m, s).rows.find((r) => r.id === v.row);
  check(p && row, "Choose an active listing and a published section.");
  const slot = num(v.slot, 3, 1);
  check(Number.isInteger(slot));
  check(
    !live(m, s).rows.some(
      (r) => r.sponsor === p.id || r.items?.includes(p.id),
    ) && !(row.sponsor && slot === 1),
    "This position or listing is already in the published theme.",
  );
  const slots = new Set(
    ads
      .filter(
        (a) => a !== old && !a.paused && a.end >= day() && a.row === row.id,
      )
      .map((a) => a.slot),
  );
  slots.add(slot);
  check(
    (row.items?.length || 0) + (row.sponsor ? 1 : 0) + slots.size <= 8,
    "Make room in this section before scheduling another ad.",
  );
  for (const d of [v.start, v.end])
    check(
      /^\d{4}-\d\d-\d\d$/.test(d) &&
        Number.isFinite(Date.parse(d)) &&
        new Date(d).toISOString().startsWith(d),
      "Choose valid campaign dates.",
    );
  check(v.start <= v.end && v.end >= day(), "Check the campaign date range.");
  check(
    !ads.some(
      (a) =>
        a !== old &&
        !a.paused &&
        a.start <= v.end &&
        a.end >= v.start &&
        (a.item === p.id || (a.row === row.id && a.slot === slot)),
    ),
    "These dates overlap another promotion for this product or position.",
  );
  const ad = {
    id: old?.id ?? ads.length + 1,
    name: str(v.name),
    item: p.id,
    row: row.id,
    slot,
    start: v.start,
    end: v.end,
    paused: false,
  };
  if (old) Object.assign(old, ad);
  else ads.unshift(ad);
  return ad.name + " · " + p.name + " → " + row.title + " #" + slot;
}
