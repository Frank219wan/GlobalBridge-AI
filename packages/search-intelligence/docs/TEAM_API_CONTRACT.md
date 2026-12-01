# Team API contract audit — read-only, 2026-11-26

Update 2026-11-28: Core additions are optional `MarketRunResult.businessStatus`, `CompanyCandidate.discoveryStatus`, and `EvidenceRecord` provenance already documented in the handover. `toPersistableDraft` now requires production-scoped, account-specific rights for LIVE source persistence and can carry `businessStatus` to a future MarketRun. The team repository was not modified or rechecked this round; the last known snapshot remains the historical hash below. See [code review recovery report](CODE_REVIEW_RECOVERY_REPORT.md).

Update 2026-11-27: read-only `git ls-remote origin HEAD` returned the same `56055e3d29b89647caf8e6b53bad79f5f8735d0b`. No newer code-backed route or schema exists. See [handover](SEARCH_INTELLIGENCE_HANDOVER.md) for the final module mapping. The earlier audit below remains valid.

Latest accessible team commit after `git fetch`: `56055e3d29b89647caf8e6b53bad79f5f8735d0b` (2026-11-25). The repository contains README and product/engineering/Zhihu documents only. There is **no Next.js project, API Route Handler, Prisma schema, migrations, session implementation, product model or customer model to edit**. The following is a documented target contract, not a running server.

Source: [team API contract](https://github.com/Frank219wan/GlobalBridge-AI/blob/main/docs/engineering/API-CONTRACT.md), [technical design](https://github.com/Frank219wan/GlobalBridge-AI/blob/main/docs/engineering/TECHNICAL-DESIGN.md), and [responsibilities](https://github.com/Frank219wan/GlobalBridge-AI/blob/main/docs/engineering/TEAM-RESPONSIBILITIES.md).

| Route | Documented input/output and required B adapter |
|---|---|
| POST `/api/market-runs` | `productId,countryCode`; A's session supplies `workspaceId` and owned product. B maps a product snapshot to `MarketRunInput`; result needs `runId`, total/source statuses, searchedAt, market conclusion, permitted sources/candidates. |
| GET `/api/market-runs` and `/{id}` | Workspace-scoped history/details, saved state and historical timestamp; only approved retained fields. |
| POST `/api/customers` | `runId,candidateId`; server re-reads candidate in same workspace, requires independent evidence and persistence rights, deduplicates by normalized domain while surfacing legal-name conflicts. |
| GET `/api/customers/{id}` | Workspace-scoped customer background, match reasons, evidence and linked product. |

The documented error envelope contains `code,message,requestId` plus optional `fieldErrors`. All-source failure maps 503; overall deadline exhaustion 504; partial success 200; field errors 422; workspace limit 429; version/content conflict 409. Search guidance is 8 seconds per source and 25 seconds overall. B should use a storage transaction only for persistence, never for external calls.

`src/integration-example.ts` shows product-to-core and rights-filtered draft mapping without creating a route or schema. A still needs to freeze workspace/product IDs, session/tenant handling, DB columns, version and retention rules. C still needs customer/product IDs, reopenable report and evidence handoff fields. No team files were modified.
