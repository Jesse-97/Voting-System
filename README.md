 # Vision Voting System

 A lightweight React + Express voting/polling app prototype. This repo contains a React frontend (root) and a small Express + MongoDB backend (in `backend/`). It's designed for local development and quick experimentation with creating polls, voting, searching (including tags), and basic per-user poll management.

Live Link: https://vision.greeman.in/

 ## Highlights

 - Create polls with 2–10 options, tags, a category, single or multiple choice, and an end time (presets or a custom date).
 - Public polls are listed on the home page; unlisted polls are only reachable by their link.
 - Every poll has a shareable URL (`/poll/:id`). People who aren't logged in see the live results and are sent back to the poll after logging in.
 - Vote, change your vote, or take it back until the poll ends. Results update every 30 seconds.
 - Search by text, person or `#tag`, filter by category and status, sort by newest, most votes or ending soon.
 - Profile page: add or change your email, see your stats, and edit, end early, copy the link to or delete your polls. Admins can manage every poll.
 - Login sessions are server-side tokens; the API takes the user from the session, never from the request body.
 - Forgot-password emails a single-use reset link that expires in 30 minutes.
 - Works on phones: the sidebar becomes a top bar and dialogs become bottom sheets.

 ## Local setup

 ```bash
 npm install                 # frontend
 cd backend && npm install   # backend (also runs prisma generate)
 ```

 Create `backend/.env`:

 ```text
 DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require
 ```

 Create the tables, then start the backend:

 ```bash
 cd backend
 npm run db:push
 npm start                   # http://localhost:5000
 ```

 Start the frontend pointing at the local backend:

 ```bash
 REACT_APP_API_URL=http://localhost:5000 npm start
 ```

 In production the frontend calls the same-origin `/_/backend`, so `REACT_APP_API_URL` should be left unset on Vercel.

 ## Deploying on Vercel

 1. Set `DATABASE_URL` in the Vercel project's environment variables (any Postgres works; Neon's free tier is enough).
 2. Run `npm run db:push` once from `backend/` against that database.
 3. Deploy. `GET /_/backend/health` returns `{"ok":true,"db":"up"}` when the database is reachable.

 ## Password reset email

 Sign-up asks for an email. "Forgot password?" on the login page emails a single-use reset link (valid 30 minutes) through [Resend](https://resend.com). Set these on Vercel:

 - `RESEND_API_KEY`: Resend API key
 - `MAIL_FROM`: sender, e.g. `Vision <noreply@greeman.in>` (the domain must be verified in Resend)
 - `APP_URL`: public site URL used in the link, e.g. `https://vision.greeman.in`

 ## Link previews

 Shared links show a preview card in WhatsApp, Discord, Telegram, X, LinkedIn and similar apps. The home page uses a static card (`public/og-image.png`). Poll links (`/poll/:id`) are routed to the backend only for link-preview bots (matched by user agent in `vercel.json`), which returns that poll's title, a live description and a rendered 1200×630 image (`/_/backend/og/poll/:id.png`, cached for a few minutes). People opening the same link get the normal app. Add `?og=1` to a poll link to see what the bots get.
