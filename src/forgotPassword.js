import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./login.css";
import Toast from "./Toast.js";
import { API_BASE_URL } from "./api.js";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setToast({ msg: "Enter a valid email address", type: "error" });
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`${API_BASE_URL}/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setSent(true);
      else setToast({ msg: data.message || "Something went wrong", type: "error" });
    } catch {
      setToast({ msg: "Network error with server", type: "error" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="login-root">
      <div className="video-background">
        <video autoPlay muted loop playsInline preload="auto">
          <source src="/damascus.mp4" type="video/mp4" />
        </video>
      </div>
      <div className="content">
        <form className="auth-card" onSubmit={handleSubmit}>
          <h1>Forgot password</h1>
          {sent ? (
            <p>If an account exists for that email, a reset link is on its way. Check your inbox and spam folder. The link expires in 30 minutes.</p>
          ) : (
            <>
              <p>Enter the email you signed up with and we'll send you a link to reset your password.</p>
              <input
                type="email"
                placeholder="Email..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
              />
            </>
          )}
          <div className="auth-actions">
            <button type="button" onClick={() => navigate("/")}>Back to login</button>
            {!sent && (
              <button type="submit" className="primary" disabled={sending}>
                {sending ? "Sending..." : "Send link"}
              </button>
            )}
          </div>
        </form>
      </div>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
