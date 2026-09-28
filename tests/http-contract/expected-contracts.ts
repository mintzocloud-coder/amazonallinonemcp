/**
 * Official Amazon API contract registry — the forever guard.
 *
 * Every operation descriptor in src/domains and src/ads MUST have an entry here
 * with the EXACT HTTP method + path template published by Amazon. The guard test
 * (tests/http-contract-coverage.test.ts) fails CI when:
 *   - a code descriptor has no entry here (new endpoint added without review),
 *   - a code descriptor's method/path disagrees with the official entry, or
 *   - an entry here no longer matches any code descriptor (stale row).
 *
 * Verification (performed 2026-09-26, mock-HTTP only, no live Amazon calls):
 *   - SP-API entries: matched method + normalized path against Amazon's official
 *     amzn/selling-partner-api-models repository (68 JSON model files).
 *   - Ads entries: matched against Amazon's official Ads Postman collections, the
 *     official unified campaign OpenAPI spec (unified-api-sb.json), the official
 *     advertising.amazon.com announcements, and SDK references cross-checked
 *     against Amazon's published docs.
 * AMC entries (ads.amc.*) were additionally verified on 2026-09-27 against the
 * official advertising.amazon.com AMC guides (create-workflow, schedule-workflow,
 * audience-management-service), including request-body shapes and headers.
 * Path templates keep the code's {parameter} placeholder names; verification used
 * placeholder-name-normalized matching, so structural equality is what matters.
 */
export interface ExpectedContract { method: string; path: string; source: string }

