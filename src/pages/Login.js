import React, { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthLayout, { AuthField, SubmitArrow } from "./AuthLayout.js";
import PasswordInput from "../components/PasswordInput.js";
import { LockIcon, UserIcon } from "../components/Icons.js";
import { api } from "../lib/api.js";
import { useAuth } from "../context/auth.js";

export default function Login() {
  const { status, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const redirectTo = location.state?.from || "/home";

  if (status === "authenticated") return <Navigate to={redirectTo} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api("/login", { method: "POST", body: { username: identifier.trim(), password } });
      signIn(data);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to vote and create polls."
      footer={
        <>
          Don't have an account? <Link to="/register" state={location.state}>Register</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField icon={UserIcon} label="Username or email">
          <input
            autoFocus
            autoComplete="username"
            placeholder="Username or email"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
        </AuthField>
        <AuthField icon={LockIcon} label="Password">
          <PasswordInput
            autoComplete="current-password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </AuthField>
        <div className="auth-row">
          <Link to="/forgot-password" className="text-link small">
            Forgot password?
          </Link>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <SubmitArrow busy={busy} label="Log in" />
      </form>
    </AuthLayout>
  );
}
