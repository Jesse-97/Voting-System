// Same-origin backend on Vercel (served under /_/backend). Override with REACT_APP_API_URL for local dev.
export const API_BASE_URL = (process.env.REACT_APP_API_URL || "/_/backend").replace(/\/$/, "");
