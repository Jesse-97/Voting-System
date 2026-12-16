import React, { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import AuthLayout, { AuthField, SubmitArrow } from "./AuthLayout.js";
import PasswordInput from "../components/PasswordInput.js";
import { LockIcon, MailIcon, UserIcon } from "../components/Icons.js";
import { api } from "../lib/api.js";
import { useAuth } from "../context/auth.js";
import { useToast } from "../context/toast.js";

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const { status, signIn } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const redirectTo = location.state?.from || "/home";

  if (status === "authenticated") return <Navigate to={redirectTo} replace />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const validate = () => {
    if (!USERNAME_RE.test(form.username.trim())) return "Username must be 3–24 characters: letters, numbers, . _ or -";
    if (!EMAIL_RE.test(form.email.trim())) return "Enter a valid email address.";
    if (form.password.length < 8) return "Password must be at least 8 characters.";
    if (form.password !== form.confirm) return "Passwords don't match.";
    return "";
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api("/register", {
        method: "POST",
        body: { username: form.username.trim(), email: form.email.trim(), password: form.password },
      });
      signIn(data);
      toast.success(`Welcome to Vision, ${data.user.username}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Your email is only used to reset your password."
      footer={
        <>
          Already have an account? <Link to="/" state={location.state}>Log in</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField icon={UserIcon} label="Username">
          <input autoFocus autoComplete="username" placeholder="Username" value={form.username} onChange={set("username")} maxLength={24} />
        </AuthField>
        <AuthField icon={MailIcon} label="Email">
          <input type="email" autoComplete="email" placeholder="Email" value={form.email} onChange={set("email")} />
        </AuthField>
        <AuthField icon={LockIcon} label="Password">
          <PasswordInput autoComplete="new-password" placeholder="Password (8+ characters)" value={form.password} onChange={set("password")} />
        </AuthField>
        <AuthField icon={LockIcon} label="Confirm password">
          <PasswordInput autoComplete="new-password" placeholder="Re-enter password" value={form.confirm} onChange={set("confirm")} />
        </AuthField>
        {error && <p className="form-error" role="alert">{error}</p>}
        <SubmitArrow busy={busy} label="Create account" />
      </form>
    </AuthLayout>
  );
}
