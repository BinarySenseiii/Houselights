# Houselights

**Lights down. Friends in.**

Houselights is for planning movie nights with friends. You make a night, invite people, put films on a shortlist, vote, and then watch together in a screening room that keeps everyone's playback in sync.

## What it does

- **Movie nights.** Make a night with a name, a date and a note. Invite friends by username or with a shareable link that lasts two weeks. The host can edit or delete the night, and guests can leave.
- **Shortlist and voting.** Anyone in the night suggests films. Everyone votes, and the host settles the pick or lets chance choose.
- **Discovery.** Browse trending, popular, top-rated and upcoming films. You can also search or filter by genre. Each film page has the cast, the trailer, similar films and where to watch it in your region, and you can suggest any film to one of your nights.
- **Screening room.** The host picks what plays:
  - a video file they have the rights to (MP4 or WebM by direct link)
  - any embeddable YouTube video
  - a countdown so everyone starts the film on their own streaming service at the same moment

  Playback stays in sync, and the host can let everyone play and pause. Anyone can ask the room to pause with an "I'm going AFK" vote.

- **Chat.** Every night has a live chat with text, stickers, GIFs (from KLIPY) and voice notes.
- **Alerts.** Notification sounds and desktop notifications cover invitations, messages and AFK votes. An in-app bell holds movie-night updates.
- **Accounts.** Sign in with Google or with email and password. There's email verification, password reset and a username for invitations.
- **Light and dark themes.** The screening room stays dark either way. A red marker scribble plays between pages.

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

| Variable                            | Where it's used    | What it is                                                                                                                      |
| ----------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`              | browser and server | The site's public address, used for links, the sitemap and share images                                                         |
| `NEXT_PUBLIC_FIREBASE_*` (6 values) | browser            | Your Firebase web app config. These are public by design; Firestore security rules protect the data                             |
| `TMDB_API_KEY`                      | server only        | A TMDB v3 API key. Requests go through Next.js route handlers and cached server functions, so the key never reaches the browser |
| `KLIPY_API_KEY`                     | server only        | A KLIPY key for GIF and sticker search. Without it, chat still works but GIF and sticker search is turned off                   |

Never commit `.env.local`. Only `.env.example` is tracked.

### Firebase setup

1. In Authentication → Sign-in method, turn on **Google** and **Email/Password**.
2. Add your domains (and `localhost`) under Authentication → Settings → Authorized domains.
3. Publish `firestore.rules`, with `firebase deploy --only firestore:rules` or by pasting it into the console.

`firestore.rules` and `firestore.indexes.json` are shared with the ReelRiot app, which uses the same Firebase project. They still include ReelRiot's collections. Trim them only once ReelRiot is retired, or you'll lock it out of its data.

## Scripts

| Command                             | What it does                                     |
| ----------------------------------- | ------------------------------------------------ |
| `pnpm dev`                          | Development server                               |
| `pnpm build` / `pnpm start`         | Production build and server                      |
| `pnpm lint` / `pnpm lint:fix`       | ESLint, with no warnings allowed                 |
| `pnpm format` / `pnpm format:check` | Prettier                                         |
| `pnpm typecheck`                    | `tsc --noEmit`                                   |
| `pnpm test` / `pnpm test:watch`     | Vitest                                           |
| `pnpm check`                        | Typecheck, lint, format check and tests together |

Git hooks run lint-staged on commit and the typecheck plus tests on push.

## Project layout

```
src/
  app/                  routes (App Router)
    (site)/             public pages: landing, discover, film pages, invite links
    (auth)/             sign in, sign up, forgot password
    (app)/              signed-in pages: nights, a night, its screening room, settings
    api/                route handlers: film search, film details, KLIPY
  components/
    ui/                 shadcn/ui primitives
    brand/              logo and the red marker scribbles
    layout/             header, footer, theme toggle, page transitions
    marketing/          landing page sections
    movie/              film cards, discovery controls, suggest-to-a-night
    movie-night/        dashboard, night page, shortlist, guests, invites, chat, screening room
    settings/           settings sections
  features/             domain logic, Firestore access and hooks, by feature
    auth/ profile/ movies/ movie-night/ notifications/ alerts/
  server/               server-only modules: TMDB, KLIPY, token checks, invite previews
  lib/                  env parsing, Firebase client, utilities
```

Files and folders use kebab-case (`movie-card.tsx`, `movie-night/`). Pure logic sits in `features/*` beside its tests, and components stay thin.

## License

GPL-3.0. See [LICENSE](LICENSE). The fonts (Big Shoulders Display and Instrument Sans) are under the SIL Open Font License; their license files are in `src/app/fonts`.
