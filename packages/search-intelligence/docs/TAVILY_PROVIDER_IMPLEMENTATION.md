# Tavily Provider implementation — 2026-11-26

`TavilyProvider` sends POST `/search` with Bearer auth, query, bounded result cap, search depth, general topic, mapped Germany country filter, and optional domain/language filters. `include_answer=false` and `include_raw_content=false` are fixed defaults. `include_usage=true` asks for credits; response `usage.credits` is recorded when present. It parses title, URL, short content when policy permits, original rank and raw relevance score. The score is never treated as company validity or purchase intent. Monetary cost stays `null` because the API response provides credits rather than dollars in this run.

It handles auth, limits, 5xx, timeout, invalid JSON and invalid results. It is used for market/web evidence and as a single allowed fallback when Exa fails and the caller has a spare request budget. Default rights UNKNOWN suppress display and candidate extraction.

The [official Tavily Search reference](https://docs.tavily.com/documentation/api-reference/endpoint/search) documents `include_usage` and `usage.credits`. The user's earlier manual curl result is separate from this module's tests.
