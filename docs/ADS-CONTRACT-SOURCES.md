# Amazon Ads Contract Sources

Last audited: 2026-09-26

This document records the contract provenance for Amazon Ads capabilities in
this repository. It exists to prevent accidental reintroduction of legacy
community endpoints or mutation payloads that are not backed by a current
Amazon-owned source.

## Sponsored Brands

New Sponsored Brands campaign management targets the Amazon Ads Unified API,
not the legacy Sponsored Brands v2/hs API and not SB v4 as the long-term
management surface.

Amazon-owned source repository:

- `amzn/ads-advanced-tools-docs`
- `unified-campaign-management-migration-skills/api-specs/unified-api-sb.json`
- `unified-campaign-management-migration-skills/skills/unified-sb-migration/SKILL.md`

Implemented Unified paths include:

- `/adsApi/v1/create/campaigns`
- `/adsApi/v1/query/campaigns`
- `/adsApi/v1/update/campaigns`
- `/adsApi/v1/delete/campaigns`
- equivalent create/query/update/delete endpoints for ad groups, ads and targets

The service always scopes query requests to
`adProduct = SPONSORED_BRANDS`.

Sponsored Brands writes require runtime owner approval, pass through the Ads
mutation-idempotency/audit layer and perform an exact-ID query read-back (or a
terminal delete read-back) before returning verified completion.

Creative creation is format-specific and typed for:

- auto collection
- manual collection
- product collection
- video / brand video
- store spotlight
- brand gallery

Target creation is typed for:

- keyword
- product
- product category
- theme

CI rejects `/v2/hs/` endpoints.

## Sponsored Display / display ads

The verified core Sponsored Display subset is based on Amazon's current
Amazon-owned Postman collection:

- repository: `amzn/ads-advanced-tools-docs`
- file: `postman/Amazon_Ads_API.postman_collection.json`
- Sponsored Display v3 examples under the Sponsored Display collection

Currently implemented verified subset:

- `GET /sd/campaigns`
- `POST /sd/campaigns`
- `GET /sd/adGroups`
- `POST /sd/adGroups`
- `GET /sd/productAds`
- `GET /sd/targets`
- `POST /sd/targets` for the verified
  `audience -> audienceSameAs` expression
- `POST /audiences/taxonomy/list` with `adType = SD`

Sponsored Display campaign, ad-group and target creates are owner-approved and
perform read-back verification.

### Intentionally withheld Sponsored Display mutations

The following are not exposed merely because older community SDKs or archived
documentation show them:

- campaign update/archive
- ad-group update/archive
- product-ad create/update/archive
- target update/archive beyond the verified create subset
- seller-specific display creative creation not represented by the currently
  verified Amazon-owned Postman examples

Before enabling one of these operations, the change must include:

1. a current Amazon-owned contract source;
2. a typed request schema;
3. owner-approval classification;
4. mutation idempotency behavior;
5. authoritative read-back or explicit pending evidence;
6. regression tests; and
7. an update to the CI contract guard.

## Sponsored Products

Sponsored Products currently uses its established Ads API service layer with
profile scoping, approval-gated writes and read-back verification. Future
migration to the Unified API should be performed from Amazon-owned Unified
specifications rather than by changing paths opportunistically.

## Dynamic Ads schemas

A small number of Ads MCP inputs remain intentionally dynamic because their
payloads are controlled by Amazon-owned external MCP/report contracts rather
than a fixed local request model:

- product eligibility detail objects
- campaign report request objects
- general report request objects

CI allowlists these uses and rejects new unreviewed generic `z.unknown()`
inputs.
