# Phase 4 search quality root cause — 2026-11-27

## Post-repair bounded Live update

After the offline repairs, the user approved at most three Tavily basic calls / three credits. One unified-service run with three generic German B2B planner queries used exactly **3 Tavily requests and 3 credits**; all were HTTP 200 and nonempty, yielding 25 permitted search items. `RuleEntityExtractor` found 0 structured companies in those search items, which is expected for unstructured Tavily pages. The bounded official resolver attempted four sites and succeeded at none: three `INSUFFICIENT_EVIDENCE`, one `WEBSITE_TIMEOUT`. Thus extracted page entities, unique companies, visible candidates, review candidates and recommended candidates were all 0. Permission was `PERMITTED`; `status=ok` means technical search success, not business success. This confirms the main remaining loss is the search-result-to-official-page bridge, before product/role tiering can help.

A no-API, three-domain website replay using only the retained allowed URLs and the safe fetcher found two failures at `SEARCH_PAGE` (openelab.de, bioledex.de) and one at `ROBOTS` (homebrainz.de). No official source was obtained. These stage labels were added to `OfficialDiscoveryResult.outcomes`; this replay is diagnostic, not a new unified-service customer acceptance run. The fourth site, whoffice.de, timed out in the unified run and was not retried. No access condition, response cap or timeout was bypassed.

## Evidence and denominator

No new provider or website request was made for this audit. The retained Phase 3 reports contain aggregate counts and bounded URLs, not raw provider responses or complete per-result replay records. The 67 historical API requests served different purposes: Zhihu 5 domestic insight, Exa 20 mixed discovery/benchmark, Tavily 42 mixed research/discovery/troubleshooting. Their combined total is not a customer-discovery denominator. The last four unified service runs spent 12 requests (Zhihu 1, Tavily 11). The Tavily discovery calls produced 103 items and the Zhihu insight call produced 10 items under a local permission policy. Up to 16 official-site checks were attempted. At least IT-AT GmbH and PSsystec GmbH reached partial entity verification; zero reached the strict complete gate. The final two-query run had 15 Tavily results and four website failures. Middle-run page rows were truncated in the retained console; exact aggregate extraction and loss percentages cannot be recovered. We did not replay unretained raw output.

## Code-level funnel

| Stage | Observed last four runs | Code and loss mechanism |
|---|---|
| Search | 103 Tavily discovery items, 10 separate Zhihu insights; all 12 calls HTTP 200 and nonempty | `service.ts` records provider response separately from candidate output. No provider failure or permission denial explains these four local runs. Exa was not in their candidate path. |
| Permission | 113 items permitted under explicit local policy | `service.ts` applies `canProcess` and `canDisplay`; production defaults remain UNKNOWN. The local zero is downstream of this gate. |
| Official selection | At most four domains per service run, up to 16 attempts | `official-discovery.ts` ranks URL/title cues, excludes directories, then slices to `maxSites=4`. A search hit without structured company metadata cannot become a firm in `entities.ts`; it needs a successful official-site resolution. |
| Official fetch and identity | At least two partial firms; final two-query run 0 page entities | `official-discovery.ts` requires robots access, a bounded page, an imprint with a legal name, and matching-host pages. Voltus and herry-24 exceeded response size; whoffice timed out; bnt-onlinestore lacked legal evidence. A 200 search response is therefore not a 200 verified website. |
| Field evidence | Partial firms lacked product and/or target channel role | `official-site.ts` needs primary-content product terms and explicit role phrases. Its per-page legal-name check can also omit a related page when that page shows only a brand; we kept this conservative boundary because attributing a nameless page to a legal entity requires an explicit cross-page ownership proof. |
| Strict recommendation | 0 complete candidates | `verify.ts` requires supported identity, site, target country, product, role and traceability. `service.ts` previously counted all displayable candidates in its summary while the strict diagnostic counted only VERIFIED. Thus zero strict qualified is not zero discovered leads. |

## Three leading blockers

1. **Search-to-official selection loss.** Discovery results are mostly unstructured pages; only four ranked domains enter site verification per run. This is demonstrated by 103 permitted search items versus at most 16 website attempts, although the exact number of distinct businesses in those 103 items is unknown.
2. **Safe website retrieval and legal-identity gate.** The last run's four attempts failed for explicit size, timeout or evidence reasons. Limits remain in force; a timeout is not evidence that the firm does not exist.
3. **Specific field evidence.** The partial firms lacked product/role proof. A generic sensor or manufacturer listing cannot establish Smart Home distribution, protocol compatibility or procurement intent.

## Repairs and remaining uncertainty

`verify.ts` now distinguishes a known country/product/role mismatch (`CONFLICT`) from absent evidence (`MISSING`). `service.ts` exposes `RECOMMENDED`, `NEEDS_REVIEW` and `LOW_RELEVANCE` while retaining the previous strict `VERIFIED` gate; it counts website resolver successes separately from fully recommended firms. Its legacy `diagnostics.rejected` list means failure of a strict gate, not necessarily removal from display: visible review/low-relevance candidates remain in `candidates` and their verification rejection row now carries `candidateId`. `official-site.ts` now includes the hostname in source IDs so identical paths on different sites cannot collide at `service.ts` normalization. The collision was a demonstrated code defect, not a demonstrated cause of any specific historical rejection. Offline Mock fixtures test the fixes. No legally retainable raw Live response set exists for a full offline replay, so the historical four runs cannot be recomputed on this version without new requests.

No proof currently supports three search-driven, runtime-verified German candidates on the repaired code. The bounded Phase 4 Live search ran and returned zero candidates; model inference and production integration remain unrun.
