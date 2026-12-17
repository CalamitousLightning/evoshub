import { useEffect, useState } from "react";
import { withBase, IS_HUB_MOUNT } from "../lib/basePath";

import { smartFetch } from "../config";
import { userApi } from "../lib/userApi";

export default function Success() {
  const [status, setStatus] = useState("verifying");
  const [checkerData, setCheckerData] = useState(null);
  const [afaData, setAfaData] = useState(null);
  const [walletTop, setWalletTop] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");
  const [spinReady, setSpinReady] = useState(false);

  const params    = new URLSearchParams(window.location.search);
  const reference = params.get("reference");
  const type      = params.get("type");

  const copyToClipboard = (text, key) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1500);
    });
  };

  useEffect(() => {
    if (!reference) {
      setStatus("order_success"); // Paystack sent them here = paid
      return;
    }

    if (type === "agent-fee") {
      // No work to do here: the server confirms the payment and upgrades the account on its own.
      setStatus("agent_fee_success");
    } else if (type === "deposit") {
      if (String(reference).startsWith("EVOS-CDP-")) {
        // Customer wallet top-up: confirm it with the customer's own token and show the new balance.
        setStatus("wallet_topup_verifying");
        const tok = localStorage.getItem("userToken") || "";
        const attempt = (n) => smartFetch(`/wallet/deposit/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-User-Token": tok },
          body: JSON.stringify({ reference }),
        }).then((r) => r.json()).then((d) => {
          if (d?.status === "credited" || d?.status === "already_credited") {
            setWalletTop({ balance: d.balance }); setStatus("wallet_topup_success");
          } else if (n < 4) setTimeout(() => attempt(n + 1), 2500);
          else setStatus("wallet_topup_pending");
        }).catch(() => (n < 4 ? setTimeout(() => attempt(n + 1), 2500) : setStatus("wallet_topup_pending")));
        attempt(0);
        return;
      }
      // fire-and-forget
      smartFetch(`/agent/deposit/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference }),
      }).catch(console.error);

      setStatus("deposit_success");
    } else if (type === "checker") {
      // Checker purchases need the actual serial + PIN before we can show
      // a real success screen, so this one is NOT fire-and-forget — it
      // verifies payment (dispatching to DataMart inline if the webhook
      // hasn't landed yet) and waits for the response.
      setStatus("checker_verifying");
      smartFetch(`/checkers/status/${reference}`)
        .then((res) => res.json())
        .then((data) => {
          setCheckerData(data);
          setStatus(data?.status === "successful" ? "checker_success" : "checker_pending");
        })
        .catch(() => setStatus("checker_pending"));
    } else if (type === "afa") {
      setStatus("afa_verifying");
      smartFetch(`/afa/status/${reference}`)
        .then((res) => res.json())
        .then((data) => {
          setAfaData(data);
          setStatus(data?.status === "rejected" ? "afa_rejected" : "afa_success");
        })
        .catch(() => setStatus("afa_success"));
    } else {
      // fire-and-forget
      smartFetch(`/orders/sync/${reference}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }).catch(console.error);

      setStatus("order_success");
    }
  }, [reference, type]);

  // After a paid data order, remind a signed-in customer that today's free spin is waiting.
  useEffect(() => {
    if (status !== "order_success") return;
    let u = null;
    try { u = JSON.parse(localStorage.getItem("user") || "null"); } catch { /* ignore */ }
    if (!u?.id || !u?.user_token) return;
    userApi(u, `/spin/status?user_id=${u.id}`).then((r) => {
      if (r.ok && r.data.can_spin) setSpinReady(true);
    });
  }, [status]);

  const go = (path) => () => { window.location.href = withBase(path); };

  return (
    <div style={s.page}>
      <style>{CSS}</style>
      <div style={s.card}>

        {/* ── VERIFYING ── */}
        {status === "verifying" && (
          <Block kind="wait" title="Verifying payment" sub="Please wait, this takes a few seconds..." />
        )}

        {/* ── AGENT FEE ── */}
        {status === "agent_fee_success" && (
          <Block kind="ok" title="Payment received"
            sub="We confirm your GH₵50 payment about 30 minutes from now, then your account becomes an agent account automatically. You can close this page.">
            <Btns primary="See activation status" onPrimary={go(`/become-agent${reference ? `?reference=${encodeURIComponent(reference)}` : ""}`)} secondary="Dashboard" onSecondary={go("/dashboard")} />
          </Block>
        )}

        {/* ── WALLET TOP-UP (customer) ── */}
        {(status === "wallet_topup_verifying" || status === "wallet_topup_pending" || status === "wallet_topup_success") && (
          <Block
            kind={status === "wallet_topup_success" ? "ok" : "wait"}
            title={status === "wallet_topup_success" ? "Wallet topped up" : status === "wallet_topup_verifying" ? "Confirming your payment..." : "Still confirming"}
            sub={status === "wallet_topup_success" ? "Your payment was successful." : status === "wallet_topup_pending" ? "Your payment is being confirmed. Check your wallet in a minute." : "One moment"}
          >
            {status === "wallet_topup_success" && (
              <div style={s.amountBox}>
                <div style={s.amountLabel}>New balance</div>
                <div style={s.amountVal}>GH₵ {Number(walletTop?.balance || 0).toFixed(2)}</div>
              </div>
            )}
            <Btns primary="Buy data now" onPrimary={go("/shop")} secondary="Dashboard" onSecondary={go("/dashboard")} />
          </Block>
        )}

        {/* ── DEPOSIT SUCCESS (agent) ── */}
        {status === "deposit_success" && (
          <Block kind="ok" title="Wallet topped up" sub="Your payment was successful.">
            <Btns primary="Buy data now" onPrimary={go("/agent-buy-data")} secondary="Dashboard" onSecondary={go("/agent-dashboard")} />
          </Block>
        )}

        {/* ── AFA ── */}
        {status === "afa_verifying" && (
          <Block kind="wait" title="Verifying payment" sub="Submitting your AFA registration, this takes a few seconds..." />
        )}
        {status === "afa_success" && (
          <Block kind="ok" title="AFA registration submitted"
            sub={`${afaData?.phone_number ? `${afaData.phone_number} is being registered. ` : ""}Approval can take a little while. Check progress anytime on the AFA page with the MTN number.`}>
            <Btns primary="Check status" onPrimary={go("/afa")} secondary="Go home" onSecondary={go("/")} />
          </Block>
        )}
        {status === "afa_rejected" && (
          <Block kind="bad" title="Registration rejected"
            sub={`${afaData?.failure_reason || "The details could not be accepted."} Contact support with your payment reference for a refund or correction.`}>
            <Btns secondary="Go home" onSecondary={go("/")} />
          </Block>
        )}

        {/* ── CHECKER ── */}
        {status === "checker_verifying" && (
          <Block kind="wait" title="Verifying payment" sub="Fetching your serial number and PIN, this takes a few seconds..." />
        )}

        {status === "checker_success" && (
          <Block kind="ok" title="Checker purchased"
            sub={`Your ${checkerData?.checker_type || ""} card${checkerData?.quantity > 1 ? "s are" : " is"} ready.`}>
            <div style={s.checkerCardList}>
              {(checkerData?.serial_numbers || []).map((card, i) => (
                <div key={i} style={s.checkerCardBox}>
                  <div style={s.checkerCardRow}>
                    <span style={s.checkerCardLabel}>Serial</span>
                    <span style={s.checkerCardValue}>{card.serialNumber}</span>
                    <button style={s.checkerCopyBtn} onClick={() => copyToClipboard(card.serialNumber, `s-${i}`)}>
                      {copiedKey === `s-${i}` ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <div style={s.ticketRule} />
                  <div style={s.checkerCardRow}>
                    <span style={s.checkerCardLabel}>PIN</span>
                    <span style={s.checkerCardValue}>{card.pin}</span>
                    <button style={s.checkerCopyBtn} onClick={() => copyToClipboard(card.pin, `p-${i}`)}>
                      {copiedKey === `p-${i}` ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <p style={s.fine}>We've also sent this by SMS to {checkerData?.phone_number}. Save it somewhere safe.</p>
            <Btns primary="Buy another checker" onPrimary={go("/checkers")} secondary="Go home" onSecondary={go("/")} />
          </Block>
        )}

        {status === "checker_pending" && (
          <Block kind="wait" title="Payment received"
            sub={'Your checker is still being processed. This can take a minute. Use "Find your checker" on the Checkers page with your phone number to retrieve it shortly.'}>
            <Btns primary="Go to Checkers page" onPrimary={go("/checkers")} secondary="Go home" onSecondary={go("/")} />
          </Block>
        )}

        {/* ── ORDER SUCCESS ── */}
        {status === "order_success" && (
          <Block kind="ok" title="Order placed" sub="Payment received. Your order is being queued.">
            <div style={s.track}>
              <TrackStep done label="Paid" />
              <span style={s.trackLine} />
              <TrackStep active label="Queued" />
              <span style={{ ...s.trackLine, background: "rgba(255,255,255,0.12)" }} />
              <TrackStep label="Delivered" />
            </div>

            {spinReady && (
              <div style={s.spinBox}>
                <div style={{ fontWeight: 800, color: "#f4f6f9", fontSize: 16 }}>Your free spin is ready</div>
                <div style={{ fontSize: 13, color: "#b3bece", margin: "4px 0 12px" }}>Win free data up to 5GB or a random gift.</div>
                <button style={s.goldBtn} onClick={go("/spin")}>Spin to win</button>
              </div>
            )}

            <div style={s.promoBox}>
              <div style={s.promoHead}>Try EVOSGPT, free</div>
              <p style={s.promoBody}>
                Your EvosData account also works with EVOSGPT, your AI assistant for CVs, business plans, school work, coding and ideas.
              </p>
              <a href={IS_HUB_MOUNT ? "/evosgpt" : "https://evoshub.xyz/evosgpt"} style={s.promoBtn}>Open EVOSGPT</a>
            </div>

            <Btns primary="Track order" onPrimary={go("/eta-track")} secondary="Go home" onSecondary={go("/")} />
          </Block>
        )}

      </div>
    </div>
  );
}

// ── small pieces ────────────────────────────────────────────────────
const CSS = `
@keyframes evos-ring{from{stroke-dashoffset:176}to{stroke-dashoffset:0}}
@keyframes evos-tick{from{stroke-dashoffset:40}to{stroke-dashoffset:0}}
@keyframes evos-spin{to{transform:rotate(360deg)}}
.evos-ring{stroke-dasharray:176;animation:evos-ring .55s ease-out both}
.evos-tick{stroke-dasharray:40;animation:evos-tick .35s .45s ease-out both}
.evos-spinner{transform-origin:32px 32px;animation:evos-spin 1s linear infinite}
@media (prefers-reduced-motion:reduce){.evos-ring,.evos-tick,.evos-spinner{animation:none}}
`;

function Mark({ kind }) {
  const color = kind === "ok" ? "#22c55e" : kind === "bad" ? "#f87171" : "#ffb020";
  return (
    <svg width="76" height="76" viewBox="0 0 64 64" style={{ display: "block", margin: "0 auto 16px" }} aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill={color} fillOpacity="0.14" />
      {kind === "wait" ? (
        <circle className="evos-spinner" cx="32" cy="32" r="28" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray="44 132" />
      ) : (
        <circle className="evos-ring" cx="32" cy="32" r="28" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />
      )}
      {kind === "ok" && <path className="evos-tick" d="M20 33l8 8 16-17" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />}
      {kind === "bad" && <path d="M23 23l18 18M41 23L23 41" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />}
    </svg>
  );
}

function Block({ kind, title, sub, children }) {
  return (
    <div role="status" aria-live="polite">
      <Mark kind={kind} />
      <h2 style={s.title}>{title}</h2>
      <p style={s.sub}>{sub}</p>
      {children}
    </div>
  );
}

function Btns({ primary, onPrimary, secondary, onSecondary }) {
  return (
    <div style={s.btnGroup}>
      {primary && <button style={s.primaryBtn} onClick={onPrimary}>{primary}</button>}
      {secondary && <button style={s.secondaryBtn} onClick={onSecondary}>{secondary}</button>}
    </div>
  );
}

function TrackStep({ label, done, active }) {
  const c = done ? "#22c55e" : active ? "#ffb020" : "rgba(255,255,255,0.18)";
  return (
    <span style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, minWidth: 64 }}>
      <span style={{ width: 22, height: 22, borderRadius: "50%", background: done ? c : "transparent", border: `2px solid ${c}`, display: "grid", placeItems: "center", color: "#06260f", fontSize: 12, fontWeight: 900 }}>
        {done ? "✓" : active ? <span style={{ width: 8, height: 8, borderRadius: "50%", background: c }} /> : null}
      </span>
      <span style={{ fontSize: 12, fontWeight: 700, color: done || active ? "#e5e7eb" : "#6c7a8f" }}>{label}</span>
    </span>
  );
}

const s = {
  page: { display: "flex", justifyContent: "center", alignItems: "center", minHeight: "80vh", padding: "20px 16px", fontFamily: "ui-sans-serif, system-ui, Arial", color: "#e5e7eb" },
  card: { width: "100%", maxWidth: 420, background: "#161e29", borderRadius: 26, padding: "30px 22px 24px", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 25px 60px rgba(0,0,0,0.45)", textAlign: "center" },
  title: { fontSize: 24, fontWeight: 800, color: "#f4f6f9", margin: "0 0 8px", letterSpacing: "-0.2px" },
  sub: { fontSize: 14, color: "#9aa7ba", fontWeight: 500, margin: "0 0 22px", lineHeight: 1.55 },
  fine: { fontSize: 12.5, color: "#8b98ab", margin: "0 0 20px", lineHeight: 1.5 },

  amountBox: { padding: "14px 16px", borderRadius: 18, background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)", margin: "0 0 20px" },
  amountLabel: { fontSize: 12.5, fontWeight: 700, color: "#86efac" },
  amountVal: { fontSize: 32, fontWeight: 800, color: "#4ade80", marginTop: 2, fontVariantNumeric: "tabular-nums" },

  track: { display: "flex", alignItems: "flex-start", justifyContent: "center", gap: 4, margin: "0 0 22px" },
  trackLine: { width: 38, height: 3, borderRadius: 3, background: "#22c55e", marginTop: 10 },

  spinBox: { margin: "0 0 16px", padding: 16, borderRadius: 20, background: "linear-gradient(135deg, rgba(255,176,32,0.16), rgba(255,122,89,0.1))", border: "1px solid rgba(255,176,32,0.4)" },
  goldBtn: { width: "100%", padding: 13, borderRadius: 50, border: "none", background: "linear-gradient(135deg,#ffcf5a,#ffb020)", color: "#2a1c00", fontWeight: 800, fontSize: 14.5, cursor: "pointer", fontFamily: "inherit" },

  promoBox: { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 20, padding: "16px 16px 14px", margin: "0 0 20px", textAlign: "left" },
  promoHead: { fontSize: 15, fontWeight: 800, color: "#f4f6f9", marginBottom: 6 },
  promoBody: { fontSize: 13, color: "#9aa7ba", margin: "0 0 12px", lineHeight: 1.55 },
  promoBtn: { display: "block", textAlign: "center", boxSizing: "border-box", width: "100%", padding: 12, borderRadius: 50, background: "linear-gradient(135deg, #14b8a6, #4f46e5)", color: "#fff", fontWeight: 800, fontSize: 14, textDecoration: "none", fontFamily: "inherit" },

  checkerCardList: { display: "flex", flexDirection: "column", gap: 12, marginBottom: 14 },
  checkerCardBox: { background: "#0f1620", border: "1px dashed rgba(34,197,94,0.45)", borderRadius: 16, padding: "10px 14px", textAlign: "left" },
  checkerCardRow: { display: "flex", alignItems: "center", gap: 10, padding: "8px 0" },
  ticketRule: { height: 0, borderTop: "1px dashed rgba(255,255,255,0.12)" },
  checkerCardLabel: { fontSize: 11.5, color: "#8b98ab", fontWeight: 700, width: 44, flexShrink: 0 },
  checkerCardValue: { fontSize: 14, color: "#f4f6f9", fontWeight: 800, fontFamily: "monospace", flex: 1, wordBreak: "break-all", letterSpacing: "0.04em" },
  checkerCopyBtn: { fontSize: 12, fontWeight: 800, color: "#4ade80", background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: 50, padding: "5px 12px", cursor: "pointer", flexShrink: 0, fontFamily: "inherit" },

  btnGroup: { display: "flex", flexDirection: "column", gap: 10 },
  primaryBtn: { width: "100%", padding: 14, borderRadius: 50, border: "none", background: "linear-gradient(135deg, #22c55e, #16a34a)", color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer", fontFamily: "inherit" },
  secondaryBtn: { width: "100%", padding: 13, borderRadius: 50, border: "1px solid rgba(255,255,255,0.12)", background: "transparent", color: "#b3bece", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" },
};
