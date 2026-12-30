# Lansa Football Academy — Full-stack starter

A production-oriented MVP based on the supplied requirements.

## Stack
- Frontend: React + Vite + React Router + Tailwind CSS + Framer Motion
- Backend: NestJS + Prisma + PostgreSQL
- Auth: JWT + role-based access control
- Payments: members pay by UPI (ID or QR set in Admin → Settings) and send their reference number, or pay at the academy; the Super Admin checks and marks fees paid
- Joining: enquiry → call back → free trial → admin approves → family completes a private enrolment link (or the admin fills it in)
- Login: email or phone number + password; one-time SMS codes are optional (`SMS_PROVIDER`: msg91 or twilio)
- Plans: managed by the Super Admin at `/admin` → Plans (five default plans are created on first start)
- WhatsApp groups, phone and Instagram: set in Admin → Settings; confirmed players see their squad's group link

## Roles
- SUPERADMIN: all academy data, fee status, reminders/call action, gallery/matches
- HEADCOACH: all coaches/students, performance reviews, gallery/matches
- COACH: assigned student performance marks/reviews, gallery/matches
- STUDENT_PARENT: own student profile, fees, progress, reviews, leaderboard

## Run
1. Copy `backend/.env.example` to `backend/.env` and set PostgreSQL + JWT values.
   `JWT_SECRET` must be at least 32 random characters or the API refuses to start — generate one with
   `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
   `FRONTEND_URL` lists the site(s) allowed to call the API (comma-separated).
2. In `backend`: `npm install`, `npx prisma migrate dev --name init`, `npm run prisma:seed` (set `ADMIN_EMAIL` and `ADMIN_PASSWORD` first), `npm run start:dev`.
3. In `frontend`: `npm install`, `npm run dev`.
4. Frontend expects `VITE_API_URL=http://localhost:4000/api`.

The payment, SMS and WhatsApp services are intentionally adapter-based: credentials/group links must be supplied by the academy before production use.


## Deploy
See [DEPLOY.md](DEPLOY.md) for free hosting.
