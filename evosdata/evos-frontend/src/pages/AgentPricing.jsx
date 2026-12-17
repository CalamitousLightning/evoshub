import { useEffect, useState } from "react";

import { smartFetch } from "../config";
import { asset } from "../lib/basePath";

const agentHeaders = () => ({
  "Content-Type": "application/json",
  "X-Agent-Token": sessionStorage.getItem("agentToken") || "",
});

// Same colours and logo files as Shop / store / Buy data.
const NETWORK_CONFIG = {
  MTN: { label: "MTN", logo: asset("images/mtn.png"), tile: "#FFCC00", ink: "#16130a", mark: "MTN" },
  TELECEL: { label: "Telecel", logo: asset("images/telecel.png"), tile: "#FF5A5A", ink: "#ffffff", mark: "t" },
  AIRTELTIGO: { label: "AirtelTigo", logo: asset("images/airteltigo.png"), tile: "#4D9AFF", ink: "#ffffff", mark: "at" },
};
const FALLBACK_NET = { label: "", logo: null, tile: "#6b7a90", ink: "#ffffff", mark: "" };
// Live data may use any capitalisation, so match ignoring case.
const cfgFor = (k) => NETWORK_CONFIG[String(k || "").toUpperCase().replace(/[^A-Z]/g, "")];

function NetMark({ c, name, size = 48 }) {
  const [bad, setBad] = useState(false);
  const mark = c.mark || String(name || "?").slice(0, 2).toLowerCase();
  return (
    <span style={{ width: size * 1.4, height: size, borderRadius: 12, background: "#fff", display: "grid", placeItems: "center", overflow: "hidden", flexShrink: 0, boxShadow: "0 2px 10px rgba(0,0,0,.22)" }}>
      {c.logo && !bad
        ? <img src={c.logo} alt="" onError={() => setBad(true)} style={{ width: "100%", height: "100%", objectFit: "contain", padding: 4, boxSizing: "border-box" }} />
        : <b style={{ color: "#1a2230", fontSize: size * 0.3 }}>{mark}</b>}
    </span>
  );
}

