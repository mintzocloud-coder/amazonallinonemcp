import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const op=(id:string,path:string):OperationDescriptor=>({
  id:`sellerWallet.${id}.2024-03-01`,method:'GET',path,risk:'read',defaultRatePerSecond:1,defaultBurst:1
});
export const ACCOUNTS=op('listAccounts','/finances/transfers/wallet/2024-03-01/accounts');
export const ACCOUNT=op('getAccount','/finances/transfers/wallet/2024-03-01/accounts/{accountId}');
export const BALANCE=op('getBalance','/finances/transfers/wallet/2024-03-01/accounts/{accountId}/balance');
export const TRANSACTIONS=op('listAccountTransactions','/finances/transfers/wallet/2024-03-01/transactions');
export const TRANSACTION=op('getTransaction','/finances/transfers/wallet/2024-03-01/transactions/{transactionId}');
const mop=(id:string,method:'GET'|'POST'|'PUT'|'DELETE',path:string,risk:'read'|'reversible-write'|'high-risk-write'):OperationDescriptor=>({
  id:`sellerWallet.${id}.2024-03-01`,method,path,risk,defaultRatePerSecond:1,defaultBurst:1
});
export const TRANSFER_PREVIEW=mop('getTransferPreview','GET','/finances/transfers/wallet/2024-03-01/transferPreview','read');
export const CREATE_TRANSACTION=mop('createWalletTransaction','POST','/finances/transfers/wallet/2024-03-01/transactions','high-risk-write');
// Contract: SP-API Seller Wallet API v2024-03-01, verified against the
// official sellerWallet_2024-03-01 OpenAPI model.
//   POST   .../transferSchedules                          createTransferSchedule
//   PUT    .../transferSchedules                          updateTransferSchedule —
//          COLLECTION path (no {transferScheduleId} in the path; the schedule being
//          updated is described by the request body).
//   DELETE .../transferSchedules/{transferScheduleId}     delete (deleteScheduleTransaction)
//   GET    .../transferSchedules/{transferScheduleId}      getTransferSchedule
// Create body: TransferScheduleRequest {
//   destinationAccountId, destinationTransactionInstrument{accountHolderName,
//     bankAccount, bankAccountNumber}, paymentPreference{paymentPreferencePaymentType
//     (AMOUNT|PERCENTAGE), value}, sourceAccountId, sourceCurrencyCode, transactionType,
//   transferScheduleInformation{scheduleEndDate?, scheduleExpression?
//     {scheduleExpressionType, recurringFrequency?}, scheduleStartDate?, scheduleType?}
// }
// Update body: the official TransferSchedule object. Required fields:
//   transferScheduleId, transactionType, transactionDestinationAccount,
//   transferScheduleStatus, transferScheduleInformation, transferScheduleFailures.
// marketplaceId goes in the query string on the mutating schedule calls.
// Verified against the official sellerWallet_2024-03-01.json model: the
// digital-signature headers destAccountDigitalSignature and
// amountDigitalSignature are marked required:true on the mutating operations
// (transactions POST, transferSchedules POST, transferSchedules PUT).
export const LIST_SCHEDULES=mop('listTransferSchedules','GET','/finances/transfers/wallet/2024-03-01/transferSchedules','read');
export const GET_SCHEDULE=mop('getTransferSchedule','GET','/finances/transfers/wallet/2024-03-01/transferSchedules/{transferScheduleId}','read');
export const CREATE_SCHEDULE=mop('createTransferSchedule','POST','/finances/transfers/wallet/2024-03-01/transferSchedules','reversible-write');
export const UPDATE_SCHEDULE=mop('updateTransferSchedule','PUT','/finances/transfers/wallet/2024-03-01/transferSchedules','reversible-write');
export const DELETE_SCHEDULE=mop('deleteTransferSchedule','DELETE','/finances/transfers/wallet/2024-03-01/transferSchedules/{transferScheduleId}','reversible-write');

export class SellerWalletService {
  constructor(private readonly client:AmazonClient) {}

