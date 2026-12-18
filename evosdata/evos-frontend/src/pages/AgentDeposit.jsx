import { useState, useEffect } from "react";

import { smartFetch } from "../config";

// Paystack Ghana fee: 1.95% + GH₵ 0.25 (capped at GH₵ 2000)
// Agent pays the fee on top → they pay: amount + fee
const calcFee = (amount) => {
  const pct = amount * 0.0195;
  const flat = 0.25;
  const fee = pct + flat;
  return Math.min(parseFloat(fee.toFixed(2)), 2000);
};

const QUICK_AMOUNTS = [10, 20, 50, 100, 200, 500];

export default function AgentDeposit({ user, setPage, authLoading }) {
  const [amount, setAmount]             = useState("");
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading]           = useState(true);
  const [submitting, setSubmitting]     = useState(false);
  const [error, setError]               = useState("");

  const numAmount  = parseFloat(amount) || 0;
  const fee        = numAmount >= 1 ? calcFee(numAmount) : 0;
  const totalCharge = parseFloat((numAmount + fee).toFixed(2));
  const isValid    = numAmount >= 1;

  // ── Retrieve the agent token saved at login ──
  const agentToken = sessionStorage.getItem("agentToken") || localStorage.getItem("agentToken") || "";

  useEffect(() => {
    if (authLoading) return;
    if (!user) { setPage("login"); return; }
    if (user.role !== "agent" || user.agent_status !== "approved") {
      setPage("dashboard");
      return;
    }

    const loadBalance = async () => {
      try {
        const res = await smartFetch(`/agent/dashboard/${user.id}`, {
          headers: { "X-Agent-Token": agentToken },
        });
        const data = await res.json();
        if (res.status === 403) {
          setError("Session expired. Please log in again.");
          setPage("login");
          return;
        }
        setWalletBalance(Number(data.wallet_balance || 0));
      } catch {
        // non-fatal — balance stays 0
      } finally {
        setLoading(false);
      }
    };

    loadBalance();
  }, [user, authLoading, setPage, agentToken]);

  // Don't render until auth is confirmed — prevents redirect flash
  if (authLoading) return null;

  const handleDeposit = async () => {
    if (!isValid || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await smartFetch(`/agent/deposit/initiate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Agent-Token": agentToken,
        },
        body: JSON.stringify({
          agent_id:     user.id,
          amount:       numAmount,     // wallet credit amount
          total_charge: totalCharge,   // what Paystack charges
          fee,
        }),
      });

      if (res.status === 403) {
        setError("Session expired. Please log in again.");
        setPage("login");
        return;
      }

      const data = await res.json();
      if (data.payment_url) {
        window.location.href = data.payment_url;
      } else {
        setError(data.error || data.message || "Failed to initiate payment");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const fmt = (n) => Number(n).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div style={S.container}>
      <div style={S.topBar}>
        <button style={S.backBtn} onClick={() => setPage("agent-dashboard")} aria-label="Back">←</button>
        <div>
          <div style={S.title}>Top up wallet</div>
          <div style={S.sub}>MoMo, card or bank, credited at once</div>
        </div>
      </div>

      <div style={S.balanceCard}>
        <div style={S.balLabel}>Wallet balance</div>
        <div style={S.balVal}>{loading ? "—" : `GH₵ ${fmt(walletBalance)}`}</div>
        {numAmount >= 1 && (
          <div style={S.balAfter}>After top-up: GH₵ {fmt(walletBalance + numAmount)}</div>
        )}
      </div>

      <label style={S.label} htmlFor="dep-amt">How much do you want in your wallet?</label>
      <div style={{ ...S.amountBox, borderColor: isValid ? "rgba(255,176,32,0.8)" : "rgba(255,176,32,0.45)" }}>
        <span style={S.cur}>GH₵</span>
        <input
          id="dep-amt"
          type="number"
          inputMode="decimal"
          min="1"
          step="1"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          style={S.amountInput}
        />
      </div>

      <div style={S.quickRow}>
        {QUICK_AMOUNTS.map((q) => {
          const on = numAmount === q;
          return (
            <button
              key={q}
              onClick={() => setAmount(String(q))}
              style={{
                ...S.quickChip,
                background: on ? "linear-gradient(135deg,#ffcf5a,#ffb020)" : "rgba(255,255,255,0.05)",
                color: on ? "#2a1c00" : "#b3bece",
                border: on ? "1px solid #ffb020" : "1px solid rgba(255,255,255,0.09)",
              }}
            >
              {q}
            </button>
          );
        })}
      </div>

      {isValid ? (
        <div style={S.receipt}>
          <div style={S.row}><span style={S.rowL}>Added to wallet</span><span style={S.rowV}>GH₵ {fmt(numAmount)}</span></div>
          <div style={S.row}><span style={S.rowL}>Paystack fee (1.95% + GH₵ 0.25)</span><span style={S.rowV}>GH₵ {fmt(fee)}</span></div>
          <div style={S.rule} />
          <div style={S.row}>
            <span style={{ ...S.rowL, color: "#f4f6f9", fontWeight: 800 }}>You pay</span>
            <span style={S.total}>GH₵ {fmt(totalCharge)}</span>
          </div>
        </div>
      ) : (
        <p style={S.hint}>Pick an amount or type your own. The Paystack fee is added on top, so the full amount lands in your wallet.</p>
      )}

      {error && <div style={S.errorBox}>{error}</div>}

      <button
        onClick={handleDeposit}
        disabled={!isValid || submitting}
        style={{ ...S.primaryBtn, opacity: isValid && !submitting ? 1 : 0.4, cursor: isValid && !submitting ? "pointer" : "not-allowed" }}
      >
        {submitting ? "Opening Paystack…" : isValid ? `Pay GH₵ ${fmt(totalCharge)}` : "Enter an amount"}
      </button>
      <p style={S.secure}>Secured by Paystack. We never see your card or MoMo PIN.</p>

      <div style={S.steps}>
        {[
          "Choose how much to add",
          "Pay on Paystack with MoMo, card or bank",
          "Your wallet is credited when payment succeeds",
        ].map((t, i) => (
          <div key={i} style={S.stepRow}>
            <span style={S.stepNum}>{i + 1}</span>
            <span style={S.stepText}>{t}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const S = {
  container: { maxWidth: 480, margin: "0 auto", padding: "16px 16px 40px", color: "#e5e7eb", fontFamily: "ui-sans-serif, system-ui, Arial" },

  topBar: { display: "flex", alignItems: "center", gap: 12, marginBottom: 14 },
  backBtn: { width: 38, height: 38, borderRadius: 12, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.05)", color: "#b3bece", fontSize: 17, cursor: "pointer", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: 800, color: "#f4f6f9" },
  sub: { fontSize: 12, color: "#8b98ab", fontWeight: 600, marginTop: 1 },

  balanceCard: { padding: "16px 18px", marginBottom: 18, borderRadius: 20, background: "linear-gradient(135deg, #ffcf5a, #ffb020)", color: "#2a1c00" },
  balLabel: { fontSize: 12, fontWeight: 700, opacity: 0.8 },
  balVal: { fontSize: 28, fontWeight: 800, lineHeight: 1.15, marginTop: 2, fontVariantNumeric: "tabular-nums" },
  balAfter: { fontSize: 12.5, fontWeight: 700, marginTop: 6, opacity: 0.85 },

  label: { display: "block", fontSize: 12.5, color: "#b3bece", fontWeight: 700, marginBottom: 8 },
  amountBox: { display: "flex", alignItems: "center", gap: 10, padding: "6px 16px", marginBottom: 12, borderRadius: 18, background: "#0b1017", border: "2px solid rgba(255,176,32,0.45)", transition: "border-color .15s" },
  cur: { fontSize: 20, fontWeight: 800, color: "#ffb020" },
  amountInput: { flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", color: "#fff", fontSize: 34, fontWeight: 800, padding: "10px 0", fontVariantNumeric: "tabular-nums" },

  quickRow: { display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6, marginBottom: 16 },
  quickChip: { padding: "10px 0", borderRadius: 50, textAlign: "center", fontSize: 13, fontWeight: 800, cursor: "pointer", transition: "0.15s", fontFamily: "inherit" },

  receipt: { background: "#161e29", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: "8px 16px", marginBottom: 14 },
  row: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "7px 0" },
  rowL: { fontSize: 13, color: "#8b98ab", fontWeight: 600 },
  rowV: { fontSize: 14, fontWeight: 800, color: "#e5e7eb", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },
  rule: { height: 0, borderTop: "1px dashed rgba(255,255,255,0.14)", margin: "4px 0" },
  total: { fontSize: 19, fontWeight: 800, color: "#4ade80", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },
  hint: { fontSize: 12.5, color: "#8b98ab", lineHeight: 1.55, margin: "0 0 16px" },

  errorBox: { background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", padding: "10px 14px", borderRadius: 12, fontSize: 13, fontWeight: 600, marginBottom: 14, lineHeight: 1.5 },

  primaryBtn: { width: "100%", padding: 15, borderRadius: 50, border: "none", background: "linear-gradient(135deg,#ffcf5a,#ffb020)", color: "#2a1c00", fontWeight: 800, fontSize: 15.5, marginBottom: 10, transition: "opacity .15s", fontFamily: "inherit" },
  secure: { textAlign: "center", fontSize: 11.5, color: "#8b98ab", margin: "0 0 22px", lineHeight: 1.5 },

  steps: { background: "#161e29", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: "6px 16px" },
  stepRow: { display: "flex", alignItems: "center", gap: 12, padding: "10px 0" },
  stepNum: { width: 22, height: 22, borderRadius: "50%", background: "rgba(255,176,32,0.16)", color: "#ffb020", fontSize: 12, fontWeight: 800, display: "grid", placeItems: "center", flexShrink: 0 },
  stepText: { fontSize: 13, color: "#b3bece", fontWeight: 600, lineHeight: 1.45 },
};
