# Lugari Digital Infrastructure

Lugari.ke is an independent community platform for Lugari constituency in Kakamega County, Kenya. Its public directories bring together sourced development records, ward information, schools, opportunities and local services. Its demonstration workspaces connect resident reports with institutional case management and platform moderation.

## Run locally

Use Node.js 22.13 or newer for the local SQLite API.

```sh
npm ci
npm run dev
```

Open the local URL printed by the development server. To preview the exported pages with the local API, run

```sh
npm run build
npm run preview
```

The preview serves `out/` on `http://127.0.0.1:4180/`.

## Community

Open [/community/](http://127.0.0.1:4180/community/) in the production preview. The feed, six public ward groups and announcements use a shared board. Open another browser profile to see what a visitor can read. Refresh the feed for new posts.

1. Select **New post**. Enter a public name, choose a ward and accept the rules. Save the private code shown once. This code gives access to the account on another device. There is no phone verification or recovery service in this release.
2. Go to **Ward groups** to join or leave other groups. Anyone can read a group. Membership is required to post or reply there. Names are self-selected. Only a staff account has the staff badge.
3. Use **Report** on a post or reply. Staff can review reports, dismiss them or remove a message and its replies.
4. **Announcements** accepts staff posts for all Lugari or one ward. The latest matching announcement appears on the home and ward pages. Readers can listen to it using a device voice.

### Operating the board

- The Worker routes `/api/community` to a SQLite-backed Durable Object per constituency. The binding and first migration are in `wrangler.jsonc`. Deploy the Worker and assets together. Serving the static files alone leaves the board disconnected.
- Set **COMMUNITY_STAFF_KEY** as a private Worker secret before public launch. Generate a random value of at least 32 characters in a password manager. Use **Community → Sign in** with that code. The same key grants publishing and moderation rights. Keep it with the designated operator, rotate it if exposed, and never prefix it with `NEXT_PUBLIC_`. Without a key there is no staff login. The demo roles and sample verification code cannot authorize board changes.
- For local development and preview, set the same variable in the server process environment, using a separate test value. Both Node servers store records under `.wrangler/local/community.sqlite`. Local Wrangler emulation uses separate storage and supports an ignored `.dev.vars` file. The browser suite uses an isolated temporary board.
- Sessions expire after 30 days for residents and 8 hours for staff. Sign out on shared devices. Drafts and recently viewed public messages are stored in that browser, including after sign-out. Clearing site data removes those copies. Reports and sign-in codes are excluded from the offline message cache.
- Offline messages reflect the last successful refresh of a view. Reconnect before publishing. There is no background submission. Check for an existing message before retrying after an interrupted connection.
- Review moderation coverage, public posting rules and retention before launch. Staff review happens after publication. Text only, with no private chats or user-created groups in this release.

## Verify

```sh
npm run typecheck
node --experimental-strip-types --test scripts/board.test.mjs
npm run lint
npm run build
npx playwright install chromium
npm test
```

If Chrome is already installed, set `PLAYWRIGHT_BROWSER_CHANNEL=chrome` when running `npm test`. On Windows PowerShell, use `$env:PLAYWRIGHT_BROWSER_CHANNEL = 'chrome'`.

## Try the demo workspaces

From **Staff login** in the footer, open the resident, institution, or platform admin demo. The phone and email flows use sample verification code `123456`. Reports, subscriptions, saved items, publishing, moderation and campaigns persist in the same browser. Avoid using real personal or case information.

1. Choose Mautuma and open Lukusi Electricity Project for historical photos and attribution. Open Mautuma Market Drainage for the sample budget and progress treatment.
2. Submit a demo issue and keep its reference. In **Institution demo → Cases**, assign the case and write a public response. Open the public tracker to see the updated timeline.
3. Publish a draft announcement for Mautuma and view it on the Mautuma ward page. Create a campaign with SMS and WhatsApp previews, then approve it in **Platform admin demo → Advertising**. Return to the institution workspace to schedule the demo campaign.
4. View the weekly brief and inspect the administrator’s audit log.

## Deployment

The frontend exports HTML and static assets to `out/` with Next.js App Router.

### Cloudflare Workers Builds

The `lugari-platform` Worker uses `wrangler.jsonc` to serve the exported pages from `out/` and read `/media/*.webp` from the private `lugari-media` R2 bucket. Run these commands from the repository root.

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

The explicit assets configuration bypasses Wrangler’s framework detection and the OpenNext server build. To verify packaging locally, run `npm run build` followed by `npx wrangler deploy --dry-run`.

Before deploying new or updated photos, regenerate the WebP variants with Pillow and upload them to R2:

```sh
python scripts/optimize-photos.py
npm run media:upload -- lugari-media
```

The upload command uses the current Wrangler login. The local and Pages previews read the same derivatives from `public/media/`. Workers excludes that directory from its static asset upload and serves the images at their existing URLs with cache headers and ETags.

### Cloudflare Pages

These instructions cover static directory hosting only. Use the Workers build above for the shared community.

For Git integration on Pages, use the Next.js Static HTML Export preset, `npm run build` as the build command and `out` as the output directory. For Direct Upload, upload the built `out/` directory. See the [Cloudflare Next.js static deployment guide](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/).

Set `NEXT_PUBLIC_APP_URL` to the intended canonical public origin at build time. `NEXT_PUBLIC_TENANT_ID` defaults to `lugari`. `NEXT_PUBLIC_USE_MOCK_DATA` documents the demo integration boundary. The current distribution ships only the Lugari tenant and its catalog adapter. A production API adapter must be implemented before changing the data mode. Keep future API credentials in server configuration.

## Source and design

The application uses TypeScript, React, Tailwind CSS, Manrope, Lucide, React Hook Form and Zod. Project photography is drawn from the supplied archive and linked back to dated sources. Original uploads are retained outside `public/`. Regenerate the WebP variants with Python and Pillow using `python scripts/optimize-photos.py`. Archive notes and photos should be reviewed for publication rights before deploying publicly.

- [Route inventory](docs/route-map.md)
- [Frontend architecture](docs/frontend-architecture.md)
- [Backend contracts](docs/backend-contracts.md)
- [Design system](docs/design-system.md)
