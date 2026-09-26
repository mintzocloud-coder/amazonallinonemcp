import type { AmazonClient } from '../core/amazon-client.js';
import type { OperationDescriptor } from '../core/types.js';
import { assertExecutionAllowed } from '../core/policy.js';

const op=(id:string,path:string):OperationDescriptor=>({
  id:`sellerWallet.${id}.2024-03-01`,method:'GET',path,risk:'read',defaultRatePerSecond:1,defaultBurst:1
});
const ACCOUNTS=op('listAccounts','/finances/transfers/wallet/2024-03-01/accounts');
const ACCOUNT=op('getAccount','/finances/transfers/wallet/2024-03-01/accounts/{accountId}');
const BALANCE=op('getBalance','/finances/transfers/wallet/2024-03-01/accounts/{accountId}/balance');
const TRANSACTIONS=op('listAccountTransactions','/finances/transfers/wallet/2024-03-01/transactions');
const TRANSACTION=op('getTransaction','/finances/transfers/wallet/2024-03-01/transactions/{transactionId}');
const mop=(id:string,method:'GET'|'POST'|'PUT'|'DELETE',path:string,risk:'read'|'reversible-write'|'high-risk-write'):OperationDescriptor=>({
  id:`sellerWallet.${id}.2024-03-01`,method,path,risk,defaultRatePerSecond:1,defaultBurst:1
});
const TRANSFER_PREVIEW=mop('getTransferPreview','GET','/finances/transfers/wallet/2024-03-01/transferPreview','read');
const CREATE_TRANSACTION=mop('createWalletTransaction','POST','/finances/transfers/wallet/2024-03-01/transactions','high-risk-write');
const LIST_SCHEDULES=mop('listTransferSchedules','GET','/finances/transfers/wallet/2024-03-01/transferSchedules','read');
const GET_SCHEDULE=mop('getTransferSchedule','GET','/finances/transfers/wallet/2024-03-01/transferSchedules/{transferScheduleId}','read');
const CREATE_SCHEDULE=mop('createTransferSchedule','POST','/finances/transfers/wallet/2024-03-01/transferSchedules','reversible-write');
const UPDATE_SCHEDULE=mop('updateTransferSchedule','PUT','/finances/transfers/wallet/2024-03-01/transferSchedules/{transferScheduleId}','reversible-write');
const DELETE_SCHEDULE=mop('deleteTransferSchedule','DELETE','/finances/transfers/wallet/2024-03-01/transferSchedules/{transferScheduleId}','reversible-write');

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
    pageSize?:number;
    createdAfter?:string;
    createdBefore?:string;
  }) {
    return this.client.request(TRANSACTIONS,marketplaceId,{query:{
      accountId:input.accountId,
      marketplaceId,
      nextPageToken:input.nextPageToken,
      pageSize:input.pageSize,
      createdAfter:input.createdAfter,
      createdBefore:input.createdBefore
    }});
  }

  getTransaction(marketplaceId:string,transactionId:string) {
    return this.client.request(
      {...TRANSACTION,path:TRANSACTION.path.replace('{transactionId}',encodeURIComponent(transactionId))},
      marketplaceId,{query:{marketplaceId}}
    );
  }

  previewTransfer(marketplaceId:string,input:{
    sourceAccountId:string;destinationAccountId:string;amount:string;currencyCode:string;
  }) {
    return this.client.request(TRANSFER_PREVIEW,marketplaceId,{query:{
      marketplaceId,
      sourceAccountId:input.sourceAccountId,
      destinationAccountId:input.destinationAccountId,
      amount:input.amount,
      currencyCode:input.currencyCode
    }});
  }

  async createTransaction(marketplaceId:string,input:{
    sourceAccountId:string;destinationAccountId:string;amount:string;currencyCode:string;
    referenceId?:string;idempotencyKey?:string;
  },approved=false) {
    assertExecutionAllowed({risk:'high-risk-write',approved});
    return this.client.request(CREATE_TRANSACTION,marketplaceId,{body:{
      marketplaceId,
      sourceAccountId:input.sourceAccountId,
      destinationAccountId:input.destinationAccountId,
      amount:{amount:input.amount,currencyCode:input.currencyCode},
      referenceId:input.referenceId,
      idempotencyKey:input.idempotencyKey
    }});
  }

  listTransferSchedules(marketplaceId:string,input:{
    pageSize?:number;nextToken?:string;
  }={}) {
    return this.client.request(LIST_SCHEDULES,marketplaceId,{query:{
      marketplaceId,
      pageSize:input.pageSize,
      nextToken:input.nextToken
    }});
  }

  getTransferSchedule(marketplaceId:string,transferScheduleId:string) {
    return this.client.request(
      {...GET_SCHEDULE,path:GET_SCHEDULE.path.replace('{transferScheduleId}',encodeURIComponent(transferScheduleId))},
      marketplaceId,{query:{marketplaceId}}
    );
  }

  async createTransferSchedule(marketplaceId:string,input:{
    sourceAccountId:string;destinationAccountId:string;amount:string;currencyCode:string;
    frequency:string;startDate?:string;endDate?:string;referenceId?:string;idempotencyKey?:string;
  },approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request(CREATE_SCHEDULE,marketplaceId,{body:{
      marketplaceId,
      sourceAccountId:input.sourceAccountId,
      destinationAccountId:input.destinationAccountId,
      amount:{amount:input.amount,currencyCode:input.currencyCode},
      frequency:input.frequency,
      startDate:input.startDate,
      endDate:input.endDate,
      referenceId:input.referenceId,
      idempotencyKey:input.idempotencyKey
    }});
  }

  async updateTransferSchedule(marketplaceId:string,transferScheduleId:string,input:{
    amount?:string;currencyCode?:string;frequency?:string;startDate?:string;endDate?:string;status?:string;
  },approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    const body:Record<string,unknown>={marketplaceId};
    if(input.amount!==undefined)body.amount={amount:input.amount,currencyCode:input.currencyCode};
    if(input.frequency!==undefined)body.frequency=input.frequency;
    if(input.startDate!==undefined)body.startDate=input.startDate;
    if(input.endDate!==undefined)body.endDate=input.endDate;
    if(input.status!==undefined)body.status=input.status;
    return this.client.request(
      {...UPDATE_SCHEDULE,path:UPDATE_SCHEDULE.path.replace('{transferScheduleId}',encodeURIComponent(transferScheduleId))},
      marketplaceId,{body}
    );
  }

  deleteTransferSchedule(marketplaceId:string,transferScheduleId:string,approved=false) {
    assertExecutionAllowed({risk:'reversible-write',approved});
    return this.client.request(
      {...DELETE_SCHEDULE,path:DELETE_SCHEDULE.path.replace('{transferScheduleId}',encodeURIComponent(transferScheduleId))},
      marketplaceId
    );
  }
}