  listAccounts(marketplaceId:string) {
    return this.client.request(ACCOUNTS,marketplaceId,{query:{marketplaceId}});
  }

  getAccount(marketplaceId:string,accountId:string) {
    return this.client.request(
      {...ACCOUNT,path:ACCOUNT.path.replace('{accountId}',encodeURIComponent(accountId))},
      marketplaceId,{query:{marketplaceId}}
    );
  }

  getBalance(marketplaceId:string,accountId:string) {
    return this.client.request(
      {...BALANCE,path:BALANCE.path.replace('{accountId}',encodeURIComponent(accountId))},
      marketplaceId,{query:{marketplaceId}}
    );
  }

  listTransactions(marketplaceId:string,input:{
    accountId:string;
    nextPageToken?:string;
  }) {
    return this.client.request(TRANSACTIONS,marketplaceId,{query:{
      accountId:input.accountId,
      marketplaceId,
      nextPageToken:input.nextPageToken
    }});
  }

  getTransaction(marketplaceId:string,transactionId:string) {
    return this.client.request(
      {...TRANSACTION,path:TRANSACTION.path.replace('{transactionId}',encodeURIComponent(transactionId))},
      marketplaceId,{query:{marketplaceId}}
    );
  }

  // Official GET /transferPreview (sellerWallet_2024-03-01): the required
  // query parameters are sourceCountryCode, sourceCurrencyCode,
  // destinationCountryCode, destinationCurrencyCode, baseAmount and
  // marketplaceId.
  previewTransfer(marketplaceId:string,input:{
    sourceCountryCode:string;
    sourceCurrencyCode:string;
    destinationCountryCode:string;
    destinationCurrencyCode:string;
    baseAmount:string|number;
  }) {
    return this.client.request(TRANSFER_PREVIEW,marketplaceId,{query:{
      marketplaceId,
      sourceCountryCode:input.sourceCountryCode,
      sourceCurrencyCode:input.sourceCurrencyCode,
      destinationCountryCode:input.destinationCountryCode,
      destinationCurrencyCode:input.destinationCurrencyCode,
      baseAmount:input.baseAmount
    }});
  }

  async createTransaction(marketplaceId:string,input:{
    sourceAccountId:string;
    destinationTransactionInstrument:{
      accountHolderName:string;bankAccountNumber:string;
      bankAccount:{
        bankAccountOwnershipType:string;accountCountryCode:string;
        accountCurrency:string;bankAccountNumberTail:string;
        [k:string]:unknown;
      };
    };
    sourceAmount:{currencyCode:string;currencyAmount:string|number};
    requestTime:string;
    destinationAccountId?:string;
    transactionDescription?:string;
    customerPaymentReference?:string;
    transferRateDetails?:unknown;
    destAccountDigitalSignature:string;
    amountDigitalSignature:string;
  },approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    // Official TransactionInitiationRequest (sellerWallet_2024-03-01):
    // required body fields are sourceAccountId, destinationTransactionInstrument,
    // sourceAmount and requestTime; the digital-signature headers are also
    // required by the official model.
    const body:Record<string,unknown>={
      sourceAccountId:input.sourceAccountId,
      destinationTransactionInstrument:input.destinationTransactionInstrument,
      sourceAmount:input.sourceAmount,
      requestTime:input.requestTime
    };
    if(input.destinationAccountId!==undefined){
      body.destinationAccountId=input.destinationAccountId;
    }
    if(input.transactionDescription!==undefined){
      body.transactionDescription=input.transactionDescription;
    }
    if(input.customerPaymentReference!==undefined){
      body.customerPaymentReference=input.customerPaymentReference;
    }
    if(input.transferRateDetails!==undefined){
      body.transferRateDetails=input.transferRateDetails;
    }
    return this.client.request(CREATE_TRANSACTION,marketplaceId,{
      body,
      headers:{
        destAccountDigitalSignature:input.destAccountDigitalSignature,
        amountDigitalSignature:input.amountDigitalSignature
      }
    });
  }

