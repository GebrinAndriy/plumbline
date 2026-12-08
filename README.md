# Plumbline

Instant price quotes for small service businesses: blinds, cleaning, handymen, painters.

A business gets a public page where customers enter sizes or hours and see the exact price straight
away. The request arrives on the owner's dashboard and in Telegram with that price already on it, so
the callback starts with "I see you want three blackout blinds" instead of "how big is the window?".

**Live:** [plumbline.top](https://plumbline.top) · try the [demo page](https://plumbline.top/b/demo),
or sign up for a dashboard of your own.

![The customer's page: sizes in, price out](docs/screenshots/calculator.png)

| Owner's dashboard | One request |
| --- | --- |
| ![Requests with status counts and filters](docs/screenshots/dashboard.png) | ![A request with notes, follow-up day and the quoted price](docs/screenshots/lead.png) |
| **Services and prices** | **On a phone** |
| ![Services with a fabric choice and paid options](docs/screenshots/services.png) | <img src="docs/screenshots/calculator-phone.png" alt="The customer's page on a phone" width="260"> |

## What it does

- **Customer page** at `/b/<slug>`: pick a service, enter the size, see the price with the arithmetic
  under it (`210 × 160 cm = 3.36 m² × €50 = €168`). Several items in one request.
- **Pricing** per m², per metre, per hour or per item, with a minimum order, choices like fabric
  (one pick per group, with photos) and paid options like installation.
- **Requests** go `new → contacted → quoted → won / lost`, with notes, a follow-up day, search,
  and a "Due today" list. Telegram gets each new request and a morning list of calls.
- **Business page settings**: logo, brand colour, contacts, questions for the customer, page address
  (old addresses keep redirecting).
- **Accounts** with email confirmation, password reset and account deletion. GDPR basics: requests can
  be deleted, are kept for 24 months, and `/privacy` describes what the code actually does.

## Stack

Next.js 16 (App Router, Server Actions, Cache Components), TypeScript, PostgreSQL on Neon with Drizzle,
Zod, Tailwind CSS, Vercel (with Blob for images), Resend for email, Cloudflare Turnstile, Vitest with
PGlite, Playwright, GitHub Actions.

## Running it locally

You need Node.js 22 and a Postgres database (a free [Neon](https://neon.tech) project is enough).

```bash
npm install
cp .env.example .env.local   # set DATABASE_URL; everything else is optional locally
npm run db:migrate
npm run db:seed              # optional: the demo business at /b/demo
npm run dev
```

Then open http://localhost:3000/sign-up. Without `RESEND_API_KEY` the confirmation link is printed in
the server log.

| Command | |
| --- | --- |
| `npm test` | Unit and repository tests, no database or secrets needed |
| `npm run test:e2e` | The main flow in a real browser; needs `npm run build` first |
| `npm run lint`, `npm run typecheck`, `npm run build` | What CI runs on every pull request |
| `npm run db:generate` | A new migration from `src/db/schema.ts` |
| `npm run telegram:webhook` | Registers the production Telegram webhook |

## How the code is laid out

```
src/domain/  business rules in plain TypeScript: pricing, leads, auth, rate limits
src/db/      Drizzle schema and the repositories behind the domain's interfaces
src/lib/     server glue: sessions, email, Telegram, rate limiter, formatting
src/app/     routes, Server Actions and components; all input is checked with Zod here
drizzle/     SQL migrations
e2e/         one Playwright test of the whole flow
```

`src/domain` never imports Next.js, the database or `fetch`. It declares what it needs
(`LeadRepository`, `PasswordHasher`, ...) and gets it passed in, so the same code runs on Postgres in
production and on small fakes in unit tests.

## Decisions worth knowing

The full notes, with the trade-offs, are in [docs/engineering-decisions.md](docs/engineering-decisions.md).
The ones that shaped the most code:

**Money is integer cents.** No floats anywhere near a price, and typed amounts like `1,200.50` are
parsed straight into cents.

**Pricing rules are strategies stored as `jsonb`.** Each kind (area, length, hours, items) implements one
interface, and every `switch` ends in `assertNever`. Adding "per metre" was a new strategy and no
migration; the compiler pointed at every place that had to learn it.

**The server prices every request again.** The page shows a preview, but the saved quote is calculated
from the stored service, so an edited request body cannot pick its own price. Each request keeps a
snapshot of the quote, so later price changes never rewrite old requests.

**Status changes are compare-and-set.** Allowed transitions live in one table, and the update says
`where status = <the one I saw>`, so two open tabs cannot both move a request.

**Sessions live in the database, not in JWTs.** The cookie holds a random token and the table only its
hash, so signing out or changing the password ends sessions at once. Sign-up, email change and password
reset all use the same pattern: a one-time hashed token, consumed with `DELETE … RETURNING`, behind a
button rather than on page load (mail scanners open links), and the same answer whether or not the
email has an account.

**Rate limits are counters in Postgres.** Serverless instances share no memory, and the app already has
a database. A browser you have signed in from gets its own sign-in counter, so a stranger guessing your
password cannot lock you out of it. On the request form a Cloudflare Turnstile check stops bots, and a
business gets at most 20 Telegram messages an hour however many requests come in.

**Cache Components, with the status decided first.** Pages are prerendered shells that stream data in.
Because the shell goes out with a 200 before the page knows the business exists, `src/proxy.ts` looks
the address up first to answer 404 or redirect an old address.

**Repository tests run real Postgres in WASM.** PGlite runs every migration once per test file and
each test gets a clone, so constraints and upserts are tested without Docker. One Playwright test then
walks sign-up → service → customer request → dashboard against the production build.

## What I'd do next

- Export a business's requests as CSV (GDPR data portability).
- Drop the legacy single-item columns on `leads` now that every request stores its items as a list.
- A `pg_trgm` index for search once a business has tens of thousands of requests.
