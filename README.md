# Daily Pause

Daily Pause is a private, iPhone-first reflection PWA. It provides a precise reflection timer, autosaved journal, final prayer phase, ESV passage lookup, Spotify playlist shortcut, Home Screen push reminders, and local backup/restore.

## Run the app locally

Requirements: Node.js 22+ and pnpm.

```powershell
pnpm install
pnpm dev
```

The UI runs at `http://localhost:5173`. Features backed by `/api` need the Worker in a second terminal:

```powershell
Copy-Item .env.example .dev.vars
pnpm db:migrate:local
pnpm build
pnpm wrangler dev
```

Add a real ESV API token and VAPID keys to `.dev.vars`. That file is intentionally ignored by Git.

## Quality checks

```powershell
pnpm typecheck
pnpm test
pnpm build
```

## Free Cloudflare deployment

1. Create a free Cloudflare account and authenticate with `pnpm wrangler login`.
2. Create the data and queue resources:

   ```powershell
   pnpm wrangler d1 create daily-pause
   pnpm wrangler queues create daily-pause-push
   ```

3. Replace the placeholder D1 `database_id` in `wrangler.jsonc` with the returned ID.
4. Apply `worker/schema.sql` using `pnpm db:migrate:remote`.
5. Create free ESV API credentials at [api.esv.org](https://api.esv.org/) and set the secret:

   ```powershell
   pnpm wrangler secret put ESV_API_TOKEN
   pnpm wrangler secret put VAPID_SUBJECT
   pnpm wrangler secret put VAPID_PUBLIC_KEY
   pnpm wrangler secret put VAPID_PRIVATE_KEY
   ```

6. Run `pnpm deploy`. Cloudflare returns a free `workers.dev` address.
7. Open that HTTPS address in iPhone Safari, use **Share → Add to Home Screen**, launch the installed app, and then enable notifications in Settings.

## Privacy model

Journal entries and settings stay in the browser's IndexedDB. The server sees only Scripture queries plus an anonymous push subscription, session ID, and prayer/end timestamps. Export a JSON backup before clearing Safari website data or changing phones.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for a guided tour of the code and its design decisions.
