# Codebase Quality Audit Report

Date: 2026-11-30 · Branch: `feat/i18n-sales-cash-refunds-payouts` (uncommitted working tree, stacked on PR 40)

## A. Executive Summary

**Overall health: good.** The monorepo (Spring Boot API, React admin portal, two Flutter apps with a shared Dart package, Terraform/Ansible/Helm/Argo CD) is consistently structured, well tested at the API level, and free of the classic high-risk patterns: no SQL built from user input, no secrets in git, no raw HTML injection in the web client, every non-public endpoint checks the caller's role, and containers run as non-root users.

**Major issues found**

1. **Staff sign-in had no rate limit** (High, fixed). Customer sign-in was limited per client address, but staff `/auth/login`, `/auth/mfa/verify`, `/auth/mfa/resend`, `/auth/password/forgot` and `/auth/password/reset` were not. Sellers and inventory managers sign in with a password only, so their passwords could be guessed at full speed.
2. **The committed OpenAPI contract was out of date** (Medium, fixed). The language endpoint added in PR 40 was missing, so `OpenApiContractTest` failed: the backend suite was red at baseline (122 of 123 passing).
3. **The rate limiter trusts the first `X-Forwarded-For` entry** (High, documented, needs an infrastructure decision). A caller can send a different fake address each time and bypass every per-address limit.
4. **Duplicated logic in the admin portal** (Medium, fixed). The same enum code lists appeared in 17 files, tab handling in 11 pages, query-filter helpers in 4 pages, a month label in 3 files and a locale rule in 2 places. Two tabbed pages (Settings, Inventory) rendered a blank page for an unknown or unauthorised `?tab=`.
5. **Vulnerable dependencies** (High, partly fixed). `react-router-dom` 6.28.0 had 3 high advisories, fixed by the 6.30.6 patch. `vite` 5.4.11 and ESLint tooling were patched within their majors. What remains needs major upgrades (section H).
6. **No Content-Security-Policy on the admin portal** (Medium, documented). The session token lives in `localStorage`, so a CSP is the main defence if an XSS ever appears.

**Improvements implemented:** a staff auth rate limit with a regression test, the contract fix, client-address parsing consolidated into one helper, auth-specific 429 messages, 7 duplicated code patterns consolidated in the admin portal, the tab bug fixed, safer support-attachment viewing, and dependency patches. The full English/French translation of the admin portal was also completed (separate work, same working tree).

## B. Audit Statistics

| Measure | Value |
|---|---|
| Source files in scope | 229 admin web (TS/TSX), 532 backend Java (49 controllers, 41 repositories), 34 SQL migrations, 237 Dart (seller 134, customer 72, core 31), 60 infra/deploy files |
| Files read in full | ~190: the 188 admin web files changed in this working tree, plus 8 backend files (AuthController, AuthService, CustomerAuthController, PublicCatalogueController, SearchRateLimiter, ClientAddress, SupportService, SupportController) and the admin Dockerfile, nginx and runtime-config scripts |
| Files inspected by automated scans only | All other backend, Flutter and infra files (auth coverage of every request mapping, SQL concatenation, secret patterns, git-tracked state/key files, container users, cleartext flags, raw HTML, storage, `window.open`, untranslated text) |
| Duplicated implementations identified | 8 (see section C) |
| Duplicated implementations consolidated | 7 |
| Code quality issues identified | 17 |
| Issues fixed | 11 |
| Security issues identified | 7 (2 fixed, 1 partly fixed, 4 documented) |
| Performance improvements | 0 measured (none justified by evidence; see section F) |
| Tests added / modified | 1 added (`staffSignInIsLimitedPerClientAddress`), 1 helper modified (`staffToken` uses its own client address per sign-in; no assertion weakened) |
| Unused dependencies removed | 0 (none found); 5 dead admin utility modules deleted (`utils/cash.ts`, `earnings.ts`, `loyalty.ts`, `paymentStatus.ts`, `refunds.ts`) |

## C. Issues Identified

