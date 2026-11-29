# Evidence acquisition audit — 2026-11-28

**Subsequent authorized retest:** [EVIDENCE_ACQUISITION_LIVE_RETEST.md](EVIDENCE_ACQUISITION_LIVE_RETEST.md) records three real GETs on one historical URL: robots 200 and ALLOWED; the search page and homepage both exceeded the unchanged 700 KB cap. No official source or candidate was acquired. A newly observed stop-on-size fallback defect was repaired and verified offline. The plan in section 7 below is historical and is no longer an outstanding authorization for this visit.

Scope: independent `packages/search-intelligence` only. This round made **0 paid search calls, 0 content-extraction calls and 0 company-website requests**. Historical provider total stays **70** (Zhihu 5, Exa 20, Tavily 45); known Exa spend stays **$0.133** and Tavily usage **41 credits**. No unretained provider body was reconstructed or replayed. The read-only evidence is the earlier permitted aggregate report and its four retained search URLs.

## 1. Why did 25 results yield four website attempts?

The Phase 4 unified run recorded 25 raw Tavily items, all 25 passing the explicit local processing/display gate, and exactly four website attempts. The former [`resolveOfficialSites`](../src/official-discovery.ts) filtered URLs to HTTPS and recognized domains, excluded a short directory list, applied title/path relevance cues, sorted by a heuristic, de-duplicated by registrable domain, and sliced to `maxSites=4`. [`service.ts`](../src/service.ts) passed all 25 permitted raw items to that resolver. The configured **four-site cap is confirmed**. The retained summary has only the four chosen URLs and aggregate counts, so the following categories cannot be back-calculated for the other 21 items:

| Historical 25→4 category | Defensible count |
|---|---:|
| Permission blocked | **0** |
| Selected for website attempt | **4** |
| Normalized-domain duplicates | **UNKNOWN** |
| Explicitly excluded directory domains | **UNKNOWN** |
| Other non-company pages | **UNKNOWN** |
| Relevance-filtered items | **UNKNOWN** |
| Invalid/non-HTTPS URLs | **UNKNOWN** |
| Eligible distinct domains lost solely to the four-site cap | **UNKNOWN** |

The 25 historical `EXTRACTION:INSUFFICIENT_EVIDENCE` rows mean the unstructured search items did not carry a directly extractable company entity. They do **not** prove 25 distinct companies failed. The new pure `planOfficialSites` function and `diagnostics.officialSelection` record URL exclusion, directory exclusion, heuristic filtering, same-domain duplicates, eligible domains, cap truncation and selected sites on future runs. They do not retrospectively fill the missing 21 rows. Tavily's permitted `content` snippet now contributes to *routing cues only*; a snippet is never promoted to official verification.

## 2. Why did all four website attempts fail?

The original unified run recorded three `INSUFFICIENT_EVIDENCE` and one `WEBSITE_TIMEOUT`, with zero official URLs captured. A later no-search-API replay of three retained URLs recorded `SEARCH_PAGE` for `openelab.de` and `bioledex.de`, and `ROBOTS` for `homebrainz.de`; `whoffice.de` was not retried. Those older stage labels did not include HTTP status or underlying exception. Therefore explicit robots disallow versus robots fetch failure, 404/403 versus redirect/DNS/TLS/encoding, connection versus read timeout, and body-size failure are **UNKNOWN for those four historical attempts**. No legal identity, official ownership, country, product or channel-role evidence reached extraction. The exact URLs and statuses remain in [Live customer discovery](LIVE_CUSTOMER_DISCOVERY_REPORT.md).

Code paths explain how evidence could be lost without showing that a particular past site was affected: the former [`robotsAllows`](../src/official-discovery.ts) applied every `Disallow` group to our user agent, treated any `*`, `?` or `$` in a rule as a blanket block and ignored `Allow`; a failed search-hit page could terminate that site's path when no same-host alternate existed; the transport rejected unexpected gzip/deflate/br rather than decoding within the size cap. The former success counter also inspected the shared cross-site `sources` array, so two sites with the same legal name could be miscounted. These are code-level defects or diagnostic gaps, **not established historical causes** of a named site's failure.

