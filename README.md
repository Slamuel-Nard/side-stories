# Side Stories

Side Stories is a public archive for physical artifacts that travel from one
person to another. Each artifact carries a quest; each keeper can immediately
publish a chapter about where it went and what happened.

## Stack

- Next.js 16 App Router and React 19
- Tailwind CSS 4
- Supabase Postgres and Row Level Security
- Zod validation
- Vitest unit tests and Playwright browser smoke tests

## Local setup

Requirements:

- Node.js 20.9 or newer
- A Supabase project

Install dependencies and create local environment settings:

```bash
npm install
cp .env.example .env.local
```

Fill every required value in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: public anonymous key used for read-only
  queries.
- `NEXT_PUBLIC_SITE_URL`: canonical deployed URL, or
  `http://localhost:3000` locally.
- `SUPABASE_SERVICE_ROLE_KEY`: private server-only key used by the guarded
  chapter action.
- `SUBMISSION_HASH_SECRET`: at least 32 random characters used to HMAC client
  IP addresses for rate limiting and to encrypt private SMS alert phone
  numbers.

Optional chapter photo moderation:

- `OPENAI_API_KEY`: enables OpenAI moderation checks for uploaded chapter
  photos before they are attached to the public archive.

Optional text-message alerts use Twilio-compatible credentials:

- `TWILIO_ACCOUNT_SID`: Twilio Account SID.
- `TWILIO_AUTH_TOKEN`: Twilio Auth Token.
- `TWILIO_MESSAGING_FROM`: Twilio phone number in E.164 format or a Messaging
  Service SID.

Never expose the service-role key or hash secret through a `NEXT_PUBLIC_`
variable.

## Database migration

Apply the files in
[`supabase/migrations`](supabase/migrations)
through the Supabase SQL editor or your normal Supabase CLI migration workflow.

Apply the remaining migrations in filename order as well. In particular,
[`supabase/migrations/202607160001_add_chapter_photos.sql`](supabase/migrations/202607160001_add_chapter_photos.sql)
adds optional photos to standard and alpha chapters and creates the public,
read-only `chapter-photos` storage bucket. Uploads remain restricted to the
server-side chapter action.

The migration is idempotent and:

- preserves existing artifact and story rows;
- seeds or updates the seven canonical artifacts;
- adds artifact ordering and relic titles;
- enables public read-only RLS policies;
- removes anonymous mutation privileges;
- creates a private rate-limit table;
- installs the service-role-only `submit_story` function.

After schema changes, refresh the committed TypeScript definitions:

```bash
npx supabase gen types typescript --project-id YOUR_PROJECT_ID \
  > lib/supabase/database.types.ts
```

Review generated changes before committing; the application deliberately
selects only public fields.

### Serialized cards

`supabase/migrations/202612010001_add_serialized_visitor_yuhosha.sql` adds
Visitor `F-0002` / `F-0003` and Yūhosha `R-0002` / `R-0003`. Apply it to
the production Supabase project before programming the NFC cards. It copies
the original cards' metadata only, leaves existing rows untouched on reruns,
and never copies or changes chapters. No schema/type regeneration is needed.

Program each NFC with `https://www.discoversidestories.com/artifact/<ID>`
(uppercase ID). The existing dynamic routes provide the card page,
`/log/<ID>` chapter form, and `/archive/<ID>` read-only history. Chapters,
keeper codes, echoes, and subscriptions remain scoped to the full card ID.
The four cards also appear in the main catalog; the three-card alpha catalog
is unchanged. The artwork is shared with each original design, while the page
shows the individual serial number.

`supabase/migrations/20261201235108_add_more_serialized_cards.sql` adds
Yūhosha `R-0004`, Visitor `F-0004`, and Intergalactic Guide `A-0002`,
`A-0003`, and `A-0004` using the same isolated-history setup. NFC links use
the same `/artifact/<ID>` format above.

`supabase/migrations/20261201235451_seed_serialized_card_origin_stories.sql`
copies only The Merchant of Mischief's `Origin Story` from each original
`A-0001`, `F-0001`, and `R-0001` to serials 0002–0004 of the same family.
It preserves the text, attribution, and original date, skips cards that already
have an origin, and never copies keeper credentials, echoes, or subscriptions.

`supabase/migrations/20261201235809_complete_fifteen_cards_per_design.sql`
completes serials `0001`–`0015` for all seven prefixes (`M`, `A`, `R`, `F`,
`H`, `S`, `D`): 105 individual cards. It adds only missing cards and origins,
preserves existing chapters and card metadata, and leaves alpha data unchanged.
Each new card starts with its design's Merchant origin; future chapters belong
only to that full serial ID. Rerunning the migration does not duplicate origins.

For example, program Visitor number 15 with
`https://www.discoversidestories.com/artifact/F-0015`.
Test each NFC and confirm its displayed serial before permanently locking it.

## Development and checks

```bash
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
```

Run the complete non-browser verification suite with:

```bash
npm run check
```

Browser smoke tests require a configured Supabase environment:

```bash
npm run test:e2e
```

The valid-submission browser test is skipped by default because it creates a
real public story. Set `E2E_ALLOW_WRITES=true` and `E2E_ARTIFACT_ID` only
against a project where that mutation is acceptable.

## Security model

- Browser-visible Supabase credentials can only read `artifacts` and
  `stories`.
- Chapter writes execute in a Server Action using the service-role client.
- Every submission is validated server-side and checked against a real
  artifact.
- Optional chapter photos are restricted to JPEG, PNG, or WebP files no larger
  than 5 MB. The browser cannot write directly to chapter storage.
- A hidden honeypot rejects basic bots.
- Raw IP addresses are never stored. The server creates an HMAC fingerprint,
  and the database accepts at most three successful submissions per
  fingerprint in a rolling 15-minute window.
- Rate limiting and insertion occur in one database transaction, so failed
  inserts do not consume quota and concurrent submissions cannot bypass it.
- React renders story content as escaped plain text; no submitted HTML is
  interpreted.
- Instagram usernames are optional and, when supplied, are intentionally
  published with the chapter.

Inappropriate chapters are removed through the Supabase dashboard. This
version does not include accounts, CAPTCHA, reporting, or an in-app moderation
interface.

## Deployment

Deploy to any Next.js-compatible Node host. Configure all required environment
variables listed above, add the optional Twilio variables if text alerts should
send, apply the migrations before sending traffic, and run `npm run check` in
CI.

The production build has no font-download dependency. CI is defined in
`.github/workflows/ci.yml` and verifies linting, TypeScript, unit tests, and the
production build on every pull request and push to `main`.
