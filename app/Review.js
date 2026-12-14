import { useEffect, useState } from "react";

function Proof({ src, title, checked, onChange, pending }) {
  const [url, set] = useState("");
  useEffect(() => {
    let active = true,
      object;
    fetch(src, { headers: { "x-fullmart-review": "1" } })
      .then((res) => {
        if (!res.ok) throw Error();
        return res.blob();
      })
      .then((blob) => {
        if (active) {
          object = URL.createObjectURL(blob);
          set(object);
        }
      })
      .catch(() => {
        if (active) set("error");
      });
    return () => {
      active = false;
      if (object) URL.revokeObjectURL(object);
    };
  }, [src]);
  return (
    <div className="proof">
      <b>{title}</b>
      {url === "error" ? (
        <p>Cannot load image. Reopen this application.</p>
      ) : url ? (
        <>
          <a href={url} target="_blank" rel="noopener">
            <img src={url} alt={title} />
            Open full image
          </a>
          {pending && (
            <label>
              <input type="checkbox" checked={checked} onChange={onChange} />I
              reviewed this document
            </label>
          )}
        </>
      ) : (
        <p>Loading…</p>
      )}
    </div>
  );
}
export default function Review({ m, r, s, save, busy }) {
  const [reviewed, set] = useState([false, false]),
    [rate, change] = useState(r.rate ?? ""),
    [reason, explain] = useState("");
  const pending = r.status === "Pending";
  return (
    <>
      <div className="applicant">
        <h2>{r.name}</h2>
        <p>
          {r.owner} · {r.phone}
        </p>
        <p>
          {r.area} · {new Date(r.submitted).toLocaleDateString("en-IN")}
        </p>
      </div>
      {r.documents.map((name, i) =>
        r.sampleProof ? (
          <div key={i} className="proof">
            <b>{name} · Demo</b>
            <span>
              {r.name} · {r.area} · Sample record {m.id.toUpperCase()}-{i + 1}
            </span>
            {pending && (
              <label>
                <input
                  type="checkbox"
                  checked={reviewed[i]}
                  onChange={() =>
                    set(reviewed.map((v, j) => (i === j ? !v : v)))
                  }
                />
                I reviewed this sample
              </label>
            )}
          </div>
        ) : (
          <Proof
            key={name}
            src={"/api/documents?module=" + m.id + "&id=" + r.id + "&slot=" + i}
            title={name}
            checked={reviewed[i]}
            pending={pending}
            onChange={() => set(reviewed.map((v, j) => (i === j ? !v : v)))}
          />
        ),
      )}
      {r.reason && <p>Rejection reason · {r.reason}</p>}
      {pending && (
        <>
          <label>
            Commission (%)
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              placeholder={"Module default · " + s.rate + "%"}
              value={rate}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="primary"
            disabled={busy || !reviewed.every(Boolean)}
            onClick={() => save({ id: r.id, toggle: "Active", reviewed, rate })}
          >
            Approve at {rate === "" ? s.rate : rate}%
          </button>
          <label>
            Reason shown to applicant
            <input
              maxLength="80"
              value={reason}
              placeholder="Required to reject"
              onChange={(e) => explain(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="danger"
            disabled={busy || !reason.trim()}
            onClick={() => save({ id: r.id, toggle: "Rejected", reason })}
          >
            Reject application
          </button>
        </>
      )}
    </>
  );
}
