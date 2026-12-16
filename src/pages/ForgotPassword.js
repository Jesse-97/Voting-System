import React, { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout, { AuthField, SubmitArrow } from "./AuthLayout.js";
import { MailIcon } from "../components/Icons.js";
import { api } from "../lib/api.js";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/forgot-password", { method: "POST", body: { email: email.trim() } });
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle={sent ? null : "Enter the email you signed up with and we'll send you a reset link."}
      footer={<Link to="/">Back to log in</Link>}
    >
      {sent ? (
        <div className="notice">
          If an account exists for <strong>{email.trim()}</strong>, a reset link is on its way. It expires in 30 minutes, so check
          your spam folder if it doesn't show up.
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit} noValidate>
          <AuthField icon={MailIcon} label="Email">
            <input autoFocus type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </AuthField>
          {error && <p className="form-error" role="alert">{error}</p>}
          <SubmitArrow busy={busy} label="Send reset link" />
        </form>
      )}
    </AuthLayout>
  );
}
