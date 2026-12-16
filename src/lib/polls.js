export const CATEGORIES = ["General", "Technology", "Sports", "Entertainment", "Education"];

export const OPTION_COLORS = [
  "#4fc3f7", "#81c784", "#ffb74d", "#e57373", "#ba68c8",
  "#4db6ac", "#f06292", "#aed581", "#ffd54f", "#90a4ae",
];

export const optionColor = (index) => OPTION_COLORS[index % OPTION_COLORS.length];

export const isEnded = (poll) => new Date(poll.expiresAt) <= new Date();

export const percent = (count, total) => (total > 0 ? Math.round((count / total) * 100) : 0);

export function timeLeft(poll, now = Date.now()) {
  const ms = new Date(poll.expiresAt).getTime() - now;
  if (ms <= 0) return "Ended";
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `Ends in ${Math.max(minutes, 1)}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Ends in ${hours}h`;
  const days = Math.floor(hours / 24);
  return `Ends in ${days}d`;
}

export const endingSoon = (poll, now = Date.now()) => {
  const ms = new Date(poll.expiresAt).getTime() - now;
  return ms > 0 && ms < 24 * 3600 * 1000;
};

export function relativeTime(date, now = Date.now()) {
  const seconds = Math.round((now - new Date(date).getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export const formatDateTime = (date) =>
  new Date(date).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function leadingOptionIds(poll) {
  const max = Math.max(0, ...poll.options.map((o) => o.voteCount));
  return max > 0 ? poll.options.filter((o) => o.voteCount === max).map((o) => o.id) : [];
}

export function pieGradient(poll) {
  const total = poll.totalVotes;
  if (!total) return "conic-gradient(rgba(255,255,255,0.12) 0deg 360deg)";
  let angle = 0;
  const slices = poll.options.map((option, index) => {
    const start = angle;
    angle += (option.voteCount / total) * 360;
    return `${optionColor(index)} ${start}deg ${angle}deg`;
  });
  return `conic-gradient(${slices.join(",")})`;
}

export const pollUrl = (poll) => `${window.location.origin}/poll/${poll.id}`;

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}
