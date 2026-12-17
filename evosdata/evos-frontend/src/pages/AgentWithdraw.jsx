import { useEffect, useState } from "react";

import { smartFetch } from "../config";
import { asset } from "../lib/basePath";
import { isGhanaPhone, toGhanaPhone, GHANA_ONLY_MSG } from "../lib/ghanaPhone";
const NETWORKS = ["MTN", "TELECEL", "AIRTELTIGO"];
const NETWORK_LABELS = { MTN: "MTN", TELECEL: "Telecel", AIRTELTIGO: "AirtelTigo" };
// Same colours and logo files as Shop / store / Buy data.
const NET_STYLE = {
  MTN: { logo: asset("images/mtn.png"), tile: "#FFCC00", ink: "#16130a", mark: "MTN" },
  TELECEL: { logo: asset("images/telecel.png"), tile: "#FF5A5A", ink: "#ffffff", mark: "t" },
  AIRTELTIGO: { logo: asset("images/airteltigo.png"), tile: "#4D9AFF", ink: "#ffffff", mark: "at" },
};
const STEP_NAMES = ["Method", "Amount", "Details", "Confirm"];
const DEFAULT_FEE_PERCENT = 4; // fallback used only until /agent/withdraw/fee-info loads

// ── temporary provider availability flags ───────────────────────────
// Moolre is disabled for now — flip this back to true when it's ready.
const MOOLRE_ENABLED = false;

// ── withdrawal day restriction ───────────────────────────────────────
// Withdrawals are only allowed on Monday (1), Wednesday (3), and Thursday (4).
// getDay(): Sun=0, Mon=1, Tue=2, Wed=3, Thu=4, Fri=5, Sat=6
const ALLOWED_WITHDRAWAL_DAYS = [1, 3, 4];
const WITHDRAWAL_DAY_LABELS = "Mondays, Wednesdays & Thursdays";
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function isWithdrawalDayAllowed() {
  return ALLOWED_WITHDRAWAL_DAYS.includes(new Date().getDay());
}

