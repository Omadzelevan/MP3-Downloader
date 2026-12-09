# MP3 Downloader

MP3 Downloader is a self-hosted, mobile-first web app that converts **one YouTube video at a time** into an MP3 or M4A audio file — but only when YouTube marks the video as **Creative Commons Attribution (CC BY)**, or when the person submitting it owns the content or has the rights holder's permission.

It is not a general-purpose YouTube downloader. There is no bypass of paywalls, DRM, age gates, geo-blocks, or access controls, and the app never accepts playlists, live streams, or videos longer than 20 minutes.

> **MP3 Downloader is not affiliated with YouTube or Google.** YouTube is a trademark of Google LLC.

---

## Contents

- [Features](#features)
- [Legal model](#legal-model)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Requirements](#requirements)
- [Local development](#local-development)
- [Docker Compose deployment](#docker-compose-deployment)
- [HTTPS with Caddy](#https-with-caddy)
- [Cloudflare notes](#cloudflare-notes)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Security model](#security-model)
- [Data retention](#data-retention)
- [Tests](#tests)
- [Customization before launch](#customization-before-launch)
- [Launch checklist](#launch-checklist)
- [Troubleshooting](#troubleshooting)
- [Docker verification status](#docker-verification-status)
- [License](#license)

---

## Features

- **Strict URL validation** — only `youtube.com`, `www.youtube.com`, `m.youtube.com`, `music.youtube.com`, `youtu.be`, `www.youtu.be` over HTTP(S), with a validated 11-character video ID. Playlists are rejected, including `watch?v=…&list=…`.
- **Server-side license check** — the license is read by the server with yt-dlp and stored in Redis. The browser never gets to declare a video's license or title.
- **Explicit ownership confirmation** — videos that are not CC BY require an affirmative checkbox before the job is accepted. The confirmation is logged with a one-way HMAC of the IP address.
- **Preview before download** — thumbnail, title, channel, duration, license label, approximate size.
- **MP3 128 / 192 / 320 kbps or M4A 256 kbps**, converted with ffmpeg.
- **Attribution embedded in the file** — title, artist/channel, source URL, license and a short attribution notice are written to ID3 (MP3) or MP4 (M4A) metadata.
- **Real-time progress** — `queued → downloading → converting → ready`, with a `failed` and `expired` state.
- **Automatic deletion** — converted files are removed about 30 minutes after creation by a delayed BullMQ cleanup job, with a periodic sweeper as a safety net.
- **Abuse protection** — 5 downloads per hashed IP per hour, 30 previews per hour, 3 DMCA notices per hour, Cloudflare Turnstile, hard file/duration caps, process timeouts.
- **Privacy-friendly** — raw IP addresses are never persisted. Rate-limit keys and consent records use HMAC-SHA256 hashes.
- **English + Georgian** UI with `next-intl`, dark/light theme, keyboard and screen-reader support.
- **Clearly labelled ad slots** — top and sidebar placements are reserved and labelled; with no AdSense credentials they render as empty “reserved” panels, never as fake controls.
- **Docker Compose** with separate web and worker services sharing Redis and a data volume.
- **Legal pages** — Terms of Service, Privacy Policy, and a DMCA/copyright page with a working notice form.

---

## Legal model

MP3 Downloader enforces a two-path model:

1. **CC BY content.** YouTube's `license` metadata must match `Creative Commons Attribution…`. The file gets a CC BY attribution block embedded in its metadata.
2. **Owner / permission.** If the license is anything else (standard YouTube license, another CC variant, or unknown), the user must affirmatively confirm that they own the video or have the rights holder's permission. That confirmation, the video ID, the license metadata, and an HMAC of the IP are logged before the job is queued.

The app **does not** verify ownership. It records the user's statement so the operator can respond to complaints. This is a compliance aid, not a legal shield; consult a lawyer for your jurisdiction before operating publicly.

---

## Architecture

```
Browser
  │  HTTPS
  ▼
Caddy / Nginx  ──────────────►  Next.js web (port 3000)
                                   │  /api/analyze   – yt-dlp metadata + license
                                   │  /api/download  – captcha → consent → rate limit → enqueue
                                   │  /api/jobs/:id  – progress from Redis
                                   │  /api/files/:t  – stream converted file
                                   │  /api/dmca      – notice form
                                   │  /api/health    – redis + storage + binaries
                                   │
                                   ├── Redis (BullMQ queue, previews, rate limits, consent logs)
                                   │
                                   ▼
                              BullMQ worker
                                   ├── yt-dlp download (audio only)
                                   ├── ffmpeg convert + tag
                                   └── delayed cleanup job
                                   │
                                   ▼
                              /data/downloads (shared volume)
```

**Why previews live in Redis:** `/api/analyze` stores the normalized video metadata, including the license, under a random `previewId` bound to the hashed client IP. `/api/download` only accepts that `previewId`; it never trusts a license or title sent by the browser.

**Why a separate worker:** yt-dlp and ffmpeg are long-running, CPU-heavy processes. The web process stays responsive and can be restarted independently. Both services mount the same `/data` volume.

---

## Project structure

```
.
├── Dockerfile
├── docker-compose.yml
├── Caddyfile
├── .env.example
├── next.config.mjs              # security headers, CSP, next-intl plugin
├── tailwind.config.ts
├── tsup.config.ts               # bundles the worker to dist/worker.cjs
├── vitest.config.ts
├── messages/
│   ├── en.json
│   └── ka.json
├── public/
│   └── favicon.svg
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── manifest.ts
│   │   ├── robots.ts
│   │   ├── sitemap.ts
│   │   ├── api/
│   │   │   ├── analyze/route.ts
│   │   │   ├── download/route.ts
│   │   │   ├── jobs/[jobId]/route.ts
│   │   │   ├── files/[token]/route.ts
│   │   │   ├── dmca/route.ts
│   │   │   └── health/route.ts
│   │   └── [locale]/
│   │       ├── layout.tsx
│   │       ├── page.tsx
│   │       ├── not-found.tsx
│   │       ├── terms/page.tsx
│   │       ├── privacy/page.tsx
│   │       └── dmca/page.tsx
│   ├── components/
│   │   ├── ad-slot.tsx
│   │   ├── dmca-form.tsx
│   │   ├── downloader.tsx
│   │   ├── footer.tsx
│   │   ├── header.tsx
│   │   ├── language-switcher.tsx
│   │   ├── legal-page.tsx
│   │   ├── logo.tsx
│   │   ├── theme-provider.tsx
│   │   ├── theme-toggle.tsx
│   │   └── turnstile.tsx
│   ├── content/legal/
│   │   ├── types.ts
│   │   ├── en.ts
│   │   ├── ka.ts
│   │   └── index.ts
│   ├── lib/
│   │   ├── api.ts               # JSON helpers, same-origin guard, identity
│   │   ├── captcha.ts           # Turnstile verification
│   │   ├── client-ip.ts         # proxy-aware IP + HMAC hashing
│   │   ├── consent.ts           # ownership confirmation audit log
│   │   ├── constants.ts
│   │   ├── dmca.ts              # durable notice storage + optional email
│   │   ├── env.ts               # typed environment
│   │   ├── error-codes.ts
│   │   ├── errors.ts
│   │   ├── ffmpeg.ts            # conversion + metadata tags
│   │   ├── license.ts           # CC BY detection + attribution text
│   │   ├── logger.ts
│   │   ├── preview-store.ts
│   │   ├── process.ts           # spawn wrapper, no shell strings
│   │   ├── queue.ts
│   │   ├── rate-limit.ts        # atomic Redis Lua + in-memory test store
│   │   ├── redis.ts
│   │   ├── storage.ts
│   │   ├── types.ts
│   │   ├── video-metadata.ts
│   │   ├── ytdlp.ts
│   │   └── youtube-url.ts
│   ├── worker/
│   │   ├── index.ts
│   │   ├── processor.ts
│   │   └── cleanup.ts
│   ├── i18n.ts
│   ├── middleware.ts
│   └── navigation.ts
└── tests/
    ├── license.test.ts
    ├── rate-limit.test.ts
    ├── storage-cleanup.test.ts
    └── youtube-url.test.ts
```

---

## Requirements

- **Node.js 20.11+** and npm.
- **Redis 7+** (or a Redis-compatible server).
- **yt-dlp** (recent release).
- **ffmpeg** with MP3 and AAC support.

Docker builds install all binaries automatically.

---

## Local development

### 1. Install dependencies

```bash
npm install
```

### 2. Start Redis

Any local Redis works:

```bash
# Docker
docker run --rm -p 6379:6379 redis:7.4-alpine

# or a native install
redis-server --port 6379
```

### 3. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```dotenv
SITE_URL=http://localhost:3000
NODE_ENV=development
REDIS_URL=redis://127.0.0.1:6379
DOWNLOAD_DIR=.data/downloads
LOG_DIR=.data/logs
CONSENT_HASH_SECRET=local-development-secret-please-change
TRUST_PROXY=false

# Local testing without a Turnstile widget:
TURNSTILE_BYPASS=true

# Absolute paths if the binaries are not on PATH:
YTDLP_PATH=C:/tools/yt-dlp.exe
FFMPEG_PATH=C:/tools/ffmpeg.exe
```

> **Never set `TURNSTILE_BYPASS=true` in production.** The health endpoint reports configuration warnings, and production startup warns loudly if the secret is short or Turnstile is bypassed.

### 4. Run the web app and the worker

Use two terminals:

```bash
# terminal 1
npm run dev

# terminal 2
npm run worker
```

Open <http://localhost:3000>. It redirects to `/en` or `/ka` based on your locale.

### 5. Production-mode local run

```bash
npm run build
npm run build:worker
npm start              # terminal 1
npm run worker:prod    # terminal 2
```

The health endpoint should return `200` with all four checks true:

```bash
curl http://localhost:3000/api/health
```

---

## Docker Compose deployment

### 1. Create the environment file

```bash
cp .env.example .env
```

At minimum, edit:

```dotenv
SITE_URL=https://freetune.example.com
CONSENT_HASH_SECRET=<openssl rand -hex 32>
TURNSTILE_SITE_KEY=...
TURNSTILE_SECRET_KEY=...
TURNSTILE_BYPASS=false
TRUST_PROXY=true
DMCA_EMAIL=dmca@example.com
```

Keep `REDIS_URL=redis://redis:6379`, `DOWNLOAD_DIR=/data/downloads`, and `LOG_DIR=/data/logs` — Compose overrides them to the internal service and shared volumes.

### 2. Build and start

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f web worker
```

The web container listens on `127.0.0.1:3000` only. Put a reverse proxy in front of it for HTTPS.

### 3. Verify

```bash
curl -fsS http://127.0.0.1:3000/api/health
```

```json
{"status":"ok","checks":{"redis":true,"storage":true,"ytdlp":true,"ffmpeg":true},"warnings":0,"at":"..."}
```

### 4. Update

```bash
git pull            # or copy new sources
docker compose up -d --build
docker image prune -f
```

The `downloads` and `logs` volumes persist across restarts; Redis persists its AOF in `redis-data`. Temporary files still expire on their own.

### Services

| Service | Command | Purpose |
| --- | --- | --- |
| `redis` | `redis-server --appendonly yes` | Queue, previews, rate limits, consent/DMCA records |
| `web` | `npm start` | Next.js UI and API |
| `worker` | `node dist/worker.cjs` | yt-dlp + ffmpeg jobs and cleanup |

---

## HTTPS with Caddy

The included `Caddyfile` expects a host-installed Caddy fronting Compose:

```dotenv
# .env
DOMAIN=freetune.example.com
SITE_URL=https://freetune.example.com
TRUST_PROXY=true
```

```bash
sudo caddy run --config Caddyfile --envfile .env
```

Caddy provisions and renews TLS certificates automatically and forwards `X-Real-IP` and `X-Forwarded-Proto`. It also sets HSTS and basic hardening headers. Application-level CSP and security headers are set by Next.js.

**Nginx alternative:** proxy `https://your.domain` to `http://127.0.0.1:3000`, set `X-Real-IP $remote_addr`, `X-Forwarded-For $proxy_add_x_forwarded_for`, `X-Forwarded-Proto $scheme`, `client_max_body_size 1m`, and a long `proxy_read_timeout`/`proxy_send_timeout` for the file endpoint. Enable HTTP/2 and TLS 1.2+.

---

## Cloudflare notes

- **Proxy the domain** (orange cloud) and set SSL/TLS mode to **Full (strict)**.
- With Cloudflare in front, `TRUST_PROXY=true` is required. The app reads `CF-Connecting-IP` first, then `X-Real-IP`, then the right-most `X-Forwarded-For` entry.
- **Never expose port 3000 publicly** with `TRUST_PROXY=true`; clients could spoof the header and evade rate limits.
- If you enable a WAF rule that blocks the download endpoint, allow `GET /api/files/*` and `POST /api/download`.
- Cloudflare's default 100-second proxy read timeout is fine: the file is streamed after conversion, and the browser polls the job endpoint while the worker runs.
- **Turnstile** is the only third-party script needed for conversion. Create a widget for your hostname in the Cloudflare dashboard and copy the site and secret keys.
- If you add Google AdSense, update the CSP in `next.config.mjs` and add a certified consent banner for EEA/UK visitors before enabling ads.

---

## Environment variables

| Variable | Default | Notes |
| --- | --- | --- |
| `SITE_URL` | `http://localhost:3000` | Public origin. Used for metadata and same-origin checks. No trailing slash needed. |
| `NODE_ENV` | `production` in Docker | `development` locally. |
| `PORT` | `3000` | Next.js port. Keep `3000` inside Docker. |
| `REDIS_URL` | `redis://127.0.0.1:6379` | `redis://redis:6379` in Compose. |
| `DOWNLOAD_DIR` | `.data/downloads` / `/data/downloads` | Temporary converted files. Must be shared by web and worker. |
| `LOG_DIR` | `.data/logs` / `/data/logs` | Consent and DMCA append-only logs. |
| `FILE_TTL_MINUTES` | `30` | 1–1440. |
| `MAX_FILE_SIZE_MB` | `250` | 1–2048. |
| `MAX_DURATION_SECONDS` | `1200` | Clamped to 20 minutes maximum. |
| `RATE_LIMIT_DOWNLOADS_PER_HOUR` | `5` | Per hashed IP. |
| `RATE_LIMIT_ANALYZE_PER_HOUR` | `30` | Per hashed IP. |
| `WORKER_CONCURRENCY` | `2` | 1–16. One job uses cpu + network; 1–4 is sensible. |
| `CONSENT_HASH_SECRET` | dev-only value | **Required in production**, ≥24 chars. HMAC key for IP/UA hashes. |
| `TRUST_PROXY` | `false` | `true` only behind Caddy/Nginx/Cloudflare. |
| `TURNSTILE_SITE_KEY` | empty | Public widget key. |
| `TURNSTILE_SECRET_KEY` | empty | Server-side verification key. |
| `TURNSTILE_BYPASS` | `false` | Local development only. |
| `YTDLP_PATH` | `yt-dlp` | Absolute path or command on `PATH`. |
| `FFMPEG_PATH` | `ffmpeg` | Absolute path or command on `PATH`. |
| `YTDLP_COOKIES_FILE` | empty | Optional; use only for content you own and may access. |
| `YTDLP_PROXY` | empty | Optional outbound proxy. |
| `METADATA_TIMEOUT_MS` | `45000` | yt-dlp metadata timeout. |
| `DOWNLOAD_TIMEOUT_MS` | `900000` | Download timeout. |
| `FFMPEG_TIMEOUT_MS` | `300000` | Conversion timeout. |
| `DMCA_EMAIL` | empty | Shown on the DMCA page and receives notices by email if SMTP is set. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | empty / `587` / `false` | Optional DMCA email delivery. |
| `SMTP_USER` / `SMTP_PASSWORD` | empty | Optional SMTP auth. |
| `DMCA_FROM_EMAIL` | SMTP user | Optional From address. |
| `ADSENSE_CLIENT` | empty | e.g. `ca-pub-…`. Empty shows labelled reserved slots. |
| `ADSENSE_SLOT_TOP` / `ADSENSE_SLOT_SIDEBAR` | empty | AdSense slot IDs. |

Configuration problems are **warnings**, not startup crashes, so the container can boot and `/api/health` can tell you what is missing. In production you should fix every warning.

---

## API reference

All API responses are `Cache-Control: no-store`. Error bodies look like:

```json
{"error":{"code":"RATE_LIMITED","retryAfterSeconds":1800}}
```

### `POST /api/analyze`

Request:

```json
{"url":"https://www.youtube.com/watch?v=aqz-KE-bpKQ"}
```

`200` response:

```json
{
  "preview": {
    "videoId": "aqz-KE-bpKQ",
    "canonicalUrl": "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    "title": "…",
    "channel": "…",
    "channelUrl": "https://www.youtube.com/channel/…",
    "durationSeconds": 635,
    "thumbnailUrl": "https://i.ytimg.com/…",
    "license": {
      "kind": "cc-by",
      "isCreativeCommons": true,
      "label": "Creative Commons Attribution (CC BY)",
      "raw": "Creative Commons Attribution license (reuse allowed)"
    },
    "uploadDate": "2014-11-10",
    "filesizeApproxBytes": 10271496
  },
  "previewId": "…",
  "requiresOwnershipConfirmation": false,
  "limits": {"maxDurationMinutes":20,"maxFileSizeMb":250,"fileTtlMinutes":30}
}
```

Errors include `INVALID_URL`, `PLAYLIST_NOT_ALLOWED`, `VIDEO_TOO_LONG`, `VIDEO_TOO_LARGE`, `VIDEO_UNAVAILABLE`, `VIDEO_LIVE`, `METADATA_FAILED`, `YTDLP_TIMEOUT`, and `RATE_LIMITED`.

### `POST /api/download`

```json
{
  "previewId": "…",
  "format": "mp3",
  "bitrate": 192,
  "ownershipConfirmed": false,
  "turnstileToken": "…"
}
```

- `format`: `mp3` or `m4a`.
- `bitrate`: `128`, `192`, `320` for MP3; omit for M4A (256 kbps).
- `ownershipConfirmed`: required `true` when the preview says so.
- `turnstileToken`: required unless `TURNSTILE_BYPASS=true`.

`200`:

```json
{"jobId":"a9a89909-…","status":"queued","pollUrl":"/api/jobs/a9a89909-…"}
```

Order of checks: same-origin → Turnstile → preview lookup and IP binding → ownership confirmation (logged) → rate limit → enqueue. A blocked request does not consume a download slot before the captcha or consent succeed.

### `GET /api/jobs/:jobId`

```json
{"status":"downloading","percent":42}
```

Terminal states:

```json
{"status":"ready","percent":100,
 "download":{"url":"/api/files/<48-hex>","filename":"…mp3","sizeBytes":123,"contentType":"audio/mpeg"},
 "expiresAt":"2026-12-09T20:30:00.000Z",
 "title":"…","channel":"…","licenseLabel":"…"}
```

```json
{"status":"failed","percent":0,"error":{"code":"DOWNLOAD_FAILED"}}
```

```json
{"status":"expired","percent":100,"expiresAt":"…"}
```

### `GET /api/files/:token`

Streams the completed file with `Content-Disposition: attachment` and the correct content type. Tokens are 48 lowercase hex characters, unguessable, and only valid while the file exists.

- `404` for malformed tokens or unknown files.
- `410` after expiry/deletion.

### `POST /api/dmca`

Requires `Content-Type: application/json` and a same-origin browser request. Fields:

```json
{
  "name": "…",
  "email": "…",
  "organization": "…",
  "url": "https://…",
  "rights": "identification of the work and the rights held (20+ chars)",
  "details": "…",
  "goodFaith": true,
  "accuracy": true,
  "signature": "…",
  "website": ""
}
```

`goodFaith` and `accuracy` must both be `true`. `website` is a honeypot and must be empty. Notices are written to `LOG_DIR/dmca-notices.log` and Redis, and optionally emailed. Returns a reference such as `DMCA-20261209-A1B2C3`.

### `GET /api/health`

`200` only when Redis, the storage directory, yt-dlp, and ffmpeg all work; otherwise `503`.

---

## Security model

- **No shell interpolation.** All external processes are launched with `spawn(command, argsArray)` and `shell: false`. User input only ever reaches fixed `--` argument positions.
- **URL allowlist.** Exact host match, no credentials, no non-default ports, no path tricks, 11-character video ID validation, playlist detection.
- **Server-owned previews.** License, title, channel, duration, and size come from the server's yt-dlp call and are stored in Redis under a random ID bound to the hashed client IP.
- **Captcha before cost.** Turnstile is verified before enqueueing and before consuming a rate-limit slot.
- **Atomic rate limiting.** A single Redis Lua script increments and sets expiry, preventing race conditions. The store fails closed if Redis is unavailable.
- **Hashed identity.** `HMAC-SHA256(secret, ip)` and `HMAC-SHA256(secret, user-agent)`. Raw IPs are only held in memory for the request. Configure `TRUST_PROXY` correctly or the hash becomes spoofable.
- **Hard caps.** 20 minutes, 250 MB, no playlists, no lives, no premieres.
- **Process timeouts and tree-kill.** Metadata, download, and ffmpeg each have timeouts; on timeout the entire Windows process tree or POSIX process group is killed.
- **Security headers and CSP.** HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, and a CSP that allows only the Next.js runtime, `self`, `i.ytimg.com`/`img.youtube.com`, Turnstile, and (optionally) AdSense. See `next.config.mjs`.
- **Same-origin enforcement** for state-changing endpoints, plus `Sec-Fetch-Site` checks.
- **Request size limits** on JSON bodies and a JSON content-type requirement.
- **Honeypot and validation** on the DMCA form.
- **Unguessable file tokens**, `no-store`, and a 30-minute lifetime.
- **Container hardening.** `no-new-privileges`, non-root `node` user, separate web and worker containers.
- **Log hygiene.** IPs never appear in logs; only bounded error messages and hashed identifiers.

### Known trade-offs

- Rate limiting is per hashed IP, so shared NATs share a quota.
- Ownership confirmation is self-declared; it is an audit trail, not verification.
- yt-dlp and YouTube change frequently. Keep yt-dlp updated; the Docker build pins a version via `YTDLP_VERSION` and should be rebuilt regularly.
- Running a public downloader may still violate YouTube's Terms of Service in your jurisdiction. MP3 Downloader minimizes risk but cannot make the underlying activity lawful for every use.

---

## Data retention

| Data | Storage | Retention |
| --- | --- | --- |
| Converted audio files | `DOWNLOAD_DIR` | ~30 minutes, then deleted |
| Preview metadata | Redis | 30 minutes |
| Rate-limit counters | Redis | 1 hour |
| Ownership confirmations | `LOG_DIR/consent.log` + Redis | up to 24 months |
| DMCA notices | `LOG_DIR/dmca-notices.log` + Redis | up to 3 years |
| Server error logs | stdout / container logs | operator-defined, 30 days recommended |
| Theme/language | browser `localStorage` | until cleared |

Raw IP addresses are not stored. Set a log rotation policy for container logs and back up the `logs` volume if you need the audit trail.

---

## Tests

```bash
npm test
```

Covers:

- **URL validation** (`tests/youtube-url.test.ts`): accepted hosts/paths, credentials, ports, lookalike domains, invalid IDs, playlists, non-string input.
- **License detection** (`tests/license.test.ts`): exact CC BY, variants, more restrictive CC licenses, standard license, unknown, attribution text.
- **Rate limiting** (`tests/rate-limit.test.ts`): 5-per-window enforcement, key isolation, window reset, headers, fail-closed behavior.

Other useful commands:

```bash
npm run typecheck       # tsc --noEmit
npm run build           # production Next.js build
npm run build:worker    # tsup bundle -> dist/worker.cjs
```

### Manual end-to-end check

1. `npm run build && npm run build:worker`
2. Start Redis, `npm start`, and `npm run worker:prod`.
3. `curl http://localhost:3000/api/health` → all checks true.
4. Analyze `https://www.youtube.com/watch?v=aqz-KE-bpKQ` (Big Buck Bunny, CC BY).
5. Request an MP3, poll the job, download the file.
6. `ffprobe -show_format file.mp3` → title, artist, comment/attribution present, duration ≈ 635 s.
7. Analyze a standard-license video → the ownership checkbox is required.
8. Submit 6 downloads → the 6th returns `RATE_LIMITED`.

---

## Customization before launch

1. **Operator identity.** Replace “MP3 Downloader operator” in `src/content/legal/en.ts` and `src/content/legal/ka.ts` with your legal entity, address, and contact email. Update `DMCA_EMAIL`.
2. **Governing law.** The Terms currently name Georgia (Tbilisi courts) as a concrete default. Change this to your jurisdiction with a lawyer.
3. **Branding.** `src/components/logo.tsx`, `src/app/globals.css`, `public/favicon.svg`, and the metadata block in `src/app/[locale]/layout.tsx`.
4. **Domain.** `SITE_URL`, the `Caddyfile` `DOMAIN`, and Cloudflare DNS.
5. **Turnstile.** Create production keys and keep `TURNSTILE_BYPASS=false`.
6. **Ads.** Set `ADSENSE_CLIENT`, `ADSENSE_SLOT_TOP`, `ADSENSE_SLOT_SIDEBAR`; add a certified consent banner and update the Privacy Policy before serving ads in the EEA/UK.
7. **Email.** Configure SMTP so DMCA notices reach a monitored inbox; test with a real submission.
8. **Backups.** Back up the `logs` volume and Redis AOF if you rely on the audit trail.

---

## Launch checklist

### Configuration

- [ ] `CONSENT_HASH_SECRET` is 32+ random bytes and stored in a secret manager.
- [ ] `TURNSTILE_BYPASS=false`; site and secret keys are production keys for the real hostname.
- [ ] `TRUST_PROXY=true` **and** port 3000 is not publicly reachable.
- [ ] `NODE_ENV=production`, `SITE_URL=https://…`, `DMCA_EMAIL` monitored.
- [ ] `/api/health` returns `200` with `warnings: 0`.
- [ ] SMTP tested or the operator checks the DMCA log/Redis regularly.

### Security

- [ ] HTTPS with a valid certificate; HSTS enabled.
- [ ] Security headers verified (`curl -I https://…`).
- [ ] Rate limits exercised from a real client.
- [ ] Turnstile rejects a missing/expired token.
- [ ] Cross-origin POST is rejected.
- [ ] The files directory is not served statically and `/data` is not exposed.
- [ ] Docker runs as non-root with `no-new-privileges`.
- [ ] Dependencies reviewed (`npm audit`).

### Legal

- [ ] Terms, Privacy, and DMCA pages reviewed by a lawyer for your jurisdiction.
- [ ] Operator name, address, and email are real.
- [ ] “Not affiliated with YouTube or Google” appears in the footer.
- [ ] DMCA form end-to-end tested; reference returned; notice stored/emailed.
- [ ] CC BY attribution requirements understood and embedded metadata verified.
- [ ] Ad/consent setup is compliant if ads are enabled.

### Operations

- [ ] `docker compose up -d --build` succeeds from a clean checkout.
- [ ] Web and worker restart automatically after reboot.
- [ ] Redis persistence and volume mounts verified.
- [ ] Log rotation and disk-space alerts configured.
- [ ] A real CC BY video completes analyze → download → play → metadata check.
- [ ] A standard-license video is blocked without the confirmation.
- [ ] A file disappears after the TTL (test with `FILE_TTL_MINUTES=1`).
- [ ] yt-dlp update procedure documented (rebuild with a newer `YTDLP_VERSION`).

---

## Troubleshooting

**`/api/health` returns 503.**
Check the `checks` object. `redis:false` → Redis URL/container. `storage:false` → volume permissions. `ytdlp:false` or `ffmpeg:false` → binary path. Note that ffmpeg is probed with `-version`, not `--version`.

**Analyze says `VIDEO_UNAVAILABLE`.**
Private, deleted, region-blocked, or age-restricted videos are not supported. This app only handles public/unlisted videos. Do not add circumvention.

**Analyze says `VIDEO_TOO_LONG`.**
The hard limit is 20 minutes (`MAX_DURATION_SECONDS`, clamped to 1200).

**Download fails with `DOWNLOAD_FAILED`.**
Check worker logs. YouTube may have changed formats; update yt-dlp (`YTDLP_VERSION`). Confirm the worker can reach the network and that `DOWNLOAD_DIR` is writable.

**Download fails with `CONSENT_REQUIRED` / `LICENSE_CONFIRMATION_REQUIRED`.**
The preview was not CC BY and the checkbox was not checked. Refresh the preview and confirm ownership/permission.

**Job stays `queued`.**
The worker is not running or cannot reach Redis. `docker compose ps` should show `worker` running; `docker compose logs worker` should include `worker_started`.

**File link returns `410`.**
It expired (about 30 minutes) or was cleaned up. Analyze again.

**Turnstile widget doesn’t render.**
The site key is missing or the hostname is not allowed in the Turnstile widget. Check the browser console and the CSP. In local development, set `TURNSTILE_BYPASS=true` instead.

**Rate limit hit immediately behind Cloudflare.**
`TRUST_PROXY` is false, so all requests share the proxy IP. Set it to true and ensure the origin is not directly reachable.

**Ad slot says “Advertisement / Reserved”.**
That is intentional: no AdSense client/slot is configured. Set the three `ADSENSE_*` variables to enable real units.

---

## Docker verification status

The repository includes a complete `Dockerfile`, `docker-compose.yml`, and `Caddyfile`. Here is the honest verification status from the development machine used to build this project:

| Check | Result |
| --- | --- |
| `docker compose config` (standalone Compose v5.8.1, full YAML/interpolation/anchor validation) | **Passed**, exit `0` |
| Next.js production build | **Passed** |
| Worker bundle (`dist/worker.cjs`) | **Passed** |
| Type check | **Passed** |
| Unit tests (45) | **Passed** |
| Local end-to-end: analyze → download → poll → file → ffprobe metadata | **Passed** (MP3 192 kbps and M4A 256 kbps) |
| Ownership confirmation, consent log, DMCA form, rate limit, expiry cleanup, security errors | **Passed** |
| `docker compose up` end-to-end | **Not executed here** — Docker Desktop was not installed, and this session runs as a standard Windows user. `winget install Docker.DockerDesktop` downloads the installer but fails at the elevation prompt (exit `4294967291`). Enabling WSL2/Hyper-V also requires administrator rights and a reboot. |

**What this means:** the Compose file is syntactically valid, and the application commands and configuration it declares were exercised locally with equivalent settings, but a real container build and `docker compose up` must be run once on a host where Docker Desktop or Docker Engine is available. On such a host, follow [Docker Compose deployment](#docker-compose-deployment) and confirm `/api/health` returns `200`.

---

## License

The application code is provided as-is for self-hosting. You are responsible for the content you process, for complying with YouTube's Terms of Service and copyright law, and for customizing the legal pages for your jurisdiction. MP3 Downloader is not affiliated with YouTube or Google.
