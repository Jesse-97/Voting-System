import React, { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AccountIcon, HomeIcon, LogoutIcon, MenuIcon } from "./Icons.js";
import ConfirmDialog from "./ConfirmDialog.js";
import { useAuth } from "../context/auth.js";
const logo = "/vector_logo1.png";

export default function AppShell({ children }) {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <div className={`shell ${open ? "nav-open" : ""}`}>
      <header className="topbar">
        <button className="icon-button" onClick={() => setOpen((o) => !o)} aria-label="Open menu" aria-expanded={open}>
          <MenuIcon size={22} />
        </button>
        <NavLink to="/home" className="topbar-brand">
          <img src={logo} alt="" />
          <span className="wordmark">
            Vision<span>.ent</span>
          </span>
        </NavLink>
      </header>

      <nav className="sidebar" aria-label="Main">
        <div className="sidebar-top">
          <button className="sidebar-toggle icon-button" onClick={() => setOpen((o) => !o)} aria-label={open ? "Collapse menu" : "Expand menu"} aria-expanded={open}>
            <MenuIcon size={22} />
          </button>
          <span className="wordmark sidebar-label">
            Vision<span>.ent</span>
          </span>
        </div>
        <div className="sidebar-links">
          <NavLink to="/home" className="sidebar-link" title="Polls">
            <HomeIcon size={22} />
            <span className="sidebar-label">Polls</span>
          </NavLink>
          <NavLink to="/profile" className="sidebar-link" title="Your profile">
            <AccountIcon size={24} />
            <span className="sidebar-label">
              {user?.username}
              {user?.isAdmin && <span className="pill pill-admin">Admin</span>}
            </span>
          </NavLink>
        </div>
        <div className="sidebar-bottom">
          <button className="sidebar-link" onClick={() => setConfirmLogout(true)} title="Log out">
            <LogoutIcon size={22} />
            <span className="sidebar-label">Log out</span>
          </button>
        </div>
      </nav>
      {open && <div className="nav-scrim" onClick={() => setOpen(false)} />}

      <div className="shell-content">{children}</div>

      {confirmLogout && (
        <ConfirmDialog
          title="Log out?"
          message="You'll need to log in again to vote or create polls."
          confirmLabel="Log out"
          onCancel={() => setConfirmLogout(false)}
          onConfirm={signOut}
        />
      )}
    </div>
  );
}
