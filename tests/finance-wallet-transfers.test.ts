import { describe, expect, it, vi } from 'vitest';
import { ReportsService } from '../src/domains/reports.js';
import { ListingsFeedService } from '../src/domains/feeds.js';
import { TransfersService } from '../src/domains/transfers.js';
import { SellerWalletService } from '../src/domains/seller-wallet.js';
import { FinancesV2024 } from '../src/domains/finances-v2024.js';
import { MemoryJobStore } from '../src/jobs/job-store.js';
import { withApprovalGrant } from '../src/security/approval.js';
import { PolicyError } from '../src/core/policy.js';

const MID='ATVPDKIKX0DER';

function approved<T>(fn:()=>T):T {
  return withApprovalGrant({
    approvalId:'finance-gaps-test',
    toolName:'test',
    sellerId:'SELLER1',
    scopeId:MID,
    marketplaceId:MID,
    expiresAt:Math.floor(Date.now()/1000)+60
  },fn);
}

function mockClient(...responses:unknown[]) {
  const request=vi.fn();
  responses.forEach(r=>request.mockResolvedValueOnce(r));
  return { request, client:{ request } as any };
}

describe('Report schedules',()=>{
  it('lists schedules with the official path',async()=>{
    const { request, client }=mockClient({reportSchedules:[]});
    const service=new ReportsService(client,new MemoryJobStore(),'SELLER1');
    await service.listSchedules(MID,{reportTypes:['GET_V2_SETTLEMENT_REPORT_DATA_FLAT_FILE']});
    expect(request).toHaveBeenCalledTimes(1);
    const [op,marketplace,opts]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/reports/2021-06-30/schedules');
    expect(marketplace).toBe(MID);
    expect(opts.query.reportTypes).toBe('GET_V2_SETTLEMENT_REPORT_DATA_FLAT_FILE');
  });

  it('creates a schedule with approval and the right body',async()=>{
    const { request, client }=mockClient({reportScheduleId:'SCHED1'});
    const service=new ReportsService(client,new MemoryJobStore(),'SELLER1');
    const result=await approved(()=>service.createSchedule(MID,{
      reportType:'GET_V2_SETTLEMENT_REPORT_DATA_FLAT_FILE',
      period:'P1D',
      nextReportCreationTime:'2026-09-27T00:00:00Z'
    },true));
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/reports/2021-06-30/schedules');
    expect(opts.body.reportType).toBe('GET_V2_SETTLEMENT_REPORT_DATA_FLAT_FILE');
    expect(opts.body.period).toBe('P1D');
    expect(opts.body.marketplaceIds).toEqual([MID]);
    expect(opts.body.nextReportCreationTime).toBe('2026-09-27T00:00:00Z');
    expect((result as {reportScheduleId?:string}).reportScheduleId).toBe('SCHED1');
  });

  it('refuses to create a schedule without an approval grant',async()=>{
    const { client }=mockClient();
    const service=new ReportsService(client,new MemoryJobStore(),'SELLER1');
    await expect(service.createSchedule(MID,{reportType:'GET_V2_SETTLEMENT_REPORT_DATA_FLAT_FILE',period:'P1D'},false))
      .rejects.toBeInstanceOf(PolicyError);
  });

  it('gets one schedule by id',async()=>{
    const { request, client }=mockClient({reportScheduleId:'SCHED1'});
    const service=new ReportsService(client,new MemoryJobStore(),'SELLER1');
    await service.getSchedule(MID,'SCHED1');
    const [op]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/reports/2021-06-30/schedules/SCHED1');
  });

  it('cancels a schedule only with an approval grant',async()=>{
    const { client }=mockClient();
    const service=new ReportsService(client,new MemoryJobStore(),'SELLER1');
    expect(()=>service.cancelSchedule(MID,'SCHED1',false)).toThrow(PolicyError);

    const c2=mockClient({reportScheduleId:'SCHED1'});
    const service2=new ReportsService(c2.client,new MemoryJobStore(),'SELLER1');
    await approved(()=>service2.cancelSchedule(MID,'SCHED1',true));
    const [op]=c2.request.mock.calls[0];
    expect(op.method).toBe('DELETE');
    expect(op.path).toBe('/reports/2021-06-30/schedules/SCHED1');
  });
});

