import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import AppShell from "../components/AppShell.js";
import Modal from "../components/Modal.js";
import PollCard, { PollCardSkeleton } from "../components/PollCard.js";
import PollForm from "../components/PollForm.js";
import PollView from "../components/PollView.js";
import { PlusIcon, RefreshIcon, SearchIcon } from "../components/Icons.js";
import { api } from "../lib/api.js";
import { CATEGORIES, isEnded } from "../lib/polls.js";
import { useAuth } from "../context/auth.js";
import { useToast } from "../context/toast.js";
const logo = "/vector_logo1.png";

const SORTS = {
  newest: { label: "Newest", fn: (a, b) => new Date(b.createdAt) - new Date(a.createdAt) },
  popular: { label: "Most votes", fn: (a, b) => b.voterCount - a.voterCount },
  ending: { label: "Ending soon", fn: (a, b) => new Date(a.expiresAt) - new Date(b.expiresAt) },
};
const PREFS_KEY = "vision.homePrefs";
const loadPrefs = () => {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY)) || {};
  } catch {
    return {};
  }
};

export default function Home() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { pollId } = useParams();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("view") === "discussion" ? "discussion" : "results";
  const searchRef = useRef(null);

  const [polls, setPolls] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [status, setStatus] = useState(() => loadPrefs().status || "active");
  const [sort, setSort] = useState(() => loadPrefs().sort || "newest");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [extraPoll, setExtraPoll] = useState(null);

  useEffect(() => {
    document.title = "Polls · Vision";
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ status, sort }));
    } catch {
      /* ignore */
    }
  }, [status, sort]);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setState("loading");
    try {
      const data = await api("/polls");
      setPolls(data);
      setState("ready");
    } catch (err) {
      if (!quiet) {
        setError(err.message);
        setState("error");
      }
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => !document.hidden && load(true), 30000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const onKey = (e) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
      if (e.key === "/" && !typing && !document.querySelector(".modal-panel")) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // A poll opened by link might be unlisted, so it won't be in the public list.
  const activePoll = useMemo(() => {
    if (!pollId) return null;
    return polls.find((p) => p.id === pollId) || (extraPoll?.id === pollId ? extraPoll : null);
  }, [pollId, polls, extraPoll]);

  useEffect(() => {
    if (!pollId || state !== "ready" || polls.some((p) => p.id === pollId) || extraPoll?.id === pollId) return;
    api(`/polls/${pollId}`)
      .then(setExtraPoll)
      .catch((err) => {
        toast.error(err.status === 404 ? "That poll doesn't exist anymore." : err.message);
        navigate("/home", { replace: true });
      });
  }, [pollId, state, polls, extraPoll, navigate, toast]);

  const replacePoll = (updated) => {
    setPolls((list) => {
      const exists = list.some((p) => p.id === updated.id);
      if (updated.visibility !== "public") return list.filter((p) => p.id !== updated.id);
      return exists ? list.map((p) => (p.id === updated.id ? updated : p)) : [updated, ...list];
    });
    if (updated.visibility !== "public") setExtraPoll(updated);
  };

  const counts = useMemo(() => {
    const active = polls.filter((p) => !isEnded(p)).length;
    return { active, ended: polls.length - active, all: polls.length };
  }, [polls]);

  const matching = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, "");
    return polls
      .filter((p) => category === "All" || p.category === category)
      .filter((p) => {
        if (!q) return true;
        if (query.trim().startsWith("#")) return p.tags.some((t) => t.includes(q));
        return [p.question, p.description || "", p.createdBy, ...p.tags].join(" ").toLowerCase().includes(q);
      });
  }, [polls, query, category]);

  const visible = useMemo(
    () => matching.filter((p) => (status === "all" ? true : status === "active" ? !isEnded(p) : isEnded(p))).sort(SORTS[sort].fn),
    [matching, status, sort]
  );
  const hiddenByStatus = matching.length - visible.length;

  const filtersActive = query || category !== "All";
  const clearFilters = () => {
    setQuery("");
    setCategory("All");
  };

  return (
    <AppShell>
      <main className="home">
        <section className="home-hero">
          <img src={logo} alt="" className="hero-logo" />
          <div className="search">
            <SearchIcon size={18} className="search-icon" />
            <input
              ref={searchRef}
              type="search"
              placeholder="Search polls or #tags"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search polls"
            />
            <kbd className="search-kbd" aria-hidden="true">
              /
            </kbd>
          </div>
        </section>

        <div className="home-toolbar">
          <div className="chip-row" role="tablist" aria-label="Category">
            {["All", ...CATEGORIES].map((c) => (
              <button key={c} role="tab" aria-selected={category === c} className={`chip ${category === c ? "is-active" : ""}`} onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="toolbar-right">
            <div className="segmented segmented-compact" role="radiogroup" aria-label="Status">
              {[
                ["active", `Active ${counts.active}`],
                ["ended", `Ended ${counts.ended}`],
                ["all", "All"],
              ].map(([value, label]) => (
                <button key={value} role="radio" aria-checked={status === value} className={status === value ? "is-active" : ""} onClick={() => setStatus(value)}>
                  {label}
                </button>
              ))}
            </div>
            <select className="select-compact" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort polls">
              {Object.entries(SORTS).map(([key, s]) => (
                <option key={key} value={key}>
                  {s.label}
                </option>
              ))}
            </select>
            <button className="btn btn-glow" onClick={() => setCreating(true)}>
              <PlusIcon size={16} /> Create
            </button>
          </div>
        </div>

        {state === "loading" && (
          <div className="poll-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <PollCardSkeleton key={i} />
            ))}
          </div>
        )}

        {state === "error" && (
          <div className="empty">
            <h3>Couldn't load polls</h3>
            <p className="muted">{error}</p>
            <button className="btn btn-ghost" onClick={() => load()}>
              <RefreshIcon size={15} /> Try again
            </button>
          </div>
        )}

        {state === "ready" && visible.length === 0 && (
          <div className="empty">
            {polls.length === 0 ? (
              <>
                <h3>No polls yet</h3>
                <p className="muted">Start the first one and share the link.</p>
                <button className="btn btn-primary" onClick={() => setCreating(true)}>
                  <PlusIcon size={16} /> Create a poll
                </button>
              </>
            ) : (
              <>
                <h3>Nothing matches</h3>
                <p className="muted">
                  {hiddenByStatus > 0
                    ? `${hiddenByStatus} ${status === "active" ? "ended" : "active"} ${hiddenByStatus === 1 ? "poll matches" : "polls match"} instead.`
                    : filtersActive
                    ? "Try a different search or category."
                    : status === "active"
                    ? "There are no active polls right now."
                    : "There are no ended polls yet."}
                </p>
                {hiddenByStatus > 0 ? (
                  <button className="btn btn-ghost" onClick={() => setStatus("all")}>
                    Show {status === "active" ? "ended" : "active"} polls too
                  </button>
                ) : filtersActive ? (
                  <button className="btn btn-ghost" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : (
                  <button className="btn btn-ghost" onClick={() => setStatus("all")}>
                    Show all polls
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {state === "ready" && visible.length > 0 && (
          <>
            <p className="result-count muted small">
              Showing {visible.length} of {polls.length} {polls.length === 1 ? "poll" : "polls"}
              {hiddenByStatus > 0 && (
                <>
                  {" · "}
                  <button className="text-link small" onClick={() => setStatus("all")}>
                    {hiddenByStatus} more {status === "active" ? "ended" : "active"}
                  </button>
                </>
              )}
            </p>
            <div className="poll-grid">
              {visible.map((poll) => (
                <PollCard key={poll.id} poll={poll} onOpen={(p, view) => navigate(`/poll/${p.id}${view === "discussion" ? "?view=discussion" : ""}`)} onTagClick={(tag) => setQuery(`#${tag}`)} />
              ))}
            </div>
          </>
        )}
      </main>

      {activePoll && !editing && (
        <Modal onClose={() => navigate("/home")} size="lg" labelledBy="poll-view-title">
          <PollView
            key={`${activePoll.id}-${initialTab}`}
            poll={activePoll}
            user={user}
            onChange={replacePoll}
            onEdit={setEditing}
            headingId="poll-view-title"
            initialTab={initialTab}
          />
        </Modal>
      )}

      {creating && (
        <PollForm
          onClose={() => setCreating(false)}
          onSaved={(poll) => {
            setCreating(false);
            replacePoll(poll);
            toast.success(poll.visibility === "public" ? "Poll posted" : "Unlisted poll created. Share its link.");
            navigate(`/poll/${poll.id}`);
          }}
        />
      )}

      {editing && (
        <PollForm
          poll={editing}
          onClose={() => setEditing(null)}
          onSaved={(poll) => {
            setEditing(null);
            replacePoll(poll);
            toast.success("Poll updated");
          }}
        />
      )}
    </AppShell>
  );
}
