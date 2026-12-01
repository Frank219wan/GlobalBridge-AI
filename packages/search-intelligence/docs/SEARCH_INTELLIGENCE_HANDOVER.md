# Search Intelligence Core handover — 2026-11-27

## Intelligence integration update — 2026-11-28

`IntelligenceSearchService` is now an additive public business entry around `SearchIntelligenceService.run`: optional bounded Mock/approved-model query planning, unchanged three-provider search and evidence acquisition, then permission-filtered company and market intelligence. It returns `{search, queryPlanning, intelligence, advisoryLeads, marketIntelligence, customerIntelligence}`. `advisoryLeads` are quote-bound `NEEDS_REVIEW` hints, never strict candidates. The `search` field retains the existing `MarketRunResult` contract. The new optional `MarketRunInput.querySuggestions` is screened by the planner and remains subject to `maxQueries`/`requestBudget`; old callers need no migration. Model suggestions never alter candidate verification, recommendation, or purchase intent. The current team HEAD `56055e3d29b89647caf8e6b53bad79f5f8735d0b` still contains docs only; the PRD names Qwen3.7-Flash as a trial, not a locked model configuration. No backend or model settings were invented. See [implementation](LLM_INTELLIGENCE_IMPLEMENTATION.md), [evaluation](LLM_EVALUATION_REPORT.md), and [market status](MARKET_INTELLIGENCE_REPORT.md).

For the documented team routes, map `Product` to `ProductContext`, create a team-owned `MarketRun` from `output.search` plus model stage statuses, map only permission-allowed candidate facts/evidence to `CustomerCandidate`/`SourceEvidence`, and let `POST /api/customers` convert only a same-workspace, persistable, rule-verified recommended candidate. `GET /api/market-runs` and `GET /api/customers/{id}` must remain workspace-scoped. Model analysis is advisory and should be shown with evidence IDs and source URLs, separately from verified company facts. The documented error envelope is `{code,message,requestId,fieldErrors?}`. The team repository was not modified. Production permission, real model, integrated backend and deployment remain **NOT RUN/BLOCKED** as described in the permission matrix.

## Bounded live-validation update — 2026-11-28

The approved [two-site retest](EVIDENCE_ACQUISITION_LIVE_RETEST.md) made **10 real GETs total**, with 0 paid search, extraction or LLM calls. Current safe fetcher acquired and decompressed previously oversized openelab pages under the explicit local 2/4 MiB profile and built legal/DE evidence through the service. The m2m control supplied live distributor-role evidence but revealed a legal-name parser truncation; its correction and review-only smart-sensor observation are offline-tested, with no post-fix live replay under the per-site cap. **86/86 tests pass**. `SearchIntelligenceService.run` remains the integration entry; strict customer discovery, production rights, team integration and deployment remain **PARTIAL / UNKNOWN / NOT RUN** as applicable. Historic provider use remains 70 calls. The team repository was not modified.

## Code review driven contract update — 2026-11-28

The package remains standalone and the team repository was not modified. `SearchIntelligenceService.run` now returns additive `businessStatus` and per-candidate `discoveryStatus`; provider `ok` can coexist with business `NO_VERIFIED_CANDIDATES` or `LEADS_NEED_REVIEW`. The official resolver callback can receive `ProductContext` and `TargetMarket`; integration code should forward both to `resolveOfficialSites` so non-German facts use the correct context. The service's existing provider/source/candidate fields remain compatible. `SourceUsagePolicy.authorizationScope` distinguishes `LOCAL_ACCEPTANCE` from account-specific `PRODUCTION`; `toPersistableDraft` excludes locally accepted LIVE sources. Safe fetch options add separate transfer/decoded caps and an observation callback while retaining `maxBytes`. A JSON chat adapter is available only when the team supplies an approved HTTPS endpoint, model ID, credential and budget; real LLM is **NOT RUN**. [Recovery report](CODE_REVIEW_RECOVERY_REPORT.md) records tests, limitations and the separately approvable two-site retest. Current status: **85/85 MOCK PASS**, strict discovery **PARTIAL**, team/production deployment **NOT RUN**.

## Live evidence acquisition retest — 2026-11-28

The authorized historical-URL test made **3 real website GETs** and no provider calls. Robots and public DNS checks passed; both target pages exceeded the unchanged 700 KB limit before their content types could be reported, so no official evidence entered the service. The resolver's safety-stop behavior was corrected afterward and **71/71 offline tests pass**. Direct official verification remains **PARTIAL/NOT LIVE PASS** for the repaired code; production rights, team integration and deployment are still unaccepted. See [live retest](EVIDENCE_ACQUISITION_LIVE_RETEST.md). The additive public evidence contracts described below are unchanged by this narrow fix.

## Evidence acquisition recovery addendum — 2026-11-28

