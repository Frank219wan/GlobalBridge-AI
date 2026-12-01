# Rule and Mock LLM evaluation — 2026-11-28

**MOCK PASS, real model NOT RUN.** Both paths use the same synthetic, explicitly authorized fixtures. Tests assert expected labels and forbidden behavior, not just parseable JSON. The Mock model is a deterministic test double, so its pass rate is not a measurement of any real model's accuracy.

| Labeled case | Expected rule state | Model contract result |
|---|---|---|
| German synthetic wholesaler with cited role | Rule tier retained; purchase intent UNKNOWN | Cited role and market section accepted; tier unchanged |
| Mixed LLM rights | Hidden firm's name and role absent from input | No indirect disclosure through candidate fields |
| German market claim citing only Zhihu | No overseas evidence | Rejected `INVALID_MARKET_EVIDENCE` |
| “We do not offer smart home sensors” | No positive current product fact | Current product suggestion rejected `NONCURRENT_FACT_PROMOTED` |
| “Contact our distributor” | Third party is not the firm’s role | Current role suggestion rejected `ROLE_SUBJECT_UNVERIFIED` / negation-owner check |
| Direct product relation without citation | Evidence insufficient | Rejected `UNSOURCED_PRODUCT_RELATION` |
| Missing model | Rules still execute | Query planning and intelligence `NOT_RUN` |
| Search title mentions a legal entity | At most an unverified candidate | Mock lead may be shown as `NEEDS_REVIEW` with exact source quote; invented name rejected |

The existing rule suite also covers multilingual country/product planning, brand aliases, manufacturer versus distributor, unknown protocol, unverified provider roles, and partial official-site evidence. Real role precision, product classification accuracy, unsupported-claim rate, customer retention, false recommendation rate, latency, tokens and model cost remain **NOT RUN**. A future blinded evaluation needs an approved model plus labeled, authorized company/page data, using identical inputs and human adjudication for disputed facts.
