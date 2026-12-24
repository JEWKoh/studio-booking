# Run it locally

You need Python 3.12 or later (the Django backend does not run on Python 3.11), Node 24 and npm, and `curl`. It works on macOS and Linux and is not tested on Windows. The first start creates a virtual environment, installs the hash-pinned requirements and builds the Angular app, which takes a few minutes and needs network access.

```bash
scripts/run-local.sh
```

With no argument the script runs `run`. The older name `up` still works and does the same; `e2e.yml` uses it. The real subcommands are `run`, `up`, `down` and `reset`.

`run` does these steps and stops with the name of the step if one fails:

1. checks the tools and the backend files;
2. creates a virtual environment in `.local/venv` and installs `backend/requirements.txt` with `--require-hashes`;
3. generates the secrets into `.local/run.env` (git ignored, mode 600);
4. builds the Angular app (`npm ci --ignore-scripts`, `npm run build`);
5. migrates the database and, only when `backend/.local/db.sqlite3` does not exist yet, seeds it with fake data;
6. starts Django, which serves the built app and the API on one address, and waits up to 20 seconds for `/api/v1/health/`.

Then open `http://127.0.0.1:8000/` (the port is 8000 unless you set `PORT`). The script prints the staff login for `http://127.0.0.1:8000/admin/`: user `staff`, and a password that the script generated into `.local/run.env` as `DJANGO_ADMIN_PASSWORD`. Read it from that file or from the output of `run`. It is never committed and never written to the server log. All data is fake.

```bash
scripts/run-local.sh down    # stop the server; the database and the bookings stay
scripts/run-local.sh reset   # ask, then delete .local/ and backend/.local/ (secrets, virtual environment, log, database)
```

`run` after `down` keeps the bookings made in between, because it seeds only a new database. After `reset`, `run` makes new secrets and a new database. The script serves plain HTTP on 127.0.0.1, so it switches the HTTPS-only settings off for this run only (D-38).

## The demo build (GitHub Pages)

The same app is built as a static demo for `https://jewkoh.github.io/studio-booking/` by `pages.yml`. To build it yourself: `cd frontend && npm ci && npm run build:demo`. It differs from the real build in these ways:

- there is no Django: `DemoBookingApi` keeps bookings in your browser (local storage);
- no throttles, no concurrency protection and no Content-Security-Policy header, so it cannot show those;
- the clock is fixed: the first bookable day is 31 December 2026 and the cutoff is `PAGES_CUTOFF_DAY` 2026-12-28 (D-118).

More: [LIMITATIONS.md](LIMITATIONS.md), [TESTING.md](TESTING.md).
