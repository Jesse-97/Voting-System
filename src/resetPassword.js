import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "./login.css";
import Toast from "./Toast.js";
import { API_BASE_URL } from "./api.js";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [repassword, setRePassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      setToast({ msg: "Password must be at least 8 characters", type: "error" });
      return;
    }
    if (password !== repassword) {
      setToast({ msg: "Passwords do not match", type: "error" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) setDone(true);
      else setToast({ msg: data.message || "Could not reset password", type: "error" });
    } catch {
      setToast({ msg: "Network error with server", type: "error" });
    } finally {
      setSaving(false);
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
          <h1>Set a new password</h1>
          {!token ? (
            <p>This reset link is missing its token. Request a new one from the login page.</p>
          ) : done ? (
            <p>Your password has been updated. You can log in with it now.</p>
          ) : (
            <>
              <input
                type="password"
                placeholder="New password (8+ characters)..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
              <input
                type="password"
                placeholder="Re-enter new password..."
                value={repassword}
                onChange={(e) => setRePassword(e.target.value)}
              />
            </>
          )}
          <div className="auth-actions">
            <button type="button" onClick={() => navigate(token && !done ? "/forgot-password" : "/")}>
              {token && !done ? "Request a new link" : "Back to login"}
            </button>
            {token && !done && (
              <button type="submit" className="primary" disabled={saving}>
                {saving ? "Saving..." : "Update password"}
              </button>
            )}
          </div>
        </form>
      </div>
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
