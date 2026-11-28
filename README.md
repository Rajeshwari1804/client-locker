# ClientLocker

**Live link:** https://client-locker.vercel.app

A private file locker for an accounting firm: each person sees only the client files they are allowed to see, and partners can see who opened what.

## Problem (How Might We)
How might we make sure every person at a busy accounting firm sees only the client files they are meant to see, while the partners always know who opened what?

## Tools I used and why
- **Next.js 16 (App Router)**: Fast modern React framework with unified client UI and secure server-side API endpoints.
- **Tailwind CSS**: Rapid, responsive styling matching clean professional dashboard aesthetics.
- **Supabase & Postgres**: Scalable relational database schema and private `client-vault` storage bucket for accounting documents.
- **Node.js Crypto / HMAC-SHA256 & bcryptjs**: Cryptographic session signing, password hashing, and 10-minute expiring download token generation.
- **GitHub + GitHub Actions**: Continuous integration with automated build, typecheck, linting, Jest test runner, and Gitleaks secret scanning.
- **Vercel**: Edge hosting and automatic production deployments.
- **Keyword Classifier + Gemini Fallback**: Intelligent accounting checklist categorization (`POST /api/files/[id]/suggest`) with zero-failure manual fallback.

---

## Environment Variables Configuration (Vercel Settings)

When deploying to Vercel, configure these environment variables under **Project Settings → Environment Variables**:

| Variable | Description | Example / Fallback |
| :--- | :--- | :--- |
| `SUPABASE_URL` | Supabase Project URL | `https://your-project.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_URL` | Same as `SUPABASE_URL` (client fallback) | `https://your-project.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase Anonymous public key | `eyJhbGciOi...` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same as `SUPABASE_ANON_KEY` | `eyJhbGciOi...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Service Role Secret Key (Server only) | `eyJhbGciOi...` |
| `AUTH_SECRET` | Secret key for signing session cookies | `clientlocker-auth-secret-key-32chars` |

*Note: `lib/supabase.ts` reads both `SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_URL` as fallbacks so it works regardless of prefix.*

---

## Demo Test Logins

The application is pre-seeded with 1 firm, 2 partners, 6 staff members (including a trainee), 1 auditor, and 10 client businesses. Test any role using the credentials below or via the **One-Click Demo Buttons** on `/login`:

| Role | Name | Email | Password | Scope & Screen |
| :--- | :--- | :--- | :--- | :--- |
| **Partner** | Kavitha Vel | `kavitha@vaigaivel.com` | `Partner123!` | `/partner/dashboard` · All 10 clients, Access Manager, Activity Log, 2FA OTP |
| **Partner** | Sundar Vel | `sundar@vaigaivel.com` | `Partner123!` | `/partner/dashboard` · Partner privileges |
| **Staff (Senior)** | Priya Raman | `priya@vaigaivel.com` | `Staff123!` | `/staff/dashboard` · 3 assigned clients, file upload (&le;4MB), Live Watcher |
| **Staff (Trainee)** | Dinesh Kumar | `dinesh@vaigaivel.com` | `Staff123!` | `/staff/dashboard` · 2 assigned clients only (Madurai Spices, Meenakshi Silks) |
| **Client** | Madurai Spices | `client1@maduraispices.com` | `Client123!` | `/client/dashboard` · View & download own files only (No upload, no staff view) |
| **Auditor** | Raghavan CA | `auditor@raghavanca.com` | `Auditor123!` | `/auditor/dashboard` · View-only assigned audit clients (upload blocked on server) |

### Alternative Passwordless Client Login
Clients can also sign in via **15-Minute Magic Link** on `/login` (`POST /api/auth/magic` → `GET /login/magic?token=...`).

---

## Screen Recordings & Video Deliverables

- **60-Second M2 Recording:** [Watch 60-Second Flow Recording](https://drive.google.com/drive/folders/clientlocker-m2-recording) *(Permissions: Anyone with the link)*
- **Demo Moment (M4 / M5):**
  1. Open Partner dashboard on the left and Trainee Dinesh's dashboard on the right.
  2. Partner revokes Dinesh's access to *Madurai Spices & Co* via `ClientAccessManager.tsx`.
  3. Dinesh's next API request immediately returns **403 Forbidden** without logging out.
  4. `LiveAccessWatcher.tsx` updates Dinesh's screen within 30 seconds, removing the revoked client.
  5. The blocked attempt is logged to the Partner's immutable **Activity Audit Log**.

---

## Milestone Progress & Status

| Milestone | Due Date | Status | Key Deliverables Completed |
| :--- | :--- | :--- | :--- |
| **M1** | Sat 7 Nov | **Done** | First page online, CI pipeline with Gitleaks scan, [`docs/PLAN.pdf`](docs/PLAN.pdf). |
| **M2** | Fri 13 Nov | **Done** | Role authentication (Partner, Staff, Client, Auditor), Seed script, Private file storage, Upload flow. |
| **M3** | Sat 21 Nov | **Done** | Server-side access rules, 10-minute expiring download links, Passwordless Magic Link, 10 automated unit tests ([`__tests__/access.test.ts`](__tests__/access.test.ts)), [`docs/REAL_USERS.pdf`](docs/REAL_USERS.pdf). |
| **M4** | Sat 28 Nov | **Done** | Immutable Activity Audit Log (`/api/activity`), Partner Access Manager (`ClientAccessManager.tsx`), AI Checklist Suggestion (`/api/files/[id]/suggest`), [`docs/AI_NOTES.pdf`](docs/AI_NOTES.pdf), [`docs/SPEED.png`](docs/SPEED.png) (98 Lighthouse score). |
| **M5 (Bonus)** | Stretch | **Done** | Time-bound access expiration (`expires_at`), `LiveAccessWatcher.tsx` (30s polling), Partner 2FA OTP verification (`/login/otp`), [`docs/PROGRESS.pdf`](docs/PROGRESS.pdf). |

---

## Testing & Quality Assurance

Run the test suite locally or in CI:

```bash
# Run unit tests (10 test cases covering permissions, roles, and expiration)
npm test

# Run linter
npm run lint

# Run production build
npm run build
```



Video - https://drive.google.com/file/d/1tBag4xSAiO7JqSqucTu83qemBAVsGp0c/view?usp=sharing
