# Exa Provider implementation — 2026-11-26

`ExaProvider` sends POST `/search` with `x-api-key`, `type:auto`, `category:company`, bounded `numResults`, and highlights. It uses an injected transport for tests or native fetch for live calls. It maps HTTP/auth/quota/limit errors, timeout, non-JSON and missing results. It preserves provider rank, result ID, title, URL, request ID, end-to-end duration, API `searchTime` (milliseconds) and `costDollars.total` when supplied. Missing cost is `null`, not zero. Nullable headquarters and workforce are never filled in. Only company name, description and country from structured entities enter candidate metadata; personal contact fields are ignored.

Structured Exa entities are provider claims, not independently verified legal names, websites, roles or purchase intent. The current verifier requires official-site evidence for VERIFIED. Default usage rights are UNKNOWN, so the service suppresses live results from display and downstream candidate extraction until terms are confirmed.

Current [official Search API reference](https://exa.ai/docs/reference/search) supports the request/response fields above. The user previously ran one manual curl request; this module's live results are counted separately in the benchmark report.
