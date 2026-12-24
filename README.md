# SkillSphere

Career-skills platform: live job-market insights, skill assessments, learning
recommendations, study groups, live sessions and achievements.

- **Live site:** https://skillshpere-xi.vercel.app (Vercel, deployed from `main`)
- **Backend:** Supabase project `cpizsbkyanvmbywwmlfc` (database, auth, realtime, storage, Edge Functions)

## Running it locally

Requires Node.js 18+ and npm ([install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)).
GitHub Codespaces also works: open the repo, choose **Code → Codespaces → Create codespace on main**, then run the
last two steps below.

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone https://github.com/manikerinaresh02/skillshpere.git

# Step 2: Navigate to the project directory.
cd skillshpere

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## Backend setup (Supabase)

Sign-in, profiles, the contact form and profile photos use Supabase. After pulling these
changes, do the following once in your Supabase project:

1. **Apply the database migrations** in `supabase/migrations/`, in filename order. With the
   Supabase CLI run `supabase db push`, or paste each file into the dashboard's SQL editor.
   They add the `contact_messages` table, the profile `bio` and `preferences` columns, the
   `avatars` storage bucket, a safer sign-up trigger, and the tables behind the dashboard
   (job-market cache, learning-resource catalog, learning path, activity log, assessment
   results and recommendation feedback), plus study groups, group chat and files, live
   sessions with chat, and achievements. The last migration also turns on **Realtime** for
   these tables, so chat messages, new groups, sessions and profile edits appear for
   everyone without reloading.
2. **Allow the redirect URLs** under Authentication → URL Configuration. Set the Site URL to
   your deployed address and add `<your-site>/dashboard`, `<your-site>/reset-password` and
   `<your-site>/profile` (plus `http://localhost:8080/...` for local development).
3. **Turn on GitHub and Google** under Authentication → Providers if you want the
   "Continue with GitHub/Google" buttons to work. Each needs an OAuth app created with that
   provider.
4. **2-step verification** uses Supabase's built-in TOTP support, which is on by default.

### Live job-market data (Adzuna)

