# Security Policy

## Reporting a vulnerability

Please report security issues **privately** — do not open a public issue.

**Preferred:** GitHub private vulnerability reporting — open
<https://github.com/flames-09/screen-scout/security/advisories/new>
(Repo → Security → Report a vulnerability).

**Alternative:** email <flamesrise09@gmail.com> with `[security]` in the
subject. Please do not include working exploits in the first email; we will
reply and coordinate.

Include: what you found, how to reproduce it, and any impact you can
demonstrate. Please give a reasonable timeframe (90 days) before public
disclosure.

## Scope

- The desktop app (`src/`, packaging config) — e.g. renderer escape, IPC
  bypass, secret exposure, capture leaks.
- The relay (`relay/`) — e.g. quota bypass, token forgery, upstream payload
  injection, request smuggling past the allow-list.

## Not in scope

- Volumes/quotas as a fair-use matter (report abuse, not bugs).
- Vulnerabilities in third-party services (report to the provider: NVIDIA,
  Cloudflare, Groq).

## What we do

- Secrets live only in Cloudflare Worker secrets; none ship in the app or the
  repository.
- Renderers are sandboxed, context-isolated, and CSP-restricted; IPC is
  validated in the main process; navigation, window.open, and webviews are
  denied.
- Upstream relay requests are rebuilt from a strict allow-list; tokens are
  short-lived HMAC-signed device tokens; no content is logged.
