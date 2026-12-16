// Link-preview images (Open Graph) rendered on the server, so shared links look right in chat apps.
const fs = require("fs");
const path = require("path");
const satori = require("satori").default;
const { Resvg, initWasm } = require("@resvg/resvg-wasm");

// The WebAssembly build is shipped in assets/ so the serverless bundle always includes it.
let wasmReady = null;
const ensureWasm = () => (wasmReady ||= initWasm(fs.readFileSync(path.join(__dirname, "assets", "resvg.wasm"))));

// Fonts, logo and the resvg WebAssembly binary all live in assets/ so the serverless bundle includes them.
// Literal paths, so the bundler can see and include each file.
const FONTS = [
  { name: "Quantico", data: fs.readFileSync(path.join(__dirname, "assets", "quantico-700.woff")), weight: 700, style: "normal" },
  { name: "Roboto", data: fs.readFileSync(path.join(__dirname, "assets", "roboto-400.woff")), weight: 400, style: "normal" },
  { name: "Roboto", data: fs.readFileSync(path.join(__dirname, "assets", "roboto-700.woff")), weight: 700, style: "normal" },
];
const LOGO = `data:image/png;base64,${fs.readFileSync(path.join(__dirname, "assets", "logo.png")).toString("base64")}`;
const COLORS = ["#4fc3f7", "#81c784", "#ffb74d", "#e57373", "#ba68c8", "#4db6ac", "#f06292", "#aed581", "#ffd54f", "#90a4ae"];
const W = 1200;
const H = 630;

const h = (type, style, ...children) => ({ type, props: { style, children: children.flat().filter((c) => c !== null && c !== false) } });

const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

function timeLeft(expiresAt) {
  const ms = new Date(expiresAt) - Date.now();
  if (ms <= 0) return "Ended";
  const hours = Math.floor(ms / 3600000);
  if (hours < 1) return "Ends in under an hour";
  if (hours < 24) return `Ends in ${hours}h`;
  return `Ends in ${Math.floor(hours / 24)}d`;
}

const frame = (...children) =>
  h(
    "div",
    {
      // the renderer adds padding outside width/height, so subtract it here
      width: W - 128,
      height: H - 104,
      display: "flex",
      flexDirection: "column",
      padding: "52px 64px",
      backgroundColor: "#050505",
      backgroundImage: "radial-gradient(circle at 85% 0%, #1c2a3a 0%, #050505 55%)",
      color: "#efefef",
      fontFamily: "Roboto",
    },
    children
  );

const brand = (size = 44) =>
  h(
    "div",
    { display: "flex", alignItems: "center", gap: 12 },
    { type: "img", props: { src: LOGO, width: size, height: size } },
    h("div", { display: "flex", alignItems: "baseline", fontFamily: "Quantico", fontSize: size * 0.68, color: "#fff" }, "Vision", h("span", { fontSize: size * 0.42, color: "#9e9e9e", marginLeft: 2 }, ".ent"))
  );

const pill = (text, color = "rgba(255,255,255,0.35)", textColor = "#e0e0e0") =>
  h("div", { display: "flex", border: `2px solid ${color}`, borderRadius: 999, padding: "6px 18px", fontSize: 22, color: textColor }, text);

const bar = (label, pct, color, votes) =>
  h(
    "div",
    { display: "flex", position: "relative", alignItems: "center", height: 54 - 4, borderRadius: 14, border: "2px solid rgba(255,255,255,0.16)", backgroundColor: "rgba(255,255,255,0.03)", overflow: "hidden", padding: "0 22px" },
    h("div", { position: "absolute", left: 0, top: 0, bottom: 0, width: `${pct}%`, backgroundColor: color, opacity: 0.28 }),
    h("div", { width: 14, height: 14, borderRadius: 7, backgroundColor: color, marginRight: 14 }),
    h("div", { display: "flex", flexGrow: 1, flexShrink: 1, fontSize: 26, fontWeight: 700, color: "#fff", overflow: "hidden" }, clip(label, 46)),
    h("div", { display: "flex", fontSize: 26, fontWeight: 700, color: "#fff" }, votes === null ? "" : `${pct}%`)
  );

function pollTree(poll) {
  const total = poll.totalVotes;
  const ranked = poll.options.map((o, i) => ({ ...o, color: COLORS[i % COLORS.length] })).sort((a, b) => b.voteCount - a.voteCount);
  const shown = ranked.slice(0, poll.question.length > 40 ? 3 : 4);
  const more = poll.options.length - shown.length;
  const ended = new Date(poll.expiresAt) <= new Date();
  const qSize = poll.question.length > 90 ? 42 : poll.question.length > 55 ? 50 : 58;

  return frame(
    h(
      "div",
      { display: "flex", justifyContent: "space-between", alignItems: "center" },
      brand(),
      h("div", { display: "flex", gap: 12 }, pill(poll.category), ended ? pill("Ended") : pill(timeLeft(poll.expiresAt), "rgba(129,199,132,0.7)", "#b9e6bb"))
    ),
    h("div", { display: "flex", marginTop: 34, fontFamily: "Quantico", fontSize: qSize, lineHeight: 1.15, color: "#fff" }, clip(poll.question, 120)),
    h(
      "div",
      { display: "flex", flexDirection: "column", gap: 10, marginTop: "auto" },
      shown.map((o) => bar(o.text, total ? Math.round((o.voteCount / total) * 100) : 0, o.color, total ? o.voteCount : null))
    ),
    h(
      "div",
      { display: "flex", justifyContent: "space-between", marginTop: 22, fontSize: 24, color: "#9e9e9e" },
      h("div", { display: "flex" }, `${poll.voterCount} ${poll.voterCount === 1 ? "voter" : "voters"}${more > 0 ? ` · +${more} more option${more > 1 ? "s" : ""}` : ""} · by @${poll.createdBy}`),
      h("div", { display: "flex", color: "#d4e7ff" }, ended ? "See the results" : "Tap to vote")
    )
  );
}

function siteTree() {
  const sample = [
    ["Python", 46, COLORS[0]],
    ["C++", 31, COLORS[1]],
    ["Java", 23, COLORS[2]],
  ];
  return frame(
    brand(64),
    h("div", { display: "flex", marginTop: 34, fontFamily: "Quantico", fontSize: 64, lineHeight: 1.1, color: "#fff", maxWidth: 960 }, "Ask anything. See the answer live."),
    h("div", { display: "flex", marginTop: 16, fontSize: 30, color: "#bdbdbd" }, "Create a poll, share one link, discuss it in real time."),
    h("div", { display: "flex", flexDirection: "column", gap: 12, marginTop: "auto", width: 620 }, sample.map(([t, p, c]) => bar(t, p, c, 1)))
  );
}

async function render(tree) {
  const [svg] = await Promise.all([satori(tree, { width: W, height: H, fonts: FONTS }), ensureWasm()]);
  return Buffer.from(new Resvg(svg, { fitTo: { mode: "width", value: W } }).render().asPng());
}

module.exports = {
  renderPollImage: (poll) => render(pollTree(poll)),
  renderSiteImage: () => render(siteTree()),
};
