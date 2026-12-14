"use client";
import { useEffect, useRef } from "react";
export default function MapView({ zones, onPick }) {
  const host = useRef(),
    map = useRef(),
    pick = useRef();
  pick.current = onPick;
  const key = JSON.stringify(zones);
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then(({ default: L }) => {
      if (cancelled) return;
      if (!map.current) {
        const view = (map.current = L.map(host.current).setView(
          [22.53, 88.36],
          11,
        ));
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 19,
        }).addTo(view);
        view.on("click", (e) => pick.current?.(e.latlng));
      }
      const view = map.current;
      view.eachLayer((layer) => {
        if (layer instanceof L.Circle) view.removeLayer(layer);
      });
      const circles = JSON.parse(key)
        .filter(
          (z) =>
            Math.abs(z.lat) <= 85 &&
            Math.abs(z.lng) <= 180 &&
            z.radius > 0 &&
            z.radius <= 100,
        )
        .map((z) =>
          L.circle([+z.lat, +z.lng], {
            radius: z.radius * 1000,
            color: z.status === "Paused" ? "#777" : "#164bb3",
            weight: 2,
          }).addTo(view),
        );
      if (circles.length)
        view.fitBounds(L.featureGroup(circles).getBounds(), {
          padding: [12, 12],
          maxZoom: 16,
          animate: false,
        });
    });
    return () => {
      cancelled = true;
    };
  }, [key]);
  useEffect(
    () => () => {
      map.current?.remove();
      map.current = null;
    },
    [],
  );
  return <div ref={host} className="map" />;
}
