# Phase 3 final acceptance — 2026-11-27 (Asia/Kuala_Lumpur)

## Decision

**Automated customer discovery: PARTIAL.** The final capped Live E2E made 12 new API requests through `SearchIntelligenceService.run`: 1 Zhihu insight and 11 Tavily company-discovery searches. It emitted **0 fully verified candidates in any single run**. Three comparable service runs used 4, 3 and 3 requests, followed by one 2-request German B2B run. The first three runs together found at least two partially verified legal entities (IT-AT GmbH and PSsystec GmbH); the last run found none. Each partial entity lacked a target channel-role claim or product evidence. The final version never invented a buyer or purchase intent.

The cross-run historical record needs a separate denominator: Ernst Granzow GmbH & Co. KG was search-derived and VERIFIED in Phase 3.2; its official KNX page contains sensor, Smart Home and wholesale context under the stricter page-text rule, but this final code revision did not rerun its search. IBA-Sensorik GmbH's earlier `VERIFIED` classification is **downgraded for Smart Home Sensor fit**: its runtime Honeywell page supports industrial sensors and distribution, while the separately inspected [partner page](https://www.iba-sensorik.de/iba/partner/) has building-automation context but was not bound by that prior runtime run. m2m Germany GmbH's Phase 3.1 run preselected its name. Thus the defensible cross-run strict count is **at most 1/3 (Granzow, subject to current-version rerun)**. No three-company LIVE PASS is claimed.

| Gate | Status | Evidence |
|---|---|---|
| Offline core | **MOCK PASS** | `npm ci`, typecheck, 58 tests and Mock demo passed |
| Three real search adapters | **LIVE PASS** for connection/response handling | Historical Zhihu, Exa and Tavily calls; final run used Zhihu and Tavily |
| Search-driven customer discovery | **PARTIAL** | Final single run 0; final four-run deduplicated 0; earlier comparable Granzow 1 provisionally |
| Provider stability | **PARTIAL** | Exa 20 calls, Tavily 42 calls, but historical query/config mixes prevent a homogeneous 20-call production sample |
| Production data authorization | **BLOCKED / UNKNOWN** | User-confirmed local rights; no independently reviewed account order/project clauses for deployment |
| LLM | **NOT RUN** | Contract prepared; no model configured |
| Team backend integration | **NOT RUN** | Current team HEAD is documentation-only |
| Deployment | **NOT RUN** | No deployment or production database change |

## Request and cost ledger

Before this phase: 55 real API calls (Zhihu 4, Exa 20, Tavily 31), Exa known $0.133 and Tavily 27 credits. This phase: **12 calls** (Zhihu 1, Exa 0, Tavily 11), all HTTP 200 and nonempty; Tavily used **11 credits**, dollar cost unreported. New Tavily end-to-end P50/P95: **1,714/4,635 ms**. Cumulative: **67 calls** (Zhihu 5, Exa 20, Tavily 42), known Exa cost **$0.133**, Tavily **38 credits**. Website requests are separate. No additional paid calls were made after the 12-call cap.

The 67 calls have different purposes: Zhihu 5 domestic-insight checks; Exa 20 discovery/benchmark calls, including 10 Phase 3.2 benchmark calls whose output rights remained UNKNOWN; Tavily 42 market/evidence/discovery calls, including 21 Phase 3.2 troubleshooting calls and 11 final German company-discovery calls. Historical mixed-purpose details are incomplete, so a precise all-phase business conversion rate cannot be reconstructed. **Do not divide verified companies by 67 requests.** In the final run alone, 88 Tavily search items and 10 Zhihu insight items passed the local display/processing policy; the 10 Zhihu items were excluded from German-company verification. The 12 final requests triggered up to 16 bounded website checks across the four service runs; at least two page-level company entities were extracted but none met the final country/product/role/evidence gate. One run's detailed console rows were truncated, so exact aggregate page-entity and rejection counts beyond those known values are not asserted.

## Main blockers, in order

1. **Candidate source quality and funnel loss.** Tavily returns URLs and titles but no verified company entity. Many results are directories, manufacturer partner lists, shops outside Germany or generic articles. Only a small, ranked subset can enter official-site verification within 25 seconds. Search HTTP success and nonempty results are therefore weak business metrics.
2. **Official-site retrieval within safety bounds.** Voltus and herry-24 exceeded the 1 MB decompressed-body cap; whoffice, Granzow and other selected pages timed out in final runs. The fetcher retains DNS pinning, redirect revalidation, SSRF defenses, 8-second search and 25-second research limits. It now requests identity encoding and rejects unexpected compression rather than parsing undecoded bytes. It does not bypass robots or access conditions.
3. **Evidence specificity.** The old rule counted any “Sensor” on a page as Smart Home Sensor fit, including navigation. The corrected rule requires sensor and Smart Home/KNX/building-automation context in primary page content. IBA's prior Honeywell runtime page alone no longer suffices. Unknown technical-protocol compatibility and purchase intent stay UNKNOWN.

## Evidence and limits

[Granzow Impressum](https://www.granzow.de/impressum) and [KNX page](https://www.granzow.de/knx) support its previous search-derived record; German country is rule-derived from official postal and DE VAT fields. [IBA imprint](https://www.iba-sensorik.de/en/imprint/) and [Honeywell distributor page](https://www.iba-sensorik.de/en/iba/honeywell-distributor/) support identity, Germany and distributor role; the Smart Home product dimension requires [additional official building-automation evidence](https://www.iba-sensorik.de/iba/partner/) to enter the same runtime chain. [m2m imprint](https://www.m2mgermany.de/en/imprint/) remains historical evidence, with its preselected-name run excluded from strict acceptance. All three have purchase intent UNKNOWN. No candidate is asserted to be buying now.

The team repository HEAD was queried read-only on 2026-11-27: `56055e3d29b89647caf8e6b53bad79f5f8735d0b`. It still contains documentation only. No team repository, git history, production database, deployment or payment plan was changed.

## Reproduction and changed files

Commands run: `npm ci` (initial sandbox DNS failure), `npm ci --cache /tmp/globalbridge-npm-cache` (PASS with approved network), `npm run typecheck`, `npm test` (**58/58 PASS**), `npm run demo` (Mock PASS), public package self-import, `node --env-file=.env.local dist/src/phase3-final-live.js` (10 calls), and the same command with `3:2` (2 calls). The controlled Live command was run after a build; it was not rerun after the 12-call cap. Subsequent code-only permission, robots and manufacturer-role safeguards were covered by offline tests, not a new Live acceptance claim.

Changed implementation: `src/official-site.ts`, `src/verify.ts`, `src/entities.ts`, `src/service.ts`, `src/official-discovery.ts`, `src/security.ts`, `src/phase32-live.ts`, `src/phase3-final-live.ts`, `src/llm-contract.ts`, `src/index.ts`, `test/phase32.test.ts`, and `package.json`. Changed documentation: `README.md`, `PHASE3_FINAL_ACCEPTANCE.md`, `SEARCH_INTELLIGENCE_HANDOVER.md`, `CANDIDATE_FILTER_DIAGNOSTICS.md`, `COMPANY_VERIFICATION_REPORT.md`, `LIVE_CUSTOMER_DISCOVERY_REPORT.md`, `SEARCH_API_BENCHMARK_REPORT.md`, `PROVIDER_PERMISSION_MATRIX.md`, `SEARCH_INTELLIGENCE_TEST_REPORT.md`, `TEAM_API_CONTRACT.md`, and `D5_INTEGRATION_PLAN.md`. No commit was created.
