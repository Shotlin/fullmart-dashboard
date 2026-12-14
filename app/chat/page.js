"use client";
import { useState, useEffect, useRef } from "react";
import { closed } from "../../lib/crm.mjs";
import { when, values } from "../CRM";
export default function Chat() {
  const [chat, set] = useState(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const latest = useRef(0);
  async function request(reply) {
    const id = ++latest.current;
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: location.hash.slice(1), reply }),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    if (id === latest.current) set(result);
  }
  useEffect(() => {
    if (busy) return;
    const load = () =>
      request().catch(() =>
        fail("Unable to refresh. Reopen the preview from Admin."),
      );
    load();
    const timer = setInterval(load, 2500);
    return () => clearInterval(timer);
  }, [busy]);
  return (
    <main style={{ maxWidth: 640, margin: "auto" }}>
      <div className="crmBody">
        <strong>Fullmart · {chat?.channel} demo chat</strong>
        {error && <p role="alert">{error}</p>}
        {chat && (
          <>
            <h2>{chat.subject}</h2>
            <small>
              Order #{chat.order} · {chat.status} · Local preview
            </small>
            <div className="conversation">
              {chat.events.map((e, i) => (
                <div
                  key={i}
                  className={
                    "bubble " + (e.actor === "Super Admin" ? "" : "mine")
                  }
                >
                  <small>
                    {e.actor === "Super Admin"
                      ? "Fullmart support"
                      : chat.channel}{" "}
                    · {when(e.time)}
                  </small>
                  <p>{e.text}</p>
                  {e.photo && (
                    <img
                      style={{ maxWidth: "100%" }}
                      src={
                        "/api/proof?module=" + chat.module + "&id=" + e.photo
                      }
                      alt="Attached photo"
                    />
                  )}
                </div>
              ))}
            </div>
            {!closed(chat) && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget;
                  wait(true);
                  fail("");
                  try {
                    await request(await values(f));
                    f.reset();
                  } catch {
                    fail("Reply failed. Check the photo and case status.");
                  } finally {
                    wait(false);
                  }
                }}
              >
                <label>
                  Reply
                  <textarea name="text" required maxLength={1000} />
                </label>
                <label>
                  Sample photo · up to 2 MB
                  <input
                    type="file"
                    name="photo"
                    accept="image/jpeg,image/png,image/webp"
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Send reply
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  );
}
