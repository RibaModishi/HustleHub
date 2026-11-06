# CI/CD, static analysis, dependency scanning and Docker Compose

This document covers the automated checks that run on every push, what each one means, how
important findings were handled, and how to run the full stack with Docker Compose. The
pipeline is defined in `.github/workflows/ci.yaml`.

## 1. The pipeline

The workflow runs on every push and pull request. It sets `permissions: contents: read` so the
job token can only read the repository, and cancels a superseded run on the same branch [1].
Every third-party action is pinned to a full commit SHA instead of a movable tag, and values
from the workflow are passed to shell scripts through `env:` rather than interpolated into the
script, which are the two practices GitHub recommends against supply-chain and script-injection
attacks [2].

| Job | What it does | Fails the run when |
|---|---|---|
| API unit tests | `npm ci` then `npm run test:unit` on Node 20 (the version in the API image) and Node 24 (what the team develops on) | any test fails |
| Client tests and build | `npm ci`, `npm test` (Vitest), `npm run build` | a test fails or the build fails |
| Static analysis | Semgrep over the whole repository (section 3) | any `WARNING` or `ERROR` finding |
| Dependency scan | `npm audit` for the API and the client (section 4) | a `high` or `critical` vulnerability in production dependencies |
| Docker Compose stack | builds both images, starts API, client and a MongoDB replica set, checks health, then runs both Newman collections (section 5) | a container is unhealthy or any Newman assertion fails |

The matrix builds use GitHub's matrix feature [1]. Test reports (Newman JUnit XML), the
Semgrep reports (JSON and SARIF) and the `npm audit` JSON are uploaded as artifacts on each run.

## 2. Running the same checks locally

```
# API unit tests (no database needed)
cd HustleHub/api && npm ci && npm run test:unit

# Client tests and production build
cd HustleHub/client && npm ci && npm test && npm run build

# Dependency gate (fails on high or critical in production dependencies)
npm audit --omit=dev --audit-level=high        # run inside api/ or client/

# Static analysis (pip install semgrep==1.184.0)
semgrep scan --metrics=off --config p/javascript --config p/nodejs --config p/expressjs \
  --config p/owasp-top-ten --config p/jwt --config p/secrets --config p/dockerfile \
  --config p/docker-compose --config p/github-actions \
  --severity WARNING --severity ERROR --error .
```

The two Newman collections need a running API connected to MongoDB Atlas or another replica
set; see `HustleHub/api/person2-ci-commands.txt` and the Postman section of the README.

## 3. Static analysis (Semgrep)

**Tool and rules.** Semgrep scans the source for known insecure patterns [3]. It was chosen
because it runs from the command line in any repository with no account or token. The rule packs
cover JavaScript, Node.js, Express, the OWASP Top 10, JWT handling and hardcoded secrets, plus
the Dockerfiles, Compose files and workflow file that this pipeline itself adds. A run applies
158 rules to the 88 files tracked in git.

**How the gate works.** Semgrep exits with status 0 even when it reports findings (observed on
a deliberately vulnerable sample, below), so the pipeline passes `--error` to make a finding
fail the job. Both `WARNING` and `ERROR` severities fail it, because most real problems in this
kind of code (reflected output, hardcoded secrets, missing container user) are reported as
`WARNING`.

**What the results were and how they were handled.**

| # | Finding | Where | Decision |
|---|---|---|---|
| 1 | `dockerfile.security.missing-user`: the API container ran as root | `HustleHub/api/Dockerfile` | **Fixed.** Added `USER node` (the unprivileged user the node base image provides). The API only listens on port 4000 and writes no files, so nothing else changed. The next run reported 0 findings, and the full stack job still passed on the non-root image. |
| 2 | `unsafe-add-mask-workflow-command`: the workflow masks generated values with `::add-mask::` | `.github/workflows/ci.yaml` | **Reviewed and suppressed**, with a `nosemgrep` comment that states why [4]. The masked values are a per-run JWT secret and admin password that only protect a database destroyed when the job ends, and anyone able to edit the workflow could read them anyway. Masking keeps them out of the logs, which is the point. |

