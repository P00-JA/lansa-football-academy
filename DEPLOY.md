# Putting the academy online for free

| Part | Service | Free plan |
|---|---|---|
| Website | Cloudflare Pages | Unlimited visits |
| API | Render | Sleeps after 15 minutes without visitors; the next visit takes about a minute |
| Database | Neon Postgres | 1 GB |
| Enquiry emails | Resend | 100 a day |
| Messages to families | WhatsApp Business app | Sent by hand from the Admin page buttons |

Check each service's current limits before relying on them.

## 1. Database
1. Create a Neon project (choose the Singapore region) and copy the **direct** connection string, not the pooled one.

## 2. Enquiry email
1. Create a Resend account **using the academy's own email address**, then create an API key.
2. Without a verified domain, Resend is expected to deliver only to that same address, which is all we need. Send a test enquiry to confirm.

## 3. API
1. In Render choose **New > Blueprint** and pick this repository. It reads `render.yaml`.
2. Fill in `DATABASE_URL` (Neon), `RESEND_API_KEY`, `ENQUIRY_EMAIL_TO` (the academy's email), and the Cloudinary values from your local `backend/.env`. Put `https://example.com` in `FRONTEND_URL` for now.
3. Copy the API's address, for example `https://lansa-academy-api.onrender.com`.

## 4. Website
1. In Cloudflare create a Pages project from this repository. Root directory `frontend`, build command `npm run build`, output directory `dist`.
2. Add the build variable `VITE_API_URL` = the API address followed by `/api`.
3. Copy the website address into `FRONTEND_URL` in Render (no slash at the end).

## 5. First admin
On your computer, in `backend`, using PowerShell:

```powershell
$env:DATABASE_URL = "<Neon connection string>"
$env:ADMIN_EMAIL = "<admin email>"
$env:ADMIN_PASSWORD = "<a new password, 12+ characters>"
npm run prisma:seed
```

Close that window afterwards. Run it again at any time to reset a locked-out admin's password.
Never run `sample-users.cjs` on the live database; it refuses anything that isn't on this computer.

## 6. Academy details
Log in as the admin and open **Admin > Settings** to add the phone number, Instagram, WhatsApp group links and UPI details. Pay a small amount to the UPI details yourself to check them.

## Later: phone codes
Phone codes are off until `SMS_PROVIDER` is set to `msg91` or `twilio`, both of which charge per message. Members can already log in with their phone number and password.