describe('Generic Feeds upload',()=>{
  it('creates a feed document with approval',async()=>{
    const { request, client }=mockClient({feedDocumentId:'DOC1',url:'https://upload.example/doc'});
    const service=new ListingsFeedService(client);
    await approved(()=>service.createFeedDocument(MID,{contentType:'text/tab-separated-values; charset=UTF-8'},true));
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/feeds/2021-06-30/documents');
    expect(opts.body.contentType).toBe('text/tab-separated-values; charset=UTF-8');
  });

  it('refuses to create a feed document without an approval grant',async()=>{
    const { client }=mockClient();
    const service=new ListingsFeedService(client);
    await expect(service.createFeedDocument(MID,{contentType:'application/json; charset=UTF-8'},false))
      .rejects.toBeInstanceOf(PolicyError);
  });

  it('creates any feed type with approval and returns the feedId',async()=>{
    const { request, client }=mockClient({feedId:'FEED1'});
    const service=new ListingsFeedService(client);
    const result=await approved(()=>service.createFeed(MID,{
      feedType:'POST_INVENTORY_AVAILABILITY_DATA',
      inputFeedDocumentId:'DOC1'
    },true));
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/feeds/2021-06-30/feeds');
    expect(opts.body.feedType).toBe('POST_INVENTORY_AVAILABILITY_DATA');
    expect(opts.body.inputFeedDocumentId).toBe('DOC1');
    expect(result.feedId).toBe('FEED1');
  });

  it('throws when createFeed returns no feedId',async()=>{
    const { client }=mockClient({});
    const service=new ListingsFeedService(client);
    await expect(approved(()=>service.createFeed(MID,{
      feedType:'POST_PRODUCT_DATA',inputFeedDocumentId:'DOC1'
    },true))).rejects.toThrow(/no feedId/);
  });

  it('refuses to create a feed without an approval grant',async()=>{
    const { client }=mockClient();
    const service=new ListingsFeedService(client);
    await expect(service.createFeed(MID,{
      feedType:'POST_PRODUCT_DATA',inputFeedDocumentId:'DOC1'
    },false)).rejects.toBeInstanceOf(PolicyError);
  });
});

