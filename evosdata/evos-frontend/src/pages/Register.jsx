import { useState } from "react";
import { registerUser } from "../api";
import { isGhanaPhone, toGhanaPhone, GHANA_ONLY_MSG } from "../lib/ghanaPhone";

export default function Register({ setPage }) {
  const [form, setForm] = useState({
    username: "",
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    ref: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showRef, setShowRef] = useState(false);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleRegister = async () => {
    setError("");
    setSuccess("");

    const { username, fullName, email, phone, password, confirmPassword, ref } = form;

    if (!username || !email || !password) return setError("Username, email and password are required");
    if (username.length < 3) return setError("Username must be at least 3 characters");
    if (password.length < 6) return setError("Password must be at least 6 characters");
    if (password !== confirmPassword) return setError("Passwords do not match");

    const cleanPhone = toGhanaPhone(phone);
    if (!cleanPhone) return setError(GHANA_ONLY_MSG);

    try {
      setLoading(true);
      const res = await registerUser({
        username: username.trim().toLowerCase(),
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: cleanPhone,
        password: password.trim(),
        referred_by: ref.trim() || null,
      });

      const data = res.data;

      if (data.status === "username_taken") return setError("Username already taken");
      if (data.status === "email_taken") return setError("Email already exists");
      if (data.status !== "created") return setError("Registration failed");

      setSuccess("Account created successfully!");
      setTimeout(() => setPage("login"), 1400);
    } catch (err) {
      setError(err.response?.data?.detail || "Server error. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    { key: "username", label: "Username", placeholder: "At least 3 characters", type: "text", auto: "username" },
    { key: "fullName", label: "Full name", placeholder: "As you want it shown", type: "text", auto: "name" },
    { key: "email", label: "Email address", placeholder: "you@example.com", type: "email", auto: "email" },
    { key: "phone", label: "Phone number", placeholder: "e.g. 0551234567", type: "tel", auto: "tel" },
  ];

  const mismatch = form.confirmPassword && form.password !== form.confirmPassword;
  const matches = form.confirmPassword && form.password === form.confirmPassword;

  const Eye = ({ on }) => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {on ? (
        <>
          <path d="M3 3l18 18" /><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.2 9.5 6-.4.8-1.3 2.1-2.7 3.3" /><path d="M6.2 7.7C4.2 9 2.9 10.9 2.5 12c1 1.8 4.5 6 9.5 6 1.5 0 2.8-.4 4-1" /><path d="M9.9 10a3 3 0 0 0 4.1 4.1" />
        </>
      ) : (
        <>
          <path d="M2.5 12C3.5 10.2 7 6 12 6s8.5 4.2 9.5 6c-1 1.8-4.5 6-9.5 6s-8.5-4.2-9.5-6z" /><circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );

  const submit = (e) => { e.preventDefault(); handleRegister(); };

  return (
    <div style={s.page}>
      <form style={s.card} onSubmit={submit} noValidate>
        <h2 style={s.title}>Create your account</h2>
        <p style={s.sub}>Buy data, track orders and use your wallet. It takes a minute.</p>

        {fields.map(({ key, label, placeholder, type, auto }) => (
          <div key={key} style={s.field}>
            <label style={s.label} htmlFor={`reg-${key}`}>{label}</label>
            <input
              id={`reg-${key}`}
              style={s.input}
              type={type}
              autoComplete={auto}
              placeholder={placeholder}
              value={form[key]}
              onChange={(e) => handleChange(key, e.target.value)}
            />
          </div>
        ))}

        <div style={s.field}>
          <label style={s.label} htmlFor="reg-pass">Password</label>
          <div style={s.passWrap}>
            <input
              id="reg-pass"
              style={{ ...s.input, paddingRight: 48 }}
              type={showPass ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={form.password}
              onChange={(e) => handleChange("password", e.target.value)}
            />
            <button type="button" style={s.eyeBtn} onClick={() => setShowPass(!showPass)} aria-label={showPass ? "Hide password" : "Show password"}>
              <Eye on={showPass} />
            </button>
          </div>
        </div>

        <div style={s.field}>
          <label style={s.label} htmlFor="reg-pass2">Confirm password</label>
          <div style={s.passWrap}>
            <input
              id="reg-pass2"
              style={{
                ...s.input,
                paddingRight: 48,
                borderColor: mismatch ? "rgba(239,68,68,0.6)" : matches ? "rgba(34,197,94,0.6)" : "rgba(255,255,255,0.08)",
              }}
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Type it again"
              value={form.confirmPassword}
              onChange={(e) => handleChange("confirmPassword", e.target.value)}
            />
            <button type="button" style={s.eyeBtn} onClick={() => setShowConfirm(!showConfirm)} aria-label={showConfirm ? "Hide password" : "Show password"}>
              <Eye on={showConfirm} />
            </button>
          </div>
          {mismatch && <p style={s.matchHint}>Passwords do not match</p>}
          {matches && <p style={{ ...s.matchHint, color: "#4ade80" }}>Passwords match</p>}
        </div>

        {showRef || form.ref ? (
          <div style={s.field}>
            <label style={s.label} htmlFor="reg-ref">Referral code (optional)</label>
            <input
              id="reg-ref"
              style={s.input}
              type="text"
              placeholder="Enter referral code"
              value={form.ref}
              onChange={(e) => handleChange("ref", e.target.value)}
            />
          </div>
        ) : (
          <button type="button" style={s.refLink} onClick={() => setShowRef(true)}>Have a referral code?</button>
        )}

        {error && <div style={s.errorBox} role="alert">{error}</div>}
        {success && <div style={s.successBox} role="status">{success}</div>}

        <button
          type="submit"
          disabled={loading}
          style={{ ...s.btn, opacity: loading ? 0.65 : 1, cursor: loading ? "not-allowed" : "pointer" }}
        >
          {loading ? "Creating account..." : "Create account"}
        </button>

        <p style={s.switchRow}>
          Already have an account?{" "}
          <button type="button" style={s.switchBtn} onClick={() => setPage("login")}>Sign in</button>
        </p>
      </form>
    </div>
  );
}

const s = {
  page: { display: "flex", justifyContent: "center", padding: "20px 16px 32px" },
  card: { width: "100%", maxWidth: 420, display: "flex", flexDirection: "column", color: "#e5e7eb", fontFamily: "ui-sans-serif, system-ui, Arial" },
  title: { fontSize: 26, fontWeight: 800, color: "#f4f6f9", margin: "4px 0 6px" },
  sub: { fontSize: 13.5, color: "#8b98ab", margin: "0 0 22px", lineHeight: 1.5 },
  field: { marginBottom: 14 },
  label: { display: "block", fontSize: 13, color: "#b3bece", fontWeight: 700, marginBottom: 6 },
  passWrap: { position: "relative", display: "flex", alignItems: "center" },
  input: {
    width: "100%", padding: "14px 16px", borderRadius: 14,
    border: "1.5px solid rgba(255,255,255,0.08)", background: "#161e29",
    color: "#f4f6f9", fontSize: 15, outline: "none", boxSizing: "border-box", fontFamily: "inherit",
  },
  eyeBtn: {
    position: "absolute", right: 6, width: 40, height: 40, background: "none",
    border: "none", cursor: "pointer", color: "#8b98ab", display: "grid", placeItems: "center",
  },
  matchHint: { fontSize: 12, color: "#f87171", margin: "5px 0 0", paddingLeft: 2 },
  refLink: {
    alignSelf: "flex-start", background: "none", border: "none", color: "#ffb020",
    fontSize: 13, fontWeight: 700, cursor: "pointer", padding: "2px 0 14px", fontFamily: "inherit",
  },
  errorBox: {
    background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.35)", color: "#f87171",
    padding: "11px 14px", borderRadius: 14, fontSize: 13, marginBottom: 14, lineHeight: 1.5,
  },
  successBox: {
    background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.35)", color: "#4ade80",
    padding: "11px 14px", borderRadius: 14, fontSize: 13, marginBottom: 14,
  },
  btn: {
    width: "100%", padding: 15, borderRadius: 50, border: "none",
    background: "linear-gradient(135deg,#ffcf5a,#ffb020)", color: "#2a1c00",
    fontWeight: 800, fontSize: 15.5, marginBottom: 16, fontFamily: "inherit",
  },
  switchRow: { textAlign: "center", fontSize: 13.5, color: "#8b98ab", margin: 0 },
  switchBtn: { background: "none", border: "none", color: "#ffb020", fontWeight: 800, fontSize: 13.5, cursor: "pointer", padding: 0, fontFamily: "inherit" },
};
