# Evidence acquisition live retest — 2026-11-28

## Core recovery two-site validation — later on 2026-11-28

**PARTIAL for customer verification; LIVE PASS for bounded website acquisition, decoding and multi-page evidence transport.** This later run used the user-approved two-site plan with historical URLs, a transient local result provider, `SearchIntelligenceService.run`, the real official resolver and DNS-pinned safe fetcher. No search API, paid extraction or LLM request was made. The transient provider's `ok` status means only that it handed back a retained URL; it is not a fresh search success. The current local 2 MiB transfer / 4 MiB decoded profile was explicitly supplied. Robots checks preceded page access; no redirect occurred, and all fetched paths were allowed. No raw response body, cookies or request credentials were saved.

**Request count:** 8 GETs in two service runs (4 per site), followed by 2 GETs (robots plus the m2m product page) for a narrowly scoped safe-fetch diagnostic. **Total 10/14 GETs**, openelab 4/7 and m2m 6/7. The diagnostic was not counted as a second service acceptance run. No more site requests were made after the confirmed findings. Historical provider requests remain **70**; added provider fees **$0**.

| Site and stage | HTTP | Content-Type | Encoding | Wire / decoded bytes | Fetch elapsed | Result |
|---|---:|---|---|---:|---:|---|
| openelab robots | 200 | `text/plain; charset=utf-8` | br | 489 / 2,394 | 375 ms | Rules parsed; paths allowed |
| [openelab B2B IoT page](https://openelab.de/pages/b2b-iot-hardware) | 200 | `text/html; charset=utf-8` | br | 125,919 / 704,588 | 2,077 ms | Full body decoded; product match and channel role not established |
| [openelab imprint](https://openelab.de/pages/impressum-disclaimer) | 200 | `text/html; charset=utf-8` | br | 128,015 / 715,674 | 956 ms | Legal identity **OpenELAB GmbH**, official host and DE evidence built |
| [openelab home](https://openelab.de/) | 200 | `text/html; charset=utf-8` | br | 164,254 / 1,325,066 | 1,292 ms | Full body decoded; no qualifying own distributor/wholesaler/importer evidence |
| m2m robots | 200 | `text/plain; charset=utf-8` | gzip | 192 / 398 | 1,224 ms | Rules parsed; paths allowed |
| [m2m sensor page](https://www.m2mgermany.de/smart-sensors/) | 200 | `text/html; charset=UTF-8` | gzip | 10,215 / 42,060 | 266 ms | Full body decoded; strict Smart Home Sensor match absent |
| [m2m imprint](https://www.m2mgermany.de/impressum/) | 200 | `text/html; charset=UTF-8` | gzip | 8,432 / 34,825 | 346 ms | Legal page decoded, but pre-fix parser incorrectly selected **Germany GmbH** |
| [m2m home](https://www.m2mgermany.de/) | 200 | `text/html; charset=UTF-8` | gzip | 21,341 / 110,817 | 1,324 ms | Own `DISTRIBUTOR` role evidence built |
| m2m diagnostic robots + sensor page | 200 / 200 | same as above | gzip / gzip | UNKNOWN / UNKNOWN in this diagnostic | UNKNOWN | No raw body retained; main body contained smart and sensor terms, but no `home`/`KNX` term |

For the 8 service GETs, DNS validation returned a public pinned address; HTTP 200 over HTTPS confirms successful connection/TLS, while separate connection/TLS timing is **UNKNOWN**. All openelab HTML responses lacked a reported `Content-Length`; the m2m service responses declared 10,215, 8,432 and 21,341 bytes respectively. Final URLs matched the requested same-host URLs; redirect count **0**. The diagnostic's byte/timing details were not recorded and remain **UNKNOWN**. The table reports the safe fetcher's elapsed time per request, not a provider-internal duration.

### Service-level evidence and candidate result

- **OpenELAB:** resolver `attempted=1, succeeded=1`, three official page records, one deduplicated company and one `NEEDS_REVIEW` candidate. The imprint supported legal name, website and Germany (`identity`, `website`, `country` = SUPPORTED). `product`, `role`, and evidence-based recommendation reason remained MISSING; strict recommended count **0**. Body extraction and official evidence binding are **LIVE PASS** for the supported fields. This is not evidence that the company offers the current Smart Home Sensor product or is seeking to buy it.
- **m2m positive control:** resolver `attempted=1, succeeded=1`, three official records, but the pre-fix legal parser produced **Germany GmbH** instead of the known historical name **m2m Germany GmbH**. The service therefore held two unmerged `NEEDS_REVIEW` records: an unverified historical-title lead and the misnamed official record. The official record had country and own distributor role evidence, but product match MISSING; strict recommended count **0**. This run does **not** pass company-subject verification despite HTTP 200 and source construction. Purchase intent remains UNKNOWN.
- **Newly confirmed defects:** lowercase/digit-leading legal names were truncated by `legalNameFromImprint`'s initial uppercase constraint; the smart-sensor page had product terms in its main body but no Smart Home/KNX evidence, so a general observation should be kept separate from target-category verification. The parser now accepts lowercase/digit-leading legal names, and an explicit smart-sensor observation can create a review-only business fact without promoting a Smart Home Sensor category. Synthetic regression tests pass. **Neither post-fix behavior was re-run live**: the positive-control site had already used 6 of its 7 permitted GETs, and a full service replay would exceed the per-site budget.

### Acceptance ledger for this later run

| Capability | Status |
|---|---|
| Robots, public-DNS pinning, HTTPS page fetching | **LIVE PASS** on both selected sites |
| Independent transfer/decode caps, br/gzip decoding, complete response-head telemetry | **LIVE PASS** for these bounded responses; oversize failure after the new limit is **NOT RUN** |
| HTML/plain-text extraction and official page construction | **LIVE PASS** for identity/country on both sites and role on m2m; target product fit remains MISSING |
| Official facts bound through `SearchIntelligenceService` | **LIVE PASS** for observed identity/country/role evidence, with m2m legal-name misidentification disclosed |
| Correctly identified and strictly verified company | **PARTIAL**; OpenELAB lacks target product/channel proof and m2m's pre-fix name was wrong |
| Strict automatic three-company discovery | **PARTIAL / unchanged**; both URLs were preselected historical inputs and count **0** toward that gate |
| Post-fix m2m name/product observation | **MOCK PASS**, live replay **NOT RUN** |

This addendum supersedes the earlier one-site outcome below for the fetcher's current live capability; the original three-GET trace remains an accurate historical record.

## Scope and method

**PARTIAL.** This was the separately approved, one-site diagnostic from [the acquisition audit](EVIDENCE_ACQUISITION_AUDIT.md). The only input URL was the retained historical search URL `https://openelab.de/pages/b2b-iot-hardware`. Its original title/body was not replayed; the transient local input used a title derived from its URL solely to pass the existing site-selection heuristic and carried `historicalUrlReuse: true`. A local read-only historical-result provider supplied it to `SearchIntelligenceService.run`; **no real search provider was contacted**. The service called the actual `resolveOfficialSites` → `safeFetchPublicPage` → DNS-pinned TLS transport path, with `maxSites=1` and a transport-enforced maximum of seven real GETs. Local acceptance policies applied; this did not change production rights. The transient runner was removed after execution so it cannot accidentally repeat the authorized visit.

The first sandboxed run stopped at DNS with `DNS_TLS_ERROR` and **zero GETs**. That was an execution-environment failure, not evidence about the website. A retry outside the network sandbox resolved one public address and made exactly **three** GETs. The GET count below includes the robots request. No paid API, content-extraction endpoint, other company site, redirect or extra URL was contacted. Raw HTML and robots bodies were used in memory and not saved in this report or the retained metadata trace.

## Request trace

| # | Stage / URL | HTTP | Robots decision | DNS / connection / TLS | Content-Type | Encoding | Response bytes | Time | Text/evidence result |
|---:|---|---:|---|---|---|---|---|---:|---|
| 1 | `ROBOTS` — `https://openelab.de/robots.txt` | 200 | Parsed; selected page and `/` allowed | Public DNS pinned; HTTP 200 confirms connection and TLS completed; detailed timings UNKNOWN | `text/plain; charset=utf-8` | absent/identity | 2,394 raw and decoded | 403 ms | Nonempty rules; no company evidence expected |
| 2 | `SEARCH_PAGE` — `https://openelab.de/pages/b2b-iot-hardware` | UNKNOWN | ALLOWED | Public DNS pinned; response stream exceeded the cap; separate DNS/connect/TLS timings UNKNOWN | UNKNOWN | UNKNOWN | **Exceeded 700,000-byte cap**; exact count UNKNOWN | 716 ms | Aborted before a usable body; no extraction or evidence |
| 3 | `HOME_FALLBACK` — `https://openelab.de/` | UNKNOWN | ALLOWED | Public DNS pinned; response stream exceeded the cap; separate DNS/connect/TLS timings UNKNOWN | UNKNOWN | UNKNOWN | **Exceeded 700,000-byte cap**; exact count UNKNOWN | 958 ms | Aborted before a usable body; no extraction or evidence |

For #2 and #3, the pinned transport rejected the stream at the configured 700,000-byte cap before returning status and headers to the diagnostic wrapper. Their HTTP status, Content-Type, Content-Encoding, exact byte count and body text are therefore **UNKNOWN**. The successful robots fetch confirms that DNS, pinned HTTPS and robots parsing worked for that request. No redirect was observed. Compressed-body decoding was **NOT RUN on a real HTML response** because neither page reached decoding; it remains **MOCK PASS** only. There was no explicit robots disallow, login, CAPTCHA or HTTP 403 in this trace.

## Business-chain outcome

The resolver selected one site and returned `RESPONSE_TOO_LARGE` at `SEARCH_PAGE`, with **0 official sources**. The service received one historical search URL, passed local permission checks, extracted **0** company entities, bound **0** official evidence records and returned **0** candidates at every recommendation tier. Company identity, official ownership, country, product and channel-role evidence are all **UNKNOWN**; none is marked verified. `service.status: ok` reflects the local historical-result provider returning its one retained URL, **not** a new search API success or an official-site success. The strict automatic customer-discovery count is unchanged: **PARTIAL, 0/3 in the last real search run**. This historical-URL visit cannot count toward that gate.

The live trace proves the robots decision and bounded, DNS-pinned website transport. It does not prove HTML extraction, evidence construction, evidence binding, compressed HTML decoding or source-ID behavior on a real website. Those paths remain supported by offline tests only.

## Stop-condition defect found and repaired

The version used for the visit attempted the permitted homepage after the search page hit `Response too large`. That was within the seven-GET numeric cap but violated this retest's instruction to stop a site after a safety-limit failure. [`official-discovery.ts`](../src/official-discovery.ts) now treats size, unsafe URL/DNS, unsupported or broken content encoding, access restriction, cross-host redirect, explicit robots denial and per-host rate limiting as terminal for that site's next-page attempts. If an optional page fails after earlier evidence was built, the resolver preserves those earlier sources and stops further optional visits. A new synthetic transport test confirms that an oversized search page produces only robots plus that page, without homepage fallback. **The repaired stop behavior was tested offline, not on the real site; there were no further GETs.** SSRF, robots, TLS pinning, redirect checks, response cap and deadlines remain enabled.

The pinned transport now makes observed encoding and byte counts available to a bounded diagnostic wrapper after successful responses; this did not broaden the public `SafePage`/service contracts. The earlier robots, same-site fallback, compression, per-site counting, source-ID and acquisition-method repairs remain **MOCK PASS** where this live run could not exercise them.

## Budget and acceptance ledger

| Item | Actual | Status |
|---|---:|---|
| New search API requests / paid extraction requests | 0 / 0 | Within authorization |
| Sites / real GETs, including robots | 1 / **3 of 7** | Within authorization; stopped after diagnosing size failure |
| New provider credits / known provider charge | 0 / **$0** | No provider call |
| Historical provider calls | **70**: Zhihu 5, Exa 20, Tavily 45 | Unchanged |
| Real robots/DNS-pinned GET | 1 successful robots response | **LIVE PASS** for this narrow path |
| Real HTML body / official evidence / candidate | 0 / 0 / 0 | **PARTIAL** |
| Stop-on-size repair | 1 new test; **71/71 tests passed**, 0 failed | **IMPLEMENTED / MOCK PASS** |
| Production rights, real LLM, team integration and deployment | Not exercised | **UNKNOWN / NOT RUN** |

Executed `npm run build`, the one-site transient runtime runner twice (first sandbox DNS failure, second network-enabled run), `npm run typecheck`, and `npm test`. No team repository, production database, git history or payment setting was changed. Another live visit or larger response limit needs a separate scoped decision; this report does not authorize either.
