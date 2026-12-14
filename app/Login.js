import { useEffect, useState } from "react";
import { Mail, LockKeyhole, Eye, EyeOff, ArrowRight, Play } from "lucide-react";
import { demoLogin } from "../lib/demo-login.mjs";
import { modules } from "../lib/modules.mjs";
import "./login.css";

export default function Login({ children }) {
  const [active, set] = useState(null);
  const [busy, wait] = useState("");
  const [error, fail] = useState("");
  const [email, address] = useState(""),
    [password, secret] = useState(""),
    [visible, reveal] = useState(false);
  function reset() {
    set(false);
    address("");
    secret("");
    reveal(false);
    fail("");
    wait("");
  }
  useEffect(() => {
    let alive = true;
    async function check() {
      try {
        const r = await fetch("/api/session", { cache: "no-store" });
        if (!r.ok) throw Error();
        const status = await r.json();
        if (alive) set(status.active);
      } catch {
        if (alive) {
          set(false);
          fail("Unable to verify your session. Please try again.");
        }
      }
    }
    check();
    function restore(e) {
      if (e.persisted) {
        set(null);
        check();
      }
    }
    function sync(e) {
      if (e.key === "fullmart.logout") reset();
    }
    function lock() {
      reset();
    }
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", restore);
    window.addEventListener("fullmart-expired", lock);
    return () => {
      alive = false;
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("fullmart-expired", lock);
    };
  }, []);
  async function logout() {
    wait("logout");
    fail("");
    try {
      const r = await fetch("/api/session", {
        method: "DELETE",
        headers: { "x-fullmart-logout": "1" },
      });
      if (!r.ok) throw Error();
      history.replaceState(null, "", "/");
      reset();
      try {
        localStorage.setItem("fullmart.logout", crypto.randomUUID());
      } catch {}
    } catch {
      fail("Could not log out. Check your connection and try again.");
      wait("");
    }
  }
  async function login(demo) {
    if (busy) return;
    fail("");
    wait(demo ? "demo" : "login");
    const credentials = demo
      ? demoLogin
      : { email: email.trim().toLowerCase(), password };
    if (demo) {
      address(credentials.email);
      secret(credentials.password);
      reveal(false);
    }
    try {
      const [r] = await Promise.all([
        fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(credentials),
        }),
        demo
          ? new Promise((resolve) => setTimeout(resolve, 650))
          : Promise.resolve(),
      ]);
      if (r.status === 401) {
        fail("Incorrect email or password. Please try again.");
        return;
      }
      if (!r.ok || !(await r.json()).active) throw Error();
      secret("");
      reveal(false);
      set(true);
    } catch {
      fail("Unable to sign in. Please try again.");
    } finally {
      wait("");
    }
  }
  if (active === null)
    return (
      <div className="loginLoading">
        <img width="42" src="/brand.svg" alt="Loading Fullmart" />
      </div>
    );
  if (active)
    return (
      <>
        {children(logout, busy === "logout")}
        {error && (
          <div className="sessionIssue" role="alert">
            {error}
          </div>
        )}
      </>
    );
  return (
    <div className="loginPage">
      <div className="loginArt">
        <div className="loginBrand">
          <img src="/brand.svg" alt="" />
          Fullmart
        </div>
        <div className="constellation" aria-hidden="true">
          <div className="centerMark">
            <img src="/brand.svg" alt="" />
          </div>
          {modules.map((m, i) => (
            <div key={m.id} className={"orb orb" + i}>
              <img src={"/t_" + m.art + ".png"} alt="" />
            </div>
          ))}
        </div>
        <div>
          <h2>
            One workspace for
            <br />
            all your services.
          </h2>
          <p>Manage orders, vendors and storefronts across all six modules.</p>
        </div>
      </div>
      <div className="loginSide">
        <div className="loginBody">
          <div className="loginBrand">
            <img src="/brand.svg" alt="" />
            Fullmart
          </div>
          <small>ADMIN PORTAL</small>
          <h1>Welcome back</h1>
          <p>Sign in to your Fullmart dashboard.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              login(false);
            }}
          >
            <label>
              Email ID
              <div className="loginField">
                <Mail />
                <input
                  required
                  type="email"
                  autoComplete="username"
                  placeholder="name@company.com"
                  value={email}
                  onChange={(e) => address(e.target.value)}
                  disabled={!!busy}
                />
              </div>
            </label>
            <label htmlFor="loginPassword">Password</label>
            <div className="loginField passField">
              <LockKeyhole />
              <input
                required
                id="loginPassword"
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => secret(e.target.value)}
                disabled={!!busy}
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => reveal(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {error && <div role="alert">{error}</div>}
            <button className="primary" disabled={!!busy}>
              {busy === "login" ? "Signing in…" : "Sign in"} <ArrowRight />
            </button>
            <div className="loginDivider">or</div>
            <button
              type="button"
              className="demoLogin"
              disabled={!!busy}
              onClick={() => login(true)}
            >
              <Play size={16} fill="currentColor" />
              {busy === "demo" ? "Signing in…" : "Demo login"}
            </button>
            <div className="loginHint" aria-live="polite">
              {busy === "demo"
                ? "Signing in as " + demoLogin.email
                : "Automatically fills in the demo account and signs you in."}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
