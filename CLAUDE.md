# core-web-app

Frontend for the **[P0] Client Intake Portal**. Prospective clients fill in the public "Get a Case Review" form. Firm users sign in to triage submissions, review conflict matches, authorize matters, generate an AI-assisted draft Ontario Statement of Claim (Form 14A), certify it, and download it. A lawyer authorizes and certifies every step. The AI never signs or files.

All data and rules live in **core-api** (Kotlin/Micronaut). This app is a browser client of its REST API, and it holds no business rules of its own beyond showing which actions are available.

- Design (source of truth): [P0] Low Level Design Overview — https://linear.app/prince-minhas/document/p0-low-level-design-overview-bad9d0acf55d
- Requirements + prototype (`IntakePortalAndClaimDrafter.jsx`): https://linear.app/prince-minhas/document/client-intake-portal-requirements-bf9511462ee6
- Work items: Linear project "[P0] Client Intake Portal", milestone **M2 (frontend)**, issues PRI-33 to PRI-51
- Backend: https://github.com/Client-Intake-AI/core-api. Its `CLAUDE.md` describes every endpoint's behaviour in detail; read the relevant section before building against an endpoint.

**Status (2026-12-21):** PRI-33 put the Next.js scaffold in place: routes with placeholder pages, tooling, CI, and generated API types. PRI-35 added the API client, error mapping, TanStack Query, and MSW mocks of every endpoint (`src/api/`). PRI-34 added the shadcn component set, status badges and labels, the error banner, the DRAFT label, the toaster, and the firm shell's user menu (see UI components). PRI-36 added Firebase sign-in, the portal's session check, and the current user (see Auth). PRI-58 made the browser mocks start once under Strict Mode. PRI-37 added the case-review page's disclaimer gate and the confirmation screen. PRI-38 added question set v2 (`src/question-sets/`) and the multi-step intake form. PRI-40 added the CAPTCHA widget and the submit flow with its error handling (see Public intake). PRI-41 added attachment uploads in the form's attachment areas (see Public intake). PRI-42 added the submission queue with filters and the re-run conflict check (see Firm portal). PRI-44 added question set v1, the submission detail page, and action gating (see Firm portal). PRI-45 added the triage actions: assign, accept, decline (see Firm portal). PRI-39 added the conflict list page: search, filters, add, edit, soft delete (see Conflict list). PRI-46 added the conflict review panel on the submission detail page: match details, per-match resolution, re-run, and the reopened and decline notices (see Firm portal). PRI-43 added the conflict list import: template download, preview, row errors, commit (see Conflict list). PRI-47 added the lawyer authorization form on the submission detail page (see Firm portal). PRI-48 added draft generation and the draft review page (see Drafting). PRI-49 added certification and the DOCX download (see Drafting). PRI-50 added the accessibility and responsive pass of the public pages (see Accessibility). PRI-51 added the Playwright end-to-end suite against a stateful fake core-api (see End-to-end tests). PRI-60 added Google sign-in on the firm sign-in page (see Auth). PRI-64 added firm sign-up, the pending-approval page, its routing from sign-in and the portal, and "Finish signing up" (see Auth). PRI-65 added the lawyers' Pending sign-ups page: approve with a role, or reject (see Firm portal). PRI-67 made the questionnaire this app's: one file (`pi.ts`) with a core-field guard, the wording sent with each intake (`questions`) and shown in the portal, and Product's editing guide (see Editing the questionnaire). PRI-70 left the core fields' key and type as the only contract (Product decides which are asked and required) and added the "No other party named" notice to the conflict review (see Public intake, Firm portal).

## Stack

TypeScript (strict) · React · Next.js (App Router) · Tailwind CSS 4 · shadcn/ui (`base-maia` style, Base UI) · hugeicons · Figtree · TanStack Query · React Hook Form + Zod · openapi-typescript + openapi-fetch · Firebase Authentication JS SDK · Vitest + Testing Library · MSW · Playwright · npm. Hosted on Vercel.

Add a library only when none of these covers the need, and say why in the PR. Install a library when a ticket first uses it: knip fails on unused dependencies.

