# Monit\*

Uptime monitoring on a single Cloudflare Worker (Nuxt 4). Checks run via Cron Trigger, data lives in D1, logos in R2.

## Features

- Monitors: HTTP(s), keyword, TCP port, DNS, push/heartbeat
- Per-monitor cron schedule with timezone, retries, timeout, upside-down mode
- Dashboard, response time charts, uptime history, incidents
- Public status pages with custom branding and announcements/maintenance windows
- Notifications: Discord, Slack, Telegram, ntfy, webhook
- SVG badges: `/api/badge/:id?type=status|uptime|latency&days=1|7|30|90`

## Deploy

```bash
pnpm install
pnpm exec wrangler login
pnpm exec wrangler d1 create monit             # copy database_id into wrangler.jsonc
pnpm exec wrangler r2 bucket create monit-assets  # optional; else remove r2_buckets from wrangler.jsonc
pnpm exec wrangler secret put NUXT_ADMIN_USERNAME
pnpm exec wrangler secret put NUXT_ADMIN_PASSWORD
openssl rand -base64 32 | pnpm exec wrangler secret put NUXT_APP_SECRET
pnpm run deploy
```

Open `https://<worker>.workers.dev/login`, sign in, and run migrations at `/setup` (also after updates that add migrations).

## Local development

```bash
cp .dev.vars.example .dev.vars && cp .dev.vars.example .env
pnpm dev       # http://localhost:3000 (no cron; use Settings → Run due checks now)
pnpm preview   # real workerd; trigger cron with:
curl "http://localhost:8787/__scheduled?cron=*+*+*+*+*"
pnpm test
```

## Configuration

| Variable | Purpose |
|---|---|
| `NUXT_ADMIN_USERNAME` / `NUXT_ADMIN_PASSWORD` | Admin credentials (secret) |
| `NUXT_APP_SECRET` | Session key, min 32 chars (secret) |
| `NUXT_MAX_CHECKS_PER_TICK` | Max checks per minute (default 40) |

## Limits

- Workers Free allows 50 subrequests per run; keep `NUXT_MAX_CHECKS_PER_TICK` at 20–40.
- No SSL expiry checks, no port 25, single check region.
