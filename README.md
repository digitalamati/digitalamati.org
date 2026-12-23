# digitalamati.org (self-hosted)

- `app/` the site: public pages, accounts, console and admin (Node, MongoDB).
  Ported from `digitalamati/login` (Drywall 0.17) with the same pages and
  account data, on current libraries.
- `runner/` runs submitted AmatiML programs and returns SVG.

The original GitHub Pages site is on the `gh-pages` branch.

## Routing

A proxy sends everything to `app` (port 3000) except:

- `POST /api/render` goes to `runner` (port 8080), only after `app` answers
  204 on `/auth/console/` for the same cookies (Caddy `forward_auth`).
- `GET /api/health` goes to `runner`; 200 if a small drawing renders.

## app settings (environment)

`CRYPTO_KEY` (required), `MONGODB_URI`, `TRUST_PROXY` (number of proxies),
`LOGIN_ATTEMPTS_PER_IP`. Email is off until `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USERNAME`, `SMTP_PASSWORD` and `SMTP_FROM_ADDRESS` are set;
`NEW_USER_NOTIFY` gets a mail per sign-up and `SYSTEM_EMAIL` the contact form.

## runner

**Executes arbitrary code by design.** Run it read-only, with no internet, no
route to the database, and no capabilities beyond switching user:

```sh
podman run --init --network <internal> --read-only --read-only-tmpfs=false \
  --tmpfs /dev/shm:ro,size=1k --cap-drop all --cap-add SETUID,SETGID,KILL \
  --security-opt no-new-privileges --memory 768m --memory-swap 768m --pids-limit 128 ...
```

Each run gets its own uid and is killed after 10 seconds.