## 3. Was useful provider content discarded?

| Provider field | Actual adapter behavior | Evidence status |
|---|---|---|
| Exa `results[].entities[]` company | Parses the first company name, description and headquarters country into `metadata`; other company entities are ignored. | Extractor marks these facts `NEEDS_REVIEW`, with `PROVIDER_COMPANY_DATA`; no independent official identity. Exa live output rights remain default `UNKNOWN` outside explicit local policy. |
| Exa `results[].highlights[]` | Requests highlights; retains only the first as `snippet` when display and excerpt rights allow. | Other highlights and page `text` are not passed to the candidate contract. Historical raw response was not retained, so actual lost useful passages cannot be counted. |
| Tavily `results[].content` | Retains as `snippet` when display and excerpt rights allow; keeps title, URL, score and retrieval time. `include_raw_content` is false. | Previously not used in website selection; now used as a bounded routing cue. It is `OVERSEAS_WEB` provider content, never direct-site evidence. |

The API contracts support these fields: [Exa Search](https://exa.ai/docs/reference/search) documents `entities` and `highlights`; [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search) documents `content` and URL-based results. A provider excerpt can be useful to choose a page or frame a review question, but it does not prove that our safe fetcher accessed the publisher's site. The adapters have not been changed to retain full raw responses or unapproved excerpts.

## 4. Website fetcher defects and repairs

- **IMPLEMENTED / MOCK PASS:** robots parsing now selects the matching user-agent group and applies longest matching Allow/Disallow rules, including `*` and `$`. Unknown/unavailable robots responses still block access. This follows the [Robots Exclusion Protocol](https://www.rfc-editor.org/rfc/rfc9309) and the documented [rule precedence behavior](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec). It does not reinterpret the historical homebrainz outcome as permission to crawl.
- **IMPLEMENTED / MOCK PASS:** a failed search-hit page may try a distinct same-host homepage under the same robots, HTTPS, DNS-pinning, redirect and timeout controls. A 401/403, explicit robots denial or cross-host redirect stops fallback. Optional-page failure no longer drops already obtained legal/product evidence.
- **IMPLEMENTED / MOCK PASS:** the pinned HTTP transport decodes gzip, deflate and Brotli with both compressed and decompressed size caps. Unexpected encodings still fail. The 1 MiB absolute limit, per-request byte limit, public-DNS validation, IPv4/IPv6 checks, TLS hostname validation, redirect revalidation and 25-second service deadline remain.
- **IMPLEMENTED / MOCK PASS:** future outcomes distinguish `ROBOTS_UNAVAILABLE`, `ROBOTS_DISALLOWED`, `ACCESS_RESTRICTED`, `WEBSITE_HTTP`, `DNS_TLS_ERROR`, `REDIRECT_ERROR`, unsupported/failed content decoding, empty HTML, missing imprint, size and timeout, plus the failure stage and HTTP status when available. Connection versus response-read timeout is still not separately measured; it remains **UNKNOWN** until a permitted instrumented run.
- **IMPLEMENTED / MOCK PASS:** site success uses only that site's own sources; a URL-derived source ID now includes meaningful query parameters, preventing same-path evidence collision. [`service.ts`](../src/service.ts) already carries resolver partial sources through deadline reports and binds official records into entity extraction; the new service-level Mock test proves this handoff. No historical official record was present to lose in the 25→4→0 run.

## 5. Multi-source evidence and strict gate

The existing `SourceType`, `providerId`, `retrievedAt`, URL, usage policy, provenance and field-level `evidenceIds` remain the primary contract. `EvidenceRecord.acquisitionMethod` is an **optional additive field**: `PROVIDER_COMPANY_DATA`, `PROVIDER_PAGE_EXCERPT`, `DIRECT_OFFICIAL_WEBSITE`, `OFFICIAL_REGISTRY`, `OTHER_PUBLIC_SOURCE`, `AI_INFERENCE`. Current extraction emits provider-company or direct-site methods; registry and AI sources are not implemented. `AI_INFERENCE` evidence fails validation as objective company fact. A provider entity can merge with an official entity only with the same observed domain and exact company name, while different known legal names stay separate. Conflicting country evidence remains `NEEDS_REVIEW` and never strict `RECOMMENDED`. Direct official evidence is still required for verified identity/site ownership. The permission gate still runs before processing/display, with persistence checked separately.

Public interface migration: `EvidenceRecord.acquisitionMethod` and `CandidateDiagnostics.officialSelection` are optional; existing consumers compile unchanged. `OfficialDiscoveryResult.selection` is new for callers using the resolver directly. `resolveOfficialSites` gained optional final DNS/transport dependencies for offline contract tests; every call still passes through `safeFetchPublicPage` and its URL, DNS, robots, redirect and byte checks. Existing callers need no change. Rejection codes gained more precise website reasons, so consumers should handle unfamiliar codes as a non-success condition rather than assuming only the original enum values.

## 6. External limits versus unresolved facts

An HTTP 403, a path-specific robots denial, a captcha/login page, or a persistent timeout must remain a failed-access state. The current four-site record does not prove which of these occurred, except that one unified attempt timed out. This round did not access those companies again. Provider search snippets or an optional extraction API may not be used to circumvent a site's explicit restrictions or to label a URL as independently verified official evidence. No real model was called.

## 7. Minimum real retest, pending separate approval

1. **Website-only diagnostic:** zero search API calls and zero content-extraction calls. Revisit **one** already retained search URL from the prior permitted set with the repaired resolver, at most one site and at most seven bounded HTTP GETs (robots, up to three page choices, up to three legal-page choices). Provider charge **$0 / 0 credits**; ordinary network transfer cost is not quantified. Precondition: the site's robots response and path rules permit access; stop immediately on 401/403, explicit robots denial, cross-host redirect, size cap or deadline. This checks homepage fallback, compression and precise failure codes, but does **not** constitute a fresh search-driven E2E pass.
2. **If a fresh unified search run is needed:** request separate approval for **two Tavily basic searches, at most 2 credits**, and at most **two** selected sites under the existing 25-second service deadline. [Tavily's published pricing](https://docs.tavily.com/documentation/api-credits) says basic search costs one credit; the account's actual dollar charge depends on its plan (public pay-as-you-go reference: up to **$0.016 for 2 credits**). Stop after the two calls, on provider errors, permission denial or site access limits. This specifically checks cross-query URL IDs, the new selection counters, safe fallback and evidence binding. It is **not** a plan to search until three customers appear.
3. **Optional content extraction:** **0 requests in the minimum plan.** If later authorized for a permitted URL, [Tavily Extract](https://docs.tavily.com/documentation/api-reference/endpoint/extract) reports results and failed results separately and bills basic extraction at one credit per five successful URLs; [Exa Contents](https://exa.ai/docs/reference/get-contents) accepts known URLs, with public [Exa pricing](https://exa.ai/products/contents) listing $1 per 1,000 pages per content type. Account terms and publisher access must be checked first. Neither service output would be marked `DIRECT_OFFICIAL_WEBSITE`.

## Acceptance ledger

| Gate | Status |
|---|---|
| Evidence acquisition code and diagnostics | **IMPLEMENTED** |
| Existing 62 plus eight new offline tests | **MOCK PASS — 70/70** |
| Historical three real provider connections | **LIVE PASS** for API connectivity only |
| Repaired-code website and customer discovery | **NOT RUN** this round; prior 0/3 remains **PARTIAL** |
| New paid API or extraction use | **NOT RUN — 0 requests, 0 credits** |
| Production provider/publisher rights | **UNKNOWN / BLOCKED** for deployment |
| Real LLM, team integration, deployment | **NOT RUN** |

No team repository, production database, git history or payment setting was changed.
