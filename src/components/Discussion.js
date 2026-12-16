import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import ConfirmDialog from "./ConfirmDialog.js";
import { ArrowDownIcon, ChatIcon, SendIcon, TrashIcon } from "./Icons.js";
import { api } from "../lib/api.js";
import { relativeTime } from "../lib/polls.js";
import { useToast } from "../context/toast.js";

const POLL_MS = 4000;
const MAX_LENGTH = 1000;
const GROUP_MS = 5 * 60 * 1000;

// Merge a freshly fetched newest page into what's already loaded (keeps older pages, drops deleted ones).
function mergeLatest(current, latest) {
  if (!latest.length) return [];
  const oldestFresh = new Date(latest[0].createdAt).getTime();
  const older = current.filter((m) => new Date(m.createdAt).getTime() < oldestFresh);
  return [...older, ...latest];
}

export default function Discussion({ poll, user, onRequireLogin, onCountChange }) {
  const toast = useToast();
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [state, setState] = useState("loading");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [unseen, setUnseen] = useState(0);
  const [toDelete, setToDelete] = useState(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const stickToBottom = useRef(true);
  const scrollMode = useRef("bottom"); // "bottom" | "keep" | null
  const prevHeight = useRef(0);
  const lastId = useRef(null);

  const nearBottom = () => {
    const el = listRef.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 60;
  };

  const refresh = useCallback(
    async (initial = false) => {
      try {
        const data = await api(`/polls/${poll.id}/messages`);
        setMessages((current) => {
          const merged = initial ? data.messages : mergeLatest(current, data.messages);
          const newest = merged[merged.length - 1]?.id || null;
          if (!initial && newest && newest !== lastId.current) {
            if (stickToBottom.current) scrollMode.current = "bottom";
            else setUnseen((n) => n + merged.filter((m) => !current.some((c) => c.id === m.id)).length);
          }
          lastId.current = newest;
          return merged;
        });
        if (initial) setHasMore(data.hasMore);
        onCountChange?.(data.total);
        setState("ready");
      } catch (err) {
        if (initial) setState("error");
      }
    },
    [poll.id, onCountChange],
  );

  useEffect(() => {
    scrollMode.current = "bottom";
    refresh(true);
    const timer = setInterval(() => !document.hidden && refresh(false), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (scrollMode.current === "bottom") el.scrollTop = el.scrollHeight;
    else if (scrollMode.current === "keep") el.scrollTop = el.scrollHeight - prevHeight.current;
    scrollMode.current = null;
  }, [messages]);

  const onScroll = () => {
    stickToBottom.current = nearBottom();
    if (stickToBottom.current) setUnseen(0);
  };

  const jumpToLatest = () => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    setUnseen(0);
  };

  const loadOlder = async () => {
    if (!messages.length) return;
    setLoadingOlder(true);
    try {
      const data = await api(`/polls/${poll.id}/messages?before=${messages[0].id}`);
      prevHeight.current = listRef.current?.scrollHeight || 0;
      scrollMode.current = "keep";
      setMessages((current) => [...data.messages.filter((m) => !current.some((c) => c.id === m.id)), ...current]);
      setHasMore(data.hasMore);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingOlder(false);
    }
  };

  const send = async (e) => {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const message = await api(`/polls/${poll.id}/messages`, { method: "POST", body: { body } });
      setDraft("");
      scrollMode.current = "bottom";
      stickToBottom.current = true;
      lastId.current = message.id;
      setMessages((current) => [...current, message]);
      onCountChange?.((n) => n + 1);
      inputRef.current?.focus();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  const remove = async () => {
    const target = toDelete;
    try {
      await api(`/polls/${poll.id}/messages/${target.id}`, { method: "DELETE" });
      setMessages((current) => current.filter((m) => m.id !== target.id));
      onCountChange?.((n) => Math.max(0, n - 1));
      toast.info("Message deleted");
    } catch (err) {
      toast.error(err.message);
    }
    setToDelete(null);
  };

  // auto-grow the composer up to ~5 lines
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [draft]);

  return (
    <div className="discussion">
      <div className="message-list" ref={listRef} onScroll={onScroll} aria-live="polite" aria-label="Discussion messages">
        {hasMore && (
          <button className="btn btn-ghost btn-sm load-older" onClick={loadOlder} disabled={loadingOlder}>
            {loadingOlder ? "Loading…" : "Load earlier messages"}
          </button>
        )}

        {state === "loading" && (
          <div className="message-skeleton" aria-hidden="true">
            {[70, 45, 60].map((w, i) => (
              <div key={i} className="sk sk-bubble" style={{ width: `${w}%`, marginLeft: i === 1 ? "auto" : 0 }} />
            ))}
          </div>
        )}

        {state === "error" && <p className="muted small discussion-empty">Couldn't load the discussion. It will retry automatically.</p>}

        {state === "ready" && messages.length === 0 && (
          <div className="discussion-empty">
            <ChatIcon size={26} />
            <p>No messages yet.</p>
            <p className="muted small">{user ? "Start the conversation about this poll." : "Log in to start the conversation."}</p>
          </div>
        )}

        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const mine = user && m.userId === user.id;
          const grouped = prev && prev.userId === m.userId && new Date(m.createdAt) - new Date(prev.createdAt) < GROUP_MS;
          return (
            <div key={m.id} className={`message ${mine ? "is-mine" : ""} ${grouped ? "is-grouped" : ""}`}>
              {!grouped && (
                <div className="message-head">
                  <span className="message-avatar" aria-hidden="true">
                    {m.username.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="message-author">{mine ? "You" : m.username}</span>
                  {m.isPollAuthor && <span className="pill pill-you">Author</span>}
                  <time className="message-time" dateTime={m.createdAt} title={new Date(m.createdAt).toLocaleString()}>
                    {relativeTime(m.createdAt)}
                  </time>
                </div>
              )}
              <div className="message-row">
                <p className="message-body">{m.body}</p>
                {m.canDelete && (
                  <button className="icon-button message-delete" onClick={() => setToDelete(m)} aria-label="Delete message" title="Delete">
                    <TrashIcon size={13} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {unseen > 0 && (
        <button className="new-messages" onClick={jumpToLatest}>
          <ArrowDownIcon size={14} /> {unseen} new {unseen === 1 ? "message" : "messages"}
        </button>
      )}

      {user ? (
        <form className="composer" onSubmit={send}>
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            maxLength={MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Write a message…"
            aria-label="Message"
          />
          <button className="btn btn-primary composer-send" disabled={sending || !draft.trim()} aria-label="Send message">
            <SendIcon size={16} />
          </button>
          {draft.length > MAX_LENGTH - 150 && (
            <span className="composer-count">
              {draft.length}/{MAX_LENGTH}
            </span>
          )}
        </form>
      ) : (
        <div className="composer composer-guest">
          <span className="muted small">Log in to join the discussion.</span>
          <button className="btn btn-primary btn-sm" onClick={onRequireLogin}>
            Log in
          </button>
        </div>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Delete message?"
          message={`"${toDelete.body.length > 80 ? `${toDelete.body.slice(0, 80)}…` : toDelete.body}" will be removed for everyone.`}
          confirmLabel="Delete"
          danger
          onCancel={() => setToDelete(null)}
          onConfirm={remove}
        />
      )}
    </div>
  );
}
