# Live customer discovery report — Phase 3 and 3.1, 2026-11-26

## Historical-URL website retest — 2026-11-28

The separately approved [evidence acquisition live retest](EVIDENCE_ACQUISITION_LIVE_RETEST.md) used **0 search API calls**, **0 paid extraction calls** and **3 GETs** on one historical URL. Robots returned 200 and allowed the tested paths, but the search page and homepage exceeded the 700 KB response cap. Official sources, bound company evidence and candidates remained **0**. The local service's `ok` status came from the replayed historical URL source; it is not a new provider success. This retest is **PARTIAL** and contributes **0** to strict automatic discovery. Cumulative real provider requests remain **70**; known Exa spend remains **$0.133** and Tavily usage **41 credits**.

## Evidence acquisition recovery status — 2026-11-28

No new Live customer-discovery run or company-site request was made. The last repaired-code Live service run still stands at 25 permitted search items, 4 website attempts, 0 official sources and 0 visible/review/recommended candidates. Strict customer discovery is **PARTIAL (0/3 in that run)**. The new evidence-acquisition fixes have **MOCK PASS** only; they cannot be counted as new runtime-verified companies. See [acquisition audit](EVIDENCE_ACQUISITION_AUDIT.md).

## Phase 4 repaired-code Live acceptance — 2026-11-27

**PARTIAL: 0 strict recommended companies.** One `SearchIntelligenceService.run` used generic German B2B planner queries at offsets 2–4, with no preselected company. Three Tavily basic searches returned 25 results (3/3 HTTP 200, 3/3 nonempty) under the explicit local policy. All 25 passed processing/display rights. Search result entity extraction found 0 structured firms; official resolution attempted four distinct sites and returned 0 official evidence sources. The final visible, `NEEDS_REVIEW`, `LOW_RELEVANCE` and `RECOMMENDED` candidate counts were all 0. This is a search-to-website acquisition failure, not a permission block or a tier filter. No purchase intent was inferred. The 3 calls used 3 Tavily credits; cumulative provider requests are now **70** (Zhihu 5, Exa 20, Tavily 45), known Exa cost $0.133 and Tavily **41 credits**. Tavily dollar charge was not reported. Three selected domains were later rechecked via the safe website resolver without provider calls; no company was promoted from that diagnostic replay. See [root cause](SEARCH_QUALITY_ROOT_CAUSE.md) and [candidate diagnostics](CANDIDATE_FILTER_DIAGNOSTICS.md).

