# Banking QA Automation Framework

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

Reusable test automation framework for a banking domain, built with **Playwright + TypeScript**.
It covers the three layers a payment flow touches: **API**, **web UI** and **database (SQL)**, and runs in **GitHub Actions** behind quality gates.

> Built with AI pair programming. Every design decision is documented below and in [`docs/ESTUDIO.md`](docs/ESTUDIO.md).

## What is tested

The system under test is a small **demo bank** included in the repo (`demo-bank/`): login, accounts, transfers between accounts, a double‑entry ledger and an SQLite database. It ships with the framework so tests are deterministic and CI never depends on a third‑party demo site.

| Layer | Spec | What it proves |
|---|---|---|
| API | `tests/api/auth.spec.ts` | Login, 401 without/with invalid token, no credentials leaked |
| API | `tests/api/accounts.spec.ts` | Response contract, **BOLA/IDOR**: a customer can't read another customer's account |
| API | `tests/api/transfers.spec.ts` | Happy path, boundary values, data-driven validations, daily limit, **idempotency** (no double charge on retry), history |
| DB | `tests/db/ledger-integrity.spec.ts` | Each transfer = 1 debit + 1 credit summing to 0, money stored in cents, rejected transfers leave no trace, global ledger invariant |
| UI | `tests/ui/login.spec.ts` | Login, error message, redirect without session |
| UI | `tests/ui/transfer.spec.ts` | End-to-end transfer with UI ↔ API cross-check, insufficient funds, **double-click doesn't duplicate a payment** |

29 tests, ~3 s locally. Stability check: `--repeat-each=10` → 290/290 passed.

## Architecture

```
demo-bank/            System under test (Node http server + SQLite, no external deps)
src/
  api/bank-api.ts     Typed API client – tests never build URLs by hand
  data/               Test data factory + data-driven case tables
  db/bank-db.ts       Read-only SQL helper for data-integrity assertions
  pages/              Page Objects (login, dashboard, transfer)
  fixtures/index.ts   Playwright fixtures: customer, api, db, pages, loggedInPage
tests/{api,db,ui}/    Specs, grouped by layer = Playwright projects
.github/workflows/    CI with gates + nightly flaky hunt
```

## Key design decisions

1. **Each test creates its own customer** (`customer` fixture → `POST /api/test/customers`, only enabled with `TEST_MODE=true`). No shared data → tests are independent and run fully in parallel.
2. **Fixtures as the platform layer.** A test declares what it needs (`{ api, customer, db }`) and gets it ready; setup lives in one place.
3. **Login via API for UI tests** (`loggedInPage`): token injected into the browser. UI login is tested once in its own spec; every other UI test skips it → faster and less flaky.
4. **Layered pyramid in CI.** Typecheck → API + DB → UI. Cheap feedback first; UI only runs if the backend is healthy.
5. **Verify in the database.** The API saying "201 Created" isn't enough: SQL checks that the ledger balances and no money was created or lost.
6. **Money in integer cents** (0.1 + 0.2 ≠ 0.3 in floating point).
7. **Stable locators**: `getByRole` / `getByLabel` first (also an accessibility signal), `data-testid` when there's no accessible name. No CSS classes, no XPath, no fixed `sleep`.
8. **Flaky test strategy**: web-first assertions and `expect.poll` instead of waits; `retries: 2` only in CI so a test that passes on retry is reported as *flaky* (not hidden); `trace: on-first-retry` for debugging; a nightly job runs everything 5× with no retries to catch flakiness early.
9. **`forbidOnly` in CI**: a forgotten `test.only` fails the pipeline.

## Run it

```bash
npm ci
npx playwright install chromium
npm test              # all suites (starts the demo bank automatically)
npm run test:api      # API only
npm run test:ui       # UI only
npm run test:smoke    # tests tagged @smoke
npm run report        # open the HTML report
npm run bank          # run the demo bank manually → http://localhost:3000 (user: demo / demo123)
```

Requires Node ≥ 22.13 (uses the built-in `node:sqlite`).

## Quality gates (GitHub Actions)

| Gate | Job | Blocks the PR if… |
|---|---|---|
| 1 | Typecheck | TypeScript doesn't compile |
| 2 | API + DB | any business rule or data-integrity test fails |
| 3 | UI | an end-to-end flow fails |
| 4 | Summary | (informative) results + HTML reports as artifacts |

To make gates mandatory: *Settings → Branches → Branch protection rule on `main` → Require status checks* (select Gates 1–3).

## Roadmap

- [ ] Contract testing with a JSON Schema / OpenAPI spec
- [ ] Reconciliation test: compare the bank's ledger with an external statement file
- [ ] Accessibility checks with `@axe-core/playwright`
- [ ] AI agent evals: dataset of payment-support questions + automatic grading of the agent's answers
