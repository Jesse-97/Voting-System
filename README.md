 # Vision Voting System

 A lightweight React + Express voting/polling app prototype. This repo contains a React frontend (root) and a small Express + MongoDB backend (in `backend/`). It's designed for local development and quick experimentation with creating polls, voting, searching (including tags), and basic per-user poll management.

Live Link: https://vision.greeman.in/

 ## Highlights

 - React SPA (React Router): Login, Register, Home, Create, User Menu.
 - Express + Prisma backend on PostgreSQL: users, polls, options and votes all live in the database.
 - Passwords hashed with bcrypt; single- and multi-choice polls, tags, search, per-user poll management.
 - Deployed on Vercel as two services: the frontend at `/` and the backend at `/_/backend`.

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
