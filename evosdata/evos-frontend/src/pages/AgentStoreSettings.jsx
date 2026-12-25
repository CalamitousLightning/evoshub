import { useEffect, useState } from "react";
import { asset, withBase } from "../lib/basePath";

import { smartFetch } from "../config";

const slugify = (name) =>
    name.trim().toLowerCase()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");

const buildStoreLink = (agentId, storeName) => {
    const base = `${window.location.origin}${withBase(`/store/${agentId}`)}`;
    const slug = storeName ? slugify(storeName) : "";
    return slug ? `${base}/${slug}` : base;
};

const MAX_LOGO_DIM = 320;

export default function AgentStoreSettings({ user, setPage }) {
    const [loading, setLoading]     = useState(true);
    const [error, setError]         = useState("");
    const [copied, setCopied]       = useState(false);
    const [storeLink, setStoreLink] = useState("");

    const [storeName, setStoreName]           = useState("");
    const [storeNameInput, setStoreNameInput] = useState("");
    const [storeNameSaving, setStoreNameSaving] = useState(false);
    const [storeNameMsg, setStoreNameMsg]     = useState("");

    const [ct, setCt]           = useState({ whatsapp: "", phone: "", email: "" });
    const [ctSaved, setCtSaved]   = useState({ whatsapp: "", phone: "", email: "" });
    const [ctSaving, setCtSaving] = useState(false);
    const [ctMsg, setCtMsg]       = useState("");
    const [storeLogo, setStoreLogo]               = useState("");   // saved (base64 data URI or "")
    const [storeLogoPreview, setStoreLogoPreview] = useState(""); // picked, not yet saved
    const [storeLogoSaving, setStoreLogoSaving]   = useState(false);
    const [storeLogoMsg, setStoreLogoMsg]         = useState("");

    const getToken = () =>
        user?.agent_token
        || sessionStorage.getItem("agentToken")
        || localStorage.getItem("agentToken")
        || "";

    const agentHeaders = () => ({
        "Content-Type": "application/json",
        "X-Agent-Token": getToken(),
    });

    useEffect(() => {
        if (!user) { setPage("login"); return; }
        if (user.role !== "agent" || user.agent_status !== "approved") setPage("dashboard");
    }, [user, setPage]);

    useEffect(() => {
        if (!user?.id) return;

        const load = async () => {
            try {
                setLoading(true);
                setError("");
                const headers = agentHeaders();
                const [nameRes, logoRes] = await Promise.all([
                    smartFetch(`/agent/store-name/${user.id}`, { headers }),
                    smartFetch(`/agent/store-logo/${user.id}`, { headers }),
                ]);

                if (nameRes.status === 403 || logoRes.status === 403) {
                    sessionStorage.removeItem("agentToken");
                    localStorage.removeItem("agentToken");
                    setPage("login");
                    return;
                }

                const nameData = await nameRes.json();
                const logoData = await logoRes.json();
                const currentName = nameData.store_name || "";

                setStoreName(currentName);
                setStoreNameInput(currentName);
                setStoreLogo(logoData.logo || "");
                setStoreLogoPreview(logoData.logo || "");
                setStoreLink(buildStoreLink(user.id, currentName));
                try {
                    const cRes = await smartFetch(`/agent/store-contacts/${user.id}`, { headers });
                    const c = await cRes.json();
                    if (!c.error) { const v = { whatsapp: c.whatsapp || "", phone: c.phone || "", email: c.email || "" }; setCt(v); setCtSaved(v); }
                } catch { /* contacts are optional */ }
            } catch (err) {
                console.log(err);
                setError("Failed to load store settings");
            } finally {
                setLoading(false);
            }
        };

        load();
    }, [user]);

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(storeLink);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch { alert("Copy failed"); }
    };

    const saveContacts = async () => {
        setCtMsg("");
        setCtSaving(true);
        try {
            const res = await smartFetch(`/agent/store-contacts`, {
                method: "POST",
                headers: agentHeaders(),
                body: JSON.stringify({ agent_id: user.id, ...ct }),
            });
            const data = await res.json();
            if (data.status === "success") {
                const v = { whatsapp: data.whatsapp, phone: data.phone, email: data.email };
                setCt(v); setCtSaved(v);
                setCtMsg("✅ Saved. Your store now shows these.");
            } else {
                setCtMsg(data.error || "Failed to save");
            }
        } catch { setCtMsg("Network error"); }
        finally {
            setCtSaving(false);
            setTimeout(() => setCtMsg(""), 3500);
        }
    };

    const saveStoreName = async () => {
        setStoreNameMsg("");
        setStoreNameSaving(true);
        try {
            const res = await smartFetch(`/agent/store-name`, {
                method: "POST",
                headers: agentHeaders(),
                body: JSON.stringify({ agent_id: user.id, store_name: storeNameInput.trim() }),
            });
            const data = await res.json();
            if (data.status === "success") {
                const newName = storeNameInput.trim();
                setStoreName(newName);
                setStoreLink(buildStoreLink(user.id, newName));
                setStoreNameMsg("✅ Store name saved!");
            } else {
                setStoreNameMsg(data.error || "Failed to save");
            }
        } catch { setStoreNameMsg("Network error"); }
        finally {
            setStoreNameSaving(false);
            setTimeout(() => setStoreNameMsg(""), 3000);
        }
    };

    // Resizes/compresses whatever the agent picks down to a small square JPEG
    // before it ever touches the network — keeps uploads fast and the saved
    // payload well under the server's size cap regardless of the source file.
    const handleLogoFile = (e) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // allow re-selecting the same file later
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setStoreLogoMsg("Please choose an image file");
            setTimeout(() => setStoreLogoMsg(""), 3000);
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const size = Math.min(img.width, img.height); // center-crop to square
                const canvas = document.createElement("canvas");
                canvas.width = MAX_LOGO_DIM;
                canvas.height = MAX_LOGO_DIM;
                const ctx = canvas.getContext("2d");
                const sx = (img.width - size) / 2;
                const sy = (img.height - size) / 2;
                ctx.drawImage(img, sx, sy, size, size, 0, 0, MAX_LOGO_DIM, MAX_LOGO_DIM);
                const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
                setStoreLogoPreview(dataUrl);
                setStoreLogoMsg("");
            };
            img.onerror = () => setStoreLogoMsg("Couldn't read that image — try another file");
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    };

    const saveStoreLogo = async () => {
        setStoreLogoMsg("");
        setStoreLogoSaving(true);
        try {
            const res = await smartFetch(`/agent/store-logo`, {
                method: "POST",
                headers: agentHeaders(),
                body: JSON.stringify({ agent_id: user.id, logo_base64: storeLogoPreview }),
            });
            const data = await res.json();
            if (data.status === "success") {
                setStoreLogo(data.logo || "");
                setStoreLogoMsg("✅ Logo saved!");
            } else {
                setStoreLogoMsg(data.error || "Failed to save logo");
            }
        } catch { setStoreLogoMsg("Network error"); }
        finally {
            setStoreLogoSaving(false);
            setTimeout(() => setStoreLogoMsg(""), 3000);
        }
    };

    const removeStoreLogo = async () => {
        setStoreLogoMsg("");
        setStoreLogoSaving(true);
        try {
            const res = await smartFetch(`/agent/store-logo`, {
                method: "POST",
                headers: agentHeaders(),
                body: JSON.stringify({ agent_id: user.id, logo_base64: "" }),
            });
            const data = await res.json();
            if (data.status === "success") {
                setStoreLogo("");
                setStoreLogoPreview("");
                setStoreLogoMsg("Removed — back to the default EVOS logo");
            } else {
                setStoreLogoMsg(data.error || "Failed to remove logo");
            }
        } catch { setStoreLogoMsg("Network error"); }
        finally {
            setStoreLogoSaving(false);
            setTimeout(() => setStoreLogoMsg(""), 3000);
        }
    };

    const nameLocked = storeNameSaving || storeNameInput.trim() === storeName;
    const logoLocked = storeLogoSaving || !storeLogoPreview || storeLogoPreview === storeLogo;
    const shownName = storeName || user?.username || "Your store";
    const shareText = `Buy data bundles from ${shownName}: ${storeLink}`;
    const msgColor = (m) => (m.startsWith("✅") ? "#4ade80" : m.startsWith("Removed") ? "#b3bece" : "#f87171");

    return (
        <div style={styles.container}>
            <div style={styles.topBar}>
                <button style={styles.backCircle} onClick={() => setPage("agent-dashboard")} aria-label="Back">←</button>
                <div>
                    <div style={styles.title}>Store settings</div>
                    <div style={styles.subtitle}>Your link, name and logo</div>
                </div>
            </div>

            <div style={styles.wrapper}>
                {error && <div style={styles.errorBox}>⚠️ {error}</div>}

                {loading ? (
                    <p style={styles.emptyText}>Loading your store settings...</p>
                ) : (
                    <>
                        {/* PREVIEW: what customers see */}
                        <div style={styles.preview}>
                            <div style={styles.previewTop}>
                                <img
                                    src={storeLogoPreview || asset("evosdata.png")}
                                    alt=""
                                    style={styles.previewLogo}
                                />
                                <div style={{ minWidth: 0 }}>
                                    <div style={styles.previewName}>{shownName}</div>
                                    <div style={styles.previewLive}><span style={styles.dot} /> Store online</div>
                                </div>
                            </div>
                            <div style={styles.linkBox}>{storeLink}</div>
                            <div style={styles.shareRow}>
                                <button style={styles.copyBtn} onClick={copyLink}>{copied ? "Copied" : "Copy link"}</button>
                                <button
                                    style={styles.waBtn}
                                    onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank")}
                                >
                                    Share on WhatsApp
                                </button>
                            </div>
                            <button style={styles.visitBtn} onClick={() => window.open(storeLink, "_blank")}>Visit my store</button>
                        </div>

                        {/* NAME */}
                        <div style={styles.card}>
                            <div style={styles.cardTitle}>Store name</div>
                            <p style={styles.cardHint}>
                                Shown at the top of your store and in your link:{" "}
                                <span style={styles.mono}>/store/{user?.id}/{storeName ? slugify(storeName) : "your-store-name"}</span>
                            </p>
                            <input
                                type="text"
                                placeholder={`e.g. ${user?.username || "My Data Store"}`}
                                value={storeNameInput}
                                maxLength={40}
                                onChange={(e) => setStoreNameInput(e.target.value)}
                                style={styles.cardInput}
                            />
                            <div style={styles.metaRow}>
                                <span style={styles.count}>{storeNameInput.length}/40</span>
                                {storeNameMsg && <span style={{ fontSize: 12.5, fontWeight: 700, color: msgColor(storeNameMsg) }}>{storeNameMsg}</span>}
                            </div>
                            <button
                                onClick={saveStoreName}
                                disabled={nameLocked}
                                style={{ ...styles.cardBtn, opacity: nameLocked ? 0.45 : 1, cursor: nameLocked ? "not-allowed" : "pointer" }}
                            >
                                {storeNameSaving ? "Saving..." : "Save name"}
                            </button>
                        </div>

                        {/* SUPPORT CONTACTS */}
                        <div style={styles.card}>
                            <div style={styles.cardTitle}>Support contacts</div>
                            <p style={styles.cardHint}>
                                Shown to your customers when they tap the support button on your store. Leave a box empty to hide that option. With all three empty, customers see EVOS Support.
                            </p>
                            {[["whatsapp", "WhatsApp number", "tel", "0551234567"], ["phone", "Call number", "tel", "0201234567"], ["email", "Email (optional)", "email", "you@example.com"]].map(([k, label, type, ph]) => (
                                <div key={k} style={{ marginBottom: 8 }}>
                                    <div style={{ fontSize: 12, fontWeight: 700, margin: "6px 0 4px" }}>{label}</div>
                                    <input type={type} inputMode={k === "email" ? "email" : "tel"} placeholder={ph} value={ct[k]} maxLength={k === "email" ? 120 : 16}
                                        onChange={(e) => setCt({ ...ct, [k]: e.target.value })} style={styles.cardInput} />
                                </div>
                            ))}
                            {ctMsg && <div style={{ fontSize: 12.5, fontWeight: 700, color: msgColor(ctMsg), marginBottom: 6 }}>{ctMsg}</div>}
                            {(() => { const locked = ctSaving || (ct.whatsapp.trim() === ctSaved.whatsapp && ct.phone.trim() === ctSaved.phone && ct.email.trim() === ctSaved.email);
                              return (
                                <button onClick={saveContacts} disabled={locked}
                                    style={{ ...styles.cardBtn, opacity: locked ? 0.45 : 1, cursor: locked ? "not-allowed" : "pointer" }}>
                                    {ctSaving ? "Saving..." : "Save contacts"}
                                </button>); })()}
                        </div>

                        {/* LOGO */}
                        <div style={styles.card}>
                            <div style={styles.cardTitle}>Store logo</div>
                            <p style={styles.cardHint}>
                                Shown at the top of your store. Without one, customers see the default EVOS logo.
                            </p>
                            <div style={styles.logoRow}>
                                <img
                                    src={storeLogoPreview || asset("evosdata.png")}
                                    alt="Store logo preview"
                                    style={styles.logoImg}
                                />
                                <div>
                                    <label style={styles.logoChooseBtn}>
                                        Choose image
                                        <input type="file" accept="image/*" onChange={handleLogoFile} style={{ display: "none" }} />
                                    </label>
                                    <div style={styles.count}>Square images work best</div>
                                </div>
                            </div>
                            {storeLogoMsg && <div style={{ fontSize: 12.5, fontWeight: 700, color: msgColor(storeLogoMsg), marginBottom: 10 }}>{storeLogoMsg}</div>}
                            <div style={{ display: "flex", gap: 8 }}>
                                <button
                                    onClick={saveStoreLogo}
                                    disabled={logoLocked}
                                    style={{ ...styles.cardBtn, marginTop: 0, opacity: logoLocked ? 0.45 : 1, cursor: logoLocked ? "not-allowed" : "pointer" }}
                                >
                                    {storeLogoSaving ? "Saving..." : "Save logo"}
                                </button>
                                {storeLogo && (
                                    <button
                                        onClick={removeStoreLogo}
                                        disabled={storeLogoSaving}
                                        style={{ ...styles.removeBtn, opacity: storeLogoSaving ? 0.5 : 1, cursor: storeLogoSaving ? "not-allowed" : "pointer" }}
                                    >
                                        Remove
                                    </button>
                                )}
                            </div>
                        </div>
                    </>
                )}

                <button style={styles.backDashBtn} onClick={() => setPage("agent-dashboard")}>Back to dashboard</button>
            </div>
        </div>
    );
}