describe('Transfers API',()=>{
  it('lists payouts at the official path',async()=>{
    const { request, client }=mockClient({payouts:[]});
    const service=new TransfersService(client);
    await service.listPayouts(MID,{createdAfter:'2026-09-01T00:00:00Z'});
    const [op]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/finances/transfers/2024-06-01/payouts');
  });

  it('gets payout payment methods at the official path',async()=>{
    const { request, client }=mockClient({paymentMethods:[]});
    const service=new TransfersService(client);
    await service.getPayoutPaymentMethods(MID);
    const [op]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/finances/transfers/2024-06-01/paymentMethods');
  });

  it('lists expected payouts at the official path',async()=>{
    const { request, client }=mockClient({expectedPayouts:[]});
    const service=new TransfersService(client);
    await service.listExpectedPayouts(MID);
    const [op]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/finances/transfers/2024-06-01/payouts/expected');
  });

  it('refuses to initiate a payout without an approval grant',async()=>{
    const { request, client }=mockClient();
    const service=new TransfersService(client);
    await expect(service.initiatePayout(MID,{accountType:'BANK_ACCOUNT'},false))
      .rejects.toBeInstanceOf(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('initiates a payout with the official InitiatePayoutRequest body',async()=>{
    const { request, client }=mockClient({payoutId:'P1'});
    const service=new TransfersService(client);
    await approved(()=>service.initiatePayout(MID,{accountType:'BANK_ACCOUNT'},true));
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/finances/transfers/2024-06-01/payouts');
    expect(op.risk).toBe('high-risk-write');
    // exact official body: marketplaceId + accountType only
    expect(opts.body).toEqual({marketplaceId:MID,accountType:'BANK_ACCOUNT'});
  });
});

describe('Seller Wallet gaps',()=>{
  it('previews a transfer with the official transferPreview query params',async()=>{
    const { request, client }=mockClient({fees:[]});
    const service=new SellerWalletService(client);
    await service.previewTransfer(MID,{
      sourceCountryCode:'IN',sourceCurrencyCode:'INR',
      destinationCountryCode:'US',destinationCurrencyCode:'USD',
      baseAmount:'100.00'
    });
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/finances/transfers/wallet/2024-03-01/transferPreview');
    // exact official query set: sourceCountryCode, sourceCurrencyCode,
    // destinationCountryCode, destinationCurrencyCode, baseAmount, marketplaceId
    expect(opts.query).toEqual({
      marketplaceId:MID,
      sourceCountryCode:'IN',
      sourceCurrencyCode:'INR',
      destinationCountryCode:'US',
      destinationCurrencyCode:'USD',
      baseAmount:'100.00'
    });
  });

  it('creates a wallet transaction with the official TransactionInitiationRequest body',async()=>{
    const { request, client }=mockClient({transactionId:'T1'});
    const service=new SellerWalletService(client);
    const instrument={
      accountHolderName:'Jane Doe',bankAccountNumber:'12345678',
      bankAccount:{
        bankAccountOwnershipType:'INDIVIDUAL',accountCountryCode:'IN',
        accountCurrency:'INR',bankAccountNumberTail:'5678'
      }
    };
    await approved(()=>service.createTransaction(MID,{
      sourceAccountId:'A1',
      destinationTransactionInstrument:instrument,
      sourceAmount:{currencyCode:'INR',currencyAmount:'100.00'},
      requestTime:'2026-09-26T10:00:00Z',
      transactionDescription:'supplier payout',
      destAccountDigitalSignature:'SIG1',amountDigitalSignature:'SIG2'
    },true));
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/finances/transfers/wallet/2024-03-01/transactions');
    expect(op.risk).toBe('high-risk-write');
    // exact official body: required fields only, no invented fields
    expect(opts.body).toEqual({
      sourceAccountId:'A1',
      destinationTransactionInstrument:instrument,
      sourceAmount:{currencyCode:'INR',currencyAmount:'100.00'},
      requestTime:'2026-09-26T10:00:00Z',
      transactionDescription:'supplier payout'
    });
    expect(opts.body.amount).toBeUndefined();
    expect(opts.body.marketplaceId).toBeUndefined();
    // digital-signature headers ride on the request
    expect(opts.headers).toMatchObject({
      destAccountDigitalSignature:'SIG1',amountDigitalSignature:'SIG2'
    });
  });

  it('refuses to create a wallet transaction without an approval grant',async()=>{
    const { request, client }=mockClient();
    const service=new SellerWalletService(client);
    await expect(service.createTransaction(MID,{
      sourceAccountId:'A1',
      destinationTransactionInstrument:{
        accountHolderName:'Jane Doe',bankAccountNumber:'12345678',
        bankAccount:{
          bankAccountOwnershipType:'INDIVIDUAL',accountCountryCode:'IN',
          accountCurrency:'INR',bankAccountNumberTail:'5678'
        }
      },
      sourceAmount:{currencyCode:'INR',currencyAmount:'100.00'},
      requestTime:'2026-09-26T10:00:00Z',
      destAccountDigitalSignature:'SIG1',amountDigitalSignature:'SIG2'
    },false)).rejects.toBeInstanceOf(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('lists transfer schedules with the required accountId query',async()=>{
    const { request, client }=mockClient({transferSchedules:[]});
    const service=new SellerWalletService(client);
    await service.listTransferSchedules(MID,{accountId:'A1',nextPageToken:'TOK'});
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/finances/transfers/wallet/2024-03-01/transferSchedules');
    // official GET /transferSchedules params: accountId (required), nextPageToken
    expect(opts.query).toEqual({
      marketplaceId:MID,
      accountId:'A1',
      nextPageToken:'TOK'
    });
  });

  it('gets one transfer schedule by id',async()=>{
    const { request, client }=mockClient({transferScheduleId:'TS1'});
    const service=new SellerWalletService(client);
    await service.getTransferSchedule(MID,'TS1');
    const [op]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/finances/transfers/wallet/2024-03-01/transferSchedules/TS1');
  });

  it('creates a transfer schedule with approval and the official TransferScheduleRequest body',async()=>{
    const { request, client }=mockClient({transferScheduleId:'TS1'});
    const service=new SellerWalletService(client);
    await approved(()=>service.createTransferSchedule(MID,{
      sourceAccountId:'A1',sourceCurrencyCode:'INR',
      destinationAccountId:'DEST1',
      destinationTransactionInstrument:{
        accountHolderName:'Acme Corp',bankAccountNumber:'1234567890',
        bankAccount:{
          accountCountryCode:'IN',accountCurrency:'INR',
          bankAccountNumberTail:'890',bankAccountOwnershipType:'SELF'
        }
      },
      paymentPreference:{paymentPreferencePaymentType:'AMOUNT',value:500},
      transactionType:'SCHEDULED_TRANSFER',
      transferScheduleInformation:{
        scheduleExpression:{scheduleExpressionType:'RECURRING',recurringFrequency:'WEEKLY'}
      },
      destAccountDigitalSignature:'SIG1',amountDigitalSignature:'SIG2'
    },true));
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('POST');
    expect(op.path).toBe('/finances/transfers/wallet/2024-03-01/transferSchedules');
    expect(opts.query.marketplaceId).toBe(MID);
    expect(opts.body).toEqual({
      sourceAccountId:'A1',
      sourceCurrencyCode:'INR',
      destinationAccountId:'DEST1',
      destinationTransactionInstrument:{
        accountHolderName:'Acme Corp',bankAccountNumber:'1234567890',
        bankAccount:{
          accountCountryCode:'IN',accountCurrency:'INR',
          bankAccountNumberTail:'890',bankAccountOwnershipType:'SELF'
        }
      },
      paymentPreference:{paymentPreferencePaymentType:'AMOUNT',value:500},
      transactionType:'SCHEDULED_TRANSFER',
      transferScheduleInformation:{
        scheduleExpression:{scheduleExpressionType:'RECURRING',recurringFrequency:'WEEKLY'}
      }
    });
    expect(opts.headers).toMatchObject({
      destAccountDigitalSignature:'SIG1',amountDigitalSignature:'SIG2'
    });
  });

  it('refuses to create a transfer schedule without an approval grant',async()=>{
    const { request, client }=mockClient();
    const service=new SellerWalletService(client);
    await expect(service.createTransferSchedule(MID,{
      sourceAccountId:'A1',sourceCurrencyCode:'INR',
      destinationAccountId:'DEST1',
      destinationTransactionInstrument:{
        accountHolderName:'Acme Corp',bankAccountNumber:'1234567890',
        bankAccount:{
          accountCountryCode:'IN',accountCurrency:'INR',
          bankAccountNumberTail:'890',bankAccountOwnershipType:'SELF'
        }
      },
      paymentPreference:{paymentPreferencePaymentType:'AMOUNT',value:500},
      transactionType:'SCHEDULED_TRANSFER',
      transferScheduleInformation:{
        scheduleExpression:{scheduleExpressionType:'RECURRING',recurringFrequency:'WEEKLY'}
      },
      destAccountDigitalSignature:'SIG1',amountDigitalSignature:'SIG2'
    },false)).rejects.toBeInstanceOf(PolicyError);
    expect(request).not.toHaveBeenCalled();
  });

  it('updates a transfer schedule with the official TransferSchedule body',async()=>{
    const { request, client }=mockClient({transferScheduleId:'TS1'});
    const service=new SellerWalletService(client);
    await approved(()=>service.updateTransferSchedule(MID,{
      transferScheduleId:'TS1',
      transactionType:'SCHEDULED_TRANSFER',
      transactionDestinationAccount:{
        destinationAccountId:'DEST1',
        destinationTransactionInstrument:{
          accountHolderName:'Acme Corp',bankAccountNumber:'1234567890',
          bankAccount:{
            accountCountryCode:'IN',accountCurrency:'INR',
            bankAccountNumberTail:'890',bankAccountOwnershipType:'SELF'
          }
        }
      },
      transferScheduleStatus:'ACTIVE',
      transferScheduleInformation:{
        scheduleExpression:{scheduleExpressionType:'RECURRING',recurringFrequency:'MONTHLY'}
      },
      destAccountDigitalSignature:'SIG1',amountDigitalSignature:'SIG2'
    },true));
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('PUT');
    // Contract: update goes to the collection path, not the item path.
    expect(op.path).toBe('/finances/transfers/wallet/2024-03-01/transferSchedules');
    expect(op.path).not.toContain('TS1');
    expect(opts.query.marketplaceId).toBe(MID);
    // exact official TransferSchedule body shape
    expect(opts.body).toEqual({
      transferScheduleId:'TS1',
      transactionType:'SCHEDULED_TRANSFER',
      transactionDestinationAccount:{
        destinationAccountId:'DEST1',
        destinationTransactionInstrument:{
          accountHolderName:'Acme Corp',bankAccountNumber:'1234567890',
          bankAccount:{
            accountCountryCode:'IN',accountCurrency:'INR',
            bankAccountNumberTail:'890',bankAccountOwnershipType:'SELF'
          }
        }
      },
      transferScheduleStatus:'ACTIVE',
      transferScheduleInformation:{
        scheduleExpression:{scheduleExpressionType:'RECURRING',recurringFrequency:'MONTHLY'}
      },
      transferScheduleFailures:[]
    });
    expect(opts.body.sourceAccountId).toBeUndefined();
    expect(opts.body.paymentPreference).toBeUndefined();
    expect(opts.headers).toMatchObject({
      destAccountDigitalSignature:'SIG1',amountDigitalSignature:'SIG2'
    });
  });

  it('deletes a transfer schedule only with an approval grant',async()=>{
    const { request, client }=mockClient();
    const service=new SellerWalletService(client);
    expect(()=>service.deleteTransferSchedule(MID,'TS1',false)).toThrow(PolicyError);
    expect(request).not.toHaveBeenCalled();

    const c2=mockClient({});
    const service2=new SellerWalletService(c2.client);
    await approved(()=>service2.deleteTransferSchedule(MID,'TS1',true));
    const [op,,opts]=c2.request.mock.calls[0];
    expect(op.method).toBe('DELETE');
    expect(op.path).toBe('/finances/transfers/wallet/2024-03-01/transferSchedules/TS1');
    // official DELETE requires the marketplaceId query parameter
    expect(opts.query).toEqual({marketplaceId:MID});
  });
});

describe('Finances gaps',()=>{
  it('lists finance balances at the official path',async()=>{
    const { request, client }=mockClient({balances:[]});
    const service=new FinancesV2024(client);
    await service.listBalances(MID,{pageSize:50});
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/finances/2024-06-19/balances');
    expect(opts.query.marketplaceId).toBe(MID);
    expect(opts.query.pageSize).toBe(50);
  });

  it('gets the finance summary at the official path',async()=>{
    const { request, client }=mockClient({summary:{}});
    const service=new FinancesV2024(client);
    await service.getSummary(MID,{postedAfter:'2026-09-01T00:00:00Z',postedBefore:'2026-09-26T00:00:00Z'});
    const [op,,opts]=request.mock.calls[0];
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/finances/2024-06-19/summary');
    expect(opts.query.postedAfter).toBe('2026-09-01T00:00:00Z');
    expect(opts.query.postedBefore).toBe('2026-09-26T00:00:00Z');
  });
});