| Issue | Location | Severity | Description | Resolution |
|---|---|---|---|---|
| Staff auth not rate-limited | `backend/.../controller/auth/AuthController.java` | High | Login, MFA verify/resend and password forgot/reset had no limit; password guessing unbounded for non-MFA roles | **Fixed**: 20 calls per client address per minute, same Redis limiter as customer auth; regression test added |
| Limiter trusts client-controlled address | `service/customer/ClientAddress.java` | High | Uses the first `X-Forwarded-For` value, which the caller sets; rotating fake values bypasses every per-address limit | **Documented** (H.1): the correct entry depends on the trusted proxy hops (OCI load balancer, Traefik) |
| OpenAPI contract out of date | `packages/api-contracts/openapi.yaml` | Medium | `PUT /auth/me/language` missing; `OpenApiContractTest` failing at baseline | **Fixed**: regenerated with the test's `UPDATE_OPENAPI=true` path; the diff is exactly that endpoint and `LanguageRequest` |
| Wrong 429 message on sign-in | `service/search/SearchRateLimiter.java`, `CustomerAuthController.java` | Low | Customers throttled at sign-in were told "Too many searches" | **Fixed**: `TOO_MANY_ATTEMPTS` message for auth endpoints |
| Duplicated client-address parsing | `controller/catalogue/PublicCatalogueController.java` | Low | Re-implemented `ClientAddress.of` inline | **Fixed**: uses `ClientAddress.of` |
| Vulnerable router | `apps/admin-web/package.json` | High | `react-router-dom` 6.28.0: 3 high advisories | **Fixed**: 6.30.6 (same major) |
| Vulnerable dev tooling | `apps/admin-web/package.json` | Medium | vite 5.4.11 (dev server), eslint 9.15, typescript-eslint 8.16 | **Partly fixed**: vite 5.4.21, eslint 9.39.5, typescript-eslint 8.74.0; remaining advisories need majors (H.3) |
| No Content-Security-Policy | `apps/admin-web/docker/security-headers.conf` | Medium | Token in `localStorage`; no CSP to contain an XSS | **Documented** (H.2) |
| Support attachments opened as same-origin blob | `pages/notifications/SupportTab.tsx` | Low | Uploaded files opened as `blob:` on the portal origin; the URL was never revoked (leak). The server allowlists PDF/JPEG/PNG/WebP, so not exploitable today | **Fixed**: only those types open in a tab, anything else downloads; blob URL revoked |
| Blank page for unknown `?tab=` | `pages/settings/SettingsPage.tsx`, `pages/inventory/InventoryPage.tsx` | Medium | Any value was accepted; a non-admin opening `?tab=rules`, or an old link, got an empty page | **Fixed**: tabs validated against the page's allowed list |
| Duplicated enum code lists | 17 files under `apps/admin-web/src/pages` | Medium | Role, seller role, location type, reward, ledger and document code arrays redefined per file | **Fixed**: single source in `src/utils/codes.ts` |
| Duplicated tab-param logic | 9 tabbed pages | Medium | Each page parsed and wrote `?tab=` itself, with 3 different validation styles | **Fixed**: `useTabParam` in `src/hooks/useUrlParams.ts` |
| Duplicated query-filter helper | Sales, Payments, Refunds, Reconciliation list pages | Low | `setParam` copied 4 times (one variant could store an empty date) | **Fixed**: `useQueryParams` |
| Duplicated month label | 3 commission files | Low | Same `toLocaleDateString` expression | **Fixed**: `monthYear()` in `utils/format.ts` |
| Duplicated locale rule | `utils/format.ts`, `i18n/index.ts` | Low | Two copies of the fr-FR/en-GB rule | **Fixed**: `format.ts` uses `dateLocale()` |
| Large single JS bundle | admin web build | Informational | 1.1 MB minified (312 kB gzip); Vite warns over 500 kB | **Documented** (F) |
| Pods without explicit `runAsNonRoot` / dropped capabilities | `deploy/charts/lutiano/templates/{api,admin}.yaml` | Low | Images are already non-root and privilege escalation is off; explicit hardening is missing | **Documented** (H.4); not changed because it can't be verified against the cluster here |

## D. Refactoring Performed

