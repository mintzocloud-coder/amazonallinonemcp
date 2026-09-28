import { describe, expect, it, vi, beforeEach } from 'vitest';
import { registerWorkflowTools } from '../src/mcp/register-workflows.js';

// The ads health tool resolves its own ads runtime via
// adsRuntimeForCurrentSession(), so mock the module boundary instead of
// wiring a real Ads session (no real Amazon calls in these tests).
const adsMocks = vi.hoisted(() => ({
  sponsoredProducts: { listCampaigns: vi.fn() },
  spNegatives: {
    listNegativeKeywords: vi.fn(),
    listNegativeTargets: vi.fn()
  },
  spBudgetRules: { listBudgetRules: vi.fn() }
}));

vi.mock('../src/ads/runtime.js', () => ({
  adsRuntimeForCurrentSession: () => adsMocks
}));

function makeRegisterTool() {
  const registerTool = vi.fn();
  return registerTool;
}

function makeRuntime(overrides: Record<string, unknown> = {}) {
  return () => ({
    pricing: {
      competitiveSummary: vi.fn().mockResolvedValue({ responses: [] })
    },
    fees: { forAsin: vi.fn().mockResolvedValue({ payload: { fees: [] } }) },
    customerFeedback: {
      itemTopics: vi.fn().mockResolvedValue({ payload: {} }),
      itemTrends: vi.fn().mockResolvedValue({ payload: {} })
    },
    sales: {
      getOrderMetrics: vi.fn().mockResolvedValue({ payload: { orderMetrics: [] } })
    },
    orders: { get: vi.fn().mockResolvedValue({ payload: { orderId: 'O-1' } }) },
    messaging: {
      getActionsForOrder: vi.fn().mockResolvedValue({ links: [] })
    },
    fbaInbound: {
      list: vi.fn().mockResolvedValue({ payload: { inboundPlans: [] } }),
      listShipments: vi.fn().mockResolvedValue({ payload: { shipments: [] } })
    },
    promotions: {
      get: vi.fn().mockResolvedValue({ payload: {} }),
      getSelection: vi.fn().mockResolvedValue({ payload: {} })
    },
    ...overrides
  });
}

function handlerFor(registerTool: ReturnType<typeof vi.fn>, name: string) {
  const call = registerTool.mock.calls.find(
    ([toolName]) => toolName === name
  );
  if (!call) throw new Error(`tool ${name} was not registered`);
  return call[2] as (input: Record<string, unknown>) => Promise<{
    content: Array<{ type: string; text: string }>;
    structuredContent: unknown;
  }>;
}

