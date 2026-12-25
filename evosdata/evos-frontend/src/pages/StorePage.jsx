import { useEffect, useState, useRef } from "react";
import { asset } from "../lib/basePath";

import { smartFetch } from "../config";
import { isGhanaPhone, toGhanaPhone, GHANA_ONLY_MSG } from "../lib/ghanaPhone";

import LaneStrip from "../components/LaneStrip";
import FloatingSupport from "../components/FloatingSupport";
const NETWORK_CONFIG = {
  MTN: {
    label: "MTN", logo: asset("images/mtn.png"), color: "#FFC107",
    bg: "linear-gradient(135deg, rgba(255,193,7,0.18), rgba(255,193,7,0.06))",
    border: "rgba(255,193,7,0.4)", shadow: "0 4px 20px rgba(245,158,11,0.2)",
    tag: "Most Popular", tagColor: "#f59e0b",
    tile: "#FFCC00", ink: "#16130a", mark: "MTN",
  },
  Telecel: {
    label: "Telecel (Vodafone)", logo: asset("images/telecel.png"), color: "#ef4444",
    bg: "linear-gradient(135deg, rgba(239,68,68,0.18), rgba(239,68,68,0.06))",
    border: "rgba(239,68,68,0.4)", shadow: "0 4px 20px rgba(239,68,68,0.2)",
    tag: "Reliable", tagColor: "#ef4444",
    tile: "#FF5A5A", ink: "#ffffff", mark: "t",
  },
  AirtelTigo: {
    label: "AirtelTigo", logo: asset("images/airteltigo.png"), color: "#2dd4bf",
    bg: "linear-gradient(135deg, rgba(45,212,191,0.18), rgba(45,212,191,0.06))",
    border: "rgba(45,212,191,0.4)", shadow: "0 4px 20px rgba(45,212,191,0.2)",
    tag: "Affordable", tagColor: "#2dd4bf",
    tile: "#4D9AFF", ink: "#ffffff", mark: "at",
  },
};

// Live data may send "AIRTELTIGO" / "TELECEL" in capitals, so match ignoring case and spaces.
const cfgFor = (k) => {
  const n = String(k || "").toLowerCase().replace(/[^a-z]/g, "");
  const key = Object.keys(NETWORK_CONFIG).find((x) => x.toLowerCase() === n);
  return key ? NETWORK_CONFIG[key] : undefined;
};

// Checkers tile — sits alongside the networks in the same landing grid.
const CHECKERS_TILE = {
  label: "Result Checkers", emoji: "🎓", color: "#5eead4",
  bg: "linear-gradient(135deg, rgba(94,234,212,0.18), rgba(94,234,212,0.06))",
  border: "rgba(94,234,212,0.4)",
  desc: "WAEC & BECE",
  tile: "#2DD4BF", ink: "#04201c",
};

const bundleAccents = [
  { border: "rgba(34,197,94,0.3)", price: "#22c55e" },
  { border: "rgba(255,176,32,0.3)", price: "#ffb020" },
  { border: "rgba(94,234,212,0.3)", price: "#5eead4" },
  { border: "rgba(245,158,11,0.3)", price: "#f59e0b" },
  { border: "rgba(20,184,166,0.3)", price: "#14b8a6" },
  { border: "rgba(239,68,68,0.3)", price: "#ef4444" },
];

// =========================
// CHECKER (WAEC/BECE) CONFIG
// =========================
const CHECKER_CONFIG = {
  WAEC: {
    label: "WAEC Checker", emoji: "🎓", color: "#5eead4",
    bg: "linear-gradient(135deg, rgba(94,234,212,0.18), rgba(94,234,212,0.06))",
    border: "rgba(94,234,212,0.4)",
    desc: "Result checker card for WASSCE results",
    tile: "#2DD4BF", ink: "#04201c",
  },
  BECE: {
    label: "BECE Checker", emoji: "📘", color: "#ffb020",
    bg: "linear-gradient(135deg, rgba(255,176,32,0.18), rgba(255,176,32,0.06))",
    border: "rgba(255,176,32,0.4)",
    desc: "Result checker card for BECE results",
    tile: "#FFB020", ink: "#1f1300",
  },
};

const FALLBACK_TILE = { tile: "#64748b", ink: "#ffffff" };
const tileVars = (c) => ({ "--tile": (c && c.tile) || FALLBACK_TILE.tile, "--ink": (c && c.ink) || FALLBACK_TILE.ink });
const markOf = (c, key) => (c && c.mark) || String(key || "?").slice(0, 2).toLowerCase();