**Backend (`backend/lutiano-api`)**
- `AuthController`: injects `SearchRateLimiter`; the five public staff auth endpoints call a private `limit(req)` (bucket `staff-auth`, 20 per minute per client address).
- `SearchRateLimiter`: new overload `check(bucket, key, perMinute, message)` and constant `TOO_MANY_ATTEMPTS`; the original signature keeps its search message, so search callers are unchanged.
- `CustomerAuthController`: uses the auth message.
- `PublicCatalogueController`: uses `ClientAddress.of` (same behaviour, one implementation).
- Tests: `ApiContractTest.staffSignInIsLimitedPerClientAddress` (20 × 401, then 429 with the error envelope). `ApiIntegrationTest.staffToken` gives each sign-in its own documentation-range address (198.51.100.x). This is needed because the full suite signs in more than 20 times a minute from one address.
- `packages/api-contracts/openapi.yaml`: regenerated (adds the language endpoint only).

**Admin web (`apps/admin-web`)**
- New `src/utils/codes.ts`: `ROLES`, `SELLER_ROLES`, `OPERATION_TYPES`, `DOCUMENT_TYPES`, `REWARD_TYPES`, `LEDGER_TYPES`; 17 local copies removed.
- New `src/hooks/useUrlParams.ts`: `useTabParam(allowed, fallback, { replace })` and `useQueryParams()`. Used by Commissions, Targets, Loyalty, Reports, Notifications, Payouts, Cash and Settings (Settings keeps push-history behaviour), and by the Sales, Payments, Refunds and Reconciliation filters.
- `InventoryPage`: tab validated against its tab list (it also handles `?action=` deep links, so it keeps its own params).
- `utils/format.ts`: `monthYear()`; locale comes from `i18n.dateLocale`.
- `SupportTab`: attachment allowlist, download fallback and URL revocation.
- Dependency patches: `react-router-dom` 6.30.6, `vite` 5.4.21, `eslint` and `@eslint/js` 9.39.5, `typescript-eslint` 8.74.0 (exact pins, as before).
- From the i18n work in the same tree: English label maps moved out of `utils/` into translated helpers (`i18n/labels.ts`, `i18n/shared.ts`); 5 dead utility modules deleted.

**Why:** each consolidation removes a place where two copies could drift (the inconsistent tab validation was exactly such a drift). No abstraction was added for code with only one caller.

**Database:** no changes. Repository queries use bound parameters; no SQL concatenation of user input was found. Index and N+1 review was not done line by line (H.6).

## E. Security Findings

| Finding | Severity | Status |
|---|---|---|
| Staff sign-in, MFA and password-reset endpoints not rate-limited | High | Resolved (with test) |
| Per-address limits bypassable via a spoofed `X-Forwarded-For` | High | Open: needs the trusted proxy hop count (H.1) |
| `react-router-dom` high advisories | High | Resolved (6.30.6) |
| Remaining moderate advisories (react-router open redirect via backslash links; Vite/esbuild dev server) | Moderate | Open: need major upgrades; low exposure (internal links only; dev server not shipped) |
| No CSP on the admin portal | Medium | Open (H.2) |
| Support attachment same-origin blob and leaked object URL | Low | Resolved |
| Pod security context hardening | Low | Open (H.4) |

Checked and found correct: no secrets, keys, Terraform state or Firebase files tracked by git (`secrets/` is ignored); every request mapping outside the intentional public set (auth, health, public catalogue, media) checks the caller's role; the media endpoint validates kind, owner ID and file name against strict patterns; QR printing builds its window with `textContent`; no `dangerouslySetInnerHTML`, `eval` or `console.log` in the admin client; uploads are type- and size-limited server-side; both images run non-root; the nginx config sets `nosniff`, `X-Frame-Options: DENY` and a referrer policy; runtime API URL injection is validated. The Flutter apps set no cleartext or arbitrary-loads flags.

## F. Performance Improvements

No performance changes were made, because none were justified by evidence. Observations:
- The admin bundle is one 1.1 MB chunk (312 kB gzip). Route-level code splitting (`React.lazy` per page) would cut first load; recommended, not done, because it changes loading behaviour on every route and needs a visual check.
- No N+1 or unbounded list endpoints surfaced in the scans; list endpoints are paged (`PageRequest` and `PageResponse` throughout).

