import { afterEach, describe, expect, it, vi } from 'vitest';
import { AplusService } from '../src/domains/aplus.js';
import { MessagingService } from '../src/domains/messaging.js';
import { NotificationSubscriptionsService } from '../src/domains/notification-subscriptions.js';
import { DataKioskService } from '../src/domains/data-kiosk.js';
import { ReplenishmentService } from '../src/domains/replenishment.js';
import { UploadsService } from '../src/domains/uploads.js';
import { PolicyError } from '../src/core/policy.js';
import { withApprovalGrant } from '../src/security/approval.js';

const MARKETPLACE = 'ATVPDKIKX0DER';

function approved<T>(fn: () => T): T {
  return withApprovalGrant(
    {
      approvalId: 'engagement-new-tools-test',
      toolName: 'test',
      sellerId: 'SELLER1',
      scopeId: MARKETPLACE,
      marketplaceId: MARKETPLACE,
      expiresAt: Math.floor(Date.now() / 1000) + 60
    },
    fn
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('validate_aplus_asins', () => {
  it('posts asins to the validations endpoint', async () => {
    const request = vi.fn().mockResolvedValue({ payload: {} });
    const service = new AplusService({ request } as any);

    await service.validateAsins(MARKETPLACE, ['B000000001', 'B000000002']);

    expect(request).toHaveBeenCalledTimes(1);
    const [op, marketplaceId, options] = request.mock.calls[0];
    expect(op.id).toBe('aplus.validateContentAsinValidations.2020-11-01');
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/aplus/2020-11-01/contentAsinValidations');
    expect(op.risk).toBe('read');
    expect(marketplaceId).toBe(MARKETPLACE);
    expect(options.body).toEqual({ asins: ['B000000001', 'B000000002'] });
    expect(options.query.marketplaceId).toBe(MARKETPLACE);
  });
});

describe('list_aplus_publish_records', () => {
  it('fetches publish records with a page token', async () => {
    const request = vi.fn().mockResolvedValue({ payload: {} });
    const service = new AplusService({ request } as any);

    await service.listPublishRecords(MARKETPLACE, 'TOKEN1');

    expect(request).toHaveBeenCalledTimes(1);
    const [op, , options] = request.mock.calls[0];
    expect(op.id).toBe('aplus.listContentPublishRecords.2020-11-01');
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/aplus/2020-11-01/contentPublishRecords');
    expect(options.query.pageToken).toBe('TOKEN1');
  });
});

describe('suspend_aplus_content', () => {
  it('requires owner approval', async () => {
    const request = vi.fn();
    const service = new AplusService({ request } as any);

    await expect(
      service.suspendContent(MARKETPLACE, 'REFKEY1')
    ).rejects.toThrow(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('posts to the suspend endpoint when approved', async () => {
    const request = vi.fn().mockResolvedValue({});
    const service = new AplusService({ request } as any);

    await approved(() =>
      service.suspendContent(MARKETPLACE, 'REFKEY1', true)
    );

    expect(request).toHaveBeenCalledTimes(1);
    const [op] = request.mock.calls[0];
    expect(op.id).toBe('aplus.suspendContentDocumentSubmissions.2020-11-01');
    expect(op.method).toBe('POST');
    expect(op.path).toBe(
      '/aplus/2020-11-01/contentDocuments/REFKEY1/suspendSubmissions'
    );
    expect(op.risk).toBe('reversible-write');
  });

  it('encodes the content reference key in the path', async () => {
    const request = vi.fn().mockResolvedValue({});
    const service = new AplusService({ request } as any);

    await approved(() =>
      service.suspendContent(MARKETPLACE, 'KEY WITH/SLASH', true)
    );

    const [op] = request.mock.calls[0];
    expect(op.path).toBe(
      '/aplus/2020-11-01/contentDocuments/' +
        encodeURIComponent('KEY WITH/SLASH') +
        '/suspendSubmissions'
    );
  });
});

describe('get_messaging_order_attributes', () => {
  it('fetches attributes for the encoded order id', async () => {
    const request = vi.fn().mockResolvedValue({ payload: {} });
    const service = new MessagingService({ request } as any);

    await service.getOrderAttributes(MARKETPLACE, '123-4567890-1234567');

    expect(request).toHaveBeenCalledTimes(1);
    const [op, , options] = request.mock.calls[0];
    expect(op.id).toBe('messaging.getMessagingOrderAttributes.v1');
    expect(op.method).toBe('GET');
    expect(op.path).toBe(
      '/messaging/v1/orders/123-4567890-1234567/attributes'
    );
    expect(op.risk).toBe('read');
    expect(options.query.marketplaceIds).toBe(MARKETPLACE);
  });
});

describe('get_notification_subscription_by_id', () => {
  it('fetches the subscription at the type/id path', async () => {
    const request = vi.fn().mockResolvedValue({ payload: {} });
    const service = new NotificationSubscriptionsService({ request } as any);

    await service.getById(MARKETPLACE, 'ANY_OFFER_CHANGED', 'SUB1');

    expect(request).toHaveBeenCalledTimes(1);
    const [op] = request.mock.calls[0];
    expect(op.id).toBe('notifications.getSubscriptionById');
    expect(op.method).toBe('GET');
    expect(op.path).toBe(
      '/notifications/v1/subscriptions/ANY_OFFER_CHANGED/SUB1'
    );
    expect(op.risk).toBe('read');
  });

  it('encodes path segments', async () => {
    const request = vi.fn().mockResolvedValue({ payload: {} });
    const service = new NotificationSubscriptionsService({ request } as any);

    await service.getById(MARKETPLACE, 'TYPE WITH SPACE', 'SUB/1');

    const [op] = request.mock.calls[0];
    expect(op.path).toBe(
      '/notifications/v1/subscriptions/' +
        encodeURIComponent('TYPE WITH SPACE') +
        '/' +
        encodeURIComponent('SUB/1')
    );
  });
});

describe('send_notification_test', () => {
  it('requires owner approval', async () => {
    const request = vi.fn();
    const service = new NotificationSubscriptionsService({ request } as any);

    await expect(
      service.test(MARKETPLACE, 'ANY_OFFER_CHANGED')
    ).rejects.toThrow(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('posts a test event when approved', async () => {
    const request = vi.fn().mockResolvedValue({});
    const service = new NotificationSubscriptionsService({ request } as any);

    await approved(() =>
      service.test(MARKETPLACE, 'ANY_OFFER_CHANGED', true)
    );

    expect(request).toHaveBeenCalledTimes(1);
    const [op] = request.mock.calls[0];
    expect(op.id).toBe('notifications.testNotification');
    expect(op.method).toBe('POST');
    expect(op.path).toBe(
      '/notifications/v1/subscriptions/ANY_OFFER_CHANGED/testNotification'
    );
  });
});

describe('cancel_data_kiosk_query', () => {
  it('requires owner approval', async () => {
    const request = vi.fn();
    const service = new DataKioskService({ request } as any);

    expect(() => service.cancel(MARKETPLACE, 'Q1')).toThrow(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('deletes the query when approved', async () => {
    const request = vi.fn().mockResolvedValue({});
    const service = new DataKioskService({ request } as any);

    await approved(() => service.cancel(MARKETPLACE, 'Q1', true));

    expect(request).toHaveBeenCalledTimes(1);
    const [op] = request.mock.calls[0];
    expect(op.id).toBe('dataKiosk.cancelQuery');
    expect(op.method).toBe('DELETE');
    expect(op.path).toBe('/dataKiosk/2023-11-15/queries/Q1');
    expect(op.risk).toBe('reversible-write');
  });
});

describe('get_data_kiosk_document', () => {
  it('fetches the result document by document id', async () => {
    const request = vi.fn().mockResolvedValue({ payload: {} });
    const service = new DataKioskService({ request } as any);

    await service.getDocument(MARKETPLACE, 'DOC1');

    expect(request).toHaveBeenCalledTimes(1);
    const [op] = request.mock.calls[0];
    expect(op.id).toBe('dataKiosk.getDocument');
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/dataKiosk/2023-11-15/documents/DOC1');
    expect(op.risk).toBe('read');
  });
});

describe('list_replenishment_offers', () => {
  it('posts to the offers search endpoint', async () => {
    const request = vi.fn().mockResolvedValue({ payload: {} });
    const service = new ReplenishmentService({ request } as any);

    const body = { pagination: { limit: 50, offset: 0 } };
    await service.listOffers(MARKETPLACE, body);

    expect(request).toHaveBeenCalledTimes(1);
    const [op, marketplaceId, options] = request.mock.calls[0];
    expect(op.id).toBe('replenishment.listOffers.2022-11-07');
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/replenishment/2022-11-07/offers/search');
    expect(op.risk).toBe('read');
    expect(marketplaceId).toBe(MARKETPLACE);
    expect(options.body).toEqual(body);
  });

  it('rejects a body marketplaceId that does not match the tool scope', async () => {
    const request = vi.fn();
    const service = new ReplenishmentService({ request } as any);

    expect(() =>
      service.listOffers(MARKETPLACE, {
        pagination: { limit: 10, offset: 0 },
        filters: { marketplaceId: 'A2EUQ1WTGCTBG2' }
      })
    ).toThrow(/marketplaceId/);
    expect(request).not.toHaveBeenCalled();
  });
});

describe('upload_file', () => {
  const destination = {
    payload: {
      uploadDestinationId: 'DEST1',
      url: 'https://upload.example.test/object',
      headers: {}
    }
  };

  it('requires owner approval', async () => {
    const request = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 200 }))
    );
    const service = new UploadsService({ request } as any);

    await expect(
      service.uploadFile(MARKETPLACE, {
        resource: '/uploads/test',
        contentType: 'text/csv',
        fileBytesBase64: Buffer.from('a,b\n1,2').toString('base64')
      })
    ).rejects.toThrow(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('uploads decoded base64 bytes through the destination and returns its id', async () => {
    const request = vi.fn().mockResolvedValue(destination);
    const uploadFetch = vi
      .fn()
      .mockResolvedValue(new Response('', { status: 200 }));
    vi.stubGlobal('fetch', uploadFetch);

    const service = new UploadsService({ request } as any);
    const result = await approved(() =>
      service.uploadFile(MARKETPLACE, {
        resource: '/messaging/v1/orders/ORDER1/messages/invoice',
        contentType: 'application/pdf',
        fileBytesBase64: Buffer.from('pdf-bytes').toString('base64')
      }, true)
    );

    expect(result).toEqual({ uploadDestinationId: 'DEST1' });
    expect(request).toHaveBeenCalledTimes(1);
    expect(uploadFetch).toHaveBeenCalledTimes(1);

    const [, init] = uploadFetch.mock.calls[0];
    expect(init.headers['content-type']).toBe('application/pdf');
    expect(Buffer.from(init.body as Buffer).toString()).toBe('pdf-bytes');
  });
});
