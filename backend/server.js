const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
require("dotenv").config();
const prisma = require("./prisma.js");
const { sendPasswordResetEmail } = require("./mailer.js");
const { createHttpClient } = require("@ably/pubsub-server");

// Realtime is optional: without ABLY_API_KEY the app falls back to polling.
const ably = process.env.ABLY_API_KEY ? createHttpClient({ key: process.env.ABLY_API_KEY }) : null;
const pollChannel = (pollId) => `poll:${pollId}`;
async function broadcast(pollId, name, data) {
  if (!ably) return;
  try {
    // Never let a slow realtime service hold up the actual request.
    await Promise.race([
      ably.channels.get(pollChannel(pollId)).publish(name, data),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timed out")), 2000)),
    ]);
  } catch (error) {
    console.error(`Realtime publish (${name}) failed:`, error.message);
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,24}$/;
const MIN_PASSWORD_LENGTH = 8;
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const RESET_RESEND_COOLDOWN_MS = 60 * 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_OPTIONS = 10;
const MAX_POLL_DAYS = 90;
const MAX_MESSAGE_LENGTH = 1000;
const MESSAGE_PAGE = 50;
const MESSAGE_COOLDOWN_MS = 1500;
const CATEGORIES = ["General", "Technology", "Sports", "Entertainment", "Education"];
const VISIBILITIES = ["public", "private"];
const APP_URL = (process.env.APP_URL || "https://vision.greeman.in").replace(/\/$/, "");

const normalizeEmail = (email) => (typeof email === "string" ? email.trim().toLowerCase() : "");
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
const publicUser = (user) => ({
  id: user.id,
  username: user.username,
  email: user.email,
  isAdmin: user.isAdmin,
  createdAt: user.createdAt,
});

const app = express();
app.use(cors());
app.use(express.json({ limit: "50kb" }));

// On Vercel the backend is mounted at /_/backend and receives the full path.
const ROUTE_PREFIX = "/_/backend";
app.use((req, res, next) => {
  if (req.url === ROUTE_PREFIX || req.url.startsWith(`${ROUTE_PREFIX}/`) || req.url.startsWith(`${ROUTE_PREFIX}?`)) {
    req.url = req.url.slice(ROUTE_PREFIX.length) || "/";
  }
  next();
});

// ---------- sessions ----------

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });
  return token;
}

// Attaches req.user when a valid "Authorization: Bearer <token>" header is sent.
app.use(async (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return next();
  try {
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (session && session.expiresAt > new Date()) {
      req.user = session.user;
      req.sessionId = session.id;
    }
  } catch (error) {
    console.error("Session lookup error:", error);
  }
  next();
});

const requireAuth = (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: "Please log in again" });
  next();
};

