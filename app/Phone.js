import "./iphone.css";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
export function Phone({ data, standalone = false }) {
  const [rev, reload] = useState(0),
    frame = useRef();
  const payload = JSON.stringify(data);
  useEffect(() => {
    window.shopJSON = payload;
    function track(e) {
      if (
        !standalone ||
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        e.data?.action !== "click"
      )
        return;
      const id = e.data.id;
      if (id && data.rows.some((r) => r.products.some((p) => p.ad === id))) {
        const key = "ad:" + data.module + ":" + id;
        localStorage.setItem(key, 1 + Number(localStorage.getItem(key) || 0));
      }
    }
    window.addEventListener("message", track);
    return () => {
      delete window.shopJSON;
      window.removeEventListener("message", track);
    };
  }, [payload, standalone]);
  const stage = useRef(),
    phone = useRef();
  useEffect(() => {
    if (standalone) return;
    const observer = new ResizeObserver(([{ contentRect: box }]) => {
      if (box.width && box.height)
        phone.current.style.setProperty(
          "--phone-scale",
          Math.min(1, (box.width - 12) / 471, (box.height - 16) / 987),
        );
    });
    const fit = () => {
      if (window.innerWidth <= 1040) {
        stage.current.style.removeProperty("height");
        return;
      }
      const top = stage.current.getBoundingClientRect().top;
      stage.current.style.height =
        Math.max(390, Math.min(1018, window.innerHeight - top - 52)) + "px";
    };
    fit();
    observer.observe(stage.current);
    window.addEventListener("scroll", fit, { passive: true });
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  }, [standalone]);
  const screen = (
    <iframe
      ref={frame}
      key={rev}
      src={"/customer/index.html?module=" + data.module}
      title="Fullmart customer app"
      style={
        standalone
          ? {
              display: "block",
              border: 0,
              width: "100%",
              height:
                data.fee == null
                  ? "calc(100dvh - 44px)"
                  : "calc(100dvh - 86px)",
            }
          : undefined
      }
    />
  );
  const reset = (
    <button
      className="phoneReset"
      type="button"
      onClick={() => reload(rev + 1)}
    >
      <RotateCcw size={14} />
      Reset app view
    </button>
  );
  if (standalone)
    return (
      <div style={{ maxWidth: 480, margin: "auto" }}>
        {reset}
        {screen}
      </div>
    );
  return (
    <div>
      <div ref={stage} className="phoneStage">
        <div ref={phone} className="fm-phone">
          <div className="fm-phone__buttons" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="fm-phone__viewport">
            {screen}
            <div className="fm-phone__status" aria-hidden="true">
              <span>9:41</span>
              <div className="fm-phone__status-icons">
                <i className="fm-phone__signal" />
                <i className="fm-phone__wifi" />
                <i className="fm-phone__battery" />
              </div>
            </div>
            <div className="fm-phone__island" aria-hidden="true" />
            <div className="fm-phone__home-indicator" aria-hidden="true" />
          </div>
        </div>
      </div>
      {reset}
    </div>
  );
}
