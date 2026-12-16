import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell.js";
import ConfirmDialog from "../components/ConfirmDialog.js";
import PollForm from "../components/PollForm.js";
import { StatusPill } from "../components/PollCard.js";
import { EditIcon, LinkIcon, LockSmallIcon, LogoutIcon, RefreshIcon, StopIcon, TrashIcon } from "../components/Icons.js";
import { api } from "../lib/api.js";
import { copyText, isEnded, pollUrl, relativeTime } from "../lib/polls.js";
import { useAuth } from "../context/auth.js";
import { useToast } from "../context/toast.js";

function EmailSetting({ user, onSaved }) {
  const toast = useToast();
  const [editing, setEditing] = useState(!user.email);
  const [email, setEmail] = useState(user.email || "");
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { user: updated } = await api("/me/email", { method: "PUT", body: { email } });
      onSaved(updated);
      setEditing(false);
      toast.success("Email saved");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return (
      <div className="detail-value">
        {user.email}
        <button className="text-link small" onClick={() => setEditing(true)}>
          Change
        </button>
      </div>
    );
  }

  return (
    <form className="inline-form" onSubmit={save}>
      {!user.email && <p className="notice notice-warn small">Add an email so you can reset your password if you forget it.</p>}
      <div className="inline-form-row">
        <input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
        <button className="btn btn-primary btn-sm" disabled={busy || !email.trim()}>
          {busy ? "Saving…" : "Save"}
        </button>
        {user.email && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default function Profile() {
  const { user, setUser, signOut } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState("mine");
  const [polls, setPolls] = useState([]);
  const [state, setState] = useState("loading");
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    document.title = "Profile · Vision";
  }, []);

  const load = useCallback(async () => {
    setState("loading");
    try {
      setPolls(await api(`/polls?scope=${tab}`));
      setState("ready");
    } catch (err) {
      toast.error(err.message);
      setState("error");
    }
  }, [tab, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const stats = useMemo(() => {
    const mine = tab === "mine" ? polls : polls.filter((p) => p.createdById === user.id);
    return {
      polls: mine.length,
      active: mine.filter((p) => !isEnded(p)).length,
      votes: mine.reduce((sum, p) => sum + p.voterCount, 0),
    };
  }, [polls, tab, user.id]);

  const replace = (updated) => setPolls((list) => list.map((p) => (p.id === updated.id ? updated : p)));

  const endNow = (poll) =>
    setConfirm({
      title: "End this poll now?",
      message: `"${poll.question}" will stop accepting votes. Results stay visible.`,
      confirmLabel: "End poll",
      action: async () => {
        try {
          replace(await api(`/polls/${poll.id}`, { method: "PUT", body: { expiresAt: new Date().toISOString() } }));
          toast.success("Poll ended");
        } catch (err) {
          toast.error(err.message);
        }
        setConfirm(null);
      },
    });

  const remove = (poll) =>
    setConfirm({
      title: "Delete this poll?",
      message: `"${poll.question}"${
        poll.voterCount ? ` and the votes from ${poll.voterCount} ${poll.voterCount === 1 ? "person" : "people"}` : ""
      } will be deleted. This can't be undone.`,
      confirmLabel: "Delete",
      danger: true,
      action: async () => {
        try {
          await api(`/polls/${poll.id}`, { method: "DELETE" });
          setPolls((list) => list.filter((p) => p.id !== poll.id));
          toast.success("Poll deleted");
        } catch (err) {
          toast.error(err.message);
        }
        setConfirm(null);
      },
    });

  const share = async (poll) => ((await copyText(pollUrl(poll))) ? toast.success("Link copied") : toast.error("Couldn't copy the link"));

  return (
    <AppShell>
      <main className="profile">
        <section className="panel account">
          <div className="avatar" aria-hidden="true">
            {user.username.slice(0, 1).toUpperCase()}
          </div>
          <div className="account-main">
            <h1>
              {user.username} {user.isAdmin && <span className="pill pill-admin">Admin</span>}
            </h1>
            <p className="muted small">Member since {new Date(user.createdAt).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setConfirm({ title: "Log out?", message: "You'll need to log in again to vote or create polls.", confirmLabel: "Log out", action: signOut })}>
            <LogoutIcon size={15} /> Log out
          </button>
          <div className="account-details">
            <div className="detail">
              <span className="detail-label">Email</span>
              <EmailSetting user={user} onSaved={setUser} />
            </div>
            <div className="stat-row">
              <div className="stat">
                <strong>{stats.polls}</strong>
                <span>polls created</span>
              </div>
              <div className="stat">
                <strong>{stats.active}</strong>
                <span>still open</span>
              </div>
              <div className="stat">
                <strong>{stats.votes}</strong>
                <span>people voted</span>
              </div>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            {user.isAdmin ? (
              <div className="segmented segmented-compact" role="tablist">
                <button role="tab" aria-selected={tab === "mine"} className={tab === "mine" ? "is-active" : ""} onClick={() => setTab("mine")}>
                  My polls
                </button>
                <button role="tab" aria-selected={tab === "all"} className={tab === "all" ? "is-active" : ""} onClick={() => setTab("all")}>
                  All polls
                </button>
              </div>
            ) : (
              <h2>My polls</h2>
            )}
            <button className="icon-button" onClick={load} aria-label="Refresh">
              <RefreshIcon size={16} />
            </button>
          </div>

          {state === "loading" && <div className="list-skeleton" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="sk sk-row" />)}</div>}

          {state === "ready" && polls.length === 0 && (
            <div className="empty compact">
              <p className="muted">You haven't created any polls yet.</p>
              <button className="btn btn-primary btn-sm" onClick={() => navigate("/home")}>
                Go create one
              </button>
            </div>
          )}

          {state === "ready" && polls.length > 0 && (
            <ul className="manage-list">
              {polls.map((poll) => {
                const ended = isEnded(poll);
                return (
                  <li key={poll.id} className="manage-row">
                    <button className="manage-main" onClick={() => navigate(`/poll/${poll.id}`)}>
                      <span className="manage-question">{poll.question}</span>
                      <span className="manage-meta">
                        <StatusPill poll={poll} />
                        {poll.visibility === "private" && (
                          <span className="pill">
                            <LockSmallIcon size={12} /> Unlisted
                          </span>
                        )}
                        <span className="muted small">
                          {poll.voterCount} {poll.voterCount === 1 ? "voter" : "voters"} · {tab === "all" ? `@${poll.createdBy} · ` : ""}
                          {relativeTime(poll.createdAt)}
                        </span>
                      </span>
                    </button>
                    <div className="manage-actions">
                      <button className="icon-button" onClick={() => share(poll)} aria-label="Copy link" title="Copy link">
                        <LinkIcon size={16} />
                      </button>
                      <button className="icon-button" onClick={() => setEditing(poll)} aria-label="Edit" title="Edit">
                        <EditIcon size={16} />
                      </button>
                      {!ended && (
                        <button className="icon-button" onClick={() => endNow(poll)} aria-label="End now" title="End now">
                          <StopIcon size={16} />
                        </button>
                      )}
                      <button className="icon-button danger" onClick={() => remove(poll)} aria-label="Delete" title="Delete">
                        <TrashIcon size={16} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      {editing && (
        <PollForm
          poll={editing}
          onClose={() => setEditing(null)}
          onSaved={(poll) => {
            setEditing(null);
            replace(poll);
            toast.success("Poll updated");
          }}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          danger={confirm.danger}
          onCancel={() => setConfirm(null)}
          onConfirm={confirm.action}
        />
      )}
    </AppShell>
  );
}