The public `service.run` entry and existing candidate fields remain. Additive fields: `CandidateDiagnostics.officialSelection` (permitted input, invalid URL, excluded domain, heuristic filter, duplicate domain, eligible sites and budget truncation) and `EvidenceRecord.acquisitionMethod` (provider company data versus direct official evidence; optional for older records). `OfficialDiscoveryResult.selection` is now returned by the resolver; optional final DNS/transport dependencies support offline tests while keeping every request inside the pinned safe fetcher. Website rejection codes have more precise variants. Team mappers should preserve unknown enum values as non-success and continue to gate display/persistence using each source policy. Existing caller signatures are unchanged. The corrected source IDs are stable URL hashes when provider IDs are absent and URL-derived official IDs for meaningful query paths; consumers must not assume prior fallback rank IDs remain stable across versions.

The current **70/70 offline tests** prove the new diagnostics, bounded fallback and evidence handoff with Mock pages. No website or provider API was called in this recovery round. The previous last Live discovery run remains **PARTIAL, 0/3 strict**; repaired-code Live results are **NOT RUN**. Exa company fields and Tavily snippets may guide review when their policy permits, but only direct official evidence may verify site ownership. See [full acquisition audit](EVIDENCE_ACQUISITION_AUDIT.md) and [permission matrix](PROVIDER_PERMISSION_MATRIX.md). Team repository, auth, database and frontend were not modified.

## Phase 4 addendum — 2026-11-27

`CompanyCandidate.recommendationStatus` has `RECOMMENDED`, `NEEDS_REVIEW` and `LOW_RELEVANCE`. The existing `verification.dimensions` distinguish `SUPPORTED`, `MISSING` and evidenced `CONFLICT`; unknown protocol and purchase intent remain unknown. Only `RECOMMENDED` counts toward strict customer acceptance. `MarketRunResult.diagnostics` adds review and low-relevance counts and now counts successful official-site resolutions independently of fully recommended firms. `toPersistableDraft` separates all permitted candidate IDs into recommended, review and low-relevance IDs; it still excludes any source/evidence without persistence rights. A team customer conversion should require an approved recommended record and workspace ownership. Review records can be displayed only when every evidence policy allows display; save them only when every policy allows persistence. The independent package does not create the team's routes, database or customer records.

`EvidenceBoundLLM` is provider-neutral. `assembleIntelligenceInput` includes only explicitly LLM-authorized, processable and displayable evidence. `runIntelligence` returns advisory analysis without modifying candidates or rule verification, and returns `NOT_RUN` when no model is provided. Mock contract behavior is tested; real model accuracy and calls remain NOT RUN. See [LLM contract](LLM_INTELLIGENCE_CONTRACT.md) and [root cause](SEARCH_QUALITY_ROOT_CAUSE.md). The last known local team checkout is `56055e3d29b89647caf8e6b53bad79f5f8735d0b`; a fresh remote HEAD check failed DNS resolution on 2026-11-27, so a newer commit cannot be ruled out. No team files were changed.

Post-repair local Live acceptance used exactly 3 Tavily basic calls / 3 credits through the unified service and returned 25 permitted search items but 0 official sources and 0 candidates. Strict customer discovery is **PARTIAL**, not LIVE PASS. Cumulative historical plus current provider use is 70 requests (Zhihu 5, Exa 20, Tavily 45), known Exa $0.133 and Tavily 41 credits. No further provider calls are authorized under the spent cap. See [Live report](LIVE_CUSTOMER_DISCOVERY_REPORT.md).

## Scope and installation

This is an independent, private TypeScript package. Node 22 was used for this acceptance; the intended team runtime is Node 24 LTS. From `packages/search-intelligence/`, run `npm ci`, `npm run typecheck`, `npm test`, and `npm run demo`. `npm test` and `npm run demo` use Mock data. Put `ZHIHU_ACCESS_SECRET`, `EXA_API_KEY`, and `TAVILY_API_KEY` in ignored `.env.local`; never log or commit that file. Live commands spend provider quota and must be capped. The package requires network access to the three provider endpoints, DNS lookup and HTTPS egress for approved official sites. It has no database, auth, frontend or model dependency.

The public package root `@globalbridge/search-intelligence` exports `MarketRunInput`, `MarketRunResult`, `SearchResult`, `SourceUsagePolicy`, `CompanyCandidate`, `SearchIntelligenceService`, `ZhihuRealProvider`, `ExaProvider`, `TavilyProvider`, `OverseasRouter`, `resolveOfficialSites`, `toCoreInput`, `toPersistableDraft`, and the evidence-bound LLM contract. Generated declarations are in `dist/src/index.d.ts`. Provider defaults are `authorization: UNKNOWN`. `resolveOfficialSites` also defaults to UNKNOWN; a production caller must supply an account and site-specific policy after review.

## Business invocation

