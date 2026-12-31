# The Lugarian

The Lugarian is an independent community platform for Lugari constituency in Kakamega County, Kenya. Its public directories bring together sourced development records, ward information, schools, opportunities and local services. Its demonstration workspaces connect resident reports with institutional case management and platform moderation.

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

1. Sign up with a Kenyan mobile number, ward and password. Email is optional. Existing users can enter their old community code once during registration to link their posts. Choose a public account type and optionally enable future ward SMS. No SMS is sent.
2. Go to **Ward groups** to join or leave other groups. Anyone can read a group. Membership is required to post or reply there. Names are self-selected. Only a staff account has the staff badge.
3. Use **Report** on a post or reply. Staff can review reports, dismiss them or remove a message and its replies.
4. **Announcements** accepts staff posts for all Lugari or one ward. The latest matching announcement appears on the home and ward pages. Readers can listen to it using a device voice.

### Operating the board

- The Worker routes `/api/community` to a SQLite-backed Durable Object per constituency. The binding and first migration are in `wrangler.jsonc`. Deploy the Worker and assets together. Serving the static files alone leaves the board disconnected.
- Use individual accounts for team members. See account setup below.
- For local development and preview, set the same variable in the server process environment, using a separate test value. Both Node servers store records under `.wrangler/local/community.sqlite`. Local Wrangler emulation uses separate storage and supports an ignored `.dev.vars` file. The browser suite uses an isolated temporary board.
- Sessions expire after 30 days. Sign out on shared devices. Drafts and recently viewed public messages are stored in that browser, including after sign-out. Clearing site data removes those copies. Reports and sign-in codes are excluded from the offline message cache.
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

## Account setup

Use /superadmin/ to sign in with the designated email and a password of at least 10 characters. When the owner has not been created yet, the loopback preview allows initial setup directly. The public page requires a private invitation for initial setup.

### Publishing news and projects

1. Open **News** or **Projects** in the Super Admin workspace. Choose **New story**, **New project**, or find a title and select **Edit**.
2. Fill in the summary, category, source and any project details. Use **Add text** for each paragraph you want to position separately. Use **Add photos** to upload JPEG, PNG or WebP files. Write a description for each photo and use the arrows to arrange the blocks. The first photo doubles as the listing thumbnail.
3. Choose **Publish now** or **Publish changes**, then follow the public link to verify the result. Changes are unsaved until publication. Photo uploads get public URLs immediately, even if you cancel the edit. Keep the original files separately.

Deploy the Worker and assets together once to enable publishing. Subsequent posts require no rebuild. Published records live in the constituency database and override matching built-in records by kind and slug. Existing links stay valid. New records use the shared `/read/` page with a stable identifier. The browser loads current content online, so static exports and social preview metadata alone do not reflect these edits.

The editor generates two WebP sizes in the browser and stores them under `media/post-*` in R2. Local development and preview store them in `.wrangler/local/media/`. Preserve these files when maintaining the archive.

On the owner's computer run `node scripts/owner-invite.mjs` to rotate the invitation. Deploy workers/owner-invite.ts with the Worker, then open .wrangler/local/open-owner-setup.html in a browser on that computer. Keep the launcher private. The invitation lasts 48 hours, works only on the designated Workers origin and cannot reset an existing owner. The browser clears the fragment before submitting the password. Only the verifier is committed. Owner sessions expire after eight hours.

Public profiles cannot become the owner. Members request MP or Project access under My account. The owner verifies identity independently and approves or declines requests in the dashboard. Setting User removes all privileged access. MP can publish notices, moderate posts and review ads. Only approved Project accounts can update their assigned projects. Existing team and project grants require fresh review on migration.

Phone numbers use +254 format. The accounts table holds the selected ward and a separate SMS opt-in. Phone ownership verification, password recovery, USSD and message delivery are not connected. Verify numbers and reconfirm consent before sending. Local casework, campaign previews and saved items remain browser-specific and are shared on the same device. Use a separate browser profile on shared devices.

## Cloudflare D1 directory

The Worker mirrors public account profiles, phone numbers, optional email, wards, roles, project assignments and SMS preferences into the private `lugari-directory` D1 accounts table. The owner is separate. Passwords and session tokens stay in the SQLite-backed Constituency Durable Object. Use the Super Admin dashboard for changes. D1 is a reporting copy and can lag during retries, so check current consent in the source before sending messages. Apply the schema with `npx wrangler d1 migrations apply lugari-directory --remote` before deploying. The first Worker request queues existing accounts.

## Deployment

The frontend exports HTML and static assets to `out/` with Next.js App Router.

### Cloudflare Workers Builds

The `lugari-platform` Worker uses `wrangler.jsonc` to serve the exported pages from `out/` and read `/media/*.webp` from the private `lugari-media` R2 bucket. Run these commands from the repository root.

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

The explicit assets configuration bypasses Wrangler’s framework detection and the OpenNext server build. To verify packaging locally, run `npm run build` followed by `npx wrangler deploy --dry-run`.

For archive photos added through the repository, regenerate the WebP variants with Pillow and upload them to R2. Super Admin uploads skip this step.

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
