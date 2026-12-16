import React from "react";
import { ChatIcon, CheckIcon, ClockIcon, LockSmallIcon } from "./Icons.js";
import { endingSoon, isEnded, leadingOptionIds, optionColor, percent, pieGradient, relativeTime, timeLeft } from "../lib/polls.js";

export function StatusPill({ poll }) {
  if (isEnded(poll)) return <span className="pill pill-ended">Ended</span>;
  return (
    <span className={`pill ${endingSoon(poll) ? "pill-warn" : "pill-live"}`} title={new Date(poll.expiresAt).toLocaleString()}>
      <ClockIcon size={12} /> {timeLeft(poll).replace("Ends in ", "")} left
    </span>
  );
}

export function Pie({ poll, size = 44 }) {
  return (
    <div className="pie" style={{ width: size, height: size, background: pieGradient(poll) }} aria-hidden="true">
      <span>{poll.totalVotes}</span>
    </div>
  );
}

export default function PollCard({ poll, onOpen, onTagClick }) {
  const ended = isEnded(poll);
  const voted = poll.myOptionIds?.length > 0;
  const leaders = leadingOptionIds(poll);
  const leader = poll.options.find((o) => o.id === leaders[0]);
  const leaderIndex = poll.options.findIndex((o) => o.id === leaders[0]);

  return (
    <article className={`poll-card ${ended ? "is-ended" : ""}`}>
      <button className="poll-card-hit" onClick={() => onOpen(poll)} aria-label={`Open poll: ${poll.question}`} />
      <div className="poll-card-meta">
        <span className="pill">{poll.category}</span>
        <div className="pill-row">
          {poll.visibility === "private" && (
            <span className="pill" title="Unlisted: only people with the link can see it">
              <LockSmallIcon size={12} /> Unlisted
            </span>
          )}
          <StatusPill poll={poll} />
        </div>
      </div>

      <h3 className="poll-card-question">{poll.question}</h3>
      {poll.description && <p className="poll-card-desc">{poll.description}</p>}

      {poll.tags?.length > 0 && (
        <div className="tag-row">
          {poll.tags.slice(0, 3).map((tag) => (
            <button key={tag} className="tag" onClick={() => onTagClick?.(tag)}>
              #{tag}
            </button>
          ))}
          {poll.tags.length > 3 && <span className="tag tag-more">+{poll.tags.length - 3}</span>}
        </div>
      )}

      <div className="poll-card-stats">
        <Pie poll={poll} />
        <div className="poll-card-leader">
          {leader ? (
            <>
              <span className="leader-label">{ended ? (leaders.length > 1 ? "Tied" : "Winner") : leaders.length > 1 ? "Tied" : "Leading"}</span>
              <span className="leader-text">
                <i className="dot" style={{ background: optionColor(leaderIndex) }} />
                {leader.text} · {percent(leader.voteCount, poll.totalVotes)}%
              </span>
            </>
          ) : (
            <span className="leader-label">{ended ? "No votes" : "Be the first to vote"}</span>
          )}
        </div>
      </div>

      <footer className="poll-card-footer">
        <span className="footer-left">
          {poll.voterCount} {poll.voterCount === 1 ? "voter" : "voters"}
          <button
            className="chat-count"
            onClick={() => onOpen(poll, "discussion")}
            aria-label={`${poll.messageCount || 0} messages. Open discussion`}
            title="Open discussion"
          >
            <ChatIcon size={13} /> {poll.messageCount || 0}
          </button>
        </span>
        {voted ? (
          <span className="voted">
            <CheckIcon size={13} /> Voted
          </span>
        ) : (
          <span title={new Date(poll.createdAt).toLocaleString()}>
            @{poll.createdBy} · {relativeTime(poll.createdAt)}
          </span>
        )}
      </footer>
    </article>
  );
}

export function PollCardSkeleton() {
  return (
    <div className="poll-card skeleton" aria-hidden="true">
      <div className="sk sk-pill" />
      <div className="sk sk-title" />
      <div className="sk sk-line" />
      <div className="sk sk-line short" />
      <div className="sk sk-circle" />
    </div>
  );
}
