# How Daily Pause works

This guide is written for a first-time app builder. You do not need to understand every implementation detail before running the project.

## The development loop

1. `pnpm dev` starts Vite, the local development server.
2. React renders the screens in `src/pages` and reusable pieces in `src/components`.
3. Saving a source file updates the browser immediately.
4. `pnpm test` checks important behavior automatically.
5. `pnpm build` performs a strict type check and creates the production PWA in `dist`.

## Frontend responsibilities

- `src/App.tsx` defines navigation and the persistent bottom tab bar.
- `src/pages` contains one component for each route: home, setup, active session, history, reflection detail, and settings.
- `src/lib/time.ts` is the timer state machine. It compares real timestamps instead of trusting a JavaScript interval, so returning from the background shows the correct time.
- `src/lib/db.ts` is the private on-device database. IndexedDB survives normal refreshes and app restarts.
- `src/sw.ts` is the service worker. It caches the application shell for offline startup and displays Web Push notifications.

The notes editor writes an updated draft to IndexedDB on every change. The timer ending changes the session to `awaitingSave`; it does not finalize the journal entry until **Save reflection** is pressed.

## Worker responsibilities

`worker/index.ts` is the only server code. It has three narrow jobs:

1. Keep the ESV API token secret while returning requested passages.
2. Store anonymous browser push subscriptions.
3. enqueue fixed prayer and ending messages without ever receiving journal content.

Cloudflare D1 stores notification metadata, and Cloudflare Queues delays each alert until its timestamp. `worker/schema.sql` defines the two small server tables.

## Important platform boundaries

- Spotify is opened using a playlist link; a web app cannot remotely control the Spotify iPhone app.
- iOS Web Push works only after the site is installed to the Home Screen and permission is granted from a user action.
- There is no Dynamic Island Live Activity or app-level Face ID in the free web edition.
- Clearing Safari site data removes the local journal, which is why Settings includes export and import.

## Suggested first learning exercise

Run the app, change the wording in `src/pages/HomePage.tsx`, and save the file. Then inspect `src/lib/time.ts` and its matching `tests/time.test.ts`. This shows the difference between visual React code and pure business logic that can be tested without a browser.
