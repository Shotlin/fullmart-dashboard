export const reasons = {
  grocery: ["Spoilage", "Expiry", "Damage", "Stock variance"],
  pharmacy: ["Expiry", "Damage", "Recall", "Stock variance"],
  restaurant: [
    "Over-preparation",
    "Spoilage",
    "Returned food",
    "Cancelled meal",
  ],
  ecommerce: ["Damaged return", "Transit damage", "Defect", "Stock variance"],
  services: [
    "No-show",
    "Provider unavailable",
    "Customer cancellation",
    "Rework",
  ],
  rides: [
    "Driver cancellation",
    "Passenger cancellation",
    "No-show",
    "No driver",
  ],
};
export function covers(z, lat, lng) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat - z.lat) * rad) / 2) ** 2 +
    Math.cos(lat * rad) *
      Math.cos(z.lat * rad) *
      Math.sin(((lng - z.lng) * rad) / 2) ** 2;
  return (
    z.status === "Active" &&
    12742 * Math.asin(Math.min(1, Math.sqrt(a))) <= z.radius
  );
}
