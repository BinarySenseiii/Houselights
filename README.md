<p align="center">
  <img src="docs/cover.jpg" alt="Houselights: friends in different homes watching the same film together. Lights down. Friends in." width="100%">
</p>

# Houselights

**Lights down. Friends in.**

Houselights is for planning movie nights with friends. You make a night, invite people, put films on a shortlist, vote, and then watch together in a screening room that keeps everyone's playback in sync.

**Live site:** [houselights-kappa.vercel.app](https://houselights-kappa.vercel.app)

**Contents:** [What it does](#what-it-does) · [Stack](#stack) · [Getting started](#getting-started) · [Film assistant](#film-assistant) · [Ludo](#ludo) · [Host handover](#host-handover) · [Deploying](#deploying) · [Scripts](#scripts) · [Project layout](#project-layout) · [License](#license)

## What it does

- **Movie nights.** Make a night with a name, a date and a note. Invite friends by username or with a shareable link that lasts two weeks. The host can edit or delete the night, and guests can leave.
- **Shortlist and voting.** Anyone in the night suggests films. Everyone votes, and the host settles the pick or lets chance choose.
- **Discovery.** Browse trending, popular, top-rated and upcoming films. You can also search or filter by genre. Each film page has the cast, the trailer, similar films and where to watch it in your region, and you can suggest any film to one of your nights.
- **Screening room.** The host picks what plays:
  - a video file they have the rights to (MP4 or WebM by direct link)
  - any embeddable YouTube video
  - a countdown so everyone starts the film on their own streaming service at the same moment

  Playback stays in sync, and the host can let everyone play and pause. Anyone can ask the room to pause with an "I'm going AFK" vote. If the host drops out mid-film, the room votes in a new host within 30 seconds and playback carries on (see [Host handover](#host-handover)).

- **Film assistant.** In the screening room, anyone can ask about the film: who a character is, what's happened so far, why something matters. It answers privately, keeps to what happens before the current playback time and says when it isn't sure. It runs on free, open models through Groq's free tier (see [Film assistant](#film-assistant)).
- **Ludo.** Each night has a Ludo table for 2 to 4 friends while you wait for the film or during it. The dice and moves are run on the server so nobody can cheat. Others can watch, everyone can send quick reactions, and a rematch starts when everyone votes for one (see [Ludo](#ludo)).
- **Chat.** Every night has a live chat with text, stickers, GIFs (from KLIPY) and voice notes.
- **Alerts.** Notification sounds and desktop notifications cover invitations, messages and AFK votes. An in-app bell holds movie-night updates.
- **Accounts.** Sign in with Google or with email and password. There's email verification, password reset and a username for invitations.
- **Light and dark themes.** The screening room stays dark either way.
- **Page transitions.** Moving between pages, a red marker scribbles out the old page, then an eraser rubs the red away to uncover the new one. It's skipped for anyone who has reduced motion turned on.

Houselights doesn't host or stream films itself. Film data comes from TMDB and "where to watch" data from JustWatch through TMDB.

## Stack

- **Framework:** Next.js 16 (App Router, Cache Components, `proxy.ts`), React 19 and TypeScript 6 in strict mode.
- **UI:**
  - Tailwind CSS 4 and shadcn/ui (Radix)
  - Motion (Framer Motion) for animation
  - next-themes and sonner
  - lucide icons
- **Data and forms:**
  - Firebase Authentication and Cloud Firestore
  - Firebase Admin SDK on the server, for Ludo
  - TanStack Query
  - Zod 4
  - React Hook Form
- **Tooling:**
  - ESLint 10 (flat config) and Prettier with the Tailwind plugin
  - Husky and lint-staged
  - Vitest and Testing Library
  - GitHub Actions CI

## Getting started

You need Node 24 (see `.nvmrc`) and pnpm 10.

```bash
pnpm install
cp .env.example .env.local   # then fill it in, see below
pnpm dev
```

Open http://localhost:3000.

### Environment variables

| Variable                                | Where it's used    | What it is                                                                                                                      |
| --------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                  | browser and server | The site's public address, used for links, the sitemap and share images                                                         |
| `NEXT_PUBLIC_FIREBASE_*` (6 values)     | browser            | Your Firebase web app config. These are public by design; Firestore security rules protect the data                             |
| `TMDB_API_KEY`                          | server only        | A TMDB v3 API key. Requests go through Next.js route handlers and cached server functions, so the key never reaches the browser |
| `KLIPY_API_KEY`                         | server only        | A KLIPY key for GIF and sticker search. Without it, chat still works but GIF and sticker search is turned off                   |
| `GROQ_API_KEY`                          | server only        | A free Groq key for the film assistant. Without any AI key, the assistant is switched off                                       |
| `GROQ_MODELS`                           | server only        | Optional. Groq models to try, in order, comma-separated. Defaults to `openai/gpt-oss-120b,openai/gpt-oss-20b`                   |
| `OPENROUTER_API_KEY`                    | server only        | Optional. A free OpenRouter key, used as a backup when Groq is at its limit                                                     |
| `OPENROUTER_MODEL`                      | server only        | Optional. Defaults to `openrouter/free`, which picks any available free model                                                   |
| `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY` | server only        | Optional. Any other OpenAI-compatible endpoint, such as Ollama, tried last                                                      |
| `FIREBASE_SERVICE_ACCOUNT`              | server only        | A Firebase service account key (the JSON file, pasted as one value). Ludo's server uses it to roll dice and apply moves         |

Never commit `.env.local`. Only `.env.example` is tracked.

### Firebase setup

1. In Authentication → Sign-in method, turn on **Google** and **Email/Password**.
2. Add your domains (and `localhost`) under Authentication → Settings → Authorized domains.
3. Publish `firestore.rules`, with `firebase deploy --only firestore:rules` or by pasting it into the console.

`firestore.rules` covers only the collections Houselights uses: `users` (with `notifications`), `profiles`, `usernames`, `nightInvites` and `nights` with its sub-collections. Ludo tables (`nights/{id}/games/ludo`) and host votes (`nights/{id}/host/election`) are read-only for browsers; only the server writes them. Each person can only write their own heartbeat (`nights/{id}/presence/{uid}`), stamped with the server's clock. Anything else is denied.

## Film assistant

The screening room has an **Ask about the film** button. It opens a private chat with an AI model that answers questions about the film you're watching.

### What it knows, and what it doesn't

The assistant gets:

- the film's details from TMDB: title, year, runtime, genres, director, tagline, synopsis and main cast with character names
- the playback time when you asked
- your last few questions and its answers

It **can't see or hear the video**, so it doesn't know who's on screen or what was just said. The panel says this, and the model is told to say so too, instead of guessing. Beyond the TMDB details, it relies on what the model learned in training, which can be wrong or missing for less well-known films.

Which film it uses:

- For a streaming-service screening (the countdown), it's the film the host picked.
- For a video link or a YouTube video, it assumes you're watching the night's picked film. You can switch that off in the panel.
- Without a film, it only knows the time and says so.

To avoid spoilers, it's told to talk only about what happens before your current time. When it isn't sure whether something has happened yet, it should stay vague. Its sense of scene timing is approximate, so treat answers as a helpful guess, not a source of truth.

Questions aren't stored. They go from your browser to the Houselights server and on to the model provider.

### Models and limits

It uses free, open-weight models through free API tiers. Nothing is paid for, and no key is in the code.

1. **Groq** (the main one): `openai/gpt-oss-120b`, then `openai/gpt-oss-20b`. Groq's free plan limits each model separately, so having two doubles what the site can ask each day. Check your account's current limits on Groq's Limits page.
2. **OpenRouter** (an optional backup): its free router picks any free model that's available.
3. **Any other OpenAI-compatible endpoint** (optional), such as Ollama on a machine that can run it.

When a model answers "too many requests", it's skipped for as long as the provider asks, and the next one is tried. If they're all busy, the panel says how long to wait.

Houselights adds its own limits so the free quota can't be spammed:

| Limit              | Value                                         |
| ------------------ | --------------------------------------------- |
| Per person         | 4 questions a minute, 40 a day                |
| Whole site         | 20 questions a minute, 240 a day              |
| Questions, answers | 500 characters in, about 2,000 characters out |

When several people ask the same question within the same two minutes, such as tapping **Recap what's happened so far**, the first answer is reused instead of asking the model again. It's answered as of the start of that two-minute window, so it never covers anything past anyone's current time.

These limits are kept in memory on each server instance, so they reset when Vercel starts a new one. They're a guard against runaway use, not an exact count. The provider's own limits still apply on top.

### Setup

**Groq** (free, no card):

1. Sign up at [console.groq.com](https://console.groq.com) and create a key under **API Keys**.
2. Add it in Vercel under Settings → Environment Variables, and in `.env.local` for local development:

   ```bash
   GROQ_API_KEY=your-groq-key
   ```

3. Redeploy, or restart `pnpm dev`.

**OpenRouter as a backup** (optional, free, no card): sign up at [openrouter.ai](https://openrouter.ai), create a key and add `OPENROUTER_API_KEY`. Its free models allow about 50 requests a day across your account.

Keys stay on the server and never reach the browser. Without any key, the panel says the assistant isn't set up.

## Ludo

Each movie night has one Ludo table for 2 to 4 people. Open it from the night page (full page) or from the screening room (a side panel that never covers the film).

**How it stays fair.** Browsers can only read the game. Every action (join, ready, settings, start, roll, move, timeout, rematch) goes to `/api/games/ludo`, which checks the person's sign-in and night membership, then rolls the dice and applies the move on the server inside a Firestore transaction. Each table carries an action counter, so double clicks and stale actions are turned away.

**Rules.** A 6 to leave base, a 6 earns another roll, exact rolls to reach home, and no captures on starred or start squares. The movie night's host can switch on or off: three 6s in a row lose the turn, capturing earns another roll, reaching home earns another roll. Turns last 15, 30 or 60 seconds; when one runs out, it passes, and anyone who misses three turns in a row leaves the table. The first player with all four pieces home wins.

**Playing.** One table per night. Closing the panel or the page doesn't reset it, so you can come back to the same game. Only the movie night's host can change the settings, start a game or end it, whether or not they take a seat; the server checks this on every action, so hiding buttons isn't the only guard. The host picks 2, 3 or 4 players and the rules, and the settings lock once the game starts. Anyone can copy an invite link from the lobby. People who don't take a seat watch the game as it happens, and everyone can send a quick reaction (😂 😭 🔥 😮 👏 💀). When someone wins, the table shows the final standings and starts a rematch once every player votes for one. The host can also end the game for everyone.

**Setup** (free):

1. In the Firebase console, open Project settings → Service accounts and click **Generate new private key**. A JSON file downloads. Treat it like a password and never commit it.
2. Turn the file into one line, which is the safest way to paste it into an environment variable. This copies a base64 version to your clipboard:

   ```powershell
   # Windows (PowerShell)
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\key.json")) | Set-Clipboard
   ```

   ```bash
   # macOS
   base64 -i path/to/key.json | pbcopy
   ```

3. Add it locally in `.env.local`, and in Vercel under Settings → Environment Variables (Production and Preview):

   ```bash
   FIREBASE_SERVICE_ACCOUNT=paste-the-value-here
   ```

   The raw JSON on a single line works too.

4. Publish `firestore.rules`, then redeploy. Locally, `pnpm dev` picks the key up without a restart.

To check it, open `/api/games/ludo`: it answers `"configured": true` once the key is found.

Without the key, the Ludo panel says it isn't switched on yet. Game sounds are made in the browser, can be turned off (each person's choice is remembered) and stay muted while the film plays.

## Host handover

If the host loses their connection or closes the browser while a film is showing or a Ludo game is being played, the room picks a new host instead of getting stuck.

1. **Heartbeat.** Everyone with the night open (the night page, the screening room or Ludo) sends a heartbeat every 10 seconds. It keeps going in a background tab.
2. **Grace period.** The host counts as gone only after 30 seconds without one, so a short drop-out isn't treated as leaving.
3. **Vote.** Everyone still online then gets 30 seconds and one vote each. Most votes wins; a tie goes to whoever joined the night first, then by user id, so every browser gets the same answer. If everyone has voted, it ends early.
4. **Handover.** The winner becomes the host straight away, with every host power: playback, the screening, Ludo and the night itself. If only one person is still online, they become host without a vote.

The original host coming back during the vote cancels it, and they stay host. If they come back after, the new host keeps the role. If the new host drops out too, a new vote starts.

The server runs the whole process (`/api/nights/host`) inside Firestore transactions, so there's only ever one vote and one host at a time; browsers can't change who the host is. It uses the same `FIREBASE_SERVICE_ACCOUNT` as Ludo. Nothing happens while nothing is live, so a host who is simply offline before the night keeps their night.

Playback is also steadier whoever is in charge:

- A player that closes no longer tells everyone to pause.
- Changes made while offline are dropped instead of being replayed later.
- Someone who has just become host gets a short quiet period, so taking over doesn't make the film jump.
- A film that has finished stays finished instead of restarting.

## Deploying

Houselights runs on Vercel. Each push to `main` deploys to production, and other branches get preview deployments.

1. Import the repo in Vercel. The framework (Next.js) and pnpm are picked up automatically.
2. Add the [environment variables](#environment-variables) under Settings → Environment Variables. Set `NEXT_PUBLIC_SITE_URL` to the site's address.
3. Add the Vercel domain under Firebase Authentication → Settings → Authorized domains, or Google sign-in won't work there.
4. Publish `firestore.rules` whenever it changes.

Environment variable changes only apply to new deployments, so redeploy after adding or changing one.

## Scripts

| Command                             | What it does                                          |
| ----------------------------------- | ----------------------------------------------------- |
| `pnpm dev`                          | Development server                                    |
| `pnpm build` / `pnpm start`         | Production build and server                           |
| `pnpm lint` / `pnpm lint:fix`       | ESLint, with no warnings allowed                      |
| `pnpm format` / `pnpm format:check` | Prettier                                              |
| `pnpm typecheck`                    | `tsc --noEmit`                                        |
| `pnpm test` / `pnpm test:watch`     | Vitest                                                |
| `pnpm check`                        | Typecheck, lint, format check and tests together      |
| `pnpm test:rules`                   | Firestore rules tests on the emulator (needs Java 25) |

Git hooks run lint-staged on commit and the typecheck plus tests on push.

## Project layout

```
src/
  app/                  routes (App Router)
    (site)/             public pages: landing, discover, film pages, invite links
    (auth)/             sign in, sign up, forgot password
    (app)/              signed-in pages: nights, a night, its screening room, settings
    api/                route handlers: film search, film details, KLIPY, film assistant, Ludo, host handover
  components/
    ui/                 shadcn/ui primitives
    brand/              logo and the red marker scribbles
    layout/             header, footer, theme toggle, page transitions
    marketing/          landing page sections
    movie/              film cards, discovery controls, suggest-to-a-night
    movie-night/        dashboard, night page, shortlist, guests, invites, chat, screening room, Ludo
    settings/           settings sections
  features/             domain logic, Firestore access and hooks, by feature
    auth/ profile/ movies/ movie-night/ notifications/ alerts/ assistant/ ludo/
  server/               server-only modules: TMDB, KLIPY, the AI model, Ludo, host handover, Firebase admin, token checks, rate limits, invite previews
  lib/                  env parsing, Firebase client, utilities
```

Files and folders use kebab-case (`movie-card.tsx`, `movie-night/`). Pure logic sits in `features/*` beside its tests, and components stay thin.

## License

GPL-3.0. See [LICENSE](LICENSE). The fonts (Big Shoulders Display and Instrument Sans) are under the SIL Open Font License; their license files are in `src/app/fonts`.
