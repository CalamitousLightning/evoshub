import { useEffect, useRef, useState } from "react";
import { userApi, errorText } from "../lib/userApi";
import { asset } from "../lib/basePath";

const FEE = 50, WAS = 100;
const PERKS = [
  ["Your own store link", "Share one link where customers buy from you."],
  ["Set your own prices", "Add your markup on every bundle and keep the profit."],
  ["Base-price data", "Buy data for customers from your wallet at agent prices."],
  ["Withdraw your earnings", "Send your profit to your MoMo."],
];
const STEPS = [
  ["Pay GH₵" + FEE, "One-time fee through Paystack."],
  ["We upgrade your account", "About 30 minutes after you pay, automatically."],
  ["Set prices and share your link", "Customers buy from your store, you keep the markup."],
];
const NETS = [
  ["MTN", "images/mtn.png", "#FFCC00"],
  ["Telecel", "images/telecel.png", "#FF5A5A"],
  ["AirtelTigo", "images/airteltigo.png", "#4D9AFF"],
];

function NetLogo({ name, src, color }) {
  const [bad, setBad] = useState(false);
  return (
    <span style={{ ...s.netChip, borderColor: color }}>
      <span style={s.netLogo}>
        {!bad
          ? <img src={asset(src)} alt="" onError={() => setBad(true)} style={{ width: "100%", height: "100%", objectFit: "contain", padding: 3, boxSizing: "border-box" }} />
          : <b style={{ color: "#1a2230", fontSize: 11 }}>{name.slice(0, 2)}</b>}
      </span>
      <span style={s.netName}>{name}</span>
    </span>
  );
}