export default function AgentPricing({ user, setPage }) {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [savingIndex, setSavingIndex] = useState(null);
  const [savedIndex, setSavedIndex] = useState(null);
  const [savingAll, setSavingAll] = useState(false);
  const [savedAll, setSavedAll] = useState(false);
  const [step, setStep] = useState(1);
  const [selectedNetwork, setSelectedNetwork] = useState("");

  useEffect(() => {
    if (!user) { setPage("login"); return; }
    if (user.role !== "agent" || user.agent_status !== "approved") setPage("dashboard");
  }, [user, setPage]);

  const loadPricing = async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const res = await smartFetch(`/agent/pricing/${user.id}`, {
        headers: agentHeaders(),
      });
      if (!res.ok) throw new Error("Failed to fetch pricing");
      const data = await res.json();
      const normalized = (data.prices || []).map((item) => {
        const base = Number(item.base_price || 0);
        const markup = Number(item.markup || 0);
        return { ...item, markup, final_price: base + markup };
      });
      setRows(normalized);
    } catch (err) {
      console.log("Pricing load error:", err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadPricing(); }, [user]);

  const updateMarkup = (index, value) => {
    const copy = [...rows];
    let markup = Number(value || 0);
    if (markup < 0) markup = 0;
    copy[index].markup = markup;
    copy[index].final_price = Number(copy[index].base_price || 0) + markup;
    setRows(copy);
  };

  const saveSingle = async (index) => {
    const item = rows[index];
    try {
      setSavingIndex(index);
      const res = await smartFetch(`/agent/pricing/save`, {
        method: "POST",
        headers: agentHeaders(),
        body: JSON.stringify({ agent_id: user.id, prices: [item] }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setSavedIndex(index);
        setTimeout(() => setSavedIndex(null), 2000);
      } else {
        alert(data.message || "Failed to save");
      }
    } catch { alert("Network error"); }
    finally { setSavingIndex(null); }
  };

  const saveAll = async () => {
    try {
      setSavingAll(true);
      const res = await smartFetch(`/agent/pricing/save`, {
        method: "POST",
        headers: agentHeaders(),
        body: JSON.stringify({ agent_id: user.id, prices: rows }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setSavedAll(true);
        setTimeout(() => setSavedAll(false), 2500);
      } else {
        alert(data.message || "Failed to save pricing");
      }
    } catch { alert("Network error"); }
    finally { setSavingAll(false); }
  };

  const availableNetworks = [...new Set(rows.map((r) => r.network))];
  const networkBundles = rows
    .map((r, originalIndex) => ({ ...r, originalIndex }))
    .filter((r) => r.network === selectedNetwork)
    .sort((a, b) => Number(a.base_price) - Number(b.base_price));
  const cfg = cfgFor(selectedNetwork) || FALLBACK_NET;
  const pricedCount = rows.filter((r) => Number(r.markup) > 0).length;

  return (
    <div style={styles.container}>
      <div style={styles.topBar}>
        <button style={styles.backCircle} onClick={() => (step === 2 ? setStep(1) : setPage("agent-dashboard"))} aria-label="Back">←</button>
        <div>
          <div style={styles.title}>Set your prices</div>
          <div style={styles.subtitle}>{step === 1 ? "Pick a network" : `${cfg.label || selectedNetwork}: set your markup`}</div>
        </div>
      </div>

      <div style={styles.wrapper}>
        <div style={styles.formula}>
          <span style={styles.formulaPart}>Base price</span>
          <span style={styles.formulaOp}>+</span>
          <span style={styles.formulaPart}>Your markup</span>
          <span style={styles.formulaOp}>=</span>
          <span style={{ ...styles.formulaPart, color: "#ffcf5a" }}>Customer price</span>
        </div>

        <div style={styles.note}>
          Bundles with <strong>no markup</strong> are hidden from your store.
          {!loading && rows.length > 0 && <> {pricedCount} of {rows.length} are live.</>}
        </div>

        {step === 1 && (
          <div>
            {loading ? (
              <p style={styles.empty}>Loading your pricing...</p>
            ) : availableNetworks.length === 0 ? (
              <p style={styles.empty}>No bundles found. Contact admin.</p>
            ) : (
              <div style={styles.strips}>
                {availableNetworks.map((netKey) => {
                  const c = cfgFor(netKey) || FALLBACK_NET;
                  const netBundles = rows.filter((r) => r.network === netKey);
                  const setPrices = netBundles.filter((r) => Number(r.markup) > 0).length;
                  const all = setPrices === netBundles.length;
                  return (
                    <button key={netKey} style={{ ...styles.strip, background: c.tile, color: c.ink }} onClick={() => { setSelectedNetwork(netKey); setStep(2); }}>
                      <NetMark c={c} name={netKey} />
                      <span style={styles.stripMid}>
                        <span style={styles.stripName}>{c.label || netKey}</span>
                        <span style={styles.stripSub}>{setPrices} of {netBundles.length} bundles priced</span>
                      </span>
                      <span style={{ ...styles.stripTag, background: all ? "#dcfce7" : "#fef9c3", color: all ? "#166534" : "#854d0e" }}>{all ? "All set" : "Incomplete"}</span>
                      <span style={{ ...styles.stripGo, background: c.ink, color: c.tile }} aria-hidden="true">›</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div>
            <div style={{ ...styles.netBanner, background: cfg.tile, color: cfg.ink }}>
              <NetMark c={cfg} name={selectedNetwork} size={40} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.1 }}>{cfg.label || selectedNetwork}</div>
                <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.85, marginTop: 3 }}>
                  {networkBundles.filter((b) => Number(b.markup) > 0).length} of {networkBundles.length} bundles live
                </div>
              </div>
            </div>

            <div style={styles.list}>
              {networkBundles.map((item) => {
                const hasMarkup = Number(item.markup) > 0;
                const isSaving = savingIndex === item.originalIndex;
                const isSaved = savedIndex === item.originalIndex;
                return (
                  <div key={`${item.network}-${item.bundle}`} style={{ ...styles.row, borderLeft: `5px solid ${hasMarkup ? cfg.tile : "#4b5666"}` }}>
                    <div style={styles.rowTop}>
                      <span style={styles.size}>{item.bundle}</span>
                      <span style={{ ...styles.vis, background: hasMarkup ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)", color: hasMarkup ? "#4ade80" : "#f87171" }}>
                        {hasMarkup ? "Visible" : "Hidden"}
                      </span>
                      <span style={styles.base}>Base GH₵ {Number(item.base_price).toFixed(2)}</span>
                    </div>
                    <div style={styles.rowMid}>
                      <label style={styles.markupWrap}>
                        <span style={styles.markupLbl}>Your markup (GH₵)</span>
                        <input type="number" inputMode="decimal" min="0" step="0.01" value={item.markup}
                          onChange={(e) => updateMarkup(item.originalIndex, e.target.value)} style={styles.markupInput} />
                      </label>
                      <div style={styles.priceBox}>
                        <span style={styles.markupLbl}>Customer pays</span>
                        <span style={styles.priceVal}>GH₵ {Number(item.final_price).toFixed(2)}</span>
                      </div>
                    </div>
                    <div style={styles.rowBot}>
                      <span style={{ ...styles.profit, color: hasMarkup ? "#4ade80" : "#8b98ab" }}>
                        {hasMarkup ? `You earn GH₵ ${Number(item.markup).toFixed(2)} each` : "Add a markup to show this bundle"}
                      </span>
                      <button onClick={() => saveSingle(item.originalIndex)} disabled={isSaving}
                        style={{ ...styles.saveOne, background: isSaved ? "#22c55e" : "rgba(255,255,255,0.08)", color: isSaved ? "#06260f" : "#e5e7eb" }}>
                        {isSaving ? "Saving..." : isSaved ? "Saved" : "Save"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={styles.stickyBar}>
              <button onClick={saveAll} disabled={savingAll}
                style={{ ...styles.saveAllBtn, opacity: savingAll ? 0.65 : 1, background: savedAll ? "linear-gradient(135deg,#22c55e,#16a34a)" : "linear-gradient(135deg,#ffcf5a,#ffb020)", color: savedAll ? "#fff" : "#2a1c00" }}>
                {savingAll ? "Saving all..." : savedAll ? "All prices saved" : "Save all prices"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: { padding: "16px 16px 90px", minHeight: "auto", fontFamily: "ui-sans-serif, system-ui, Arial", color: "#e5e7eb" },
  topBar: { display: "flex", alignItems: "center", gap: 12, maxWidth: 520, margin: "0 auto 14px" },
  backCircle: { width: 38, height: 38, borderRadius: 12, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.05)", color: "#b3bece", fontSize: 17, cursor: "pointer", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" },
  title: { fontSize: 18, fontWeight: 800, color: "#f4f6f9" },
  subtitle: { fontSize: 12, color: "#8b98ab", fontWeight: 600, marginTop: 1 },
  wrapper: { maxWidth: 520, margin: "0 auto" },

  formula: { display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 8, padding: "12px 14px", marginBottom: 10, borderRadius: 16, background: "#161e29", border: "1px solid rgba(255,255,255,0.07)" },
  formulaPart: { fontSize: 13, fontWeight: 800, color: "#e5e7eb" },
  formulaOp: { fontSize: 15, fontWeight: 800, color: "#6c7a8f" },
  note: { fontSize: 12.5, color: "#b3bece", lineHeight: 1.55, marginBottom: 16, padding: "0 4px" },
  empty: { color: "#8b98ab", fontSize: 14, textAlign: "center", padding: "30px 0", fontWeight: 600 },

  strips: { display: "grid", gap: 12 },
  strip: { position: "relative", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", gap: 14, textAlign: "left", minHeight: 88, padding: 14, border: 0, borderRadius: 20, cursor: "pointer", boxShadow: "0 6px 18px rgba(0,0,0,.25)", fontFamily: "inherit" },
  stripMid: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 },
  stripName: { fontSize: 20, fontWeight: 800, lineHeight: 1.1, paddingTop: 2 },
  stripSub: { fontSize: 12.5, fontWeight: 700, opacity: 0.88 },
  stripTag: { position: "absolute", top: 9, right: 14, fontSize: 10.5, fontWeight: 800, padding: "2px 8px", borderRadius: 50, lineHeight: 1.5 },
  stripGo: { width: 32, height: 32, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 22, fontWeight: 800, flexShrink: 0, lineHeight: 1 },

  netBanner: { display: "flex", alignItems: "center", gap: 14, padding: 14, borderRadius: 20, marginBottom: 14 },

  list: { display: "grid", gap: 12 },
  row: { background: "#161e29", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16, padding: "14px 14px 12px" },
  rowTop: { display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" },
  size: { fontSize: 20, fontWeight: 800, color: "#f4f6f9" },
  vis: { fontSize: 10.5, fontWeight: 800, padding: "2px 9px", borderRadius: 50 },
  base: { marginLeft: "auto", fontSize: 12, fontWeight: 700, color: "#8b98ab", fontVariantNumeric: "tabular-nums" },
  rowMid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 },
  markupWrap: { display: "flex", flexDirection: "column", gap: 5 },
  markupLbl: { fontSize: 11.5, fontWeight: 700, color: "#8b98ab" },
  markupInput: { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 12, border: "1.5px solid rgba(255,176,32,0.45)", background: "#0b1017", color: "#fff", fontSize: 16, fontWeight: 800, outline: "none", fontVariantNumeric: "tabular-nums" },
  priceBox: { display: "flex", flexDirection: "column", gap: 5, justifyContent: "flex-end" },
  priceVal: { padding: "9px 0", fontSize: 18, fontWeight: 800, color: "#ffcf5a", fontVariantNumeric: "tabular-nums" },
  rowBot: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 },
  profit: { fontSize: 12.5, fontWeight: 700 },
  saveOne: { border: "none", borderRadius: 50, padding: "8px 18px", fontSize: 13, fontWeight: 800, cursor: "pointer", flexShrink: 0, fontFamily: "inherit" },

  stickyBar: { position: "sticky", bottom: 0, paddingTop: 14, marginTop: 4, background: "linear-gradient(180deg, rgba(11,16,23,0), rgba(11,16,23,0.95) 40%)" },
  saveAllBtn: { width: "100%", padding: 15, borderRadius: 50, border: "none", fontWeight: 800, fontSize: 15.5, cursor: "pointer", fontFamily: "inherit" },
};