// Solid network-colour tiles, same look as the Shop page (MTN yellow, Telecel red, AirtelTigo blue).
const STORE_CSS = `
.st-tile, .st-row, .st-chip { font-family: var(--font-display, inherit); background: var(--tile); color: var(--ink); cursor: pointer; transition: transform .12s, filter .12s, box-shadow .12s; }
.st-tile:hover:not(:disabled), .st-row:hover:not(:disabled), .st-chip:hover { filter: brightness(1.06); }
.st-tile:active:not(:disabled), .st-row:active:not(:disabled), .st-chip:active { transform: scale(.97); }
.st-tile:focus-visible, .st-row:focus-visible, .st-chip:focus-visible { outline: 2px solid #ffb020; outline-offset: 2px; }
.st-mk { position: relative; overflow: hidden; display: grid; place-items: center; flex-shrink: 0; border-radius: 50%; background: rgba(255,255,255,.92); color: var(--tile); font-weight: 900; text-transform: lowercase; }
.st-mk img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; background: #fff; }
.st-mk b { font: inherit; }
.st-tile { position: relative; aspect-ratio: 1 / 1; border: 2px solid transparent; border-radius: 18px; padding: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; font-weight: 800; font-size: 15px; }
.st-tile .st-mk { width: 52px; height: 52px; font-size: 13px; box-shadow: 0 2px 10px rgba(0,0,0,.2); }
.st-tile .tag { position: absolute; top: 8px; right: 8px; font-size: 9px; font-weight: 800; padding: 2px 7px; border-radius: 50px; letter-spacing: .4px; text-transform: uppercase; background: rgba(255,255,255,.9); color: #111; }
.st-tile .desc { font-size: 10.5px; font-weight: 700; opacity: .85; margin-top: -3px; }
.st-tile .cta { font-size: 11px; font-weight: 800; opacity: .85; }
.st-chip { position: relative; flex-shrink: 0; display: inline-flex; align-items: center; gap: 7px; padding: 7px 14px 7px 8px; border: 2px solid transparent; border-radius: 50px; font-weight: 800; font-size: 13px; opacity: .8; }
.st-chip .st-mk { width: 24px; height: 24px; font-size: 9px; }
.st-chip.on { opacity: 1; border-color: #fff; box-shadow: 0 0 0 2px rgba(255,255,255,.3), 0 8px 20px -8px var(--tile); }
.st-list { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
.st-row { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 14px; border: 0; border-radius: 18px; text-align: left; }
.st-row:disabled { opacity: .5; cursor: not-allowed; filter: grayscale(.7); }
.st-row .top { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 14px; opacity: .92; }
.st-row .top .st-mk { width: 24px; height: 24px; font-size: 9px; }
.st-size { font-weight: 900; font-size: clamp(22px, 6.5vw, 28px); margin-top: 6px; line-height: 1.1; }
.st-price { font-weight: 800; font-size: 16px; }
.st-out { font-size: 12px; font-weight: 800; }
.st-sub { font-size: 12px; font-weight: 700; opacity: .85; }

/* store header */
.st-head { max-width: 480px; margin: 0 auto 22px; }
.st-head-row { display: flex; align-items: center; gap: 14px; }
.st-head-logo { width: 60px; height: 60px; border-radius: 16px; object-fit: contain; flex-shrink: 0; background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); }
.st-head-name { font-family: var(--font-display, inherit); font-size: clamp(22px, 6.4vw, 28px); font-weight: 800; line-height: 1.1; letter-spacing: -.01em; margin: 0; color: #f4f6f9; word-break: break-word; }
.st-head-live { display: flex; align-items: center; gap: 7px; margin-top: 7px; font-size: 12.5px; font-weight: 600; color: #9aa7ba; line-height: 1.35; }
.st-head-live i { width: 7px; height: 7px; border-radius: 50%; background: #22c55e; flex-shrink: 0; }
.st-trust { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 16px; border-top: 1px solid rgba(255,255,255,.08); border-bottom: 1px solid rgba(255,255,255,.08); }
.st-trust span { padding: 10px 4px; text-align: center; font-size: 12px; font-weight: 700; color: #aeb9c8; }
.st-trust span + span { border-left: 1px solid rgba(255,255,255,.08); }

/* step 1: one solid band per network (same colours as the Shop page) */
.st-pick { font-family: var(--font-display, inherit); font-size: 20px; font-weight: 800; margin: 0 0 14px; color: #f4f6f9; }
.st-strips { display: grid; gap: 12px; }
.st-strip { position: relative; width: 100%; display: flex; align-items: center; gap: 14px; text-align: left; min-height: 92px; padding: 14px 14px 14px 14px; border: 0; border-radius: 20px; background: var(--tile); color: var(--ink); cursor: pointer; font-family: var(--font-display, inherit); transition: transform .12s, filter .12s; }
.st-strip:hover { filter: brightness(1.06); }
.st-strip:active { transform: scale(.98); }
.st-strip:focus-visible, .st-track:focus-visible { outline: 2px solid #ffb020; outline-offset: 2px; }
/* a wide badge so the whole logo shows (same image files as the Shop page) */
.st-strip .st-mk { width: 68px; height: 48px; border-radius: 12px; font-size: 13px; box-shadow: 0 2px 10px rgba(0,0,0,.2); }
.st-strip .st-mk img { object-fit: contain; padding: 4px; }
.st-strip .mid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.st-strip .nm { font-size: 20px; font-weight: 800; line-height: 1.1; }
.st-strip .price { font-size: 13px; font-weight: 700; opacity: .9; line-height: 1.1; }
.st-strip .price b { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; margin-left: 2px; }
.st-strip .pill { position: absolute; top: 9px; right: 14px; font-size: 10px; font-weight: 800; padding: 2px 8px; border-radius: 50px; background: rgba(255,255,255,.92); color: #111; line-height: 1.5; }
.st-strip .go { flex-shrink: 0; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: var(--ink); color: var(--tile); }
.st-track { width: 100%; margin-top: 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 16px; background: transparent; border: 1px dashed rgba(255,176,32,.5); color: #ffb020; text-align: left; cursor: pointer; font-family: var(--font-display, inherit); }
.st-track .t1 { display: block; font-weight: 800; font-size: 15px; }
.st-track .t2 { display: block; font-size: 12.5px; font-weight: 600; color: #8b98ab; margin-top: 2px; }
.st-powered { text-align: center; font-size: 12px; font-weight: 600; color: #6c7a8f; margin: 22px 0 0; }
@media (prefers-reduced-motion: reduce) { .st-strip { transition: none; } }
@media (max-width: 360px) { .st-strip .nm { font-size: 18px; } .st-strip .st-mk { width: 58px; } }
`;

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// =========================
// ORDER TRACKING STATUS CONFIG
// Mirrors ETATrack.jsx status config so tracking behaves identically,
// just rendered inline inside the store instead of on a separate page.
// =========================
const STATUS_CONFIG = {
  pending_payment: {
    label: "Awaiting Payment",
    color: "#f59e0b",
    bg: "rgba(245,158,11,0.1)",
    border: "rgba(245,158,11,0.3)",
    eta: "Complete your payment to proceed.",
    icon: "⏳",
  },
  paid: {
    label: "Payment Confirmed",
    color: "#ffb020",
    bg: "rgba(255,176,32,0.1)",
    border: "rgba(255,176,32,0.3)",
    eta: "Your order is queued for delivery. Usually starts within 1-2 minutes.",
    icon: "✅",
  },
  processing: {
    label: "Processing",
    color: "#5eead4",
    bg: "rgba(94,234,212,0.1)",
    border: "rgba(94,234,212,0.3)",
    eta: "Data bundle is being delivered. Usually arrives within 5-30 minutes.",
    icon: "📡",
  },
  successful: {
    label: "Delivered",
    color: "#22c55e",
    bg: "rgba(34,197,94,0.1)",
    border: "rgba(34,197,94,0.3)",
    eta: "Your data bundle has been delivered successfully.",
    icon: "🎉",
  },
  failed: {
    label: "Failed",
    color: "#ef4444",
    bg: "rgba(239,68,68,0.1)",
    border: "rgba(239,68,68,0.3)",
    eta: "Delivery attempt failed. The system will automatically retry delivery within 24 hours. No action needed.",
    icon: "❌",
  },
};

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  return d.toLocaleString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// =========================
// SESSION HELPERS
// Save and restore store state so ETATrack "back" returns to exact position
// =========================
const SESSION_KEY = "evos_store_state";

function saveStoreSession(agentId, step, network) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ agentId, step, network }));
    // Always keep agentId accessible for ETATrack
    sessionStorage.setItem("storeAgentId", agentId);
  } catch (_) {}
}

function loadStoreSession(agentId) {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    // Only restore if it's for the same agent
    if (String(saved.agentId) === String(agentId)) return saved;
    return null;
  } catch (_) {
    return null;
  }
}

function clearStoreSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem("storeAgentId");
  } catch (_) {}
}

