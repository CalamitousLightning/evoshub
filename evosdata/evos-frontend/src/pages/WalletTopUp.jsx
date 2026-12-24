import { useEffect, useState } from "react";
import { userApi, errorText } from "../lib/userApi";

const QUICK = [10, 20, 50, 100, 200, 500];

// Load money into the customer wallet. Paystack adds a small payment fee (3%): load 5.00 -> pay 5.15, wallet gets 5.00.
export default function WalletTopUp({ user, setPage }) {
  const [amount, setAmount] = useState("");
  const [balance, setBalance] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { if (!user) setPage("login"); }, [user, setPage]);
  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      const r = await userApi(user, `/wallet/me?user_id=${user.id}`);
      if (r.needsLogin) { setPage("login"); return; }
      if (r.ok) setBalance(Number(r.data.balance));
    })();
  }, [user, setPage]);

  const n = parseFloat(amount) || 0;
  const valid = n >= 1 && n <= 5000;

  // The server works out the fee; the local sum (3%, half-up) only shows until its answer arrives.
  const [q, setQ] = useState(null);
  const localFee = Math.round(n * 0.03 * 100 + 1e-6) / 100;
  useEffect(() => {
    setQ(null);
    if (!valid) return undefined;
    let cancelled = false;
    const t = setTimeout(async () => {
      const r = await userApi(user, `/wallet/topup-quote?amount=${n}`);
      if (!cancelled && r.ok && r.data?.status === "ok") setQ(r.data);
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [n, valid]);   // eslint-disable-line react-hooks/exhaustive-deps
  const fee = q ? Number(q.fee) : localFee;
  const total = q ? Number(q.total) : Math.round((n + localFee) * 100) / 100;

  const go = async () => {
    if (!valid || busy) return;
    setBusy(true); setError("");
    const r = await userApi(user, "/wallet/deposit/initiate", { method: "POST", body: { user_id: user.id, amount: n } });
    if (r.needsLogin) { setPage("login"); return; }
    if (!r.ok || !r.data?.payment_url) {
      setBusy(false);
      setError(errorText(r, "Could not start the payment. Try again."));
      return;
    }
    window.location.href = r.data.payment_url;
  };

  return (
    <div style={{ maxWidth: 460, margin: "0 auto", padding: "8px 4px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, margin: "0 0 12px" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <button aria-label="Back" style={{ background: "none", border: "none", color: "inherit", opacity: 0.7, cursor: "pointer", fontSize: 28, lineHeight: 1, padding: "0 8px 2px 0" }}
            onClick={() => setPage("dashboard")}>‹</button>
          <h2 style={{ margin: 0, fontSize: 22 }}>Top up</h2>
        </div>
        <span style={{ padding: "7px 12px", borderRadius: 99, background: "rgba(255,176,32,0.12)", border: "1px solid rgba(255,176,32,0.35)", color: "#ffb020", fontWeight: 800, fontSize: 13 }}>
          👛 {balance === null ? "…" : `GH₵ ${balance.toFixed(2)}`}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 12 }}>
        {QUICK.map((q) => (
          <button key={q} onClick={() => setAmount(String(q))}
            style={{ padding: "13px 0", borderRadius: 13, fontWeight: 800, cursor: "pointer", color: "inherit",
                     border: n === q ? "2px solid #22c55e" : "1px solid rgba(255,255,255,0.14)", background: n === q ? "rgba(34,197,94,0.1)" : "rgba(255,255,255,0.04)" }}>
            GH₵ {q}
          </button>
        ))}
      </div>

      <input type="number" inputMode="decimal" min="1" max="5000" placeholder="Or enter an amount (GH₵ 1 – 5000)"
        value={amount} onChange={(e) => setAmount(e.target.value)}
        style={{ width: "100%", boxSizing: "border-box", padding: 14, borderRadius: 13, fontSize: 18, fontWeight: 800, marginBottom: 12,
                 border: "1px solid rgba(255,255,255,0.14)", background: "rgba(255,255,255,0.04)", color: "inherit" }} />

      {valid && (
        <div style={{ padding: "10px 14px", borderRadius: 14, marginBottom: 12, fontSize: 13,
                      border: "1px solid rgba(255,255,255,0.14)", background: "rgba(255,255,255,0.04)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}><span style={{ opacity: 0.7 }}>Wallet receives</span><b>GH₵ {n.toFixed(2)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}><span style={{ opacity: 0.7 }}>Payment fee ({Number(q?.surcharge_percent ?? 3)}%)</span><b>GH₵ {fee.toFixed(2)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0 2px", marginTop: 4, borderTop: "1px solid rgba(255,255,255,0.1)", fontSize: 15 }}><span>You pay</span><b>GH₵ {total.toFixed(2)}</b></div>
        </div>
      )}
      {error && <p style={{ color: "#ff4d6a", fontSize: 13 }}>{error}</p>}
      <p style={{ textAlign: "center", fontSize: 12, opacity: 0.6, margin: "4px 0 0" }}>
        Deposit only: wallet money can be spent on data but cannot be withdrawn.
      </p>

      <div style={{ position: "sticky", bottom: "var(--dock, 0px)", zIndex: 4, padding: "12px 0 8px", marginTop: 10, background: "linear-gradient(180deg, rgba(11,16,23,0), #0b1017 28%)" }}>
        <button onClick={go} disabled={!valid || busy}
          style={{ width: "100%", padding: 15, borderRadius: 15, border: "none", fontWeight: 900, fontSize: 15, color: "#fff",
                   background: "linear-gradient(135deg,#22c55e,#16a34a)", opacity: !valid || busy ? 0.5 : 1, cursor: valid && !busy ? "pointer" : "not-allowed" }}>
          {busy ? "⏳ Opening Paystack…" : valid ? `💳 Pay GH₵ ${total.toFixed(2)} via Paystack` : "Enter an amount"}
        </button>
      </div>
    </div>
  );
}
