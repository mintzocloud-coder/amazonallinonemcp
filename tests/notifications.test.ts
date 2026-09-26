import { describe, expect, it } from 'vitest';
import { ingestNotification, type EventStore, type NotificationEnvelope } from '../src/domains/notifications.js';

class Store implements EventStore {
  records = new Map<string, NotificationEnvelope>();
  async seen(id: string) { return this.records.has(id); }
  async save(id: string, event: NotificationEnvelope) { this.records.set(id, event); }
}

describe('notification ingestion', () => {
  it('deduplicates exact redelivery', async () => {
    const store = new Store();
    const raw = JSON.stringify({ notificationType: 'ORDER_CHANGE', payload: { id: 1 } });
    expect((await ingestNotification(raw, store)).duplicate).toBe(false);
    expect((await ingestNotification(raw, store)).duplicate).toBe(true);
  });
});
