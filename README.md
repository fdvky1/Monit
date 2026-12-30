# Monit<span style="font-size: 1.4em; font-weight: 700; position: relative; top: 0.25em;">*</span>

Uptime monitoring on a single Cloudflare Worker (Nuxt 4). Checks run via Cron Trigger, data lives in D1, logos in R2.

## Features

- Monitors: HTTP(s), keyword, TCP port, DNS, push/heartbeat
- Per-monitor cron schedule with timezone, timeout, upside-down mode
- Failed checks are retried once immediately if the run has slots left; down monitors are rechecked every minute until they recover
- Dashboard, response time charts, uptime history, incidents
- Public status pages with custom branding and announcements/maintenance windows
- Notifications: Discord, Slack, Telegram, ntfy, webhook
- SVG badges: `/api/badge/:id?type=status|uptime|latency&days=1|7|30|90`

## Deploy

1. **Fork this project**
2. **Create the Worker.** In the Cloudflare dashboard go to Workers & Pages → Create → Import a repository, pick your fork of this repo, and set the deploy command to `pnpm run deploy`.
![Create worker](.github/docs/Screenshot%202026-12-28%20at%2000.30.33.jpeg)

3. **Add runtime secrets and redeploy.** In the Worker, open Settings → Variables and Secrets and add `NUXT_ADMIN_USERNAME`, `NUXT_ADMIN_PASSWORD` and `NUXT_APP_SECRET` (32+ random characters) as secrets, then redeploy.
![Create worker](.github/docs/Screenshot%202026-12-28%20at%2000.32.17.jpeg)
   <!-- screenshot: secrets -->

3. **Done.** Open `https://<worker>.workers.dev/login`. D1, R2 and database migrations are handled by the deploy.

## Local development

```bash
cp .dev.vars.example .dev.vars && cp .dev.vars.example .env
pnpm exec wrangler d1 migrations apply DB --local -c wrangler.jsonc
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
| `NUXT_MAX_CHECKS_PER_TICK` | Max checks per minute, including retries and rechecks of down monitors (default 40) |

## Limits

- Workers Free allows 50 subrequests per run; keep `NUXT_MAX_CHECKS_PER_TICK` at 20–40.
- No SSL expiry checks, no port 25, single check region.