The dashboard's job trends, salaries, skill demand and job listings come from the
[Adzuna jobs API](https://developer.adzuna.com/), through the `market-data` Edge Function in
`supabase/functions/`. The function keeps the API key on the server and caches responses in
the database so every user shares the same API quota.

1. Register at <https://developer.adzuna.com/signup> (free) and note your **App ID** and **App Key**.
2. Store them as Edge Function secrets and deploy the function:

   ```sh
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase secrets set ADZUNA_APP_ID=<app id> ADZUNA_APP_KEY=<app key>
   npx supabase functions deploy market-data
   ```

Until this is done the Market Insights tab says that live data isn't set up yet. The rest of
the dashboard still works.

How the data is used:

- **Overview, skill demand, salaries and job listings** are fetched live for the user's tracked
  skills plus a fixed set of popular skills, in the country chosen on the Market Insights tab.
- **Job trends**: Adzuna gives current job counts, not history, so the function records a daily
  snapshot in `market_skill_snapshots`. The trend chart and 30-day changes fill in as days pass.
- **Salary trends** use Adzuna's monthly average advertised salary for the past year.
- **Limits**: Adzuna's free tier allows about 25 requests a minute and 250 a day. Results are
  cached (job counts for 12 hours, salary data for a week), each request makes at most 20 calls,
  and the function stops at 230 calls a day. After that it serves cached data. If some skills
  are still loading, the dashboard says so; refreshing a minute later fills them in.

### Check skill matches locally

To see which skills appear only in the description, run the dashboard matcher
on the free US sample from The [Jobs API](https://thejobsapi.com/) with Deno.

```sh
deno run --allow-net=api.thejobsapi.com scripts/preview-skills.ts Python SQL React
```

Omit the arguments for the default skills. The 500 postings refresh daily
at midnight UTC. Skill names stay local. No keys or Supabase setup are needed.
The counts describe this sample only and never enter the Adzuna history.

### Recommendations, learning path and analytics

These use only your own Supabase data, so they need no extra setup:

- **Recommendations** score the resources in `learning_resources` (seeded with about 55 free,
  well-known courses, docs and projects) against the user's tracked skills, their latest
  assessment scores, live job demand and their thumbs-up/down feedback. Add or edit rows in that
  table to change the catalog; skills use the lower-case names in `supabase/functions/_shared/skills.ts`.
- **Learning path** lists the resources a user has started, with progress and logged time.
- **Skill assessments** are scored from the answers given and saved to `skill_assessment_results`.
- **Learning analytics** are computed from the activity log, assessment results and completed items.

### Study groups, live sessions and achievements (Realtime)

- **Study groups** (`study_groups`, `study_group_members`, `study_group_messages`): anyone
  signed in can browse and join (up to the group's size limit); only members read and post
  messages. Shared files go to the private `group-files` storage bucket and open through
  short-lived signed links. Joins and leaves post a note in the chat.
- **Live sessions** (`live_sessions`, `live_session_participants`, `live_session_messages`):
  hosts schedule, start, end or cancel; others register or join while live. The chat is
  open to participants while the session is live. "In the room now" uses Realtime presence.
  Video and screen sharing are a local preview: sending them to others would need a media
  server (for example LiveKit or Daily), which isn't set up.
- **Achievements** are worked out from your own activity (learning time, completed items,
  streaks, assessment scores, groups, sessions, messages); the first time one is reached it
  is saved in `user_achievements` with the date.

If Realtime is off for your project, everything still works but updates appear on the next
load. Check Database → Publications → `supabase_realtime` includes the tables above.

### Contact form

Contact form messages are stored in the `contact_messages` table. Admins read them at
**/admin/messages** (an "Inbox" link appears in the top bar for admins), where they can reply by
email, mark messages as handled, or delete them. Nobody else can read, change or delete messages.

To make an account an admin, run this in the Supabase SQL editor (use the account's email):

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'you@example.com'
on conflict (user_id, role) do nothing;
```

### Deleting an account

Users delete their own account under **Profile → Security → Delete account**. The app removes their
uploaded files through the Storage API, then calls the `delete_my_account()` database function
(migration `20261208120000_delete_my_account.sql`), which deletes the auth user; everything linked to
it is deleted with it. Messages they sent in other people's groups stay, without a name.

### Error tracking (Sentry)

Errors in the browser are reported to [Sentry](https://sentry.io) when `VITE_SENTRY_DSN` is set (in
Vercel → Project → Settings → Environment Variables, then redeploy). Without it, error tracking is off
and the Sentry code is never downloaded. Reports carry the user's id only: no email, IP address,
cookies or sign-in tokens.

## Scripts

```sh
npm run dev     # start the dev server on http://localhost:8080
npm run build   # type-check and build for production
npm test        # run the Jest test suite
npm run lint    # run ESLint
```

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

The interface was reworked with [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (@heydamir), licensed CC BY 4.0: graphite surfaces, one coral accent, Geist type, and no decorative effects.

## Hosting and maintenance

### How changes go live
- **Website:** Vercel builds and publishes every push to `main` (about 1–2 minutes). `vercel.json` sends every
  route to `index.html`, so links like `/dashboard` work when opened directly.
- **Database:** changes are SQL files in `supabase/migrations/`. They are **not** applied automatically: apply each
  new file to the Supabase project (SQL editor, or `supabase db push`).
- **Edge Function** (`market-data`): deploy after changing `supabase/functions/`:
  `npx supabase functions deploy market-data --project-ref cpizsbkyanvmbywwmlfc`.

### Automatic checks (GitHub Actions)
- **CI** (`.github/workflows/ci.yml`): tests, lint, type check and build on every pull request and push to `main`.
  Don't merge a red pull request.
- **Supabase keep-alive** (`.github/workflows/supabase-keepalive.yml`): a tiny request every 3 days, because free
  Supabase projects are paused after a period of inactivity. If it fails, GitHub emails you: check the Supabase
  dashboard and restore the project if it was paused. GitHub turns off scheduled workflows in public repos after 60
  days without commits; re-enable it under **Actions** if that happens.

### Settings that live outside the code
| Where | Setting | Value / note |
|---|---|---|
| Supabase → Authentication → URL Configuration | Site URL | `https://skillshpere-xi.vercel.app` |
| | Redirect URLs | `https://skillshpere-xi.vercel.app/**`, `https://*.app.github.dev/**`, `http://localhost:8080/**`, `http://127.0.0.1:8080/**` |
| Supabase → Authentication → Emails → SMTP | Custom SMTP | Gmail (`smtp.gmail.com`, port 465) with a Google **App Password** |
| Supabase → Authentication → Rate Limits | Emails per hour | 30 |
| Supabase → Edge Functions → Secrets | `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | Adzuna API credentials (free tier: ~250 calls/day; data is cached) |
| Vercel → Project | Git integration | Production branch `main` |
| Vercel → Project → Environment Variables | `VITE_SENTRY_DSN` | Optional: Sentry project DSN for error tracking |

### If something stops working
- **New users get no confirmation or reset email:** the Gmail App Password stops working if that Google account's
  password changes or 2-step verification is turned off. Create a new App Password and paste it into Supabase's SMTP
  settings. Gmail allows about 500 emails a day; for more, use Resend with your own domain.
- **Whole app shows errors / nothing loads after sign-in:** the Supabase project may be paused. Restore it in the
  Supabase dashboard.
- **Market Insights is empty or partial:** Adzuna's daily allowance may be used up; it recovers the next day. Saved
  reasons for failed calls are in the `market_cache` table under `errors:<country>`.
- **You use a new address for the site** (custom domain, new Vercel URL): add it to Site URL / Redirect URLs above.
- **Security advisor** (Supabase → Advisors): the remaining notices about `market_cache`, `market_skill_snapshots`
  and the `has_role` / `is_group_*` / `is_session_participant` helpers are expected.