export const EXPECTED_CONTRACTS: Record<string, ExpectedContract> = {
  "ads.billing.invoiceSummaries.list": { method: "POST", path: "/invoiceSummaries/list", source: "ads: advertising.amazon.com official announcement" },
  "ads.billing.statuses": { method: "POST", path: "/billing/statuses", source: "ads: amazon-ad-api SDK reference" },
  "ads.billing.notifications": { method: "POST", path: "/billing/notifications", source: "ads: amazon-ad-api SDK reference" },
  "ads.stores.list": { method: "POST", path: "/brand/stores/v1/stores/list", source: "ads: Amazon Ads API changelog (Fivetran May 2026); Adverity docs — replaces deprecated GET /v2/stores" },
  "ads.stores.insights": { method: "POST", path: "/stores/{brandEntityId}/insights", source: "ads: official Ads Postman collection (stores {{brandEntityId}}/insights)" },
  "ads.profiles.list.v2": { method: "GET", path: "/v2/profiles", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.amc.createWorkflow": { method: "POST", path: "/amc/reporting/{instanceId}/workflows", source: "ads: advertising.amazon.com official AMC create-workflow guide" }, // already asserted in tests/ads-amc.test.ts
  "ads.amc.listWorkflows": { method: "GET", path: "/amc/reporting/{instanceId}/workflows", source: "ads: advertising.amazon.com official AMC create-workflow guide" },
  "ads.amc.getWorkflow": { method: "GET", path: "/amc/reporting/{instanceId}/workflows/{workflowId}", source: "ads: advertising.amazon.com official AMC create-workflow guide" },
  "ads.amc.updateWorkflow": { method: "PUT", path: "/amc/reporting/{instanceId}/workflows/{workflowId}", source: "ads: advertising.amazon.com official AMC create-workflow guide" }, // already asserted in tests/ads-amc.test.ts
  "ads.amc.deleteWorkflow": { method: "DELETE", path: "/amc/reporting/{instanceId}/workflows/{workflowId}", source: "ads: advertising.amazon.com official AMC create-workflow guide" }, // already asserted in tests/ads-amc.test.ts
  "ads.amc.createSchedule": { method: "POST", path: "/amc/reporting/{instanceId}/schedules", source: "ads: advertising.amazon.com official AMC schedule-workflow guide" }, // already asserted in tests/ads-amc.test.ts
  "ads.amc.listSchedules": { method: "GET", path: "/amc/reporting/{instanceId}/schedules", source: "ads: advertising.amazon.com official AMC schedule-workflow guide" },
  "ads.amc.getSchedule": { method: "GET", path: "/amc/reporting/{instanceId}/schedules/{scheduleId}", source: "ads: advertising.amazon.com official AMC schedule-workflow guide" },
  "ads.amc.updateSchedule": { method: "PUT", path: "/amc/reporting/{instanceId}/schedules/{scheduleId}", source: "ads: advertising.amazon.com official AMC schedule-workflow guide" }, // already asserted in tests/ads-amc.test.ts
  "ads.amc.getTerms": { method: "GET", path: "/amc/audiences/connections/terms", source: "ads: advertising.amazon.com official AMC audience-management-service guide" },
  "ads.amc.getAudienceMetadata": { method: "GET", path: "/amc/audiences/metadata/{audienceId}", source: "ads: advertising.amazon.com official AMC audience-management-service guide" },
  "ads.amc.uploadAudienceRecords": { method: "POST", path: "/amc/audiences/records", source: "ads: advertising.amazon.com official AMC audience-management-service guide" }, // already asserted in tests/ads-amc.test.ts
  "ads.amc.getAudienceUploadStatus": { method: "GET", path: "/amc/audiences/records/{jobRequestId}", source: "ads: advertising.amazon.com official AMC audience-management-service guide" }, // already asserted in tests/ads-amc.test.ts
  "ads.amc.createLookalikeAudience": { method: "POST", path: "/amc/audiences/lookalike", source: "ads: advertising.amazon.com official AMC rule-based-lookalike guide" }, // already asserted in tests/ads-amc.test.ts
  "ads.streams.createSubscription": { method: "POST", path: "/streams/subscriptions", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" }, // already asserted in tests/ads-marketing-stream.test.ts
  "ads.streams.listSubscriptions": { method: "GET", path: "/streams/subscriptions", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.streams.getSubscription": { method: "GET", path: "/streams/subscriptions/{subscriptionId}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.streams.updateSubscription": { method: "PUT", path: "/streams/subscriptions/{subscriptionId}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" }, // already asserted in tests/ads-marketing-stream.test.ts
  "ads.portfolios.list.v3": { method: "POST", path: "/portfolios/list", source: "ads: amazon-ad-api SDK reference" }, // already asserted in tests/ads-portfolios.test.ts
  "ads.portfolios.create.v3": { method: "POST", path: "/portfolios", source: "ads: amazon-ad-api SDK reference" },
  "ads.portfolios.update.v3": { method: "PUT", path: "/portfolios", source: "ads: amazon-ad-api SDK reference" }, // already asserted in tests/ads-portfolios.test.ts
  "ads.portfolios.budgetUsage.v3": { method: "POST", path: "/portfolios/budget/usage", source: "ads: amazon-ad-api SDK reference" },
  "ads.recommendations.sp.campaign.recommendations": { method: "GET", path: "/sp/campaign/recommendations", source: "ads: amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sb.budgetRules.create": { method: "POST", path: "/sb/budgetRules", source: "ads: official Ads Postman collection" }, // already asserted in tests/ads-sb-budget-rules.test.ts
  "ads.sb.budgetRules.list": { method: "GET", path: "/sb/budgetRules", source: "ads: official Ads Postman collection" },
  "ads.sb.budgetRules.get": { method: "GET", path: "/sb/budgetRules/{budgetRuleId}", source: "ads: official Ads Postman collection" },
  "ads.sb.unified.createCampaigns.v1": { method: "POST", path: "/adsApi/v1/create/campaigns", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.queryCampaigns.v1": { method: "POST", path: "/adsApi/v1/query/campaigns", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.updateCampaigns.v1": { method: "POST", path: "/adsApi/v1/update/campaigns", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.deleteCampaigns.v1": { method: "POST", path: "/adsApi/v1/delete/campaigns", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.createAdGroups.v1": { method: "POST", path: "/adsApi/v1/create/adGroups", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.queryAdGroups.v1": { method: "POST", path: "/adsApi/v1/query/adGroups", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.updateAdGroups.v1": { method: "POST", path: "/adsApi/v1/update/adGroups", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.deleteAdGroups.v1": { method: "POST", path: "/adsApi/v1/delete/adGroups", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.createAds.v1": { method: "POST", path: "/adsApi/v1/create/ads", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.queryAds.v1": { method: "POST", path: "/adsApi/v1/query/ads", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.updateAds.v1": { method: "POST", path: "/adsApi/v1/update/ads", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.deleteAds.v1": { method: "POST", path: "/adsApi/v1/delete/ads", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.createTargets.v1": { method: "POST", path: "/adsApi/v1/create/targets", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.queryTargets.v1": { method: "POST", path: "/adsApi/v1/query/targets", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.updateTargets.v1": { method: "POST", path: "/adsApi/v1/update/targets", source: "ads: official unified-api-sb.json" },
  "ads.sb.unified.deleteTargets.v1": { method: "POST", path: "/adsApi/v1/delete/targets", source: "ads: official unified-api-sb.json" },
  "ads.sd.campaigns.v3": { method: "GET", path: "/sd/campaigns", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.createCampaigns.v3": { method: "POST", path: "/sd/campaigns", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.adGroups.v3": { method: "GET", path: "/sd/adGroups", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.createAdGroups.v3": { method: "POST", path: "/sd/adGroups", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.productAds.v3": { method: "GET", path: "/sd/productAds", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.targets.v3": { method: "GET", path: "/sd/targets", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.createTargets.v3": { method: "POST", path: "/sd/targets", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.audienceTaxonomy.v3": { method: "POST", path: "/audiences/taxonomy/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.updateBudgetRules.v3": { method: "PUT", path: "/sd/budgetRules", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.getBudgetRule.v3": { method: "GET", path: "/sd/budgetRules/{budgetRuleId}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.creatives.v3": { method: "GET", path: "/sd/creatives", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sd.createCreatives.v3": { method: "POST", path: "/sd/creatives", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" }, // already asserted in tests/ads-sd-creatives.test.ts
  "ads.sd.updateCreatives.v3": { method: "PUT", path: "/sd/creatives", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.createBudgetRules.v3": { method: "POST", path: "/sp/budgetRules", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.updateBudgetRules.v3": { method: "PUT", path: "/sp/budgetRules", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.listBudgetRules.v3": { method: "GET", path: "/sp/budgetRules", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.getBudgetRule.v3": { method: "GET", path: "/sp/budgetRules/{budgetRuleId}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.associateBudgetRules.v3": { method: "POST", path: "/sp/campaigns/{campaignId}/budgetRules", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.budgetRulesForCampaign.v3": { method: "GET", path: "/sp/campaigns/{campaignId}/budgetRules", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.disassociateBudgetRule.v3": { method: "DELETE", path: "/sp/campaigns/{campaignId}/budgetRules/{budgetRuleId}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.keywordRecommendations.v3": { method: "POST", path: "/sp/targets/keywords/recommendations", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" }, // already asserted in tests/ads-negatives-guidance-budget.test.ts
  "ads.sp.bidRecommendations.v3": { method: "POST", path: "/sp/targets/bid/recommendations", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.productRecommendations.v3": { method: "POST", path: "/sp/targets/products/recommendations", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.categoryRecommendations.v3": { method: "POST", path: "/sp/targets/categories/recommendations", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.budgetRecommendations.v3": { method: "POST", path: "/sp/campaigns/budgetRecommendations", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.listNegativeKeywords.v3": { method: "POST", path: "/sp/negativeKeywords/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.createNegativeKeywords.v3": { method: "POST", path: "/sp/negativeKeywords", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.updateNegativeKeywords.v3": { method: "PUT", path: "/sp/negativeKeywords", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.deleteNegativeKeywords.v3": { method: "POST", path: "/sp/negativeKeywords/delete", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.listCampaignNegativeKeywords.v3": { method: "POST", path: "/sp/campaignNegativeKeywords/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.createCampaignNegativeKeywords.v3": { method: "POST", path: "/sp/campaignNegativeKeywords", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.updateCampaignNegativeKeywords.v3": { method: "PUT", path: "/sp/campaignNegativeKeywords", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.deleteCampaignNegativeKeywords.v3": { method: "POST", path: "/sp/campaignNegativeKeywords/delete", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.listNegativeTargets.v3": { method: "POST", path: "/sp/negativeTargets/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.createNegativeTargets.v3": { method: "POST", path: "/sp/negativeTargets", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.updateNegativeTargets.v3": { method: "PUT", path: "/sp/negativeTargets", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.deleteNegativeTargets.v3": { method: "POST", path: "/sp/negativeTargets/delete", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.listCampaignNegativeTargets.v3": { method: "POST", path: "/sp/campaignNegativeTargets/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.createCampaignNegativeTargets.v3": { method: "POST", path: "/sp/campaignNegativeTargets", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.updateCampaignNegativeTargets.v3": { method: "PUT", path: "/sp/campaignNegativeTargets", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.deleteCampaignNegativeTargets.v3": { method: "POST", path: "/sp/campaignNegativeTargets/delete", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.optimizationRules.create.v3": { method: "POST", path: "/sp/rules/campaignOptimization", source: "ads: amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.optimizationRules.update.v3": { method: "PUT", path: "/sp/rules/campaignOptimization", source: "ads: amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.optimizationRules.get.v3": { method: "GET", path: "/sp/rules/campaignOptimization/{campaignOptimizationId}", source: "ads: amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.optimizationRules.delete.v3": { method: "DELETE", path: "/sp/rules/campaignOptimization/{campaignOptimizationId}", source: "ads: amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.optimizationRules.eligibility.v3": { method: "POST", path: "/sp/rules/campaignOptimization/eligibility", source: "ads: amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.optimizationRules.state.v3": { method: "POST", path: "/sp/rules/campaignOptimization/state", source: "ads: amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.optimizationRules.associate.v3": { method: "POST", path: "/sp/campaigns/{campaignId}/optimizationRules", source: "ads: amazon-ad-api SDK reference" },
  "ads.sp.listCampaigns.v3": { method: "POST", path: "/sp/campaigns/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.getCampaign.v3": { method: "GET", path: "/sp/campaigns/{id}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.listAdGroups.v3": { method: "POST", path: "/sp/adGroups/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.getAdGroup.v3": { method: "GET", path: "/sp/adGroups/{id}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.listKeywords.v3": { method: "POST", path: "/sp/keywords/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.getKeyword.v3": { method: "GET", path: "/sp/keywords/{id}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.listTargets.v3": { method: "POST", path: "/sp/targets/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.getTarget.v3": { method: "GET", path: "/sp/targets/{id}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.listProductAds.v3": { method: "POST", path: "/sp/productAds/list", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.getProductAd.v3": { method: "GET", path: "/sp/productAds/{id}", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.updateCampaign.v3": { method: "PUT", path: "/sp/campaigns", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.updateAdGroup.v3": { method: "PUT", path: "/sp/adGroups", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.updateKeyword.v3": { method: "PUT", path: "/sp/keywords", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.createKeyword.v3": { method: "POST", path: "/sp/keywords", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference" },
  "ads.sp.createCampaign.v3": { method: "POST", path: "/sp/campaigns", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" }, // already asserted in tests/ads-sp-v3-writes.test.ts
  "ads.sp.deleteCampaign.v3": { method: "POST", path: "/sp/campaigns/delete", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.createAdGroup.v3": { method: "POST", path: "/sp/adGroups", source: "ads: official Ads Postman collection; generated Ads API docs" },
  "ads.sp.deleteAdGroup.v3": { method: "POST", path: "/sp/adGroups/delete", source: "ads: official Ads Postman collection; generated Ads API docs" },
  "ads.sp.createProductAd.v3": { method: "POST", path: "/sp/productAds", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.updateProductAd.v3": { method: "PUT", path: "/sp/productAds", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "ads.sp.deleteProductAd.v3": { method: "POST", path: "/sp/productAds/delete", source: "ads: official Ads Postman collection; amazon-ad-api SDK reference; generated Ads API docs" },
  "aplus.searchContentDocuments.2020-11-01": { method: "GET", path: "/aplus/2020-11-01/contentDocuments", source: "sp-api: official model (verified 2026-09-26)" },
  "aplus.createContentDocument.2020-11-01": { method: "POST", path: "/aplus/2020-11-01/contentDocuments", source: "sp-api: official model (verified 2026-09-26)" },
  "aplus.getContentDocument.2020-11-01": { method: "GET", path: "/aplus/2020-11-01/contentDocuments/{key}", source: "sp-api: official model (verified 2026-09-26)" },
  "aplus.updateContentDocument.2020-11-01": { method: "POST", path: "/aplus/2020-11-01/contentDocuments/{key}", source: "sp-api: official model (verified 2026-09-26)" },
  "aplus.listContentDocumentAsinRelations.2020-11-01": { method: "GET", path: "/aplus/2020-11-01/contentDocuments/{key}/asins", source: "sp-api: official model (verified 2026-09-26)" },
  "aplus.postContentDocumentAsinRelations.2020-11-01": { method: "POST", path: "/aplus/2020-11-01/contentDocuments/{key}/asins", source: "sp-api: official model (verified 2026-09-26)" },
  "aplus.postContentDocumentApprovalSubmission.2020-11-01": { method: "POST", path: "/aplus/2020-11-01/contentDocuments/{key}/approvalSubmissions", source: "sp-api: official model (verified 2026-09-26)" },
  "aplus.validateContentAsinValidations.2020-11-01": { method: "POST", path: "/aplus/2020-11-01/contentAsinValidations", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/engagement-new-tools.test.ts
  "aplus.listContentPublishRecords.2020-11-01": { method: "GET", path: "/aplus/2020-11-01/contentPublishRecords", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/engagement-new-tools.test.ts
  "aplus.suspendContentDocumentSubmissions.2020-11-01": { method: "POST", path: "/aplus/2020-11-01/contentDocuments/{key}/suspendSubmissions", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.createInbound.2024-05-09": { method: "POST", path: "/awd/2024-05-09/inboundOrders", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.getInbound.2024-05-09": { method: "GET", path: "/awd/2024-05-09/inboundOrders/{orderId}", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.updateInbound.2024-05-09": { method: "PUT", path: "/awd/2024-05-09/inboundOrders/{orderId}", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.cancelInbound.2024-05-09": { method: "POST", path: "/awd/2024-05-09/inboundOrders/{orderId}/cancellation", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.confirmInbound.2024-05-09": { method: "POST", path: "/awd/2024-05-09/inboundOrders/{orderId}/confirmation", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.getInboundShipment.2024-05-09": { method: "GET", path: "/awd/2024-05-09/inboundShipments/{shipmentId}", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.getInboundShipmentLabels.2024-05-09": { method: "GET", path: "/awd/2024-05-09/inboundShipments/{shipmentId}/labels", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.getLabelPageTypes.2024-05-09": { method: "GET", path: "/awd/2024-05-09/inboundShipments/{shipmentId}/labelPageTypes", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.updateInboundShipmentTransportDetails.2024-05-09": { method: "PUT", path: "/awd/2024-05-09/inboundShipments/{shipmentId}/transport", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.checkInboundEligibility.2024-05-09": { method: "POST", path: "/awd/2024-05-09/inboundEligibility", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.listInboundShipments.2024-05-09": { method: "GET", path: "/awd/2024-05-09/inboundShipments", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.listInventory.2024-05-09": { method: "GET", path: "/awd/2024-05-09/inventory", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.listOutbounds.2024-05-09": { method: "GET", path: "/awd/2024-05-09/outboundOrders", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.createOutbound.2024-05-09": { method: "POST", path: "/awd/2024-05-09/outboundOrders", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.getOutbound.2024-05-09": { method: "GET", path: "/awd/2024-05-09/outboundOrders/{orderId}", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.updateOutbound.2024-05-09": { method: "PUT", path: "/awd/2024-05-09/outboundOrders/{orderId}", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.confirmOutbound.2024-05-09": { method: "POST", path: "/awd/2024-05-09/outboundOrders/{orderId}/confirmation", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.listReplenishmentOrders.2024-05-09": { method: "GET", path: "/awd/2024-05-09/replenishmentOrders", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.createReplenishmentOrder.2024-05-09": { method: "POST", path: "/awd/2024-05-09/replenishmentOrders", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.getReplenishmentOrder.2024-05-09": { method: "GET", path: "/awd/2024-05-09/replenishmentOrders/{orderId}", source: "sp-api: official model (verified 2026-09-26)" },
  "awd.confirmReplenishmentOrder.2024-05-09": { method: "POST", path: "/awd/2024-05-09/replenishmentOrders/{orderId}/confirmation", source: "sp-api: official model (verified 2026-09-26)" },
  "catalog.searchCatalogItems.2022-04-01": { method: "GET", path: "/catalog/2022-04-01/items", source: "sp-api: official model catalog-items-api-model/catalogItems_2022-04-01.json" },
  "catalog.getCatalogItem.2022-04-01": { method: "GET", path: "/catalog/2022-04-01/items/{asin}", source: "sp-api: official model catalog-items-api-model/catalogItems_2022-04-01.json" },
  "customerFeedback.getItemReviewTopics.2024-06-01": { method: "GET", path: "/customerFeedback/2024-06-01/items/{asin}/reviews/topics", source: "sp-api: official model (verified 2026-09-26)" },
  "customerFeedback.getItemReviewTrends.2024-06-01": { method: "GET", path: "/customerFeedback/2024-06-01/items/{asin}/reviews/trends", source: "sp-api: official model (verified 2026-09-26)" },
  "customerFeedback.getBrowseNodeReviewTopics.2024-06-01": { method: "GET", path: "/customerFeedback/2024-06-01/browseNodes/{browseNodeId}/reviews/topics", source: "sp-api: official model (verified 2026-09-26)" },
  "customerFeedback.getBrowseNodeReviewTrends.2024-06-01": { method: "GET", path: "/customerFeedback/2024-06-01/browseNodes/{browseNodeId}/reviews/trends", source: "sp-api: official model (verified 2026-09-26)" },
  "dataKiosk.createQuery": { method: "POST", path: "/dataKiosk/2023-11-15/queries", source: "sp-api: official model data-kiosk-api-model/dataKiosk_2023-11-15.json" }, // already asserted in tests/fixed-tools-verification.test.ts
  "dataKiosk.getQuery": { method: "GET", path: "/dataKiosk/2023-11-15/queries/{queryId}", source: "sp-api: official model data-kiosk-api-model/dataKiosk_2023-11-15.json" },
  "dataKiosk.listQueries": { method: "GET", path: "/dataKiosk/2023-11-15/queries", source: "sp-api: official model data-kiosk-api-model/dataKiosk_2023-11-15.json" },
  "dataKiosk.cancelQuery": { method: "DELETE", path: "/dataKiosk/2023-11-15/queries/{queryId}", source: "sp-api: official model data-kiosk-api-model/dataKiosk_2023-11-15.json" }, // already asserted in tests/engagement-new-tools.test.ts
  "dataKiosk.getDocument": { method: "GET", path: "/dataKiosk/2023-11-15/documents/{documentId}", source: "sp-api: official model data-kiosk-api-model/dataKiosk_2023-11-15.json" }, // already asserted in tests/engagement-new-tools.test.ts
  "easyShip.listHandoverSlots.2022-03-23": { method: "POST", path: "/easyShip/2022-03-23/timeSlot", source: "sp-api: official model easy-ship-model/easyShip_2022-03-23.json" },
  "easyShip.getScheduledPackage.2022-03-23": { method: "GET", path: "/easyShip/2022-03-23/package", source: "sp-api: official model easy-ship-model/easyShip_2022-03-23.json" },
  "easyShip.createScheduledPackage.2022-03-23": { method: "POST", path: "/easyShip/2022-03-23/package", source: "sp-api: official model easy-ship-model/easyShip_2022-03-23.json" },
  "easyShip.updateScheduledPackages.2022-03-23": { method: "PATCH", path: "/easyShip/2022-03-23/package", source: "sp-api: official model easy-ship-model/easyShip_2022-03-23.json" },
  "easyShip.createScheduledPackageBulk.2022-03-23": { method: "POST", path: "/easyShip/2022-03-23/packages/bulk", source: "sp-api: official model easy-ship-model/easyShip_2022-03-23.json" },
  "externalFulfillment.getShipments.2024-09-11": { method: "GET", path: "/externalFulfillment/2024-09-11/shipments", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.getShipment.2024-09-11": { method: "GET", path: "/externalFulfillment/2024-09-11/shipments/{shipmentId}", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.processShipment.2024-09-11": { method: "POST", path: "/externalFulfillment/2024-09-11/shipments/{shipmentId}", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.createPackages.2024-09-11": { method: "POST", path: "/externalFulfillment/2024-09-11/shipments/{shipmentId}/packages", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.updatePackage.2024-09-11": { method: "PUT", path: "/externalFulfillment/2024-09-11/shipments/{shipmentId}/packages/{packageId}", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.updatePackageStatus.2024-09-11": { method: "PATCH", path: "/externalFulfillment/2024-09-11/shipments/{shipmentId}/packages/{packageId}", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.retrieveShippingOptions.2024-09-11": { method: "GET", path: "/externalFulfillment/2024-09-11/shipments/{shipmentId}/shippingOptions", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.generateInvoice.2024-09-11": { method: "POST", path: "/externalFulfillment/2024-09-11/shipments/{shipmentId}/invoice", source: "sp-api: official model externalFulfillmentShipments_2024-09-11.json (verified 2026-09-26)" },
  "externalFulfillment.retrieveInvoice.2024-09-11": { method: "GET", path: "/externalFulfillment/2024-09-11/shipments/{shipmentId}/invoice", source: "sp-api: official model externalFulfillmentShipments_2024-09-11.json (verified 2026-09-26)" },
  "externalFulfillment.generateShipLabels.2024-09-11": { method: "PUT", path: "/externalFulfillment/2024-09-11/shipments/{shipmentId}/shipLabels", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.batchInventory.2024-09-11": { method: "POST", path: "/externalFulfillment/inventory/2024-09-11/inventories", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.listReturns.2024-09-11": { method: "GET", path: "/externalFulfillment/2024-09-11/returns", source: "sp-api: official model (verified 2026-09-26)" },
  "externalFulfillment.getReturn.2024-09-11": { method: "GET", path: "/externalFulfillment/2024-09-11/returns/{returnId}", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInboundEligibility.getItemEligibilityPreview.v1": { method: "GET", path: "/fba/inbound/v1/eligibility/itemPreview", source: "sp-api: official model fba-inbound-eligibility-api-model/fbaInbound.json" },
  "fbaInbound.listInboundPlans.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.getInboundPlan.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.createInboundPlan.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.getShipment.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.cancelInboundPlan.2024-03-20": { method: "PUT", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/cancellation", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.updateInboundPlanName.2024-03-20": { method: "PUT", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/name", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listInboundPlanItems.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/items", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.setPackingInformation.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/packingInformation", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listPackingOptions.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/packingOptions", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.generatePackingOptions.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/packingOptions", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.confirmPackingOption.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/packingOptions/{optionId}/confirmation", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listPackingGroupBoxes.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/packingGroups/{groupId}/boxes", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listPlacementOptions.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/placementOptions", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.generatePlacementOptions.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/placementOptions", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.confirmPlacementOption.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/placementOptions/{optionId}/confirmation", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listTransportationOptions.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/transportationOptions", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.generateTransportationOptions.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/transportationOptions", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.confirmTransportationOptions.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/transportationOptions/confirmation", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listPrepDetails.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/items/prepDetails", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.setPrepDetails.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/items/prepDetails", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-fba-coverage.test.ts
  "fbaInbound.listItemComplianceDetails.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/items/compliance", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.updateItemComplianceDetails.2024-03-20": { method: "PUT", path: "/inbound/fba/2024-03-20/items/compliance", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-fba-coverage.test.ts
  "fbaInbound.listShipmentItems.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/items", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listShipmentBoxes.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/boxes", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listShipmentPallets.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/pallets", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.updateShipmentName.2024-03-20": { method: "PUT", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/name", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.updateShipmentSourceAddress.2024-03-20": { method: "PUT", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/sourceAddress", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.updateShipmentTrackingDetails.2024-03-20": { method: "PUT", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/trackingDetails", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.createMarketplaceItemLabels.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/items/labels", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-fba-coverage.test.ts
  "fbaInbound.getInboundOperationStatus.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/operations/{operationId}", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listDeliveryWindowOptions.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.generateDeliveryWindowOptions.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.confirmDeliveryWindowOptions.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/deliveryWindowOptions/{optionId}/confirmation", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listInboundPlanBoxes.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/boxes", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listInboundPlanPallets.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/pallets", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listPackingGroupItems.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/packingGroups/{groupId}/items", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.generateShipmentContentUpdatePreviews.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.listShipmentContentUpdatePreviews.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.getShipmentContentUpdatePreview.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews/{previewId}", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.confirmShipmentContentUpdatePreview.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/contentUpdatePreviews/{previewId}/confirmation", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.generateSelfShipAppointmentSlots.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentSlots", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.getSelfShipAppointmentSlots.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentSlots", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.scheduleSelfShipAppointment.2024-03-20": { method: "POST", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentSlots/{slotId}/schedule", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.cancelSelfShipAppointment.2024-03-20": { method: "PUT", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/selfShipAppointmentCancellation", source: "sp-api: official model (verified 2026-09-26)" },
  "fbaInbound.getDeliveryChallanDocument.2024-03-20": { method: "GET", path: "/inbound/fba/2024-03-20/inboundPlans/{planId}/shipments/{shipmentId}/deliveryChallanDocument", source: "sp-api: official model (verified 2026-09-26)" },
  "feeds.createFeedDocument": { method: "POST", path: "/feeds/2021-06-30/documents", source: "sp-api: official model feeds-api-model/feeds_2021-06-30.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "feeds.createFeed": { method: "POST", path: "/feeds/2021-06-30/feeds", source: "sp-api: official model feeds-api-model/feeds_2021-06-30.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "feeds.getFeeds": { method: "GET", path: "/feeds/2021-06-30/feeds", source: "sp-api: official model feeds-api-model/feeds_2021-06-30.json" },
  "feeds.getFeed": { method: "GET", path: "/feeds/2021-06-30/feeds/{feedId}", source: "sp-api: official model feeds-api-model/feeds_2021-06-30.json" },
  "feeds.cancelFeed": { method: "DELETE", path: "/feeds/2021-06-30/feeds/{feedId}", source: "sp-api: official model feeds-api-model/feeds_2021-06-30.json" },
  "feeds.getFeedDocument": { method: "GET", path: "/feeds/2021-06-30/documents/{documentId}", source: "sp-api: official model feeds-api-model/feeds_2021-06-30.json" },
  "finances.listTransactions.v2024-06-19": { method: "GET", path: "/finances/2024-06-19/transactions", source: "sp-api: official model finances-api-model/finances_2024-06-19.json" },
  "finances.listBalances.v2024-06-19": { method: "GET", path: "/finances/2024-06-19/balances", source: "sp-api: official model finances-api-model/finances_2024-06-19.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "finances.getSummary.v2024-06-19": { method: "GET", path: "/finances/2024-06-19/summary", source: "sp-api: official model finances-api-model/finances_2024-06-19.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "fulfillmentOutbound.getOrderPreview.2026-07-04": { method: "POST", path: "/fulfillment/outbound/2026-07-04/previews", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/fulfillment-outbound-safety.test.ts
  "fulfillmentOutbound.getOffers.2026-07-04": { method: "POST", path: "/fulfillment/outbound/2026-07-04/offers", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-supply-fulfillment-coverage.test.ts
  "fulfillmentOutbound.listOrders.2026-07-04": { method: "GET", path: "/fulfillment/outbound/2026-07-04/orders", source: "sp-api: official model (verified 2026-09-26)" },
  "fulfillmentOutbound.createOrder.2026-07-04": { method: "POST", path: "/fulfillment/outbound/2026-07-04/orders", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/fulfillment-outbound-safety.test.ts
  "fulfillmentOutbound.getOrder.2026-07-04": { method: "GET", path: "/fulfillment/outbound/2026-07-04/orders/{orderId}", source: "sp-api: official model (verified 2026-09-26)" },
  "fulfillmentOutbound.updateOrder.2026-07-04": { method: "PUT", path: "/fulfillment/outbound/2026-07-04/orders/{orderId}", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/fulfillment-outbound-safety.test.ts
  "fulfillmentOutbound.cancelOrder.2026-07-04": { method: "PUT", path: "/fulfillment/outbound/2026-07-04/orders/{orderId}/cancel", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/fulfillment-outbound-safety.test.ts
  "fulfillmentOutbound.getShipmentTracking.2026-01-30": { method: "GET", path: "/tracking/2026-01-30/shipments/track", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/fulfillment-outbound-safety.test.ts
  "fulfillmentOutbound.createFulfillmentReturn.2020-07-01": { method: "PUT", path: "/fba/outbound/2020-07-01/fulfillmentOrders/{id}/return", source: "sp-api: official model (verified 2026-09-26)" },
  "inventory.getInventorySummaries": { method: "GET", path: "/fba/inventory/v1/summaries", source: "sp-api: official model fba-inventory-api-model/fbaInventory.json" },
  "invoices.getInvoiceHeaders.2026-06-25": { method: "GET", path: "/finances/invoices/2026-06-25/invoices", source: "sp-api: official model finances-api-model/financesInvoices_2026-06-25.json" },
  "invoices.getInvoice.2026-06-25": { method: "GET", path: "/finances/invoices/2026-06-25/invoices/{invoiceIdentifier}", source: "sp-api: official model finances-api-model/financesInvoices_2026-06-25.json" },
  "listings.getListingsRestrictions.2021-08-01": { method: "GET", path: "/listings/2021-08-01/restrictions", source: "sp-api: official model listings-restrictions-api-model/listingsRestrictions_2021-08-01.json" },
  "listings.getListingsItem.2021-08-01": { method: "GET", path: "/listings/2021-08-01/items/{sellerId}/{sku}", source: "sp-api: official model (verified 2026-09-26)" },
  "listings.searchListingsItems.2021-08-01": { method: "GET", path: "/listings/2021-08-01/items/{sellerId}", source: "sp-api: official model listings-items-api-model/listingsItems_2021-08-01.json" },
  "listings.patchListingsItem.2021-08-01": { method: "PATCH", path: "/listings/2021-08-01/items/{sellerId}/{sku}", source: "sp-api: official model (verified 2026-09-26)" },
  "listings.putListingsItem.2021-08-01": { method: "PUT", path: "/listings/2021-08-01/items/{sellerId}/{sku}", source: "sp-api: official model (verified 2026-09-26)" },
  "listings.deleteListingsItem.2021-08-01": { method: "DELETE", path: "/listings/2021-08-01/items/{sellerId}/{sku}", source: "sp-api: official model (verified 2026-09-26)" },
  "merchantFulfillment.getEligibleShipmentServices.v0": { method: "POST", path: "/mfn/v0/eligibleShippingServices", source: "sp-api: official model merchant-fulfillment-api-model/merchantFulfillmentV0.json" },
  "merchantFulfillment.getAdditionalSellerInputs.v0": { method: "POST", path: "/mfn/v0/additionalSellerInputs", source: "sp-api: official model merchant-fulfillment-api-model/merchantFulfillmentV0.json" },
  "merchantFulfillment.createShipment.v0": { method: "POST", path: "/mfn/v0/shipments", source: "sp-api: official model merchant-fulfillment-api-model/merchantFulfillmentV0.json" },
  "merchantFulfillment.getShipment.v0": { method: "GET", path: "/mfn/v0/shipments/{shipmentId}", source: "sp-api: official model merchant-fulfillment-api-model/merchantFulfillmentV0.json" },
  "merchantFulfillment.cancelShipment.v0": { method: "DELETE", path: "/mfn/v0/shipments/{shipmentId}", source: "sp-api: official model merchant-fulfillment-api-model/merchantFulfillmentV0.json" },
  "messaging.getMessagingActionsForOrder.v1": { method: "GET", path: "/messaging/v1/orders/{amazonOrderId}", source: "sp-api: official model messaging-api-model/messaging.json" },
  "messaging.getMessagingOrderAttributes.v1": { method: "GET", path: "/messaging/v1/orders/{amazonOrderId}/attributes", source: "sp-api: official model messaging-api-model/messaging.json" },
  "notifications.getDestinations.v1": { method: "GET", path: "/notifications/v1/destinations", source: "sp-api: official model notifications-api-model/notifications.json" },
  "notifications.getDestination.v1": { method: "GET", path: "/notifications/v1/destinations/{destinationId}", source: "sp-api: official model notifications-api-model/notifications.json" },
  "notifications.createDestination.v1": { method: "POST", path: "/notifications/v1/destinations", source: "sp-api: official model notifications-api-model/notifications.json" },
  "notifications.deleteDestination.v1": { method: "DELETE", path: "/notifications/v1/destinations/{destinationId}", source: "sp-api: official model notifications-api-model/notifications.json" },
  "notifications.createSubscription": { method: "POST", path: "/notifications/v1/subscriptions/{notificationType}", source: "sp-api: official model notifications-api-model/notifications.json" },
  "notifications.getSubscription": { method: "GET", path: "/notifications/v1/subscriptions/{notificationType}", source: "sp-api: official model notifications-api-model/notifications.json" },
  "notifications.getSubscriptions": { method: "GET", path: "/notifications/v1/subscriptions", source: "sp-api: official model notifications-api-model/notifications.json" },
  "notifications.deleteSubscription": { method: "DELETE", path: "/notifications/v1/subscriptions/{notificationType}/{subscriptionId}", source: "sp-api: official model notifications-api-model/notifications.json" },
  "notifications.getSubscriptionById": { method: "GET", path: "/notifications/v1/subscriptions/{notificationType}/{subscriptionId}", source: "sp-api: official model notifications-api-model/notifications.json" },
  "notifications.testNotification": { method: "POST", path: "/notifications/v1/subscriptions/{notificationType}/testNotification", source: "sp-api: official model notifications-api-model/notifications.json" },
  "orders.searchOrders.v2026-01-01": { method: "GET", path: "/orders/2026-01-01/orders", source: "sp-api: official model orders-api-model/orders_2026-01-01.json" },
  "orders.getOrder.v2026-01-01": { method: "GET", path: "/orders/2026-01-01/orders/{orderId}", source: "sp-api: official model orders-api-model/orders_2026-01-01.json" },
  "pricing.getItemOffers.v0": { method: "GET", path: "/products/pricing/v0/items/{asin}/offers", source: "sp-api: Product Pricing API v0 reference (developer-docs.amazon.com/sp-api/docs/product-pricing-api-v0-reference), verified 2026-09-26" },
  "pricing.getItemOffersBatch.v0": { method: "POST", path: "/batches/products/pricing/v0/itemOffers", source: "sp-api: Product Pricing API v0 reference (developer-docs.amazon.com/sp-api/docs/product-pricing-api-v0-reference), verified 2026-09-26" },
  "pricing.getCompetitiveSummary.2022-05-01": { method: "POST", path: "/batches/products/pricing/2022-05-01/items/competitiveSummary", source: "sp-api: official model product-pricing-api-model/productPricing_2022-05-01.json" },
  "pricing.getFeaturedOfferExpectedPriceBatch.2022-05-01": { method: "POST", path: "/batches/products/pricing/2022-05-01/offer/featuredOfferExpectedPrice", source: "sp-api: official model product-pricing-api-model/productPricing_2022-05-01.json" },
  "fees.getMyFeesEstimateForSKU.v0": { method: "POST", path: "/products/fees/v0/listings/{sku}/feesEstimate", source: "sp-api: official model product-fees-api-model/productFeesV0.json" },
  "fees.getMyFeesEstimateForASIN.v0": { method: "POST", path: "/products/fees/v0/items/{asin}/feesEstimate", source: "sp-api: official model product-fees-api-model/productFeesV0.json" },
  "fees.getMyFeesEstimate.v0": { method: "POST", path: "/products/fees/v0/feesEstimate", source: "sp-api: official model product-fees-api-model/productFeesV0.json" },
  "definitions.searchDefinitionsProductTypes": { method: "GET", path: "/definitions/2020-09-01/productTypes", source: "sp-api: official model product-type-definitions-api-model/definitionsProductTypes_2020-09-01.json" },
  "definitions.getDefinitionsProductType": { method: "GET", path: "/definitions/2020-09-01/productTypes/{productType}", source: "sp-api: official model product-type-definitions-api-model/definitionsProductTypes_2020-09-01.json" },
  "promotions.searchPromotions.2025-12-01": { method: "GET", path: "/promotions/2025-12-01/promotions", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/promotions.test.ts
  "promotions.getPromotion.2025-12-01": { method: "GET", path: "/promotions/2025-12-01/promotions/{promotionId}", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/promotions.test.ts
  "promotions.getSelection.2025-12-01": { method: "GET", path: "/promotions/2025-12-01/promotions/{promotionId}/selections/{selectionId}", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/promotions.test.ts
  "replenishment.listOfferMetrics.2022-11-07": { method: "POST", path: "/replenishment/2022-11-07/offers/metrics/search", source: "sp-api: official model replenishment-api-model/replenishment-2022-11-07.json" },
  "replenishment.getSellingPartnerMetrics.2022-11-07": { method: "POST", path: "/replenishment/2022-11-07/sellingPartners/metrics/search", source: "sp-api: official model replenishment-api-model/replenishment-2022-11-07.json" },
  "replenishment.listOffers.2022-11-07": { method: "POST", path: "/replenishment/2022-11-07/offers/search", source: "sp-api: official model replenishment-api-model/replenishment-2022-11-07.json" }, // already asserted in tests/engagement-new-tools.test.ts
  "reports.createReport": { method: "POST", path: "/reports/2021-06-30/reports", source: "sp-api: official model reports-api-model/reports_2021-06-30.json" }, // already asserted in tests/fixed-tools-verification.test.ts
  "reports.getReports": { method: "GET", path: "/reports/2021-06-30/reports", source: "sp-api: official model reports-api-model/reports_2021-06-30.json" },
  "reports.getReport": { method: "GET", path: "/reports/2021-06-30/reports/{reportId}", source: "sp-api: official model reports-api-model/reports_2021-06-30.json" },
  "reports.cancelReport": { method: "DELETE", path: "/reports/2021-06-30/reports/{reportId}", source: "sp-api: official model reports-api-model/reports_2021-06-30.json" },
  "reports.getReportDocument": { method: "GET", path: "/reports/2021-06-30/documents/{documentId}", source: "sp-api: official model reports-api-model/reports_2021-06-30.json" },
  "reports.getReportSchedules": { method: "GET", path: "/reports/2021-06-30/schedules", source: "sp-api: official model reports-api-model/reports_2021-06-30.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "reports.createReportSchedule": { method: "POST", path: "/reports/2021-06-30/schedules", source: "sp-api: official model reports-api-model/reports_2021-06-30.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "reports.getReportSchedule": { method: "GET", path: "/reports/2021-06-30/schedules/{reportScheduleId}", source: "sp-api: official model reports-api-model/reports_2021-06-30.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "reports.cancelReportSchedule": { method: "DELETE", path: "/reports/2021-06-30/schedules/{reportScheduleId}", source: "sp-api: official model reports-api-model/reports_2021-06-30.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "sales.getOrderMetrics.v1": { method: "GET", path: "/sales/v1/orderMetrics", source: "sp-api: official model sales-api-model/sales.json" },
  "sellerWallet.listAccounts.2024-03-01": { method: "GET", path: "/finances/transfers/wallet/2024-03-01/accounts", source: "sp-api: official model (verified 2026-09-26)" },
  "sellerWallet.getAccount.2024-03-01": { method: "GET", path: "/finances/transfers/wallet/2024-03-01/accounts/{accountId}", source: "sp-api: official model (verified 2026-09-26)" },
  "sellerWallet.getBalance.2024-03-01": { method: "GET", path: "/finances/transfers/wallet/2024-03-01/accounts/{accountId}/balance", source: "sp-api: official model (verified 2026-09-26)" },
  "sellerWallet.listAccountTransactions.2024-03-01": { method: "GET", path: "/finances/transfers/wallet/2024-03-01/transactions", source: "sp-api: official model (verified 2026-09-26)" },
  "sellerWallet.getTransaction.2024-03-01": { method: "GET", path: "/finances/transfers/wallet/2024-03-01/transactions/{transactionId}", source: "sp-api: official model (verified 2026-09-26)" },
  "sellerWallet.getTransferPreview.2024-03-01": { method: "GET", path: "/finances/transfers/wallet/2024-03-01/transferPreview", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "sellerWallet.createWalletTransaction.2024-03-01": { method: "POST", path: "/finances/transfers/wallet/2024-03-01/transactions", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "sellerWallet.listTransferSchedules.2024-03-01": { method: "GET", path: "/finances/transfers/wallet/2024-03-01/transferSchedules", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "sellerWallet.getTransferSchedule.2024-03-01": { method: "GET", path: "/finances/transfers/wallet/2024-03-01/transferSchedules/{transferScheduleId}", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "sellerWallet.createTransferSchedule.2024-03-01": { method: "POST", path: "/finances/transfers/wallet/2024-03-01/transferSchedules", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "sellerWallet.updateTransferSchedule.2024-03-01": { method: "PUT", path: "/finances/transfers/wallet/2024-03-01/transferSchedules", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "sellerWallet.deleteTransferSchedule.2024-03-01": { method: "DELETE", path: "/finances/transfers/wallet/2024-03-01/transferSchedules/{transferScheduleId}", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "sellers.getMarketplaceParticipations": { method: "GET", path: "/sellers/v1/marketplaceParticipations", source: "sp-api: official model sellers-api-model/sellers.json" },
  "sellers.getAccount": { method: "GET", path: "/sellers/v1/account", source: "sp-api: official model sellers-api-model/sellers.json" },
  "services.getServiceJobByServiceJobId.v1": { method: "GET", path: "/service/v1/serviceJobs/{serviceJobId}", source: "sp-api: official model (verified 2026-09-26)" },
  "services.cancelServiceJobByServiceJobId.v1": { method: "PUT", path: "/service/v1/serviceJobs/{serviceJobId}/cancellations", source: "sp-api: official model (verified 2026-09-26)" },
  "services.completeServiceJobByServiceJobId.v1": { method: "PUT", path: "/service/v1/serviceJobs/{serviceJobId}/completions", source: "sp-api: official model (verified 2026-09-26)" },
  "services.getServiceJobs.v1": { method: "GET", path: "/service/v1/serviceJobs", source: "sp-api: official model (verified 2026-09-26)" },
  "services.addAppointmentForServiceJobByServiceJobId.v1": { method: "POST", path: "/service/v1/serviceJobs/{serviceJobId}/appointments", source: "sp-api: official model (verified 2026-09-26)" },
  "services.rescheduleAppointmentForServiceJobByServiceJobId.v1": { method: "POST", path: "/service/v1/serviceJobs/{serviceJobId}/appointments/{appointmentId}", source: "sp-api: official model (verified 2026-09-26)" },
  "services.assignAppointmentResources.v1": { method: "PUT", path: "/service/v1/serviceJobs/{serviceJobId}/appointments/{appointmentId}/resources", source: "sp-api: official model (verified 2026-09-26)" },
  "services.setAppointmentFulfillmentData.v1": { method: "PUT", path: "/service/v1/serviceJobs/{serviceJobId}/appointments/{appointmentId}/fulfillment", source: "sp-api: official model (verified 2026-09-26)" },
  "services.getRangeSlotCapacity.v1": { method: "POST", path: "/service/v1/serviceResources/{resourceId}/capacity/range", source: "sp-api: official model (verified 2026-09-26)" },
  "services.getFixedSlotCapacity.v1": { method: "POST", path: "/service/v1/serviceResources/{resourceId}/capacity/fixed", source: "sp-api: official model (verified 2026-09-26)" },
  "services.updateSchedule.v1": { method: "PUT", path: "/service/v1/serviceResources/{resourceId}/schedules", source: "sp-api: official model (verified 2026-09-26)" },
  "services.createReservation.v1": { method: "POST", path: "/service/v1/reservation", source: "sp-api: official model (verified 2026-09-26)" },
  "services.updateReservation.v1": { method: "PUT", path: "/service/v1/reservation/{reservationId}", source: "sp-api: official model (verified 2026-09-26)" },
  "services.cancelReservation.v1": { method: "DELETE", path: "/service/v1/reservation/{reservationId}", source: "sp-api: official model (verified 2026-09-26)" },
  "services.getAppointmmentSlotsByJobId.v1": { method: "GET", path: "/service/v1/serviceJobs/{serviceJobId}/appointmentSlots", source: "sp-api: official model (verified 2026-09-26)" },
  "services.getAppointmentSlots.v1": { method: "GET", path: "/service/v1/appointmentSlots", source: "sp-api: official model (verified 2026-09-26)" },
  "services.createServiceDocumentUploadDestination.v1": { method: "POST", path: "/service/v1/documents", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.getRates.v2": { method: "POST", path: "/shipping/v2/shipments/rates", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.directPurchaseShipment.v2": { method: "POST", path: "/shipping/v2/shipments/directPurchase", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.purchaseShipment.v2": { method: "POST", path: "/shipping/v2/shipments", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.oneClickShipment.v2": { method: "POST", path: "/shipping/v2/oneClickShipment", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.getTracking.v2": { method: "GET", path: "/shipping/v2/tracking", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.getShipmentDocuments.v2": { method: "GET", path: "/shipping/v2/shipments/{shipmentId}/documents", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.cancelShipment.v2": { method: "PUT", path: "/shipping/v2/shipments/{shipmentId}/cancel", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.getAdditionalInputs.v2": { method: "GET", path: "/shipping/v2/shipments/additionalInputs/schema", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.getCarrierAccountFormInputs.v2": { method: "GET", path: "/shipping/v2/carrierAccountFormInputs", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.getCarrierAccounts.v2": { method: "PUT", path: "/shipping/v2/carrierAccounts", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.createClaim.v2": { method: "POST", path: "/shipping/v2/claims", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-shipping-coverage.test.ts
  "shipping.submitNdrFeedback.v2": { method: "POST", path: "/shipping/v2/ndrFeedback", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-shipping-coverage.test.ts
  "shipping.generateCollectionForm.v2": { method: "POST", path: "/shipping/v2/collectionForms", source: "sp-api: official model (verified 2026-09-26)" },
  "shipping.getCollectionFormHistory.v2": { method: "PUT", path: "/shipping/v2/collectionForms/history", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-shipping-coverage.test.ts
  "shipping.getCollectionForm.v2": { method: "GET", path: "/shipping/v2/collectionForms/{collectionFormId}", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-shipping-coverage.test.ts
  "shipping.getUnmanifestedShipments.v2": { method: "PUT", path: "/shipping/v2/unmanifestedShipments", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-shipping-coverage.test.ts
  "shipping.linkCarrierAccount.v2": { method: "POST", path: "/shipping/v2/carrierAccounts/{carrierId}", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-shipping-coverage.test.ts
  "shipping.unlinkCarrierAccount.v2": { method: "PUT", path: "/shipping/v2/carrierAccounts/{carrierId}/unlink", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-shipping-coverage.test.ts
  "shipping.getAccessPoints.v2": { method: "GET", path: "/shipping/v2/accessPoints", source: "sp-api: official model (verified 2026-09-26)" }, // already asserted in tests/logistics-shipping-coverage.test.ts
  "solicitations.getSolicitationActionsForOrder.v1": { method: "GET", path: "/solicitations/v1/orders/{amazonOrderId}", source: "sp-api: official model solicitations-api-model/solicitations.json" },
  "supplySources.getSupplySources.2020-07-01": { method: "GET", path: "/supplySources/2020-07-01/supplySources", source: "sp-api: official model (verified 2026-09-26)" },
  "supplySources.getSupplySource.2020-07-01": { method: "GET", path: "/supplySources/2020-07-01/supplySources/{id}", source: "sp-api: official model (verified 2026-09-26)" },
  "supplySources.createSupplySource.2020-07-01": { method: "POST", path: "/supplySources/2020-07-01/supplySources", source: "sp-api: official model (verified 2026-09-26)" },
  "supplySources.updateSupplySource.2020-07-01": { method: "PUT", path: "/supplySources/2020-07-01/supplySources/{id}", source: "sp-api: official model (verified 2026-09-26)" },
  "supplySources.updateSupplySourceStatus.2020-07-01": { method: "PUT", path: "/supplySources/2020-07-01/supplySources/{id}/status", source: "sp-api: official model (verified 2026-09-26)" },
  "supplySources.archiveSupplySource.2020-07-01": { method: "DELETE", path: "/supplySources/2020-07-01/supplySources/{id}", source: "sp-api: official model (verified 2026-09-26)" },
  "transfers.listPayouts": { method: "GET", path: "/finances/transfers/2024-06-01/payouts", source: "sp-api: official model finances-api-model/transfers_2024-06-01.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "transfers.getPayoutPaymentMethods": { method: "GET", path: "/finances/transfers/2024-06-01/paymentMethods", source: "sp-api: official model finances-api-model/transfers_2024-06-01.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "transfers.listExpectedPayouts": { method: "GET", path: "/finances/transfers/2024-06-01/payouts/expected", source: "sp-api: official model finances-api-model/transfers_2024-06-01.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "transfers.initiatePayout": { method: "POST", path: "/finances/transfers/2024-06-01/payouts", source: "sp-api: official model finances-api-model/transfers_2024-06-01.json" }, // already asserted in tests/finance-wallet-transfers.test.ts
  "uploads.createUploadDestinationForResource.2020-11-01": { method: "POST", path: "/uploads/2020-11-01/uploadDestinations/{resource}", source: "sp-api: official model uploads-api-model/uploads_2020-11-01.json" },
};
