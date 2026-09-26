import { z } from 'zod';

const money=z.object({
  CurrencyCode:z.string().length(3).optional(),
  Amount:z.number().optional()
}).strict();

const points=z.object({
  PointsNumber:z.number().int().optional(),
  PointsMonetaryValue:money.optional()
}).strict();

const price=z.object({
  ListingPrice:money,
  Shipping:money.optional(),
  Points:points.optional()
}).strict();

export const feesEstimateRequestSchema=z.object({
  FeesEstimateRequest:z.object({
    MarketplaceId:z.string().min(1),
    IsAmazonFulfilled:z.boolean().optional(),
    PriceToEstimateFees:price,
    Identifier:z.string().min(1),
    OptionalFulfillmentProgram:z.enum([
      'FBA_CORE','FBA_SNL','FBA_EFN'
    ]).optional()
  }).strict()
}).strict();

export const feesEstimateBatchSchema=z.array(
  z.object({
    FeesEstimateRequest:z.object({
      MarketplaceId:z.string().min(1),
      IsAmazonFulfilled:z.boolean().optional(),
      PriceToEstimateFees:price,
      Identifier:z.string().min(1),
      OptionalFulfillmentProgram:z.enum([
        'FBA_CORE','FBA_SNL','FBA_EFN'
      ]).optional()
    }).strict().optional(),
    IdType:z.enum(['ASIN','SellerSKU']),
    IdValue:z.string().min(1)
  }).strict()
).min(1);