  // Official GET /transferSchedules (sellerWallet_2024-03-01): query
  // parameters are the required accountId and the optional nextPageToken.
  listTransferSchedules(marketplaceId:string,input:{
    accountId:string;nextPageToken?:string;
  }) {
    return this.client.request(LIST_SCHEDULES,marketplaceId,{query:{
      marketplaceId,
      accountId:input.accountId,
      nextPageToken:input.nextPageToken
    }});
  }

  getTransferSchedule(marketplaceId:string,transferScheduleId:string) {
    return this.client.request(
      {...GET_SCHEDULE,path:GET_SCHEDULE.path.replace('{transferScheduleId}',encodeURIComponent(transferScheduleId))},
      marketplaceId,{query:{marketplaceId}}
    );
  }

  async createTransferSchedule(marketplaceId:string,input:{
    sourceAccountId:string;sourceCurrencyCode:string;
    destinationAccountId:string;
    destinationTransactionInstrument:{
      accountHolderName:string;bankAccountNumber:string;
      bankAccount?:Record<string,unknown>;
    };
    paymentPreference:{paymentPreferencePaymentType:'AMOUNT'|'PERCENTAGE';value:number};
    transactionType:string;
    transferScheduleInformation:{
      scheduleType?:string;scheduleStartDate?:string;scheduleEndDate?:string;
      scheduleExpression?:{scheduleExpressionType:string;recurringFrequency?:string};
    };
    destAccountDigitalSignature:string;amountDigitalSignature:string;
  },approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    const body:Record<string,unknown>={
      sourceAccountId:input.sourceAccountId,
      sourceCurrencyCode:input.sourceCurrencyCode,
      destinationAccountId:input.destinationAccountId,
      destinationTransactionInstrument:input.destinationTransactionInstrument,
      paymentPreference:input.paymentPreference,
      transactionType:input.transactionType,
      transferScheduleInformation:input.transferScheduleInformation
    };
    return this.client.request(CREATE_SCHEDULE,marketplaceId,{
      query:{marketplaceId},
      body,
      headers:{
        destAccountDigitalSignature:input.destAccountDigitalSignature,
        amountDigitalSignature:input.amountDigitalSignature
      }
    });
  }

  async updateTransferSchedule(marketplaceId:string,input:{
    transferScheduleId:string;
    transactionType:string;
    transactionDestinationAccount:Record<string,unknown>;
    transferScheduleStatus:string;
    transferScheduleInformation:Record<string,unknown>;
    transferScheduleFailures?:unknown;
    destAccountDigitalSignature:string;amountDigitalSignature:string;
  },approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    // The official contract updates at PUT /transferSchedules (collection path):
    // the schedule being updated is described by the request body, which must be
    // the official TransferSchedule shape. Official required fields are
    // transferScheduleId, transactionType, transactionDestinationAccount,
    // transferScheduleStatus, transferScheduleInformation and
    // transferScheduleFailures (defaulted to [] when not provided).
    const body:Record<string,unknown>={
      transferScheduleId:input.transferScheduleId,
      transactionType:input.transactionType,
      transactionDestinationAccount:input.transactionDestinationAccount,
      transferScheduleStatus:input.transferScheduleStatus,
      transferScheduleInformation:input.transferScheduleInformation,
      transferScheduleFailures:input.transferScheduleFailures??[]
    };
    return this.client.request(
      UPDATE_SCHEDULE,
      marketplaceId,
      {
        query:{marketplaceId},
        body,
        headers:{
          destAccountDigitalSignature:input.destAccountDigitalSignature,
          amountDigitalSignature:input.amountDigitalSignature
        }
      }
    );
  }

  // Official DELETE /transferSchedules/{transferScheduleId}
  // (sellerWallet_2024-03-01): requires the marketplaceId query parameter.
  deleteTransferSchedule(marketplaceId:string,transferScheduleId:string,approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request(
      {...DELETE_SCHEDULE,path:DELETE_SCHEDULE.path.replace('{transferScheduleId}',encodeURIComponent(transferScheduleId))},
      marketplaceId,
      {query:{marketplaceId}}
    );
  }
}
