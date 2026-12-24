import { useEffect, useState } from "react";
import { userApi } from "../lib/userApi";
import { Icon, WhatsAppIcon } from "../components/Icons";
import { openCommunity, SUPPORT_URL } from "../lib/community";
import { asset } from "../lib/basePath";

// Same network colours and logo files as Shop / Buy data.
const NETS = [
  { key: "MTN", label: "MTN", logo: asset("images/mtn.png"), tile: "#FFCC00" },
  { key: "TELECEL", label: "Telecel", logo: asset("images/telecel.png"), tile: "#FF5A5A" },
  { key: "AIRTELTIGO", label: "AirtelTigo", logo: asset("images/airteltigo.png"), tile: "#4D9AFF" },
];
const netOf = (n) => NETS.find((x) => x.key === String(n || "").toUpperCase().replace(/[\s-]/g, ""));

const STATUS = {
  successful: { c: "#4ade80", label: "Delivered" },
  delivered: { c: "#4ade80", label: "Delivered" },
  processing: { c: "#5eead4", label: "Processing" },
  paid: { c: "#ffb020", label: "Paid" },
  failed: { c: "#f87171", label: "Failed" },
};
const statusOf = (s) => STATUS[s] || { c: "#ffb020", label: s || "Pending" };

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
const money = (n) => Number(n || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Dashboard({ setPage, user }) {
  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState(null);
  const [walletFailed, setWalletFailed] = useState(false);
  const [wtab, setWtab] = useState("all");   // all | in | out
  const [stats, setStats] = useState({ my_orders: 0, my_successful_orders: 0, transactions: [] });

  const isAgentActive = user?.role === "agent" && user?.agent_status === "approved";

  useEffect(() => { if (!user) setPage("login"); }, [user, setPage]);

  useEffect(() => {
    if (!user?.id) return;
    let off = false;
    (async () => {
      try {
        const r = await userApi(user, `/today/${user.id}`);
        if (off) return;
        if (r.needsLogin) { setPage("login"); return; }
        const data = r.data;
        if (!r.ok || !data?.user) throw new Error("dashboard unavailable");
        setStats({
          my_orders: data.user.my_orders || 0,
          my_successful_orders: data.user.my_successful_orders || 0,
          transactions: data.user.transactions || [],
        });
      } catch (error) {
        console.log("Dashboard error:", error);
      } finally {
        if (!off) setLoading(false);
      }
    })();
    (async () => {
      const r = await userApi(user, `/wallet/me?user_id=${user.id}`);
      if (off) return;
      if (r.ok && r.data?.status === "ok") setWallet(r.data); else setWalletFailed(true);
    })();
    return () => { off = true; };
  }, [user, setPage]);

  const rate = stats.my_orders ? Math.round((stats.my_successful_orders / stats.my_orders) * 100) : 0;
  const allTxs = (wallet && wallet.transactions) || [];
  const walletTxs = allTxs.filter((t) => wtab === "all" || (wtab === "in" ? t.type === "credit" : t.type !== "credit")).slice(0, 4);
  const name = user?.username || user?.email || "friend";

  return (
    <div className="cd fade-in">
      <style>{css}</style>

      <header className="cd-top">
        <div className="cd-hi">{greeting()}</div>
        <h1 className="cd-name">{name}</h1>
      </header>

      {/* WALLET */}
      <section className="cd-wallet">
        <div className="cd-w-row">
          <div>
            <div className="cd-w-lbl">Wallet balance</div>
            <div className="cd-w-bal">{wallet ? `GH₵ ${money(wallet.balance)}` : walletFailed ? "GH₵ --" : "…"}</div>
          </div>
          <div className="cd-w-acts">
            <button className="cd-w-btn" onClick={() => setPage("wallet-topup")}>+ Top up</button>
            <button className="cd-w-btn cd-w-btn2" onClick={() => setPage("orders")}>Orders</button>
          </div>
        </div>
        <p className="cd-w-hint">Pay from your wallet at checkout for a cheaper price. Top-ups are free, and the wallet is for buying only.</p>
        {allTxs.length > 0 && (
          <div className="cd-w-tabs" role="tablist" aria-label="Wallet activity">
            {[["all", "All"], ["in", "Money in"], ["out", "Money out"]].map(([k, label]) => (
              <button key={k} role="tab" aria-selected={wtab === k} className={wtab === k ? "on" : ""} onClick={() => setWtab(k)}>{label}</button>
            ))}
          </div>
        )}
        {allTxs.length > 0 && walletTxs.length === 0 && <p className="cd-w-hint">Nothing here yet.</p>}
        {walletTxs.length > 0 && (
          <div className="cd-w-list">
            {walletTxs.map((t, i) => (
              <div key={i} className="cd-w-tx">
                <span>{t.label}</span>
                <b>{t.type === "credit" ? "+" : "−"}GH₵ {money(t.amount)}</b>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* BUY DATA */}
      <div className="cd-h"><h2>Buy data</h2></div>
      <div className="cd-nets">
        {NETS.map((n) => (
          <button key={n.key} className="cd-net" style={{ background: n.tile }} onClick={() => setPage("shop")}>
            <img src={n.logo} alt="" />
            <span>{n.label}</span>
          </button>
        ))}
      </div>

      {/* SHORTCUTS */}
      <div className="cd-shortcuts">
        <button onClick={() => setPage("orders")}><Icon name="box" size={20} /><span>My orders</span></button>
        <button onClick={() => setPage("eta-track")}><Icon name="pin" size={20} /><span>Track order</span></button>
        <button onClick={() => setPage(isAgentActive ? "agent-dashboard" : "become-agent")}>
          <Icon name={isAgentActive ? "rocket" : "user"} size={20} /><span>{isAgentActive ? "Agent hub" : "Become agent"}</span>
        </button>
      </div>

      {/* OVERVIEW */}
      <div className="cd-h"><h2>Your orders</h2></div>
      {loading ? (
        <div className="cd-skel" />
      ) : (
        <div className="cd-stats">
          <div><b>{stats.my_orders}</b><span>Orders</span></div>
          <div><b>{stats.my_successful_orders}</b><span>Delivered</span></div>
          <div><b>{rate}%</b><span>Success</span></div>
        </div>
      )}

      {/* RECENT */}
      {!loading && stats.transactions.length > 0 && (
        <>
          <div className="cd-h"><h2>Recent orders</h2><button className="cd-link" onClick={() => setPage("orders")}>See all</button></div>
          <div className="cd-list">
            {stats.transactions.slice(0, 5).map((tx, i) => {
              const st = statusOf(tx.status);
              const n = netOf(tx.network);
              return (
                <div key={i} className="cd-row">
                  <span className="cd-dot" style={{ background: n ? n.tile : "#2a3646" }}>
                    {n ? <img src={n.logo} alt="" /> : null}
                  </span>
                  <div className="cd-row-m">
                    <b>{tx.network} {tx.amount?.split(" - ")[0]}</b>
                    <small>{tx.phone_number}</small>
                  </div>
                  <span className="cd-chip" style={{ color: st.c, background: st.c + "1f" }}>{st.label}</span>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* HELP */}
      <div className="cd-h"><h2>Need a hand?</h2></div>
      <div className="cd-help">
        <a href={SUPPORT_URL} target="_blank" rel="noreferrer"><WhatsAppIcon size={20} /> WhatsApp support</a>
        <button onClick={openCommunity}><WhatsAppIcon size={20} /> Join community</button>
        <a href="mailto:support@evoshub.xyz"><Icon name="share" size={18} /> Email us</a>
      </div>

      <p className="cd-foot">© 2026 Evoxera Technology. All rights reserved.</p>
    </div>
  );
}

const css = `
.cd { max-width: 560px; margin: 0 auto; padding: 16px 16px 8px; color: var(--text); }
.cd-top { margin: 2px 2px 14px; }
.cd-hi { font-size: 13px; color: #8b98ab; font-weight: 600; }
.cd-name { font-size: 24px; font-weight: 800; color: #f4f6f9; margin: 2px 0 0; overflow-wrap: anywhere; line-height: 1.15; }

.cd-wallet { padding: 16px 18px; border-radius: 22px; background: linear-gradient(135deg, #ffcf5a, #ffb020); color: #2a1c00; }
.cd-w-row { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 12px; }
.cd-w-lbl { font-size: 12px; font-weight: 700; opacity: .8; }
.cd-w-bal { white-space: nowrap; font-size: 30px; font-weight: 800; line-height: 1.15; margin-top: 2px; font-variant-numeric: tabular-nums; }
.cd-w-btn { border: 0; border-radius: 50px; padding: 11px 16px; background: #2a1c00; color: #ffcf5a; font-weight: 800; font-size: 14px; cursor: pointer; font-family: inherit; flex-shrink: 0; }
.cd-w-acts { display: flex; gap: 8px; flex-shrink: 0; }
.cd-w-btn2 { background: rgba(42,28,0,.14); color: #2a1c00; }
.cd-w-tabs { display: flex; gap: 6px; margin-top: 12px; }
.cd-w-tabs button { border: 0; border-radius: 99px; padding: 5px 11px; background: rgba(42,28,0,.12); color: #4a3300; font: 700 12px inherit; font-family: inherit; cursor: pointer; }
.cd-w-tabs button.on { background: #2a1c00; color: #ffcf5a; }
.cd-w-hint { font-size: 12px; line-height: 1.5; margin: 10px 0 0; color: #4a3300; font-weight: 600; }
.cd-w-list { margin-top: 10px; padding-top: 8px; border-top: 1px dashed rgba(42,28,0,.28); }
.cd-w-tx { display: flex; justify-content: space-between; gap: 10px; font-size: 12.5px; padding: 3px 0; font-weight: 600; }
.cd-w-tx b { font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }

.cd-h { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 22px 2px 10px; }
.cd-h h2 { font-size: 15px; font-weight: 800; color: #f4f6f9; }
.cd-link { background: none; border: 0; color: #ffb020; font-size: 13px; font-weight: 700; cursor: pointer; font-family: inherit; }

.cd-nets { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; }
.cd-net { border: 0; border-radius: 18px; padding: 14px 6px 12px; display: flex; flex-direction: column; align-items: center; gap: 8px; cursor: pointer; font-family: inherit; }
.cd-net img { height: 34px; max-width: 78%; object-fit: contain; }
.cd-net span { font-size: 13px; font-weight: 800; color: #16130a; }
.cd-net:nth-child(2) span, .cd-net:nth-child(3) span { color: #fff; }

.cd-shortcuts { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 8px; margin-top: 10px; }
.cd-shortcuts button { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 4px; border-radius: 16px; background: #161e29; border: 1px solid rgba(255,255,255,.07); color: #d4dbe4; font-size: 12.5px; font-weight: 700; cursor: pointer; font-family: inherit; }
.cd-shortcuts svg { color: #ffb020; }

.cd-stats { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); background: #161e29; border: 1px solid rgba(255,255,255,.07); border-radius: 18px; }
.cd-stats div { padding: 14px 8px; text-align: center; }
.cd-stats div + div { border-left: 1px solid rgba(255,255,255,.07); }
.cd-stats b { display: block; font-size: 24px; font-weight: 800; color: #f4f6f9; font-variant-numeric: tabular-nums; }
.cd-stats span { font-size: 12px; color: #8b98ab; font-weight: 600; }
.cd-skel { height: 76px; border-radius: 18px; background: linear-gradient(90deg,#161e29,#1d2836,#161e29); background-size: 200% 100%; animation: cdSh 1.3s linear infinite; }
@keyframes cdSh { to { background-position: -200% 0; } }

.cd-list { display: grid; gap: 8px; }
.cd-row { display: flex; align-items: center; gap: 12px; padding: 11px 14px; border-radius: 16px; background: #161e29; border: 1px solid rgba(255,255,255,.07); min-width: 0; }
.cd-dot { width: 38px; height: 38px; border-radius: 12px; display: grid; place-items: center; flex-shrink: 0; overflow: hidden; }
.cd-dot img { width: 80%; height: 60%; object-fit: contain; }
.cd-row-m { flex: 1; min-width: 0; }
.cd-row-m b { display: block; font-size: 14px; color: #f4f6f9; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cd-row-m small { color: #8b98ab; font-size: 12px; }
.cd-chip { padding: 4px 11px; border-radius: 50px; font-size: 11.5px; font-weight: 800; flex-shrink: 0; }

.cd-help { display: grid; gap: 8px; }
.cd-help a, .cd-help button { display: flex; align-items: center; gap: 10px; padding: 13px 16px; border-radius: 50px; background: rgba(255,255,255,.04); border: 1px solid rgba(255,255,255,.09); color: #d4dbe4; font-weight: 700; font-size: 14px; text-decoration: none; cursor: pointer; font-family: inherit; }
.cd-help svg { color: #4ade80; }
.cd-foot { text-align: center; font-size: 11.5px; color: #6c7a8f; margin: 26px 0 6px; }

@media (min-width: 640px) {
  .cd { padding: 22px 22px 8px; }
  .cd-help { grid-template-columns: repeat(3, 1fr); }
}
`;