| Selected search-result URL (official ownership unverified) | Unified-run outcome | Later no-API replay stage |
|---|---|---|
| [openelab.de B2B IoT page](https://openelab.de/pages/b2b-iot-hardware) | INSUFFICIENT_EVIDENCE | SEARCH_PAGE |
| [homebrainz.de wholesale page](https://www.homebrainz.de/grosshandel) | INSUFFICIENT_EVIDENCE | ROBOTS |
| [bioledex.de homepage](https://www.bioledex.de/) | INSUFFICIENT_EVIDENCE | SEARCH_PAGE |
| [whoffice.de Smart Home page](https://www.whoffice.de/gruppe,whoffice,de/produkte,3200000,Smart-Home) | WEBSITE_TIMEOUT | Not retried |

The replay did not establish legal identity, Germany, product fit or a target channel role for any of these sites. None is reported as a candidate company.

## Phase 3 final correction — 2026-11-27

The final 12-request no-name-hardcoding E2E returned **0 fully VERIFIED candidates** in its best single run and **0 deduplicated VERIFIED candidates** across its four runs. All 12 API calls returned HTTP 200 and nonempty results, but official-site checks yielded only partial entities, with channel role, product specificity or retrieval missing. After tightening product-category evidence to primary page content, IBA's previously recorded Smart Home Sensor match is **PARTIALLY_VERIFIED for product fit** on the runtime Honeywell page; the separately reviewed building-automation partner page was not part of that earlier runtime evidence set. Granzow's prior official KNX page supports the stricter product rule, but it was not rerun through the final code version. m2m remains excluded due to the Phase 3.1 preselected-name script. The current strict gate is PARTIAL, with at most one provisionally comparable historical candidate. See [final acceptance](PHASE3_FINAL_ACCEPTANCE.md). Earlier sections below document historical run outcomes under earlier rules.

## Phase 3.2 current local acceptance

**Strict Phase 3.2 business status: PARTIAL (2/3).** IBA-Sensorik GmbH and Ernst Granzow GmbH & Co. KG passed the new search-derived, no-name-hardcoding path through `SearchIntelligenceService.run`. The historical m2m Germany GmbH Phase 3.1 run also emitted a VERIFIED candidate, but its local script supplied a preselected company name and independent official pages. That historical result cannot be used to clear Phase 3.2's stricter no-hardcoding gate. We attempted search-derived m2m revalidation; Tavily returned empty or errored responses on several scoped queries and the selected official root/shop page timed out. It remains a historical verified candidate, not a Phase 3.2 strict pass. Production authorization, team integration, deployment, purchasing intent and LLM inference are separate.

| Runtime company | Identity and German location | Product and channel role | State |
|---|---|---|---|
| m2m Germany GmbH | [Imprint](https://www.m2mgermany.de/en/imprint/) | [Smart sensors](https://www.m2mgermany.de/smart-sensors/); [distribution](https://www.m2mgermany.de/en/) | Historical Phase 3.1 VERIFIED; does not clear strict Phase 3.2 gate |
| IBA-Sensorik GmbH | [Imprint](https://www.iba-sensorik.de/en/imprint/) | [Official sensor distributor page](https://www.iba-sensorik.de/en/iba/honeywell-distributor/) | VERIFIED; Distributor; building-automation fit needs commercial review |
| Ernst Granzow GmbH & Co. KG | [Impressum](https://www.granzow.de/impressum) | [KNX / Smart Home B2B page](https://www.granzow.de/knx) | VERIFIED; Wholesaler; German country is inferred by rule from German postal and VAT evidence |

All three have `purchaseIntent=UNKNOWN`. The rule matcher uses field-level evidence IDs; its score is a ranking aid, not a purchase or compatibility probability. Exact product specifications, technical protocol compatibility for m2m/IBA, current procurement plans, and supplier onboarding remain open. Zhihu serves domestic insight only and was not used to verify German companies. Exa was used only for a metrics benchmark in Phase 3.2 with default `UNKNOWN` output rights; no Exa result entered deliverable candidates. Tavily had an explicit local policy backed by reviewed public help and the user's confirmation, while external publication remains unresolved.

Phase 3.2 made **31 new provider requests**: 21 Tavily discovery/verification requests and 10 Exa benchmark requests; 0 Zhihu. Cumulative provider calls are **55**: Zhihu 4, Exa 20, Tavily 31. New known Exa cost is **$0.070** (cumulative **$0.133**); new Tavily usage is **19 credits** (cumulative **27 credits**), with dollar cost not supplied. Tavily new calls were 21/21 HTTP 200, but two HTTP 200 responses were provider-level errors; 15/21 returned nonempty results. Historical and strict acceptance counts are 3 and 2 respectively. See [candidate diagnostics](CANDIDATE_FILTER_DIAGNOSTICS.md). Production and team deployment remain NOT RUN.

## Historical reports

## Phase 3.1 actual acceptance

**Business status: PARTIAL, 1 of 3 required runtime-verified companies.** The real `SearchIntelligenceService.run` used Zhihu (1 HTTP 200, 10 results), Tavily (2 HTTP 200, 8 results), and three independently safe-fetched m2m Germany pages. Exa was implemented but not called. All three official pages returned HTTP 200 within the bounded 700 KB / 12 s fetch. The service received 21 displayable sources: 18 search results and 3 official records. Those records yielded 3 page-level entities, deduplicated to 1 company, with 15 official field-evidence records. No candidate was rejected; the other search results had no structured company entity. Tavily consumed 2 credits; the API did not report a dollar cost. No LLM ran.

**m2m Germany GmbH** was `VERIFIED` by the product runtime under the user's explicit local authorization policy. [Imprint](https://www.m2mgermany.de/en/imprint/) supports identity and Wehrheim, Germany; [sensor page](https://www.m2mgermany.de/smart-sensors/) supports category relevance; [English homepage](https://www.m2mgermany.de/en/) explicitly supports distributor and system integrator roles. The runtime output included an obsolete UNKNOWN placeholder alongside evidenced roles; this was removed in code and covered by offline regression, without spending another live API call. Match reasons cite field evidence; the 100-point rule score is a ranking suggestion, not purchase probability. Technical protocol fit and purchase intent remain UNKNOWN.

The service returned technical `status=ok` and local `permissionStatus=PERMITTED`; business acceptance stays PARTIAL because only one company met the three-company threshold. Historical Phase 2 provider calls: 21. Phase 3.1 added 3, so cumulative calls are 24 (Zhihu 4, Exa 10, Tavily 10). Known Tavily use is 8 cumulative credits; known Exa cost stays $0.063. Website fetches are separate from API calls. No full page bodies, keys or contacts were saved. Voltus/EGU remain manual-only due to size limit/timeouts.

## Historical Phase 3 baseline

**Overall: PARTIAL.** The previous real `SearchIntelligenceService.run` searched Zhihu/Exa/Tavily and returned source states `zhihu=ok`, `exa=ok`, `tavily=timeout`. This phase made no new provider API calls. It audited the output path, split local processing/display/persistence gates, validated field evidence references, and inspected bounded official websites. Unknown provider rights still suppress real search-result output and prevent live candidates from being delivered. No LLM call was made (NOT RUN).

Business scenario: Smart Home Sensor, DE, distributor/wholesaler/importer. Chinese Zhihu results are domestic industry insight only; they do not prove German demand or an individual firm's purchase intent. Overseas provider metadata is search evidence, not independent verification. Manual official-source review found at least three German business pages relevant to sensors/KNX or channels, detailed in [company report](COMPANY_VERIFICATION_REPORT.md). Only m2m Germany target pages passed the module's safe fetcher; Voltus exceeded its size limit and EGU timed out. No verified real customer was emitted by the service. All purchase-intent fields remain UNKNOWN; m2m's development/manufacturing role needs competition review.

Phase 3 requests: 0 Zhihu, 0 Exa, 0 Tavily; 12 bounded website requests (four robots.txt, six initial pages, two EGU retries). Earlier Phase 2 provider total remains 21 with Exa $0.063 and Tavily 6 credits. Phase 3 provider cost is $0 known and website request monetary cost unknown. No third-party page body, credentials or personal contacts were saved. Source links and per-field manual evidence are in the company report; runtime source links remain withheld under UNKNOWN rights.

Acceptance gates not met: provider/account output rights, three safe-fetch verified firms, traceable live role and match output, and team API integration. The rule matcher is implemented but did not rank real candidates in a deliverable run. This report does not claim production readiness or D5 handoff.
# Intelligence integration update — 2026-11-28

This round made **0** new search API requests, **0** website GETs and **0** real LLM calls; added search/model cost **$0**. Cumulative search requests remain **70** (Zhihu 5, Exa 20, Tavily 45). The added intelligence entry was exercised only with synthetic Mock sources. Historical openelab and m2m Germany remain **NEEDS_REVIEW**; the repaired m2m legal-name path has not been rerun live. Strict automatic customer discovery remains **PARTIAL (0/3)**. No market or customer intelligence from a real model is claimed. Future complete acceptance needs a locked model configuration and separately approved search/site/model budget; see [implementation](LLM_INTELLIGENCE_IMPLEMENTATION.md).