```ts
import {
  SearchIntelligenceService, ZhihuRealProvider, TavilyProvider,
  resolveOfficialSites, unknownPolicy, type SourceUsagePolicy,
  type MarketRunInput
} from '@globalbridge/search-intelligence';

const approvedTavilyPolicy: SourceUsagePolicy = /* reviewed account-specific policy */ unknownPolicy('LIVE');
const approvedZhihuPolicy: SourceUsagePolicy = /* reviewed event/account policy */ unknownPolicy('LIVE');
const sitePolicyFor = (_origin: string): SourceUsagePolicy => unknownPolicy('LIVE');
const service = new SearchIntelligenceService(
  {zhihu: new ZhihuRealProvider({usagePolicy: approvedZhihuPolicy}),
   overseas: new TavilyProvider({usagePolicy: approvedTavilyPolicy})},
  undefined, undefined,
  (results, signal, report) => resolveOfficialSites(results, signal, 4, report, sitePolicyFor)
);
const input: MarketRunInput = {
  product: {name: 'Smart Home Sensor', category: 'Smart Home Sensor',
            targetRoles: ['DISTRIBUTOR', 'WHOLESALER', 'IMPORTER']},
  targetMarket: {countryCode: 'DE', languages: ['en', 'de']},
  provenance: 'LIVE', maxQueries: 4, requestBudget: 4, deadlineMs: 25_000
};
const result = await service.run(input);
```

The example's UNKNOWN policies intentionally suppress processing/display until replaced with reviewed rights. The `OverseasRouter` remains available for Exa-first company discovery, Tavily market/evidence searches and one bounded fallback. Because Exa output rights are still UNKNOWN by default, a production deployment must not use Exa results as displayed or persisted customers merely because API requests succeed. The local-acceptance helper is excluded from the public package export.

`MarketRunResult` separates technical `status` (`ok`, `partial`, `empty`, `timeout`, `error`), `permissionStatus`, per-provider `sourceStatuses`, `providerMetrics`, `sources`, `candidates`, `errors` and `diagnostics`. A technical `ok` does not mean three verified customers. Count deliverable customers only where `verification.status === 'VERIFIED'` and every displayed/persisted evidence item has the corresponding rights. Keep `provenance` (`LIVE`, `MOCK`, `HISTORICAL`, `DEMO`) on every layer. `toPersistableDraft` filters fields through `canPersist`; it is a draft DTO, not a database transaction.

## Team API mapping

The current team HEAD `56055e3d29b89647caf8e6b53bad79f5f8735d0b` is documentation-only. The routes below are the team's documented target contract, not implemented endpoints.

| Team route | Adapter responsibility |
|---|---|
| `POST /api/market-runs` | Team auth supplies `workspaceId`; fetch workspace-owned `Product`, map to `MarketRunInput`, call `service.run`, create `MarketRun` and permitted `SourceEvidence`/`Candidate` rows only after external calls finish. Return run status, provider statuses, diagnostics and permitted evidence. |
| `GET /api/market-runs` | Read workspace-scoped run history, timestamps and provider/permission states. Apply retention and visibility rules. |
| `POST /api/customers` | Require `runId,candidateId`; server rereads same-workspace run, requires VERIFIED evidence and persistence rights, checks legal identity and domain conflicts, then creates or links a `Customer`. |
| `GET /api/customers/{id}` | Read same-workspace customer with linked Product, source URLs, field status, role, match reasons and unknown fields. |

`Product` maps to `ProductContext`; `MarketRun` maps to `MarketRunResult` plus team IDs; `Candidate` maps to `CompanyCandidate`; `SourceEvidence` maps to `EvidenceRecord` with policy and provenance; `Customer` is a team-owned conversion of an approved Candidate, not a search result. Team auth, workspace ownership, Prisma schema, transactions, route handlers and frontend remain the team's responsibility. The documented error envelope is `code,message,requestId` with optional `fieldErrors`; map complete provider failure to 503, deadline to 504, validation to 422, conflict to 409, rate limit to 429, and partial usable results to 200 with explicit partial status.

## Future LLM contract and prompt

`EvidenceBoundLLM` accepts `EvidenceBoundAnalysisInput` and returns `EvidenceBoundAnalysisOutput`; no model is configured or called (**NOT RUN**). A future assembler must pass only evidence with `llmProcessingAllowed === true`. Tasks may include multilingual query suggestions, business semantics, multiple-role review, product/channel matching and market summaries. The output contains candidate IDs, roles, unknown fields, match reasons and market statements with evidence IDs. `validateEvidenceBoundOutput` rejects unknown candidate/evidence references and unsourced reasons. It does not prove a cited source actually supports a claim, so rule/human verification still gates final facts.

Suggested system prompt: “Use only the supplied evidence records. Do not create companies, locations, products, roles, purchasing intent or technical compatibility. Cite evidence IDs for every factual reason. Mark absent or conflicting facts UNKNOWN. Keep Chinese domestic insight separate from German market and company evidence. Return only the declared JSON contract.” Query expansion can be proposed without factual claims; generated queries still pass the existing router and request budget.

## Acceptance and remaining work

Offline tests: **58/58 pass**. Historical three-provider connections: LIVE PASS. Final no-name-hardcoding customer discovery: **PARTIAL** (single run 0; no three-company cumulative pass). Provider stability: PARTIAL because 20+ cumulative calls are heterogeneous. Production usage rights: UNKNOWN/BLOCKED pending written account/project scope. LLM, team integration and deployment: NOT RUN. See [final acceptance](PHASE3_FINAL_ACCEPTANCE.md), [permissions](PROVIDER_PERMISSION_MATRIX.md) and [candidate diagnostics](CANDIDATE_FILTER_DIAGNOSTICS.md). No team repository changes, commits, pushes, deployments or auto-recharges were made.