const wrap = (label, handler) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (error) {
    console.error(`${label} error:`, error);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

// ---------- helpers ----------

function normalizeTags(tags) {
  const list = Array.isArray(tags) ? tags : typeof tags === "string" ? tags.split(",") : [];
  return [...new Set(list.map((tag) => String(tag).trim().toLowerCase().replace(/^#/, "")).filter(Boolean))].slice(0, 8);
}

async function serializePolls(polls, user) {
  const list = Array.isArray(polls) ? polls : [polls];
  const optionIds = list.flatMap((poll) => poll.options.map((option) => option.id));
  const pollIds = list.map((poll) => poll.id);

  const [counts, myVotes, messageCounts] = await Promise.all([
    optionIds.length
      ? prisma.vote.groupBy({ by: ["optionId"], where: { optionId: { in: optionIds } }, _count: { optionId: true } })
      : [],
    user && pollIds.length
      ? prisma.vote.findMany({ where: { userId: user.id, pollId: { in: pollIds } }, select: { pollId: true, optionId: true } })
      : [],
    pollIds.length ? prisma.message.groupBy({ by: ["pollId"], where: { pollId: { in: pollIds } }, _count: { pollId: true } }) : [],
  ]);
  const messageCountMap = new Map(messageCounts.map((row) => [row.pollId, row._count.pollId]));

  const countMap = new Map(counts.map((entry) => [entry.optionId, entry._count.optionId]));
  const voterCounts = pollIds.length
    ? await prisma.vote.groupBy({ by: ["pollId", "userId"], where: { pollId: { in: pollIds } } })
    : [];
  const votersPerPoll = voterCounts.reduce((map, row) => map.set(row.pollId, (map.get(row.pollId) || 0) + 1), new Map());

  const serialized = list.map((poll) => {
    const options = [...poll.options]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((option) => ({ id: option.id, text: option.text, voteCount: countMap.get(option.id) || 0 }));
    return {
      id: poll.id,
      question: poll.question,
      description: poll.description,
      category: poll.category,
      visibility: poll.visibility,
      allowMultiple: poll.allowMultiple,
      tags: poll.tags,
      createdAt: poll.createdAt,
      expiresAt: poll.expiresAt,
      createdBy: poll.createdBy,
      createdById: poll.createdById,
      options,
      totalVotes: options.reduce((sum, option) => sum + option.voteCount, 0),
      voterCount: votersPerPoll.get(poll.id) || 0,
      myOptionIds: myVotes.filter((vote) => vote.pollId === poll.id).map((vote) => vote.optionId),
      messageCount: messageCountMap.get(poll.id) || 0,
    };
  });

  return Array.isArray(polls) ? serialized : serialized[0];
}

const voteTotals = (poll) => ({
  options: poll.options.map((o) => ({ id: o.id, voteCount: o.voteCount })),
  totalVotes: poll.totalVotes,
  voterCount: poll.voterCount,
});

const canManage = (poll, user) => Boolean(user && (user.isAdmin || poll.createdById === user.id));

// ---------- health ----------

app.get("/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({ ok: true, db: "up" });
  } catch (error) {
    console.error("Health check error:", error);
    return res.status(503).json({ ok: false, db: "down" });
  }
});

// ---------- auth ----------

app.post("/register", wrap("Registration", async (req, res) => {
  const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const email = normalizeEmail(req.body.email);

  if (!username || !password || !email) {
    return res.status(400).json({ message: "Username, email and password are required" });
  }
  if (!USERNAME_RE.test(username)) {
    return res.status(400).json({ message: "Username must be 3–24 characters: letters, numbers, . _ or -" });
  }
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ message: "Enter a valid email address" });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
  }
  if (await prisma.user.findUnique({ where: { username } })) {
    return res.status(409).json({ message: "Username already taken" });
  }
  if (await prisma.user.findUnique({ where: { email } })) {
    return res.status(409).json({ message: "An account with this email already exists" });
  }

  const user = await prisma.user.create({
    data: { username, email, password: await bcrypt.hash(password, 10) },
  });
  const token = await createSession(user.id);
  return res.status(201).json({ message: "Account created", token, user: publicUser(user) });
}));

app.post("/login", wrap("Login", async (req, res) => {
  const identifier = typeof req.body.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!identifier || !password) {
    return res.status(400).json({ message: "Username and password are required" });
  }

  const user = identifier.includes("@")
    ? await prisma.user.findUnique({ where: { email: normalizeEmail(identifier) } })
    : await prisma.user.findUnique({ where: { username: identifier } });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: "Wrong username or password" });
  }

  const token = await createSession(user.id);
  return res.status(200).json({ message: "Login successful", token, user: publicUser(user) });
}));

app.get("/me", requireAuth, (req, res) => res.status(200).json({ user: publicUser(req.user) }));

app.post("/logout", wrap("Logout", async (req, res) => {
  if (req.sessionId) await prisma.session.deleteMany({ where: { id: req.sessionId } });
  return res.status(200).json({ message: "Logged out" });
}));

app.put("/me/email", requireAuth, wrap("Update email", async (req, res) => {
  const email = normalizeEmail(req.body.email);
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ message: "Enter a valid email address" });
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && existing.id !== req.user.id) {
    return res.status(409).json({ message: "An account with this email already exists" });
  }
  const user = await prisma.user.update({ where: { id: req.user.id }, data: { email } });
  return res.status(200).json({ message: "Email updated", user: publicUser(user) });
}));

app.post("/forgot-password", async (req, res) => {
  const genericReply = { message: "If an account exists for that email, a reset link is on its way." };
  try {
    const email = normalizeEmail(req.body.email);
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(200).json(genericReply);

    const recent = await prisma.passwordResetToken.findFirst({
      where: { userId: user.id, createdAt: { gt: new Date(Date.now() - RESET_RESEND_COOLDOWN_MS) } },
    });
    if (recent) return res.status(200).json(genericReply);

    const token = crypto.randomBytes(32).toString("hex");
    await prisma.passwordResetToken.create({
      data: { tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS) },
    });

    await sendPasswordResetEmail(email, `${APP_URL}/reset-password?token=${token}`);
    return res.status(200).json(genericReply);
  } catch (error) {
    console.error("Forgot password error:", error);
    return res.status(200).json(genericReply);
  }
});

