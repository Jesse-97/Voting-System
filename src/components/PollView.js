import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChatIcon, CheckIcon, EditIcon, LinkIcon, LockSmallIcon } from "./Icons.js";
import Discussion from "./Discussion.js";
import { usePollChannel } from "../lib/realtime.js";
import { Pie, StatusPill } from "./PollCard.js";
import { api } from "../lib/api.js";
import { useToast } from "../context/toast.js";
import { copyText, formatDateTime, isEnded, leadingOptionIds, optionColor, percent, pollUrl, relativeTime } from "../lib/polls.js";

// Shared body of a poll: used in the modal on Home and on the public /poll/:id page.
export default function PollView({ poll, user, onChange, onEdit, onRequireLogin, headingId = "modal-title", initialTab = "results" }) {
  const toast = useToast();
  const [tab, setTab] = useState(initialTab);
  const [messageCount, setMessageCount] = useState(poll.messageCount || 0);
  const pollRef = useRef(poll);
  pollRef.current = poll;

  // Live vote totals from other people; your own selection stays as it is.
  usePollChannel(poll.id, {
    votes: (totals) => {
      const current = pollRef.current;
      const counts = new Map(totals.options.map((o) => [o.id, o.voteCount]));
      onChange({
        ...current,
        options: current.options.map((o) => ({ ...o, voteCount: counts.get(o.id) ?? o.voteCount })),
        totalVotes: totals.totalVotes,
        voterCount: totals.voterCount,
      });
    },
  });

  useEffect(() => {
    if (messageCount !== (poll.messageCount || 0)) onChange({ ...poll, messageCount });
    // only push the count up when it changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageCount]);
  const ended = isEnded(poll);
  const myVote = useMemo(() => poll.myOptionIds || [], [poll.myOptionIds]);
  const [selected, setSelected] = useState(myVote);
  const [busy, setBusy] = useState(false);
  const leaders = leadingOptionIds(poll);
  const canManage = user && (user.isAdmin || poll.createdById === user.id);
  const hasVoted = myVote.length > 0;
  const changed = selected.length !== myVote.length || selected.some((id) => !myVote.includes(id));

  useEffect(() => setSelected(myVote), [myVote]);

  const toggle = (id) => {
    if (ended) return;
    if (!user) return onRequireLogin?.();
    if (poll.allowMultiple) {
      setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    } else {
      setSelected([id]);
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      const updated = await api(`/polls/${poll.id}/vote`, { method: "POST", body: { optionIds: selected } });
      onChange(updated);
      toast.success(hasVoted ? "Vote updated" : "Vote counted");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const retract = async () => {
    setBusy(true);
    try {
      const updated = await api(`/polls/${poll.id}/vote`, { method: "DELETE" });
      onChange(updated);
      toast.info("Vote removed");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const ok = await copyText(pollUrl(poll));
    ok ? toast.success("Link copied") : toast.error("Couldn't copy the link");
  };

  return (
    <div className="poll-view">
      <div className="poll-view-meta">
        <span className="pill">{poll.category}</span>
        {poll.visibility === "private" && (
          <span className="pill">
            <LockSmallIcon size={12} /> Unlisted
          </span>
        )}
        <StatusPill poll={poll} />
      </div>

      <h2 id={headingId} className="poll-view-question">
        {poll.question}
      </h2>
      {poll.description && <p className="poll-view-desc">{poll.description}</p>}
      {poll.tags?.length > 0 && (
        <div className="tag-row">
          {poll.tags.map((tag) => (
            <span key={tag} className="tag">
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="poll-view-summary">
        <Pie poll={poll} size={52} />
        <div>
          <strong>
            {poll.totalVotes} {poll.totalVotes === 1 ? "vote" : "votes"}
          </strong>{" "}
          from {poll.voterCount} {poll.voterCount === 1 ? "person" : "people"}
          <div className="muted small">
            By @{poll.createdBy} · {relativeTime(poll.createdAt)} · {ended ? "Ended" : "Ends"} {formatDateTime(poll.expiresAt)}
          </div>
        </div>
      </div>

      <div className="view-tabs" role="tablist" aria-label="Poll sections">
        <button
          role="tab"
          aria-selected={tab === "results"}
          className={tab === "results" ? "is-active" : ""}
          onClick={() => setTab("results")}
        >
          {ended ? "Results" : "Vote"}
        </button>
        <button
          role="tab"
          aria-selected={tab === "discussion"}
          className={tab === "discussion" ? "is-active" : ""}
          onClick={() => setTab("discussion")}
        >
          <ChatIcon size={15} /> Discussion
          {messageCount > 0 && <span className="count-badge">{messageCount > 99 ? "99+" : messageCount}</span>}
        </button>
        <div className="view-tabs-tools">
          <button className="icon-button" onClick={share} aria-label="Copy link" title="Copy link">
            <LinkIcon size={16} />
          </button>
          {canManage && onEdit && (
            <button className="icon-button" onClick={() => onEdit(poll)} aria-label="Edit poll" title="Edit poll">
              <EditIcon size={16} />
            </button>
          )}
        </div>
      </div>

      {tab === "discussion" ? (
        <Discussion poll={poll} user={user} onRequireLogin={onRequireLogin} onCountChange={setMessageCount} />
      ) : (
        <>
          <fieldset className="option-list" disabled={busy}>
            <legend className="option-hint">{ended ? "Final results" : poll.allowMultiple ? "Choose one or more" : "Choose one"}</legend>
            {poll.options.map((option, index) => {
              const pct = percent(option.voteCount, poll.totalVotes);
              const isSelected = selected.includes(option.id);
              const isMine = myVote.includes(option.id);
              const isLeader = leaders.includes(option.id) && (ended || poll.totalVotes > 0);
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`option ${isSelected ? "is-selected" : ""} ${ended ? "is-readonly" : ""}`}
                  onClick={() => toggle(option.id)}
                  role={poll.allowMultiple ? "checkbox" : "radio"}
                  aria-checked={isSelected}
                  aria-disabled={ended}
                >
                  <span className="option-bar" style={{ width: `${pct}%`, background: optionColor(index) }} />
                  <span className={`option-check ${poll.allowMultiple ? "square" : ""}`}>{isSelected && <CheckIcon size={12} />}</span>
                  <span className="option-text">
                    <i className="dot" style={{ background: optionColor(index) }} />
                    {option.text}
                    {isMine && <span className="pill pill-you">Your vote</span>}
                    {isLeader && ended && <span className="pill pill-win">{leaders.length > 1 ? "Tied" : "Winner"}</span>}
                  </span>
                  <span className="option-stat">
                    {pct}% <span className="muted">· {option.voteCount}</span>
                  </span>
                </button>
              );
            })}
          </fieldset>

          {!ended && (
            <div className="poll-view-actions">
              <span className="muted small action-hint">
                {hasVoted ? (changed ? "You changed your pick" : "You can change your vote until the poll ends") : ""}
              </span>
              <div className="action-group">
                {hasVoted && !changed && (
                  <button className="btn btn-ghost btn-sm" onClick={retract} disabled={busy}>
                    Remove vote
                  </button>
                )}
                {user ? (
                  <button className="btn btn-primary" onClick={submit} disabled={busy || selected.length === 0 || !changed}>
                    {busy ? "Saving…" : hasVoted ? (changed ? "Update vote" : "Voted") : "Submit vote"}
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={onRequireLogin}>
                    Log in to vote
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
