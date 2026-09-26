import { describe, expect, it } from 'vitest';
import { MetricsRegistry } from '../src/observability/metrics.js';

describe('MetricsRegistry',()=>{
  it('renders low-cardinality Prometheus counters',()=>{
    const metrics=new MetricsRegistry();
    metrics.increment('amazon_mcp_api_requests_total',{
      api:'spapi',
      operation:'orders.searchOrders.v2026-01-01',
      outcome:'success'
    });
    metrics.increment('amazon_mcp_api_requests_total',{
      api:'spapi',
      operation:'orders.searchOrders.v2026-01-01',
      outcome:'success'
    });

    expect(metrics.renderPrometheus()).toContain(
      'amazon_mcp_api_requests_total{api="spapi",operation="orders.searchOrders.v2026-01-01",outcome="success"} 2'
    );
  });
});