// =========================
// CONFIRMATION MODAL
// =========================
function ConfirmModal({ selected, networkLabel, networkCfg, onClose, onConfirm, processing }) {
  const [phone, setPhone] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [verifyInfo, setVerifyInfo] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyTimedOut, setVerifyTimedOut] = useState(false); // watchdog: unblocks Pay if check is slow
  const [showVerifyResult, setShowVerifyResult] = useState(false); // popup stays up until the user proceeds or cancels
  const resultTimerRef = useRef(null);
  const phoneOk = isGhanaPhone(phone);
  const canSubmit = phoneOk && accepted && !processing;
  const network = selected.network;

  // Informational-only MTN pre-check — never blocks the purchase, just warns.
  // Fired once, on Pay (see handlePayClick) rather than as-you-type, so the
  // scarce 2-checks/minute vendor quota is spent on real purchase attempts
  // instead of being burned by keystrokes. Bounded to 12s (backend caps its
  // own DataMart call at ~9s worst case, see main.py) so this can never
  // hang indefinitely.
  const checkNumber = async (num) => {
    if (network !== "MTN" || !isGhanaPhone(num)) return null;
    setVerifying(true);
    setVerifyTimedOut(false);
    if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
    setShowVerifyResult(false);
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 12000);
      const res = await smartFetch(`/verify-number`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: toGhanaPhone(num), network }),
        signal: controller.signal,
      });
      clearTimeout(t);
      const data = await res.json();
      setVerifyInfo(data);
      if (data?.known_number) return data;   // delivered to this number before: no popup
      // Keep the result up until the user acts on it (Proceed/Cancel) —
      // this is no longer a passive toast, it's the gate before payment.
      setShowVerifyResult(true);
      return data;
    } catch {
      setVerifyInfo(null);
      setShowVerifyResult(true);
      return null;
    } finally {
      setVerifying(false);
    }
  };

  // Watchdog: pure safety net in case the request hangs outside fetch's own
  // control. Set comfortably past the 12s abort above so it never fires
  // before the real check has a chance to resolve — firing early would
  // flash the popup away and briefly re-enable Pay mid-check.
  useEffect(() => {
    if (!verifying) return;
    const t = setTimeout(() => setVerifyTimedOut(true), 13000);
    return () => clearTimeout(t);
  }, [verifying]);

  // True only while the Pay button should stay hidden behind the popup.
  const checkingBlocking = verifying && !verifyTimedOut;

  // Pay tap: for MTN, run the check and stop — the popup shows the outcome
  // with its own Proceed button so the customer always sees the status
  // before payment actually fires. Other networks skip straight through
  // since DataMart's check only exists for MTN.
  const handlePayClick = async () => {
    if (String(network).toUpperCase() === "MTN") {
      const info = await checkNumber(phone);
      if (!info?.known_number) return;      // new number: popup first. Known number: straight through.
    }
    onConfirm(toGhanaPhone(phone));
  };

  const handleProceed = () => {
    setShowVerifyResult(false);
    onConfirm(toGhanaPhone(phone));
  };

  return (
    <div style={modal.overlay}>
      <div style={modal.box}>
        <div style={modal.header}>
          <span style={modal.headerLabel}>✅ Complete Purchase</span>
          <button style={modal.closeBtn} onClick={onClose}>✕</button>
        </div>

        <div style={{
          ...modal.summary,
          background: networkCfg?.bg || "rgba(255,255,255,0.04)",
          border: `1px solid ${networkCfg?.border || "rgba(255,255,255,0.08)"}`,
        }}>
          <div style={modal.summaryHeader}>
            <span style={{ fontSize: 18 }}>{networkCfg?.emoji}</span>
            <span style={{ fontWeight: 900, fontSize: 14, color: networkCfg?.color }}>Order Summary</span>
          </div>
          <div style={modal.summaryRow}>
            <span style={modal.summaryLabel}>Network</span>
            <span style={{ ...modal.summaryValue, color: networkCfg?.color, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 8 }}>
              {networkCfg?.logo && (
                <img src={networkCfg.logo} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }}
                  style={{ width: 22, height: 22, borderRadius: "50%", objectFit: "cover", background: "#fff" }} />
              )}
              {networkLabel}
            </span>
          </div>
          <div style={modal.summaryRow}>
            <span style={modal.summaryLabel}>Bundle</span>
            <span style={modal.summaryValue}>{selected.bundle}</span>
          </div>
          <div style={{ ...modal.summaryRow, borderBottom: "none" }}>
            <span style={modal.summaryLabel}>Amount</span>
            <span style={{ ...modal.summaryValue, color: "#22c55e", fontSize: 20, fontWeight: 900 }}>
              GH₵ {Number(selected.final_price).toFixed(2)}
            </span>
          </div>
        </div>

        <label style={modal.label}>📱 Recipient Phone Number</label>
        <input
          type="tel"
          placeholder="e.g. 0244000000"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            setVerifyInfo(null);
            setVerifyTimedOut(false);
            setShowVerifyResult(false);
          }}
          style={modal.input}
          disabled={processing}
        />
        {phone.trim().length > 0 && !phoneOk && (
          <p style={{ color: "#f87171", fontSize: 12, margin: "6px 2px 0" }}>⚠️ {GHANA_ONLY_MSG}</p>
        )}

        <label style={modal.checkRow}>
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            disabled={processing}
            style={{ marginRight: 8, accentColor: "#ffb020", width: 15, height: 15, flexShrink: 0, marginTop: 2 }}
          />
          <span style={modal.checkText}>
            I confirm this phone number is correct.{" "}
            <strong style={{ color: "#f87171" }}>Wrong numbers will NOT be refunded.</strong>
          </span>
        </label>

        {checkingBlocking ? (
          <button disabled style={{ ...modal.buyBtn, opacity: 0.4, cursor: "not-allowed", background: "linear-gradient(135deg, #36445a, #202a38)" }}>
            🔎 Verifying number...
          </button>
        ) : showVerifyResult ? (
          <button disabled style={{ ...modal.buyBtn, opacity: 0.4, cursor: "not-allowed", background: "linear-gradient(135deg, #36445a, #202a38)" }}>
            See popup to continue
          </button>
        ) : (
          <button
            onClick={handlePayClick}
            disabled={!canSubmit}
            style={{ ...modal.buyBtn, opacity: canSubmit ? 1 : 0.45, cursor: canSubmit ? "pointer" : "not-allowed" }}
          >
            {processing ? "⏳ Processing..." : `💳 Pay GH₵ ${Number(selected.final_price).toFixed(2)} via Paystack`}
          </button>
        )}
        <p style={modal.secureNote}>🔒 Secured & encrypted by Paystack</p>
      </div>

      {/* VERIFY NUMBER POPUP */}
      {(checkingBlocking || showVerifyResult) && (
        <div style={modal.verifyOverlay}>
          <div style={modal.verifyPopup}>
            <style>{`@keyframes evos-spin { to { transform: rotate(360deg); } }`}</style>
            {checkingBlocking ? (
              <>
                <div style={modal.verifySpinner} />
                <p style={modal.verifyPopupText}>Checking number...</p>
                <p style={modal.verifyPopupSub}>Confirming this MTN number is active</p>
              </>
            ) : verifyInfo?.checked && verifyInfo?.recommendation === "activate_first" ? (
              <>
                <p style={modal.verifyPopupText}>⚠️ On hold — activation needed</p>
                <p style={modal.verifyPopupSub}>{verifyInfo.message}</p>
              </>
            ) : verifyInfo?.checked && verifyInfo?.recommendation === "sell_any" ? (
              <>
                <p style={modal.verifyPopupText}>✅ Number verified</p>
                <p style={modal.verifyPopupSub}>Active on MTN — any bundle size will deliver instantly</p>
              </>
            ) : (
              <>
                <p style={modal.verifyPopupText}>ℹ️ Couldn't confirm status</p>
                <p style={modal.verifyPopupSub}>{verifyInfo?.message || "You can still continue with your order"}</p>
              </>
            )}

            {showVerifyResult && !checkingBlocking && (
              <div style={modal.verifyPopupActions}>
                <button onClick={() => setShowVerifyResult(false)} style={modal.verifyPopupCancelBtn}>
                  Change number
                </button>
                <button
                  onClick={handleProceed}
                  disabled={processing}
                  style={{ ...modal.verifyPopupProceedBtn, opacity: processing ? 0.6 : 1 }}
                >
                  {processing
                    ? "⏳ Processing..."
                    : verifyInfo?.checked && verifyInfo?.recommendation === "activate_first"
                    ? "Proceed anyway"
                    : "Proceed to payment"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// =========================
// CHECKER CONFIRMATION MODAL
// Mirrors ConfirmModal but for WAEC/BECE result checkers — phone + quantity,
// no MTN-verify step since that check is data-bundle only.
// =========================
function CheckerConfirmModal({ selected, checkerCfg, onClose, onConfirm, processing }) {
  const [phone, setPhone] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [accepted, setAccepted] = useState(false);
  const phoneOk = isGhanaPhone(phone);
  const canSubmit = phoneOk && accepted && quantity >= 1 && !processing;
  const total = round2(Number(selected.final_price) * quantity);

  return (
    <div style={modal.overlay}>
      <div style={modal.box}>
        <div style={modal.header}>
          <span style={modal.headerLabel}>✅ Complete Purchase</span>
          <button style={modal.closeBtn} onClick={onClose}>✕</button>
        </div>

        <div style={{
          ...modal.summary,
          background: checkerCfg?.bg || "rgba(255,255,255,0.04)",
          border: `1px solid ${checkerCfg?.border || "rgba(255,255,255,0.08)"}`,
        }}>
          <div style={modal.summaryHeader}>
            <span style={{ fontSize: 18 }}>{checkerCfg?.emoji}</span>
            <span style={{ fontWeight: 900, fontSize: 14, color: checkerCfg?.color }}>Order Summary</span>
          </div>
          <div style={modal.summaryRow}>
            <span style={modal.summaryLabel}>Checker</span>
            <span style={{ ...modal.summaryValue, color: checkerCfg?.color, fontWeight: 800 }}>{checkerCfg?.label}</span>
          </div>
          <div style={modal.summaryRow}>
            <span style={modal.summaryLabel}>Unit Price</span>
            <span style={modal.summaryValue}>GH₵ {Number(selected.final_price).toFixed(2)}</span>
          </div>
          <div style={{ ...modal.summaryRow, borderBottom: "none" }}>
            <span style={modal.summaryLabel}>Amount</span>
            <span style={{ ...modal.summaryValue, color: "#22c55e", fontSize: 20, fontWeight: 900 }}>
              GH₵ {total.toFixed(2)}
            </span>
          </div>
        </div>

        <label style={modal.label}>📱 Recipient Phone Number</label>
        <input
          type="tel"
          placeholder="e.g. 0244000000"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          style={modal.input}
          disabled={processing}
        />
        {phone.trim().length > 0 && !phoneOk && (
          <p style={{ color: "#f87171", fontSize: 12, margin: "6px 2px 0" }}>⚠️ {GHANA_ONLY_MSG}</p>
        )}

        <label style={modal.label}>🔢 Quantity</label>
        <input
          type="number"
          min={1}
          max={20}
          value={quantity}
          onChange={(e) => {
            const v = parseInt(e.target.value, 10);
            setQuantity(Number.isFinite(v) && v > 0 ? Math.min(v, 20) : 1);
          }}
          style={modal.input}
          disabled={processing}
        />

        <label style={modal.checkRow}>
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            disabled={processing}
            style={{ marginRight: 8, accentColor: "#ffb020", width: 15, height: 15, flexShrink: 0, marginTop: 2 }}
          />
          <span style={modal.checkText}>
            I confirm this phone number is correct.{" "}
            <strong style={{ color: "#f87171" }}>Wrong numbers will NOT be refunded.</strong>
          </span>
        </label>

        <button
          onClick={() => onConfirm(toGhanaPhone(phone), quantity)}
          disabled={!canSubmit}
          style={{ ...modal.buyBtn, opacity: canSubmit ? 1 : 0.45, cursor: canSubmit ? "pointer" : "not-allowed" }}
        >
          {processing ? "⏳ Processing..." : `💳 Pay GH₵ ${total.toFixed(2)} via Paystack`}
        </button>
        <p style={modal.secureNote}>🔒 Secured & encrypted by Paystack</p>
      </div>
    </div>
  );
}

// =========================
// TRACK ORDER MODAL
// Inline replacement for the old "eta-track" page redirect.
// Customer never leaves /store/{agentId} — they stay inside the
// reseller's own storefront the whole time, no EvosData branding leak.
// =========================
function TrackModal({ onClose }) {
  const [phone, setPhone] = useState("");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const search = async () => {
    setError("");
    setOrders([]);
    setSearched(false);

    const cleaned = phone.trim();
    if (!isGhanaPhone(cleaned)) {
      setError(GHANA_ONLY_MSG);
      return;
    }

    setLoading(true);
    try {
      const res = await smartFetch(`/orders/track?phone=${encodeURIComponent(toGhanaPhone(cleaned))}`);
      const data = await res.json();

      if (data.orders && data.orders.length > 0) {
        setOrders(data.orders);
      } else {
        setError("No orders found for this number.");
      }
      setSearched(true);
    } catch (e) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={modal.overlay}>
      <div style={modal.box}>
        <div style={modal.header}>
          <span style={modal.headerLabel}>📦 Track Your Order</span>
          <button style={modal.closeBtn} onClick={onClose}>✕</button>
        </div>

        <label style={modal.label}>📱 Phone Number Used During Purchase</label>
        <div style={trackStyles.searchRow}>
          <input
            type="tel"
            placeholder="e.g. 0244000000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && search()}
            style={trackStyles.searchInput}
          />
          <button
            onClick={search}
            disabled={loading}
            style={{ ...trackStyles.searchBtn, opacity: loading ? 0.6 : 1 }}
          >
            {loading ? "..." : "Track"}
          </button>
        </div>

        {error && <div style={trackStyles.errorBox}>{error}</div>}

        <div style={trackStyles.resultsWrap}>
          {orders.map((order, i) => {
            const status = order.status || "processing";
            const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.processing;

            return (
              <div key={i} style={trackStyles.card}>

                {/* STATUS BADGE */}
                <div style={{
                  ...trackStyles.statusBadge,
                  background: cfg.bg,
                  border: `1px solid ${cfg.border}`,
                  color: cfg.color,
                }}>
                  <span style={trackStyles.statusIcon}>{cfg.icon}</span>
                  <span style={trackStyles.statusLabel}>{cfg.label}</span>
                </div>

                {/* ORDER DETAILS */}
                <div style={trackStyles.detailGrid}>
                  <div style={trackStyles.detailRow}>
                    <span style={trackStyles.detailLabel}>Network</span>
                    <span style={trackStyles.detailVal}>{order.network}</span>
                  </div>
                  <div style={trackStyles.detailRow}>
                    <span style={trackStyles.detailLabel}>Bundle</span>
                    <span style={trackStyles.detailVal}>{order.bundle}</span>
                  </div>
                  <div style={trackStyles.detailRow}>
                    <span style={trackStyles.detailLabel}>Amount Paid</span>
                    <span style={{ ...trackStyles.detailVal, color: "#ffb020", fontWeight: 800 }}>
                      GH&#8373; {Number(order.price || 0).toFixed(2)}
                    </span>
                  </div>
                  <div style={trackStyles.detailRow}>
                    <span style={trackStyles.detailLabel}>Phone</span>
                    <span style={trackStyles.detailVal}>{order.phone_number}</span>
                  </div>
                  <div style={trackStyles.detailRow}>
                    <span style={trackStyles.detailLabel}>Time Placed</span>
                    <span style={trackStyles.detailVal}>{formatDate(order.created_at)}</span>
                  </div>
                  <div style={{ ...trackStyles.detailRow, borderBottom: "none" }}>
                    <span style={trackStyles.detailLabel}>Reference</span>
                    <span style={{ ...trackStyles.detailVal, fontSize: 11, color: "#8b98ab" }}>
                      {order.evosdata_ref || order.paystack_ref || "—"}
                    </span>
                  </div>
                </div>

                {/* ETA */}
                <div style={{
                  ...trackStyles.etaBox,
                  background: cfg.bg,
                  border: `1px solid ${cfg.border}`,
                }}>
                  <p style={{ ...trackStyles.etaText, color: cfg.color }}>
                    {cfg.eta}
                  </p>
                </div>

              </div>
            );
          })}
        </div>

        {searched && orders.length === 0 && !error && (
          <p style={trackStyles.emptyNote}>No orders found for this number.</p>
        )}
      </div>
    </div>
  );
}

// =========================
// MAIN STORE PAGE
// =========================
export default function StorePage({ setPage }) {
  const agentId = window.location.pathname.split("/store/")[1]?.split("/")[0];

  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState(null);
  const [step, setStep] = useState(0);
  const [network, setNetwork] = useState("");
  const [selected, setSelected] = useState(null);
  const [checkerSelected, setCheckerSelected] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);

  // On mount: restore previous step/network from session if available
  useEffect(() => {
    if (!agentId) { setLoading(false); window.__evosReady = true; return; }

    const saved = loadStoreSession(agentId);
    if (saved) {
      if (saved.step) setStep(saved.step);
      if (saved.network) setNetwork(saved.network);
    }

    const loadStore = async () => {
      try {
        setLoading(true);
        const res = await smartFetch(`/store/${agentId}`);
        const data = await res.json();
        if (!res.ok || data.status === "error") { setStore(null); }
        else {
          setStore(data);
          // A restored bundle screen for a network this store no longer sells -> start screen.
          const nets = new Set((data.prices || []).map((x) => x.network));
          if (saved && saved.step === 2 && !nets.has(saved.network)) { setStep(0); setNetwork(""); }
        }
      } catch (err) {
        console.log("Store error:", err);
        setStore(null);
      } finally {
        setLoading(false);
        window.__evosReady = true; // lets the launch splash lift
      }
    };
    loadStore();
  }, [agentId]);

  // Save session whenever step or network changes
  useEffect(() => {
    if (agentId) {
      saveStoreSession(agentId, step, network);
    }
  }, [agentId, step, network]);

  const goToStep = (newStep, newNetwork = network) => {
    setStep(newStep);
    setNetwork(newNetwork);
  };

  // Browser Back / logo taps are routed here by App.jsx (see "STORE LOCK") so they
  // move around inside the store and never leave it.
  const navState = useRef({});
  navState.current = { step, selected, checkerSelected, trackOpen, chatOpen, processing };
  useEffect(() => {
    const onNav = (e) => {
      const st = navState.current;
      if (st.processing) return;
      if (e.detail?.type === "home") {
        setSelected(null); setCheckerSelected(null); setTrackOpen(false); setChatOpen(false);
        setStep(0); setNetwork("");
        return;
      }
      if (st.selected) setSelected(null);
      else if (st.checkerSelected) setCheckerSelected(null);
      else if (st.trackOpen) setTrackOpen(false);
      else if (st.chatOpen) setChatOpen(false);
      else if (st.step !== 0) { setStep(0); setNetwork(""); }
    };
    window.addEventListener("evos-store-nav", onNav);
    return () => window.removeEventListener("evos-store-nav", onNav);
  }, []);

  const handleTrackOrder = () => {
    // Previously: setPage("eta-track") which navigated away to EvosData's
    // own tracking page. Now opens an inline modal so the customer never
    // leaves the reseller's storefront URL / branding.
    setTrackOpen(true);
  };

  const placeOrder = async (phone) => {
    if (!selected) return;
    setProcessing(true);
    try {
      const res = await smartFetch(`/store/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agent_id: Number(agentId),
          network: selected.network,
          bundle: selected.bundle,
          phone_number: phone,
        }),
      });
      const data = await res.json();
      if (data.status === "created" && data.payment_url) {
        // Clear session on successful payment redirect so they start fresh on return
        clearStoreSession();
        window.location.href = data.payment_url;
        return;
      }
      alert(data.message || "Failed to create order");
    } catch (err) {
      alert("Network error");
    } finally {
      setProcessing(false);
    }
  };

  const placeCheckerOrder = async (phone, quantity) => {
    if (!checkerSelected) return;
    setProcessing(true);
    try {
      const res = await smartFetch(`/store/order/checker`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agent_id: Number(agentId),
          checker_type: checkerSelected.checker_type,
          phone_number: phone,
          quantity: quantity,
        }),
      });
      const data = await res.json();
      if (data.status === "created" && data.payment_url) {
        clearStoreSession();
        window.location.href = data.payment_url;
        return;
      }
      alert(data.message || "Failed to create order");
    } catch (err) {
      alert("Network error");
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return (
    <div style={styles.centerWrap}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>⏳</div>
      <p style={{ fontSize: 15, color: "#8b98ab", fontWeight: 700 }}>Loading store...</p>
    </div>
  );

  if (!store) return (
    <div style={styles.centerWrap}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>😕</div>
      <h2 style={{ fontSize: 22, fontWeight: 900, color: "#f4f6f9", marginBottom: 8 }}>Store Not Found</h2>
      <p style={{ fontSize: 14, color: "#8b98ab", fontWeight: 600 }}>This store link may be invalid or inactive.</p>
    </div>
  );

  const availableNetworks = [...new Set((store.prices || []).map((p) => p.network))];
  const wa = (store.contacts?.whatsapp || "").trim(), ph = (store.contacts?.phone || "").trim(), em = (store.contacts?.email || "").trim();
  const hasOwn = !!(wa || ph || em);

  const bundles = (store.prices || [])
    .filter((p) => p.network === network)
    .sort((a, b) => Number(a.final_price) - Number(b.final_price));

  const checkerProducts = store.checkers || [];

  const cfg = cfgFor(network) || {};
  const networkLabel = cfg.label || network;

  // Lateral switcher shown inside the bundle / checker screens. It replaces the old
  // "← Back" button: customers hop between networks without a way to leave the store.
  const categoryBar = (
    <div style={styles.catBar} role="tablist" aria-label="Product categories">
      {availableNetworks.map((netKey) => {
        const c = cfgFor(netKey);
        const on = step === 2 && network === netKey;
        return (
          <button
            key={netKey}
            role="tab"
            aria-selected={on}
            className={`st-chip ${on ? "on" : ""}`}
            style={tileVars(c)}
            onClick={() => goToStep(2, netKey)}
          >
            <span className="st-mk" aria-hidden="true">
              {c?.logo && <img src={c.logo} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
              <b>{markOf(c, netKey)}</b>
            </span>
            {(c?.label || netKey).replace(" (Vodafone)", "")}
          </button>
        );
      })}
      <button
        role="tab"
        aria-selected={step === "checker"}
        className={`st-chip ${step === "checker" ? "on" : ""}`}
        style={tileVars(CHECKERS_TILE)}
        onClick={() => setStep("checker")}
      >
        <span className="st-mk" aria-hidden="true" style={{ fontSize: 13 }}>{CHECKERS_TILE.emoji}</span>
        Checkers
      </button>
    </div>
  );

  return (
    <div style={styles.container}>
      <style>{STORE_CSS}</style>

      {/* HEADER */}
      <header className="st-head">
        <div className="st-head-row">
          <img
            className="st-head-logo"
            src={store.logo || asset("evosdata.png")}
            alt={`${store.agent_name} logo`}
            onError={(e) => { e.target.src = asset("evosdata.png"); }}
          />
          <div style={{ minWidth: 0 }}>
            <h1 className="st-head-name">{store.agent_name}'s Store</h1>
            <div className="st-head-live"><i />Store online. Data bundles and result checkers.</div>
          </div>
        </div>
        <div className="st-trust">
          <span>Secure payment</span>
          <span>Fast delivery</span>
          <span>Order tracking</span>
        </div>
      </header>

      <div style={styles.wrapper}>

        {/* ============ STEP 0 — LANDING: NETWORKS + CHECKERS GRID ============ */}
        {step === 0 && (
          <div>
            <h2 className="st-pick">Choose a network</h2>
            <LaneStrip />

            <div className="st-strips">
              {availableNetworks.map((netKey) => {
                const c = cfgFor(netKey);
                const items = (store.prices || []).filter((p) => p.network === netKey);
                const open = items.filter((p) => p.in_stock !== false);
                const from = open.length ? Math.min(...open.map((p) => Number(p.final_price))) : null;
                return (
                  <button
                    key={netKey}
                    className="st-strip"
                    style={tileVars(c)}
                    onClick={() => goToStep(2, netKey)}
                  >
                    <span className="st-mk" aria-hidden="true">
                      {c?.logo && <img src={c.logo} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
                      <b>{markOf(c, netKey)}</b>
                    </span>
                    <span className="mid">
                      <span className="nm">{c?.label || netKey}</span>
                      <span className="price">
                        {from === null ? "Sold out right now" : <>from <b>GH₵ {from.toFixed(2)}</b></>}
                      </span>
                    </span>
                    {c?.tag && <span className="pill">{c.tag}</span>}
                    <span className="go" aria-hidden="true">
                      <svg width="8" height="14" viewBox="0 0 8 14"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                  </button>
                );
              })}

              {/* Result checkers sit in the same list */}
              <button className="st-strip" style={tileVars(CHECKERS_TILE)} onClick={() => setStep("checker")}>
                <span className="st-mk" aria-hidden="true" style={{ fontSize: 24 }}>{CHECKERS_TILE.emoji}</span>
                <span className="mid">
                  <span className="nm">{CHECKERS_TILE.label}</span>
                  {checkerProducts.length > 0 && (
                    <span className="price">from <b>GH₵ {Math.min(...checkerProducts.map((p) => Number(p.final_price))).toFixed(2)}</b></span>
                  )}
                </span>
                <span className="pill">{CHECKERS_TILE.desc}</span>
                <span className="go" aria-hidden="true">
                  <svg width="8" height="14" viewBox="0 0 8 14"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
              </button>
            </div>

            <button className="st-track" onClick={handleTrackOrder}>
              <span>
                <span className="t1">Track my order</span>
                <span className="t2">Check an order with your phone number</span>
              </span>
              <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <p className="st-powered">Powered by EVOS HUB</p>
          </div>
        )}

        {/* ============ STEP 2 — BUNDLES ============ */}
        {step === 2 && (
          <div style={styles.box}>
            {categoryBar}

            <p style={styles.stepLabel}>Pick a Bundle</p>

            {bundles.length === 0 && (
              <div style={{ textAlign: "center", padding: "30px 0 10px" }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>📭</div>
                <p style={{ color: "#6c7a8f", fontSize: 14, margin: 0 }}>No bundles available.</p>
              </div>
            )}

            <div className="st-list" style={tileVars(cfg)}>
              {bundles.map((item, i) => {
                const soldOut = item.in_stock === false;
                return (
                  <button
                    key={i}
                    className="st-row"
                    disabled={soldOut}
                    onClick={() => { if (!soldOut) setSelected(item); }}
                  >
                    <span className="top">
                      <span className="st-mk" aria-hidden="true">
                        {cfg.logo && <img src={cfg.logo} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
                        <b>{markOf(cfg, network)}</b>
                      </span>
                      {networkLabel.replace(" (Vodafone)", "")}
                    </span>
                    <span className="st-size">{item.bundle}</span>
                    {soldOut
                      ? <span className="st-out">Out of stock</span>
                      : <span className="st-price">GH₵ {Number(item.final_price).toFixed(2)}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ============ STEP "checker" — RESULT CHECKERS ============ */}
        {step === "checker" && (
          <div style={styles.box}>
            {categoryBar}

            <p style={styles.stepLabel}>Pick a Result Checker</p>

            {checkerProducts.length === 0 && (
              <div style={{ textAlign: "center", padding: "30px 0 10px" }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>📭</div>
                <p style={{ color: "#6c7a8f", fontSize: 14, margin: 0 }}>No checkers available.</p>
              </div>
            )}

            <div className="st-list">
              {checkerProducts.map((item, i) => {
                const c = CHECKER_CONFIG[item.checker_type] || {
                  label: item.checker_type, emoji: "🎫", desc: "", ...FALLBACK_TILE,
                };
                return (
                  <button key={i} className="st-row" style={tileVars(c)} onClick={() => setCheckerSelected(item)}>
                    <span className="top">
                      <span className="st-mk" aria-hidden="true" style={{ fontSize: 13 }}>{c.emoji}</span>
                      {c.label}
                    </span>
                    <span className="st-size">GH₵ {Number(item.final_price).toFixed(2)}</span>
                    <span className="st-sub">{c.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {/* CONFIRM MODAL */}
      {selected && (
        <ConfirmModal
          selected={selected}
          networkLabel={networkLabel}
          networkCfg={cfg}
          processing={processing}
          onClose={() => { if (!processing) setSelected(null); }}
          onConfirm={placeOrder}
        />
      )}

      {/* CHECKER CONFIRM MODAL */}
      {checkerSelected && (
        <CheckerConfirmModal
          selected={checkerSelected}
          checkerCfg={CHECKER_CONFIG[checkerSelected.checker_type]}
          processing={processing}
          onClose={() => { if (!processing) setCheckerSelected(null); }}
          onConfirm={placeCheckerOrder}
        />
      )}

      {/* TRACK ORDER MODAL — replaces the old redirect to /eta-track */}
      {trackOpen && (
        <TrackModal onClose={() => setTrackOpen(false)} />
      )}

      {/* FLOATING SUPPORT */}
      {/* The agent's own support contacts, when they set any; otherwise the EVOS ones. */}
      <FloatingSupport open={chatOpen} setOpen={setChatOpen} btnStyle={styles.floatBtn} popup={<>
        {chatOpen && (
          <div style={styles.chatPopup}>
            <div style={styles.chatHeader}>
              <span style={{ fontWeight: 800, fontSize: 14, color: "#e5e7eb" }}>{hasOwn ? `💬 Support from ${store.agent_name}` : "💬 EVOS Support"}</span>
              <button style={styles.chatClose} onClick={() => setChatOpen(false)}>✕</button>
            </div>
            <p style={styles.chatMsg}>Hi! How can we help you? Choose an option 👇</p>
            <div style={styles.chatOptions}>
              {hasOwn ? (<>
                {wa && (
                  <button style={styles.chatOption} onClick={() => window.open(`https://wa.me/233${wa.slice(1)}`, "_blank")}>
                    💬 WhatsApp chat · {wa}
                  </button>
                )}
                {ph && (
                  <button style={styles.chatOption} onClick={() => { window.location.href = `tel:${ph}`; }}>
                    📞 Call us · {ph}
                  </button>
                )}
                {em && (
                  <button style={styles.chatOption} onClick={() => { window.location.href = `mailto:${em}`; }}>
                    📧 Email · {em}
                  </button>
                )}
              </>) : (<>
              <button style={styles.chatOption}
                onClick={() => window.open("https://wa.me/233537314125", "_blank")}>
                💬 WhatsApp Chat
              </button>
              <button style={styles.chatOption}
                onClick={() => window.open("https://whatsapp.com/channel/0029VaTrnsZEgGfFXkIcjt1M", "_blank")}>
                👥 Community
              </button>
              <button style={styles.chatOption}
                onClick={() => window.location.href = "mailto:support@evoshub.xyz"}>
                📧 Email Support
              </button>
              </>)}
            </div>
          </div>
        )}</>} />

    </div>
  );
}

