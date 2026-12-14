"use client";
import { useEffect, useState } from "react";
import { Phone } from "../Phone";
export default function Store() {
  const [data, set] = useState();
  const [km, change] = useState(3);
  useEffect(() => {
    let active = true;
    const module =
      new URLSearchParams(location.search).get("module") || "grocery";
    const refresh = () =>
      fetch(
        "/api/storefront?module=" + encodeURIComponent(module) + "&km=" + km,
      )
        .then((r) => r.json())
        .then((d) => active && set(d))
        .catch(() => active && set(null));
    refresh();
    const timer = setInterval(refresh, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [km]);
  return data ? (
    <>
      {data.fee != null && (
        <label
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "center",
            alignItems: "center",
            padding: 10,
            flexWrap: "wrap",
          }}
        >
          Delivery · {km} km
          <input
            type="range"
            min="0"
            max="30"
            step=".5"
            value={km}
            onChange={(e) => change(+e.target.value)}
          />
          ₹{data.fee}
        </label>
      )}
      <Phone data={data} standalone />
    </>
  ) : (
    <center>
      {data === null ? "Store temporarily unavailable" : "Opening Fullmart…"}
    </center>
  );
}