Final result: **0 findings** on 88 files with 158 rules.

**Check that the scanner and the gate can fail.** A clean result only means something if the tool
can detect problems, so the same rule packs were run on a small file written to be vulnerable
(an Express route that sends `req.query` straight into HTML, a hardcoded JWT secret, and
`eval` on request input). Semgrep reported 5 findings, including the hardcoded JWT secret and
an `ERROR` for `eval`. It did **not** flag a shell command built by string concatenation in the
same file. Static analysis is therefore a useful safety net, not proof that the code is free of
vulnerabilities; it does not replace the manual security review in the README.

**Known limits.**
- Semgrep's Dockerfile parser cannot read the `HEALTHCHECK` line in the API Dockerfile and
  reports a parse note for it. The rest of the file is scanned, and that line was reviewed by hand.
- The client image uses the standard nginx image, whose master process runs as root. The
  worker processes are unprivileged. Switching to an unprivileged nginx image would need the
  container port to change from 80 to 8080.
- The client does not yet send a Content-Security-Policy header. That is tracked separately
  in the handover document.

## 4. Dependency vulnerability scan

`npm audit` compares the lockfile with the npm advisory database [5]. Using components with
known vulnerabilities is a recognised top-ten web risk [6].

**Policy.** The pipeline fails on a `high` or `critical` vulnerability in **production**
dependencies (`npm audit --omit=dev --audit-level=high`), because those are what ships in the
containers. Test tooling (`newman`, `vitest`) is reported in the job summary but does not fail
the run: it is not installed in the API image (`npm ci --omit=dev`) and the client image only
copies the built `dist/` files.

**Vulnerabilities found and fixed.** The first scan found 4 problems in the API's production
dependencies, all inside Express's own dependency tree:

| Package | Severity | Issue | Fix |
|---|---|---|---|
| `proxy-addr` | critical | IP spoofing via IPv4-mapped IPv6 trust subnet | lockfile update |
| `body-parser` | high | denial of service via trailing bytes after a compressed body | lockfile update |
| `qs` | moderate | uncaught `TypeError` (denial of service) in `qs.stringify` | lockfile update |
| `ip-address` | moderate | quadratic-time matching on long input | lockfile update |

These were fixed with `npm audit fix --package-lock-only`, which changes only
`package-lock.json` (no `package.json` change), and all API unit tests still pass. The client had
one moderate finding in `vite` (`server.fs.deny` bypass), fixed the same way (6.4.4 to 6.4.5).
Both applications now report **0 vulnerabilities in production dependencies**.

**Accepted risk (test tooling only).** These remain and are reported on every run:

| Where | Packages | Why it is not fixed |
|---|---|---|
| API (`newman`) | 19 findings: 1 critical (`handlebars`), 12 high, 6 moderate | the only fix npm offers is a breaking change to the Newman test runner |
| Client (`vitest`) | 3 findings: 2 critical (`vitest`, `tinypool`), 1 moderate | the fix is a breaking major upgrade of the test framework |

They only matter if an attacker can control the inputs to the test runner on a developer
machine or CI runner, and they never reach a running container. They should be revisited after
submission when the test runners can be upgraded and re-tested.

**Check that the gate can fail.** Running the same command on the API lockfile from before the
fix exits with status 1 (4 production vulnerabilities); on the fixed lockfile it exits 0.

**Caveat.** The advisory database changes over time, so a newly published advisory can turn this
job red without any code change. That is the intended behaviour of the gate.

## 5. Docker Compose

Compose starts the API and the client together, with health checks and a start order [7].

```
cd HustleHub
cp .env.example .env          # fill in MONGO_URI and JWT_SECRET
docker compose up --build --wait
```

Then open `http://localhost:5173`. Stop it with `docker compose down`.

