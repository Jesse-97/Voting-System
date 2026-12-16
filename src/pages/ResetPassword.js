import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout, { AuthField, SubmitArrow } from "./AuthLayout.js";
import PasswordInput from "../components/PasswordInput.js";
import { LockIcon } from "../components/Icons.js";
import { api } from "../lib/api.js";
import { useToast } from "../context/toast.js";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords don't match.");
    setBusy(true);
    setError("");
    try {
      await api("/reset-password", { method: "POST", body: { token, password } });
      toast.success("Password updated. Log in with your new password.");
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <AuthLayout title="Link not valid" footer={<Link to="/forgot-password">Request a new link</Link>}>
        <div className="notice">This reset link is missing its token. Request a new one and use the latest email.</div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Set a new password" subtitle="You will be signed out on your other devices." footer={<Link to="/forgot-password">Request a new link</Link>}>
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField icon={LockIcon} label="New password">
          <PasswordInput autoFocus autoComplete="new-password" placeholder="New password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
        </AuthField>
        <AuthField icon={LockIcon} label="Confirm new password">
          <PasswordInput autoComplete="new-password" placeholder="Re-enter new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </AuthField>
        {error && <p className="form-error" role="alert">{error}</p>}
        <SubmitArrow busy={busy} label="Update password" />
      </form>
    </AuthLayout>
  );
}
