# Search Intelligence test report — Phase 3 and 3.1, 2026-11-26

## Intelligence integration regression — 2026-11-28

`npm run typecheck` and `npm test` passed **92/92** offline tests, 0 failed, 0 skipped. The original 86 are retained. Six additive tests cover bounded multilingual Mock query planning through the actual service, unchanged rule tiers, mixed LLM permission and domestic/overseas source separation, no-model fallback, labeled negation/third-party/product-citation contradictions, planning deadline fallback, and citation-bound review-only discovered leads. `npm run demo` also passed with Mock data. No real search, website or model request was made in this round. Model quality and full business acceptance remain **NOT RUN/PARTIAL**; see [evaluation](LLM_EVALUATION_REPORT.md).

## Core recovery live-validation regression — 2026-11-28

The two-site live validation is documented separately in [EVIDENCE_ACQUISITION_LIVE_RETEST.md](EVIDENCE_ACQUISITION_LIVE_RETEST.md): 10 GETs, 0 provider/model calls, live website acquisition and selected evidence binding, but no strictly verified new customer. The confirmed `m2m Germany GmbH` lower/digit-leading legal-name truncation was repaired; a smart-sensor observation is now kept distinct from Smart Home product compatibility. `npm run typecheck`, `npm test` and `npm run demo` pass; **86 tests passed, 0 failed, 0 skipped**, including the prior 85. Post-fix real replay is **NOT RUN**; strict automatic discovery remains **PARTIAL**.

## Code review recovery regression — 2026-11-28

`npm run typecheck`, `npm test` and `npm run demo` passed. **85 tests passed, 0 failed, 0 skipped**; the prior 71 remain. New counterexamples cover Malaysia imprint/unknown location, Australian solar inverter and generic query planning, legal-name/brand page linking, negated product text, third-party distributor text, unverified provider or cross-host role rejection, Tavily review lead extraction, mixed LLM rights, business partial status after site failure, local-to-production persistence separation, model claim consistency, and bounded transfer/decode/header-retention behavior. These are **MOCK PASS** only. No paid provider, real model or company website was called in this recovery round. See [recovery report](CODE_REVIEW_RECOVERY_REPORT.md).

## Evidence acquisition live retest regression — 2026-11-28

After the one-site real retest exposed fallback after `Response too large`, the resolver now stops further visits to that site on safety-limit failure. `npm run typecheck` and `npm test` passed **71/71**, 0 failed, 0 skipped. The new synthetic transport test asserts that an oversized search page leads to robots plus one page request, without homepage fallback. The previous 70 tests remain. Real site results were robots 200/allowed, then two oversized target-page responses whose content types are UNKNOWN; no body extraction or official evidence was available. This is **MOCK PASS** for the new stop behavior and **PARTIAL** for live evidence acquisition. See [the live retest](EVIDENCE_ACQUISITION_LIVE_RETEST.md).

## Evidence acquisition recovery regression — 2026-11-28

`npm run typecheck` and `npm test` passed **70/70**, 0 failed, 0 skipped; the existing 62 tests remain. Eight new Mock tests cover website-selection funnel counts, user-agent/Allow/wildcard robots rules, bounded gzip/Brotli decoding, search-page 404 with same-site fallback through `SearchIntelligenceService.run`, 403 stopping fallback, optional-page failure preserving independent evidence, provider-company versus provider-excerpt versus direct-site provenance plus country conflict and AI-inference rejection, and cross-query fallback-ID uniqueness. Tests use synthetic domains and mocked HTTP/page fetchers; no search key, paid call, third-party page or real LLM was used. Repaired-code Live customer discovery is **NOT RUN**; historical strict status remains **PARTIAL**. See [audit](EVIDENCE_ACQUISITION_AUDIT.md).

## Phase 4 offline regression — 2026-11-27

`npm run typecheck`, `npm test` and `npm run demo` passed: **62/62** tests, 0 failed, 0 skipped. The original 58 tests remain passing. Four new Mock tests cover candidate tier separation with unknown versus evidenced product mismatch, distinct official source IDs across equal paths on different hosts, LLM permission filtering / evidence rejection / failure fallback without tier mutation, and rejection of unsupported market citations. The Mock LLM comparison is contract-level only; real model precision and hallucination rate are NOT RUN. After offline repair, Phase 4 ran one user-approved unified Live E2E with 3 Tavily requests / 3 credits and 0 candidates; no real LLM call. The prior 67-request baseline is historical, and cumulative requests are now 70. The three-domain website replay was diagnostic, not a second service acceptance run. See [root cause](SEARCH_QUALITY_ROOT_CAUSE.md).

