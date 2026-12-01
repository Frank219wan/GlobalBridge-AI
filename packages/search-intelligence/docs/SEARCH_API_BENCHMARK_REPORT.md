# Search API benchmark — Phase 3 status

## Phase 4 bounded Live sample — 2026-11-27

Three user-approved Tavily basic company-discovery calls: **3/3 HTTP 200**, **3/3 nonempty**, 25 total search items, end-to-end durations 1,364 / 1,411 / 3,196 ms (P50 1,411 ms; nearest-rank P95 3,196 ms), **0/3 provider errors**, **3 credits**. The unified business run produced 0 official evidence sources and 0 companies, so HTTP success is not effective business success. This tiny mixed-query sample cannot establish production stability. Cumulative provider calls: **70** = Zhihu 5, Exa 20, Tavily 45. Known Exa charge stays **$0.133**; Tavily cumulative usage is **41 credits**, dollar charge unavailable. The historical 67-call figures below predate this repaired-code sample. No further provider calls were made after the three-credit approval cap.

## Phase 3 final update — 2026-11-27

The final business run added 1 Zhihu and 11 Tavily requests. All **12/12 were HTTP 200 and nonempty**, but the customer-discovery gate returned zero VERIFIED companies. For the 11 new Tavily requests, end-to-end P50/P95 were **1,714/4,635 ms** and reported usage was **11 credits**. One Zhihu insight request returned 10 items in 816 ms; those items are not German-company leads. Total cumulative provider calls are **67**: Zhihu 5, Exa 20, Tavily 42. Known Exa API cost remains **$0.133**; Tavily cumulative reported usage is **38 credits**, without a dollar conversion. The two historical Tavily timeouts remain in the cumulative record; final calls had no timeout.

Exa's 20 cumulative requests include a 10-call recent benchmark (10/10 HTTP 200, 10/10 nonempty, P50/P95 1,679/2,952 ms) and older discovery/E2E calls under mixed conditions. Tavily's 42 include targeted site-filter troubleshooting and general searches, also not one homogeneous sample. **Stability status: PARTIAL** despite exceeding 20 raw calls per provider. Valid business-company hit rate is reported by the service funnel, not by dividing companies by all provider requests. The 10 final Zhihu/market-insight results, Exa benchmark calls, empty responses and provider errors are excluded from the company-discovery denominator. Earlier benchmark rows below are historical.

## Phase 3.2 bounded sample (current)

The shortlisted providers now have at least 20 **cumulative real calls**, including earlier Phase 2/3.1 requests; the new calls below are fully recorded and use distinct Germany B2B/channel queries. Historic calls had mixed query and test conditions, so the 20-call totals are not a single homogeneous production benchmark.

| Provider | New calls | HTTP 200 | Nonempty | P50 / P95 end-to-end | New observed usage | Cumulative calls |
|---|---:|---:|---:|---:|---:|---:|
| Exa | 10 | 10/10 | 10/10 | 1,679 / 2,952 ms | $0.070 | 20 |
| Tavily | 21 | 21/21 | 15/21 | 3,493 / 6,836 ms | 19 credits; dollar cost unavailable | 31 |

Two Tavily HTTP 200 responses produced provider-level errors with no results, demonstrating why HTTP success and usable response rate must be separated. The new Exa benchmark returned 50/50 structured company fields, but **zero were eligible for this phase's deliverable output** because the adapter retained default UNKNOWN rights; those fields were counted only in memory for metrics. Tavily search itself does not supply a verified company entity. Its general queries returned many unrelated sites; the unified service reached two new fully verified firms only after safe official-site checks. Thus 50 structured Exa rows and Tavily nonempty results must not be counted as customers.

Across all phases: 55 real provider requests (Zhihu 4, Exa 20, Tavily 31). Known Exa cost $0.133; Tavily 27 credits, with no known dollar conversion. The new 21 Tavily calls all returned HTTP 200; older Tavily calls include two timeouts. The latter nine scoped m2m attempts exposed variable empty/error responses and website timeouts without producing a strict candidate. They were troubleshooting calls, not evidence of production stability. The small, heterogeneous sample cannot establish production reliability.

## Historical Phase 3 baseline

Phase 3 made no Exa, Tavily or Zhihu API calls. The comparable six-query Phase 2 benchmark remains: Exa 6/6 HTTP 200, 30 results, P50 1,653 ms, P95 1,955 ms, reported $0.042; Tavily 6/6 HTTP 200, 28 results, P50 2,503 ms, P95 6,655 ms, reported 6 credits and unknown dollar cost. Across all Phase 2 calls: Zhihu 3/3 HTTP 200, Exa 10/10 HTTP 200 (one valid empty), Tavily 6/8 HTTP 200 (two timeouts). Phase 2 Exa total $0.063. User manual curl calls are excluded.

Unique-company count, official-site hit rate, channel-role hit rate and independently verified evidence coverage were not established by this benchmark. Phase 3 manual official-site review is separate and does not retroactively convert search results into verified provider discoveries. The target of 20 calls per shortlisted overseas provider was NOT RUN: remaining account quota/authorized spend and output rights have not been confirmed, and repeating calls merely to raise the sample count would not improve business validation. The current sample cannot establish production stability.
