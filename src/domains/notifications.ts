import { createHash } from 'node:crypto';

export interface NotificationEnvelope<T = unknown> {
  notificationVersion?: string;
  notificationType: string;
  payloadVersion?: string;
  eventTime?: string;
  payload: T;
}

export interface EventStore {
  seen(id: string): Promise<boolean>;
  save(id: string, event: NotificationEnvelope): Promise<void>;
}

export function eventFingerprint(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export async function ingestNotification(
  raw: string,
  store: EventStore
): Promise<{ duplicate: boolean; id: string }> {
  const event = JSON.parse(raw) as NotificationEnvelope;
  const id = eventFingerprint(raw);
  if (await store.seen(id)) return { duplicate: true, id };
  await store.save(id, event);
  return { duplicate: false, id };
}
