# HustleHub+

HustleHub+ is a MERN freelance marketplace for clients and freelancers [1]–[4]. Part 2 connects the React client to the Express API and MongoDB through Mongoose: users can register and sign in, freelancers publish gigs, clients book them, and income is tracked [2], [3], [5]. Part 3 adds a tax estimate on freelancer income, structured JSON logs shipped to Grafana Cloud Loki, per-account login lockout, and an API Docker image [13]–[19].

## Table of Contents

- [Video Demo](#video-demo)
- [Features](#features)
- [How the marketplace works](#how-the-marketplace-works)
- [Architecture](#architecture)
- [Requirements](#requirements)
- [Setup](#setup)
  - [1. Configure and start the API](#1-configure-and-start-the-api)
  - [2. Configure and start the React client](#2-configure-and-start-the-react-client)
  - [3. Use the application](#3-use-the-application)
- [Application Screenshots](#application-screenshots)
- [API summary](#api-summary)
  - [RBAC matrix](#rbac-matrix)
- [Testing](#testing)
  - [Frontend](#frontend)
  - [Backend API with Postman and Newman](#backend-api-with-postman-and-newman)
- [CI/CD and DevSecOps](#ci/cd-and-devsecops)
- [Final security review](#final-security-review)
- [Part 3: tax, logging, lockout and Docker](#part-3-tax-logging-lockout-and-docker)
- [References](#references)

## Video Demo
[Watch the HustleHub+ demonstration video](https://www.youtube.com/watch?v=lKeUEDBZFq4)

## Features

- Registration and login with bcrypt password hashing and JWT authentication [6]–[8], [23].
- Client and freelancer roles; admin accounts are created through the seed configuration and cannot self-register.
- Public gig browsing and freelancer-only gig creation, editing, and deletion. The API checks ownership before changes.
- Client-only bookings, with booking and transaction records created together.
- Role-aware booking lists and allowed status changes. Cancellations create a refund record.
- Freelancer income totals calculated from payment and refund transactions, with an illustrative tax estimate on net income [13].
- Category-matched local artwork is assigned to new gigs and shown for older gigs without an image; freelancers can preview it while creating or editing a listing [27].
- Input validation and trimming, safe JSON errors, Helmet security headers and CSP, and API, login, registration, and booking rate limits [9]–[11].
- Responsive React interface built with Vite, inline API error messages, session-scoped JWT storage, and automated frontend rendering/search tests [3], [12].
- Structured JSON logs for login, bookings, transactions and errors, optionally pushed to Grafana Cloud Loki [14]–[16], [28].
- Per-account login lockout after repeated failed passwords, in addition to per-IP rate limits [11], [17], [18].
- API container image for Compose and CI [19].

Payments are simulated. No card or bank details are collected. The tax figure is an estimate, not tax advice [13].

## How the marketplace works

- A **freelancer** publishes a service listing (gig), then manages bookings for that service and sees income recorded from completed/active payment transactions.
- A **client** browses those services, books one, and sees the booking and simulated payment under **My Bookings**.
- In this Part 2 build, clients do not publish gigs or advertise jobs. The app is a service marketplace: freelancers offer work and clients hire them.

## Architecture

<img width="1652" height="902" alt="image" src="https://github.com/user-attachments/assets/844dade8-7091-45a6-a94e-701697b79939" />


## Requirements

- Node.js 20.19 or newer and npm [4].
- A MongoDB Atlas database or another MongoDB replica set. Booking and transaction writes use a MongoDB transaction, which requires replica-set support; a standalone local MongoDB server is not sufficient [1], [21].
- The API's npm install includes Newman for the Postman collections [25], [26].

## Setup

### 1. Configure and start the API

```powershell
cd api
npm install
Copy-Item .env.example .env
```

Set `MONGO_URI` to your database connection string and `JWT_SECRET` to a private random secret of at least 32 bytes. Keep `.env` private and out of Git [20]. Set `CLIENT_ORIGIN=http://localhost:5173` for local development.

Optional Grafana Cloud Loki (leave empty in CI). Never commit the token [14], [15], [28]:

```
GRAFANA_LOKI_URL=https://<loki-host>/loki/api/v1/push
GRAFANA_LOKI_USER=<numeric instance id>
GRAFANA_LOKI_TOKEN=
```

For local HTTPS (recommended for the Part 1 security requirement), create a development certificate and use it in `.env`:

```powershell
npm run certs
```

Set `USE_HTTPS=true`, `SSL_KEY_PATH=./certs/key.pem`, and `SSL_CERT_PATH=./certs/cert.pem`. The self-signed certificate is for local development only; trust it in your browser/Postman before using the API.

Start the API:

```powershell
npm start
```

The API listens on port 4000 by default. Check `http://localhost:4000/health` (or `https://localhost:4000/health` when HTTPS is enabled).

Optional: create sample users, gigs, bookings and transaction records for a walkthrough:

```powershell
npm run seed
```

Seeded users use the password printed by the seed script. The default demo password is intended only for a local demo; set `SEED_DEMO_PASSWORD` in `.env` before seeding if you want a different password.

### 2. Configure and start the React client

In another terminal:

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

The Vite client is at `http://localhost:5173`. `VITE_API_URL` defaults to `http://localhost:4000`; set it to `https://localhost:4000` if the API is running with HTTPS. Restart Vite after changing environment variables.

### 3. Use the application

1. Register as a client or freelancer, then sign in.
2. As a freelancer, publish a gig and open the dashboard to see gigs, bookings, and income.
3. As a client, browse gigs, open a listing, confirm the simulated booking, and view the booking and payment transaction under **My Bookings**.
4. A freelancer can confirm or complete their own bookings. A client or freelancer can cancel an eligible booking; cancellation adds a refund transaction.

## Application Screenshots

The screenshots below show the main HustleHub+ user flows for Part 2.

###  Launch Page
All type of users are able to see the launch page

<img width="959" height="416" alt="image" src="https://github.com/user-attachments/assets/fe7c47be-ecd3-461f-97c5-a289d7ee468e" />


### Login and registration

Users can create an account or log in to access the application.

**Registration page**

<img width="959" height="413" alt="image" src="https://github.com/user-attachments/assets/eea30adf-8206-4626-86aa-6d96b4872cdf" />

**Login Page**

<img width="959" height="413" alt="image" src="https://github.com/user-attachments/assets/914bd38e-81ee-4a9f-9e20-3e01d66e230f" />


### Freelancer dashboard with Tax income chart

The Income dashboard shows booking income, an estimated tax amount, and take-home income. The estimate uses the 2026/2027 tax rates and is for planning only.

<img width="479" height="398" alt="image" src="https://github.com/user-attachments/assets/66577a01-0c2f-4ee2-877d-36974c9e677d" />



### Create and manage a gig

Freelancers can create a gig with a title, description, price, and category, then view or update their own listings.

<img width="896" height="401" alt="image" src="https://github.com/user-attachments/assets/c1a519df-1be4-4396-a0b3-e0f2773a9bf3" />


### Browse available gigs

Clients can browse available freelancer gigs and view details before booking.

<img width="498" height="412" alt="image" src="https://github.com/user-attachments/assets/28a33749-3110-4b2a-95f6-3d04e1cf8a0d" />


### Booking confirmation

Clients can initiate a booking. Payments are simulated; no real payment details are collected.

<img width="485" height="317" alt="image" src="https://github.com/user-attachments/assets/78d5d29a-7cab-4c36-8965-74e3f0bb8d30" />


### Bookings and transactions

Clients and freelancers can view their related bookings. Each booking creates an associated transaction record.

<img width="482" height="301" alt="image" src="https://github.com/user-attachments/assets/9458f9c3-a80d-42fd-b771-731796c5fa56" />


### Freelancer income

Freelancers can review income recorded from bookings associated with their gigs.

<img width="921" height="404" alt="image" src="https://github.com/user-attachments/assets/c8bc8e54-bfa3-424c-a0e0-0987d654a93c" />


## API summary

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a client or freelancer |
| `POST` | `/api/auth/login` | Public | Sign in and receive a JWT |
| `GET` | `/api/auth/me` | JWT | Current account profile |
| `GET` | `/api/gigs` | Public | Browse listings |
| `GET` | `/api/gigs/:id` | Public | View one listing |
| `POST` | `/api/gigs` | Freelancer JWT | Create a listing |
| `PUT` / `DELETE` | `/api/gigs/:id` | Owner freelancer JWT (admin may moderate) | Update or delete a listing |
| `POST` | `/api/bookings` | Client JWT | Book a gig; creates a payment transaction |
| `GET` | `/api/bookings` | Client or freelancer JWT | List bookings involving the current user |
| `PUT` | `/api/bookings/:id/status` | Client or freelancer JWT | Change status when permitted by the booking workflow |
| `GET` | `/api/transactions` | Client or freelancer JWT | List the current user's transactions |
| `GET` | `/api/transactions/income` | Freelancer JWT | Payment, refund, and net income totals |

Protected requests use `Authorization: Bearer <token>`. The server obtains account roles and record ownership from MongoDB, not request fields. Self-registration accepts only `client` and `freelancer` roles.

### RBAC matrix

| Endpoint/action | Guest | Client | Freelancer | Admin |
|---|---|---|---|---|
| Register / sign in | Allowed | Allowed | Allowed | Sign in only; admin is seeded |
| View profile | Denied | Own profile | Own profile | Own profile |
| Browse/view gigs | Allowed | Allowed | Allowed | Allowed |
| Create gig | Denied | Denied | Allowed | Denied |
| Update/delete gig | Denied | Denied | Own gigs only | Any gig for moderation |
| Create booking | Denied | Allowed | Denied | Denied |
| List bookings | Denied | Own client bookings | Bookings on own gigs | Denied |
| Change booking status | Denied | Own booking, permitted transitions | Booking on own gig, permitted transitions | Denied |
| List transactions | Denied | Own transactions | Own transactions | Denied |
| View income | Denied | Denied | Own income | Denied |


## Testing

### Frontend

```powershell
cd client
npm test
npm run build
```

The Vitest suite checks that marketplace listings render and that search filters listings.

Category artwork mapping and image-load fallbacks are covered by `gigArtwork.test.js` and `GigArtwork.test.jsx`.

#### Image example of Newman test running:
Ran the frontend automated tests with Vitest. All three test files passed, with 14 tests passing and zero failures. They check gig artwork data, the GigArtwork component, and the Browse page.

<img width="665" height="338" alt="image" src="https://github.com/user-attachments/assets/ace95a67-a7e8-4ead-b9a8-3e59b636d2ce" />



### Backend API with Postman and Newman

Start the API and configure its database first. From `api/`:

```powershell
npm test
npm run test:rbac
```

The first collection covers successful and invalid auth, gigs, bookings, transactions, income, security headers, and rate limits. It deliberately exhausts the general API rate limit in its final request to verify rate-limiting protection.

#### First Postman collection: RBAC, ownership, and validation collection

- **Collection:** HustleHub+ API - Part 2 RBAC, ownership and validation denials
- **Runner:** Postman Collection Runner (not Newman)
- **Result:** 274 passed, 0 failed, 0 skipped
- **Iterations:** 1
- **Duration:** 8.414 seconds
- **Evidence:** <img width="701" height="403" alt="image" src="https://github.com/user-attachments/assets/d700d36a-7966-4f66-a593-3b12cf1b104e" />


#### Second Postman collection HustleHub+ API - Part 2 full flow

- **Collection:** HustleHub+ API - Part 2 full flow
- **Runner:** Postman Collection Runner (not Newman)
- **Result:** 175 passed, 0 failed, 0 skipped
- **Evidence:** <img width="698" height="404" alt="image" src="https://github.com/user-attachments/assets/9d6f0e9c-a2d5-4f6c-afc8-348d366ab44a" />

This is a successful Part 2 full flow collection run in Postman.

Clean test accounts created by the collections with:

```powershell
node test-models.js --cleanup
```

Mongoose model validation checks can be run with `npm run test:models`; they create temporary test records unless run with `--cleanup`.

Category artwork mappings can be checked without a database using `npm run test:artwork`.

## CI/CD and DevSecOps

The GitHub Actions workflow runs on every push and pull request. It installs dependencies, runs the API unit tests on Node.js 20 and 24, runs the frontend tests and production build, performs static analysis and production dependency checks, then builds and health-checks the Docker Compose stack. The stack job also runs both Newman collections. A failing test, build, scan, health check, or Newman assertion fails its workflow job [29].

Static analysis uses Semgrep to check JavaScript, Express, security rules, Docker files, Compose files, and the workflow configuration. The latest documented run reports zero findings after the API container was changed to run as the unprivileged `node` user. A reviewed workflow finding and the scan limitations are documented in [CI/CD and DevSecOps details](HustleHub/docs/ci-cd.md) .

The dependency check uses `npm audit` and fails for high or critical vulnerabilities in production dependencies. The latest documented run reports none; findings in test-only tools are described in the CI/CD notes [30].

The documented GitHub Actions run completed the API and frontend checks, Semgrep and dependency scans, Docker Compose health checks, and both Newman collections successfully: [View the CI run](https://github.com/EMGPRS/insy7314-2026-insy7314-poe-classroom-maluleke-khensani/actions/runs/42183775088). Detailed pipeline configuration, scan decisions, limitations, and results are in [CI/CD and DevSecOps details](HustleHub/docs/ci-cd.md) [31], [32].

### Final security review

| Threat | Protection in HustleHub | Limitation |
|---|---|---|
| Injection | Validation checks input types, lengths and IDs; gig updates accept only approved fields. Database query fields are set by the API [37]. | Protection depends on these validators and field allowlists being applied to new endpoints too. |
| XSS | React displays user text as text, rather than inserting it as raw HTML. The API also sets a restrictive CSP [10], [38]. | The frontend served by Nginx does not set its own CSP. |
| Authentication weaknesses | Passwords are bcrypt-hashed. The API uses expiring JWTs, refresh-token rotation and reuse detection, generic login errors, and account lockout [7], [17], [23]. | Tokens are stored in `sessionStorage`, so scripts running in the page could access them. |
| Access control | The API checks roles from the database and checks ownership of gigs, bookings and transactions on protected requests [39]. | Hiding buttons in the frontend is not an access-control measure; the API checks enforce permissions. |
| Other protections | Rate limits, restricted CORS, Helmet headers, database transactions, and redaction of secrets in logs add protection [9], [11], [21]. | The project is an academic demonstration and has not had a professional penetration test. |

## Part 3: tax, logging, lockout and Docker

`GET /api/transactions/income` (freelancer JWT) returns payment, refund, and net-income totals, plus an estimated tax amount and take-home amount. The estimate applies the South African 2026/2027 individual progressive tax brackets, then subtracts the primary rebate of R17,820 and floors the result at zero [13]. It treats the freelancer’s net booking income in the system as their only taxable income; it does not account for other income, deductions, or age-related rebates. The API currently calculates net income from all recorded transactions, so the tax year identifies the rates used, not a date-filtered income period. This is a planning estimate, not tax advice. [13].

Login, booking, payment, refund, income and error events are written as one JSON line each. Passwords, JWTs and database URIs are redacted before a line is printed or shipped [16]. When `GRAFANA_LOKI_URL`, `GRAFANA_LOKI_USER` and `GRAFANA_LOKI_TOKEN` are set, the same line is POSTed to Grafana Loki with Basic authentication [14], [15], [28]. Labels are `app=hustlehub-api` and `type=<event>`. A Loki failure does not fail the HTTP request.

Grafana Cloud Explore for `{app="hustlehub-api"}` (4 Nov. 2026), including `booking.created`, `transaction.payment`, `login.success` and the failed-login error line:

![Grafana Explore query {app="hustlehub-api"}](HustleHub/docs/grafana/01-grafana-explore-query.png)

![Grafana Cloud logs for booking and login events](HustleHub/docs/grafana/02-grafana-logs-booking-and-login.png)

The API image is `HustleHub/api/Dockerfile` (Node 20, `npm ci --omit=dev`, health check on `/health`) [19]. From `HustleHub/api`:

```powershell
docker build -t hustlehub-api .
npm run test:unit
```

Unit tests do not need Grafana credentials. Do not put Loki tokens in GitHub Actions.

## References

[1] MongoDB, Inc., "MongoDB Manual," MongoDB Documentation. [Online]. Available: https://www.mongodb.com/docs/manual/. [Accessed: 4 Nov. 2026].

[2] OpenJS Foundation, "Express — Node.js web application framework," Express. [Online]. Available: https://expressjs.com/. [Accessed: 4 Nov. 2026].

[3] Meta Platforms, Inc., "React," React Documentation. [Online]. Available: https://react.dev/. [Accessed: 4 Nov. 2026].

[4] OpenJS Foundation, "Node.js documentation," Node.js. [Online]. Available: https://nodejs.org/docs/latest/api/. [Accessed: 4 Nov. 2026].

[5] MongoDB, Inc., "Mongoose Guides," Mongoose. [Online]. Available: https://mongoosejs.com/docs/guide.html. [Accessed: 4 Nov. 2026].

[6] S. Bakke et al., "bcrypt," npm. [Online]. Available: https://www.npmjs.com/package/bcrypt. [Accessed: 4 Nov. 2026].

[7] M. Jones, J. Bradley, and N. Sakimura, "JSON Web Token (JWT)," RFC 7519, IETF, May 2015. [Online]. Available: https://www.rfc-editor.org/rfc/rfc7519. [Accessed: 4 Nov. 2026].

[8] Auth0, "jsonwebtoken," GitHub. [Online]. Available: https://github.com/auth0/node-jsonwebtoken. [Accessed: 4 Nov. 2026].

[9] A. Casasnovas et al., "Helmet," Helmet. [Online]. Available: https://helmetjs.github.io/. [Accessed: 4 Nov. 2026].

[10] MDN contributors, "Content Security Policy (CSP)," MDN Web Docs. [Online]. Available: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP. [Accessed: 4 Nov. 2026].

[11] N. Sooter et al., "express-rate-limit," express-rate-limit documentation. [Online]. Available: https://express-rate-limit.github.io/express-rate-limit/. [Accessed: 4 Nov. 2026].

[12] VoidZero Inc., "Vite," Vite Documentation. [Online]. Available: https://vite.dev/guide/. [Accessed: 4 Nov. 2026].

[13] South African Revenue Service, “Rates of Tax for Individuals,” SARS. [Online]. Available: https://www.sars.gov.za/tax-rates/income-tax/rates-of-tax-for-individuals/. [Accessed: 7 Nov. 2026]..

[14] Grafana Labs, "Loki HTTP API," Grafana Loki documentation. [Online]. Available: https://grafana.com/docs/loki/latest/reference/loki-http-api/. [Accessed: 4 Nov. 2026].

[15] Grafana Labs, "Grafana Cloud documentation," Grafana Cloud. [Online]. Available: https://grafana.com/docs/grafana-cloud/. [Accessed: 4 Nov. 2026].

[16] OWASP Foundation, "Logging Cheat Sheet," OWASP Cheat Sheet Series. [Online]. Available: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html. [Accessed: 4 Nov. 2026].

[17] OWASP Foundation, "Authentication Cheat Sheet," OWASP Cheat Sheet Series. [Online]. Available: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html. [Accessed: 4 Nov. 2026].

[18] R. Fielding, Ed., "Additional HTTP Status Codes," RFC 6585, IETF, Apr. 2012. [Online]. Available: https://www.rfc-editor.org/rfc/rfc6585. [Accessed: 4 Nov. 2026].

[19] Docker Inc., "Dockerfile reference," Docker Documentation. [Online]. Available: https://docs.docker.com/reference/dockerfile/. [Accessed: 4 Nov. 2026].

[20] motdotla, "dotenv," GitHub. [Online]. Available: https://github.com/motdotla/dotenv. [Accessed: 4 Nov. 2026].

[21] MongoDB, Inc., "Transactions," MongoDB Manual. [Online]. Available: https://www.mongodb.com/docs/manual/core/transactions/. [Accessed: 4 Nov. 2026].

[22] Express.js, "cors," GitHub. [Online]. Available: https://github.com/expressjs/cors. [Accessed: 4 Nov. 2026].

[23] OWASP Foundation, "Password Storage Cheat Sheet," OWASP Cheat Sheet Series. [Online]. Available: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html. [Accessed: 4 Nov. 2026].

[24] MDN contributors, "Authorization," MDN Web Docs. [Online]. Available: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Authorization. [Accessed: 4 Nov. 2026].

[25] Postman, Inc., "Newman," GitHub. [Online]. Available: https://github.com/postmanlabs/newman. [Accessed: 4 Nov. 2026].

[26] Postman, Inc., "Postman API Platform," Postman. [Online]. Available: https://www.postman.com/. [Accessed: 4 Nov. 2026].

[27] Unsplash, "Unsplash License," Unsplash. [Online]. Available: https://unsplash.com/license. [Accessed: 4 Nov. 2026].

[28] J. Reschke, "The 'Basic' HTTP Authentication Scheme," RFC 7617, IETF, Sept. 2015. [Online]. Available: https://www.rfc-editor.org/rfc/rfc7617. [Accessed: 4 Nov. 2026].

[29] GitHub, "Workflow syntax for GitHub Actions," GitHub Docs. [Online]. Available: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax. [Accessed: 6 Nov. 2026].

[30] OWASP Top 10 Team, "A06 Vulnerable and Outdated Components," OWASP Top 10:2021. [Online]. Available: https://top10.owasp.org/2021/A06_2021-Vulnerable_and_Outdated_Components. [Accessed: 6 Nov. 2026].

[31] Docker, Inc., "Docker Compose," Docker Docs. [Online]. Available: https://docs.docker.com/compose/. [Accessed: 6 Nov. 2026].

[32] Docker, Inc., "Control startup and shutdown order in Compose," Docker Docs. [Online]. Available: https://docs.docker.com/compose/how-tos/startup-order/. [Accessed: 6 Nov. 2026].