const mmss = (iso, now) => {
  const ms = Math.max(0, new Date(iso).getTime() - now);
  return `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;
};

export default function BecomeAgent({ user, setUser, setPage }) {
  const [state, setState] = useState("loading");   // loading | none | pending | paid | activated | failed | expired
  const [info, setInfo] = useState(null);          // status payload
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const upgraded = useRef(false);

  useEffect(() => { if (!user) setPage("login"); }, [user, setPage]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const params = new URLSearchParams(window.location.search);
  const reference = params.get("reference") || undefined;

  const check = async () => {
    const q = `/agent-fee/status?user_id=${user.id}` + (reference ? `&reference=${encodeURIComponent(reference)}` : "");
    const r = await userApi(user, q);
    if (r.needsLogin) { setError("Please sign out and sign in again to continue."); setState("none"); return; }
    if (!r.ok) { setError(errorText(r, "Could not check your payment.")); return; }
    setInfo(r.data);
    setState(r.data.state || "none");
    if (r.data.is_agent && r.data.agent_token && !upgraded.current) {
      upgraded.current = true;
      // The saved login predates the upgrade: refresh it so the Agent Hub opens without signing in again.
      const nu = { ...user, role: "agent", agent_status: "approved", agent_token: r.data.agent_token };
      try {
        localStorage.setItem("user", JSON.stringify(nu));
        localStorage.setItem("agentToken", nu.agent_token);
        sessionStorage.setItem("agentToken", nu.agent_token);
      } catch { /* storage blocked */ }
      setUser(nu);
    }
  };

  useEffect(() => { if (user?.id) check(); /* eslint-disable-next-line */ }, [user?.id]);
  // While a payment is waiting, look again every 30 seconds (the server activates it by itself).
  useEffect(() => {
    if (state !== "paid" && state !== "pending") return;
    const t = setInterval(check, 30000);
    return () => clearInterval(t);
    // eslint-disable-next-line
  }, [state]);

  const pay = async () => {
    setBusy(true); setError("");
    const r = await userApi(user, "/agent-fee/initiate", { method: "POST", body: { user_id: user.id } });
    setBusy(false);
    if (r.needsLogin) { setError("Please sign out and sign in again to continue."); return; }
    if (!r.ok) { setError(errorText(r)); return; }
    if (r.data.status === "created" && r.data.payment_url) { window.location.href = r.data.payment_url; return; }
    if (r.data.status === "already_agent" || r.data.status === "waiting") { check(); return; }
    setError("Could not start the payment. Please try again.");
  };

  if (!user) return null;

  return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.head}>
          <h1 style={s.title}>Become an agent</h1>
          <p style={s.lead}>Sell data bundles to your own customers and keep the profit.</p>
        </div>

        {state === "loading" && <p style={s.muted}>Checking your account...</p>}

        {state === "activated" && (
          <>
            <div style={s.okBox}>You are an agent. Your Agent Hub is ready.</div>
            <button style={s.primary} onClick={() => setPage("agent-dashboard")}>Open Agent Hub</button>
          </>
        )}

        {state === "paid" && (
          <>
            <div style={s.okBox}>
              Payment received.<br />
              We confirm it with Paystack about 30 minutes after you pay, then your account becomes an agent account automatically.
            </div>
            {info?.activate_after && (
              <div style={s.timer}>
                <div style={s.timerLabel}>Activating in about</div>
                <div style={s.timerNum}>{mmss(info.activate_after, now)}</div>
              </div>
            )}
            <p style={s.muted}>You can close this page. It will be done on its own.</p>
          </>
        )}

        {state === "pending" && (
          <>
            <div style={s.warnBox}>Waiting for your payment to show up on Paystack...</div>
            <button style={s.primary} disabled={busy} onClick={check}>I have paid, check again</button>
            <button style={s.ghost} disabled={busy} onClick={pay}>Start a new payment</button>
          </>
        )}

        {(state === "none" || state === "failed" || state === "expired") && (
          <>
            {state === "failed" && <div style={s.errBox}>The last payment could not be confirmed. If money left your account, contact support with your payment reference.</div>}

            <div style={s.priceCard}>
              <div style={s.priceTag}>Half price</div>
              <div style={s.priceRow}>
                <span style={s.now}>GH₵{FEE}</span>
                <span style={s.was}>GH₵{WAS}</span>
              </div>
              <div style={s.once}>One-time fee. No monthly charges.</div>
            </div>

            <div style={s.sellRow}>
              <span style={s.sellLbl}>Sell</span>
              <div style={s.nets}>{NETS.map(([n, src, c]) => <NetLogo key={n} name={n} src={src} color={c} />)}</div>
            </div>

            <h2 style={s.h2}>How it works</h2>
            <div style={s.steps}>
              {STEPS.map(([t, d], i) => (
                <div key={t} style={s.step}>
                  <span style={s.stepNum}>{i + 1}</span>
                  <div><div style={s.perkT}>{t}</div><div style={s.perkD}>{d}</div></div>
                </div>
              ))}
            </div>

            <h2 style={s.h2}>What you get</h2>
            <div style={s.perks}>
              {PERKS.map(([t, d]) => (
                <div key={t} style={s.perk}>
                  <span style={s.tick}>✓</span>
                  <div><div style={s.perkT}>{t}</div><div style={s.perkD}>{d}</div></div>
                </div>
              ))}
            </div>

            <button style={{ ...s.primary, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={pay}>
              {busy ? "Opening Paystack..." : `Pay GH₵${FEE} with Paystack`}
            </button>
            <p style={s.fine}>After you pay, we confirm the payment about 30 minutes later and upgrade your account automatically.</p>
          </>
        )}

        {error && <div style={s.errBox}>{error}</div>}
      </div>
    </div>
  );
}

const s = {
  page: { minHeight: "60vh", display: "flex", justifyContent: "center", padding: "18px 16px 70px", fontFamily: "ui-sans-serif, system-ui, Arial" },
  card: { width: "100%", maxWidth: 440, color: "#e5e7eb", alignSelf: "flex-start" },
  head: { marginBottom: 16 },
  title: { fontSize: 28, fontWeight: 800, margin: "0 0 6px", color: "#f4f6f9", letterSpacing: "-0.3px" },
  lead: { fontSize: 14.5, color: "#b3bece", margin: 0, lineHeight: 1.5 },
  muted: { color: "#8b98ab", fontSize: 13 },
  h2: { fontSize: 16, fontWeight: 800, color: "#f4f6f9", margin: "22px 0 10px" },

  priceCard: { position: "relative", padding: "20px 18px 16px", borderRadius: 22, background: "linear-gradient(135deg,#ffcf5a,#ffb020)", color: "#2a1c00", marginBottom: 14 },
  priceTag: { position: "absolute", top: 14, right: 14, fontSize: 11, fontWeight: 800, background: "#2a1c00", color: "#ffcf5a", padding: "3px 10px", borderRadius: 50 },
  priceRow: { display: "flex", alignItems: "baseline", gap: 12 },
  now: { fontSize: 46, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums" },
  was: { fontSize: 20, fontWeight: 700, textDecoration: "line-through", opacity: 0.6 },
  once: { fontSize: 13, fontWeight: 700, marginTop: 8, opacity: 0.85 },

  sellRow: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" },
  sellLbl: { fontSize: 13, fontWeight: 700, color: "#8b98ab" },
  nets: { display: "flex", gap: 8, flexWrap: "wrap" },
  netChip: { display: "inline-flex", alignItems: "center", gap: 7, padding: "4px 11px 4px 4px", borderRadius: 50, border: "2px solid", background: "#161e29" },
  netLogo: { width: 34, height: 24, borderRadius: 6, background: "#fff", display: "grid", placeItems: "center", overflow: "hidden" },
  netName: { fontSize: 12.5, fontWeight: 800, color: "#f4f6f9" },

  steps: { display: "grid", gap: 10 },
  step: { display: "flex", gap: 12, alignItems: "center", padding: "12px 14px", borderRadius: 16, background: "#161e29", border: "1px solid rgba(255,255,255,0.07)" },
  stepNum: { width: 28, height: 28, borderRadius: "50%", background: "#ffb020", color: "#2a1c00", fontWeight: 800, fontSize: 14, display: "grid", placeItems: "center", flexShrink: 0 },

  perks: { display: "grid", gap: 10, margin: "0 0 22px" },
  perk: { display: "flex", gap: 12, alignItems: "center", padding: "4px 2px" },
  tick: { width: 24, height: 24, borderRadius: "50%", background: "rgba(34,197,94,0.18)", color: "#4ade80", fontWeight: 800, fontSize: 13, display: "grid", placeItems: "center", flexShrink: 0 },
  perkT: { fontWeight: 800, fontSize: 14, color: "#f4f6f9" },
  perkD: { fontSize: 12.5, color: "#8b98ab", lineHeight: 1.4, marginTop: 1 },

  primary: { width: "100%", padding: 16, borderRadius: 50, border: "none", cursor: "pointer", background: "linear-gradient(135deg,#ffcf5a,#ffb020)", color: "#2a1c00", fontWeight: 800, fontSize: 16, fontFamily: "inherit" },
  ghost: { width: "100%", marginTop: 10, padding: 14, borderRadius: 50, border: "1px solid rgba(255,255,255,0.12)", background: "transparent", color: "#e5e7eb", fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  fine: { fontSize: 12, color: "#8b98ab", margin: "12px 0 0", lineHeight: 1.5, textAlign: "center" },
  okBox: { padding: 14, borderRadius: 16, background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.35)", fontSize: 14, lineHeight: 1.55, marginBottom: 16, color: "#86efac" },
  warnBox: { padding: 14, borderRadius: 16, background: "rgba(255,176,32,0.1)", border: "1px solid rgba(255,176,32,0.35)", fontSize: 14, marginBottom: 16, color: "#ffd27a" },
  errBox: { padding: "12px 14px", borderRadius: 14, background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.35)", color: "#f87171", fontSize: 13, margin: "14px 0" },
  timer: { margin: "0 0 14px", textAlign: "center" },
  timerLabel: { fontSize: 12.5, color: "#8b98ab", fontWeight: 700 },
  timerNum: { fontSize: 44, fontWeight: 800, color: "#ffb020", fontVariantNumeric: "tabular-nums" },
};
