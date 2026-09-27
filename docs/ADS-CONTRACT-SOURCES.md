# Amazon Ads Contract Sources

Last audited: 2026-09-27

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

## Amazon Marketing Cloud (AMC)

AMC reporting and audiences are implemented ONLY for the operations whose
exact method + path + request shape appear in the official Amazon Ads
Advanced Tools Center guides (verified 2026-09-27):

- `guides/amazon-marketing-cloud/reporting/create-workflow`
  - `POST /amc/reporting/{instanceId}/workflows`
  - `GET /amc/reporting/{instanceId}/workflows`
  - `GET /amc/reporting/{instanceId}/workflows/{workflowId}`
  - `PUT /amc/reporting/{instanceId}/workflows/{workflowId}`
  - `DELETE /amc/reporting/{instanceId}/workflows/{workflowId}`
  - Request body fields: `workflowId` (letters/digits/`.`/`-`/`_` only),
    `sqlQuery` (single-line SQL), `distinctUserCountColumn`,
    `filteredMetricsDiscriminatorColumn`, `filteredReasonColumn`
  - Headers include `Amazon-Advertising-API-AdvertiserId` and
    `Amazon-Advertising-API-MarketplaceId` alongside the standard client-id +
    bearer headers
- `guides/amazon-marketing-cloud/reporting/schedule-workflow`
  - `POST /amc/reporting/{instanceId}/schedules`
  - `GET /amc/reporting/{instanceId}/schedules`
  - `GET /amc/reporting/{instanceId}/schedules/{scheduleId}`
  - `PUT /amc/reporting/{instanceId}/schedules/{scheduleId}`
  - Request body fields: `scheduleId`, `workflowId`, `aggregationPeriod`
    (e.g. `Weekly`), `aggregationStartDay` (e.g. `Tuesday`),
    `aggregationHourUtc` (hours after midnight UTC), `scheduleEnabled`
  - When a schedule triggers, results are placed in the S3 bucket associated
    with the AMC instance
- `guides/amazon-marketing-cloud/audiences/audience-management-service`
  - `GET /amc/audiences/connections/terms` (terms acceptance status)
  - `GET /amc/audiences/metadata/{audienceId}` (audience metadata read)
  - `POST /amc/audiences/records` (upload audience records to AMC/DSP;
    accepts one or more audience records in the payload, returns
    `jobRequestId`; PII must be hashed per Amazon's hashing rules;
    documented body fields: `audienceId` (from `POST
    /amc/audiences/metadata`), `records`, `targetResource` (pre-configured
    entity mapping), `countryCode` (ISO 3166, recommended))
  - `GET /amc/audiences/records/{jobRequestId}` (audience upload status)
  - Officially documented but intentionally NOT implemented: `POST`/`PUT`
    metadata and `PATCH` terms — `PATCH` terms accepts legal terms, a
    consequential action that must never be automated silently, and the
    metadata write schemas are not published in the verified guides
- `guides/amazon-marketing-cloud/audiences/rule-based-lookalike`
  - `POST /amc/audiences/lookalike` (creates rule-based audience lookalike
    execution metadata; starts the execution workflow and activates the
    audience in the target product; seed audience supplied as an existing
    audience or its copied SQL query; seed must resolve to 500–500,000
    `user_id` values or creation fails)
  - No verified read-back endpoint exists for lookalike executions, so the
    tool returns the creation result without a verification claim

### Intentionally withheld AMC operations

- Workflow executions (on-demand runs): the official guides reference
  "Workflow Execution resources" but publish no exact method + path in the
  guides reachable for verification. No executions endpoint is wired; use
  schedules to run queries.
- Rule-based audience query execution: no exact official request schema
  verified.
- AMC availability is provisioned per instance/advertiser, not per Ads
  profile. Amazon's published availability list includes India (Asia Pacific),
  but a tool call still requires a provisioned AMC instance with advertiser
  access — the tools do not imply otherwise.

## Amazon Marketing Stream datasets

Marketing Stream subscription management (`POST/GET/PUT /streams/subscriptions`,
contract: official Ads Postman collection) is the only Stream surface backed by
an Amazon Ads API endpoint. There is NO official Amazon Ads endpoint for
dataset discovery (no list-datasets API); third-party references to one must
not be implemented. The advertiser-facing datasets Amazon documents for
Marketing Stream include `sp-traffic`, `sp-conversion`, `budget-usage`,
`sd-traffic`, `sd-conversion`, `sb-traffic`, `sb-conversion`, `sb-clickstream`,
`sb-rich-media`, `campaigns`, `adgroups`, `ads`, `targets`,
`sponsored-ads-campaign-diagnostics-recommendations` and
`sp-budget-recommendations` (source: official Marketing Stream overview +
reference implementation).

Marketing Stream is push-based: Amazon delivers events to the tenant's SQS or
Firehose destination. There is no Amazon Ads retrieval endpoint for event
payloads, so no pull/retrieve MCP tool is wired — event retrieval happens in
the tenant's own AWS consumer, outside this MCP surface.

## Amazon DSP

No DSP tools are implemented (verified 2026-09-27). DSP API contracts DO
exist on the official surface — DSP Campaign Management APIs (display,
streaming TV, online video, and audio ad-group inventory types), Inventory
Management Unified APIs (deals, supplier proposals, inventory groups, open
beta March 2026), and the DSP Commitments API (`/adsApi/v1/commitments/*`,
six endpoints) — but access is gated beyond standard Ads API approval: the
account needs self-service DSP with advertiser consent (managed-service
accounts cannot manage campaigns through the API), and the API application
itself must be approved and allowlisted per solution/account. DSP advertisers
are enterprise-scale buyers, outside this product's seller-ops target segment,
and no DSP-enabled test account exists to validate tool behavior. DSP tools
remain a gated future integration lead, not an implemented tool.