export default function AgentWithdraw({ user, setPage }) {
  // ── step 1 = provider, 2 = amount, 3 = number+network, 4 = confirm ──
  const [step, setStep] = useState(1);

  const [provider, setProvider] = useState(""); // "paystack" | "moolre"
  const [amount, setAmount] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [network, setNetwork] = useState("");

  // resolved in step 4
  const [resolvedName, setResolvedName] = useState("");
  const [recipientCode, setRecipientCode] = useState(""); // returned by verify-account (Paystack)

  const [wallet, setWallet] = useState(0);
  const [feePercent, setFeePercent] = useState(DEFAULT_FEE_PERCENT);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState({ text: "", ok: false });
  const [done, setDone] = useState(false);
  const [receivedAmount, setReceivedAmount] = useState(0); // actual payout after fee, set on success
  const [showPolicy, setShowPolicy] = useState(false);

  const withdrawalAllowedToday = isWithdrawalDayAllowed();
  const todayName = DAY_NAMES[new Date().getDay()];

  // ── fee math helper ──────────────────────────────────────────────
  const feeFor = (amt) => {
    const a = Number(amt) || 0;
    const fee = Math.round(a * (feePercent / 100) * 100) / 100;
    const payout = Math.round((a - fee) * 100) / 100;
    return { fee, payout };
  };

  // ── load wallet + fee rate ───────────────────────────────────────
  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      try {
        const token = sessionStorage.getItem("agentToken");
        const res = await smartFetch(`/agent/dashboard/${user.id}`, {
          headers: { "X-Agent-Token": token },
        });
        const data = await res.json();
        setWallet(Number(data.wallet_balance || 0));
      } catch {
        /* silent */
      }
    })();

    (async () => {
      try {
        const res = await smartFetch(`/agent/withdraw/fee-info`);
        const data = await res.json();
        if (data?.fee_percent != null) setFeePercent(Number(data.fee_percent));
      } catch {
        /* silent — keep DEFAULT_FEE_PERCENT */
      }
    })();
  }, [user]);

  const say = (text, ok = false) => setMessage({ text, ok });
  const clear = () => setMessage({ text: "", ok: false });

  // ── safe fetch helper: never throws on non-2xx, always returns parsed data ──
  const safeFetch = async (path, options = {}) => {
    const res = await smartFetch(path, options);
    const text = await res.text();
    try {
      return { ok: res.ok, status: res.status, data: JSON.parse(text) };
    } catch {
      // backend returned HTML (500 page) or empty body
      console.error("Non-JSON response from", path, "→", text.slice(0, 200));
      return {
        ok: false,
        status: res.status,
        data: { error: `Server error (${res.status}) — check Supabase migration & backend deploy.` },
      };
    }
  };

  // ── step validators ────────────────────────────────────────────────
  const validateStep1 = () => {
    if (!withdrawalAllowedToday) {
      say(`Withdrawals are only available on ${WITHDRAWAL_DAY_LABELS}. Please come back on the next available day.`);
      return false;
    }
    if (!provider) { say("Choose a withdrawal method to continue."); return false; }
    return true;
  };

  const validateStep2 = () => {
    const amt = Number(amount);
    if (!amt || amt <= 0) { say("Enter a valid amount."); return false; }
    if (amt < 5)          { say("Minimum withdrawal is GH₵ 5."); return false; }
    if (amt > wallet)     { say("Amount exceeds your available balance."); return false; }
    return true;
  };

  const validateStep3 = () => {
    const cleaned = mobileNumber.replace(/[\s\-()]/g, "");
    if (!network)              { say("Select your mobile money network."); return false; }
    if (!isGhanaPhone(cleaned)) { say(GHANA_ONLY_MSG); return false; }
    return true;
  };

  // ── step 3 → 4: verify account name ───────────────────────────────
  const verifyAccount = async () => {
    if (!withdrawalAllowedToday) {
      say(`Withdrawals are only available on ${WITHDRAWAL_DAY_LABELS}.`);
      return;
    }
    if (!validateStep3()) return;

    // Moolre has no name-lookup — skip directly to confirm
    if (provider === "moolre") {
      setResolvedName("");
      setRecipientCode("");
      setStep(4);
      clear();
      return;
    }

    setVerifying(true);
    clear();
    try {
      const token = sessionStorage.getItem("agentToken");
      const { data } = await safeFetch(`/agent/withdraw/verify-account`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Agent-Token": token },
        body: JSON.stringify({
          agent_id: user.id,
          mobile_number: mobileNumber.replace(/[\s\-()]/g, ""),
          network,
          provider,
        }),
      });

      if (data.status !== "success") {
        // If Paystack can't verify, still let agent proceed — they accepted the risk warning
        setResolvedName("");
        setRecipientCode("");
        setStep(4);
        say(data.message || "Account name could not be verified. Confirm only if you are sure the number is correct.");
      } else {
        setResolvedName(data.account_name || "");
        setRecipientCode(data.recipient_code || "");
        setStep(4);
        clear();
      }
    } catch (err) {
      console.error("verifyAccount error:", err);
      say("Could not reach the server. Check your connection and try again.");
    } finally {
      setVerifying(false);
    }
  };

  // ── final withdraw ─────────────────────────────────────────────────
  const withdraw = async () => {
    if (!withdrawalAllowedToday) {
      say(`Withdrawals are only available on ${WITHDRAWAL_DAY_LABELS}.`);
      return;
    }
    setLoading(true);
    clear();
    try {
      const token = sessionStorage.getItem("agentToken");
      const { ok, status, data } = await safeFetch(`/agent/withdraw`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Agent-Token": token },
        body: JSON.stringify({
          agent_id: user.id,
          amount: Number(amount),
          mobile_number: mobileNumber.replace(/[\s\-()]/g, ""),
          network,
          account_name: resolvedName,
          provider,
        }),
      });

      if (data.status === "success") {
        // Wallet is always debited the FULL amount the agent typed — the fee
        // is taken out of what actually gets sent out, not out of the wallet
        // twice. Prefer the payout_amount the backend computed; fall back to
        // a local calculation if it's ever missing.
        const payout = data.payout_amount != null ? Number(data.payout_amount) : feeFor(amount).payout;
        setWallet((p) => p - Number(amount));
        setReceivedAmount(payout);
        setDone(true);
        say(data.message || "Transfer initiated. Funds will arrive shortly.", true);
      } else {
        // Show the real error so the agent knows exactly what went wrong
        const errText = data.error || data.message || data.detail || `Request failed (HTTP ${status})`;
        say(errText);
        console.error("Withdraw API error:", status, data);
      }
    } catch (err) {
      console.error("Withdraw fetch error:", err);
      say("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setStep(1); setProvider(""); setAmount(""); setMobileNumber("");
    setNetwork(""); setResolvedName(""); setRecipientCode("");
    setDone(false); setReceivedAmount(0); clear();
  };

  // ── shared styles ──────────────────────────────────────────────────
  const S = styles;
  const { fee: previewFee, payout: previewPayout } = feeFor(amount);


  const sty = (n) => NET_STYLE[n] || { logo: null, tile: "#6b7a90", ink: "#fff", mark: "?" };
  const stepTitle = STEP_NAMES[step - 1];

  // ── success screen ─────────────────────────────────────────────────
  if (done) {
    return (
      <div style={S.container}>
        <div style={S.successWrap}>
          <div style={S.successIcon}>✓</div>
          <h2 style={S.successTitle}>Transfer initiated</h2>
          <p style={S.successSub}>
            {message.text && !/^transfer initiated\.?$/i.test(message.text.trim().split(/[.!]\s/)[0]) ? message.text : <>GH₵ {receivedAmount.toFixed(2)} is on its way to {mobileNumber}. Funds usually arrive within minutes.</>}
          </p>
          <div style={S.receipt}>
            <Row label="Taken from wallet" value={`GH₵ ${Number(amount).toFixed(2)}`} />
            <Row label={`Liquidity fee (${feePercent}%)`} value={`− GH₵ ${(Number(amount) - receivedAmount).toFixed(2)}`} tone="warn" />
            <Row label="You receive" value={`GH₵ ${receivedAmount.toFixed(2)}`} tone="good" big />
            <div style={S.rule} />
            <Row label="To" value={mobileNumber} />
            <Row label="Via" value={provider === "paystack" ? "Paystack" : "Moolre"} />
            {resolvedName ? <Row label="Account" value={resolvedName} /> : null}
            <Row label="New wallet balance" value={`GH₵ ${wallet.toFixed(2)}`} />
          </div>
          <button onClick={reset} style={S.primaryBtn}>Make another withdrawal</button>
          <button onClick={() => setPage("agent-dashboard")} style={S.ghostBtn}>Back to dashboard</button>
        </div>
        <Footer />
      </div>
    );
  }

  // ── blocked screen: outside allowed withdrawal days ─────────────────
  if (!withdrawalAllowedToday) {
    return (
      <div style={S.container}>
        <TopBar S={S} title="Withdraw" sub="Not available today" onBack={() => setPage("agent-dashboard")} />
        <BalanceCard S={S} wallet={wallet} />
        <div style={S.blockedCard}>
          <h3 style={S.blockedTitle}>Withdrawals are closed today</h3>
          <p style={S.blockedSub}>
            It's {todayName}. Your balance is safe and stays exactly as it is. Come back on one of these days:
          </p>
          <div style={S.dayRow}>
            {[["Mon", 1], ["Tue", 2], ["Wed", 3], ["Thu", 4], ["Fri", 5], ["Sat", 6], ["Sun", 0]].map(([lbl, d]) => {
              const ok = ALLOWED_WITHDRAWAL_DAYS.includes(d);
              return (
                <span key={lbl} style={{ ...S.dayChip, background: ok ? "#ffb020" : "rgba(255,255,255,0.05)", color: ok ? "#2a1c00" : "#6c7a8f" }}>{lbl}</span>
              );
            })}
          </div>
        </div>
        <div onClick={() => setShowPolicy(true)} style={S.policyLink}>View withdrawal policy and rules</div>
        <button onClick={() => setPage("agent-dashboard")} style={S.ghostBtn}>Back to dashboard</button>
        <Footer />
        {showPolicy && <PolicyModal feePercent={feePercent} onClose={() => setShowPolicy(false)} />}
      </div>
    );
  }

  const goBack = () => {
    clear();
    if (step > 1) setStep(step - 1); else setPage("agent-dashboard");
  };

  return (
    <div style={S.container}>
      <TopBar S={S} title="Withdraw" sub={`Step ${step} of 4: ${stepTitle}`} onBack={goBack} />
      <BalanceCard S={S} wallet={wallet} />

      {/* progress */}
      <div style={S.progress}>
        {STEP_NAMES.map((label, i) => (
          <div key={label} style={{ ...S.seg, background: step > i + 1 ? "#22c55e" : step === i + 1 ? "#ffb020" : "rgba(255,255,255,0.09)" }} />
        ))}
      </div>

      {message.text && (
        <div style={{
          ...S.msgBox,
          background: message.ok ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)",
          border: message.ok ? "1px solid rgba(34,197,94,0.35)" : "1px solid rgba(239,68,68,0.35)",
          color: message.ok ? "#4ade80" : "#f87171",
        }}>
          {message.text}
        </div>
      )}

      {/* ── STEP 1: method ───────────────────────────────────────────── */}
      {step === 1 && (
        <div>
          <h2 style={S.h2}>How do you want to withdraw?</h2>
          <div style={S.providerGrid}>
            <div
              role="button" tabIndex={0}
              onClick={() => { setProvider("paystack"); clear(); }}
              onKeyDown={(e) => { if (e.key === "Enter") { setProvider("paystack"); clear(); } }}
              style={{
                ...S.providerCard,
                border: provider === "paystack" ? "2px solid #ffb020" : "2px solid rgba(255,255,255,0.07)",
                background: provider === "paystack" ? "rgba(255,176,32,0.09)" : "#161e29",
              }}
            >
              <div style={S.providerTop}>
                <span style={S.providerName}>Paystack</span>
                <span style={S.instantBadge}>Instant</span>
              </div>
              <div style={S.providerDesc}>Sent straight to your mobile money. We check the account name before sending.</div>
              {provider === "paystack" && <div style={S.providerCheck}>✓</div>}
            </div>

            <div
              onClick={() => { if (!MOOLRE_ENABLED) return; setProvider("moolre"); clear(); }}
              aria-disabled={!MOOLRE_ENABLED}
              style={{
                ...S.providerCard,
                cursor: MOOLRE_ENABLED ? "pointer" : "not-allowed",
                opacity: MOOLRE_ENABLED ? 1 : 0.5,
                border: provider === "moolre" ? "2px solid #5eead4" : "2px solid rgba(255,255,255,0.07)",
                background: provider === "moolre" ? "rgba(94,234,212,0.08)" : "#161e29",
              }}
            >
              <div style={S.providerTop}>
                <span style={S.providerName}>Moolre</span>
                {!MOOLRE_ENABLED && <span style={S.soonBadge}>Coming soon</span>}
              </div>
              <div style={S.providerDesc}>Alternative route for all Ghana networks. No name check.</div>
              {MOOLRE_ENABLED && provider === "moolre" && <div style={{ ...S.providerCheck, color: "#5eead4" }}>✓</div>}
            </div>
          </div>

          <ul style={S.facts}>
            <li>A {feePercent}% fee comes off the payout. Your wallet is only charged what you type in.</li>
            <li>Withdrawals run on {WITHDRAWAL_DAY_LABELS}.</li>
            <li>Funds usually land within minutes.</li>
          </ul>

          <div onClick={() => setShowPolicy(true)} style={S.policyLink}>View withdrawal policy and rules</div>

          <button onClick={() => { if (validateStep1()) { clear(); setStep(2); } }} style={S.primaryBtn}>Continue</button>
        </div>
      )}

      {/* ── STEP 2: amount ───────────────────────────────────────────── */}
      {step === 2 && (
        <div>
          <h2 style={S.h2}>How much?</h2>

          <div style={S.amountBox}>
            <span style={S.cur}>GH₵</span>
            <input
              type="number" inputMode="decimal" placeholder="0.00"
              value={amount}
              onChange={(e) => { setAmount(e.target.value); clear(); }}
              style={S.amountInput}
              autoFocus
            />
          </div>

          <div style={S.quickRow}>
            {[10, 20, 50, 100].map((v) => (
              <div
                key={v}
                onClick={() => { setAmount(String(v)); clear(); }}
                style={{
                  ...S.quickChip,
                  background: Number(amount) === v ? "#ffb020" : "rgba(255,255,255,0.05)",
                  color: Number(amount) === v ? "#2a1c00" : "#b3bece",
                  border: Number(amount) === v ? "1px solid #ffb020" : "1px solid rgba(255,255,255,0.08)",
                }}
              >
                {v}
              </div>
            ))}
            <div
              onClick={() => { setAmount(String(Math.floor(wallet * 100) / 100)); clear(); }}
              style={{ ...S.quickChip, background: "rgba(255,255,255,0.05)", color: "#b3bece", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              Max
            </div>
          </div>

          {Number(amount) > 0 && (
            <div style={S.receipt}>
              <Row label="You withdraw" value={`GH₵ ${Number(amount).toFixed(2)}`} />
              <Row label={`Liquidity fee (${feePercent}%)`} value={`− GH₵ ${previewFee.toFixed(2)}`} tone="warn" />
              <div style={S.rule} />
              <Row label="You receive" value={`GH₵ ${previewPayout.toFixed(2)}`} tone="good" big />
            </div>
          )}

          <p style={S.hint}>Minimum GH₵ 5. Maximum GH₵ {wallet.toFixed(2)}.</p>

          <div style={S.navRow}>
            <button onClick={() => { clear(); setStep(1); }} style={{ ...S.ghostBtn, width: "auto" }}>Back</button>
            <button onClick={() => { if (validateStep2()) { clear(); setStep(3); } }} style={{ ...S.primaryBtn, flex: 1, marginBottom: 0 }}>Continue</button>
          </div>
        </div>
      )}

      {/* ── STEP 3: network + number ─────────────────────────────────── */}
      {step === 3 && (
        <div>
          <h2 style={S.h2}>Where should we send it?</h2>

          <label style={S.label}>Mobile money network</label>
          <div style={S.networkRow}>
            {NETWORKS.map((n) => {
              const c = sty(n);
              const on = network === n;
              return (
                <div
                  key={n}
                  role="button" tabIndex={0}
                  onClick={() => { setNetwork(n); clear(); }}
                  onKeyDown={(e) => { if (e.key === "Enter") { setNetwork(n); clear(); } }}
                  style={{
                    ...S.networkBtn,
                    background: on ? c.tile : "#161e29",
                    color: on ? c.ink : "#e5e7eb",
                    border: on ? `2px solid ${c.tile}` : "2px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <NetLogo c={c} />
                  <span style={{ fontSize: 12.5, fontWeight: 800 }}>{NETWORK_LABELS[n]}</span>
                </div>
              );
            })}
          </div>

          <label style={S.label}>Mobile money number</label>
          <input
            type="tel" inputMode="numeric" placeholder="e.g. 0244000000"
            value={mobileNumber}
            onChange={(e) => { setMobileNumber(e.target.value); clear(); }}
            style={S.input}
            autoFocus
          />

          {provider === "paystack" && <p style={S.hint}>We'll show the account name on the next screen so you can check it.</p>}
          {provider === "moolre" && <p style={S.hint}>Moolre doesn't check names. Double-check the number, because wrong details can't be reversed.</p>}

          <div style={S.navRow}>
            <button onClick={() => { clear(); setStep(2); }} style={{ ...S.ghostBtn, width: "auto" }}>Back</button>
            <button onClick={verifyAccount} disabled={verifying} style={{ ...S.primaryBtn, flex: 1, marginBottom: 0, opacity: verifying ? 0.6 : 1 }}>
              {verifying ? "Checking account..." : "Check account"}
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 4: confirm ──────────────────────────────────────────── */}
      {step === 4 && (
        <div>
          <h2 style={S.h2}>Check and confirm</h2>

          <div style={S.sendCard}>
            <div style={S.sendLabel}>You receive</div>
            <div style={S.sendAmt}>GH₵ {previewPayout.toFixed(2)}</div>
            <div style={S.sendTo}>
              <NetLogo c={sty(network)} small />
              <span>{mobileNumber}{resolvedName ? ` · ${resolvedName}` : ""}</span>
            </div>
          </div>

          <div style={S.receipt}>
            <Row label="Amount from wallet" value={`GH₵ ${Number(amount).toFixed(2)}`} />
            <Row label={`Liquidity fee (${feePercent}%)`} value={`− GH₵ ${previewFee.toFixed(2)}`} tone="warn" />
            <div style={S.rule} />
            <Row label="Network" value={NETWORK_LABELS[network] || network} />
            <Row label="Via" value={provider === "paystack" ? "Paystack" : "Moolre"} />
            {resolvedName ? <Row label="Account name" value={resolvedName} tone="good" /> : <Row label="Account name" value="Not verified" tone="warn" />}
            <div style={S.rule} />
            <Row label="Wallet balance after" value={`GH₵ ${(wallet - Number(amount)).toFixed(2)}`} />
          </div>

          {resolvedName ? (
            <div style={S.verifiedBadge}>Account name verified. Funds go to <strong>{resolvedName}</strong>.</div>
          ) : (
            <div style={S.warnBadge}>⚠️ No name was found. Make sure the number is right, because transfers can't be reversed.</div>
          )}

          <button
            onClick={withdraw}
            disabled={loading}
            style={{ ...S.primaryBtn, background: "linear-gradient(135deg,#22c55e,#16a34a)", color: "#fff", opacity: loading ? 0.6 : 1 }}
          >
            {loading ? "Sending..." : `Confirm and send GH₵ ${previewPayout.toFixed(2)}`}
          </button>
          <button onClick={() => { clear(); setStep(3); }} style={S.ghostBtn}>Edit details</button>
        </div>
      )}

      <Footer />
      {showPolicy && <PolicyModal feePercent={feePercent} onClose={() => setShowPolicy(false)} />}
    </div>
  );
}

// ── small pieces ────────────────────────────────────────────────────
function TopBar({ S, title, sub, onBack }) {
  return (
    <div style={S.topBar}>
      <button style={S.backBtn} onClick={onBack} aria-label="Back">←</button>
      <div>
        <div style={S.title}>{title}</div>
        <div style={S.sub}>{sub}</div>
      </div>
    </div>
  );
}

function BalanceCard({ S, wallet }) {
  return (
    <div style={S.balanceCard}>
      <div style={S.balLabel}>Available to withdraw</div>
      <div style={S.balVal}>GH₵ {wallet.toFixed(2)}</div>
    </div>
  );
}

function NetLogo({ c, small }) {
  const [bad, setBad] = useState(false);
  const h = small ? 22 : 34;
  return (
    <span style={{ width: h * 1.4, height: h, borderRadius: small ? 6 : 8, background: "#fff", display: "grid", placeItems: "center", overflow: "hidden", flexShrink: 0 }}>
      {c.logo && !bad
        ? <img src={c.logo} alt="" onError={() => setBad(true)} style={{ width: "100%", height: "100%", objectFit: "contain", padding: 3, boxSizing: "border-box" }} />
        : <b style={{ color: "#1a2230", fontSize: h * 0.4 }}>{c.mark}</b>}
    </span>
  );
}

function Row({ label, value, tone, big }) {
  const color = tone === "good" ? "#4ade80" : tone === "warn" ? "#f87171" : "#eef1f5";
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "8px 0" }}>
      <span style={{ fontSize: 13, color: "#8b98ab" }}>{label}</span>
      <span style={{ fontSize: big ? 18 : 13.5, fontWeight: big ? 800 : 700, color, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{value}</span>
    </div>
  );
}

// ── policy modal ────────────────────────────────────────────────────
function PolicyModal({ feePercent, onClose }) {
  return (
    <div style={styles.modalOverlay} onClick={onClose}>
      <div style={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <span style={styles.modalTitle}>Withdrawal policy and rules</span>
          <span style={styles.modalClose} onClick={onClose}>✕</span>
        </div>
        <ul style={styles.modalList}>
          <li>Withdrawals are processed only on {WITHDRAWAL_DAY_LABELS}.</li>
          <li>A {feePercent}% liquidity fee applies to all withdrawals, deducted from the payout. Your wallet is only ever charged the amount you type in.</li>
          <li>Minimum withdrawal amount is GH₵ 5.</li>
          <li>Instant transfers cannot be reversed once sent, so always double-check the mobile number and network before confirming.</li>
        </ul>
        <button onClick={onClose} style={styles.modalCloseBtn}>Close</button>
      </div>
    </div>
  );
}

// ── footer component ────────────────────────────────────────────────
function Footer() {
  return (
    <div style={styles.footer}>
      © 2026 Evosdata Services. Evos Business Hub
      <br />
      By Evoxera Technology
    </div>
  );
}

// ── styles ──────────────────────────────────────────────────────────
const styles = {
  container: { maxWidth: 480, margin: "0 auto", padding: "16px 16px 40px", color: "#e5e7eb", fontFamily: "ui-sans-serif, system-ui, Arial" },

  topBar: { display: "flex", alignItems: "center", gap: 12, marginBottom: 14 },
  backBtn: { width: 38, height: 38, borderRadius: 12, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.05)", color: "#b3bece", fontSize: 17, cursor: "pointer", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: 800, color: "#f4f6f9" },
  sub: { fontSize: 12, color: "#8b98ab", fontWeight: 600, marginTop: 1 },

  balanceCard: { padding: "16px 18px", marginBottom: 14, borderRadius: 20, background: "linear-gradient(135deg, #ffcf5a, #ffb020)", color: "#2a1c00" },
  balLabel: { fontSize: 12, fontWeight: 700, opacity: 0.8 },
  balVal: { fontSize: 28, fontWeight: 800, lineHeight: 1.15, marginTop: 2, fontVariantNumeric: "tabular-nums" },

  progress: { display: "flex", gap: 6, marginBottom: 18 },
  seg: { flex: 1, height: 5, borderRadius: 5, transition: "background .2s" },

  msgBox: { padding: "12px 14px", borderRadius: 12, fontSize: 13, marginBottom: 16, lineHeight: 1.5 },

  h2: { fontSize: 20, fontWeight: 800, color: "#f4f6f9", margin: "4px 0 16px" },

  providerGrid: { display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 },
  providerCard: { padding: "16px 18px", borderRadius: 18, cursor: "pointer", position: "relative", transition: "0.15s" },
  providerTop: { display: "flex", alignItems: "center", gap: 10, marginBottom: 6 },
  providerName: { fontSize: 17, fontWeight: 800, color: "#f4f6f9" },
  providerDesc: { fontSize: 12.5, color: "#8b98ab", lineHeight: 1.5, paddingRight: 28 },
  providerCheck: { position: "absolute", bottom: 14, right: 16, fontSize: 18, fontWeight: 900, color: "#ffb020" },
  instantBadge: { fontSize: 10.5, fontWeight: 800, color: "#2a1c00", background: "#ffcf5a", borderRadius: 20, padding: "2px 9px" },
  soonBadge: { fontSize: 10.5, fontWeight: 800, color: "#b3bece", background: "rgba(255,255,255,0.08)", borderRadius: 20, padding: "2px 9px" },

  facts: { margin: "0 0 14px", paddingLeft: 18, fontSize: 12.5, color: "#b3bece", lineHeight: 1.7 },

  policyLink: { fontSize: 12.5, fontWeight: 700, color: "#b3bece", textDecoration: "underline", textDecorationColor: "rgba(148,163,184,0.4)", textAlign: "center", cursor: "pointer", marginBottom: 16 },

  amountBox: { display: "flex", alignItems: "center", gap: 10, padding: "6px 16px", marginBottom: 12, borderRadius: 18, background: "#0b1017", border: "2px solid rgba(255,176,32,0.45)" },
  cur: { fontSize: 20, fontWeight: 800, color: "#ffb020" },
  amountInput: { flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", color: "#fff", fontSize: 34, fontWeight: 800, padding: "10px 0", fontVariantNumeric: "tabular-nums" },

  quickRow: { display: "flex", gap: 8, marginBottom: 16 },
  quickChip: { flex: 1, padding: "10px 0", borderRadius: 50, textAlign: "center", fontSize: 13, fontWeight: 800, cursor: "pointer", transition: "0.15s" },

  receipt: { background: "#161e29", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: "6px 16px", marginBottom: 14 },
  rule: { height: 0, borderTop: "1px dashed rgba(255,255,255,0.14)", margin: "4px 0" },

  hint: { fontSize: 12, color: "#8b98ab", lineHeight: 1.5, margin: "0 0 16px" },

  networkRow: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 18 },
  networkBtn: { padding: "12px 6px", borderRadius: 16, textAlign: "center", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 8, transition: "0.15s" },

  sendCard: { padding: "18px", marginBottom: 14, borderRadius: 20, background: "linear-gradient(135deg, #1b2a3d, #121b27)", border: "1px solid rgba(255,255,255,0.08)", textAlign: "center" },
  sendLabel: { fontSize: 12, color: "#8b98ab", fontWeight: 700 },
  sendAmt: { fontSize: 32, fontWeight: 800, color: "#4ade80", margin: "4px 0 10px", fontVariantNumeric: "tabular-nums" },
  sendTo: { display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: "#d4dbe4", fontWeight: 600 },

  verifiedBadge: { background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: 12, padding: "10px 14px", fontSize: 12.5, color: "#4ade80", marginBottom: 16, lineHeight: 1.5 },
  warnBadge: { background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 12, padding: "10px 14px", fontSize: 12.5, color: "#f87171", marginBottom: 16, lineHeight: 1.5 },

  primaryBtn: { width: "100%", padding: 15, borderRadius: 50, border: "none", background: "linear-gradient(135deg,#ffcf5a,#ffb020)", color: "#2a1c00", fontWeight: 800, cursor: "pointer", fontSize: 15.5, marginBottom: 10, transition: "0.15s" },
  ghostBtn: { padding: "13px 18px", borderRadius: 50, background: "rgba(255,255,255,0.04)", color: "#b3bece", border: "1px solid rgba(255,255,255,0.09)", cursor: "pointer", fontSize: 13.5, fontWeight: 700, width: "100%" },
  navRow: { display: "flex", gap: 10, marginTop: 4, marginBottom: 10 },

  blockedCard: { background: "#161e29", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 20, padding: "22px 18px", textAlign: "center", marginBottom: 16 },
  blockedTitle: { fontSize: 18, fontWeight: 800, color: "#f4f6f9", margin: "0 0 8px" },
  blockedSub: { fontSize: 13, color: "#b3bece", lineHeight: 1.6, margin: "0 0 14px" },
  dayRow: { display: "flex", justifyContent: "center", gap: 6, flexWrap: "wrap" },
  dayChip: { padding: "7px 11px", borderRadius: 50, fontSize: 12, fontWeight: 800 },

  successWrap: { marginTop: 24, textAlign: "center" },
  successIcon: { width: 64, height: 64, borderRadius: "50%", background: "#22c55e", color: "#06260f", fontSize: 34, fontWeight: 900, display: "grid", placeItems: "center", margin: "0 auto 14px" },
  successTitle: { fontSize: 22, fontWeight: 800, margin: "0 0 8px", color: "#f4f6f9" },
  successSub: { fontSize: 14, color: "#b3bece", lineHeight: 1.6, margin: "0 0 20px" },

  label: { display: "block", fontSize: 12.5, color: "#b3bece", fontWeight: 700, marginBottom: 8 },
  input: { width: "100%", padding: "14px 16px", marginBottom: 14, borderRadius: 14, border: "1px solid rgba(255,255,255,0.1)", background: "#0b1017", color: "white", fontSize: 16, fontWeight: 600, boxSizing: "border-box", outline: "none" },

  modalOverlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 1000 },
  modalCard: { background: "#161e29", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 20, padding: "20px 20px 18px", maxWidth: 420, width: "100%", maxHeight: "80vh", overflowY: "auto" },
  modalHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  modalTitle: { fontSize: 16, fontWeight: 800, color: "#eef1f5" },
  modalClose: { fontSize: 14, color: "#8b98ab", cursor: "pointer", padding: "2px 6px" },
  modalList: { margin: 0, paddingLeft: 18, fontSize: 13, color: "#d4dbe4", lineHeight: 1.8 },
  modalCloseBtn: { width: "100%", marginTop: 16, padding: 13, borderRadius: 50, border: "1px solid rgba(255,255,255,0.09)", background: "rgba(255,255,255,0.04)", color: "#eef1f5", fontWeight: 700, fontSize: 13, cursor: "pointer" },

  footer: { marginTop: 28, textAlign: "center", fontSize: 11, color: "#8b98ab", lineHeight: 1.7 },
};