Versions: Node 24 (`.nvmrc`) with npm 11 (npm 10.9 crashes resolving Vitest's peers). TypeScript stays on 5.9 because openapi-typescript's peer range stops at 5.x. ESLint resolves to 9 through `eslint-config-next`'s plugins. Vitest runs without `@vitejs/plugin-react` (its built-in transform handles TSX) and resolves `@/` with a plain alias in `vitest.config.mts`.

## Commands

- Dev server: `npm run dev` (first time: `cp .env.example .env.local`)
- Everything CI runs: `npm run check` (tsc, ESLint, Prettier check, Vitest, knip). One at a time: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run knip`
- Production build: `npm run build` (needs the env variables; `next.config.ts` validates them through `src/lib/env.ts`)
- E2E: `npm run e2e` (first time: `npx playwright install chromium`). It builds the app and serves it on port 3100 with the environment in `tests/e2e/support/e2e-env.ts`; a server already on 3100 is reused locally, so stop any other one first. One file: `npx playwright test tests/e2e/gating.spec.ts`. Traces of failures: `npx playwright show-trace test-results/<test>/trace.zip`
- Format: `npm run format`
- Regenerate API types from `openapi/core-api.yml`: `npm run api:generate`
- Copy core-api's spec from its `main` and regenerate: `npm run api:sync`

Local backend: run core-api with its `docker compose` setup (`CAPTCHA_PROVIDER=test`, matched by `NEXT_PUBLIC_CAPTCHA_PROVIDER=test` here; Firebase Auth emulator) and point `NEXT_PUBLIC_API_BASE_URL` at it, and `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL` at its emulator (`http://localhost:9099`); sign in with a user made by core-api's `provisionUser`. core-api's `.env.example` still allows the old Vite origin (`http://localhost:5173`): set `CORS_ALLOWED_ORIGINS=http://localhost:3000` there for `next dev`.

CI (`.github/workflows/ci.yml`) has three jobs: **Check** (the `npm run check` steps), **API contract** (the drift checks below), and **E2E** (`npm run e2e`; uploads the report and traces when it fails). All three must be required status checks on `main` for CI to block a merge (GitHub branch protection).

## Working on a Linear ticket

1. Read the ticket (e.g. PRI-38) in full. Its **Acceptance criteria** define done.
2. Check the tickets it is blocked by are merged. If not, stop and say so.
3. Stay inside the ticket's scope. Aim for roughly ≤1,000 changed lines including tests. If it is clearly going over, propose a split.
4. Every acceptance criterion needs a test. Name tests after the behaviour they check.
5. Use the Linear branch name (e.g. `prince4161/pri-38-...`). The PR description lists each acceptance criterion with how it is met.
6. If the ticket and core-api disagree, core-api `main` wins: check its code or spec, and flag the difference in the PR. If the ticket depends on an open decision (below), don't pick silently.

## Editing the questionnaire

Product (not technical) changes the public form's questions through Claude Code, often and in small steps. When someone asks to change a question, its wording or hint, a section, the order, or what shows when, follow this section. Explain things in plain words, without code terms, and show them what changed.

- **Edit `src/question-sets/pi.ts` only.** Touch the intake form components (`src/features/intake/`) only for a purely visual change they ask for, never to hard-code a question.
- **Free to change, no developer needed:**
  - the wording and hint of any question (core fields included), section titles, and the matter type labels
  - sections: add, remove, rename, reorder, and move questions between them (core fields included)
  - the order of questions
  - show/hide rules (`showWhen`), as long as a question still comes after the answer that opens it (core fields included)
  - adding or removing questions, and the choices of questions that aren't core fields
  - **the core fields** (`opposingParties`, `othersInvolved`, `otherDriverInsurer`, `occurredOn`, `narrative`, `outcomeSought`, PRI-70): reword, move, make optional or required, set a stricter limit, or remove from the form. core-api requires none of them (PRI-69). Tell them, in plain words, what it means: without the "other party" questions (or when the client skips them), only the client's own name is checked for conflicts, so lawyers see a notice and may need to check by hand; a fact the form doesn't ask shows up as a gap to fill in the draft
  - attachment areas: which question they sit under, when they show, and their wording, with the existing categories only (`police_report`, `medical`, `income`, `photos`)
- **Keys.** Keep a question's `key` when only its wording changes. Give it a new key (letters and digits, starting with a letter, unique within the matter type) when its meaning changes, so the firm never reads old answers under a new question. Never reuse a removed question's key for a different question, and never give a core field's key to another question.
- **The core-field contract is key and answer type.** `core-fields.test.ts` checks every core field the questionnaire asks: its own question (not in a group), the type in `core-fields.ts`, and limits no looser than core-api's. Keys are matched exactly, so it can't tell a renamed core question from a removed one: refusing a rename is up to you.
- **Refuse, and tell them to ask a developer** (say why: these feed the conflict check and the draft, or need a core-api change):
  - renaming a core field's key or changing its answer type (a text answer to a list of names, a choice, or a group, or the other way round), or allowing longer answers or more names than core-api does
  - editing `core-fields.ts` or any test to make a check pass
  - a new attachment category, a new matter type, or a new kind of question (a type `question-set.ts` doesn't have)
  - anything outside `pi.ts` and the intake form components
- **Before finishing:** run `npm run check`. If it fails, explain why in plain words and fix the change, never the test. Then commit on a new branch, open a PR that describes the change in plain words, and give them the PR's Vercel preview link (a few minutes after the PR opens) to try the form. A developer reviews and merges it; a change to `core-fields.ts` needs a developer's approval (`.github/CODEOWNERS`).
- Their plain-language guide is `docs/editing-the-questionnaire.md`: keep it in step with this section.
- **Until PRI-68.** The questionnaire has no versions while Product shapes it; every submission stores the wording it was asked with. Once Product finalizes it (PRI-68), every change will need a version bump: follow that ticket's rules then.

## Rules that must always hold

Breaking one is a bug even if the ticket's tests pass.

1. **No client data leaves the browser except to core-api and the signed storage URL.** No analytics, session replay, or error-reporting tool may capture form values, answers, names, drafts, or file names. Never `console.log` them. Log IDs only.
2. **Next.js server code never handles client data.** No route handlers, server actions, or server-side fetches that read or proxy intake answers, drafts, or attachments. Firm pages fetch in the browser (client components). This is the data-residency rule: Vercel functions run in `yul1` (Montréal), but client data must still go straight from the browser to core-api.
3. **Secrets never reach the repo or the browser.** Only `NEXT_PUBLIC_*` variables exist, and none is a secret: API base URL, API mocking switch, CAPTCHA provider and site key, Auth emulator URL. The Firebase web config (public identifiers) is a constant in `src/lib/firebase-config.ts`; with the emulator the app uses its demo project instead. The LLM key, CAPTCHA secret, and storage keys live only in core-api.
4. **API types come only from `src/api/generated/`.** Never hand-write a request or response type, and never edit generated files.
5. **core-api is the source of truth for permissions.** The UI hides or disables actions it knows will fail, but it always handles the 401/403/409/422 that comes back anyway: show the reason and refetch.
6. **No AI-generated text on public pages.** Drafts and analysis appear only in the firm portal.
7. **Lawyer-only actions** (resolve, authorize, certify, re-run conflict check) are hidden or disabled for `staff`. The LSO number sent is always the signed-in lawyer's own, read-only, from `GET /auth/me`.
8. **No email or SMS** in P0, and no contact-detail verification.
9. **Counsel-owned text lives in `src/content/`** (disclaimer, authorization statement, certification attestations), one place each, so counsel can edit it without touching components.

## Structure

```
src/
  app/              routes only: thin pages that compose features
    (public)/       /, /case-review
    firm/login/
    firm/(portal)/  signed-in layout: submissions/, submissions/[id]/, submissions/[id]/drafts/[draftId]/, conflicts/, team/pending/
  features/
    intake/         the public form: steps, validation, uploads, submit
    submissions/    queue, detail, triage, action gating
    conflicts/      conflict list, import (match review is on the submission page, in submissions/)
    team/           pending sign-ups: list, approve, reject (its queries are shared, in auth/pending-users.ts, for the nav badge)
    drafting/       the draft page: review (every gated action, authorize, generate, certify, download, is in submissions/ under its gating; the draft page's route composes certify and download in)
  api/
    generated/      openapi-typescript output (never edited)
    client.ts       the one openapi-fetch client (`api`), `unwrap`, `setIdTokenSource`
    errors.ts       `ApiError`, code → message mapping (`errorMessage`)
    query-client.ts TanStack Query defaults: retries, 401 hook, refetch after a stale mutation
    api-provider.tsx  QueryClientProvider, 401 → sign-in redirect, browser mocks (root layout)
    mocks/          MSW: handlers for every endpoint, synthetic fixtures, Vitest server, browser worker
  auth/             sign-in (`auth-client.ts`: Firebase, or a stand-in when mocking), login form, session gate, current user
  components/
    ui/             shadcn components (vendored: generated by the shadcn CLI)
    layout/         public and firm shells, user menu
    status/         status badges, match risk badge, DRAFT label, human labels (statuses, decline reasons)
    feedback/       error banner
    form/           form pieces shared by features: `Field` (label, hint, inline error), `FilterSelect` (list filters)
  content/          counsel-owned text
  question-sets/    the questionnaire (config only: `pi.ts`, its types `question-set.ts`, the core fields `core-fields.ts`)
  lib/              env.ts, login-redirect.ts (`LOGIN_PATH`, `next` handling), and small shared helpers
openapi/core-api.yml   vendored copy of core-api's spec
tests/e2e/             Playwright specs; support/ holds the fake core-api, the `test` fixture, and intake helpers
```

- **Imports flow one way: `app` → `features` → shared** (`api`, `auth`, `components`, `content`, `question-sets`, `lib`). Features never import each other; shared code never imports a feature. `eslint-plugin-boundaries` enforces it. When two features need the same code, move it down to shared.
- Pages in `app/` stay thin: read params, render a feature component. Logic goes in `features/`.
- One component per file, kebab-case file names, named exports (default exports only where Next.js requires them: `page.tsx`, `layout.tsx`). No barrel `index.ts` files.
- Tests sit next to the code they test (`gating.ts` + `gating.test.ts`).
- knip fails CI on unused files, exports, and dependencies: delete code you stop using. `knip.config.ts` treats `src/components/ui/*.tsx` as entry files, so shadcn's unused exports (and not-yet-used components) aren't reported; everything else is. Its `ignoreIssues` entry for the generated file's unused types (`webhooks`, `$defs`) stays.
- ESLint also fails on: default exports outside Next.js special files (`page.tsx`, `layout.tsx`, …), `route.ts` files and `'use server'` (rule 2), an import of any feature but `intake` from `app/(public)/` (rule 6), and `console` calls (rule 1; a log of IDs needs a reviewed `eslint-disable-next-line` comment). `eslint.config.test.ts` proves each rule fires; add a case there when you add a rule.
- Empty folders hold a `.gitkeep`; delete it when the folder gets its first file.
- Page props: type `params` as `{ params: Promise<{ id: string }> }`, not Next's generated `PageProps`, so `tsc` runs without `next typegen`.
- Every env variable is read once in `src/lib/env.ts` and validated with Zod. Write each as `process.env.NEXT_PUBLIC_…` in full (Next.js only inlines literal references). A new variable goes in `env.ts`, `.env.example`, the `env` block of `vitest.config.mts`, and Vercel's Production and Preview settings.

## UI components

- Add shadcn components with `npx shadcn add <name>`, then `npm run format` (the CLI writes double quotes and spaces). Answer **no** if it asks to overwrite `button.tsx`. Only edit a generated component when the app needs it (`sonner.tsx` is fixed to the light theme because the app has no theme provider; `next-themes` is not installed).
- Installed: alert, alert-dialog (confirm dialogs), badge, button, checkbox, dialog, dropdown-menu, empty (empty states), input (also `type="date"` and `type="file"`: native, so keyboard accessible), label, radio-group, select, skeleton (loading), sonner (toasts: `toast()` from `sonner`; `<Toaster />` is in the root layout), table, textarea.
- A link that looks like a button is `<Link className={buttonVariants()}>`, not `<Button render={<Link />}>`: Base UI's Button gives it `role="button"`, so screen readers don't announce a link.
- Every interactive element needs a visible keyboard focus state: `outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50` (shadcn's components have it already). `src/components/ui/keyboard.test.tsx` checks Tab order, focus rings, and keyboard operation; `@testing-library/user-event` drives keyboard tests.
- Statuses: `<StatusBadge kind="submission" | "conflict" | "scan" | "draft" value={…} />`, `<RecheckNeededBadge />` when `recheckNeeded` is true, `<MatchRiskBadge risk={…} />` (exact and possible differ in label, icon, fill, and border). Labels and tones live in `status/status-labels.ts`, keyed by the generated enum types, so a new core-api value fails tsc until it gets a label. Decline reasons: `declineReasonLabels`. Matter types: `matterTypeLabels`. Conflict list columns: `relationshipLabels`, `entityTypeLabels`, `matterStatusLabels`. Attachment areas: `attachmentCategoryLabels`. Match resolutions: `resolutionLabels`. Import row outcomes: `importOutcomeLabels`. The `infected` scan status reads "Blocked" (malware or a file that isn't what it claims; core-api deleted it). Never show a database literal to the user.
- Colour never carries meaning alone: every badge has a text label. Tones use the -100 background / -900 text pairs for AA contrast.
- Errors from a query or mutation: `<ErrorBanner error={error} />` (the mapped message, plus the request ID as a reference). Pass `message` to show a better reason than the mapped one (e.g. `triageErrorMessage`, a 422's field message).
- Wrap an uncertified draft in `<DraftLabel>` (sticky "DRAFT · Not certified by a lawyer" label and a watermark behind the text). Drop it once the draft is certified.
- `FirmShell` takes `user` (`GET /auth/me`) and `onSignOut`; the user menu shows once both are passed (`SessionGate` passes them).

## API conventions

- Call core-api only through `src/api/client.ts`. It sets the base URL and attaches `Authorization: Bearer <Firebase ID token>` to every call outside `/public/**` (`src/auth/auth-client.ts` registers its `getIdToken` with `setIdTokenSource`).
  - Wrap each call in `unwrap`: `queryFn: () => unwrap(api.GET('/submissions/{id}', { params: { path: { id } } }))`. It returns the typed body, or throws an `ApiError` (`status`, `code`, `fields`, `requestId`, `retryAfterSeconds`; `status` 0 and code `NETWORK_ERROR` when no response came). Show `errorMessage(error)`, and `error.requestId` as a reference the user can quote.
  - CAPTCHA: `POST /public/intake` and `POST /public/attachments` take the token as a typed header parameter: `params: { header: { 'X-Captcha-Token': token } }`.
  - Binary responses: pass `parseAs: 'blob'`; the result is a `Blob`.
- TanStack Query (`query-client.ts`) retries a query only after a network failure or a 5xx, never a 4xx. Any 401 calls the provider's redirect. A mutation that fails with 403, 409, or `PRECONDITION_FAILED` refetches every active query (rule 5); after a success, the mutation invalidates what it changed itself.
- **Contract:** `openapi/core-api.yml` is a copy of core-api's committed spec (PRI-57). CI regenerates the types and fails on a diff, and fails when the copy differs from core-api `main`. Fix with `npm run api:sync`, then fix whatever no longer compiles. PRI-57 has landed, so enum fields (`status`, `conflictStatus`, `scanStatus`, …) are string-literal unions in the generated types: use those types (`components['schemas']['…']['status']`) and let tsc catch typos, never a hand-written union.
- JSON fields are camelCase. Enum values are core-api's database literals (`conflict_review`, `review_needed`, `no-conflict`, `pi_slip_and_fall`). Never invent a frontend spelling.
- **Absent, not null.** core-api omits null fields (`lsoNumber` for staff, `nextCursor` on the last page, `resolution` on an unresolved match). Lists that always exist come back as `[]`.
- **Errors** are `{ error: { code, message, fields? } }`; `fields` is `[{ field, message }]`, and messages never echo what the user typed. `src/api/errors.ts` maps codes to messages:
  - 401 `UNAUTHENTICATED` → sign-in, then back to the page
  - 403 `FORBIDDEN` → another firm's resource or the wrong role: "You don't have permission to do this"
  - 404 `NOT_FOUND`
  - 409 `INVALID_STATE`, `MATTER_DECLINED` → show the reason, refetch the submission. 409 `DUPLICATE_ENTRY` (conflict list). 409 `PREVIEW_USED`, `PREVIEW_EXPIRED`, `LIST_CHANGED` (import)
  - 413 `REQUEST_ENTITY_TOO_LARGE` (import file)
  - 422 `VALIDATION_FAILED`, `PRECONDITION_FAILED` → per-field errors; `INVALID_FILE` (import); `CAPTCHA_REQUIRED`, `CAPTCHA_INVALID` → reset the widget
  - 429 `RATE_LIMITED` → retry message from `Retry-After` (seconds)
  - 502 `IDENTITY_UPDATE_FAILED` (approve or reject a sign-up) → the dialog's own "try again" message; retrying is safe
  - 503 `CAPTCHA_UNAVAILABLE` → nothing was saved, try again
  - 400 `BAD_REQUEST`, 500 `INTERNAL_SERVER_ERROR` → generic message with the `X-Request-Id`
  - Framework errors use the HTTP status name as `code`; map unknown codes by status.
- Field paths follow the request shape: `answers.vehicles[0].driver`, `attachmentIds[2]`, `aliases[1]`. Map them to the input that produced them.
- **Lists** are keyset-paginated: send `limit` (1–100, default 25) and `cursor`, read `{ items, nextCursor }`. No page numbers or totals: use "Load more" or infinite queries. Order is fixed by core-api.
- **Async work** returns 202 with an ID (`{ jobId }`, `{ draftId, version }`). Poll the resource with TanStack Query's `refetchInterval` until it settles; drafts can take minutes (retries with backoff), so never cut off at a fixed timeout.
- **Downloads** (`GET /drafts/:id/download`, `GET /conflicts/template`) need the bearer token: fetch, then save the blob. CORS exposes only `X-Request-Id` and `Retry-After`, so name files yourself: `statement-of-claim-<submissionId>-v<version>.docx` and `conflict-list-template.xlsx`.
- Attachment files go straight between the browser and the bucket through signed URLs: `PUT` with exactly the returned `uploadHeaders`; open a firm-side file with a fresh `GET /submissions/:id/attachments/:attachmentId/url` on each click (5-minute URLs, never cached or logged).
- After a mutation, invalidate the queries it affects (the submission, the queue, the conflict list). Don't patch the cache by hand.

## Endpoints by feature

Checked against core-api `main` on 2026-12-11.

| Feature     | Endpoints                                                                                                                                                                                                                                                                                                                                                               |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| auth        | `GET /auth/me` → `{ id, name, email, role, firm { id, name }, lsoNumber? }` (403 `ACCOUNT_PENDING` until approved); `POST /auth/register { name }` → 201/200 `{ status: "pending" }`                                                                                                                                                                                    |
| intake      | `POST /public/attachments` (CAPTCHA) → signed `PUT`; `POST /public/intake` (CAPTCHA) → 201 `{ reference }`                                                                                                                                                                                                                                                              |
| submissions | `GET /submissions` (`status`, `conflictStatus`, `assignedTo`, `matterType`); `GET /submissions/:id`; `POST …/assign { userId }`, `…/accept`, `…/decline { reasonCode }`; `GET …/attachments/:attachmentId/url`; `GET /users` (assignee picker)                                                                                                                          |
| conflicts   | `GET /conflicts` (`q`, `relationship`, `matterStatus`, `includeDeleted`); `POST /conflicts`; `PATCH`/`DELETE /conflicts/:id`; `GET /conflicts/template`; `POST /conflicts/import?mode=preview\|commit` (multipart `file`, `previewToken`); `POST /submissions/:id/conflicts/check` (lawyer); `POST /submissions/:id/conflicts/:matchId/resolve { resolution }` (lawyer) |
| team        | `GET /users/pending` (lawyer) → `{ items: [{ id, name, email, registeredAt }], nextCursor? }`, oldest first; `POST /users/:id/approve { role, lsoNumber? }` (lawyer); `POST /users/:id/reject` (lawyer)                                                                                                                                                                 |
| drafting    | `POST /submissions/:id/authorize { lawyerName, lsoNumber }` (lawyer); `POST /submissions/:id/draft { placeOfTrial?, simplified }` → 202; `GET /submissions/:id/drafts`; `GET /drafts/:id`; `POST /drafts/:id/certify { factsVerified, lawConfirmed, lawyerName, lsoNumber }` (lawyer); `GET /drafts/:id/download`                                                       |

## Auth

- Firm users sign in with email and password through the Firebase JS SDK. core-api has no login endpoint. Accounts are created by an admin (core-api's `provisionUser`), with a temporary password, or by the user at `/firm/sign-up` (below); password change and reset are out of P0.
- **Sign-up (PRI-64).** `/firm/sign-up` (`SignUpForm`, `src/auth/sign-up-form.tsx`) signs out on open, like the sign-in page. Email: full name (1–200 after trimming, `registrationNameSchema`), email, password (≥8), confirm password, checked by Zod on each field before anything is sent; `authClient.signUp` (`createUserWithEmailAndPassword`), then `registerAccount` (`POST /auth/register`), then `/firm/pending`. If registration fails after Firebase made the account, a retry only registers (and signing in later offers "Finish signing up"). Google: `signInWithGoogle()` gives the profile's `displayName`, shown in `FinishSignUpForm` to confirm or edit before registering. Errors never repeat what was typed: `auth/email-already-in-use` (`EMAIL_IN_USE`, with a link to sign in), `auth/weak-password`, a closed popup shows nothing, 409/429/422/403 as for "Finish signing up". `ApiProvider` treats `/firm/sign-up` like the sign-in page: it clears the cache there, and a 401 there doesn't redirect. The two pages link to each other.
- **Google sign-in (PRI-60).** "Sign in with Google" (below the email form) calls `authClient.signInWithGoogle()` (`signInWithPopup` with a `GoogleAuthProvider`), then the same steps as email sign-in (`signInWith` in `LoginForm`: `GET /auth/me`, a 401 signs out and shows `ACCOUNT_NOT_ALLOWED`, then `next`); one `pending` disables both buttons. It **never creates a firm user**: core-api decides who is one, so a Google account gets in only once an admin has provisioned its email (`provisionUser` links an existing Google account, PRI-59). `signInErrorMessage` gives null (show nothing) for a closed or replaced popup (`auth/popup-closed-by-user`, `auth/cancelled-popup-request`), and its own message for `auth/popup-blocked` and `auth/account-exists-with-different-credential`.
- **Prerequisite:** the popup only works on a domain listed in Firebase's authorized domains (`intake-ai-6f7cf` → Authentication → Settings → Authorized domains). Add every domain the app runs on (`core-web-app-psi.vercel.app`, any custom domain); localhost is there by default.
- **Pending accounts (PRI-62, PRI-64).** A self-registered account (`POST /auth/register { name }`, with the new Firebase account's token; idempotent while pending) has no access until a lawyer approves it: until then `GET /auth/me`, and every other firm endpoint, answers 403 `ACCOUNT_PENDING`. `LoginForm` (email or Google) and `SessionGate` send it to `/firm/pending` (`PENDING_PATH`), still signed in; `SessionGate` never renders the page, so no client-data query runs. The pending page (`PendingApproval`, `src/app/firm/pending/`) is **outside the `(portal)` group**: no `SessionGate` or `FirmShell`, no portal navigation, and its only call is `GET /auth/me`. It goes to the queue on a 200, to sign-in with no session (and on a 401, through `ApiProvider`); Sign out goes to `LOGIN_PATH` like the user menu. "Check again" calls `authClient.refreshIdToken()` (`getIdToken(true)`) **before** `GET /auth/me`: approval marks the Firebase email verified, which the current token doesn't say until it's refreshed.
- **Finish signing up.** `GET /auth/me` answers 401 for an unknown, rejected, or disabled account alike, so after sign-in a 401 shows `FinishSignUpForm` (a name field) instead of an error: it registers the account (`registerAccount`, `registration.ts`) and opens the pending page. That recovers an account whose sign-up stopped after Firebase created it. core-api's 403 to registration (rejected or disabled) shows `ACCOUNT_NOT_ALLOWED` and signs out; 409 `ALREADY_REGISTERED` opens the queue if `GET /auth/me` now answers 200, else shows its message; a 422 on `name` goes on the field. "Use another account" signs out.
- Use `authClient` (`src/auth/auth-client.ts`), never `firebase/auth` directly. It is Firebase (`firebase-auth-client.ts`: started on first use, in the browser; the Auth emulator when `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL` is set) or, when `NEXT_PUBLIC_API_MOCKING=on`, a stand-in (`mock-auth-client.ts`) that accepts any email and password (and any Google sign-in) and whose token only the mocks accept. Its `getIdToken` waits for the SDK to read the stored session, and gives null when the token can't be refreshed (core-api then answers 401).
- The portal layout renders `SessionGate` (`src/auth/session-gate.tsx`), in the browser, not middleware, because the token lives in the Firebase SDK. It renders the page only once a session exists and `GET /auth/me` has answered; with no session (or when it ends, e.g. sign-out in another tab) it hides the page and goes to `/firm/login?next=<path>`.
- The current user is the `currentUserQuery` (`GET /auth/me`) in the query cache. Inside the portal read it with `useCurrentUser()`: `role` drives lawyer-only actions (gating, PRI-44), `name` and `lsoNumber` (absent for staff) prefill authorization and certification, read-only.
- A 401 can come at any time (revoked token, disabled user, unverified email), and right after a Firebase sign-in when the account has no core-api user. `ApiProvider` sends any 401 to `/firm/login?next=<path>`; the login form offers "Finish signing up" when `GET /auth/me` answers 401 straight after sign-in, instead of looping.
- **Every session ends on the sign-in page.** Opening it signs out of Firebase (`LoginForm`) and clears every cached query (`ApiProvider`, `queryClient.clear()` when the path is `/firm/login`), so no client data stays in memory after a 401 or a sign-out. Sign-out from the user menu just goes there. Never clear the cache in the 401 handler itself: queries still on screen refetch at once, get another 401, and loop.
- After sign-in, `safeReturnPath(next)` returns only to a `/firm/…` page (never another site or the sign-in page); anything else goes to the queue.
- Tests: replace the auth client with the stand-in, `vi.mock('@/auth/auth-client', async () => ({ authClient: (await import('@/auth/mock-auth-client')).createMockAuthClient() }))`, call `authClient.signIn(…)` to start signed in, and clear `sessionStorage` before each test.

## Public intake

- **The questionnaire is this app's (PRI-67).** One definition, `src/question-sets/pi.ts` (`piQuestionSets`, `matterTypeChoices`); there are no versions (PRI-68 brings one back once Product finalizes it). core-api (PRI-66) fixes only the **core fields** it reads for the conflict check and drafting, listed with their type and maximum limits in `core-fields.ts` (a copy of core-api's `intake/CoreFields.kt`), and accepts any other answer within generic limits. No answer is required (PRI-69): whether a core field is asked, required, or hidden is Product's. `core-fields.test.ts` fails only when `pi.ts` asks a core field inside a group, with the wrong type, or with limits looser than core-api's (PRI-70); `pi.test.ts` checks core-api's generic limits (key format, unique keys, label lengths, counts) and that each conditional question follows its trigger. Send only the chosen matter type's answers and only questions that are showing. Drop answers (and files) of questions that get hidden.
- **The wording is sent with the answers.** `toIntakeRequest` sends `questions` (`toQuestions`, `answers.ts`): every question showing, answered or not, in order, as `{ key, label, section, kind, choices?, fields? }` (generated `IntakeQuestion`); `section` is the section's title, a `textList` its list label, a `group` its fields' labels. Each `choiceSet` item goes as its own `choice`, labelled "<heading> <item>" (core-api's `choiceSet` is one multi-select answer). core-api stores it with the submission and refuses an answer whose key it doesn't list. A 422 on `questions…` can't be fixed by the client: `questionsErrorMessage` (`server-errors.ts`) says so instead of pointing at fields. The wording is client data: never log it.
- **Question config (PRI-38).** A question set is `sections` of `questions` (`question-set.ts`): `text` (`short` for one line; `minLength`, `maxLength`), `choice`, `choiceSet` (several choice keys under one heading), `textList` (one input per label, sent as one list; its `label` heads the list where the firm sees it as one answer), `group` (repeating, e.g. `vehicles`). Labels, hints, sections, `showWhen` rules (`equals`, or `mentionsNone` words for the traffic-light question), and `attachments` areas live there too: adding or rewording a question means editing `pi.ts` only (`questionnaire-edit.test.tsx` proves it with an edited copy). The form never hard-codes a question key.
- **Form (`features/intake/`).** `IntakeForm` (React Hook Form) holds `IntakeFormValues` (`form-values.ts`), with answers kept per matter type (`answers.pi_motor_vehicle.narrative`); build field names with `fieldName(...)`. Steps (`steps.ts`): contact → matter type → the type's sections → review. Each step is validated on its own by a Zod schema built from config (`form-schema.ts`), with core-api's limits; hidden questions are never validated. `visibility.ts` decides what shows; `SectionStep` clears a question's answer when it is hidden. `toAnswers` (`answers.ts`) builds the sent `answers` from shown questions only, trimmed, without blanks. `server-errors.ts` maps core-api paths (`answers.vehicles[0].driver`) to fields, and `IntakeForm` takes the client to the first step with one.
- Omit unanswered optional questions. Blank names in `opposingParties` are refused: drop them.
- CAPTCHA tokens are single use: a fresh one for each upload and for the intake.
- **CAPTCHA (PRI-40).** `CaptchaWidget` (`features/intake/captcha-widget.tsx`) renders the provider in `NEXT_PUBLIC_CAPTCHA_PROVIDER`, which must match core-api's `CAPTCHA_PROVIDER`: `turnstile`, `hcaptcha`, `recaptcha` (v2; `ProviderCaptcha` loads the provider's script on first show and uses the explicit-render API the three share), or `test` (`TestCaptcha`, a checkbox that gives core-api's test token `test-captcha-pass`: local development, the mocks, and Vitest, which runs with `test`). It reports tokens through `onToken`, and `undefined` when one expires or the widget unmounts. To reset it, remount it with a new `key` (no imperative handle). The provider is still open: choosing one is config, not code. No npm package is used for the widgets. The intake mock answers 422 `CAPTCHA_REQUIRED` without an `X-Captcha-Token` header, like core-api, then applies core-api's intake checks (`intakeFieldErrors`, `mocks/intake-checks.ts`, shared with the e2e fake): `questions` present, core fields listed with their kind, an answered core field with its type and within its limits (none required), every answered key listed.
- Uploads: PDF, JPEG, PNG; ≤20 MB; ≤10 files across all attachment areas; `category` is the area (`police_report`, `medical`, `income`, `photos`). The intake must follow within 24 hours of an upload.
- **Uploads (PRI-41).** `AttachmentArea` (shown per config, e.g. police report on "yes") is the one upload control: drag and drop or "Choose files", per-file progress, Retry, Remove. Files live in `useAttachments` (`use-attachments.ts`), held by `IntakeForm` and shared through `AttachmentsContext`, so they survive step changes and the 10-file count spans every area; like answers, they are kept per matter type and only the chosen type's are counted and sent. `attachment-rules.ts` checks type, size, name length, and the count before anything is sent (HEIC refused). Each file waits (`verifying`) until the area's CAPTCHA gives it its own token; the widget is then remounted for the next file. `uploadFile` (`upload-file.ts`) calls `POST /public/attachments`, then `PUT`s the file with XMLHttpRequest (for progress) to `uploadUrl` with the returned headers minus `Content-Length` (the browser sets it, and refuses scripts that try). A retry always starts a new upload (new token, new `attachmentId`), so an expired URL needs nothing special. `IntakeForm` removes the files of an area that is hidden again (`shownAttachmentCategories`), refuses to submit while a file isn't uploaded, sends the uploaded IDs as `attachmentIds` (`toIntakeRequest(values, ids)`), and turns a 422 on `attachmentIds[i]` into a failed i-th file, then goes to its area's step (`stepIndexOfArea`).
- The mock signed URLs point at `STORAGE_URL` (`mocks/handlers.ts`), whose handlers answer the CORS preflight and the `PUT` (jsdom, like browsers, preflights the cross-origin upload).
- The confirmation screen is the client's only receipt (no email). It repeats the disclaimer and shows no AI output.
- **Disclaimer (PRI-37):** wording in `src/content/disclaimer.ts`; `DisclaimerNotice` renders it. `CaseReview` (`features/intake/case-review.tsx`) shows `DisclaimerStep` first and renders `IntakeForm` only after the checkbox is ticked, so the form never needs its own acknowledgement field.
- `IntakeForm` builds the `POST /public/intake` body with `toIntakeRequest(values)` (`features/intake/intake-request.ts`; it always sets `disclaimerAcknowledged: true`) and hands it, with the CAPTCHA token, to its `onSubmit`, which throws on failure. The review step shows the CAPTCHA; Submit without a token shows an inline message and sends nothing. While sending, the button says "Submitting…" and is disabled (no double submits). After any failure the form keeps every answer, shows `<ErrorBanner>` (429 → "try again in N minutes" from `Retry-After`, 503 `CAPTCHA_UNAVAILABLE` → nothing was saved, `CAPTCHA_*`, network), remounts the CAPTCHA (its token may have been used), and for 422 `VALIDATION_FAILED` goes to the first field with an error. `CaseReview`'s `onSubmit` sends the request with `X-Captcha-Token` and swaps the flow to `<IntakeConfirmation />` on 201. The confirmation takes no props and doesn't show `reference` (open decision below); don't pass it core-api data.
- Don't tell the client they needn't attach documents (the prototype's wording): uploads exist (PRI-41).

## Firm portal

- **Queue (PRI-42).** `SubmissionQueue` (`features/submissions/submission-queue.tsx`) lists `GET /submissions` through `submissionsQuery(filters)` (`submissions-query.ts`, an infinite query: "Load more" follows `nextCursor`). Filters are core-api literals in component state (`QueueFilters`, one `FilterSelect` each; its first option clears the filter); the assignee options come from `GET /users?limit=100`. The client's name links to the detail page and stretches over the row (`after:absolute after:inset-0`), so anything else clickable in a row needs `relative z-10`.
- Every submissions query key starts with `submissionsKey` (`['submissions']`): a mutation that changes a submission invalidates it. While any loaded row's `conflictStatus` is `pending`, the queue refetches every `PENDING_POLL_MS` and stops once none is.
- Re-run conflict check (`RecheckButton`): lawyers only (the column is absent for staff), any status, disabled while the check is `pending`. It invalidates the queue, so the row shows core-api's `pending` (and `recheckNeeded` false) rather than a hand-patched cache; errors show as a toast.
- The `GET /submissions` mock applies the four filters to the fixtures, which include a `failed` check and a `recheckNeeded` row. The `GET /submissions/:id` mock answers `collisionSubmission` (in `conflict_review`, a group answer, an uncategorized file, an unresolved match) and `noOtherPartiesSubmission` (in `conflict_review`, clear, `conflictCheckNoOtherParties`) for their IDs, and the slip-and-fall `submission` (`drafted`, one file per scan status) for any other.

- **Detail (PRI-44).** `SubmissionDetail` (`features/submissions/submission-detail.tsx`) reads `GET /submissions/:id` through `submissionQuery(id)` (key under `submissionsKey`; it polls every `PENDING_POLL_MS` while the conflict check or a malware scan is pending). It shows the status stepper, a read-only notice with the decline reason when `declined`, the `ActionPanel` (authorize, generate draft, certify, download), client details, answers, attachments, conflict matches (see Conflict review), and drafts. `ActionPanel` takes the submission; Authorize (PRI-47), Generate draft (PRI-48), and Certify (PRI-49, the newest draft) open their forms, Download (PRI-49) saves the certified draft. The detail also polls while its newest draft is `queued` or `running`, and `DraftsSection` links each version to its draft page.
- **Answers** are labelled by `answerSections(questions, answers)` (`answer-rows.ts`) with the submission's stored `questions`, the wording the client saw, never the local questionnaire: in stored order, grouped by `section` in the order sections first appear (none: "Other questions"); a choice shows its stored choice label (the raw value if it has none), a group entry "<label> (n): <field label>". Unanswered (absent) keys are skipped, and answer keys the snapshot doesn't list are shown under "Other answers" with the key as label, never hidden.
- **Attachments** are grouped by `category` (no category, from before PRI-54: "Other"), with filename, size, and scan badge. "Open" is enabled only for `clean` (core-api answers 409 otherwise); each click fetches a new `GET …/attachments/:attachmentId/url` (a mutation with `gcTime: 0`, so the URL isn't kept) and hands it to `openUrl` (`open-url.ts`, mocked in tests). An error shows as a toast; a 409 refetches the submission.
- **Action gating** lives in `features/submissions/gating.ts` (`gateActions(submission, user)`; the page reads it through `useActionGating`), a pure function of the submission, its drafts (`drafts` in the detail, newest first), and the current user. It checks in core-api's guard order: role → status (matrix below) → newest completed draft (certify) → any current `decline` resolution → preconditions (authorize: check completed and every current match resolved; draft: an authorization; download: a certified draft). Each disabled action carries a reason, shown under its button by `GatedButton` and tied to it with `aria-describedby` (a disabled button can't be hovered or focused, so no tooltip). `showsGatedActions(status)` hides them all in `new`, `triage`, and `declined`. One unit test per matrix row (`gating.test.ts`).
- **Triage (PRI-45).** Any firm user. `triageActions(status)` (`triage.ts`, mirrors core-api's `transition`) decides what shows: assign in `new`/`triage`, accept in `new` (disabled: "assign first") and `triage`, decline in `new`/`triage`/`conflict_review`; nothing later. `TriagePanel` shows them on the detail page; the queue's "Assigned to" cell is an `AssignSelect` while assign is allowed (`relative z-10` above the row link). `AssignSelect` assigns as soon as a user is picked; its options are `usersQuery` (`users-query.ts`, `GET /users?limit=100`, the firm's active users, shared with the queue filter). `DeclineDialog` (alert dialog) requires a reason code (radio group of `declineReasonLabels`, no free text) and sends nothing until one is chosen. Each call invalidates `submissionsKey`, so the badge, stepper, and queue show core-api's new status. Errors go through `triageErrorMessage`: a 422's field message (`userId`, `reasonCode`), else `errorMessage` (a 409 shows core-api's reason); assign and accept toast it, decline shows it in the dialog.
- **Conflict review (PRI-46).** `ConflictMatchesSection` (`features/submissions/`, since it lives on the detail page and uses its gating and `DeclineDialog`) shows the check's status with a sentence per `conflictStatus`, a re-run `RecheckButton` for lawyers (hidden for staff; any status, disabled while `pending`), and each match: the entry (`record`: relationship, file number, matter status, responsible lawyer), what it matched on (`matchedOn`), its risk (exact matches also get a red left border), and its resolution with who (`resolvedBy` looked up in `usersQuery`; left out when not an active user) and when. `ResolveDialog` resolves a current match (`POST …/conflicts/:matchId/resolve`) through the `resolve` gate: a radio group of `resolutionLabels`, "Change resolution" once resolved; `decline` needs a second confirmation saying it can't be undone. After a current `decline` a notice says nothing more can be authorized or drafted and, while decline is a triage action, offers `DeclineDialog` with `defaultReason="conflict_of_interest"`. A "Back in conflict review" notice shows when the status is `conflict_review` and an `authorization` exists. A "No other party named" notice shows when `conflictCheckNoOtherParties` is true and the check isn't `pending` (PRI-69/70: the client named no opposing party, other person involved, or insurer, so only the client's name was checked); it blocks nothing. Errors show in the dialog; a 409 refetches (query-client).
- **Authorize (PRI-47).** `AuthorizeDialog` (`features/submissions/authorize-dialog.tsx`, opened by the `authorize` gate's button) shows the counsel-owned statement (`src/content/authorization.ts`) and the signed-in lawyer's name and LSO number from `useCurrentUser()`, both read-only (core-api compares the LSO number with the profile and stores the profile's name), and sends exactly those to `POST /submissions/:id/authorize`. No checkbox: confirming the dialog is the authorization. Success invalidates `submissionsKey`, so the status shows `authorized` and Generate draft unlocks. A 422 `PRECONDITION_FAILED` lists each failed precondition from `fields` (`authorizePreconditionProblems`, `authorize-errors.ts`: `conflictStatus`, `conflictMatches`, `lawyerName`, `lsoNumber`; core-api's message for any other field); a 403, 409, or 422 refetches (query-client). Certify (PRI-49) takes the LSO number the same way; its name is prefilled but editable (see Drafting).
- **Generate draft (PRI-48).** `GenerateDraftDialog` (`features/submissions/generate-draft-dialog.tsx`, opened by the `generateDraft` gate's button; any firm user) asks Rule 76 as a Yes/No radio group with neither preselected, and sends nothing (inline "Choose yes or no.") until one is picked; place of trial is optional (≤100, trimmed, omitted when blank). `POST /submissions/:id/draft` → 202 `{ draftId }`: it invalidates `submissionsKey` and `router.push`es to the draft page (core-api returns the draft already queued or running, if any). Errors show in the dialog via `triageErrorMessage`. Tests that render `SubmissionDetail` must mock `next/navigation` (`vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))`).
- **Pending sign-ups (PRI-65).** `/firm/team/pending` renders `PendingSignUps` (`features/team/pending-sign-ups.tsx`). Lawyers only, by role alone (core-api checks no LSO number of the approving lawyer): `FirmShell` adds the "Pending sign-ups" nav link only when `user.role` is `lawyer`, and the page shows staff an "Only lawyers can approve sign-ups" notice without calling the endpoint. The queries are shared, in `src/auth/pending-users.ts`, so the shell's badge can use them: `pendingUsersQuery` (infinite, `GET /users/pending`, oldest first, "Load more") and `pendingSignUpCountQuery` (one page of 10; `PendingSignUpsCount` shows the count, "10+" when there's a `nextCursor`, nothing at zero). Both sit under `usersKey` (`['users']`), as does the assignee options' `usersQuery`: approve and reject invalidate `usersKey`, so the person leaves the list and an approved one can be assigned at once. The list holds the open dialog (not the row), so it stays open with its message when a refetch removes the row.
  - `ApproveDialog` (React Hook Form + `approveFormSchema`, `approve-form.ts`): a Lawyer/Staff radio group with neither preselected; the LSO number (the **new** user's, trimmed) shows and is required only for Lawyer, and is sent only then. A 422 puts `role`/`lsoNumber` on their fields; 502 `IDENTITY_UPDATE_FAILED` says "Couldn't update the account. Try again." and stays open; a 409 shows core-api's reason and a 403 "no permission", and both refetch every active query (query-client), `GET /auth/me` included. Success toasts "<Role> access approved" (no name).
  - `RejectDialog` (alert dialog) says the person won't be able to sign in and that it can't be undone from the portal. Its 502 means the user is already rejected but the sign-in account isn't disabled yet: it says "Couldn't finish rejecting. Try again." and doesn't refetch, so the row is still there to retry.
- Superseded conflict matches (`supersededAt` set) are history: shown greyed ("No longer found"), never resolvable.
- `recheckNeeded` comes from core-api; don't compute it.
- The DRAFT label: `GET /drafts/:id` already puts it at the top of `body` until certification. Show a persistent label around the draft too, and never add one inside the text.
- `simplified` (Rule 76) has no default: the user must choose before a draft can be generated.

### Status-to-action matrix (LLD §9.2)

| Action         | conflict_review | authorized | drafted          | certified | declined |
| -------------- | --------------- | ---------- | ---------------- | --------- | -------- |
| Resolve match  | ✅              | ❌         | ❌               | ❌        | ❌       |
| Authorize      | ✅              | ❌         | ❌               | ❌        | ❌       |
| Generate draft | ❌              | ✅         | ✅ (new version) | ❌        | ❌       |
| Certify        | ❌              | ❌         | ✅               | ❌        | ❌       |
| Download       | ❌              | ❌         | ❌               | ✅        | ❌       |

`new` and `triage` allow none of these. Triage: assign in `new`/`triage`; accept in `triage` only (assign first); decline in `new`, `triage`, `conflict_review`.

## Drafting

- **Draft page (PRI-48).** `/firm/submissions/[id]/drafts/[draftId]` renders `DraftDetail` (`features/drafting/draft-detail.tsx`). `draftQuery(id)` (`draft-queries.ts`, `GET /drafts/:id`) refetches every `DRAFT_POLL_MS` while the draft `isGenerating` (`queued`/`running`), with **no cut-off** (retries with backoff take minutes); the state is core-api's, so leaving and coming back just picks it up. Drafting query keys start with `['submissions', 'drafts']`, under `submissionsKey`, so a generate or certify that invalidates the submissions refetches the drafts too.
- Generating: a `role="status"` notice saying the user can leave. Failed: `draftFailureMessage(errorCode)` (`draft-failure.ts`, one message per core-api code, a generic one otherwise) and a "Generate again" link to the submission page, where the gated Generate draft button is (a failure never changes the submission). Completed: facts to obtain (`factsToObtain`), the body (`DraftBody`: every bracketed placeholder in a `<mark>`; core-api guarantees each fact to obtain is one), and the analysis (`DraftAnalysis`: summary, relief, material facts, causes of action with each element `supported`/`gap` and its note, limitation assessment), all inside `<DraftLabel>` until `certifiedAt` is set; no control hides it. Details: place of trial, Rule 76, model, provider, prompt and template versions.
- `DraftVersions` lists `GET /submissions/:id/drafts` (infinite, "Load more", polls while a version is generating), each linking to its page, the open one `aria-current="page"`.
- **Certify and download (PRI-49).** Both are gated actions, so they live in `features/submissions/` with the gating. The draft page's route passes `<DraftActions submissionId draftId />` (it reads `submissionQuery` and `useActionGating(submission, draftId)`) to `DraftDetail`'s `actions` slot, which shows it above the draft; `ActionPanel` uses the same `CertifyDialog` (for `drafts[0]`) and `DownloadDraftButton` (for the version with `certifiedAt`). `gateActions(submission, user, draftId?)`: with a `draftId`, certify also needs that version to be the newest (core-api's `latestCompletedDraftOnly`, checked with the status) and download needs it to be the certified one (`draftCertified`, a precondition).
- `CertifyDialog` shows the two attestations from `src/content/certification.ts` (counsel-owned), sent as `factsVerified` and `lawConfirmed`; the name prefilled from `useCurrentUser()` and editable (required; core-api only checks it is present and shows the profile's); the LSO number read-only. "Certify draft" stays disabled until both are ticked and the name isn't blank. Success invalidates `submissionsKey` (status `certified`, the draft refetched without the DRAFT label) and toasts who certified and when (from the response's `certification`: `GET` responses carry only `certifiedAt`). A 422 `PRECONDITION_FAILED` lists each failed field (`certifyPreconditionProblems`, `certify-errors.ts`).
- `DownloadDraftButton` fetches `GET /drafts/:id/download` as a blob (any firm user; core-api audits each download) and saves it with `saveBlob` as `draftFilename(submissionId, version)` (`statement-of-claim-<submissionId>-v<version>.docx`, never a client name). Errors toast; a 409 also refetches (query-client), so the gate catches up. `GatedButton`'s `busy` disables an enabled action while its request runs.
- The mock draft's body holds its fact to obtain as `[FACT TO OBTAIN: …]` plus two other placeholders.

## Conflict list

- **List (PRI-39).** `ConflictList` (`features/conflicts/conflict-list.tsx`) lists `GET /conflicts` through `conflictsQuery(filters)` (`conflicts-query.ts`, an infinite query with "Load more"; keys start with `conflictsKey`). `ConflictFilters`: a search form (`q`, sent on Enter or Search, ≤200 characters), `relationship` and `matterStatus` (`FilterSelect`), and "Show deleted entries" (`includeDeleted=true`). Deleted entries (`deletedAt` set) show a "Deleted" badge and no actions: core-api refuses edits to them (409 `INVALID_STATE`); they can be added again.
- **Who edits.** `canEditConflictList(role)` (`conflict-list-editors.ts`) mirrors core-api's `CONFLICT_LIST_EDITOR_ROLES` (every role today, an open decision): narrow it there and the Add, Edit, and Delete actions hide.
- **Form.** `ConflictRecordDialog` adds (`POST`) or edits (`PATCH`) with React Hook Form and `conflictFormSchema` (`conflict-form.ts`): core-api's limits from `ConflictRecordInput.kt`, required name and relationship, real YYYY-MM-DD dates (`<Input type="date">`), date closed not before date opened. `toConflictRequest(values, original?)` trims and drops blanks on POST, and on PATCH sends only changed fields, `null` for a cleared one; an edit that changes nothing sends nothing. Aliases are tags (`AliasesField`: Enter adds; text left in the box is added on blur so it isn't lost before Save). A 422 puts each field error on its field (`serverFieldErrors`: `aliases[i]` → the aliases; e.g. a name of only legal suffixes). `saveErrorMessage` gives `DUPLICATE_ENTRY` and `INVALID_STATE` their own wording.
- **Delete.** `DeleteConflictDialog` (alert dialog) says it is a soft delete (kept for audit, no longer matched, can be re-added).
- After any add, edit, or delete, `invalidateAfterChange` refetches the list and every submissions query (they now show "re-check needed"), and the page shows a notice that checks don't re-run on their own.
- **Import (PRI-43).** "Import from file" (editors only, `canEditConflictList`: core-api gates import with the same roles) opens `ImportConflictsDialog`. It keeps the chosen `File` in state: Preview sends it (`importConflicts(file)`, `mode=preview`), Import sends the same `File` again with the preview's token (`importConflicts(file, previewToken)`, `mode=commit`); only a preview of the file chosen now (`preview.variables === file`) can be committed, and choosing another file drops it. `importFileProblem` refuses anything but .xlsx/.csv and files over 5 MiB before sending. The preview shows `ImportSummary` and `ImportRowsTable` (adds, updates with their changed columns via `changedColumns`, errors as "column: message" by spreadsheet row; unchanged rows only counted). `needsNewPreview` (409 `PREVIEW_USED`/`PREVIEW_EXPIRED`/`LIST_CHANGED`, or 422 on `file`) drops the preview so the user previews the kept file again; `commitErrorMessage` words those and the 403. A 422 `INVALID_FILE` shows core-api's message and its `fields` (missing columns). After a commit, the result shows the counts and, only when something was added or updated, the "re-check needed" note (and only then `invalidateAfterChange`). `TemplateDownloadButton` fetches `GET /conflicts/template` as a blob and saves it as `conflict-list-template.xlsx` with `saveBlob` (`src/lib/save-blob.ts`; reuse it for the draft download).
- `openapi-fetch` sends multipart bodies through `bodySerializer` returning a `FormData` (the spec types a binary part as `string`, hence one cast in `importConflicts`). In Vitest, Node's fetch can't serialize jsdom's `File` into the body (the part arrives empty), so tests read the parts from a `FormData.prototype.append` spy (`import-conflicts-dialog.test.tsx`), not from the request.
- The `GET /conflicts` mock applies `q` (name or alias, case-insensitive), the two filters, and `includeDeleted` to the fixtures, which include one deleted entry.

## Testing

- Unit tests (Vitest + Testing Library) next to the code, for every rule: gating, question-set visibility, error mapping, field-path mapping.
- API mocks (MSW, `src/api/mocks/`) are typed from the generated types, so a contract change breaks the mocks at compile time. `handlers.ts` has one stateless handler per endpoint, answering with `fixtures.ts`; `handlers.test.ts` fails when an endpoint in `openapi/core-api.yml` has none. Add a handler when core-api adds an endpoint.
  - Vitest starts the mock server for every test (`vitest.setup.ts`); a request with no handler fails the test. Override a handler for one test with `server.use(http.get(...))`; it is reset after each test.
  - `NEXT_PUBLIC_API_MOCKING=on` runs the same handlers in the browser (`public/mockServiceWorker.js`), so `npm run dev` works without core-api. Never on in Production or Preview.
  - MSW is v3: the unhandled-request option is `onUnhandledFrame`. `msw/browser` has no server build, so the worker loads through `next/dynamic` with `ssr: false` (`mocks/mock-gate.tsx`); don't import it from code that renders on the server. The worker starts once per page load: MSW refuses a second `worker.start()`, and Strict Mode runs effects twice in development, so `MockGate` keeps the start promise at module level and reuses it. After upgrading msw, run `npx msw init public` to refresh the worker file.
- Playwright (`tests/e2e/`) runs the intake-to-download flow and the gate, role, and error cases on every PR (see End-to-end tests). Running it against staging before a release isn't built yet: the specs rely on the fake core-api.
- Test data is synthetic. Never paste real client data into fixtures, screenshots, or bug reports.
- Accessibility: public pages meet WCAG 2.0 AA (AODA). `src/app/(public)/accessibility.test.tsx` runs axe (`axeViolations()`, `src/lib/axe.ts`) on every public route and every intake state (see Accessibility).

## End-to-end tests (PRI-51)

- **What runs.** `npm run e2e` builds the app (`next build`, then `next start` on port 3100) with API mocking **off**, so the browser runs the real API client and the real Firebase SDK. core-api, its Firebase Auth emulator, and the storage bucket are fake hosts (`tests/e2e/support/e2e-env.ts`) that `FakeCoreApi` (`support/fake-core-api.ts`) answers through Playwright routes, with CORS like the real ones. Chromium only.
- **Why not the MSW mocks.** They are stateless (a fixture per endpoint), and a flow needs what each call changed: `FakeCoreApi` keeps submissions, matches, drafts, and the conflict list in memory, one instance per test (no shared state, so tests run in parallel). It follows core-api's `CLAUDE.md`: the triage transitions, the gated actions' role → status → decline guards, the conflict check (the client's and other parties' names and aliases against live entries; `conflictCheckNoOtherParties` when no other party is named; a new match after authorization reopens conflict review; any list change sets `recheckNeeded`), and the CAPTCHA (only `test-captcha-pass`). It's typed from `src/api/generated/` and reuses `src/api/mocks/fixtures.ts`.
- **Writing a spec.** Import `test`, `expect`, `signIn`, and `openSubmission` from `support/test.ts` (the `api` fixture is installed for every test, even ones that don't name it). Set up state with `api.seed(status, overrides?)`, accounts with `api.addAccount(email)` (Firebase only, no core-api user) and `api.addPendingUser(email, name)` (registered, waiting, listed by `GET /users/pending`; `api.approveUser(email)` makes it an active staff user without the UI; a rejected one's password sign-in fails as a disabled Firebase account) (a consistent submission in any status: its opposing party matches the list's first entry unless `answers` says otherwise; its `questions` are `toQuestions` of today's `pi.ts`); make a call fail with `api.failNext('POST /public/intake', 429, 'RATE_LIMITED', { headers })` and a draft with `api.failNextDraft('TIMEOUT')`; read what was sent with `api.bodies('POST /submissions/:id/draft')` or `api.calls`. Sign in through the page: `signIn(page, staff)` (any password). Google sign-in: the fake serves a stand-in for Google's `gapi` script (the SDK loads it from `apis.google.com` to reach the auth handler) and the emulator's handler page, which opens as the popup with one button per `googleAccounts` email (`provisioned`, the lawyer's; `unknown`, no core-api profile); choosing one posts the SDK's auth event back and `accounts:signInWithIdp` signs that account in. Walk the public form with `support/intake.ts`.
- **When the app calls a new endpoint**, add its route to `FakeCoreApi`: a request no route answers fails the test (`api.unhandled`).
- **Timing.** A re-run check is `pending` for one read, and a draft is `running` for one read of `GET /drafts/:id`; the UI polls every 5 seconds, so `expect`'s timeout is 10 seconds. Don't add sleeps: wait on what the page shows.
- **Selectors.** By role and accessible name, as a user finds things; counsel-owned text from `src/content/` and draft failure messages from `draftFailureMessage`, never copied. Next.js renders an empty `role="alert"` route announcer, so match an alert by its text: `page.getByRole('alert').filter({ hasText })`.
- Playwright's fixture callback names its second argument `provide`, not `use`: the React hooks lint rule takes `use(...)` for React's `use`.
- Coverage: the happy path per matter type, one test per §9.2 matrix row plus `new`/`triage`, a staff test per lawyer-only action (resolve, authorize, certify, re-run), triage, conflict review (decline resolution, re-check needed, reopened after authorization, import, no other party named), a failed draft, intake errors, the conditional questions, the stored wording on the submission page, the sign-in redirect, and pending sign-ups (approve as staff or lawyer, reject, a 502 retry, staff gating). A new flow or gate gets a spec here as well as its unit tests.

## Accessibility (PRI-50)

Public pages meet WCAG 2.0 AA (Ontario's AODA). The firm portal follows the same patterns.

- **axe in CI.** `src/app/(public)/accessibility.test.tsx` renders each public route in `PublicShell` and checks every state (disclaimer and its error, each step with inline errors, an attachment area with a refused and an uploaded file, the review step with its CAPTCHA, a failed submit, the confirmation) with `expect(await axeViolations()).toEqual([])`. It runs in `npm test`. A new public page or form state gets a check there. jsdom can't compute colour contrast, so that rule is off in Vitest: keep text on the theme tokens (`muted-foreground` on white is 4.7:1, `destructive` 4.8:1) and the -100/-900 badge pairs, and check new colours in a browser (axe in Chrome DevTools): the Playwright suite doesn't run axe.
- **Focus.** A new step focuses its heading (`tabIndex={-1}`). Next with missing answers focuses the first invalid field (react-hook-form's `shouldFocus`; `ChoiceField` hands react-hook-form a ref that focuses the chosen radio, else the first). A 422 from core-api goes to the first step with an error and focuses the first `aria-invalid` field on it (`focus: 'firstError'` in `IntakeForm`); `<ErrorBanner>` (`role="alert"`) announces it. A field's error is in its `aria-describedby` (`fieldAria`), so it is read with the label.
- **Questions that appear and disappear.** A conditional question (and an attachment area) always comes after the answer that opens it, so focus stays on that answer. `SectionStep` announces each change in a polite `role="status"` region ("Now showing: …", "No longer showing: …", from `shownItemLabels` and `visibilityAnnouncement` in `visibility.ts`). Never put a conditional question before its trigger in config.
- **Alerts and lists.** Never put `role="alert"` (or `status`) on a `<ul>`: it stops being a list. Wrap the list in a `<div role="alert">`.
- **Small screens.** Usable at 360px with no horizontal scroll. Text that can hold long unbroken strings (file names, emails, answers) uses `wrap-anywhere`; a file's name in its row is `truncate`d, with the full name as the row's `aria-label`.
- **Keyboard.** `case-review.test.tsx` finishes an intake with Tab, Space, arrows, and Enter only, CAPTCHA included (the `test` provider). Turnstile, hCaptcha, and reCAPTCHA v2 each have a keyboard and screen-reader mode; check the chosen one's when PRI-22 decides it.
- **iPhone photos.** The file input accepts only `application/pdf,image/jpeg,image/png`, so iOS Safari converts a photo from "Photo Library" or "Take Photo" to JPEG. Only a HEIC file picked from Files (or another browser) arrives as HEIC (type `image/heic`/`heif`, or blank with a `.heic` name): `fileProblem` tells the client to attach it from Photo Library or Take Photo instead. Don't add `capture`: it would hide the photo library and files.

## Deployment

- Vercel: production from `main`, a preview per PR (Deployment Protection on). Function region `yul1`, set in `vercel.json` (needs the Pro plan). The project, its env variables, and Deployment Protection are set in the Vercel dashboard: see the README.
- Previews point at a non-production core-api, never production data. core-api's `CORS_ALLOWED_ORIGINS` and the storage bucket's CORS must allow the site's origin (PRI-16).

## Open decisions (don't settle silently)

Flag these in the PR if a ticket runs into them:

- CAPTCHA provider: Turnstile, hCaptcha, or reCAPTCHA v2 (no v3) — PRI-22, PRI-40. All four of core-api's values work here through `NEXT_PUBLIC_CAPTCHA_PROVIDER`; deciding means setting it (and the site key) on Vercel, and checking whether the provider's script needs a privacy-policy mention
- HEIC uploads — PRI-23, PRI-41, PRI-50 (refused with an iPhone-specific message; Safari's photo library and camera send JPEG)
- Who can edit and import the conflict list (core-api allows all roles today) — PRI-19, PRI-24
- Rule 76 simplified-procedure default (none: the user chooses) — PRI-29, PRI-48
- Whether decline is allowed after authorization (not today) — PRI-18
- Decline reason codes (provisional) — PRI-18
- Disclaimer wording and whether to record its version — PRI-37
- Authorization statement wording (prototype text, pending counsel) — PRI-47
- Attestation wording (prototype text, pending counsel) — PRI-49
- PDF output in addition to DOCX — PRI-31
- Whether to show the submission reference to the client (not shown today) — PRI-37

External blockers (build against mocks until resolved): CAPTCHA keys, Canadian object storage, counsel approval of the PI templates (production returns `TEMPLATE_NOT_APPROVED` until then).

## Ticket map (M2 frontend)

| Area          | Tickets                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| Foundation    | PRI-33 scaffold · PRI-34 components and layouts · PRI-35 API client · PRI-36 login                           |
| Public intake | PRI-37 page and disclaimer · PRI-38 form · PRI-41 uploads · PRI-40 submit and CAPTCHA · PRI-50 accessibility |
| Firm portal   | PRI-42 queue · PRI-44 detail and gating · PRI-45 triage                                                      |
| Conflicts     | PRI-39 list · PRI-43 import · PRI-46 match review                                                            |
| Drafting      | PRI-47 authorize · PRI-48 generate and review · PRI-49 certify and download                                  |
| Cross-cutting | PRI-51 end-to-end tests                                                                                      |

## Behavioural guidelines

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

### 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:

- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

### 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.