## Phase 3 final regression — 2026-11-27

`npm ci --cache /tmp/globalbridge-npm-cache` PASS (the first sandboxed `npm ci` failed DNS lookup; the approved network retry succeeded). `npm run typecheck` PASS. `npm test`: **58 passed, 0 failed, 0 skipped**; all original 52 remain. `npm run demo` PASS with Mock-only synthetic companies and no API calls. The public package self-import returned the expected service, provider and LLM-validator exports. Added tests cover primary-content product classification, multi-page official evidence union, unexpected content encoding rejection, conservative robots parsing, simultaneous manufacturer/distributor roles and future LLM evidence-ID validation. The controlled final Live E2E used 12 real API calls, returned zero fully verified candidates and is **PARTIAL**. No test/demo log contained a real key; `.env.local` remains ignored. LLM execution, team integration and deployment: NOT RUN. See [final acceptance](PHASE3_FINAL_ACCEPTANCE.md).

## Phase 3.2 current result

`npm run typecheck`: PASS. `npm test`: **52 passed, 0 failed, 0 skipped**; all prior 47 remain. Five added offline tests cover non-German/non-sensor planning (Malaysia industrial automation and Australia solar), legal-name extraction, same-host redirect safety, navigation-only role rejection, and candidate diagnostics through the service. Mock tests use zero provider calls. The real Phase 3.2 service runs added two verified companies (IBA-Sensorik and Ernst Granzow). m2m Germany remains a historical Phase 3.1 runtime result, but Phase 3.2 search-driven revalidation did not pass; strict business acceptance is **PARTIAL (2/3)**. Exa live benchmark 10/10 HTTP 200 under default UNKNOWN output rights; Tavily discovery 21/21 HTTP 200, 15/21 nonempty, with two provider-level errors despite HTTP 200. Production permission review, deployment, team backend integration and real LLM remain NOT RUN. See [live report](LIVE_CUSTOMER_DISCOVERY_REPORT.md), [benchmark](SEARCH_API_BENCHMARK_REPORT.md), and [diagnostics](CANDIDATE_FILTER_DIAGNOSTICS.md).

## Historical reports

## Phase 3.1

`npm run typecheck` PASS. `npm test`: **47 passed, 0 failed, 0 skipped**; the original 45 remain. Two added tests cover explicit local authorization and official-page evidence through the unified service. Real acceptance: Zhihu 1/1 HTTP 200 (898 ms), Tavily 2/2 HTTP 200 (5293 and 4091 ms), Exa NOT RUN this phase. Three official m2m pages returned HTTP 200 (4420, 2390, 1054 ms), yielding one runtime VERIFIED company. Business status PARTIAL (1/3). LLM NOT RUN. The 3 current API calls bring the historical 21 to 24 cumulative; Tavily use adds 2 credits. This small sample does not establish production stability.

## Historical Phase 3 baseline

Commands: `npm run typecheck`, `npm test`, `npm run demo`. Typecheck PASS. Offline tests: **45 passed, 0 failed, 0 skipped**. The 34 Phase 2 tests remain and 11 new tests cover permission dimensions, display without persistence, unknown/revoked rights, evidence field/value binding, country conflict, dual roles, manufacturer/competition separation, protocol evidence gap, LIVE/MOCK isolation, inaccessible or unapproved websites, and rights-filtered team DTO mapping. Mock tests make zero external requests. No lint command exists. LLM tests and calls: NOT RUN.

Phase 3 made **0 provider API requests**, **12 limited website requests** (four robots.txt, six initial company pages, two EGU retries). Safe fetch: m2m Germany 2×HTTP 200; Voltus 2×size cap; EGU 4×timeout. Futurasmus and ComLine were not fetched. Four pre-fix robots attempts failed before network because the pinned-DNS callback mishandled Node's multi-address lookup; the implementation was corrected and all four robots checks then returned HTTP 200. Raw page bodies were not saved.

The previous Phase 2 provider baseline remains 21 real API requests, Exa $0.063, Tavily 6 credits, and 0 independently verified runtime companies. Phase 3 did not alter those counters. Manual official-source review is reported separately and not counted as runtime discovery. Supplier usage rights remain UNKNOWN in live policies; no real business candidate was emitted. No team repository code was modified, committed or deployed.
