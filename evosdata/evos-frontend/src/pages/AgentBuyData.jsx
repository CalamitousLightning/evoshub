import { useEffect, useState, useRef } from "react";

import { smartFetch } from "../config";
import { asset } from "../lib/basePath";
import { isGhanaPhone, toGhanaPhone, GHANA_ONLY_MSG } from "../lib/ghanaPhone";

// Same colours and logo files as the Shop page and the store page.
const NETWORK_CONFIG = {
  MTN: { label: "MTN", logo: asset("images/mtn.png"), color: "#FFCC00", tile: "#FFCC00", ink: "#16130a", mark: "MTN", tag: "Most Popular",
    bg: "linear-gradient(135deg, rgba(255,193,7,0.18), rgba(255,193,7,0.06))", border: "rgba(255,193,7,0.4)" },
  Telecel: { label: "Telecel (Vodafone)", logo: asset("images/telecel.png"), color: "#FF5A5A", tile: "#FF5A5A", ink: "#ffffff", mark: "t", tag: "Reliable",
    bg: "linear-gradient(135deg, rgba(239,68,68,0.18), rgba(239,68,68,0.06))", border: "rgba(239,68,68,0.4)" },
  AirtelTigo: { label: "AirtelTigo", logo: asset("images/airteltigo.png"), color: "#4D9AFF", tile: "#4D9AFF", ink: "#ffffff", mark: "at", tag: "Affordable",
    bg: "linear-gradient(135deg, rgba(77,154,255,0.18), rgba(77,154,255,0.06))", border: "rgba(77,154,255,0.4)" },
};
// Live data may send "AIRTELTIGO" / "TELECEL" in capitals, so match ignoring case.
const cfgFor = (k) => {
  const n = String(k || "").toLowerCase().replace(/[^a-z]/g, "");
  const key = Object.keys(NETWORK_CONFIG).find((x) => x.toLowerCase() === n);
  return key ? NETWORK_CONFIG[key] : undefined;
};
const FALLBACK_NET = { label: "", logo: null, color: "#8b98ab", tile: "#6b7a90", ink: "#ffffff", mark: "", tag: "", bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.1)" };

// Round logo badge; falls back to a short mark if the image is missing.
function NetMark({ cfg, name, size = 52 }) {
  const c = cfg || FALLBACK_NET;
  const [bad, setBad] = useState(false);
  const mark = c.mark || String(name || "?").slice(0, 2).toLowerCase();
  return (
    <span style={{ width: size * 1.3, height: size, borderRadius: 12, background: "#fff", display: "grid", placeItems: "center", overflow: "hidden", flexShrink: 0, boxShadow: "0 2px 10px rgba(0,0,0,.22)" }}>
      {c.logo && !bad
        ? <img src={c.logo} alt="" onError={() => setBad(true)} style={{ width: "100%", height: "100%", objectFit: "contain", padding: 4, boxSizing: "border-box" }} />
        : <b style={{ color: "#1a2230", fontSize: size * 0.3 }}>{mark}</b>}
    </span>
  );
}