const styles = {
  container: { padding: "28px 18px 80px", minHeight: "auto", fontFamily: "ui-sans-serif, system-ui, Arial", color: "#e5e7eb" },
  centerWrap: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh", textAlign: "center", padding: 24, color: "#e5e7eb" },
  hero: {
    position: "relative", overflow: "hidden", maxWidth: 480, margin: "0 auto 18px",
    padding: "18px 16px 14px", borderRadius: 24,
    background: "linear-gradient(160deg, rgba(34,44,60,0.95), rgba(16,22,32,0.95))",
    border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
  },
  heroGlow: {
    position: "absolute", top: -60, right: -40, width: 200, height: 200, borderRadius: "50%",
    background: "radial-gradient(circle, rgba(255,176,32,0.28), rgba(255,176,32,0) 70%)", pointerEvents: "none",
  },
  heroRow: { position: "relative", display: "flex", alignItems: "center", gap: 14, marginBottom: 14 },
  storeLogo: {
    width: 64, height: 64, objectFit: "contain", borderRadius: 18, flexShrink: 0,
    background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", padding: 7,
  },
  heroBadge: { display: "inline-flex", alignItems: "center", gap: 6, padding: "3px 10px", borderRadius: 50, background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)", color: "#4ade80", fontSize: 11, fontWeight: 800, marginBottom: 6, letterSpacing: "0.3px" },
  liveDot: { width: 7, height: 7, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 8px #22c55e" },
  title: { fontSize: "clamp(20px, 5vw, 26px)", fontWeight: 900, color: "#f4f6f9", margin: "0 0 4px", lineHeight: 1.15, wordBreak: "break-word" },
  sub: { fontSize: 12.5, color: "#8b98ab", margin: 0, fontWeight: 600, lineHeight: 1.4 },
  heroChips: { position: "relative", display: "flex", gap: 6, flexWrap: "wrap" },
  catBar: { display: "flex", gap: 8, overflowX: "auto", paddingBottom: 6, marginBottom: 14, scrollbarWidth: "none" },
  catChip: { display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0, padding: "8px 14px", borderRadius: 50, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#b3bece", fontSize: 13, fontWeight: 800, cursor: "pointer" },
  catLogo: { width: 18, height: 18, objectFit: "contain", borderRadius: "50%", background: "#fff" },
  bundleBar: { position: "absolute", top: 0, left: 14, right: 14, height: 3, borderRadius: "0 0 4px 4px", opacity: 0.9 },
  bundleBtn: { marginTop: 4, width: "100%", padding: "7px 0", borderRadius: 10, fontSize: 12, fontWeight: 900, letterSpacing: "0.3px" },
  progressWrap: { display: "flex", justifyContent: "center", alignItems: "center", position: "relative", maxWidth: 340, margin: "0 auto 24px" },
  progressItem: { display: "flex", flexDirection: "column", alignItems: "center", gap: 6, flex: 1, position: "relative", zIndex: 1 },
  progressDot: { width: 34, height: 34, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, transition: "all 0.35s" },
  progressLabel: { fontSize: 11, fontWeight: 700, transition: "color 0.3s" },
  progressLine: { position: "absolute", top: 17, left: "16%", right: "16%", height: 2, background: "rgba(255,255,255,0.08)", zIndex: 0 },
  wrapper: { maxWidth: 480, margin: "0 auto" },
  box: { background: "rgba(22,30,41,0.9)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", padding: "24px 20px", borderRadius: 22, border: "1px solid rgba(255,255,255,0.07)", boxShadow: "0 25px 60px rgba(0,0,0,0.4)" },
  stepLabel: { fontSize: 12, color: "#ffb020", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.8px", margin: "0 0 18px" },
  landingGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: 12,
    marginBottom: 20,
  },
  landingTile: {
    borderRadius: 18,
    padding: "16px 12px",
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    textAlign: "center",
    position: "relative",
    aspectRatio: "1 / 1",
    transition: "transform 0.15s",
  },
  landingTag: {
    position: "absolute", top: 8, right: 8, fontSize: 9, fontWeight: 800,
    padding: "2px 7px", borderRadius: 50, letterSpacing: "0.4px", textTransform: "uppercase",
  },
  landingLogoWrap: {
    width: 52, height: 52, display: "flex", alignItems: "center", justifyContent: "center",
    borderRadius: "50%", background: "rgba(255,255,255,0.9)", marginBottom: 2,
    boxShadow: "0 2px 10px rgba(0,0,0,0.25)", flexShrink: 0,
  },
  landingLogo: { width: 34, height: 34, objectFit: "contain" },
  landingName: { fontWeight: 800, fontSize: 14, lineHeight: 1.2 },
  landingDesc: { fontSize: 10.5, color: "#8b98ab", fontWeight: 600, marginTop: -4 },
  networkName: { fontWeight: 800, fontSize: 16, flex: 1 },
  infoRow: { display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", marginBottom: 16 },
  infoChip: { fontSize: 11, color: "#6c7a8f", fontWeight: 700, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", padding: "4px 10px", borderRadius: 50 },
  trackBtn: { width: "100%", padding: "12px", borderRadius: 14, background: "rgba(255,176,32,0.1)", border: "1px solid rgba(255,176,32,0.25)", color: "#ffb020", fontWeight: 800, fontSize: 14, cursor: "pointer" },
  backBtn: { background: "rgba(255,255,255,0.06)", border: "none", color: "#ffb020", fontSize: 13, fontWeight: 800, cursor: "pointer", padding: "6px 14px", borderRadius: 50, marginBottom: 16, display: "inline-block" },
  networkPill: { display: "inline-flex", alignItems: "center", gap: 8, padding: "7px 18px", borderRadius: 50, fontSize: 13, fontWeight: 900, marginBottom: 20 },
  networkPillLogo: { width: 20, height: 20, objectFit: "contain", borderRadius: "50%", background: "#fff" },
  bundleGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
  bundleCard: { position: "relative", overflow: "hidden", background: "linear-gradient(180deg, rgba(24,32,45,0.9), rgba(11,16,23,0.8))", borderRadius: 16, padding: "20px 12px 12px", cursor: "pointer", textAlign: "center", transition: "transform 0.15s", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 },
  bundleSize: { fontWeight: 900, fontSize: 20, color: "#f4f6f9" },
  bundlePrice: { fontWeight: 900, fontSize: 17 },
  bundleCta: { fontSize: 11, fontWeight: 800, opacity: 0.7 },
  productTypeEmoji: { fontSize: 32, marginBottom: 2 },
  productTypeDesc: { fontSize: 12, color: "#8b98ab", fontWeight: 600 },
  checkerGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
  checkerCard: { borderRadius: 16, padding: "18px 14px 14px", cursor: "pointer", textAlign: "center", transition: "transform 0.15s", display: "flex", flexDirection: "column", alignItems: "center", gap: 6 },
  floatWrap: { position: "fixed", bottom: "calc(var(--dock, 0px) + 20px)", right: 16, zIndex: 9999, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 10 },
  chatPopup: { background: "#161e29", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 18, padding: 18, width: 270, boxShadow: "0 8px 40px rgba(0,0,0,0.5)" },
  chatHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  chatClose: { background: "none", border: "none", color: "#8b98ab", cursor: "pointer", fontSize: 14, fontWeight: 800 },
  chatMsg: { fontSize: 13, color: "#b3bece", lineHeight: 1.55, margin: "0 0 12px" },
  chatOptions: { display: "flex", flexDirection: "column", gap: 8 },
  chatOption: { padding: "10px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)", color: "#e5e7eb", fontSize: 13, fontWeight: 700, cursor: "pointer", textAlign: "left" },
  floatBtn: { width: 54, height: 54, borderRadius: "50%", background: "linear-gradient(135deg, #25D366, #128C7E)", border: "none", color: "white", fontSize: 22, cursor: "pointer", boxShadow: "0 4px 20px rgba(37,211,102,0.45)", display: "flex", alignItems: "center", justifyContent: "center" },
};

const modal = {
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 1000 },
  box: { width: "100%", maxWidth: 480, background: "#161e29", borderRadius: "24px 24px 0 0", padding: "22px 20px 36px", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 -8px 40px rgba(0,0,0,0.5)", fontFamily: "ui-sans-serif, system-ui, Arial", maxHeight: "88vh", overflowY: "auto" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  headerLabel: { fontWeight: 900, fontSize: 16, color: "#f4f6f9" },
  closeBtn: { background: "rgba(255,255,255,0.08)", border: "none", color: "#b3bece", fontSize: 13, cursor: "pointer", padding: "6px 10px", borderRadius: 50, fontWeight: 800 },
  summary: { borderRadius: 16, padding: "10px 16px", marginBottom: 18 },
  summaryHeader: { display: "flex", alignItems: "center", gap: 8, marginBottom: 10, paddingBottom: 8, borderBottom: "1px solid rgba(255,255,255,0.06)" },
  summaryRow: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" },
  summaryLabel: { fontSize: 12, color: "#8b98ab", fontWeight: 600 },
  summaryValue: { fontSize: 14, fontWeight: 700, color: "#e5e7eb" },
  label: { display: "block", fontSize: 12, color: "#8b98ab", fontWeight: 800, marginBottom: 6 },
  input: { width: "100%", padding: "13px 14px", borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(11,16,23,0.75)", color: "#fff", fontSize: 14, fontWeight: 600, marginBottom: 14, boxSizing: "border-box", outline: "none" },
  checkRow: { display: "flex", alignItems: "flex-start", background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)", padding: "12px 14px", borderRadius: 14, marginBottom: 18, cursor: "pointer" },
  checkText: { fontSize: 12, color: "#b3bece", lineHeight: 1.55, fontWeight: 600 },
  buyBtn: { width: "100%", padding: 15, borderRadius: 16, border: "none", background: "linear-gradient(135deg, #22c55e, #16a34a)", color: "white", fontWeight: 900, fontSize: 15, cursor: "pointer", boxShadow: "0 6px 24px rgba(34,197,94,0.3)", marginBottom: 10 },
  secureNote: { textAlign: "center", fontSize: 12, color: "#6c7a8f", margin: 0, fontWeight: 600 },

  verifyOverlay: {
    position: "fixed", inset: 0, background: "rgba(11,16,23,0.75)",
    backdropFilter: "blur(2px)", display: "flex",
    alignItems: "center", justifyContent: "center", zIndex: 2000,
  },
  verifyPopup: {
    background: "#161e29", border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 20, padding: "28px 32px", textAlign: "center",
    boxShadow: "0 20px 60px rgba(0,0,0,0.5)", maxWidth: 280,
  },
  verifySpinner: {
    width: 34, height: 34, margin: "0 auto 14px", borderRadius: "50%",
    border: "3px solid rgba(255,176,32,0.2)", borderTopColor: "#ffb020",
    animation: "evos-spin 0.8s linear infinite",
  },
  verifyPopupText: { fontSize: 15, fontWeight: 800, color: "#f4f6f9", margin: "0 0 4px" },
  verifyPopupSub: { fontSize: 12, color: "#8b98ab", margin: 0 },
  verifyPopupActions: {
    display: "flex", flexDirection: "column", gap: 8, marginTop: 18,
  },
  verifyPopupProceedBtn: {
    background: "linear-gradient(135deg, #ffb020, #f59300)", color: "#fff",
    border: "none", borderRadius: 12, padding: "12px 16px",
    fontSize: 14, fontWeight: 800, cursor: "pointer",
  },
  verifyPopupCancelBtn: {
    background: "transparent", color: "#b3bece",
    border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12,
    padding: "10px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer",
  },
};

// =========================
// TRACK MODAL STYLES
// =========================
const trackStyles = {
  searchRow: { display: "flex", gap: 10, marginBottom: 14 },
  searchInput: {
    flex: 1, padding: "13px 14px", borderRadius: 14,
    border: "1px solid rgba(255,255,255,0.08)", background: "rgba(11,16,23,0.75)",
    color: "#fff", fontSize: 14, fontWeight: 600, boxSizing: "border-box", outline: "none",
  },
  searchBtn: {
    padding: "13px 20px", borderRadius: 14, border: "none",
    background: "linear-gradient(135deg,#ffb020,#f59300)", color: "#000",
    fontWeight: 900, fontSize: 14, cursor: "pointer", flexShrink: 0,
  },
  errorBox: {
    background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)",
    color: "#f87171", padding: "12px 14px", borderRadius: 10, fontSize: 13, marginBottom: 14,
  },
  resultsWrap: { display: "flex", flexDirection: "column", gap: 14 },
  card: {
    background: "rgba(11,16,23,0.6)", borderRadius: 18, padding: "18px 16px",
    border: "1px solid rgba(255,255,255,0.07)",
  },
  statusBadge: { display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", borderRadius: 10, marginBottom: 16 },
  statusIcon: { fontSize: 18 },
  statusLabel: { fontWeight: 800, fontSize: 14 },
  detailGrid: {
    background: "rgba(22,30,41,0.6)", borderRadius: 12, padding: "4px 14px",
    marginBottom: 14, border: "1px solid rgba(255,255,255,0.05)",
  },
  detailRow: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.05)",
  },
  detailLabel: { fontSize: 12, color: "#8b98ab" },
  detailVal: { fontSize: 13, fontWeight: 600, color: "#e5e7eb" },
  etaBox: { padding: "10px 14px", borderRadius: 10 },
  etaText: { fontSize: 12, margin: 0, lineHeight: 1.55, fontWeight: 500 },
  emptyNote: { textAlign: "center", color: "#6c7a8f", fontSize: 13, fontWeight: 600, margin: "10px 0 0" },
};