app.post("/reset-password", wrap("Reset password", async (req, res) => {
  const { token, password } = req.body;
  if (typeof token !== "string" || !token || typeof password !== "string") {
    return res.status(400).json({ message: "Token and new password are required" });
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
  }

  const resetToken = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
    return res.status(400).json({ message: "This reset link is invalid or has expired" });
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id: resetToken.userId }, data: { password: await bcrypt.hash(password, 10) } }),
    prisma.passwordResetToken.update({ where: { id: resetToken.id }, data: { usedAt: new Date() } }),
    prisma.passwordResetToken.deleteMany({ where: { userId: resetToken.userId, id: { not: resetToken.id } } }),
    prisma.session.deleteMany({ where: { userId: resetToken.userId } }),
  ]);

  return res.status(200).json({ message: "Password updated. You can log in now." });
}));

// ---------- polls ----------

// scope: "public" (default), "mine" (your polls incl. private), "all" (admins only)
app.get("/polls", wrap("Fetch polls", async (req, res) => {
  const scope = req.query.scope || "public";
  let where = { visibility: "public" };
  if (scope === "mine") {
    if (!req.user) return res.status(401).json({ message: "Please log in again" });
    where = { createdById: req.user.id };
  } else if (scope === "all") {
    if (!req.user?.isAdmin) return res.status(403).json({ message: "Admins only" });
    where = {};
  }

  const polls = await prisma.poll.findMany({ where, include: { options: true }, orderBy: { createdAt: "desc" } });
  return res.status(200).json(await serializePolls(polls, req.user));
}));

// Private polls are unlisted: reachable by direct link only.
app.get("/polls/:pollId", wrap("Fetch poll", async (req, res) => {
  const poll = await prisma.poll.findUnique({ where: { id: req.params.pollId }, include: { options: true } });
  if (!poll) return res.status(404).json({ message: "Poll not found" });
  return res.status(200).json(await serializePolls(poll, req.user));
}));

app.post("/polls", requireAuth, wrap("Create poll", async (req, res) => {
  const { question, description, category = "General", visibility = "public", allowMultiple = false, tags = [], expiresAt, options = [] } = req.body;

  const trimmedQuestion = typeof question === "string" ? question.trim() : "";
  const trimmedDescription = typeof description === "string" ? description.trim() : "";
  const optionTexts = Array.isArray(options)
    ? options.map((option) => (typeof option === "string" ? option : option?.text)).map((text) => (typeof text === "string" ? text.trim() : "")).filter(Boolean)
    : [];
  const uniqueOptions = [...new Map(optionTexts.map((text) => [text.toLowerCase(), text])).values()];
  const parsedExpiresAt = new Date(expiresAt);

  if (!trimmedQuestion || trimmedQuestion.length > 200) {
    return res.status(400).json({ message: "Question is required (max 200 characters)" });
  }
  if (trimmedDescription.length > 500) {
    return res.status(400).json({ message: "Description can be at most 500 characters" });
  }
  if (uniqueOptions.length < 2 || uniqueOptions.length > MAX_OPTIONS) {
    return res.status(400).json({ message: `Add between 2 and ${MAX_OPTIONS} different options` });
  }
  if (uniqueOptions.some((text) => text.length > 100)) {
    return res.status(400).json({ message: "Options can be at most 100 characters" });
  }
  if (Number.isNaN(parsedExpiresAt.getTime()) || parsedExpiresAt <= new Date() || parsedExpiresAt > new Date(Date.now() + MAX_POLL_DAYS * 864e5)) {
    return res.status(400).json({ message: `End time must be in the next ${MAX_POLL_DAYS} days` });
  }

  const poll = await prisma.$transaction(async (tx) => {
    const created = await tx.poll.create({
      data: {
        question: trimmedQuestion,
        description: trimmedDescription || null,
        category: CATEGORIES.includes(category) ? category : "General",
        visibility: VISIBILITIES.includes(visibility) ? visibility : "public",
        allowMultiple: Boolean(allowMultiple),
        tags: normalizeTags(tags),
        expiresAt: parsedExpiresAt,
        createdBy: req.user.username,
        createdById: req.user.id,
      },
    });
    for (const text of uniqueOptions) {
      await tx.option.create({ data: { text, pollId: created.id } });
    }
    return tx.poll.findUnique({ where: { id: created.id }, include: { options: true } });
  });

  return res.status(201).json(await serializePolls(poll, req.user));
}));

