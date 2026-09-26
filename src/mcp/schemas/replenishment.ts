import { z } from 'zod';

const aggregation=z.enum([
  'DAY','WEEK','MONTH','QUARTER','YEAR'
]);

const interval=z.object({
  startDate:z.string().datetime(),
  endDate:z.string().datetime()
}).strict();

const period=z.enum([
  'PERFORMANCE','FORECAST'
]);

const programs=z.array(
  z.literal('SUBSCRIBE_AND_SAVE')
).min(1);

const fulfillmentChannels=z.array(
  z.enum(['AMAZON','MERCHANT'])
).min(1).max(2);

const filtersBase={
  timeInterval:interval,
  timePeriodType:period,
  marketplaceId:z.string().min(1),
  programTypes:programs
};

const commonFilters=z.object({
  ...filtersBase,
  aggregationFrequency:aggregation.optional(),
  asins:z.array(z.string().min(1)).min(1).max(20).optional(),
  skus:z.array(z.string().min(1)).min(1).max(20).optional(),
  fulfillmentChannelTypes:fulfillmentChannels.optional(),
  brandNames:z.array(z.string().min(1)).min(1).max(20).optional(),
  productGroups:z.array(z.string().min(1)).min(1).max(20).optional()
}).strict();

const metric=z.enum([
  'SHIPPED_SUBSCRIPTION_UNITS',
  'TOTAL_SUBSCRIPTIONS_REVENUE',
  'ACTIVE_SUBSCRIPTIONS',
  'NOT_DELIVERED_DUE_TO_OOS',
  'SUBSCRIBER_NON_SUBSCRIBER_AVERAGE_REVENUE',
  'LOST_REVENUE_DUE_TO_OOS',
  'SUBSCRIBER_NON_SUBSCRIBER_AVERAGE_REORDERS',
  'COUPONS_REVENUE_PENETRATION',
  'REVENUE_BY_DELIVERIES',
  'SUBSCRIBER_RETENTION',
  'REVENUE_PENETRATION_BY_SELLER_FUNDING',
  'SHARE_OF_COUPON_SUBSCRIPTIONS',
  'SUBSCRIBER_LIFETIME_VALUE_BY_CUSTOMER_SEGMENT',
  'SIGNUP_CONVERSION_BY_SELLER_FUNDING',
  'REVENUE_PENETRATION'
]);

const offerSortKey=z.enum([
  'SHIPPED_SUBSCRIPTION_UNITS',
  'TOTAL_SUBSCRIPTIONS_REVENUE',
  'ACTIVE_SUBSCRIPTIONS',
  'NEXT_90DAYS_SHIPPED_SUBSCRIPTION_UNITS',
  'NEXT_60DAYS_SHIPPED_SUBSCRIPTION_UNITS',
  'NEXT_30DAYS_SHIPPED_SUBSCRIPTION_UNITS',
  'NEXT_90DAYS_TOTAL_SUBSCRIPTIONS_REVENUE',
  'NEXT_60DAYS_TOTAL_SUBSCRIPTIONS_REVENUE',
  'NEXT_30DAYS_TOTAL_SUBSCRIPTIONS_REVENUE'
]);

export const replenishmentOfferMetricsBodySchema=z.object({
  pagination:z.object({
    limit:z.number().int().min(1).max(500),
    offset:z.number().int().min(0).max(9000)
  }).strict(),
  sort:z.object({
    order:z.enum(['ASC','DESC']),
    key:offerSortKey
  }).strict().optional(),
  filters:commonFilters
}).strict();

const offerSearchFilters=z.object({
  marketplaceId:z.string().min(1).optional(),
  programTypes:programs.optional(),
  timeInterval:interval.optional(),
  timePeriodType:period.optional(),
  aggregationFrequency:aggregation.optional(),
  asins:z.array(z.string().min(1)).min(1).max(20).optional(),
  skus:z.array(z.string().min(1)).min(1).max(20).optional(),
  fulfillmentChannelTypes:fulfillmentChannels.optional(),
  brandNames:z.array(z.string().min(1)).min(1).max(20).optional(),
  productGroups:z.array(z.string().min(1)).min(1).max(20).optional()
}).strict();

export const replenishmentOffersBodySchema=z.object({
  pagination:z.object({
    limit:z.number().int().min(1).max(500),
    offset:z.number().int().min(0).max(9000)
  }).strict(),
  sort:z.object({
    order:z.enum(['ASC','DESC']),
    key:z.string().min(1)
  }).strict().optional(),
  filters:offerSearchFilters.optional()
}).strict();

export const replenishmentPartnerMetricsBodySchema=z.object({
  aggregationFrequency:aggregation.optional(),
  timeInterval:interval,
  metrics:z.array(metric).min(1).optional(),
  filters:z.object({
    asins:z.array(z.string().min(1)).min(1).max(20).optional(),
    skus:z.array(z.string().min(1)).min(1).max(20).optional(),
    fulfillmentChannelTypes:fulfillmentChannels.optional(),
    brandNames:z.array(z.string().min(1)).min(1).max(20).optional(),
    productGroups:z.array(z.string().min(1)).min(1).max(20).optional()
  }).strict().optional(),
  timePeriodType:period,
  marketplaceId:z.string().min(1),
  programTypes:programs
}).strict();
