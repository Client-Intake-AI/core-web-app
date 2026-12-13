# core-web-app

Web app for the public "Get a Case Review" form and the firm portal (submission queue, conflict check, authorization, drafting).
The API lives in the separate [`core-api`](https://github.com/Client-Intake-AI/core-api) repository; this app is a browser client of it.
Conventions and rules for contributors are in [`CLAUDE.md`](CLAUDE.md).

## Stack

Next.js (App Router), React, TypeScript, Tailwind CSS 4, shadcn/ui (Base UI), Vitest, Playwright. Hosted on Vercel.

## Getting started

Needs Node 24 (`.nvmrc`) and npm 11.

```sh
npm install
cp .env.example .env.local   # local values; see the comments in the file
npm run dev                  # http://localhost:3000
```

No backend yet? Set `NEXT_PUBLIC_API_MOCKING=on` in `.env.local` and the app answers every core-api call with the mocks in `src/api/mocks/`.

For a local backend, run core-api with its `docker compose` setup and set its `CORS_ALLOWED_ORIGINS=http://localhost:3000`.

## Scripts

| Script                 | What it does                                                                   |
| ---------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`          | Dev server                                                                     |
| `npm run build`        | Production build (validates the env variables)                                 |
| `npm run check`        | Everything CI's Check job runs: tsc, ESLint, Prettier, Vitest, knip            |
| `npm test`             | Unit tests                                                                     |
| `npm run e2e`          | End-to-end tests (Playwright): builds the app, runs it against a fake core-api |
| `npm run format`       | Format with Prettier                                                           |
| `npm run api:generate` | Regenerate `src/api/generated/` from `openapi/core-api.yml`                    |
| `npm run api:sync`     | Copy core-api's spec from its `main`, then regenerate                          |

## Environment variables

All are `NEXT_PUBLIC_*`: they are built into the browser bundle, so none may be a secret. `src/lib/env.ts` validates them; the build fails when one is missing.

| Variable                                 | Purpose                                                                                                  |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_URL`               | core-api base URL, no trailing slash                                                                     |
| `NEXT_PUBLIC_API_MOCKING`                | `on` answers core-api calls with the MSW mocks in the browser (local only; default `off`)                |
| `NEXT_PUBLIC_CAPTCHA_PROVIDER`           | `turnstile`, `hcaptcha`, `recaptcha` (v2), or `test` (local only); matches core-api's `CAPTCHA_PROVIDER` |
| `NEXT_PUBLIC_CAPTCHA_SITE_KEY`           | CAPTCHA site key                                                                                         |
| `NEXT_PUBLIC_FIREBASE_API_KEY`           | Firebase web config                                                                                      |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`       | Firebase web config                                                                                      |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID`        | Firebase web config                                                                                      |
| `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL` | Local only: the Firebase Auth emulator (core-api's docker compose). Leave unset on Vercel                |

## Deployment (Vercel)

One-time setup in the Vercel dashboard:

1. Import this repository as a Next.js project on a **Pro** team (the `yul1` Montréal function region in `vercel.json` needs Pro). Production deploys from `main`; every PR gets a preview.
2. Set the variables above separately for **Production** and **Preview**. Preview must point at a non-production core-api, never production data.
3. Turn on **Deployment Protection** for previews.
4. Add the production domain to core-api's `CORS_ALLOWED_ORIGINS` and to the attachment bucket's CORS (`PUT`, `GET`); see core-api PRI-16. Preview URLs change on every deploy, so the non-production core-api must allow them some other way (for example a fixed preview domain).

In GitHub, make the CI jobs **Check**, **API contract**, and **E2E** required status checks on `main`, so a failing PR can't merge.
