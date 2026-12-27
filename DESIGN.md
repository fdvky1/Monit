# Monit\* design direction

Status: proposed by the agent from the brief ("uptime monitor like Uptime Kuma, on Cloudflare"). Confirm or replace it.

Reading this as: an admin console plus public status pages for the people who run services, in a plain operations language, dial ENERGY 1 / RHYTHM 1 / MOTION 1.

- **ENERGY 1**: people open this to answer "is anything broken?" Calm screens make a failure obvious.
- **RHYTHM 1**: consistent page structure, so a monitor or page is found in the same place every time. The uniformity is deliberate.
- **MOTION 1**: hover and press feedback only. Nothing loops: on a status tool, movement reads as an alert.

## Color

Color means status, and nothing else.

| Role | Light | Dark | Reason |
|---|---|---|---|
| Up | `#15803d` | `#4ade80` | green = healthy, AA on its surface in both themes |
| Down | `#b91c1c` | `#f87171` | red = failing |
| Pending | `#b45309` | `#fbbf24` | amber = unknown or degraded |
| Maintenance | `#1d4ed8` | `#60a5fa` | blue = planned, not a failure |
| Muted text | `#52525c` | `#a1a1aa` | secondary text, 4.5:1 or more on every surface used |

Everything else is zinc neutral. The primary action is near-black (light) or near-white (dark), so it never competes with a status color.

## Type

System UI stack (`system-ui`, `-apple-system`, `Segoe UI`). This is a utility people keep open in a tab: native text renders fast, needs no web font, and looks at home on every OS.
Numbers (latency, uptime, counts) use tabular figures so columns line up and values do not jitter on refresh.

## Motif

The segmented heartbeat bar. Each segment is one real check or one real day, colored by status. It appears on the dashboard rows, the monitor page, and the public page, so the product shows the same view of health everywhere.

## Shape and depth

- 8px radius on controls and 12px on cards. Pills are used only for status labels.
- No shadows on the page. Toasts and dialogs get one shadow because they sit above the page.