No before/after measurements are claimed.

## G. Testing Results

| Check | Baseline (before audit) | After |
|---|---|---|
| Backend `./gradlew test` (Testcontainers MariaDB, Redis, Elasticsearch) | 123 tests, **1 failure** (`OpenApiContractTest`) | **124 tests, 0 failures** |
| Flutter `packages/lutiano_core`: analyze / test | No issues / 8 passed | Not affected by changes |
| Flutter seller app: analyze / test | No issues / 109 passed | Not affected by changes |
| Flutter customer app: analyze / test | No issues / 23 passed | Not affected by changes |
| Admin web `tsc --noEmit` | Pass | Pass |
| Admin web `eslint src` | Pass | Pass (with upgraded eslint and typescript-eslint) |
| Admin web `npm run build` | Pass (bundle-size warning) | Pass (same warning) |
| Admin translation key check (every key in en and fr) | — | 0 missing, en/fr parity |
| Admin translation placeholder check | — | 0 problems |
| `npm audit --omit=dev` | 3 high | 2 moderate (major upgrade required) |

No end-to-end suite exists in the repository. Signed-in admin screens were not exercised in a browser during this audit (the login page was, in both languages).

## H. Outstanding Issues and Technical Debt

1. **Decide which client address to trust (High).** `ClientAddress.of` takes the first `X-Forwarded-For` value. Behind OCI load balancer → Traefik, the right value is the entry added by the outermost trusted proxy. Recommended: configure Traefik `forwardedHeaders.trustedIPs` for the load balancer range and Spring `server.forward-headers-strategy=native` with matching trusted proxies, then use `req.getRemoteAddr()`. Verify on the cluster with two clients.
2. **Add a Content-Security-Policy (Medium).** Generate it in `docker/40-runtime-config.sh` so it can include the runtime `API_BASE_URL` origin. Suggested starting point: `default-src 'self'; connect-src 'self' <api-origin>; img-src 'self' data: blob: <api-origin> https://*.tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'`. Test against map, upload and printing screens.
3. **Plan the React Router 7 and Vite 6+ upgrades (Moderate).** These clear the remaining advisories; both are majors and need a regression pass.
4. **Pod hardening (Low).** Add `runAsNonRoot: true` and `capabilities: { drop: [ALL] }` to the API and admin containers; verify on the develop cluster.
5. **Name of the shared limiter.** `SearchRateLimiter` now also guards auth and public catalogue calls; a rename (for example `RequestRateLimiter`, in a non-search package) would reflect that. Deferred to keep this change small.
6. **Deeper backend review.** 532 Java files were covered by targeted scans and the full test suite, not read line by line. Index coverage, transaction boundaries and N+1 patterns in repositories deserve a focused pass.
7. **Flutter apps** were covered by `flutter analyze` and their test suites only; no code-level review was done in this audit.
8. **Server messages stay English** in the admin portal; the French wording added by the i18n work needs a native-speaker review.
9. **Bundle splitting** (see F).

## I. Final Assessment

| Area | Score | Reason |
|---|---|---|
| Code organization | 8 | Clear module boundaries (controller/service/repository; pages/components/hooks/utils; shared Dart package). Duplication found was local and is now consolidated. |
| Maintainability | 8 | Small focused files, consistent conventions, strict TypeScript and lint, Flutter analyze clean. |
| Reusability | 7 | Good shared UI kit and hooks; enum lists and URL handling were repeated until this audit. |
| Architecture | 8 | Contract-first API with a committed OpenAPI spec and contract tests; GitOps deployment. |
| Security | 7 | Strong baseline (role checks, bound SQL, non-root images, no secrets in git). Held back by the forwarded-address trust and missing CSP. |
| Performance | 7 | Paged APIs throughout; a single large frontend bundle. |
| Test coverage | 7 | 124 backend integration/contract tests and 140 Flutter tests; no admin web unit tests and no end-to-end suite. |
| Scalability | 7 | Stateless API with Redis and Elasticsearch; Redis-based limiter works across replicas. |
| Overall code quality | 8 | A well-kept codebase; the fixes here close real gaps without structural churn. |
