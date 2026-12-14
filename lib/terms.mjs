import { day } from "./modules.mjs";
export const addDays = (date, n) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
export function subscription(s, partner, today = day()) {
  const terms = s.terms.filter((t) => t.partner === partner);
  const latest = terms.at(-1);
  const current = terms.find((t) => t.start <= today && t.end >= today);
  const left = latest
    ? (Date.parse(latest.end) - Date.parse(today)) / 86400000
    : null;
  const status = !latest
    ? "No plan"
    : !current
      ? "Expired"
      : left <= 2
        ? "Due soon"
        : "Active";
  return { current, latest, terms, left, status };
}
// Measure completed activity in the vendor's own term, using IST placement dates.
export function usage(s, m, term) {
  const result = { pos: 0, cod: 0, value: 0 };
  for (const o of s.orders) {
    if (o.partner !== term.partner || o.status !== m.steps.at(-1)) continue;
    const placed = day(o.time);
    if (placed < term.start || placed > term.end) continue;
    if (o.channel === "POS") result.pos++;
    else if (o.payment === "COD") result.cod++;
    else continue;
    result.value += o.amount;
  }
  return result;
}
