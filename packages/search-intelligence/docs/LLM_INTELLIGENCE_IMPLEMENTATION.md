# Intelligence integration — 2026-11-28

## Status and model configuration

**IMPLEMENTED / MOCK PASS:** `IntelligenceSearchService` is an additive entry around `SearchIntelligenceService.run`. It calls an optional model once for multilingual query understanding/expansion and once for evidence-bound analysis, with `maxModelCalls` capped at 2. Each model call has a 5-second local ceiling and all stages share the caller's overall deadline (default 25 seconds). A planning timeout falls back to deterministic search. Without a model both stages return `NOT_RUN` and deterministic search still runs. Query suggestions are limited to three, checked for language, purpose, length, URLs, site filters and common legal-entity suffixes, and pass through the existing deterministic planner, provider router and request budget. A model query is advisory; it cannot create a candidate. The service does not change any candidate verification, tier or purchase intent from model output.

The team remote HEAD is `56055e3d29b89647caf8e6b53bad79f5f8735d0b` (read-only checked 2026-11-28). It contains documentation and prompts, no backend or final LLM configuration. The PRD mentions Qwen3.7-Flash as an initial trial but explicitly leaves the model ID, region and billing tier to be locked. No confirmed protocol, base URL, API key variable, timeout or token budget exists. `JsonChatModelAdapter` remains a configurable HTTPS JSON chat-completion adapter, **not** a claim that the team has chosen that protocol. Real model: **NOT RUN**. No model credential was used.

## Data and trust boundary

The planning call receives only caller-owned product context and target market. The analysis call receives only candidate facts and source records with explicit processing, display and LLM rights. Name and roles are omitted if their specific evidence is not authorized. Zhihu evidence is separate `domesticEvidence`; overseas market conclusions cannot cite it. `factSuggestions` include field, value, source quote, evidence ID and temporal status (`CURRENT`, `NEGATED`, `HISTORICAL`, `THIRD_PARTY`, `UNKNOWN`). `productRelation` is `DIRECT`, `APPLICATION`, `CHANNEL`, `POTENTIAL`, `IRRELEVANT` or `UNKNOWN` and needs its own evidence IDs. Market sections are demand, applications, channels, competition, opportunities, risks, next actions and domestic insight. Each statement needs evidence IDs; LIVE validation additionally requires exact structured claims. Unknown or mismatched IDs, unsupported roles, missing source quotes, unsupported product relations and obvious negated/current conflicts are rejected.

The optional `discoveredLeads` output can surface a company name from an authorized overseas/official search record only when the name appears in an exact cited quote from that same URL. The business result labels these `advisoryLeads` as `NEEDS_REVIEW`. They do not become `CompanyCandidate`, trigger an unapproved website fetch, or count toward strict auto-discovery; a later evidence-acquisition run must establish identity, country, business and own channel role.

This validation cannot prove full natural-language entailment. All model facts remain advisory. Official-site identity, country, business, channel role, trust level, permission, evidence conflicts and strict recommendation remain deterministic. No model score is a purchase probability. Search/webpage text is untrusted, and the adapter system prompt explicitly tells the model to ignore embedded instructions.

## Integration usage

```ts
const intelligence = new IntelligenceSearchService(searchService, approvedModel, 'LIVE');
const output = await intelligence.run(coreInput, {maxModelCalls: 2});
// output.search: unchanged MarketRunResult; output.queryPlanning and
// output.intelligence: independent states; model findings stay advisory.
```

Create `approvedModel` only after the team confirms exact protocol, endpoint, model ID, credential variable, per-call timeout, token cap and spend cap. The current JSON adapter has an explicit endpoint/model/key constructor, a 30-second timeout ceiling, a configurable output-token cap (default 1024, hard maximum 4096) and a 1 MiB response cap. It has no input-token accounting or team configuration resolver. A production model adapter must implement the confirmed API and enforce the team's total token and spend budget. Never instantiate one from unrelated account credentials.

## Smallest future live acceptance plan — approval required

After the team locks model settings and verifies source LLM rights, run one unbiased `IntelligenceSearchService` business call with no named company, at most **6** search API requests, at most **6** company sites and **7 GETs/site**, no paid content extraction, and an explicit 25-second business deadline unless the team approves a measured change. The proposed model allowance is **2 calls per run** (one planning, one analysis); exact input-token ceiling, model price and dollar cap must be calculated from the confirmed model before approval. Stop on exhausted budget, access restrictions, unsafe website resolution or sufficient evidence. Report discovered/displayable/review/recommended counts, market sections with URLs, rule-versus-model findings, provider and model latency/cost, and strict 0–3+ acceptance separately. Historical URLs and preselected names do not count toward strict auto-discovery. This plan does **not** authorize any call now.

## Remaining limitations

The three-provider live business path and actual semantic quality are **NOT RUN** with a model. Queries are screened syntactically; semantic detection of a named target in every language is not guaranteed, so a live acceptance run must inspect query telemetry before treating it as unbiased discovery. The current analysis input exposes supported candidate evidence values, not complete authorized webpage text; subtler negation and third-party ownership can remain unresolved. The quote validator checks exact source text and a few conservative contradiction patterns, but human or further deterministic verification is required for disputed facts. No model output may promote a review lead to a strict recommendation.