// =========================
// CONFIRM MODAL
// =========================
function ConfirmModal({ bundle, network, cfg, walletBalance, onClose, onConfirm, processing }) {
  const [phone, setPhone] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [verifyInfo, setVerifyInfo] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyTimedOut, setVerifyTimedOut] = useState(false); // watchdog: unblocks Confirm if check is slow
  const [showVerifyResult, setShowVerifyResult] = useState(false); // popup stays up until the user proceeds or cancels
  const resultTimerRef = useRef(null);

  const cost = Number(bundle.cost_price);
  const hasFunds = walletBalance >= cost;
  const phoneOk = isGhanaPhone(phone);
  const canSubmit = phoneOk && accepted && !processing && hasFunds;

  // Informational-only MTN pre-check — never blocks the purchase, just warns.
  // Bounded to 12s (backend caps its own DataMart call at ~9s worst case,
  // see main.py) so this can
  // never hang indefinitely. Fired once, on Confirm (see handleConfirmClick)
  // rather than as-you-type, so the scarce 2-checks/minute vendor quota is
  // spent on real purchase attempts instead of being burned by keystrokes.
  const checkNumber = async (num) => {
    if (String(network).toUpperCase() !== "MTN" || !isGhanaPhone(num)) return null;
    setVerifying(true);
    setVerifyTimedOut(false);
    if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
    setShowVerifyResult(false);
    try {
      const controller = new AbortController();
      // Backend's own DataMart call can take up to ~9s worst case (see
      // main.py), so this needs real margin above that.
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
      // this is no longer a passive toast, it's the gate before purchase.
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
  // flash the popup away and briefly re-enable Confirm mid-check.
  useEffect(() => {
    if (!verifying) return;
    const t = setTimeout(() => setVerifyTimedOut(true), 13000);
    return () => clearTimeout(t);
  }, [verifying]);

  // True only while the Confirm button should stay hidden behind the popup.
  const checkingBlocking = verifying && !verifyTimedOut;

  // Confirm tap: for MTN, run the check and stop — the popup shows the
  // outcome with its own Proceed button so the agent always sees the
  // status before the purchase actually fires. Other networks skip
  // straight through since DataMart's check only exists for MTN.
  const handleConfirmClick = async () => {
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
          <span style={modal.headerLabel}>Confirm purchase</span>
          <button style={modal.closeBtn} onClick={onClose} disabled={processing}>✕</button>
        </div>

        {/* Order summary */}
        <div style={{
          ...modal.summary,
          background: cfg?.bg || "rgba(255,255,255,0.04)",
          border: `1px solid ${cfg?.border || "rgba(255,255,255,0.08)"}`,
        }}>
          <div style={modal.summaryHeader}>
            <NetMark cfg={cfg} name={network} size={30} />
            <span style={{ fontWeight: 900, fontSize: 14, color: cfg?.color }}>Order summary</span>
          </div>
          {[
            { label: "Network", value: cfg?.label || network, color: cfg?.color },
            { label: "Bundle", value: bundle.bundle, color: "#f4f6f9" },
            { label: "Cost (base price)", value: `GH₵ ${cost.toFixed(2)}`, color: "#22c55e", big: true },
          ].map((row, i) => (
            <div key={i} style={{ ...modal.summaryRow, borderBottom: i < 2 ? "1px solid rgba(255,255,255,0.05)" : "none" }}>
              <span style={modal.summaryLabel}>{row.label}</span>
              <span style={{ ...modal.summaryValue, color: row.color, fontSize: row.big ? 20 : 14, fontWeight: row.big ? 900 : 700 }}>
                {row.value}
              </span>
            </div>
          ))}
        </div>

        {/* Wallet check */}
        <div style={{
          ...modal.walletRow,
          background: hasFunds ? "rgba(34,197,94,0.07)" : "rgba(239,68,68,0.08)",
          border: `1px solid ${hasFunds ? "rgba(34,197,94,0.25)" : "rgba(239,68,68,0.3)"}`,
        }}>
          <span style={{ fontSize: 13, color: hasFunds ? "#86efac" : "#fca5a5", fontWeight: 700 }}>
            {hasFunds ? "💰" : "⚠️"} Wallet Balance:
            <strong style={{ color: hasFunds ? "#22c55e" : "#ef4444", marginLeft: 6 }}>
              GH₵ {walletBalance.toFixed(2)}
            </strong>
          </span>
          {!hasFunds && (
            <span style={{ fontSize: 11, color: "#f87171", fontWeight: 700 }}>
              Need GH₵ {(cost - walletBalance).toFixed(2)} more — please top up
            </span>
          )}
        </div>

        {/* Phone input */}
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
        {checkingBlocking && (
          <p style={modal.verifyChecking}>🔎 Checking number...</p>
        )}
        {!checkingBlocking && verifyInfo?.checked && verifyInfo?.recommendation === "activate_first" && (
          <p style={modal.verifyWarning}>⚠️ {verifyInfo.message}</p>
        )}
        {!checkingBlocking && verifyInfo?.checked && verifyInfo?.recommendation === "sell_any" && (
          <p style={modal.verifyGood}>✅ Number is active on MTN's network</p>
        )}

        {/* Confirm checkbox */}
        <label style={modal.checkRow}>
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            disabled={processing}
            style={{ marginRight: 8, accentColor: "#ffb020", width: 15, height: 15, flexShrink: 0, marginTop: 2 }}
          />
          <span style={modal.checkText}>
            I confirm this number is correct.{" "}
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
            onClick={handleConfirmClick}
            disabled={!canSubmit}
            style={{
              ...modal.buyBtn,
              opacity: canSubmit ? 1 : 0.4,
              cursor: canSubmit ? "pointer" : "not-allowed",
              background: hasFunds
                ? "linear-gradient(135deg, #22c55e, #16a34a)"
                : "linear-gradient(135deg, #ef4444, #b91c1c)",
            }}
          >
            {processing
              ? "⏳ Processing..."
              : !hasFunds
              ? "❌ Insufficient Balance"
              : `✅ Buy for GH₵ ${cost.toFixed(2)}`}
          </button>
        )}

        <p style={modal.note}>
          🔐 Amount deducted instantly from wallet · No Paystack fees
        </p>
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
                <button
                  onClick={() => setShowVerifyResult(false)}
                  style={modal.verifyPopupCancelBtn}
                >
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
                    : "Proceed with purchase"}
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
// MAIN PAGE
// =========================
export default function AgentBuyData({ user, setPage, authLoading }) {
  const [step, setStep] = useState(1); // 1=network, 2=bundles
  const [network, setNetwork] = useState("");
  const [bundles, setBundles] = useState([]);
  const [walletBalance, setWalletBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  // Redirect guard — wait for auth hydration before checking
  useEffect(() => {
    if (authLoading) return;
    if (!user) { setPage("login"); return; }
    if (user.role !== "agent" || user.agent_status !== "approved") {
      setPage("dashboard");
    }
  }, [user, authLoading, setPage]);

  // Load base prices + wallet
  useEffect(() => {
    if (authLoading || !user?.id) return;
    const load = async () => {
      try {
        setLoading(true);
        setError("");
        const agentToken = sessionStorage.getItem("agentToken");
        const [pricingRes, dashRes] = await Promise.all([
          smartFetch(`/agent/pricing/${user.id}`, {
            headers: { "X-Agent-Token": agentToken },
          }),
          smartFetch(`/agent/dashboard/${user.id}`, {
            headers: { "X-Agent-Token": agentToken },
          }),
        ]);
        const pricingData = await pricingRes.json();
        const dashData = await dashRes.json();

        const normalized = (pricingData.prices || []).map((item) => ({
          network: item.network,
          bundle: item.bundle,
          cost_price: Number(item.base_price || 0),
          in_stock: item.in_stock !== false,
        }));

        setBundles(normalized);
        setWalletBalance(Number(dashData.wallet_balance || 0));
      } catch (err) {
        console.error(err);
        setError("Failed to load data. Please refresh.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user, authLoading]);

  // Don't render until auth is confirmed — prevents redirect flash
  if (authLoading) return null;

  const availableNetworks = [...new Set(bundles.map((b) => b.network))];

  const networkBundles = bundles
    .filter((b) => b.network === network)
    .sort((a, b) => Number(a.cost_price) - Number(b.cost_price));

  const cfg = cfgFor(network) || FALLBACK_NET;

  // Place order via wallet deduction
  const placeOrder = async (phone) => {
    if (!selected || !user?.id) return;
    setProcessing(true);
    try {
      const agentToken = sessionStorage.getItem("agentToken");
      const res = await smartFetch(`/agent/buy-data`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Agent-Token": agentToken,
        },
        body: JSON.stringify({
          agent_id: user.id,
          network: selected.network,
          bundle: selected.bundle,
          phone_number: phone,
        }),
      });
      const data = await res.json();
      if (data.status === "success" || data.status === "created") {
        setSelected(null);
        setSuccessMsg(`✅ ${selected.bundle} sent to ${phone}!`);
        // Refresh wallet balance
        const dashRes = await smartFetch(`/agent/dashboard/${user.id}`, {
          headers: { "X-Agent-Token": agentToken },
        });
        const dashData = await dashRes.json();
        setWalletBalance(Number(dashData.wallet_balance || 0));
        setTimeout(() => setSuccessMsg(""), 5000);
      } else {
        alert(data.message || data.error || "Purchase failed. Please try again.");
      }
    } catch {
      alert("Network error. Please try again.");
    } finally {
      setProcessing(false);
    }
  };

  const cheapestOf = (key) => {
    const ins = bundles.filter((b) => b.network === key && b.in_stock !== false).map((b) => Number(b.cost_price));
    return ins.length ? Math.min(...ins) : null;
  };

  return (
    <div style={styles.container}>

      {/* HEADER */}
      <div style={styles.header}>
        <button style={styles.backBtn} onClick={() => step === 2 ? setStep(1) : setPage("agent-dashboard")} aria-label="Back">←</button>
        <div>
          <div style={styles.brand}>Buy data</div>
          <div style={styles.brandSub}>{step === 1 ? "Pick a network" : `${cfg.label || network}: pick a bundle`}</div>
        </div>
      </div>

      <div style={styles.main}>

        {/* WALLET */}
        <div style={styles.wallet}>
          <div>
            <div style={styles.walletLabel}>Wallet balance</div>
            <div style={styles.walletVal}>{loading && !error ? "--" : `GH₵ ${walletBalance.toFixed(2)}`}</div>
            <div style={styles.walletHint}>You pay base price. No markup.</div>
          </div>
          <button style={styles.walletBtn} onClick={() => setPage("agent-deposit")}>Top up</button>
        </div>

        {successMsg && <div style={styles.successToast}>{successMsg}</div>}
        {error && <div style={styles.errorBox}>⚠️ {error}</div>}

        {loading ? (
          <div style={styles.loadingWrap}>
            <style>{`@keyframes evos-spin { to { transform: rotate(360deg); } }`}</style>
            <div style={styles.spinner} />
            <p style={styles.loadingText}>Loading bundles...</p>
          </div>
        ) : (
          <>
            {/* STEP 1: NETWORK */}
            {step === 1 && (
              <div>
                <h2 style={styles.h2}>Choose a network</h2>
                {availableNetworks.length === 0 && !error && (
                  <p style={{ color: "#8b98ab", fontSize: 14 }}>No bundles are available right now.</p>
                )}
                <div style={styles.strips}>
                  {availableNetworks.map((netKey) => {
                    const c = cfgFor(netKey) || FALLBACK_NET;
                    const from = cheapestOf(netKey);
                    const count = bundles.filter((b) => b.network === netKey).length;
                    return (
                      <button
                        key={netKey}
                        style={{ ...styles.strip, background: c.tile, color: c.ink }}
                        onClick={() => { setNetwork(netKey); setStep(2); }}
                      >
                        <NetMark cfg={c} name={netKey} />
                        <span style={styles.stripMid}>
                          <span style={styles.stripName}>{(c.label || netKey).replace(" (Vodafone)", "")}</span>
                          <span style={styles.stripSub}>
                            {from === null ? "Sold out right now" : <>from <b style={styles.stripPrice}>GH₵ {from.toFixed(2)}</b></>}
                          </span>
                        </span>
                        <span style={styles.stripCount}>{count} {count === 1 ? "bundle" : "bundles"}</span>
                        <span style={{ ...styles.stripGo, background: c.ink, color: c.tile }} aria-hidden="true">›</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 2: BUNDLES */}
            {step === 2 && (
              <div>
                <div style={{ ...styles.netBanner, background: cfg.tile, color: cfg.ink }}>
                  <NetMark cfg={cfg} name={network} size={44} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.1 }}>{cfg.label || network}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.85, marginTop: 3 }}>{networkBundles.length} bundles at base price</div>
                  </div>
                  <button style={{ ...styles.changeBtn, color: cfg.ink, borderColor: cfg.ink }} onClick={() => setStep(1)}>Change</button>
                </div>

                {networkBundles.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "30px 0" }}>
                    <p style={{ color: "#8b98ab", fontSize: 14 }}>No bundles available.</p>
                  </div>
                ) : (
                  <div style={styles.bundleGrid}>
                    {networkBundles.map((item, i) => {
                      const soldOut = item.in_stock === false;
                      const canAfford = !soldOut && walletBalance >= Number(item.cost_price);
                      return (
                        <button
                          key={i}
                          disabled={!canAfford}
                          style={{ ...styles.bundleCard, opacity: canAfford ? 1 : 0.5, cursor: canAfford ? "pointer" : "not-allowed", borderTop: `4px solid ${canAfford ? cfg.tile : "#4b5666"}` }}
                          onClick={() => canAfford && setSelected(item)}
                        >
                          <span style={styles.bundleSize}>{item.bundle}</span>
                          <span style={{ ...styles.bundlePrice, color: canAfford ? "#f4f6f9" : "#8b98ab" }}>GH₵ {Number(item.cost_price).toFixed(2)}</span>
                          <span style={canAfford ? { ...styles.bundleCta, background: cfg.tile, color: cfg.ink } : styles.bundleOff}>
                            {canAfford ? "Buy" : soldOut ? "Out of stock" : "Top up to buy"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* CONFIRM MODAL */}
      {selected && (
        <ConfirmModal
          bundle={selected}
          network={network}
          cfg={cfg}
          walletBalance={walletBalance}
          processing={processing}
          onClose={() => { if (!processing) setSelected(null); }}
          onConfirm={placeOrder}
        />
      )}
    </div>
  );
}

// =========================
// STYLES
// =========================
const styles = {
  container: { minHeight: "auto", color: "#e5e7eb", fontFamily: "ui-sans-serif, system-ui, Arial" },

  header: { display: "flex", alignItems: "center", gap: 12, padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.06)", background: "rgba(22,30,41,0.92)", backdropFilter: "blur(12px)", position: "sticky", top: 0, zIndex: 100 },
  backBtn: { width: 38, height: 38, borderRadius: 12, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.05)", color: "#b3bece", fontSize: 17, cursor: "pointer", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" },
  brand: { fontSize: 17, fontWeight: 800, color: "#f4f6f9" },
  brandSub: { fontSize: 12, color: "#8b98ab", fontWeight: 600, marginTop: 1 },

  main: { maxWidth: 520, margin: "0 auto", padding: "18px 16px 80px" },

  wallet: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "16px 18px", marginBottom: 16, borderRadius: 20, background: "linear-gradient(135deg, #ffcf5a, #ffb020)", color: "#2a1c00" },
  walletLabel: { fontSize: 12, fontWeight: 700, opacity: 0.8 },
  walletVal: { fontSize: 28, fontWeight: 800, lineHeight: 1.15, margin: "2px 0", fontVariantNumeric: "tabular-nums" },
  walletHint: { fontSize: 12, fontWeight: 600, opacity: 0.75 },
  walletBtn: { padding: "11px 18px", borderRadius: 50, border: "none", background: "#2a1c00", color: "#ffcf5a", fontWeight: 800, fontSize: 14, cursor: "pointer", flexShrink: 0 },

  successToast: { background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.35)", color: "#86efac", padding: "13px 16px", borderRadius: 14, fontSize: 14, fontWeight: 700, marginBottom: 16, textAlign: "center" },
  errorBox: { background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", padding: "12px 16px", borderRadius: 12, fontSize: 14, marginBottom: 16 },
  loadingWrap: { textAlign: "center", padding: "50px 0" },
  spinner: { width: 34, height: 34, margin: "0 auto 14px", borderRadius: "50%", border: "3px solid rgba(255,176,32,0.2)", borderTopColor: "#ffb020", animation: "evos-spin 0.8s linear infinite" },
  loadingText: { fontSize: 15, color: "#8b98ab", fontWeight: 600 },

  h2: { fontSize: 20, fontWeight: 800, margin: "4px 0 14px", color: "#f4f6f9" },
  strips: { display: "grid", gap: 12 },
  strip: { position: "relative", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", gap: 14, textAlign: "left", minHeight: 88, padding: "14px", border: 0, borderRadius: 20, cursor: "pointer", boxShadow: "0 6px 18px rgba(0,0,0,.25)", fontFamily: "inherit" },
  stripMid: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 },
  stripName: { paddingTop: 2, fontSize: 20, fontWeight: 800, lineHeight: 1.1 },
  stripSub: { fontSize: 13, fontWeight: 700, opacity: 0.9, whiteSpace: "nowrap" },
  stripPrice: { fontSize: 18, fontWeight: 800, marginLeft: 2 },
  stripCount: { position: "absolute", top: 9, right: 14, fontSize: 10.5, fontWeight: 800, padding: "2px 8px", borderRadius: 50, background: "rgba(255,255,255,.92)", color: "#111", lineHeight: 1.5 },
  stripGo: { width: 32, height: 32, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 22, fontWeight: 800, flexShrink: 0, lineHeight: 1 },

  netBanner: { display: "flex", alignItems: "center", gap: 14, padding: "14px", borderRadius: 20, marginBottom: 14 },
  changeBtn: { background: "transparent", border: "1.5px solid", borderRadius: 50, padding: "6px 14px", fontWeight: 800, fontSize: 12.5, cursor: "pointer", flexShrink: 0, fontFamily: "inherit" },

  bundleGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
  bundleCard: { background: "#161e29", borderLeft: "1px solid rgba(255,255,255,0.07)", borderRight: "1px solid rgba(255,255,255,0.07)", borderBottom: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: "16px 12px 12px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, color: "#e5e7eb", fontFamily: "inherit" },
  bundleSize: { fontWeight: 800, fontSize: 22, color: "#f4f6f9" },
  bundlePrice: { fontWeight: 700, fontSize: 15, fontVariantNumeric: "tabular-nums" },
  bundleCta: { marginTop: 4, width: "100%", padding: "8px 0", borderRadius: 50, fontSize: 13, fontWeight: 800 },
  bundleOff: { marginTop: 4, fontSize: 11.5, fontWeight: 700, color: "#f87171" },
};

const modal = {
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 1000 },
  box: { width: "100%", maxWidth: 480, background: "#161e29", borderRadius: "24px 24px 0 0", padding: "22px 20px 40px", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 -8px 40px rgba(0,0,0,0.5)", fontFamily: "ui-sans-serif, system-ui, Arial" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  headerLabel: { fontWeight: 900, fontSize: 16, color: "#f4f6f9" },
  closeBtn: { background: "rgba(255,255,255,0.08)", border: "none", color: "#b3bece", fontSize: 13, cursor: "pointer", padding: "6px 10px", borderRadius: 50, fontWeight: 800 },
  summary: { borderRadius: 16, padding: "10px 16px", marginBottom: 14 },
  summaryHeader: { display: "flex", alignItems: "center", gap: 8, marginBottom: 10, paddingBottom: 8, borderBottom: "1px solid rgba(255,255,255,0.06)" },
  summaryRow: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0" },
  summaryLabel: { fontSize: 12, color: "#8b98ab", fontWeight: 600 },
  summaryValue: { fontSize: 14, fontWeight: 700, color: "#e5e7eb" },
  walletRow: { borderRadius: 12, padding: "10px 14px", marginBottom: 16, display: "flex", flexDirection: "column", gap: 4 },
  label: { display: "block", fontSize: 12, color: "#8b98ab", fontWeight: 800, marginBottom: 6 },
  input: { width: "100%", padding: "13px 14px", borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(11,16,23,0.75)", color: "#fff", fontSize: 14, fontWeight: 600, marginBottom: 14, boxSizing: "border-box", outline: "none" },
  verifyChecking: { fontSize: 12, color: "#8b98ab", margin: "-8px 0 14px", paddingLeft: 2 },
  verifyWarning: { fontSize: 12, color: "#f59e0b", margin: "-8px 0 14px", paddingLeft: 2, lineHeight: 1.5 },
  verifyGood: { fontSize: 12, color: "#22c55e", margin: "-8px 0 14px", paddingLeft: 2 },
  checkRow: { display: "flex", alignItems: "flex-start", background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)", padding: "12px 14px", borderRadius: 14, marginBottom: 18, cursor: "pointer" },
  checkText: { fontSize: 12, color: "#b3bece", lineHeight: 1.55, fontWeight: 600 },
  buyBtn: { width: "100%", padding: 15, borderRadius: 16, border: "none", color: "white", fontWeight: 900, fontSize: 15, cursor: "pointer", boxShadow: "0 6px 24px rgba(34,197,94,0.25)", marginBottom: 10, transition: "opacity 0.2s" },
  note: { textAlign: "center", fontSize: 11, color: "#6c7a8f", margin: 0, fontWeight: 600 },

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
