import React, { useEffect } from "react";
const logo = "/vector_logo1.png";

export default function AuthLayout({ title, subtitle, children, footer }) {
  useEffect(() => {
    document.title = `${title} · Vision`;
  }, [title]);

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <img src={logo} alt="" className="auth-logo" />
          <div className="wordmark">
            Vision<span>.ent</span>
          </div>
        </div>
        <div className="auth-heading">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="auth-footer">{footer}</div>}
      </div>
    </main>
  );
}

export function AuthField({ icon: Icon, label, children }) {
  return (
    <label className="auth-field">
      <span className="sr-only">{label}</span>
      <Icon size={20} className="auth-field-icon" />
      {children}
    </label>
  );
}

export function SubmitArrow({ busy, label }) {
  return (
    <button type="submit" className="auth-submit" disabled={busy} aria-label={label}>
      {busy ? <span className="spinner" /> : null}
      <span className="auth-submit-label">{label}</span>
    </button>
  );
}
