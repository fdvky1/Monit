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

**Dashboard:** fork this repo, then in Cloudflare go to Workers → Create → Import a repository. Set the deploy command to `pnpm run deploy` and add the secrets below under Settings → Variables and Secrets.

**CLI:**

```bash
pnpm install
pnpm exec wrangler login
pnpm exec wrangler secret put NUXT_ADMIN_USERNAME
pnpm exec wrangler secret put NUXT_ADMIN_PASSWORD
openssl rand -base64 32 | pnpm exec wrangler secret put NUXT_APP_SECRET
openssl rand -hex 16 | tee /dev/stderr | pnpm exec wrangler secret put NUXT_SETUP_TOKEN
pnpm run deploy
```

Either way, D1 and R2 are created on the first deploy and `pnpm run deploy` applies migrations from `migrations/`, so the app is ready at `https://<worker>.workers.dev/login`. If you deploy with plain `wrangler deploy`, apply migrations with:

```bash
curl "https://<worker>.workers.dev/api/setup?token=<NUXT_SETUP_TOKEN>"
```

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
| `NUXT_SETUP_TOKEN` | Protects `/api/setup` (secret) |
| `NUXT_MAX_CHECKS_PER_TICK` | Max checks per minute (default 40) |

## Limits

- Workers Free allows 50 subrequests per run; keep `NUXT_MAX_CHECKS_PER_TICK` at 20–40.
- No SSL expiry checks, no port 25, single check region.