function structuredOf(result: {
  structuredContent: unknown;
}): Record<string, any> {
  return result.structuredContent as Record<string, any>;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('registerWorkflowTools', () => {
  it('registers five read-only composite tools with 4-part descriptions', () => {
    const registerTool = makeRegisterTool();
    registerWorkflowTools(
      { registerTool } as any,
      makeRuntime() as any
    );

    const names = registerTool.mock.calls.map(([name]) => name);
    expect(names).toEqual([
      'diagnose_listing',
      'triage_order',
      'advertising_health_snapshot',
      'inbound_shipment_overview',
      'promotion_analyzer'
    ]);

    for (const [, config] of registerTool.mock.calls) {
      const description = config.description as string;
      expect(description.endsWith('Read-only.')).toBe(true);
      const words = description.split(/\s+/).filter(Boolean);
      expect(words.length).toBeLessThanOrEqual(60);
    }
  });
});

describe('diagnose_listing', () => {
  const input = { marketplaceId: 'ATVPDKIKX0DER', asin: 'B001' };

  it('fans out pricing, fees, feedback, and sales in one call', async () => {
    const registerTool = makeRegisterTool();
    const rt = makeRuntime({
      pricing: {
        competitiveSummary: vi.fn().mockResolvedValue({
          responses: [
            {
              body: {
                payload: {
                  featuredBuyingOptions: [
                    { segmentPrices: [{ price: { amount: 19.99, currencyCode: 'USD' } }] }
                  ]
                }
              }
            }
          ]
        })
      }
    })();
    registerWorkflowTools({ registerTool } as any, () => rt as any);

    const result = structuredOf(
      await handlerFor(registerTool, 'diagnose_listing')(input)
    );

    expect(result.competitivePricing.ok).toBe(true);
    expect(result.reviewTopics.ok).toBe(true);
    expect(result.reviewTrends.ok).toBe(true);
    expect(result.salesMetrics.ok).toBe(true);
    expect(result.feesEstimate.ok).toBe(true);

    // Fees estimate is derived from the competitive-summary offer price.
    const [feeMarketplace, feeAsin, feeBody] =
      rt.fees.forAsin.mock.calls[0];
    expect(feeMarketplace).toBe('ATVPDKIKX0DER');
    expect(feeAsin).toBe('B001');
    expect(feeBody.FeesEstimateRequest.PriceToEstimateFees.ListingPrice).toEqual({
      CurrencyCode: 'USD',
      Amount: 19.99
    });

    // Sales metrics cover the last 30 days at day granularity.
    const [salesMarketplace, salesInput] =
      rt.sales.getOrderMetrics.mock.calls[0];
    expect(salesMarketplace).toBe('ATVPDKIKX0DER');
    expect(salesInput.granularity).toBe('Day');
    expect(salesInput.asin).toBe('B001');
    expect(new Date(salesInput.start).toISOString()).toBe(salesInput.start);
  });

  it('keeps partial failures from failing the whole call', async () => {
    const registerTool = makeRegisterTool();
    const rt = makeRuntime({
      customerFeedback: {
        itemTopics: vi.fn().mockRejectedValue(new Error('throttled')),
        itemTrends: vi.fn().mockResolvedValue({ payload: {} })
      }
    })();
    registerWorkflowTools({ registerTool } as any, () => rt as any);

    const result = structuredOf(
      await handlerFor(registerTool, 'diagnose_listing')(input)
    );

    expect(result.reviewTopics.ok).toBe(false);
    expect(result.reviewTopics.error).toBe('throttled');
    expect(result.reviewTrends.ok).toBe(true);
    expect(result.competitivePricing.ok).toBe(true);
    // No price found in the stubbed competitive summary: fees skipped, not failed.
    expect(result.feesEstimate.ok).toBe(false);
    expect(result.feesEstimate.note).toMatch(/skipped/i);
  });
});

describe('triage_order', () => {
  it('combines order details with allowed buyer-message types', async () => {
    const registerTool = makeRegisterTool();
    const rt = makeRuntime({
      messaging: {
        getActionsForOrder: vi.fn().mockResolvedValue({
          payload: {
            actions: [
              {
                href: '/messaging/v1/orders/O-1/messages/confirmOrderDetails?marketplaceIds=ATVPDKIKX0DER'
              },
              {
                href: '/messaging/v1/orders/O-1/messages/confirmShipment?marketplaceIds=ATVPDKIKX0DER'
              }
            ]
          }
        })
      }
    })();
    registerWorkflowTools({ registerTool } as any, () => rt as any);

    const result = structuredOf(
      await handlerFor(registerTool, 'triage_order')({
        marketplaceId: 'ATVPDKIKX0DER',
        orderId: 'O-1'
      })
    );

    expect(result.order.ok).toBe(true);
    expect(
      rt.orders.get
    ).toHaveBeenCalledWith('ATVPDKIKX0DER', 'O-1', [
      'BUYER',
      'FULFILLMENT',
      'PAYMENT'
    ]);

    const eligibility = result.messagingEligibility;
    expect(eligibility.ok).toBe(true);
    expect(eligibility.allowedActions.map((a: any) => a.actionName)).toEqual([
      'confirmOrderDetails',
      'confirmShipment'
    ]);
  });

  it('surfaces a per-section error when messaging actions fail', async () => {
    const registerTool = makeRegisterTool();
    const rt = makeRuntime({
      messaging: {
        getActionsForOrder: vi.fn().mockRejectedValue(new Error('denied'))
      }
    })();
    registerWorkflowTools({ registerTool } as any, () => rt as any);

    const result = structuredOf(
      await handlerFor(registerTool, 'triage_order')({
        marketplaceId: 'ATVPDKIKX0DER',
        orderId: 'O-1'
      })
    );

    expect(result.order.ok).toBe(true);
    expect(result.messagingEligibility.ok).toBe(false);
    expect(result.messagingEligibility.error).toBe('denied');
  });
});

describe('advertising_health_snapshot', () => {
  it('returns counts by state with lists capped at 20', async () => {
    const registerTool = makeRegisterTool();
    adsMocks.sponsoredProducts.listCampaigns.mockResolvedValue({
      campaigns: Array.from({ length: 25 }, (_, i) => ({
        campaignId: i + 1,
        name: `campaign ${i + 1}`,
        state: i % 2 === 0 ? 'ENABLED' : 'PAUSED',
        budget: 10
      }))
    });
    adsMocks.spNegatives.listNegativeKeywords.mockResolvedValue({
      negativeKeywords: [
        { keywordId: 1, keywordText: 'free', matchType: 'NEGATIVE_EXACT' }
      ]
    });
    adsMocks.spNegatives.listNegativeTargets.mockResolvedValue({
      negativeTargetingClauses: []
    });
    adsMocks.spBudgetRules.listBudgetRules.mockResolvedValue({
      budgetRules: [{ budgetRuleId: 7, name: 'prime-day' }]
    });
    registerWorkflowTools(
      { registerTool } as any,
      makeRuntime() as any
    );

    const result = structuredOf(
      await handlerFor(registerTool, 'advertising_health_snapshot')({
        profileId: '123'
      })
    );

    expect(result.campaigns.counts.total).toBe(25);
    expect(result.campaigns.counts.byState).toEqual({
      ENABLED: 13,
      PAUSED: 12
    });
    expect(result.campaigns.sample).toHaveLength(20);
    expect(result.negativeKeywords.counts.total).toBe(1);
    expect(result.negativeTargets.counts.total).toBe(0);
    expect(result.budgetRules.counts.total).toBe(1);
    expect(result.budgetRules.sample[0].name).toBe('prime-day');

    expect(
      adsMocks.sponsoredProducts.listCampaigns
    ).toHaveBeenCalledWith('123', { maxResults: 20 });
  });
});

describe('inbound_shipment_overview', () => {
  it('lists plans with per-plan shipment counts', async () => {
    const registerTool = makeRegisterTool();
    const rt = makeRuntime({
      fbaInbound: {
        list: vi.fn().mockResolvedValue({
          payload: {
            inboundPlans: [
              { inboundPlanId: 'P-1', name: 'plan one' },
              { inboundPlanId: 'P-2', name: 'plan two' }
            ]
          }
        }),
        listShipments: vi
          .fn()
          .mockResolvedValueOnce({
            payload: { shipments: [{ shipmentId: 'S-1' }, { shipmentId: 'S-2' }] }
          })
          .mockResolvedValueOnce({ payload: { shipments: [] } })
      }
    })();
    registerWorkflowTools({ registerTool } as any, () => rt as any);

    const result = structuredOf(
      await handlerFor(registerTool, 'inbound_shipment_overview')({
        marketplaceId: 'ATVPDKIKX0DER'
      })
    );

    expect(result.plans.counts.total).toBe(2);
    expect(result.plans.planSummaries).toHaveLength(2);
    expect(result.plans.planSummaries[0].planId).toBe('P-1');
    expect(result.plans.planSummaries[0].shipmentCount).toBe(2);
    expect(result.plans.planSummaries[1].shipmentCount).toBe(0);
  });
});

describe('promotion_analyzer', () => {
  it('fetches the first item selection found in the promotion', async () => {
    const registerTool = makeRegisterTool();
    const rt = makeRuntime({
      promotions: {
        get: vi.fn().mockResolvedValue({
          payload: {
            promotion: {
              promotionId: 'PR-1',
              selections: [
                { selectionId: 'SEL-1', revisionId: 3 },
                { selectionId: 'SEL-2', revisionId: 3 }
              ]
            }
          }
        }),
        getSelection: vi.fn().mockResolvedValue({
          payload: { items: [{ asin: 'B001' }] }
        })
      }
    })();
    registerWorkflowTools({ registerTool } as any, () => rt as any);

    const result = structuredOf(
      await handlerFor(registerTool, 'promotion_analyzer')({
        marketplaceId: 'ATVPDKIKX0DER',
        promotionId: 'PR-1'
      })
    );

    expect(result.promotion.ok).toBe(true);
    expect(
      rt.promotions.get
    ).toHaveBeenCalledWith('ATVPDKIKX0DER', 'PR-1', {
      includedData: ['ISSUES', 'SELECTION']
    });
    expect(
      rt.promotions.getSelection
    ).toHaveBeenCalledWith('ATVPDKIKX0DER', 'PR-1', 'SEL-1', 3, {
      limit: 20
    });
    expect(result.selection.ok).toBe(true);
    expect(result.selection.note).toMatch(/SEL-1/);
  });

  it('notes when no selection is present instead of failing', async () => {
    const registerTool = makeRegisterTool();
    const rt = makeRuntime({
      promotions: {
        get: vi.fn().mockResolvedValue({ payload: { promotion: {} } }),
        getSelection: vi.fn()
      }
    })();
    registerWorkflowTools({ registerTool } as any, () => rt as any);

    const result = structuredOf(
      await handlerFor(registerTool, 'promotion_analyzer')({
        marketplaceId: 'ATVPDKIKX0DER',
        promotionId: 'PR-1'
      })
    );

    expect(result.promotion.ok).toBe(true);
    expect(result.selection.ok).toBe(false);
    expect(result.selection.note).toMatch(/No item selections/);
    expect(rt.promotions.getSelection).not.toHaveBeenCalled();
  });
});