app.put("/polls/:pollId", requireAuth, wrap("Update poll", async (req, res) => {
  const poll = await prisma.poll.findUnique({ where: { id: req.params.pollId } });
  if (!poll) return res.status(404).json({ message: "Poll not found" });
  if (!canManage(poll, req.user)) return res.status(403).json({ message: "You can only edit your own polls" });

  const { question, description, category, visibility, allowMultiple, tags, expiresAt } = req.body;
  const data = {};
  if (typeof question === "string") {
    if (!question.trim() || question.trim().length > 200) return res.status(400).json({ message: "Question is required (max 200 characters)" });
    data.question = question.trim();
  }
  if (typeof description === "string") data.description = description.trim().slice(0, 500) || null;
  if (CATEGORIES.includes(category)) data.category = category;
  if (VISIBILITIES.includes(visibility)) data.visibility = visibility;
  if (typeof allowMultiple === "boolean") data.allowMultiple = allowMultiple;
  if (tags !== undefined) data.tags = normalizeTags(tags);
  if (expiresAt !== undefined) {
    const parsed = new Date(expiresAt);
    if (Number.isNaN(parsed.getTime()) || parsed > new Date(Date.now() + MAX_POLL_DAYS * 864e5)) {
      return res.status(400).json({ message: `End time must be within ${MAX_POLL_DAYS} days` });
    }
    data.expiresAt = parsed < new Date() ? new Date() : parsed;
  }

  const updated = await prisma.poll.update({ where: { id: poll.id }, data, include: { options: true } });
  return res.status(200).json(await serializePolls(updated, req.user));
}));

app.delete("/polls/:pollId", requireAuth, wrap("Delete poll", async (req, res) => {
  const poll = await prisma.poll.findUnique({ where: { id: req.params.pollId } });
  if (!poll) return res.status(404).json({ message: "Poll not found" });
  if (!canManage(poll, req.user)) return res.status(403).json({ message: "You can only delete your own polls" });

  await prisma.$transaction([
    prisma.message.deleteMany({ where: { pollId: poll.id } }),
    prisma.vote.deleteMany({ where: { pollId: poll.id } }),
    prisma.option.deleteMany({ where: { pollId: poll.id } }),
    prisma.poll.delete({ where: { id: poll.id } }),
  ]);
  return res.status(200).json({ message: "Poll deleted" });
}));

app.post("/polls/:pollId/vote", requireAuth, wrap("Vote", async (req, res) => {
  const { optionIds } = req.body;
  const userId = req.user.id;
  const pollId = req.params.pollId;

  if (!Array.isArray(optionIds) || optionIds.length === 0) {
    return res.status(400).json({ message: "Pick at least one option" });
  }

  const poll = await prisma.poll.findUnique({ where: { id: pollId }, include: { options: { select: { id: true } } } });
  if (!poll) return res.status(404).json({ message: "Poll not found" });
  if (poll.expiresAt <= new Date()) return res.status(409).json({ message: "This poll has ended" });

  const selected = [...new Set(optionIds.filter(Boolean))];
  if (!poll.allowMultiple && selected.length > 1) {
    return res.status(400).json({ message: "This poll allows only one choice" });
  }
  const valid = new Set(poll.options.map((option) => option.id));
  if (selected.some((id) => !valid.has(id))) {
    return res.status(400).json({ message: "One or more options do not belong to this poll" });
  }

  await prisma.$transaction([
    prisma.vote.deleteMany({ where: { userId, pollId } }),
    prisma.vote.createMany({ data: selected.map((optionId) => ({ userId, pollId, optionId })) }),
  ]);

  const updated = await serializePolls(await prisma.poll.findUnique({ where: { id: pollId }, include: { options: true } }), req.user);
  await broadcast(pollId, "votes", voteTotals(updated));
  return res.status(200).json(updated);
}));