const styles = {
    container: { padding: "16px 16px 80px", minHeight: "auto", fontFamily: "ui-sans-serif, system-ui, Arial", color: "#e5e7eb" },
    topBar: { display: "flex", alignItems: "center", gap: 12, maxWidth: 520, margin: "0 auto 14px" },
    backCircle: { width: 38, height: 38, borderRadius: 12, border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.05)", color: "#b3bece", fontSize: 17, cursor: "pointer", fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" },
    title: { fontSize: 18, fontWeight: 800, color: "#f4f6f9" },
    subtitle: { fontSize: 12, color: "#8b98ab", fontWeight: 600, marginTop: 1 },
    wrapper: { maxWidth: 520, margin: "0 auto" },
    errorBox: { background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171", padding: "12px 16px", borderRadius: 12, fontSize: 14, marginBottom: 16 },
    emptyText: { color: "#8b98ab", fontSize: 14, textAlign: "center", padding: "30px 0", fontWeight: 600 },

    preview: { padding: "18px 16px 16px", borderRadius: 22, marginBottom: 16, background: "linear-gradient(135deg, #1b2a3d, #121b27)", border: "1px solid rgba(255,255,255,0.09)" },
    previewTop: { display: "flex", alignItems: "center", gap: 14, marginBottom: 14 },
    previewLogo: { width: 60, height: 60, objectFit: "cover", borderRadius: 16, border: "1px solid rgba(255,255,255,0.1)", background: "#0b1017", flexShrink: 0 },
    previewName: { fontSize: 21, fontWeight: 800, color: "#f4f6f9", lineHeight: 1.15, wordBreak: "break-word" },
    previewLive: { display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "#8b98ab", fontWeight: 600, marginTop: 4 },
    dot: { width: 8, height: 8, borderRadius: "50%", background: "#22c55e", display: "inline-block" },
    linkBox: { fontSize: 12.5, color: "#b3bece", wordBreak: "break-all", lineHeight: 1.5, background: "#0b1017", padding: "10px 12px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.06)", marginBottom: 12 },
    shareRow: { display: "flex", gap: 10, marginBottom: 10 },
    copyBtn: { flex: 1, padding: 13, borderRadius: 50, border: "none", background: "linear-gradient(135deg,#ffcf5a,#ffb020)", color: "#2a1c00", fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit" },
    waBtn: { flex: 1.3, padding: 13, borderRadius: 50, border: "none", background: "#25D366", color: "#06260f", fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: "inherit" },
    visitBtn: { width: "100%", padding: 12, borderRadius: 50, border: "1px solid rgba(255,255,255,0.12)", background: "transparent", color: "#e5e7eb", fontWeight: 700, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" },

    card: { background: "#161e29", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 20, padding: "18px 16px", marginBottom: 16 },
    cardTitle: { fontWeight: 800, fontSize: 16, color: "#f4f6f9", marginBottom: 4 },
    cardHint: { fontSize: 12.5, color: "#8b98ab", margin: "0 0 14px", lineHeight: 1.6 },
    mono: { color: "#ffcf5a", fontFamily: "monospace", fontSize: 11.5, wordBreak: "break-all" },
    cardInput: { width: "100%", padding: "13px 14px", borderRadius: 14, border: "1px solid rgba(255,255,255,0.1)", background: "#0b1017", color: "#fff", fontSize: 16, fontWeight: 600, marginBottom: 8, boxSizing: "border-box", outline: "none" },
    metaRow: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, minHeight: 18 },
    count: { fontSize: 11.5, color: "#8b98ab", marginTop: 6 },
    cardBtn: { marginTop: 12, width: "100%", padding: 13, borderRadius: 50, border: "none", background: "linear-gradient(135deg,#ffcf5a,#ffb020)", color: "#2a1c00", fontWeight: 800, fontSize: 14.5, fontFamily: "inherit" },
    removeBtn: { padding: "13px 20px", borderRadius: 50, border: "1px solid rgba(239,68,68,0.35)", background: "rgba(239,68,68,0.1)", color: "#f87171", fontWeight: 800, fontSize: 14, fontFamily: "inherit" },
    logoRow: { display: "flex", alignItems: "center", gap: 14, marginBottom: 14 },
    logoImg: { width: 72, height: 72, objectFit: "cover", borderRadius: 18, border: "1px solid rgba(255,255,255,0.1)", background: "#0b1017", flexShrink: 0 },
    logoChooseBtn: { display: "inline-block", padding: "10px 18px", borderRadius: 50, border: "1px solid rgba(255,176,32,0.4)", background: "rgba(255,176,32,0.1)", color: "#ffcf5a", fontWeight: 800, fontSize: 13.5, cursor: "pointer" },
    backDashBtn: { width: "100%", padding: 13, borderRadius: 50, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.09)", color: "#b3bece", fontWeight: 700, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" },
};