| Service | Image | Host port | Health check | Starts after |
|---|---|---|---|---|
| `api` | built from `api/Dockerfile` (Node 20, non-root) | 4000 | `GET /health` returns 200 | nothing |
| `client` | built from `client/Dockerfile` (Vite build served by nginx) | 5173 (container port 80) | `GET /` returns 200 | `api` healthy |

The client waits for the API with `depends_on` and `condition: service_healthy`, which is how
Compose orders startup by health rather than only by container start [8]. Configuration reaches
the containers only through the environment: `.env` is git-ignored and is excluded from the API
image by `.dockerignore`, and `MONGO_URI` and `JWT_SECRET` are marked required so a missing value
stops Compose with a clear message. `VITE_API_URL` is a build argument for the client because
Vite bakes it into the browser bundle, so it must be an address the browser can reach.

`MONGO_URI` must point at MongoDB Atlas or another replica set. Bookings and cancellations use
database transactions, which a plain single-node MongoDB does not support.

**CI-only database.** `docker-compose.ci.yml` adds a throwaway single-node MongoDB replica set so
the pipeline can start the whole stack without Atlas credentials. It is not for real use.

**Not covered.** The Compose setup runs the API over plain HTTP (`USE_HTTPS=false`). HTTPS with
certificates is supported by the API but is not wired into Compose.

## 6. Evidence

Pipeline run on the team repository, branch `ci/part3-pipeline`, 6 November 2026:
<https://github.com/EMGPRS/insy7314-2026-insy7314-poe-classroom-maluleke-khensani/actions/runs/42182863282>

| Check | Result |
|---|---|
| API unit tests, Node 20 and Node 24 | passed (26 tests each) |
| Client tests and build | passed (16 tests, production build succeeds) |
| Static analysis (Semgrep) | passed: 0 findings, 158 rules, 88 files |
| Dependency scan, API and client | passed: 0 high or critical in production dependencies |
| Docker Compose stack | api, client and mongo all `healthy`; health endpoint returns `{"status":"OK"}`; client serves the app with `X-Content-Type-Options: nosniff` |
| Newman, full-flow collection | 103 requests, 175 assertions, 0 failed |
| Newman, RBAC and validation denials (with an admin account) | 72 requests, 279 assertions, 0 failed |

Earlier runs on the same branch show the pipeline failing for the right reason: run
`42181976152` failed the Semgrep job on finding 1 above, and run `42182300859` passed after the fix.

## References

[1] GitHub, "Workflow syntax for GitHub Actions," *GitHub Docs*. [Online]. Available:
https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax.
[Accessed: 6 Nov. 2026].

[2] GitHub, "Secure use reference," *GitHub Docs*. [Online]. Available:
https://docs.github.com/en/actions/reference/security/secure-use. [Accessed: 6 Nov. 2026].

[3] Semgrep, Inc., "Local scans with Semgrep," *Semgrep Documentation*. [Online]. Available:
https://semgrep.dev/docs/getting-started/cli. [Accessed: 6 Nov. 2026].

[4] Semgrep, Inc., "Ignore files, folders, and code," *Semgrep Documentation*. [Online].
Available: https://semgrep.dev/docs/ignoring-files-folders-code. [Accessed: 6 Nov. 2026].

[5] npm, Inc., "npm-audit," *npm Docs*. [Online]. Available:
https://docs.npmjs.com/cli/v11/commands/npm-audit. [Accessed: 6 Nov. 2026].

[6] OWASP Top 10 Team, "A06 Vulnerable and Outdated Components," *OWASP Top 10:2021*.
[Online]. Available: https://top10.owasp.org/2021/A06_2021-Vulnerable_and_Outdated_Components.
[Accessed: 6 Nov. 2026].

[7] Docker, Inc., "Docker Compose," *Docker Docs*. [Online]. Available:
https://docs.docker.com/compose/. [Accessed: 6 Nov. 2026].

[8] Docker, Inc., "Control startup and shutdown order in Compose," *Docker Docs*. [Online].
Available: https://docs.docker.com/compose/how-tos/startup-order/. [Accessed: 6 Nov. 2026].