app.delete("/polls/:pollId/vote", requireAuth, wrap("Remove vote", async (req, res) => {
  const poll = await prisma.poll.findUnique({ where: { id: req.params.pollId }, include: { options: true } });
  if (!poll) return res.status(404).json({ message: "Poll not found" });
  if (poll.expiresAt <= new Date()) return res.status(409).json({ message: "This poll has ended" });

  await prisma.vote.deleteMany({ where: { userId: req.user.id, pollId: poll.id } });
  const updated = await serializePolls(poll, req.user);
  await broadcast(poll.id, "votes", voteTotals(updated));
  return res.status(200).json(updated);
}));

// ---------- realtime ----------

// Logged-in browsers get a short-lived, listen-only token (plus presence for "who's here" and typing).
// Ably's per-user pricing needs every connection to name a user, so logged-out visitors use polling instead.
app.get("/realtime/token", wrap("Realtime token", async (req, res) => {
  if (!ably || !req.user) return res.status(200).json({ enabled: false });
  const tokenRequest = await ably.auth.createTokenRequest({
    clientId: req.user.username,
    capability: JSON.stringify({ "poll:*": ["subscribe", "presence"] }),
    ttl: 60 * 60 * 1000,
  });
  return res.status(200).json(tokenRequest);
}));

// ---------- discussion ----------

const serializeMessage = (message, user, poll) => ({
  id: message.id,
  body: message.body,
  createdAt: message.createdAt,
  userId: message.userId,
  username: message.user.username,
  isPollAuthor: message.userId === poll.createdById,
  canDelete: Boolean(user && (user.isAdmin || user.id === message.userId || user.id === poll.createdById)),
});

