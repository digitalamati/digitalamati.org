# digitalamati.org (self-hosted)

The Digital Amati site and AmatiML console, without the old login system.

- `site/` static pages, served by any web server. `/console/` posts programs to `/api/render`.
- `runner/` container that runs submitted AmatiML programs and returns SVG.

The original GitHub Pages site is on the `gh-pages` branch.

**`runner/` executes arbitrary code by design.** Run it as below: read-only, no
internet, no capabilities beyond switching user, with memory and process limits.
Each run gets its own uid and is killed after 10 seconds.

```sh
podman build -t amati-runner runner
podman network create --internal amati
podman run --init --network amati --read-only --read-only-tmpfs=false \
  --tmpfs /dev/shm:ro,size=1k --cap-drop all --cap-add SETUID,SETGID,KILL \
  --security-opt no-new-privileges --memory 1g --memory-swap 1g --pids-limit 128 \
  --name amati-runner amati-runner
```

`GET /api/health` renders a small drawing and returns 200 if the engine works.
