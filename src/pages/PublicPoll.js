import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import PollView from "../components/PollView.js";
import { api } from "../lib/api.js";
const logo = "/vector_logo1.png";

// What someone who isn't logged in sees when they open a shared poll link.
export default function PublicPoll() {
  const { pollId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [poll, setPoll] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/polls/${pollId}`)
      .then((p) => {
        setPoll(p);
        document.title = `${p.question} · Vision`;
      })
      .catch((err) => setError(err.status === 404 ? "This poll doesn't exist or was deleted." : err.message));
  }, [pollId]);

  const view = searchParams.get("view") === "discussion" ? "discussion" : "results";
  const login = () => navigate("/", { state: { from: `/poll/${pollId}${view === "discussion" ? "?view=discussion" : ""}` } });

  return (
    <main className="public-poll">
      <Link to="/" className="public-brand">
        <img src={logo} alt="" />
        <span className="wordmark">
          Vision<span>.ent</span>
        </span>
      </Link>
      <div className="panel public-card">
        {error && (
          <div className="empty compact">
            <h3>Poll not found</h3>
            <p className="muted">{error}</p>
            <Link className="btn btn-ghost" to="/">
              Go to Vision
            </Link>
          </div>
        )}
        {!poll && !error && <div className="sk sk-block" aria-label="Loading poll" />}
        {poll && <PollView poll={poll} user={null} onChange={setPoll} onRequireLogin={login} headingId="public-poll-title" initialTab={view} />}
      </div>
      <p className="muted small">
        New here? <Link to="/register" state={{ from: `/poll/${pollId}` }}>Create an account</Link> to vote.
      </p>
    </main>
  );
}