// Newest page by default; pass ?before=<messageId> to load older ones. Returned oldest-first.
app.get("/polls/:pollId/messages", wrap("Fetch messages", async (req, res) => {
  const poll = await prisma.poll.findUnique({ where: { id: req.params.pollId } });
  if (!poll) return res.status(404).json({ message: "Poll not found" });

  let cursor = null;
  if (req.query.before) {
    cursor = await prisma.message.findUnique({ where: { id: String(req.query.before) } });
    if (!cursor || cursor.pollId !== poll.id) return res.status(400).json({ message: "Unknown message" });
  }

  const rows = await prisma.message.findMany({
    where: { pollId: poll.id, ...(cursor ? { createdAt: { lt: cursor.createdAt } } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MESSAGE_PAGE + 1,
    include: { user: { select: { username: true } } },
  });

  const hasMore = rows.length > MESSAGE_PAGE;
  const page = rows.slice(0, MESSAGE_PAGE).reverse();
  const total = await prisma.message.count({ where: { pollId: poll.id } });
  return res.status(200).json({ messages: page.map((m) => serializeMessage(m, req.user, poll)), hasMore, total });
}));

app.post("/polls/:pollId/messages", requireAuth, wrap("Send message", async (req, res) => {
  const poll = await prisma.poll.findUnique({ where: { id: req.params.pollId } });
  if (!poll) return res.status(404).json({ message: "Poll not found" });

  const body = typeof req.body.body === "string" ? req.body.body.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : "";
  if (!body) return res.status(400).json({ message: "Write a message first" });
  if (body.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({ message: `Messages can be at most ${MAX_MESSAGE_LENGTH} characters` });
  }

  const recent = await prisma.message.findFirst({
    where: { userId: req.user.id, createdAt: { gt: new Date(Date.now() - MESSAGE_COOLDOWN_MS) } },
  });
  if (recent) return res.status(429).json({ message: "You're sending messages too fast. Wait a moment." });

  const message = await prisma.message.create({
    data: { pollId: poll.id, userId: req.user.id, body },
    include: { user: { select: { username: true } } },
  });
  const payload = serializeMessage(message, req.user, poll);
  await broadcast(poll.id, "message", { ...payload, canDelete: undefined });
  return res.status(201).json(payload);
}));

app.delete("/polls/:pollId/messages/:messageId", requireAuth, wrap("Delete message", async (req, res) => {
  const message = await prisma.message.findUnique({ where: { id: req.params.messageId }, include: { poll: true } });
  if (!message || message.pollId !== req.params.pollId) return res.status(404).json({ message: "Message not found" });

  const allowed = req.user.isAdmin || req.user.id === message.userId || req.user.id === message.poll.createdById;
  if (!allowed) return res.status(403).json({ message: "You can't delete this message" });

  await prisma.message.delete({ where: { id: message.id } });
  await broadcast(message.pollId, "message.deleted", { id: message.id });
  return res.status(200).json({ message: "Message deleted" });
}));

// ---------- link previews ----------

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function describePoll(poll) {
  const ended = poll.expiresAt <= new Date();
  const top = [...poll.options].sort((a, b) => b.voteCount - a.voteCount)[0];
  const pct = poll.totalVotes ? Math.round((top.voteCount / poll.totalVotes) * 100) : 0;
  const people = `${poll.voterCount} ${poll.voterCount === 1 ? "person has" : "people have"} voted`;
  if (ended) {
    return poll.totalVotes ? `Final result: ${top.text} won with ${pct}% of the vote. See the results and the discussion on Vision.` : "This poll has ended. See it on Vision.";
  }
  const lead = poll.totalVotes ? ` ${top.text} leads with ${pct}%.` : " Be the first to vote.";
  return `${people}.${lead} Vote and join the discussion on Vision.`;
}

function previewPage({ title, description, url, image, imageAlt }) {
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${t}</title>
<meta name="description" content="${d}" />
<link rel="canonical" href="${url}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Vision" />
<meta property="og:title" content="${t}" />
<meta property="og:description" content="${d}" />
<meta property="og:url" content="${url}" />
<meta property="og:image" content="${image}" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${escapeHtml(imageAlt)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${t}" />
<meta name="twitter:description" content="${d}" />
<meta name="twitter:image" content="${image}" />
<meta name="theme-color" content="#050505" />
</head>
<body><h1>${t}</h1><p>${d}</p><p><a href="${url}">Open on Vision</a></p></body>
</html>`;
}

// Link-preview bots are routed here by vercel.json (people get the normal app at the same URL).
app.get("/poll/:pollId", wrap("Poll preview", async (req, res) => {
  const poll = await prisma.poll.findUnique({ where: { id: req.params.pollId }, include: { options: true } });
  res.set("Cache-Control", "public, max-age=300, s-maxage=300");
  if (!poll) {
    return res.status(404).type("html").send(previewPage({
      title: "Poll not found · Vision",
      description: "This poll doesn't exist or was deleted.",
      url: `${APP_URL}/`,
      image: `${APP_URL}/og-image.png`,
      imageAlt: "Vision",
    }));
  }
  const serialized = await serializePolls(poll, null);
  const version = `${serialized.totalVotes}-${new Date(poll.expiresAt) <= new Date() ? "e" : "o"}`;
  return res.status(200).type("html").send(previewPage({
    title: `${poll.question} · Vision poll`,
    description: describePoll({ ...serialized, expiresAt: poll.expiresAt }),
    url: `${APP_URL}/poll/${poll.id}`,
    image: `${APP_URL}/_/backend/og/poll/${poll.id}.png?v=${version}`,
    imageAlt: `Poll: ${poll.question}`,
  }));
}));

app.get("/og/poll/:file", async (req, res) => {
  try {
    const cards = require("./preview-cards.js");
    const renderPollImage = cards.renderPollImage || cards.default?.renderPollImage;
    const renderSiteImage = cards.renderSiteImage || cards.default?.renderSiteImage;
    if (typeof renderPollImage !== "function") {
      throw new Error(`preview-cards export: ${typeof cards} [${Object.keys(cards || {}).join(",")}]`);
    }
    const pollId = req.params.file.replace(/\.png$/, "");
    const poll = await prisma.poll.findUnique({ where: { id: pollId }, include: { options: true } });
    const png = poll ? await renderPollImage(await serializePolls(poll, null)) : await renderSiteImage();
    res.set("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=86400");
    return res.status(poll ? 200 : 404).type("png").send(png);
  } catch (error) {
    console.error("Poll preview image error:", error);
    // Fall back to the static site card so previews never show a broken image.
    const reason = String(error.message || error).replace(/[^\x20-\x7E]/g, "").slice(0, 200);
    res.set("Cache-Control", "no-store");
    return res.redirect(302, `/og-image.png?fallback=${encodeURIComponent(reason)}`);
  }
});

app.use((req, res) => res.status(404).json({ message: "Not found" }));

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Server running on port ${port}`));

module.exports = app;
